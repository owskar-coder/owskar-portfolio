// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// 06 · In the Open — open source. Above the clouds: an island whose garden is a contribution
// graph, a tree whose trunk is `main` with branches merging back, repos orbiting. Then we dive.

import * as THREE from 'three';
import { canvasTexture, card, rr, FONTS, rng, ease, TAU, lerp } from '../kit.js';
import { cloudSea, puffs, water } from '../clouds.js';
import { projects } from '#lib/data.js';

const SUN = [-0.52, 0.6, 0.46];
const OPEN = {
	skyTop: '#2f86e8', skyHorizon: '#dceaf4', skyBottom: '#ffffff',
	sky: 'day', skyGain: 1.25, fog: '#dbe8f2', fogNear: 90, fogFar: 760, fogSun: 0.2,
	hemi: 0, sun: '#fff2d8', sunI: 4.2, sunDir: SUN, sunGlow: 0.2,
	stars: 0, bloom: 0.2, exposure: 1.55, contrast: 1.08, rim: 0.2, env: 1, dof: 0.06, vignette: 0.14, sat: 1.12, shadowFar: 60
};
const CLOUD_IN = { ...OPEN, fog: '#ffffff', fogNear: 1, fogFar: 26, bloom: 0.2, dof: 0, vignette: 0, exposure: 2.2 };

const GH = ['#d9dde3', '#9be9a8', '#40c463', '#30a14e', '#1d7a3a'];

export default {
	id: 'opensource',
	origin: [600, 150, -320],
	span: 5.2,
	card: [0.4, 1.2],
	probes: [{ u: 0, at: [2, 3, 7] }],
	stations: {
		'opensource-intro': [1.2, 2.2],
		'opensource-repos': [2.8, 3.8]
	},
	shots: [
		{ u: 0.35, pos: [2, -34, 26], look: [0, -4, 8], fov: 54 },
		{ u: 0.8, pos: [9, -5, 34], look: [0, 1, 0], fov: 48 },
		{ u: 1.2, pos: [9.8, 4.3, 15.6], look: [-0.6, 2.2, 0.2], fov: 45 },
		{ u: 2.2, pos: [8.8, 3.9, 14.2], look: [-0.6, 2.2, 0.2], fov: 45 },
		{ u: 2.8, pos: [-1.2, 3.4, 7.6], look: [-5.4, 3.6, -4], fov: 51 },
		{ u: 3.8, pos: [-0.7, 3.6, 7.0], look: [-5.4, 3.7, -4], fov: 51 },
		{ u: 4.3, pos: [10, 3.4, 14], look: [17, -12, 24], fov: 50 },
		{ u: 4.8, pos: [17, -14, 25], look: [19, -60, 31], fov: 56, roll: 0.25 },
		{ u: 5.2, pos: [19, -38, 30], look: [21, -100, 36], fov: 58, roll: 0.4 }
	],
	flashes: [{ u: 5.2, w: 0.42, color: '#ffffff' }],
	atmosphere: [
		{ u: 0, ...OPEN, fogNear: 14, fogFar: 130 },
		{ u: 0.35, ...OPEN, fogNear: 20, fogFar: 220 },
		{ u: 0.8, ...OPEN },
		{ u: 4.5, ...OPEN },
		{ u: 5.1, ...CLOUD_IN }
	],

	/** @param {any} ctx */
	async build(ctx) {
		const { uTime } = ctx;
		const [isle] = await Promise.all([ctx.loadSet('island', { props: true }), ctx.people('me', 'me-lite')]);
		const group = new THREE.Group(), X = isle.extras, R = rng(73);
		group.add(isle.group);

		// ── sky below ──
		const sea = cloudSea({ y: -42, depth: 15, light: '#ffffff', shade: '#7f9cc0', haze: '#dbe8f2', sun: SUN, uTime, cover: 0.2 });
		const list = [];
		for (let i = 0; i < 26; i++) {
			const a = R() * TAU, r = 34 + R() * 90;
			list.push([Math.cos(a) * r, -26 + R() * 14, Math.sin(a) * r - 10, 18 + R() * 24]);
		}
		for (let i = 0; i < 9; i++) list.push([(R() - 0.5) * 240, 16 + R() * 34, -110 - R() * 90, 30 + R() * 34]);
		for (const p of [[-15, -13, 9, 11], [13, -15, 12, 10], [4, -17, 20, 9]]) list.push(p);
		// far ones first, so they blend in the right order from the usual side
		list.sort((a, b) => a[2] - b[2]);
		group.add(sea, puffs(list, { light: '#ffffff', shade: '#9db3cc', uTime, opacity: 0.85 }));

		// ── water ──
		const stream = X.stream.map(([x, y, z]) => [x, y, z]), end = stream[stream.length - 1], drop = [];
		for (let i = 0; i <= 26; i++) {
			const k = i / 26;
			drop.push([end[0], end[1] + 0.02 - 30 * k ** 1.6, end[2] - 0.05 + 1.5 * Math.sqrt(k)]);
		}
		const pond = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#1f5a66', roughness: 0.06, metalness: 0.35, transparent: true, opacity: 0.88 }));
		pond.scale.set(2.05, 1, 1.35);
		pond.position.set(...X.pond);
		group.add(pond, water(stream, 1.7, { uTime, speed: 1.1 }), water(drop, (k) => 1.35 + k * 2.6, { uTime, fall: true, speed: 1.5 }));
		group.add(puffs([[end[0], -10, end[2] + 1.8, 6], [end[0] + 1, -17, end[2] + 2, 9], [end[0] - 1, -25, end[2] + 2, 13]], { light: '#ffffff', shade: '#dbe9f4', uTime, opacity: 0.35 }));

		// commits travelling along the branches
		const curves = Object.values(X.branches).map((p) => new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q))));
		const PER = 3, run = new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 7, 6) }), curves.length * PER);
		run.frustumCulled = false;
		group.add(run);

		// ── contribution graph — 26 weeks × 7 days ──
		const W = 26, D = 7, GAP = 0.54, cells = W * D;
		const box = new THREE.BoxGeometry(0.44, 1, 0.44).translate(0, 0.5, 0);
		const cubes = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ roughness: 0.42 }), cells);
		cubes.castShadow = cubes.receiveShadow = true;
		cubes.frustumCulled = false;
		const level = new Float32Array(cells), col = new THREE.Color();
		for (let w = 0; w < W; w++)
			for (let d = 0; d < D; d++) {
				const i = w * D + d, wave = 0.5 + 0.5 * Math.sin(w * 0.45 + d * 0.3), r = R();
				level[i] = r < 0.18 ? 0 : Math.min(4, Math.floor(wave * 3 + r * 2.2));
				cubes.setColorAt(i, col.set(GH[level[i]]));
			}
		const gx0 = 4.5 - ((W - 1) * GAP) / 2, gz0 = 3.2 - ((D - 1) * GAP) / 2;
		group.add(cubes);

		// ── repos orbiting the island ──
		const repos = projects.filter((p) => p.link).slice(0, 9), ring = new THREE.Group();
		const cards = repos.map((p, i) => {
			const tex = canvasTexture(768, 432, (g, w, h) => {
				g.fillStyle = '#ffffff';
				rr(g, 6, 6, w - 12, h - 12, 36);
				g.fill();
				g.strokeStyle = '#d0d7de';
				g.lineWidth = 5;
				g.stroke();
				g.fillStyle = '#57606a';
				g.font = `500 34px ${FONTS.mono}`;
				g.fillText('owskar /', 48, 86);
				g.fillStyle = '#0969da';
				g.font = `700 58px ${FONTS.body}`;
				g.fillText(p.name.length > 20 ? p.name.slice(0, 19) + '…' : p.name, 48, 160);
				g.fillStyle = '#57606a';
				g.font = `500 35px ${FONTS.body}`;
				wrap(g, p.blurb, 48, 226, w - 96, 45, 2);
				g.fillStyle = ['#f1e05a', '#3572A5', '#ff3e00', '#563d7c'][i % 4];
				g.beginPath();
				g.arc(62, 370, 15, 0, TAU);
				g.fill();
				g.fillStyle = '#24292f';
				g.font = `500 34px ${FONTS.body}`;
				g.fillText(p.stack[0], 92, 382);
			});
			const m = card(tex, 3.1, 1.74, { side: THREE.DoubleSide, glow: 0.8 });
			const a = (i / repos.length) * TAU;
			m.position.set(Math.cos(a) * 18.5, 4.4 + (i % 3) * 1.7, Math.sin(a) * 18.5);
			ring.add(m);
			return m;
		});
		group.add(ring);

		// me, on the island — and a second me for the skydive
		const me = ctx.person('me', { pose: 'wave' });
		// he walks round the graph and up to the tree
		const path = new THREE.CatmullRomCurve3([[1.4, 0.0, 6.4], [-2.2, 0.0, 6.0], [-4.0, 0.05, 3.2], [-4.5, 0.27, -2.5]].map((p) => new THREE.Vector3(...p)));
		const dir = new THREE.Vector3();
		let lastK = 0, pace = 0;
		group.add(me.root);
		const diver = ctx.person('me-lite', { pose: 'skydive', contact: false });
		group.add(diver.root);

		const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pv = new THREE.Vector3(), sv = new THREE.Vector3(), fwd = new THREE.Vector3(), local = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
		return {
			group,
			/** @param {any} f */
			update(f) {
				const u = f.uL, t = f.time;
				const k = ease(u, 2.1, 2.9);
				path.getPointAt(k, me.root.position);
				pace = lerp(pace, Math.min(1, Math.abs(k - lastK) * 400), 0.15);
				const back = k < lastK;
				lastK = k;
				const walking = pace > 0.1 && k > 0.001 && k < 0.999;
				me.setPose(walking ? 'walk' : 'wave');
				path.getTangentAt(k, dir);
				const to = walking ? Math.atan2(back ? -dir.x : dir.x, back ? -dir.z : dir.z) : 0.5;
				const turn = Math.atan2(Math.sin(to - me.root.rotation.y), Math.cos(to - me.root.rotation.y));
				me.root.rotation.y += turn * (1 - Math.exp(-f.dt * 7));
				me.root.visible = u > 0.5 && u < 4.7;
				me.lookAt(f.camera.position);
				me.update(f.dt);
				// the graph grows in a wave as we arrive, then keeps breathing
				const grow = ease(u, 0.6, 1.9);
				for (let w = 0; w < W; w++)
					for (let d = 0; d < D; d++) {
						const i = w * D + d, k = ease(grow * 1.6 - (w / W) * 0.6, 0, 1);
						pv.set(gx0 + w * GAP, 0.09, gz0 + d * GAP);
						sv.set(1, (0.07 + level[i] * 0.36) * k * (1 + 0.05 * Math.sin(t * 2 + w * 0.4 + d)) + 0.02, 1);
						cubes.setMatrixAt(i, m4.compose(pv, q, sv));
					}
				cubes.instanceMatrix.needsUpdate = true;
				let n = 0;
				for (const c of curves) for (let k = 0; k < PER; k++) run.setMatrixAt(n++, m4.compose(c.getPoint((t * 0.12 + k / PER) % 1, pv), q, one));
				run.instanceMatrix.needsUpdate = true;
				ring.rotation.y = t * 0.05;
				for (const c of cards) c.lookAt(f.camera.position);
				sea.material.uniforms.uFade.value = 1;
				// skydive: a second me falls just ahead of the camera
				diver.root.visible = u > 4.25;
				if (diver.root.visible) {
					f.camera.getWorldDirection(fwd);
					local.copy(f.camera.position).addScaledVector(fwd, 5.0);
					group.worldToLocal(local);
					local.y -= 0.6;
					diver.root.position.lerp(local, u < 4.35 ? 1 : 0.15);
					diver.root.rotation.y = lerp(diver.root.rotation.y, 0.4 + Math.sin(t * 0.8) * 0.2, 0.1);
					diver.update(f.dt);
				}
			}
		};
	}
};

function wrap(g, text, x, y, maxW, lh, maxLines) {
	const words = text.split(' ');
	let line = '';
	let n = 0;
	for (const w of words) {
		const test = line ? line + ' ' + w : w;
		if (g.measureText(test).width > maxW && line) {
			g.fillText(n === maxLines - 1 ? line + '…' : line, x, y + n * lh);
			n++;
			line = w;
			if (n >= maxLines) return;
		} else line = test;
	}
	if (n < maxLines) g.fillText(line, x, y + n * lh);
}
