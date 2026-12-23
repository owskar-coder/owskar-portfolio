// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// 00 · Prologue — my room, late at night: me at the laptop, studying and building. When the page opens
// the room wakes up, light by light. Pieces of code drift up from the keyboard. Scrolling swings the
// camera over my shoulder and into the screen, and the screen opens chapter 01.

import * as THREE from 'three';
import { canvasTexture, liveCanvas, card, FONTS, rr, ease, lerp, clamp, TAU } from '../kit.js';
import { dust, halo, steam } from '../flame.js';

const NIGHT = {
	skyTop: '#04060f', skyHorizon: '#1a2140', skyBottom: '#03040a',
	sky: 'dusk', skyGain: 0.09, skyTint: '#8a9ae6', skyDir: [0.3, 0.05, -1],
	fog: '#0c1224', fogNear: 14, fogFar: 160,
	hemi: 0, sun: '#cfe2ff', sunI: 0.9, sunDir: [0.75, 0.5, 0.8], sunGlow: 0,
	stars: 0.3, bloom: 0.5, exposure: 1.7, rim: 0.4, env: 1, dof: 0.2, vignette: 0.3, sat: 1.05, shadowFar: 9
};

/** the cards that float round me: what the nights are made of */
const NOTES = [
	['#5b9bff', 'await build(idea)'],
	['#4fe0c8', 'git push origin main'],
	['#ff62b4', 'O(n log n)'],
	['#ffd166', 'SELECT * FROM life;'],
	['#b98cff', 'while (true) learn();'],
	['#39d353', '✓ all tests passed'],
	['#ff8f5a', 'npm run ship']
];

const K = '#c792ea', T = '#e6edf3', S = '#c3e88d', F = '#82aaff', C = '#6d7ca6', N = '#f78c6c';
const CODE = [
	[[C, '// 11:48 pm — one more problem']],
	[[K, 'function'], [F, ' shortestPath'], [T, '(graph, from, to) {']],
	[[K, '  const'], [T, ' seen = '], [K, 'new'], [F, ' Set'], [T, '([from]);']],
	[[K, '  const'], [T, ' queue = [[from]];']],
	[[K, '  while'], [T, ' (queue.length) {']],
	[[K, '    const'], [T, ' path = queue.'], [F, 'shift'], [T, '();']],
	[[K, '    const'], [T, ' node = path.'], [F, 'at'], [T, '('], [N, '-1'], [T, ');']],
	[[K, '    if'], [T, ' (node === to) '], [K, 'return'], [T, ' path;']],
	[[K, '    for'], [T, ' ('], [K, 'const'], [T, ' next '], [K, 'of'], [T, ' graph[node])']],
	[[K, '      if'], [T, ' (!seen.'], [F, 'has'], [T, '(next)) {']],
	[[T, '        seen.'], [F, 'add'], [T, '(next);']],
	[[T, '        queue.'], [F, 'push'], [T, '([...path, next]);']],
	[[T, '      }']],
	[[T, '  }']],
	[[T, '}']]
];
const CHARS = CODE.map((l) => l.reduce((n, [, s]) => n + s.length, 0)), TOTAL = CHARS.reduce((a, b) => a + b, 0);

export default {
	id: 'prologue',
	origin: [0, 0, 0],
	span: 2.6,
	probes: [{ u: 0, at: [0.2, 1.4, 1.3] }],
	shots: [
		{ u: 0, pos: [0.95, 1.6, 3.35], look: [0, 1.06, 0], fov: 30, focus: 3.3 },
		{ u: 0.75, pos: [1.1, 1.58, 3.0], look: [0, 1.06, 0], fov: 30, focus: 3.0 },
		{ u: 1.4, pos: [1.5, 1.72, 0.9], look: [0, 1.0, 0.3], fov: 40, focus: 1.6 },
		{ u: 2.0, pos: [0.46, 1.42, -0.4], look: [0, 0.88, 0.66], fov: 44, focus: 1.2 },
		{ u: 2.35, pos: [0.13, 1.04, 0.26], look: [0, 0.86, 0.69], fov: 44, focus: 0.5 },
		{ u: 2.6, pos: [0.0, 0.89, 0.53], look: [0, 0.852, 0.712], fov: 44, focus: 0.2 }
	],
	stations: { hello: [0, 0.8] },
	flashes: [{ u: 2.6, w: 0.36, color: '#ffdca8' }],
	atmosphere: [
		{ u: 0, ...NIGHT },
		{ u: 1.2, ...NIGHT },
		{ u: 2.6, ...NIGHT, dof: 0, exposure: 1.2 }
	],

	/** @param {any} ctx */
	async build(ctx) {
		const { uTime } = ctx;
		const [set] = await Promise.all([ctx.loadSet('study', { props: true, sun: false }), ctx.people('me')]);
		const group = new THREE.Group();
		group.add(set.group);
		for (const g of set.glows.lap ?? []) g.visible = false; // the live screen takes its place

		const me = ctx.person('me', { pose: 'type' });
		group.add(me.root);

		// the laptop's screen, drawn live
		const scr = liveCanvas(1024, 630), [hx, hy, hz, tilt] = set.extras.hinge;
		const lid = new THREE.Group(), face = card(scr.tex, 0.33, 0.203, { transparent: false, glow: 1.15, fog: false });
		lid.position.set(hx, hy, hz);
		lid.rotation.x = tilt;
		face.position.set(0, 0.1155, -0.0013);
		face.rotation.y = Math.PI;
		lid.add(face);
		group.add(lid);

		// glass cards of code
		const notes = NOTES.map(([c, s], i) => {
			const w = 200 + s.length * 24, tex = canvasTexture(w, 128, (g) => {
				rr(g, 4, 4, w - 8, 120, 26);
				g.fillStyle = 'rgba(10, 18, 34, 0.72)';
				g.fill();
				g.lineWidth = 3;
				g.strokeStyle = c;
				g.globalAlpha = 0.8;
				g.stroke();
				g.globalAlpha = 1;
				g.fillStyle = c;
				g.beginPath();
				g.arc(56, 64, 11, 0, TAU);
				g.fill();
				g.fillStyle = '#f2f7ff';
				g.font = `500 40px ${FONTS.mono}`;
				g.fillText(s, 92, 78);
			});
			const m = card(tex, w / 1150, 128 / 1150, { glow: 1.25, fog: false, side: THREE.DoubleSide });
			m.material.alphaTest = 0.12; // written to depth, so the lens blur leaves the words sharp
			m.userData = { a: (i / NOTES.length) * TAU, r: 0.98 + (i % 2) * 0.2, y: 1.02 + ((i * 0.41) % 1) * 0.95 };
			m.userData.noProbe = true;
			group.add(m);
			return m;
		});

		const glow = halo('#7fc4ff', 1.5, 0.06);
		glow.position.set(0, 0.95, 0.5);
		const lamp = halo('#ffb266', 1.3, 0.14);
		lamp.position.set(-0.78, 1.1, 0.6);
		const mug = steam(5, { color: '#dfeaff', opacity: 0.08, r0: 0.012, r1: 0.05, h: 0.22, spread: 0.012, speed: 0.16, uTime });
		mug.position.set(0.42, 0.82, 0.5);
		group.add(glow, lamp, mug, dust(ctx.mobile ? 70 : 170, [-2.6, 0.4, -1.8, 2.8, 2.5, 2.4], { color: '#bcd4ff', size: 0.007, opacity: 0.35, uTime }));

		let born = -1, drawn = -1;
		return {
			group,
			/** @param {any} f frame */
			update(f) {
				if (born < 0 && f.shown) born = f.time;
				const t = f.time, u = f.uL, age = ctx.reduced ? 99 : born < 0 ? 0 : t - born;
				const m = ease(u, 0.7, 1.7), arrive = ease(age, 1.0, 2.8);
				// studying; a glance up at the visitor now and then
				if (Math.sin(t * 0.42 - 0.9) > 0.1 && u < 1) me.lookAt(f.camera.position);
				else me.lookOn = false;
				me.update(f.dt);

				// the screen is first, then the lamp, then the room
				set.uBake.value = set.bake * (0.06 + 0.94 * ease(age, 0.5, 2.0));
				lamp.material.opacity = ease(age, 0.5, 1.4);
				if (f.lights) {
					const [a, b] = f.lights, busy = 1 + 0.03 * Math.sin(t * 7.3);
					a.color.set('#a8d4ff');
					a.decay = b.decay = 2;
					a.distance = 1.7;
					a.intensity = 0.42 * busy;
					a.position.set(0, 1.0, 0.56).add(group.position);
					b.color.set('#ffb266');
					b.distance = 3;
					b.intensity = 0.75 * ease(age, 0.5, 1.4);
					b.position.set(-0.76, 1.12, 0.58).add(group.position);
				}

				notes.forEach((n, i) => {
					const d = n.userData, a = d.a + t * 0.11, r = d.r * lerp(0.2, 1, arrive) * (1 + m * 1.2);
					n.position.set(0.05 + Math.sin(a) * r * 1.15, lerp(0.95, d.y, arrive) + Math.sin(t * 0.8 + i * 1.9) * 0.03 + m * 0.5, 0.1 + Math.cos(a) * r * 0.75);
					n.lookAt(f.camera.position);
					// the ones that pass in front of my face fade out for a moment
					const front = clamp((Math.cos(a) - 0.15) / 0.5) * clamp((0.95 - Math.abs(Math.sin(a))) / 0.3);
					n.material.opacity = arrive * (1 - m) * (1 - front * 0.95);
					n.visible = n.material.opacity > 0.01;
				});

				if (t - drawn > 0.07) {
					drawn = t;
					drawScreen(scr.g, scr.w, scr.h, t, ease(u, 1.75, 2.35));
					scr.tex.needsUpdate = true;
				}
			}
		};
	}
};

/** the editor; `open` 0 → 1 slides chapter 01 over it */
function drawScreen(g, w, h, t, open) {
	g.fillStyle = '#0b1020';
	g.fillRect(0, 0, w, h);
	g.fillStyle = '#121a33';
	g.fillRect(0, 0, w, 46);
	['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => {
		g.fillStyle = c;
		g.beginPath();
		g.arc(26 + i * 25, 23, 8, 0, TAU);
		g.fill();
	});
	g.font = `500 21px ${FONTS.mono}`;
	g.fillStyle = '#8aa2d6';
	g.fillText('practice/shortest-path.js', 124, 30);
	// typed a little faster than I do
	const cyc = t % 34, typed = Math.min(TOTAL, cyc * 15);
	let left = typed, cx = 62, cy = 84;
	CODE.forEach((parts, i) => {
		const y = 84 + i * 32;
		g.fillStyle = '#3d4b70';
		g.fillText(String(i + 1).padStart(2, ' '), 16, y);
		let x = 62;
		for (const [c, s] of parts) {
			if (left <= 0) break;
			const cut = s.slice(0, Math.ceil(left));
			g.fillStyle = c;
			g.fillText(cut, x, y);
			x += g.measureText(cut).width;
			left -= s.length;
			cx = x;
			cy = y;
		}
	});
	if (t % 1 < 0.55 || typed < TOTAL) {
		g.fillStyle = '#4fe0c8';
		g.fillRect(cx + 3, cy - 19, 11, 24);
	}
	const ok = clamp((cyc - TOTAL / 15 - 0.6) / 0.5);
	g.fillStyle = '#0f1730';
	g.fillRect(0, h - 58, w, 58);
	g.fillStyle = ok ? '#5ff0a0' : '#8aa2d6';
	g.fillText(ok ? '✓ 12 / 12 cases passed' : '● writing…', 22, h - 22);
	if (open > 0) {
		const y = h * (1 - open);
		const q = g.createLinearGradient(0, y, 0, y + h);
		q.addColorStop(0, '#ffcf8a');
		q.addColorStop(1, '#ff9f45');
		g.fillStyle = q;
		g.fillRect(0, y, w, h);
		g.fillStyle = '#2a1408';
		g.textAlign = 'center';
		g.font = `500 30px ${FONTS.mono}`;
		g.fillText('open chapter-01', w / 2, y + h * 0.36);
		g.font = `italic 400 104px ${FONTS.display}`;
		g.fillText('Where it began', w / 2, y + h * 0.56);
		g.textAlign = 'left';
	}
}
