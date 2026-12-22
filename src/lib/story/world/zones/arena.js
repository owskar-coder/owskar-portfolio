// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// 05 · The Arena — competitive programming. A neon contest arena: a live timer,
// problem cards turning "Accepted", a leaderboard, a podium — and a gold ring to rise through.

import * as THREE from 'three';
import { Builder, liveCanvas, canvasTexture, card, rr, FONTS, rng, ease, TAU } from '../kit.js';
import { npc } from '../character.js';

const RED = {
	skyTop: '#040104', skyHorizon: '#2a0612', skyBottom: '#050102',
	fog: '#1a050b', fogNear: 34, fogFar: 160,
	hemiSky: '#ff8a9a', hemiGround: '#1a0508', hemi: 0.8,
	sun: '#ffcf9a', sunI: 0.9, sunDir: [0.3, 0.7, 0.5], sunGlow: 0,
	stars: 0.45, bloom: 0.42, exposure: 1.0, rim: 0.45
};
const SKY = {
	skyTop: '#3f8fe8', skyHorizon: '#dff3ff', skyBottom: '#ffffff',
	fog: '#eef6ff', fogNear: 20, fogFar: 160,
	hemiSky: '#e6f4ff', hemiGround: '#9ab0c0', hemi: 1.2,
	sun: '#fff6e0', sunI: 2.2, sunDir: [0.4, 0.8, 0.3], sunGlow: 0.7,
	stars: 0, bloom: 0.25, exposure: 1.0
};

const PROBLEMS = [
	['A', 'Two Pointers', '#7ee787'],
	['B', 'Binary Search', '#7ee787'],
	['C', 'DP on Trees', '#7ee787'],
	['D', 'Shortest Paths', '#7ee787']
];

export default {
	id: 'arena',
	origin: [600, 0, -300],
	span: 4.8,
	card: [0, 0.7],
	stations: {
		'arena-intro': [0.7, 1.7],
		'arena-wins': [2.3, 3.3]
	},
	shots: [
		{ u: 0, pos: [0, 15, 32], look: [0, 4, -6], fov: 46, cut: true },
		{ u: 0.7, pos: [8, 4.6, 11], look: [-2, 4.2, -10], fov: 44 },
		{ u: 1.7, pos: [7.4, 4.4, 10], look: [-2, 4.2, -10], fov: 44 },
		{ u: 2.3, pos: [-7.5, 3.4, 5.5], look: [0.8, 2.6, -6], fov: 44 },
		{ u: 3.3, pos: [-7.0, 3.6, 5.0], look: [0.8, 2.8, -6], fov: 44 },
		{ u: 3.8, pos: [-1.5, 9, 3], look: [0, 34, -3], fov: 50 },
		{ u: 4.3, pos: [0, 30, 0.5], look: [0, 70, -2], fov: 54 },
		{ u: 4.8, pos: [0, 78, 1], look: [0, 130, -6], fov: 54 }
	],
	atmosphere: [
		{ u: 0, ...RED },
		{ u: 3.6, ...RED },
		{ u: 4.8, ...SKY }
	],

	/** @param {any} ctx */
	build(ctx) {
		const { mats } = ctx;
		const group = new THREE.Group();
		const b = new Builder();
		const s = new Builder();
		const gb = new Builder();
		const R = rng(57);

		// floor + neon rings + spokes
		s.cyl(24, 24.5, 0.3, 64, '#140a10', { y: -0.15 });
		b.box(300, 0.1, 300, '#0b0508', { y: -0.4 });
		for (const r of [8, 14, 20]) gb.add(new THREE.TorusGeometry(r, 0.05, 4, 96), '#ff3d5e', { y: 0.03, rx: Math.PI / 2 }, 1.6);
		for (let i = 0; i < 12; i++) {
			const a = (i / 12) * TAU;
			gb.box(0.05, 0.02, 15, '#ff3d5e', { x: Math.sin(a) * 15.5, y: 0.02, z: Math.cos(a) * 15.5, ry: a }, 1.4);
		}
		// stands with a crowd of phone lights
		for (let tier = 0; tier < 5; tier++) {
			const r = 27 + tier * 2.4;
			const n = 44;
			for (let i = 0; i < n; i++) {
				const a = (i / n) * TAU;
				if (Math.cos(a) > 0.86) continue; // gap toward the camera
				b.box(3.9, 1.0 + tier * 1.25, 2.4, tier % 2 ? '#2a0d16' : '#36111e', { x: Math.sin(a) * r, y: (1.0 + tier * 1.25) / 2, z: Math.cos(a) * r, ry: a });
				if (R() < 0.7) gb.box(0.09, 0.14, 0.02, R() < 0.6 ? '#fff4d6' : '#ffd23f', { x: Math.sin(a) * (r - 1.3) + (R() - 0.5) * 2.5, y: 1.4 + tier * 1.25, z: Math.cos(a) * (r - 1.3), ry: a }, 2.2);
			}
		}
		// spotlight rigs
		const beams = [];
		for (let i = 0; i < 4; i++) {
			const a = (i / 4) * TAU + 0.6;
			const x = Math.sin(a) * 30, z = Math.cos(a) * 30;
			b.box(0.4, 16, 0.4, '#2a2a33', { x, y: 8, z });
			gb.ball(0.5, 1, '#fff1d6', { x, y: 16.2, z }, 1.8);
			const beam = new THREE.Mesh(
				new THREE.ConeGeometry(3.2, 22, 24, 1, true).translate(0, -11, 0),
				new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff7a8a').multiplyScalar(0.13), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
			);
			beam.position.set(x, 16.2, z);
			beam.rotation.order = 'YXZ'; // tilt down first, then yaw toward the stage
			group.add(beam);
			beams.push({ beam, a });
		}

		// the contest clock
		b.box(13, 4.8, 0.5, '#1a0a12', { y: 7.6, z: -17 });
		b.box(0.4, 6, 0.4, '#2a2a33', { x: -5.5, y: 3, z: -17.3 });
		b.box(0.4, 6, 0.4, '#2a2a33', { x: 5.5, y: 3, z: -17.3 });
		const clock = liveCanvas(1024, 368);
		const clockFace = card(clock.tex, 12.4, 4.4, { transparent: false, glow: 1.1 });
		clockFace.position.set(0, 7.6, -16.73);
		group.add(clockFace);

		// leaderboard bars
		const lb = { x: 12, z: -8, ry: -0.9 };
		b.push({ x: lb.x, z: lb.z, ry: lb.ry });
		gb.push({ x: lb.x, z: lb.z, ry: lb.ry }); // the bars live on the glow builder
		b.box(6.4, 0.3, 1.6, '#1a0a12', { y: 0.15 });
		for (let i = 0; i < 8; i++) {
			const h = 6.2 - i * 0.62;
			gb.box(0.55, h, 0.55, i === 0 ? '#ffd23f' : '#ff3d5e', { x: -2.8 + i * 0.8, y: 0.3 + h / 2 }, i === 0 ? 1.15 : 0.85 + (8 - i) * 0.04);
		}
		b.cone(0.45, 0.6, 5, '#ffd23f', { x: -2.8, y: 6.9 });
		b.pop();
		gb.pop();

		// podium 2-1-3
		const pod = [[-2.3, 1.0, '2', '#c9d1d9'], [0, 1.5, '1', '#ffd23f'], [2.3, 0.7, '3', '#e3955a']];
		for (const [x, h, n, c] of pod) {
			b.box(2.2, Number(h), 2.0, '#2a0f1a', { x: Number(x), y: Number(h) / 2, z: -6 });
			gb.box(2.22, 0.06, 2.02, String(c), { x: Number(x), y: Number(h), z: -6 }, 1.4);
			gb.text(String(n), { size: 0.62, depth: 0.06, bevel: 0 }, String(c), { x: Number(x), y: Number(h) / 2 - 0.3, z: -4.96 }, 1.6);
		}

		// the gold ring overhead (we rise through it)
		s.add(new THREE.TorusGeometry(7, 0.6, 16, 72), '#d9a520', { y: 34, rx: Math.PI / 2 });
		gb.add(new THREE.TorusGeometry(7.65, 0.06, 4, 96), '#ffd23f', { y: 34, rx: Math.PI / 2 }, 2);
		gb.add(new THREE.TorusGeometry(6.35, 0.06, 4, 96), '#ffd23f', { y: 34, rx: Math.PI / 2 }, 2);

		group.add(b.build(mats.solid), s.build(mats.smooth), gb.build(mats.glow));

		// problem cards
		const cards = PROBLEMS.map(([letter, title, ok], i) => {
			const tex = canvasTexture(512, 300, (g, w, h) => {
				g.fillStyle = 'rgba(22,6,12,0.92)';
				rr(g, 4, 4, w - 8, h - 8, 28);
				g.fill();
				g.strokeStyle = 'rgba(255,61,94,0.8)';
				g.lineWidth = 5;
				rr(g, 4, 4, w - 8, h - 8, 28);
				g.stroke();
				g.fillStyle = '#ff3d5e';
				g.font = `700 92px ${FONTS.body}`;
				g.fillText(String(letter), 34, 112);
				g.fillStyle = '#f5e9ec';
				g.font = `700 42px ${FONTS.body}`;
				g.fillText(String(title), 120, 92);
				g.fillStyle = '#b98a95';
				g.font = `500 24px ${FONTS.mono}`;
				g.fillText('time limit 1s · 256 MB', 120, 130);
				g.fillStyle = String(ok);
				rr(g, 34, 186, 290, 72, 36);
				g.fill();
				g.fillStyle = '#06210f';
				g.font = `700 36px ${FONTS.body}`;
				g.fillText('✓ Accepted', 62, 234);
			});
			const m = card(tex, 3.0, 1.76, { glow: 1.08 });
			const a = -0.5 + i * 0.32;
			m.position.set(-8 + i * 2.4, 3.2 + (i % 2) * 1.4, -9 + i * 0.6);
			m.rotation.y = 0.45 - i * 0.08;
			group.add(m);
			return { m, base: m.position.y, a };
		});

		// confetti over the podium
		const CN = 140;
		const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.12, 0.07), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), CN);
		const cc = ['#ffd23f', '#ff3d5e', '#ffffff', '#58e6ff'].map((c) => new THREE.Color(c).multiplyScalar(1.14));
		const conf = Array.from({ length: CN }, (_, i) => {
			confetti.setColorAt(i, cc[i % cc.length]);
			return { x: (R() - 0.5) * 9, z: -6 + (R() - 0.5) * 5, ph: R(), sp: 0.25 + R() * 0.25, rx: R() * 6, ry: R() * 6 };
		});
		group.add(confetti);

		// me, champion — with second and third place either side, clapping
		const me = ctx.makeAvatar();
		me.root.position.set(0, 1.5, -6);
		me.setPose('cheer');
		group.add(me.root);
		const finalists = [
			[npc(101, { build: 'm', top: { kind: 'hoodie', color: '#3a86ff' } }), -2.3, 1.0, 0.15],
			[npc(102, { build: 'f', top: { kind: 'tee', color: '#06d6a0' } }), 2.3, 0.7, -0.15]
		].map(([look, x, y, ry]) => {
			const p = ctx.makePerson(look);
			p.root.position.set(x, y, -6);
			p.root.rotation.y = ry;
			p.setPose('clap');
			group.add(p.root);
			return p;
		});

		const m4 = new THREE.Matrix4();
		const q = new THREE.Quaternion();
		const e = new THREE.Euler();
		const p = new THREE.Vector3();
		const one = new THREE.Vector3(1, 1, 1);
		let lastDraw = -1;
		return {
			group,
			/** @param {any} f */
			update(f) {
				const t = f.time;
				me.lookAt(f.camera.position);
				me.update(f.dt);
				for (const p of finalists) p.update(f.dt);
				for (const { beam, a } of beams) {
					// R_y(a)·(0,0,-1) points from the rig back toward the centre
					beam.rotation.x = 0.8 + Math.sin(t * 0.6 + a) * 0.18; // lands ~12 m from centre
					beam.rotation.y = a + Math.sin(t * 0.4 + a * 2) * 0.35;
				}
				cards.forEach((c, i) => {
					c.m.position.y = c.base + Math.sin(t * 1.2 + i) * 0.15;
				});
				for (let i = 0; i < CN; i++) {
					const c = conf[i];
					const k = (t * c.sp + c.ph) % 1;
					p.set(c.x + Math.sin(t + i) * 0.3, 9 - k * 9, c.z);
					q.setFromEuler(e.set(c.rx + t * 3, c.ry + t * 2, 0));
					m4.compose(p, q, one);
					confetti.setMatrixAt(i, m4);
				}
				confetti.instanceMatrix.needsUpdate = true;
				if (t - lastDraw > 0.1) {
					lastDraw = t;
					drawClock(clock.g, clock.w, clock.h, t);
					clock.tex.needsUpdate = true;
				}
			}
		};
	}
};

function drawClock(g, w, h, t) {
	g.fillStyle = '#12050a';
	g.fillRect(0, 0, w, h);
	g.fillStyle = '#ff3d5e';
	g.font = `500 34px ${FONTS.mono}`;
	g.textAlign = 'center';
	g.fillText('● CONTEST ENDS IN', w / 2, 74);
	const left = Math.max(0, 7199 - Math.floor(t * 4) % 7200);
	const hh = String(Math.floor(left / 3600)).padStart(2, '0');
	const mm = String(Math.floor((left % 3600) / 60)).padStart(2, '0');
	const ss = String(left % 60).padStart(2, '0');
	g.fillStyle = '#ffe9ee';
	g.font = `700 170px ${FONTS.mono}`;
	g.fillText(`${hh}:${mm}:${ss}`, w / 2, 250);
	g.fillStyle = '#b98a95';
	g.font = `500 28px ${FONTS.mono}`;
	g.fillText('A ✓   B ✓   C ✓   D ✓      penalty 0', w / 2, 320);
	g.textAlign = 'left';
}
