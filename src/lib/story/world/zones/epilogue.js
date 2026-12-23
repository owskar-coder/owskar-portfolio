// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// 07 · The Next Chapter — the laptop from the very first scene, now as large as a stage, on a desk
// above the clouds. I stand on it while it takes an idea to a finished product: code on the left, the
// product assembling itself on the right, then lift-off. And again. The next one could be yours.

import * as THREE from 'three';
import { liveCanvas, card, FONTS, rr, ease, clamp, lerp, rng, TAU } from '../kit.js';
import { halo, dust, steam } from '../flame.js';
import { cloudSea, puffs } from '../clouds.js';

const SUN = [-0.8, 0.3, -0.42];
const DAWN = {
	skyTop: '#141a4a', skyHorizon: '#ff9f8a', skyBottom: '#5a5a86',
	sky: 'dawn', skyGain: 0.62, skyTint: '#ffd2d8', fog: '#b9879c', fogNear: 90, fogFar: 760, fogSun: 0.8,
	hemi: 0, sun: '#ffb08a', sunI: 2.4, sunDir: SUN, sunGlow: 0.35,
	stars: 0.35, bloom: 0.45, exposure: 1.75, contrast: 1.16, rim: 0.7, env: 1, dof: 0.08, vignette: 0.24, sat: 1.08, shadowFar: 60
};

/** one idea → product cycle, in seconds */
const CYCLE = 17, SHIP = 12.2;

export default {
	id: 'epilogue',
	origin: [600, 0, -600],
	span: 2.3,
	card: [0.15, 0.95],
	probes: [{ u: 0, at: [2.6, 2.6, 4.5] }],
	stations: { contact: [1.0, 2.35] },
	shots: [
		{ u: 0, pos: [7, 38, 24], look: [0, 0, -4], fov: 52, cut: true },
		{ u: 0.6, pos: [6.0, 7.2, 21], look: [2.6, 4.0, -2.4], fov: 48 },
		{ u: 1.0, pos: [3.6, 2.7, 17.2], look: [2.3, 4.4, -2.4], fov: 48, focus: 12 },
		{ u: 2.3, pos: [3.0, 2.5, 16.4], look: [2.3, 4.4, -2.4], fov: 48, focus: 11 }
	],
	atmosphere: [{ u: 0, ...DAWN, fogNear: 20, fogFar: 260, dof: 0 }, { u: 0.7, ...DAWN }, { u: 2.3, ...DAWN }],

	/** @param {any} ctx */
	async build(ctx) {
		const { uTime } = ctx;
		const [set] = await Promise.all([ctx.loadSet('launch'), ctx.people('me')]);
		const group = new THREE.Group(), X = set.extras, R = rng(91);
		group.add(set.group);

		// the great screen
		const scr = liveCanvas(1536, 912), face = card(scr.tex, X.screen.w, X.screen.h, { transparent: false, glow: 1.25, fog: false });
		face.position.set(...X.screen.at);
		face.rotation.x = X.screen.rx;
		group.add(face);

		// clouds below the desk
		const sea = cloudSea({ y: -13, depth: 9, light: '#ffd9d0', shade: '#7f7fb4', haze: '#b9a3c4', sun: SUN, uTime, far: 560, scale: 0.016, cover: 0.24 });
		const list = Array.from({ length: 24 }, () => {
			const a = Math.PI + (R() - 0.5) * 3.6, r = 52 + R() * 120;
			return [Math.sin(a) * r, -11 + R() * 7, Math.cos(a) * r, 24 + R() * 32];
		}).sort((a, b) => a[2] - b[2]);
		group.add(sea, puffs(list, { light: '#ffe4dc', shade: '#8d8abb', uTime, opacity: 0.6 }));
		group.add(dust(ctx.mobile ? 60 : 150, [-9, 0.4, -5, 9, 9, 9], { color: '#a8ffe9', size: 0.016, uTime }));
		const cup = steam(9, { color: '#fff1ea', opacity: 0.12, r0: 0.6, r1: 2.4, h: 9, spread: 0.7, speed: 0.07, uTime });
		cup.position.set(...X.steam);
		group.add(cup);

		// a phone beside the laptop: how most projects start
		const phone = set.objects.phone, chat = liveCanvas(512, 1048), glass = card(chat.tex, 1.96, 4.012, { glow: 1.05, fog: false });
		glass.position.z = 0.103;
		phone.add(glass);
		group.add(phone);

		// contact signs
		const signs = [['at', [9.6, 6.6, 0.2]], ['code', [11.2, 6.3, 0.6]], ['cv', [10.5, 8.0, -0.2]]].map(([n, p]) => {
			const o = set.objects[n];
			group.add(o);
			return { o, p };
		});

		// the rocket on the enter key
		const rocket = set.objects.rocket, pad = X.enter, fire = halo('#ffb060', 2.2, 1), smoke = [];
		group.add(rocket, fire);
		const puffTex = softDot();
		for (let i = 0; i < 34; i++) {
			const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: '#fff0ea', transparent: true, depthWrite: false, opacity: 0 }));
			group.add(m);
			smoke.push({ m, a: R() * TAU, r: R(), d: i / 34 });
		}

		const me = ctx.person('me', { pose: 'wave' });
		me.root.position.set(1.7, 0.02, 4.7);
		me.root.rotation.y = 0.15;
		group.add(me.root);
		group.traverse((o) => o.isSprite && (o.userData.noProbe = true));

		let drawn = -1;
		return {
			group,
			/** @param {any} f */
			update(f) {
				const t = f.time, c = t % CYCLE;
				me.setPose(c > SHIP + 0.4 && c < SHIP + 3.4 ? 'cheer' : 'wave');
				me.lookAt(f.camera.position);
				me.update(f.dt);
				if (t - drawn > 0.06) {
					drawn = t;
					drawBuild(scr.g, scr.w, scr.h, c, t);
					scr.tex.needsUpdate = true;
					drawChat(chat.g, chat.w, chat.h, t);
					chat.tex.needsUpdate = true;
				}
				phone.position.set(9.3, 2.9 + Math.sin(t * 0.7) * 0.08, 1.9);
				phone.rotation.set(-0.05, -0.38 + Math.sin(t * 0.4) * 0.07, -0.05);
				signs.forEach(({ o, p }, i) => {
					o.position.set(p[0], p[1] + Math.sin(t * 0.9 + i * 2) * 0.12, p[2]);
					o.rotation.set(0.05, -0.35 + Math.sin(t * 0.5 + i) * 0.3, 0.04 * Math.sin(t * 0.7 + i));
				});

				// lift-off when the build ships; a new one rises from the key afterwards
				const l = c - SHIP, rise = l > 0 ? 0.55 * l * l * l * 0.5 + l * 0.25 : 0, back = ease(c, 0.2, 1.4), s = 1.05;
				rocket.visible = rise < 60 && (l > 0 || back > 0.01);
				rocket.scale.setScalar(s * (l > 0 ? 1 : back) + 1e-4);
				rocket.position.set(pad[0] + (l > -0.6 && l < 0.5 ? Math.sin(t * 70) * 0.015 : 0), pad[1] - 0.18 + rise, pad[2]);
				rocket.rotation.y = 0.5 + rise * 0.1;
				const burn = ease(l, -0.7, -0.1) * (1 - ease(l, 3.6, 4.4));
				fire.position.set(pad[0], pad[1] + rise + 0.05, pad[2]);
				fire.material.opacity = burn * (0.85 + 0.15 * Math.sin(t * 31));
				smoke.forEach(({ m, a, r, d }) => {
					const k = (l + 0.7 - d * 2.6) / 2.6, on = k > 0 && k < 1;
					m.visible = on;
					if (!on) return;
					const born = Math.max(0, d * 2.6 - 0.7), y0 = 0.55 * born * born * born * 0.5 + born * 0.25;
					m.position.set(pad[0] + Math.sin(a) * k * (0.5 + r * 1.5), pad[1] + y0 + k * 0.35, pad[2] + Math.cos(a) * k * (0.5 + r * 1.5));
					m.scale.setScalar(0.35 + k * 1.7);
					m.material.opacity = 0.42 * (1 - k) * ease(k, 0, 0.12);
				});

				if (f.lights) {
					const [a, b] = f.lights;
					a.color.set('#bfe4ff'); // a soft key from beside the camera
					a.decay = b.decay = 2;
					a.distance = 22;
					a.intensity = 95;
					a.position.set(4.6, 6.2, 10.4).add(group.position);
					b.color.set('#ffb060'); // the engine
					b.distance = 12;
					b.intensity = 30 * burn;
					b.position.copy(fire.position).add(group.position);
				}
			}
		};
	}
};

function softDot() {
	const c = document.createElement('canvas');
	c.width = c.height = 64;
	const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
	q.addColorStop(0, 'rgba(255,255,255,1)');
	q.addColorStop(0.5, 'rgba(255,255,255,0.45)');
	q.addColorStop(1, 'rgba(255,255,255,0)');
	g.fillStyle = q;
	g.fillRect(0, 0, 64, 64);
	return new THREE.CanvasTexture(c);
}

const K = '#c792ea', T = '#e6edf3', S = '#c3e88d', F = '#82aaff', C = '#6d7ca6';
const CODE = [
	[[C, '// the next chapter']],
	[[K, 'const'], [T, ' idea = '], [K, 'await'], [F, ' listen'], [T, '(you);']],
	[],
	[[K, 'const'], [T, ' product = '], [F, 'build'], [T, '({']],
	[[T, '  scope:   '], [S, "'clear'"], [T, ',']],
	[[T, '  design:  '], [S, "'simple'"], [T, ',']],
	[[T, '  data:    '], [S, "'live'"], [T, ',']],
	[[T, '  tests:   '], [S, "'green'"], [T, ',']],
	[[T, '  from:    idea,']],
	[[T, '});']],
	[],
	[[K, 'await'], [T, ' product.'], [F, 'ship'], [T, '();']]
];
const LEN = CODE.map((l) => l.reduce((n, [, s]) => n + s.length, 0)), ALL = LEN.reduce((a, b) => a + b, 0);

/** the big screen: c = seconds into the cycle */
function drawBuild(g, w, h, c, t) {
	g.fillStyle = '#0a0f1e';
	g.fillRect(0, 0, w, h);
	g.fillStyle = '#121a31';
	g.fillRect(0, 0, w, 62);
	['#ff5f57', '#febc2e', '#28c840'].forEach((q, i) => {
		g.fillStyle = q;
		g.beginPath();
		g.arc(36 + i * 34, 31, 11, 0, TAU);
		g.fill();
	});
	g.font = `500 27px ${FONTS.mono}`;
	g.fillStyle = '#8aa2d6';
	g.fillText('next-chapter.js', 156, 41);
	// code
	let left = clamp((c - 0.6) / 6.4) * ALL, cx = 84, cy = 128;
	CODE.forEach((parts, i) => {
		const y = 128 + i * 47;
		g.fillStyle = '#34426a';
		g.fillText(String(i + 1).padStart(2, ' '), 24, y);
		let x = 84;
		for (const [q, s] of parts) {
			if (left <= 0) break;
			const cut = s.slice(0, Math.ceil(left));
			g.fillStyle = q;
			g.fillText(cut, x, y);
			x += g.measureText(cut).width;
			left -= s.length;
			cx = x;
			cy = y;
		}
	});
	if (t % 1 < 0.55 || c < 7) {
		g.fillStyle = '#4fe0c8';
		g.fillRect(cx + 4, cy - 24, 14, 31);
	}
	// the build log
	g.fillStyle = '#0d1428';
	g.fillRect(0, 700, 660, h - 700);
	g.fillStyle = '#1b2646';
	g.fillRect(0, 698, 660, 3);
	[['plan', 7.2], ['design', 8.2], ['build', 9.4], ['test', 10.6], ['ship', SHIP]].forEach(([n, at], i) => {
		const x = 34 + i * 125, k = clamp((c - at + 0.9) / 0.9), done = c > at;
		g.fillStyle = '#1b2646';
		rr(g, x, 790, 105, 12, 6);
		g.fill();
		if (k > 0.02) {
			g.fillStyle = done ? '#4fe0a0' : '#5b9bff';
			rr(g, x, 790, Math.max(12, 105 * k), 12, 6);
			g.fill();
		}
		g.fillStyle = done ? '#4fe0a0' : k > 0 ? '#e6edf3' : '#5d6c94';
		g.font = `600 27px ${FONTS.mono}`;
		g.fillText((done ? '✓' : '·') + n, x, 766);
	});
	g.font = `500 25px ${FONTS.mono}`;
	g.fillStyle = c > SHIP ? '#4fe0a0' : '#8aa2d6';
	g.fillText(c > SHIP ? '$ live. what do we build next?' : c > 7 ? '$ npm run ship' : '$ _', 34, 860);

	// the product, assembling: wireframe first, then colour, then life
	const X = 692, Y = 92, W = w - X - 36, H = h - Y - 40, wire = ease(c, 2.2, 5.2), paint = ease(c, 6.8, 9.6), live = ease(c, 9.4, 11);
	const part = (x, y, pw, ph, r, colour, i) => {
		const a = clamp(wire * 9 - i), b = clamp(paint * 9 - i);
		if (a <= 0) return false;
		const dy = (1 - ease(a, 0, 1)) * 40;
		rr(g, X + x, Y + y + dy, pw, ph, r);
		if (b < 1) {
			g.globalAlpha = a * (1 - b * 0.8);
			g.setLineDash([12, 9]);
			g.lineWidth = 3;
			g.strokeStyle = '#4f78c8';
			g.stroke();
			g.setLineDash([]);
		}
		if (b > 0) {
			g.globalAlpha = b;
			g.fillStyle = colour;
			g.fill();
		}
		g.globalAlpha = 1;
		return b > 0.6;
	};
	g.fillStyle = '#0e1630';
	rr(g, X, Y, W, H, 22);
	g.fill();
	part(0, 0, W, 74, 22, '#ffffff', 0);
	if (paint > 0.2) {
		g.globalAlpha = clamp(paint * 3 - 0.6);
		g.fillStyle = '#0f8f7c';
		g.beginPath();
		g.arc(X + 44, Y + 37, 15, 0, TAU);
		g.fill();
		g.fillStyle = '#1b2230';
		g.font = `700 30px ${FONTS.body}`;
		g.fillText('Your product', X + 74, Y + 47);
		g.globalAlpha = 1;
	}
	part(W - 176, 17, 150, 40, 20, '#0fae93', 1);
	const hero = part(24, 98, W - 48, 262, 20, '#12856f', 2);
	if (hero) {
		g.fillStyle = '#ffffff';
		g.font = `italic 400 82px ${FONTS.display}`;
		g.fillText("Let's build it.", X + 60, Y + 212);
		g.fillStyle = '#bdf5e6';
		g.font = `500 29px ${FONTS.body}`;
		g.fillText('From a first call to a live product.', X + 64, Y + 264);
		g.fillStyle = '#ffffff';
		rr(g, X + 62, Y + 292, 188, 46, 23);
		g.fill();
		g.fillStyle = '#12856f';
		g.font = `700 25px ${FONTS.body}`;
		g.fillText('Start today', X + 90, Y + 323);
	}
	const cw = (W - 48 - 40) / 3;
	['#5b9bff', '#ff8f5a', '#8f7bff'].forEach((q, i) => {
		if (!part(24 + i * (cw + 20), 382, cw, 122, 18, '#f3f6fb', 3 + i)) return;
		const x = X + 24 + i * (cw + 20) + 20, y = Y + 402;
		g.fillStyle = q;
		rr(g, x, y, 44, 44, 12);
		g.fill();
		g.fillStyle = '#c4cede';
		g.fillRect(x + 60, y + 6, cw - 110, 12);
		g.fillRect(x + 60, y + 28, (cw - 110) * 0.6, 12);
		g.fillStyle = '#e1e7f0';
		g.fillRect(x, y + 62, cw - 40, 14);
		g.fillStyle = q;
		g.fillRect(x, y + 62, (cw - 40) * live * (0.55 + 0.3 * Math.sin(i * 2 + t * 0.5)), 14);
	});
	if (part(24, 526, W - 48, H - 550, 18, '#ffffff', 6)) {
		const bx = X + 46, by = Y + H - 44, bh = H - 610, n = 24, bw = (W - 92) / n;
		for (let i = 0; i < n; i++) {
			const v = bh * live * (0.25 + 0.5 * (i / n) + 0.22 * Math.sin(i * 0.9 + t * 1.2));
			g.fillStyle = i > n - 4 ? '#0fae93' : '#a9c8ff';
			rr(g, bx + i * bw, by - v, bw - 9, Math.max(8, v), 5);
			g.fill();
		}
	}
	// stamped
	const ok = ease(c, SHIP, SHIP + 0.35);
	if (ok > 0) {
		g.save();
		g.translate(X + W - 190, Y + 160);
		g.rotate(-0.12);
		g.scale(lerp(1.8, 1, ok), lerp(1.8, 1, ok));
		g.globalAlpha = ok;
		g.fillStyle = '#ffd166';
		rr(g, -140, -40, 280, 80, 40);
		g.fill();
		g.fillStyle = '#2a1c00';
		g.font = `700 42px ${FONTS.body}`;
		g.textAlign = 'center';
		g.fillText('Shipped ✓', 0, 15);
		g.restore();
		g.textAlign = 'left';
	}
	// fade into the next round
	const end = Math.max(ease(c, CYCLE - 0.7, CYCLE), 1 - ease(c, 0, 0.6));
	if (end > 0) {
		g.fillStyle = `rgba(10, 15, 30, ${end})`;
		g.fillRect(0, 63, w, h - 63);
	}
}

const TALK = [[0, 'Hi Owskar!'], [0, 'I have an idea for an app.'], [1, 'Tell me about it.'], [1, 'Who will use it?'], [0, 'My customers. Every day.'], [1, "Good. Let's build it."]];

function drawChat(g, w, h, t) {
	g.clearRect(0, 0, w, h);
	rr(g, 0, 0, w, h, 46);
	g.fillStyle = '#0f1524';
	g.fill();
	rr(g, w / 2 - 70, 20, 140, 32, 16);
	g.fillStyle = '#05070c';
	g.fill();
	g.fillStyle = '#4fe0c8';
	g.beginPath();
	g.arc(70, 118, 34, 0, TAU);
	g.fill();
	g.fillStyle = '#0b1a18';
	g.font = `italic 400 42px ${FONTS.display}`;
	g.fillText('O', 53, 132);
	g.fillStyle = '#f2f6fb';
	g.font = `700 33px ${FONTS.body}`;
	g.fillText('Owskar', 122, 114);
	g.fillStyle = '#4fe0a0';
	g.font = `500 24px ${FONTS.body}`;
	g.fillText('open for work', 122, 146);
	g.fillStyle = '#1d2740';
	g.fillRect(0, 176, w, 2);
	const c = t % 15;
	let y = 214;
	TALK.forEach(([mine, s], i) => {
		const k = ease(c, 0.6 + i * 1.5, 0.95 + i * 1.5) * (1 - ease(c, 14.3, 15));
		g.font = `500 31px ${FONTS.body}`;
		const tw = g.measureText(s).width + 48, x = mine ? w - tw - 28 : 28;
		if (k > 0) {
			g.globalAlpha = k;
			rr(g, x, y + (1 - k) * 24, tw, 74, 30);
			g.fillStyle = mine ? '#0fae93' : '#26314d';
			g.fill();
			g.fillStyle = '#ffffff';
			g.fillText(s, x + 24, y + 47 + (1 - k) * 24);
			g.globalAlpha = 1;
		}
		y += 96;
	});
	rr(g, 28, h - 122, w - 56, 78, 39);
	g.fillStyle = '#1a2338';
	g.fill();
	g.fillStyle = '#7f8db0';
	g.font = `500 29px ${FONTS.body}`;
	g.fillText('Write your message', 62, h - 73);
}
