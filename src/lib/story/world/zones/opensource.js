// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// 06 · In the Open — open source. Above the clouds: an island whose lawn is a contribution
// graph, a tree whose trunk is `main` with branches merging back, repos orbiting. Then we dive.

import * as THREE from 'three';
import { Builder, cloud, canvasTexture, card, rr, FONTS, rng, ease, TAU, lerp } from '../kit.js';
import { projects } from '#lib/data.js';

const OPEN = {
	skyTop: '#2f86e8', skyHorizon: '#e6fff2', skyBottom: '#ffffff',
	fog: '#eaf6ff', fogNear: 70, fogFar: 300,
	hemiSky: '#e3f4ff', hemiGround: '#7f9f7a', hemi: 1.2,
	sun: '#fff6e0', sunI: 2.3, sunDir: [0.45, 0.8, 0.35], sunGlow: 0.7,
	stars: 0, bloom: 0.18, exposure: 0.95, rim: 0.18
};
const CLOUD_IN = { ...OPEN, fog: '#ffffff', fogNear: 1, fogFar: 26, bloom: 0.2 };

const GH = ['#ebedf0', '#9be9a8', '#40c463', '#30a14e', '#216e39'];

export default {
	id: 'opensource',
	origin: [600, 150, -320],
	span: 5.2,
	card: [0.4, 1.2],
	stations: {
		'opensource-intro': [1.2, 2.2],
		'opensource-repos': [2.8, 3.8]
	},
	shots: [
		{ u: 0.35, pos: [2, -40, 24], look: [0, -5, 10], fov: 54 },
		{ u: 0.8, pos: [9, -4, 32], look: [0, 3, 0], fov: 48 },
		{ u: 1.2, pos: [17, 6.5, 21], look: [0, 2.2, 0], fov: 44 },
		{ u: 2.2, pos: [16, 6, 19.5], look: [0, 2.2, 0], fov: 44 },
		{ u: 2.8, pos: [-0.5, 4.6, 11], look: [-6.5, 4.4, -4], fov: 46 },
		{ u: 3.8, pos: [0.2, 4.8, 10.2], look: [-6.5, 4.6, -4], fov: 46 },
		{ u: 4.3, pos: [10, 3.2, 13], look: [17, -12, 24], fov: 50 },
		{ u: 4.8, pos: [17, -16, 25], look: [19, -60, 31], fov: 56, roll: 0.25 },
		{ u: 5.2, pos: [19, -44, 30], look: [21, -100, 36], fov: 58, roll: 0.4 }
	],
	flashes: [{ u: 5.2, w: 0.42, color: '#ffffff' }],
	atmosphere: [
		{ u: 0, ...OPEN, fogNear: 20, fogFar: 160 },
		{ u: 0.9, ...OPEN },
		{ u: 4.4, ...OPEN },
		{ u: 5.0, ...CLOUD_IN }
	],

	/** @param {any} ctx */
	build(ctx) {
		const { mats } = ctx;
		const group = new THREE.Group();
		const b = new Builder();
		const s = new Builder();
		const gb = new Builder();
		const R = rng(73);

		// the cloud sea
		for (let i = 0; i < 52; i++) {
			const a = R() * TAU, r = 18 + R() * 140;
			cloud(s, Math.cos(a) * r, -44 + R() * 8, Math.sin(a) * r, { s: 2.2 + R() * 2.6, seed: i + 5, color: R() < 0.3 ? '#f1f6fb' : '#ffffff' });
		}
		// a few high clouds for depth
		for (let i = 0; i < 10; i++) cloud(s, (R() - 0.5) * 220, 34 + R() * 22, -130 - R() * 90, { s: 2.2 + R(), seed: i + 99 });

		// the island
		const top = new THREE.CylinderGeometry(15, 13.5, 2, 64, 1);
		s.add(top, '#5cb85c', { y: -1 });
		s.add(new THREE.TorusGeometry(14.95, 0.12, 6, 96), '#4a9a4a', { y: 0, rx: Math.PI / 2 });
		const rock = new THREE.ConeGeometry(13.4, 18, 14, 4);
		const rp = rock.getAttribute('position');
		for (let i = 0; i < rp.count; i++) {
			const y = rp.getY(i);
			if (y > 8.9) continue;
			const k = 1 + (R() - 0.5) * 0.22;
			rp.setXYZ(i, rp.getX(i) * k, y + (R() - 0.5) * 1.2, rp.getZ(i) * k);
		}
		b.add(rock, '#8a7562', { y: -11, rx: Math.PI });
		for (let i = 0; i < 9; i++) {
			const a = R() * TAU;
			b.ball(0.8 + R() * 1.4, 0, '#8a7562', { x: Math.cos(a) * (18 + R() * 8), y: -3 - R() * 10, z: Math.sin(a) * (18 + R() * 8) });
		}
		// grass tufts + flowers
		for (let i = 0; i < 60; i++) {
			const a = R() * TAU, r = 3 + R() * 11;
			b.cone(0.18, 0.45, 4, R() < 0.5 ? '#4caf50' : '#6cc56b', { x: Math.cos(a) * r, y: 0.2, z: Math.sin(a) * r });
			if (R() < 0.3) b.ball(0.09, 0, ['#ffd23f', '#ff62b4', '#ffffff'][(R() * 3) | 0], { x: Math.cos(a) * r + 0.2, y: 0.3, z: Math.sin(a) * r });
		}

		// the commit tree: trunk = main, branches split off and merge back
		const tx = -6.5, tz = -4;
		const tube = (pts, r, color, glow = 1) => {
			const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(tx + x, y, tz + z)));
			(glow > 1 ? gb : s).add(new THREE.TubeGeometry(curve, 40, r, 8, false), color, undefined, glow);
			return curve;
		};
		const main = tube([[0, 0, 0], [0.1, 2, 0.05], [-0.1, 4, 0], [0.05, 6, -0.05], [0, 8.4, 0]], 0.3, '#e9eef3');
		const feat = tube([[0, 1.4, 0], [1.4, 2.4, 0.5], [1.7, 3.6, 0.6], [0.9, 4.6, 0.3], [0, 5.2, 0]], 0.14, '#40c463', 1.6);
		const fix = tube([[0, 3.0, 0], [-1.5, 4.0, -0.6], [-1.7, 5.4, -0.7], [-0.8, 6.4, -0.3], [0, 6.9, 0]], 0.14, '#b98cff', 1.6);
		const docs = tube([[0, 6.0, 0], [1.2, 7.1, 0.4], [2.1, 8.4, 0.8], [2.6, 9.4, 1.0]], 0.12, '#ffb14e', 1.6);
		const nodes = [];
		for (const [c, n, col] of [[main, 9, '#ffffff'], [feat, 5, '#7ee787'], [fix, 5, '#d2b8ff'], [docs, 4, '#ffd28a']]) {
			for (let i = 0; i <= n; i++) {
				const p = /** @type {THREE.Curve<THREE.Vector3>} */ (c).getPoint(i / n);
				gb.sphere(c === main ? 0.22 : 0.16, 16, 12, String(col), { x: p.x, y: p.y, z: p.z }, 1.5);
				nodes.push(p);
			}
		}
		// canopy of glowing leaves (commits that made it)
		for (let i = 0; i < 46; i++) {
			const a = R() * TAU, r = R() * 2.6, h = 8.2 + R() * 2.4;
			gb.sphere(0.13 + R() * 0.1, 12, 9, GH[2 + ((R() * 3) | 0)], { x: tx + Math.cos(a) * r, y: h, z: tz + Math.sin(a) * r }, 1.3);
		}
		s.cyl(0.9, 1.2, 0.4, 10, '#7a6a55', { x: tx, y: 0.2, z: tz });

		group.add(b.build(mats.solid), s.build(mats.smooth), gb.build(mats.glow));

		// contribution graph — 26 weeks × 7 days
		const W = 26, D = 7, GAP = 0.62;
		const cells = W * D;
		const cubes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 1, 0.5), new THREE.MeshStandardMaterial({ roughness: 0.6, flatShading: true }), cells);
		const level = new Float32Array(cells);
		const col = new THREE.Color();
		for (let w = 0; w < W; w++) {
			for (let d = 0; d < D; d++) {
				const i = w * D + d;
				const wave = 0.5 + 0.5 * Math.sin(w * 0.45 + d * 0.3);
				const r = R();
				level[i] = r < 0.18 ? 0 : Math.min(4, Math.floor(wave * 3 + r * 2.2));
				cubes.setColorAt(i, col.set(GH[level[i]]));
			}
		}
		const gx0 = 3.5 - (W * GAP) / 2 + 2, gz0 = 2.5;
		group.add(cubes);

		// repos orbiting the island
		const repos = projects.filter((p) => p.link).slice(0, 9);
		/** @type {THREE.Mesh[]} */
		const cards = [];
		const ring = new THREE.Group();
		repos.forEach((p, i) => {
			const tex = canvasTexture(512, 288, (g, w, h) => {
				g.fillStyle = '#ffffff';
				rr(g, 4, 4, w - 8, h - 8, 26);
				g.fill();
				g.strokeStyle = '#d0d7de';
				g.lineWidth = 4;
				rr(g, 4, 4, w - 8, h - 8, 26);
				g.stroke();
				g.fillStyle = '#57606a';
				g.font = `500 24px ${FONTS.mono}`;
				g.fillText('owskar /', 32, 58);
				g.fillStyle = '#0969da';
				g.font = `700 40px ${FONTS.body}`;
				g.fillText(p.name.length > 20 ? p.name.slice(0, 19) + '…' : p.name, 32, 108);
				g.fillStyle = '#57606a';
				g.font = `500 24px ${FONTS.body}`;
				wrap(g, p.blurb, 32, 152, w - 64, 30, 2);
				g.fillStyle = ['#f1e05a', '#3572A5', '#ff3e00', '#563d7c'][i % 4];
				g.beginPath();
				g.arc(40, 248, 10, 0, TAU);
				g.fill();
				g.fillStyle = '#24292f';
				g.font = `500 24px ${FONTS.body}`;
				g.fillText(p.stack[0], 60, 256);
			});
			const m = card(tex, 3.2, 1.8, { side: THREE.DoubleSide });
			const a = (i / repos.length) * TAU;
			m.position.set(Math.cos(a) * 18.5, 4 + (i % 3) * 1.5, Math.sin(a) * 18.5);
			ring.add(m);
			cards.push(m);
		});
		group.add(ring);

		// me, on the island — and a second me for the skydive
		const me = ctx.makeAvatar();
		me.root.position.set(-3.2, 0.02, 0.6);
		me.root.rotation.y = 0.5;
		me.setPose('wave');
		group.add(me.root);
		const diver = ctx.makeAvatar();
		diver.setPose('skydive');
		group.add(diver.root);

		const m4 = new THREE.Matrix4();
		const q = new THREE.Quaternion();
		const pv = new THREE.Vector3();
		const sv = new THREE.Vector3();
		const fwd = new THREE.Vector3();
		const local = new THREE.Vector3();
		return {
			group,
			/** @param {any} f */
			update(f) {
				const u = f.uL, t = f.time;
				me.lookAt(f.camera.position);
				me.update(f.dt);
				// the graph grows in a wave as we arrive, then keeps breathing
				const grow = ease(u, 0.6, 1.9);
				for (let w = 0; w < W; w++) {
					for (let d = 0; d < D; d++) {
						const i = w * D + d;
						const k = ease(grow * 1.6 - w / W * 0.6, 0, 1);
						const h = (0.12 + level[i] * 0.42) * k * (1 + 0.06 * Math.sin(t * 2 + w * 0.4 + d)) + 0.02;
						pv.set(gx0 + w * GAP, h / 2, gz0 + d * GAP - 1);
						sv.set(1, h, 1);
						m4.compose(pv, q, sv);
						cubes.setMatrixAt(i, m4);
					}
				}
				cubes.instanceMatrix.needsUpdate = true;
				ring.rotation.y = t * 0.05;
				// repo cards always turn their readable side to the viewer
				for (const c of cards) c.lookAt(f.camera.position);
				// skydive: a second me falls just ahead of the camera
				diver.root.visible = u > 4.25;
				if (diver.root.visible) {
					f.camera.getWorldDirection(fwd);
					local.copy(f.camera.position).addScaledVector(fwd, 5.5);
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
