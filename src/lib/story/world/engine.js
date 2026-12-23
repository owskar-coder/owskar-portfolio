// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// The story engine: one renderer, one scene, scroll → camera.
//
// Places load one after another: the first one opens the story, the others arrive in the background.
// If somebody scrolls faster than their connection, the camera waits inside the colour flash that
// joins two chapters until the next place is ready.

import './fog.js';
import * as THREE from 'three';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { AIR } from './fog.js';
import { buildTimeline, sampleCamera, sampleAtmos, sampleFlash, makeAtmosState, bump } from './timeline.js';
import { createMaterials, clamp } from './kit.js';
import { createSky } from './sky.js';
import { createPipeline } from './pipeline.js';
import { createMirror, MIRROR } from './mirror.js';
import { configureAssets } from './assets.js';
import { loadSet, WIND } from './sets.js';
import { Person, RIM, configurePeople, loadPerson } from './people.js';
import { ZONES } from './zones/index.js';

const UP = new THREE.Vector3(0, 1, 0);

/** best first: s scene pixels per CSS pixel, aa samples, mirror size, shadow map size */
const LADDER = [
	{ s: 1.5, aa: 4, mirror: 0.6, shadow: 2048, dof: true, bloom: true },
	{ s: 1.5, aa: 0, mirror: 0.5, shadow: 2048, dof: true, bloom: true },
	{ s: 1.2, aa: 0, mirror: 0.45, shadow: 2048, dof: true, bloom: true },
	{ s: 1, aa: 0, mirror: 0.4, shadow: 1024, dof: true, bloom: true },
	{ s: 0.85, aa: 0, mirror: 0.3, shadow: 1024, dof: false, bloom: true },
	{ s: 0.7, aa: 0, mirror: 0, shadow: 1024, dof: false, bloom: true },
	{ s: 0.55, aa: 0, mirror: 0, shadow: 512, dof: false, bloom: false }
];

/** where on the ladder this machine should start */
function startLevel(renderer, mobile) {
	const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info');
	const name = String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
	const nav = /** @type {any} */ (navigator);
	if (/swiftshader|llvmpipe|software|basic render/i.test(name)) return { level: 6, name };
	if (mobile) return { level: (nav.deviceMemory ?? 8) <= 4 ? 4 : 3, name };
	if (/nvidia|geforce|rtx|gtx|quadro|radeon (rx|pro)|arc\(tm\) [ab]|apple m\d|apple gpu/i.test(name)) return { level: 0, name };
	return { level: (nav.hardwareConcurrency ?? 8) <= 4 ? 4 : 2, name };
}

/**
 * @param {{
 *   canvas: HTMLCanvasElement,
 *   track: HTMLElement,
 *   sides: Record<string, string>,
 *   start?: string,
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
	const mobile = coarse || Math.min(innerWidth, innerHeight) < 700;

	const frugal = mobile || !!(/** @type {any} */ (navigator).connection?.saveData);

	const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: false });
	renderer.toneMapping = THREE.NoToneMapping; // the pipeline does it, on the finished HDR picture
	renderer.outputColorSpace = THREE.SRGBColorSpace;
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFShadowMap;
	const gpu = startLevel(renderer, mobile);
	let level = gpu.level;
	const outDpr = Math.min(devicePixelRatio || 1, mobile ? 2 : 1.5);
	renderer.setPixelRatio(outDpr);
	const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
	configureAssets({ anisotropy: aniso, half: mobile });
	configurePeople({ msaa: LADDER[level].aa > 0, anisotropy: aniso });

	const scene = new THREE.Scene();
	scene.fog = new THREE.Fog(0x000000, 20, 160);
	const camera = new THREE.PerspectiveCamera(45, 1, 0.08, 900);
	camera.layers.enable(1); // layer 1: things too small or too many to show up in reflections
	const hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 0);
	const sun = new SunLight(0xffffff, 1);
	sun.castShadow = true;
	sun.shadow.mapSize.setScalar(LADDER[level].shadow);
	sun.shadow.bias = -0.0003;
	sun.shadow.normalBias = 0.02;
	sun.shadow.radius = 2.2;
	scene.add(hemi, sun);
	// two movable lights (the candle in my hands, a desk lamp, a stage light…). The count never
	// changes, so no shader ever recompiles when a scene switches them on or off.
	const lights = [0, 1].map(() => {
		const l = new THREE.PointLight(0xffffff, 0, 8, 2);
		scene.add(l);
		return l;
	});
	const sky = createSky();
	scene.add(sky.group);
	const post = createPipeline(renderer, { samples: LADDER[level].aa });
	const mirror = createMirror(renderer);
	const pmrem = new THREE.PMREMGenerator(renderer);
	{
		// neutral surroundings until a place has captured its own (keeps every shader on one variant)
		const s = new THREE.Scene();
		s.background = new THREE.Color(0.08, 0.08, 0.09);
		scene.environment = pmrem.fromScene(s, 0, 0.1, 10, { size: 64 }).texture;
	}
	progress(0.05);

	// canvas textures draw with the page's fonts, so make sure they're in
	await Promise.all(
		['700 40px "Hanken Grotesk"', '600 40px "Hanken Grotesk"', '500 20px "Hanken Grotesk"', '500 20px "JetBrains Mono"', 'italic 400 40px "Fraunces Variable"'].map((f) =>
			document.fonts.load(f).catch(() => null)
		)
	);

	const uTime = { value: 0 };
	const ctx = {
		scene, camera, renderer, uTime, mobile, reduced,
		mats: createMaterials(),
		loadSet,
		/** load people, then create them with ctx.person(id, options) */
		people: (...ids) => Promise.all(ids.map(loadPerson)),
		person: (id, a) => new Person(id, a)
	};
	/** @type {any[]} */
	const zones = ZONES.map((z) => ({ ...z, state: 'idle' }));
	const tl = buildTimeline(zones);
	const anchors = tl.stations.map((s) => (s.from + s.to) / 2);

	// ── state ────────────────────────────────────────────────────────────
	const atm = makeAtmosState();
	const pos = new THREE.Vector3(), look = new THREE.Vector3(), fwd = new THREE.Vector3(), right = new THREE.Vector3();
	const mouse = { ndcX: 9, ndcY: 9, sx: 0, sy: 0, active: false };
	let unitPx = 600, width = 1, height = 1, smoothU = 0, time = 0, last = performance.now();
	let shown = false, dead = false, shiftX = 0, shiftY = 0, raf = 0, lastAnchor = -1, fadeK = 0, focus = 5;
	const F = { time: 0, dt: 0, u: 0, uL: 0, camera, mouse, aspect: 1, height: 1, shown: false, lights: /** @type {THREE.PointLight[] | null} */ (null) };
	const state = { u: 0, total: tl.total, p: 0, chapter: 'prologue', station: null, card: null, cardK: 0, flash: '#000', flashK: 0, waiting: false };

	const applyLevel = () => {
		const q = LADDER[level];
		post.samples = q.aa;
		post.dof = q.dof;
		post.bloom = q.bloom;
		post.scale = Math.min(1, q.s / outDpr, q.s === 1.5 ? 1 : q.s);
		if (sun.shadow.mapSize.x !== q.shadow) {
			sun.shadow.mapSize.setScalar(q.shadow);
			sun.shadow.map?.dispose();
			sun.shadow.map = null;
		}
		mirror.setSize(post.size[0] * (q.mirror || 0.2), post.size[1] * (q.mirror || 0.2));
	};
	const resize = () => {
		width = canvas.clientWidth || innerWidth;
		height = canvas.clientHeight || innerHeight;
		renderer.setSize(width, height, false);
		post.setSize(Math.round(width * outDpr), Math.round(height * outDpr));
		applyLevel();
		camera.aspect = width / height;
	};
	const layout = (keep = true) => {
		const keepU = smoothU;
		resize();
		unitPx = clamp(innerHeight * 0.78, 420, 860);
		track.style.height = `${Math.round(tl.total * unitPx + innerHeight)}px`;
		if (keep) scrollTo({ top: keepU * unitPx, behavior: 'instant' });
	};
	let lastW = 0, lastH = 0;
	const onResize = () => {
		const big = Math.abs(innerWidth - lastW) > 1 || Math.abs(innerHeight - lastH) > 140;
		lastW = innerWidth;
		lastH = innerHeight;
		if (big) layout(true);
		else resize();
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
	const anchorU = (u) => anchors.reduce((b, a) => (Math.abs(a - u) < Math.abs(b - u) ? a : b), anchors[0]);

	const applyAtmos = (a) => {
		const fog = /** @type {THREE.Fog} */ (scene.fog);
		fog.color.copy(a.fog);
		fog.near = a.fogNear;
		fog.far = a.fogFar;
		renderer.setClearColor(a.fog);
		hemi.color.copy(a.hemiSky);
		hemi.groundColor.copy(a.hemiGround);
		hemi.intensity = a.hemi;
		sun.color.copy(a.sun);
		sun.intensity = a.sunI;
		renderer.shadowMap.autoUpdate = a.sunI > 0.001; // no sun, no shadow pass
		sun.position.copy(a.sunDir).normalize();
		sun.shadow.camera.far = a.shadowFar;
		scene.environmentIntensity = a.env;
		AIR.fogSunColor.value.x = a.sun.r * a.fogSun;
		AIR.fogSunColor.value.y = a.sun.g * a.fogSun;
		AIR.fogSunColor.value.z = a.sun.b * a.fogSun;
		// people get a soft rim from the sky colour, so they read against any background
		RIM.uRimColor.value.copy(a.hemiSky).lerp(a.sun, 0.35);
		RIM.uRim.value = a.rim;
		sky.apply(a, time);
		sky.starU.uPR.value = post.scale * outDpr;
	};
	const _d = new THREE.Vector3();
	const sunToView = (cam) => {
		_d.copy(atm.skyDir).transformDirection(cam.matrixWorldInverse);
		const v = AIR.fogSunDir.value;
		v.x = _d.x;
		v.y = _d.y;
		v.z = _d.z;
	};

	// ── places ───────────────────────────────────────────────────────────
	/** what the surroundings look like from one spot: lights people, shows up in every reflection */
	function captureOne(z, p) {
		const keep = zones.map((q) => q.group?.visible), pi = lights.map((l) => l.intensity);
		for (const q of zones) if (q.group) q.group.visible = q === z || !!z.also?.includes(q.id);
		const hidden = [];
		z.group.traverse((ob) => {
			if (ob.isSkinnedMesh || ob.userData.noProbe) {
				if (ob.visible) hidden.push(ob);
				ob.visible = false;
			}
		});
		for (const l of lights) l.intensity = 0;
		const on = MIRROR.uMirrorOn.value;
		MIRROR.uMirrorOn.value = 0;
		sampleAtmos(tl, z.start + p.u + 0.01, atm);
		applyAtmos(atm);
		sky.group.position.set(z.origin[0] + p.at[0], z.origin[1] + p.at[1], z.origin[2] + p.at[2]);
		const rt = pmrem.fromScene(scene, 0, 0.05, 900, { size: mobile ? 64 : 128, position: sky.group.position });
		MIRROR.uMirrorOn.value = on;
		lights.forEach((l, i) => (l.intensity = pi[i]));
		for (const ob of hidden) ob.visible = true;
		zones.forEach((q, i) => q.group && (q.group.visible = keep[i]));
		return { u: p.u, tex: rt.texture };
	}
	/** one probe at a time, so the scene that is playing never stops for long */
	async function capture(z) {
		const envs = [];
		for (const p of z.probes ?? [{ u: 0, at: [0, 1.6, 0] }]) {
			envs.push(captureOne(z, p));
			if (shown) await breathe();
		}
		z.envs = envs;
	}

	/** let a frame through; there is never "idle" time while a scene is being drawn, so don't wait for it */
	const breathe = () => new Promise((r) => (shown && !document.hidden ? requestAnimationFrame(() => setTimeout(r, 0)) : setTimeout(r, 0)));
	/** build a place, warm up its shaders and textures, then let the camera in */
	function ensure(z) {
		if (z.ready) return z.ready;
		z.state = 'loading';
		z.ready = (async () => {
			const skies = [...new Set(z.atmosphere.map((a) => a.sky).filter(Boolean))];
			const [built] = await Promise.all([z.build(ctx), ...skies.map((s) => sky.load(s).catch(() => null))]);
			if (dead) return;
			z.group = built.group;
			z.update = built.update;
			z.group.position.set(...z.origin);
			z.group.traverse((ob) => {
				if (!ob.isMesh || ob.isSkinnedMesh) return;
				const m = ob.material;
				if (m && (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) && !m.transparent && !ob.userData.set) {
					ob.castShadow = ob.userData.noShadow ? false : true;
					ob.receiveShadow = true;
				}
			});
			z.group.visible = false;
			scene.add(z.group);
			await breathe();
			const texs = new Set();
			z.group.traverse((ob) => {
				for (const m of [ob.material].flat()) if (m) for (const k of ['map', 'normalMap', 'lightMap', 'aoMap', 'roughnessMap']) if (m[k]?.image) texs.add(m[k]);
			});
			// a few milliseconds of uploads per frame — more when the visitor is waiting at the door
			let t0 = performance.now();
			for (const t of texs) {
				renderer.initTexture(t);
				if (performance.now() - t0 < (state.waiting ? 30 : 4)) continue;
				await breathe();
				t0 = performance.now();
			}
			// Compile for the HDR target the frames are drawn into (the canvas needs other variants), and
			// hide the place again at once: drawing it before the driver is done would freeze the page.
			const rt = renderer.getRenderTarget();
			renderer.setRenderTarget(post.target);
			z.group.visible = true;
			const compiled = renderer.compileAsync(z.group, camera, scene);
			z.group.visible = false;
			renderer.setRenderTarget(rt);
			await compiled;
			if (dead) return;
			await breathe();
			await capture(z);
			z.state = 'ready';
		})();
		z.ready.catch((e) => {
			z.state = 'failed';
			// still needed? then it is asked for again — but not sixty times a second
			setTimeout(() => {
				z.ready = null;
				z.state = 'idle';
			}, 3000);
			console.error(`[story] ${z.id} failed`, e);
		});
		return z.ready;
	}

	// adaptive quality: step down the ladder while frames are slow
	let acc = 0, frames = 0, checkAt = 4, adapt = true;
	/** inspection camera for development: [x, y, z, lookX, lookY, lookZ, fov, focus] @type {number[] | null} */
	let view = null;

	function frame(now) {
		raf = requestAnimationFrame(frame);
		const dt = Math.min(0.05, (now - last) / 1000);
		last = now;
		if (document.hidden) return;
		time += dt;
		uTime.value = WIND.uTime.value = time;
		if (shown && adapt) {
			acc += dt;
			frames++;
			if (time > checkAt) {
				if (acc / frames > 1 / 42 && level < LADDER.length - 1) {
					level++;
					applyLevel();
				}
				acc = frames = 0;
				checkAt = time + 2;
			}
		}

		const target = clamp(scrollY / unitPx, 0, tl.total);
		let next = smoothU + (target - smoothU) * (1 - Math.exp(-dt * (reduced ? 14 : 4.2)));
		if (Math.abs(target - next) < 1e-4) next = target;
		// never enter a place that hasn't arrived yet: wait inside the flash at its door
		const here = zoneAt(smoothU);
		state.waiting = false;
		if (here.state === 'ready') {
			const i = zones.indexOf(here), a = zones[i - 1], b = zones[i + 1];
			if (frugal && shown && b?.state === 'idle') ensure(b);
			if (b && b.state !== 'ready' && next > b.start - 0.004) {
				next = b.start - 0.004;
				state.waiting = true;
				ensure(b);
			}
			if (a && a.state !== 'ready' && next < here.start + 0.004) {
				next = here.start + 0.004;
				state.waiting = true;
				ensure(a);
			}
		}
		smoothU = next;
		const u = smoothU;

		let cu = u;
		if (reduced) {
			cu = anchorU(u);
			if (cu !== lastAnchor) {
				if (lastAnchor >= 0) fadeK = 1;
				lastAnchor = cu;
			}
			fadeK = Math.max(0, fadeK - dt * 2.6);
		}
		let cam = sampleCamera(tl, cu, pos, look);
		if (view) {
			pos.fromArray(view);
			look.fromArray(view, 3);
			cam = { fov: view[6] ?? 40, roll: 0, focus: view[7] ?? pos.distanceTo(look) };
		}
		const aspect = width / height, narrow = clamp((1.15 - aspect) / 0.7);
		// tall screens step back a little — never far enough to end up inside something
		const far = pos.distanceTo(look), back = Math.min(0.3 * far, 5) * narrow * clamp((60 - far) / 20);
		pos.sub(look).multiplyScalar(1 + back / Math.max(far, 0.01)).add(look);
		cam.focus += back;
		const km = 1 - Math.exp(-dt * 2.5);
		mouse.sx += ((mouse.active ? clamp(mouse.ndcX, -1, 1) : 0) - mouse.sx) * km;
		mouse.sy += ((mouse.active ? clamp(mouse.ndcY, -1, 1) : 0) - mouse.sy) * km;
		fwd.subVectors(look, pos).normalize();
		right.crossVectors(fwd, UP).normalize();
		const sway = clamp(pos.distanceTo(look) / 6, 0.15, 1);
		if (!reduced) {
			// a hand-held camera never stands perfectly still
			pos.addScaledVector(right, (mouse.sx * 0.3 + Math.sin(time * 0.31) * 0.035 + Math.sin(time * 0.73) * 0.012) * sway);
			pos.addScaledVector(UP, (mouse.sy * 0.18 + Math.sin(time * 0.43 + 1) * 0.022) * sway);
		}
		camera.position.copy(pos);
		camera.up.copy(UP);
		camera.lookAt(look);
		if (cam.roll) camera.rotateZ(cam.roll);
		camera.fov = Math.min(80, cam.fov * (1 + 0.34 * narrow));

		// lens shift: keep the subject clear of the text panel
		const st = view ? null : stationAt(u);
		let tx = 0, ty = 0;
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
		camera.updateMatrixWorld();

		sampleAtmos(tl, u, atm);
		applyAtmos(atm);
		sunToView(camera);

		const cur = zoneAt(u);
		F.time = time;
		F.dt = dt;
		F.u = u;
		F.aspect = aspect;
		F.height = height;
		F.shown = shown;
		for (const l of lights) l.intensity = 0;
		for (const z of zones) {
			if (z.state !== 'ready') continue;
			const vis = z === cur || !!cur.also?.includes(z.id);
			z.group.visible = vis;
			if (vis) {
				F.uL = u - z.start;
				F.lights = z === cur ? lights : null;
				z.update(F);
			}
		}
		if (cur.envs) {
			let e = cur.envs[0];
			for (const q of cur.envs) if (u - cur.start >= q.u) e = q;
			if (scene.environment !== e.tex) scene.environment = e.tex;
		}
		sky.group.position.copy(camera.position);

		// a place can have one reflecting floor, for all of its span or part of it: 0 or { y: 0, u: [from, to] }
		const mz = cur.mirror, my = mz === undefined ? null : typeof mz === 'number' ? mz : u - cur.start >= mz.u[0] && u - cur.start <= mz.u[1] ? mz.y : null;
		const useMirror = cur.state === 'ready' && my !== null && LADDER[level].mirror > 0 && camera.position.y > cur.origin[1] + my;
		MIRROR.uMirrorOn.value = useMirror ? 1 : 0;
		if (useMirror) mirror.render(scene, camera, cur.origin[1] + my);
		focus = focus ? focus + (cam.focus - focus) * (1 - Math.exp(-dt * 6)) : cam.focus;
		post.render(scene, camera, {
			time, exposure: atm.exposure, bloom: atm.bloom, dof: atm.dof, focus, contrast: atm.contrast, sat: atm.sat, vignette: atm.vignette, lift: atm.lift, gain: atm.gain
		});

		// report to the UI
		const fl = sampleFlash(tl, u);
		let card = null, cardK = 0;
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
		if (state.waiting) state.flashK = Math.max(state.flashK, 1);
		onState(state);
	}

	// smooth, cancellable scroll to a story position
	let anim = 0, stopAnim = () => {};
	function goto(u, instant = false) {
		stopAnim();
		const y = clamp(u, 0, tl.total) * unitPx;
		if (instant) {
			scrollTo({ top: y, behavior: 'instant' });
			smoothU = clamp(u, 0, tl.total);
			sampleCamera(tl, smoothU, pos, look);
			focus = 0; // the next frame focuses at once
			return;
		}
		const y0 = scrollY, d = y - y0, t0 = performance.now(), dur = clamp(650 + Math.abs(d / unitPx) * 240, 650, 2800);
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
	const zoneOf = (id) => zones.find((z) => z.id === id) ?? zones.find((z) => z.id === tl.stations.find((s) => s.id === id)?.zone) ?? zones[0];

	// a black environment, so that the first shaders are already the ones that read reflections
	scene.environment = pmrem.fromScene(new THREE.Scene(), 0, 0.05, 10, { size: mobile ? 64 : 128 }).texture;

	// ── open the first place ─────────────────────────────────────────────
	layout(false);
	const first = zoneOf(o.start ?? 'prologue');
	let shownK = 0.1;
	const creep = setInterval(() => progress((shownK += (0.9 - shownK) * 0.06)), 120);
	try {
		await Promise.all([ensure(first), ...(first.also ?? []).map((id) => ensure(zoneOf(id)))]);
	} finally {
		clearInterval(creep);
	}
	progress(0.95);
	smoothU = clamp(scrollY / unitPx, 0, tl.total);
	if (first !== zones[0]) goto(o.start ? stationU(o.start) || chapterU(o.start) : 0, true);
	lastW = innerWidth;
	lastH = innerHeight;
	addEventListener('resize', onResize);
	addEventListener('pointermove', onMove, { passive: true });
	document.documentElement.addEventListener('pointerleave', onLeave);
	raf = requestAnimationFrame(frame);
	progress(1);

	/** the rest of the story (on desktops; phones fetch one chapter ahead), nearest chapters first */
	async function loadRest() {
		for (;;) {
			const i = zones.indexOf(zoneAt(smoothU)), rest = zones.filter((z) => z.state === 'idle');
			if (!rest.length || dead) return;
			rest.sort((a, b) => ((zones.indexOf(a) - i + 100) % 100) - ((zones.indexOf(b) - i + 100) % 100));
			await ensure(rest[0]).catch(() => {});
		}
	}

	return {
		total: tl.total,
		stations: tl.stations,
		chapters: tl.chapters,
		/** resolves when a chapter (or the chapter of a station) can be shown */
		prepare: (id) => {
			const z = zoneOf(id);
			return Promise.all([ensure(z), ...(z.also ?? []).map((a) => ensure(zoneOf(a)))]);
		},
		/** for profiling in dev tools */
		debug: {
			renderer, post, scene, zones, mirror, camera, lights, sun, gpu: gpu.name, tl, atm,
			get level() { return level; },
			set level(v) { level = v; applyLevel(); },
			setAdapt: (v) => (adapt = v),
			setView: (v) => (view = v),
			recapture: () => zones.filter((z) => z.state === 'ready').forEach(capture)
		},
		goto, stationU, chapterU,
		reveal() {
			shown = true;
			if (!frugal) setTimeout(loadRest, 600);
		},
		destroy() {
			dead = true;
			cancelAnimationFrame(raf);
			stopAnim();
			removeEventListener('resize', onResize);
			removeEventListener('pointermove', onMove);
			document.documentElement.removeEventListener('pointerleave', onLeave);
			post.dispose();
			mirror.dispose();
			pmrem.dispose();
			renderer.dispose();
		}
	};
}
