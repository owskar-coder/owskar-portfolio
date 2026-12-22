// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// The story engine: one renderer, one scene, scroll → camera.
// Zones are built once and culled by story position; everything else is the timeline.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildTimeline, sampleCamera, sampleAtmos, sampleFlash, makeAtmosState, bump } from './timeline.js';
import { createMaterials, clamp } from './kit.js';
import { createSky } from './sky.js';
import { Person, LOOKS, RIM } from './character.js';
import { ZONES } from './zones/index.js';

const UP = new THREE.Vector3(0, 1, 0);

/**
 * @param {{
 *   canvas: HTMLCanvasElement,
 *   track: HTMLElement,
 *   sides: Record<string, string>,
 *   reduced?: boolean,
 *   onState: (s: any) => void,
 *   onProgress?: (k: number) => void
 * }} o
 */
export async function createWorld(o) {
	const { canvas, track, sides, onState } = o;
	const progress = o.onProgress ?? (() => {});
	const reduced = !!o.reduced;
	const coarse = matchMedia('(pointer: coarse)').matches;
	const small = Math.min(innerWidth, innerHeight) < 700;
	const nav = /** @type {any} */ (navigator);
	const weak = (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4;
	const mobile = small || coarse;

	const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
	// Khronos PBR Neutral keeps saturated colours (neon, chapter accents) true instead of bleaching them
	renderer.toneMapping = THREE.NeutralToneMapping;
	// real sun shadows ground every person and prop; one map that follows the camera's subject
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFShadowMap; // soft-filtered in r18x
	renderer.outputColorSpace = THREE.SRGBColorSpace;
	let dpr = Math.min(devicePixelRatio || 1, 1.5);
	if (weak) dpr = Math.min(dpr, 1.25);
	renderer.setPixelRatio(dpr);

	const scene = new THREE.Scene();
	scene.fog = new THREE.Fog(0x000000, 20, 160);
	const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 900);
	const hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 1);
	const sun = new THREE.DirectionalLight(0xffffff, 1.5);
	sun.castShadow = true;
	const SHADOW = mobile ? 1024 : 2048;
	sun.shadow.mapSize.set(SHADOW, SHADOW);
	sun.shadow.bias = -0.0004;
	sun.shadow.normalBias = 0.035;
	sun.shadow.camera.near = 1;
	sun.shadow.camera.far = 220;
	scene.add(hemi, sun, sun.target);
	// two movable warm lights (a candle in my hands, a desk lamp, a stage light…). The count never
	// changes, so no shader ever recompiles when a scene switches them on or off.
	const lights = [0, 1].map(() => {
		const l = new THREE.PointLight(0xffffff, 0, 8, 2);
		scene.add(l);
		return l;
	});
	const sky = createSky();
	scene.add(sky.group);

	// MSAA on the half-float target is the priciest thing after bloom; high-dpi screens don't need it
	let samples = 0; // profiled: MSAA cost 35-45% of the frame on integrated GPUs
	const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples }));
	composer.addPass(new RenderPass(scene, camera));
	// threshold sits above the brightest sky, so only emissive props (flames, neon, screens) glow
	const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.45, 0.3, 1.0);
	bloom.enabled = !weak;
	// bloom is a blur — run its mip chain at half resolution, it looks the same and costs a quarter
	const bloomSetSize = bloom.setSize.bind(bloom);
	bloom.setSize = (w, h) => bloomSetSize(Math.max(2, Math.round(w * 0.5)), Math.max(2, Math.round(h * 0.5)));
	composer.addPass(bloom);
	composer.addPass(new OutputPass());
	const setSamples = (/** @type {number} */ n) => {
		samples = n;
		for (const rt of [composer.renderTarget1, composer.renderTarget2]) {
			rt.samples = n;
			rt.dispose();
		}
	};
	progress(0.1);

	// canvas textures draw with the page's fonts, so make sure they're in
	await Promise.all(
		['700 40px "Hanken Grotesk"', '600 40px "Hanken Grotesk"', '500 20px "Hanken Grotesk"', '500 20px "JetBrains Mono"', 'italic 400 40px "Fraunces Variable"'].map((f) =>
			document.fonts.load(f).catch(() => null)
		)
	);
	progress(0.3);

	const uTime = { value: 0 };
	const mats = createMaterials();
	const ctx = {
		scene,
		camera,
		renderer,
		mats,
		uTime,
		mobile,
		reduced,
		/** me, matched to the portrait */
		makeAvatar: (a = {}) => new Person(LOOKS.me, { detail: 'high', ...a }),
		/** anyone else: pass npc(seed) or a literal look */
		makePerson: (look, a = {}) => new Person(look, { detail: 'low', ...a })
	};
	/** @type {any[]} */
	const zones = ZONES.map((z) => ({ ...z }));
	for (let i = 0; i < zones.length; i++) {
		const z = zones[i];
		const built = z.build(ctx);
		z.group = built.group;
		z.update = built.update;
		z.group.position.set(...z.origin);
		// lit props cast and catch the sun's shadow; unlit glow, screens and beams don't
		z.group.traverse((ob) => {
			if (!ob.isMesh || ob.isSkinnedMesh) return;
			const m = ob.material;
			if (m && (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) && !m.transparent) {
				ob.castShadow = ob.userData.noShadow ? false : true;
				ob.receiveShadow = true;
			}
		});
		scene.add(z.group);
		progress(0.3 + (0.5 * (i + 1)) / zones.length);
		await new Promise((r) => setTimeout(r, 0)); // let the loader breathe
	}
	const tl = buildTimeline(zones);
	const anchors = tl.stations.map((s) => (s.from + s.to) / 2);

	// ── state ────────────────────────────────────────────────────────────
	const atm = makeAtmosState();
	const pos = new THREE.Vector3();
	const look = new THREE.Vector3();
	const fwd = new THREE.Vector3();
	const right = new THREE.Vector3();
	const mouse = { ndcX: 9, ndcY: 9, sx: 0, sy: 0, active: false };
	let unitPx = 600;
	let width = 1;
	let height = 1;
	let smoothU = 0;
	let time = 0;
	let last = performance.now();
	let shown = false;
	let shiftX = 0;
	let shiftY = 0;
	let raf = 0;
	let lastAnchor = -1;
	let fadeK = 0;
	const F = { time: 0, dt: 0, u: 0, uL: 0, camera, mouse, aspect: 1, height: 1, shown: false, lights: /** @type {THREE.PointLight[] | null} */ (null) };
	const state = { u: 0, total: tl.total, p: 0, chapter: 'prologue', station: null, card: null, cardK: 0, flash: '#000', flashK: 0 };

	const layout = (keep = true) => {
		const keepU = smoothU;
		width = canvas.clientWidth || innerWidth;
		height = canvas.clientHeight || innerHeight;
		renderer.setSize(width, height, false);
		composer.setPixelRatio(dpr);
		composer.setSize(width, height); // also resizes the bloom mips
		camera.aspect = width / height;
		unitPx = clamp(innerHeight * 0.78, 420, 860);
		track.style.height = `${Math.round(tl.total * unitPx + innerHeight)}px`;
		if (keep) scrollTo({ top: keepU * unitPx, behavior: 'instant' });
	};
	let lastW = 0;
	let lastH = 0;
	const onResize = () => {
		const big = Math.abs(innerWidth - lastW) > 1 || Math.abs(innerHeight - lastH) > 140;
		lastW = innerWidth;
		lastH = innerHeight;
		if (big) layout(true);
		else {
			width = canvas.clientWidth || innerWidth;
			height = canvas.clientHeight || innerHeight;
			renderer.setSize(width, height, false);
			composer.setSize(width, height);
			camera.aspect = width / height;
		}
	};

	const onMove = (/** @type {PointerEvent} */ e) => {
		if (e.pointerType === 'touch') return;
		mouse.ndcX = (e.clientX / innerWidth) * 2 - 1;
		mouse.ndcY = -(e.clientY / innerHeight) * 2 + 1;
		mouse.active = true;
	};
	const onLeave = () => {
		mouse.active = false;
		mouse.ndcX = mouse.ndcY = 9;
	};

	const stationAt = (u) => {
		for (const s of tl.stations) if (u >= s.from - 0.12 && u <= s.to + 0.1) return s;
		return null;
	};
	const zoneAt = (u) => {
		let z = zones[0];
		for (const zz of zones) if (u >= zz.start) z = zz;
		return z;
	};
	const anchorU = (u) => {
		let best = anchors[0];
		let bd = Infinity;
		for (const a of anchors) {
			const d = Math.abs(a - u);
			if (d < bd) {
				bd = d;
				best = a;
			}
		}
		return best;
	};
	const applyAtmos = (a) => {
		/** @type {THREE.Fog} */ (scene.fog).color.copy(a.fog);
		/** @type {THREE.Fog} */ (scene.fog).near = a.fogNear;
		/** @type {THREE.Fog} */ (scene.fog).far = a.fogFar;
		renderer.setClearColor(a.fog);
		hemi.color.copy(a.hemiSky);
		hemi.groundColor.copy(a.hemiGround);
		hemi.intensity = a.hemi;
		sun.color.copy(a.sun);
		sun.intensity = a.sunI;
		renderer.toneMappingExposure = a.exposure;
		bloom.strength = a.bloom;
		// people get a soft rim from the sky colour, so they read against any background
		RIM.uRimColor.value.copy(a.hemiSky).lerp(a.sun, 0.35);
		RIM.uRim.value = a.rim;
		sky.apply(a, time);
		sky.starU.uPR.value = dpr;
	};

	const lsx = new THREE.Vector3();
	const lsy = new THREE.Vector3();
	const lsz = new THREE.Vector3();
	const focus = new THREE.Vector3();
	function aimShadow(target, dist) {
		const ext = clamp(dist * 0.95, 9, 40);
		const cam = sun.shadow.camera;
		if (cam.right !== ext) {
			cam.left = -ext;
			cam.right = ext;
			cam.top = ext;
			cam.bottom = -ext;
			cam.updateProjectionMatrix();
		}
		// snap the focus to whole shadow texels in light space
		lsz.copy(atm.sunDir).normalize();
		lsx.crossVectors(UP, lsz);
		if (lsx.lengthSq() < 1e-6) lsx.set(1, 0, 0);
		lsx.normalize();
		lsy.crossVectors(lsz, lsx).normalize();
		const texel = (2 * ext) / sun.shadow.mapSize.x;
		const a = Math.round(target.dot(lsx) / texel) * texel;
		const b = Math.round(target.dot(lsy) / texel) * texel;
		const c = target.dot(lsz);
		focus.copy(lsx).multiplyScalar(a).addScaledVector(lsy, b).addScaledVector(lsz, c);
		sun.target.position.copy(focus);
		sun.position.copy(focus).addScaledVector(lsz, 110);
		sun.target.updateMatrixWorld();
	}

	// adaptive quality: drop MSAA, then resolution, then bloom, while frames are slow
	let acc = 0;
	let frames = 0;
	let checkAt = 4;
	let adapt = true;
	const degrade = () => {
		if (samples > 0) {
			setSamples(0);
		} else if (sun.shadow.mapSize.x > 1024) {
			sun.shadow.mapSize.set(1024, 1024);
			sun.shadow.map?.dispose();
			sun.shadow.map = null;
		} else if (dpr > 1.01) {
			dpr = Math.max(1, dpr - 0.25);
			renderer.setPixelRatio(dpr);
			layout(true);
		} else if (bloom.enabled) {
			bloom.enabled = false;
		} else if (dpr > 0.76) {
			dpr = 0.75;
			renderer.setPixelRatio(dpr);
			layout(true);
		}
	};

	function frame(now) {
		raf = requestAnimationFrame(frame);
		const dt = Math.min(0.05, (now - last) / 1000);
		last = now;
		if (document.hidden) return;
		time += dt;
		uTime.value = time;
		if (shown && adapt) {
			acc += dt;
			frames++;
			if (time > checkAt) {
				if (acc / frames > 1 / 40) degrade();
				acc = frames = 0;
				checkAt = time + 2.5;
			}
		}

		const target = clamp(scrollY / unitPx, 0, tl.total);
		smoothU += (target - smoothU) * (1 - Math.exp(-dt * (reduced ? 14 : 4.2)));
		if (Math.abs(target - smoothU) < 1e-4) smoothU = target;
		const u = smoothU;

		// camera
		let cu = u;
		if (reduced) {
			cu = anchorU(u);
			if (cu !== lastAnchor) {
				if (lastAnchor >= 0) fadeK = 1;
				lastAnchor = cu;
			}
			fadeK = Math.max(0, fadeK - dt * 2.6);
		}
		const cam = sampleCamera(tl, cu, pos, look);
		const aspect = width / height;
		const narrow = clamp((1.15 - aspect) / 0.7);
		pos.sub(look).multiplyScalar(1 + 0.3 * narrow).add(look);
		const km = 1 - Math.exp(-dt * 2.5);
		mouse.sx += ((mouse.active ? clamp(mouse.ndcX, -1, 1) : 0) - mouse.sx) * km;
		mouse.sy += ((mouse.active ? clamp(mouse.ndcY, -1, 1) : 0) - mouse.sy) * km;
		fwd.subVectors(look, pos).normalize();
		right.crossVectors(fwd, UP).normalize();
		if (!reduced) pos.addScaledVector(right, mouse.sx * 0.3).addScaledVector(UP, mouse.sy * 0.18);
		camera.position.copy(pos);
		camera.up.copy(UP);
		camera.lookAt(look);
		if (cam.roll) camera.rotateZ(cam.roll);
		camera.fov = Math.min(80, cam.fov * (1 + 0.34 * narrow));

		// lens shift: keep the subject clear of the text panel
		const st = stationAt(u);
		let tx = 0;
		let ty = 0;
		if (st) {
			if (aspect < 0.95) ty = 0.2;
			else if (sides[st.id] === 'left') tx = -0.14;
			else if (sides[st.id] === 'right') tx = 0.14;
		}
		const ks = 1 - Math.exp(-dt * 2.2);
		shiftX += (tx - shiftX) * ks;
		shiftY += (ty - shiftY) * ks;
		camera.setViewOffset(width, height, shiftX * width, shiftY * height, width, height);
		camera.updateProjectionMatrix();

		sampleAtmos(tl, u, atm);
		applyAtmos(atm);
		aimShadow(look, pos.distanceTo(look));

		// zones near the story position are visible and animated
		const cur = zoneAt(u);
		F.time = time;
		F.dt = dt;
		F.u = u;
		F.aspect = aspect;
		F.height = height;
		F.shown = shown;
		for (const l of lights) l.intensity = 0;
		for (const z of zones) {
			const vis = (u > z.start - 1.3 && u < z.end + 1.3) || !!cur.also?.includes(z.id);
			z.group.visible = vis;
			if (vis) {
				F.uL = u - z.start;
				F.lights = z === cur ? lights : null;
				z.update(F);
			}
		}
		sky.group.position.copy(camera.position);
		composer.render();

		// report to the UI
		const fl = sampleFlash(tl, u);
		let card = null;
		let cardK = 0;
		for (const c of tl.cards) {
			const k = bump(u, c.from, c.to, 0.3);
			if (k > cardK) {
				cardK = k;
				card = c.zone;
			}
		}
		state.u = u;
		state.p = u / tl.total;
		state.chapter = cur.id;
		state.station = st ? st.id : null;
		state.card = card;
		state.cardK = cardK;
		if (fadeK > fl.opacity) {
			state.flash = `#${atm.fog.getHexString()}`;
			state.flashK = fadeK;
		} else {
			state.flash = fl.color;
			state.flashK = fl.opacity;
		}
		onState(state);
	}

	// smooth, cancellable scroll to a story position
	let anim = 0;
	let stopAnim = () => {};
	function goto(u, instant = false) {
		stopAnim();
		const y = clamp(u, 0, tl.total) * unitPx;
		if (instant) {
			scrollTo({ top: y, behavior: 'instant' });
			smoothU = clamp(u, 0, tl.total);
			return;
		}
		const y0 = scrollY;
		const d = y - y0;
		const t0 = performance.now();
		const dur = clamp(650 + Math.abs(d / unitPx) * 240, 650, 2800);
		const stop = () => {
			cancelAnimationFrame(anim);
			removeEventListener('wheel', stop);
			removeEventListener('touchstart', stop);
			removeEventListener('keydown', stop);
		};
		stopAnim = stop;
		addEventListener('wheel', stop, { passive: true });
		addEventListener('touchstart', stop, { passive: true });
		addEventListener('keydown', stop);
		const step = (now) => {
			const k = Math.min(1, (now - t0) / dur);
			const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
			scrollTo({ top: y0 + d * e, behavior: 'instant' });
			if (k < 1) anim = requestAnimationFrame(step);
			else stop();
		};
		anim = requestAnimationFrame(step);
	}
	const stationU = (id) => {
		const s = tl.stations.find((x) => x.id === id);
		return s ? s.from + (s.to - s.from) * 0.3 : 0;
	};
	const chapterU = (id) => {
		if (id === 'prologue') return 0;
		const s = tl.stations.find((x) => x.zone === id);
		return s ? stationU(s.id) : 0;
	};

	// compile every material up front (all zones visible), so scrolling never hitches
	for (const z of zones) z.group.visible = true;
	layout(false);
	camera.position.set(0, 1.6, 5.4);
	camera.lookAt(0, 1.5, 0);
	try {
		await renderer.compileAsync(scene, camera);
	} catch {
		renderer.compile(scene, camera);
	}
	progress(0.95);
	smoothU = clamp(scrollY / unitPx, 0, tl.total);
	lastW = innerWidth;
	lastH = innerHeight;
	addEventListener('resize', onResize);
	addEventListener('pointermove', onMove, { passive: true });
	document.documentElement.addEventListener('pointerleave', onLeave);
	raf = requestAnimationFrame(frame);
	progress(1);

	return {
		total: tl.total,
		stations: tl.stations,
		chapters: tl.chapters,
		/** for profiling in dev tools */
		debug: {
			renderer,
			composer,
			bloom,
			scene,
			zones,
			setSamples,
			setDpr: (/** @type {number} */ v) => ((dpr = v), renderer.setPixelRatio(v), layout(true)),
			setAdapt: (/** @type {boolean} */ v) => (adapt = v),
			get quality() {
				return { dpr, samples, bloom: bloom.enabled };
			}
		},
		goto,
		stationU,
		chapterU,
		reveal() {
			shown = true;
		},
		destroy() {
			cancelAnimationFrame(raf);
			stopAnim();
			removeEventListener('resize', onResize);
			removeEventListener('pointermove', onMove);
			document.documentElement.removeEventListener('pointerleave', onLeave);
			composer.dispose();
			renderer.dispose();
		}
	};
}
