// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// 00 · Prologue — me, on a small stage in the dark, holding a lit candle from the family
// business. The flame lights my face; six small tokens of the chapters ahead float around me.
// Scrolling pushes the camera into the flame — and the flame is where chapter 01 begins.

import * as THREE from 'three';
import { Builder, canvasTexture, ease, lerp, clamp, TAU } from '../kit.js';
import { FlameField } from '../flame.js';

const NIGHT = {
	skyTop: '#05030a', skyHorizon: '#170d14', skyBottom: '#030205',
	fog: '#0b0710', fogNear: 8, fogFar: 34,
	hemiSky: '#7a7393', hemiGround: '#1c120c', hemi: 0.42,
	sun: '#ffdcb4', sunI: 1.05, sunDir: [-0.55, 0.95, 0.75], sunGlow: 0,
	stars: 0.55, bloom: 0.5, exposure: 1.0, rim: 0.5
};

// where the candle sits in my cupped hands (character space, from the 'hold' pose)
const HOLD = { x: 0, y: 1.2, z: 0.33 };

export default {
	id: 'prologue',
	origin: [0, 0, 0],
	span: 2.6,
	shots: [
		{ u: 0, pos: [0, 1.42, 4.7], look: [0, 1.22, 0], fov: 32 },
		{ u: 0.75, pos: [0.18, 1.44, 4.15], look: [0, 1.25, 0], fov: 32 },
		{ u: 1.5, pos: [0.75, 1.42, 2.35], look: [0, 1.3, 0.2], fov: 36 },
		{ u: 2.15, pos: [0.14, 1.38, 1.02], look: [0, 1.34, 0.32], fov: 42 },
		{ u: 2.6, pos: [0, 1.37, 0.46], look: [0, 1.36, 0.25], fov: 52 }
	],
	stations: { hello: [0, 0.8] },
	flashes: [{ u: 2.6, w: 0.4, color: '#ffe7c2' }],
	atmosphere: [
		{ u: 0, ...NIGHT },
		{ u: 1.2, ...NIGHT },
		{ u: 2.6, ...NIGHT, skyHorizon: '#2a1206', fog: '#1a0a04', stars: 0.3, bloom: 0.62, exposure: 1.05 }
	],

	/** @param {any} ctx */
	build(ctx) {
		const { mats } = ctx;
		const group = new THREE.Group();
		const flames = new FlameField(4, ctx.uTime);
		group.add(flames.mesh);

		// floor: a warm pool of light on dark stone, fading to nothing
		const floorTex = canvasTexture(512, 512, (g, w, h) => {
			const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
			grd.addColorStop(0, '#3a2c24');
			grd.addColorStop(0.35, '#211915');
			grd.addColorStop(1, '#070508');
			g.fillStyle = grd;
			g.fillRect(0, 0, w, h);
		});
		const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 64), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.82, metalness: 0 }));
		floor.rotation.x = -Math.PI / 2;
		group.add(floor);
		// a low round stage with a thin warm edge
		const s = new Builder();
		const gb = new Builder();
		s.cyl(1.35, 1.42, 0.1, 64, '#2b221d', { y: 0.05 });
		s.cyl(1.2, 1.2, 0.012, 64, '#3a2e26', { y: 0.104 });
		gb.add(new THREE.TorusGeometry(1.395, 0.008, 4, 96), '#ffb35c', { y: 0.1, rx: Math.PI / 2 }, 0.9);
		group.add(s.build(mats.smooth, 'prologue-stage'), gb.build(mats.glow, 'prologue-glow'));

		// me, holding the candle
		const me = ctx.makeAvatar();
		me.setPose('hold');
		me.root.position.set(0, 0.1, 0);
		group.add(me.root);
		// the candle rides on my chest bone, so it moves with my hands as I breathe
		const candle = new THREE.Group();
		const cb = new Builder();
		cb.cyl(0.024, 0.024, 0.1, 20, '#f27aa8', { y: 0.05 });
		cb.cyl(0.0245, 0.0245, 0.02, 20, '#f6f0e6', { y: 0.01 });
		cb.cyl(0.0245, 0.0245, 0.022, 20, '#f6f0e6', { y: 0.109 });
		cb.cyl(0.0018, 0.0018, 0.014, 5, '#2a1d14', { y: 0.127 });
		candle.add(cb.build(mats.smooth));
		const tip = new THREE.Object3D();
		tip.position.y = 0.133;
		candle.add(tip);
		const chestRest = me.J.chest;
		candle.position.set(HOLD.x - chestRest[0], HOLD.y - 0.03 - chestRest[1], HOLD.z - chestRest[2]);
		me.chest.add(candle);
		const flameI = flames.add(0, 0, 0, 0.075);

		// six tokens of the chapters ahead, orbiting slowly
		const tokens = [tokenCandle, tokenLaptop, tokenParcel, tokenCap, tokenTrophy, tokenBranch].map((make, i) => {
			const t = make(mats);
			const a = (i / 6) * TAU + 0.35;
			t.group.userData = { a, r: 0.92 + (i % 2) * 0.2, y: 0.95 + ((i * 0.37) % 1) * 1.05, spin: 0.4 + (i % 3) * 0.15 };
			group.add(t.group);
			return t;
		});
		const tokenFlame = flames.add(0, 0, 0, 0.05);

		// warm glow behind me, so dark hair and hoodie read as a silhouette
		const glowTex = canvasTexture(256, 256, (g) => {
			const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
			grd.addColorStop(0, 'rgba(255,160,90,0.7)');
			grd.addColorStop(0.4, 'rgba(255,100,50,0.22)');
			grd.addColorStop(1, 'rgba(255,80,30,0)');
			g.fillStyle = grd;
			g.fillRect(0, 0, 256, 256);
		});
		const glowMat = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
		const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glowMat);
		glow.position.set(0, 1.55, -1.6);
		glow.scale.setScalar(5.5);
		group.add(glow);

		// slow dust motes in front of and behind me, for depth
		const DN = ctx.mobile ? 260 : 520;
		const dp = new Float32Array(DN * 3);
		for (let i = 0; i < DN; i++) {
			dp[i * 3] = (Math.random() - 0.5) * 12;
			dp[i * 3 + 1] = Math.random() * 5;
			dp[i * 3 + 2] = (Math.random() - 0.5) * 9 - 0.5;
		}
		const dg = new THREE.BufferGeometry();
		dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
		const dust = new THREE.Points(
			dg,
			new THREE.PointsMaterial({ color: new THREE.Color('#ffcf9a'), size: 0.02, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending })
		);
		group.add(dust);

		const v = new THREE.Vector3();
		const camLocal = new THREE.Vector3();
		let born = -1;
		return {
			group,
			/** @param {any} f frame */
			update(f) {
				if (born < 0 && f.shown) born = f.time;
				const age = born < 0 ? 0 : f.time - born;
				const m = ease(f.uL, 0.55, 1.9); // 0 → 1 as we push in toward the flame
				me.lookAt(f.camera.position);
				me.update(f.dt);

				// the flame in my hands, and the light it throws on my face
				group.updateMatrixWorld();
				tip.getWorldPosition(v);
				group.worldToLocal(v);
				flames.set(flameI, v.x, v.y, v.z, 0.075 + m * 0.02);
				if (f.lights) {
					const l = f.lights[0];
					l.color.set('#ffae5c');
					l.decay = 1;
					l.distance = 5;
					l.intensity = (0.42 + Math.sin(f.time * 11) * 0.03 + Math.sin(f.time * 23) * 0.02) * (1 + m * 0.6);
					tip.getWorldPosition(l.position);
					l.position.y += 0.06;
					l.position.z += 0.04;
				}

				// tokens: arrive after the loader lifts, orbit, then scatter as we dive in
				const arrive = ctx.reduced ? 1 : clamp(ease(age, 0.3, 2.2));
				camLocal.copy(f.camera.position);
				group.worldToLocal(camLocal);
				tokens.forEach((t, i) => {
					const d = t.group.userData;
					const a = d.a + f.time * 0.16;
					const r = d.r * lerp(1.8, 1, arrive) * (1 + m * 1.6);
					t.group.position.set(0.18 + Math.sin(a) * r, d.y + Math.sin(f.time * 0.9 + i) * 0.05 + m * (i % 2 ? 0.6 : -0.4), Math.cos(a) * r * 0.8);
					t.group.rotation.y = f.time * d.spin + i;
					t.group.scale.setScalar(Math.max(0.001, arrive * (1 - ease(m, 0.4, 1))));
					if (t.flame) {
						t.flame.getWorldPosition(v);
						group.worldToLocal(v);
						flames.set(tokenFlame, v.x, v.y, v.z, 0.045 * t.group.scale.x);
					}
				});

				glowMat.opacity = 0.55 + m * 0.35;
				glow.scale.setScalar(5.5 + m * 1.2 + Math.sin(f.time * 7) * 0.04 * m);
				dust.rotation.y = f.time * 0.02;
			}
		};
	}
};

// ── the six tokens: small, finished objects in each chapter's colour ─────────

function token(build) {
	const group = new THREE.Group();
	const s = new Builder();
	const gb = new Builder();
	const extra = build(s, gb, group) ?? {};
	return { group, s, gb, ...extra };
}
function finish(t, mats) {
	t.group.add(t.s.build(mats.smooth));
	if (t.gb.size) t.group.add(t.gb.build(mats.glow));
	return t;
}

/** 01 · a pink candle with white moulded ends */
function tokenCandle(mats) {
	const t = token((s) => {
		s.cyl(0.05, 0.05, 0.2, 24, '#f27aa8', { y: 0 });
		s.cyl(0.051, 0.054, 0.04, 24, '#f6f0e6', { y: -0.11 });
		s.cyl(0.051, 0.051, 0.04, 24, '#f6f0e6', { y: 0.12 });
		s.cyl(0.003, 0.003, 0.025, 5, '#2a1d14', { y: 0.152 });
	});
	const flame = new THREE.Object3D();
	flame.position.y = 0.16;
	t.group.add(flame);
	t.flame = flame;
	return finish(t, mats);
}

/** 02 · an open laptop with a code-blue screen */
function tokenLaptop(mats) {
	const t = token((s, gb) => {
		s.box(0.3, 0.016, 0.2, '#b8bec8', { y: -0.06 });
		s.box(0.3, 0.2, 0.012, '#b8bec8', { y: 0.03, z: -0.1, rx: -0.22 });
		gb.box(0.27, 0.17, 0.002, '#4f8fff', { y: 0.032, z: -0.092, rx: -0.22 }, 0.9);
		for (let i = 0; i < 4; i++) gb.box(0.08 + (i % 2) * 0.06, 0.012, 0.003, i === 1 ? '#ffd27a' : '#bfe0ff', { x: -0.06 + (i % 2) * 0.03, y: 0.08 - i * 0.03, z: -0.088 + i * 0.007, rx: -0.22 }, 1);
		s.box(0.24, 0.004, 0.1, '#8a919c', { y: -0.051, z: 0.02 });
	});
	return finish(t, mats);
}

/** 03 · a client parcel, tied with a pink ribbon */
function tokenParcel(mats) {
	const t = token((s) => {
		s.box(0.2, 0.16, 0.2, '#c99a66', {});
		s.box(0.205, 0.165, 0.035, '#ff62b4', {});
		s.box(0.035, 0.165, 0.205, '#ff62b4', {});
		s.add(new THREE.TorusGeometry(0.035, 0.012, 8, 16), '#ff62b4', { x: -0.03, y: 0.095, rz: 0.5 });
		s.add(new THREE.TorusGeometry(0.035, 0.012, 8, 16), '#ff62b4', { x: 0.03, y: 0.095, rz: -0.5 });
	});
	return finish(t, mats);
}

/** 04 · a graduation cap with a gold tassel */
function tokenCap(mats) {
	const t = token((s) => {
		s.box(0.28, 0.018, 0.28, '#1c1f2a', { y: 0.04, ry: Math.PI / 4 });
		s.cyl(0.09, 0.1, 0.07, 24, '#1c1f2a', { y: 0.0 });
		s.cyl(0.012, 0.012, 0.012, 8, '#e0a400', { y: 0.054 });
		s.cyl(0.004, 0.004, 0.1, 5, '#e0a400', { x: 0.12, y: -0.005, z: 0.0 });
		s.cyl(0.012, 0.02, 0.04, 8, '#e0a400', { x: 0.12, y: -0.07 });
	});
	return finish(t, mats);
}

/** 05 · a gold trophy */
function tokenTrophy(mats) {
	const t = token((s) => {
		const cup = new THREE.LatheGeometry(
			[
				[0.0, 0.0],
				[0.03, 0.0],
				[0.055, 0.03],
				[0.07, 0.08],
				[0.075, 0.13],
				[0.072, 0.135]
			].map(([x, y]) => new THREE.Vector2(x, y)),
			24
		);
		s.add(cup, '#ffd23f', { y: 0.0 });
		s.add(new THREE.TorusGeometry(0.035, 0.008, 8, 16, Math.PI), '#ffd23f', { x: 0.075, y: 0.085, rz: -Math.PI / 2 });
		s.add(new THREE.TorusGeometry(0.035, 0.008, 8, 16, Math.PI), '#ffd23f', { x: -0.075, y: 0.085, rz: Math.PI / 2 });
		s.cyl(0.012, 0.016, 0.06, 12, '#ffd23f', { y: -0.03 });
		s.box(0.11, 0.035, 0.11, '#ff3d5e', { y: -0.075 });
	});
	return finish(t, mats);
}

/** 06 · a git branch: main, a feature branch, a merge */
function tokenBranch(mats) {
	const t = token((s) => {
		const g = '#2da44e';
		s.cyl(0.012, 0.012, 0.26, 10, g, { x: -0.05 });
		const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.05, -0.06, 0), new THREE.Vector3(0.07, -0.02, 0), new THREE.Vector3(0.06, 0.08, 0));
		s.add(new THREE.TubeGeometry(curve, 12, 0.012, 8, false), g);
		for (const [x, y] of [[-0.05, -0.12], [-0.05, 0.12], [0.06, 0.08]]) s.sphere(0.03, 16, 12, '#ffffff', { x, y });
		for (const [x, y] of [[-0.05, -0.12], [-0.05, 0.12], [0.06, 0.08]]) s.add(new THREE.TorusGeometry(0.03, 0.008, 8, 20), g, { x, y });
	});
	return finish(t, mats);
}
