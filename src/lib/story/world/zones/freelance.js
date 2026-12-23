// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// 03 · After Hours — freelance. A glass project room on top of the day-job tower: goals planned on the
// board, targets handed out to the people round the table, clients on the call, a finished project
// handed over. Outside, drones carry deliveries over the city.

import * as THREE from 'three';
import { canvasTexture, liveCanvas, card, FONTS, rr, ease, lerp, clamp, TAU } from '../kit.js';
import { halo, dust, steam } from '../flame.js';

const VIOLET = {
	skyTop: '#0b0420', skyHorizon: '#4b1d72', skyBottom: '#120622',
	sky: 'dusk', skyGain: 0.13, skyTint: '#a884e0', skyDir: [-0.5, 0.03, -0.87],
	fog: '#2a1e4e', fogNear: 45, fogFar: 520, fogSun: 0,
	hemi: 0, sun: '#ffd6ae', sunI: 1.25, sunDir: [0.55, 0.6, 0.6], sunGlow: 0,
	stars: 0.75, bloom: 0.55, exposure: 1.5, rim: 0.45, env: 1, dof: 0.2, vignette: 0.32, sat: 1.06, shadowFar: 14
};
const ARRIVE = { ...VIOLET, sunI: 0, dof: 0.05, exposure: 1.7 };
const PREDAWN = { ...VIOLET, skyGain: 0.4, skyTint: '#ffb09a', fog: '#6a3f62', stars: 0.3, exposure: 1.5, dof: 0.05 };

export default {
	id: 'freelance',
	origin: [-22, 67.4, -385],
	span: 4.8,
	card: [0.4, 1.2],
	also: ['engineer'],
	probes: [{ u: 0, at: [-1.0, 1.7, -2.6] }],
	stations: {
		'freelance-intro': [1.2, 2.2],
		'freelance-process': [2.8, 3.8]
	},
	shots: [
		{ u: 0.35, pos: [11, -0.6, 8.5], look: [0, 1.5, -1], fov: 50 },
		{ u: 0.8, pos: [7.4, 3.0, 7.6], look: [-2.0, 1.8, -2.5], fov: 46 },
		{ u: 1.2, pos: [1.3, 1.95, 0.7], look: [-2.1, 1.45, -6.4], fov: 45, focus: 7.4 },
		{ u: 2.2, pos: [1.0, 1.9, 0.3], look: [-2.1, 1.45, -6.4], fov: 45, focus: 7.0 },
		{ u: 2.8, pos: [-1.25, 1.72, 0.7], look: [0.72, 1.3, -4.6], fov: 42, focus: 3.9 },
		{ u: 3.8, pos: [-1.0, 1.68, 0.4], look: [0.72, 1.3, -4.6], fov: 42, focus: 3.6 },
		{ u: 4.05, pos: [-0.6, 2.4, 3.6], look: [-3, 3.0, -6], fov: 48 },
		{ u: 4.35, pos: [-3.5, 6.2, 5.0], look: [-15, 6, -16], fov: 50 },
		{ u: 4.8, pos: [-14, 9, -20], look: [-30, 9, -44], fov: 52 }
	],
	flashes: [{ u: 4.8, w: 0.42, color: '#fff1d6' }],
	atmosphere: [
		{ u: 0, ...ARRIVE },
		{ u: 0.6, ...ARRIVE },
		{ u: 1.1, ...VIOLET },
		{ u: 2.3, ...VIOLET },
		{ u: 3.9, ...VIOLET },
		{ u: 4.8, ...PREDAWN }
	],

	/** @param {any} ctx */
	async build(ctx) {
		const { uTime } = ctx;
		const [roof] = await Promise.all([ctx.loadSet('studio', { props: true, sun: false }), ctx.people('me', 'dev-a', 'dev-b', 'stu-a', 'stu-b')]);
		const group = new THREE.Group(), X = roof.extras;
		group.add(roof.group);

		// the goal board and the call, drawn live
		const board = liveCanvas(1640, 700), call = liveCanvas(1024, 576);
		const put = (tex, b, glow) => {
			const m = card(tex, b.w, b.h, { transparent: false, glow });
			m.position.set(...b.at);
			m.rotation.y = b.ry;
			group.add(m);
			return m;
		};
		const faces = { client: new Image(), room: new Image() };
		faces.client.src = '/story/tex/call-client.webp';
		faces.room.src = '/story/tex/call-room.webp';
		put(board.tex, X.board, 0.95);
		put(call.tex, X.call, 1.0);

		// the people round the table
		const sit = (id, i, pose) => {
			const p = ctx.person(id, { pose }), [x, y, z, r] = X.seats[i];
			p.root.position.set(x, y, z);
			p.root.rotation.y = r;
			group.add(p.root);
			return p;
		};
		const team = [sit('dev-a', 0, 'type'), sit('stu-a', 1, 'write'), sit('dev-b', 2, 'listen')];
		// a client, waiting for the handover
		const client = ctx.person('stu-b', { pose: 'stand' });
		client.root.position.set(1.75, 0.12, -5.6);
		group.add(client.root);

		// me: first at the board, then over to the client
		const me = ctx.person('me', { pose: 'teach' });
		group.add(me.root);
		const path = new THREE.CatmullRomCurve3([[-1.12, 0.12, -6.55], [0.05, 0.12, -5.9], [0.25, 0.12, -4.3], [0.22, 0.12, -2.74]].map((p) => new THREE.Vector3(...p)));
		const dir = new THREE.Vector3();
		const way = new THREE.CatmullRomCurve3([[1.75, 0.12, -5.6], [1.8, 0.12, -4.2], [1.6, 0.12, -3.1], [1.25, 0.12, -2.4]].map((p) => new THREE.Vector3(...p)));
		let lastK = 0, pace = 0;

		// targets leave the board and land in front of whoever takes them
		const TARGETS = [['Login flow', '#5b9bff'], ['Dashboard', '#4fd8c0'], ['Payments', '#ff8f5a'], ['Mobile app', '#ff62b4'], ['Reports', '#ffc53d'], ['Go live', '#8f7bff']];
		const LAND = [[-3.0, 0.92, -3.95], [-2.3, 0.92, -4.05], [-3.95, 0.92, -4.3]];
		const targets = TARGETS.map(([name, c], i) => {
			const tex = canvasTexture(320, 200, (g, w, h) => {
				rr(g, 3, 3, w - 6, h - 6, 24);
				g.fillStyle = '#ffffff';
				g.fill();
				g.save();
				g.clip();
				g.fillStyle = c;
				g.fillRect(0, 0, w, 62);
				g.restore();
				g.fillStyle = '#ffffff';
				g.font = `600 30px ${FONTS.mono}`;
				g.fillText(`TARGET ${i + 1}`, 24, 43);
				g.fillStyle = '#1b2230';
				g.font = `700 46px ${FONTS.body}`;
				g.fillText(name, 24, 128);
				g.fillStyle = '#c9d2de';
				g.fillRect(24, 156, 200, 12);
			});
			const m = card(tex, 0.4, 0.25, { glow: 0.95, side: THREE.DoubleSide, fog: false });
			const a = new THREE.Vector3(X.board.at[0] - 1.2 + (i % 3) * 1.1, 1.85, X.board.at[2] + 0.06), b = new THREE.Vector3(...LAND[i % 3]);
			m.userData = { curve: new THREE.QuadraticBezierCurve3(a, a.clone().lerp(b, 0.45).add(new THREE.Vector3(0.2, 0.95, 0.2)), b), noProbe: true };
			group.add(m);
			return m;
		});

		const cup = steam(5, { color: '#fff0e0', opacity: 0.08, r0: 0.014, r1: 0.06, h: 0.24, spread: 0.014, speed: 0.16, uTime });
		cup.position.set(-2.72, 0.98, -3.95);
		group.add(cup);

		// air: lamp dust and soft glows
		const motes = dust(ctx.mobile ? 60 : 140, [-7, 0.4, -7, 4, 3.4, 4], { color: '#ffd9a8', size: 0.012, uTime });
		group.add(motes);
		for (const [x, y, z, c, s, k] of [[-2.4, 3.9, -0.3, '#ff4fa8', 6.5, 0.1]]) {
			const h = halo(c, s, k);
			h.position.set(x, y, z);
			h.userData.noProbe = true;
			group.add(h);
		}

		// drones carry finished work out over the city
		const pad = new THREE.Vector3(X.pad[0], 0.35, X.pad[2]);
		const drones = [[34, 6, 40], [70, -14, -34], [-46, 2, 46], [44, -12, -80]].map((to, i) => {
			const m = i ? roof.objects.drone.clone() : roof.objects.drone;
			group.add(m);
			return { m, to: new THREE.Vector3(...to) };
		});

		// paper plane
		const pg = new THREE.BufferGeometry();
		pg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.5, -0.32, 0.03, 0.3, 0, 0, 0.27, 0, 0, -0.5, 0, 0, 0.27, 0.32, 0.03, 0.3, 0, 0, -0.5, 0, -0.13, 0.27, 0.012, 0, 0.27], 3));
		pg.computeVertexNormals();
		const plane = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff2e0').multiplyScalar(0.9), side: THREE.DoubleSide }));
		group.add(plane);
		const flight = new THREE.CatmullRomCurve3([[-1.2, 2.2, 0.6], [-4, 4.8, 0], [-9, 6.4, -10], [-18, 8.5, -26], [-30, 9.0, -44], [-46, 11, -70]].map((p) => new THREE.Vector3(...p)));

		const v = new THREE.Vector3(), w = new THREE.Vector3();
		let drawn = -1;
		return {
			group,
			/** @param {any} f */
			update(f) {
				const u = f.uL, t = f.time;
				const near = u > 0.2 && u < 4.7;
				me.root.visible = client.root.visible = near;
				for (const p of team) p.root.visible = near;
				if (near) {
					const k = ease(u, 2.12, 2.92);
					path.getPointAt(k, me.root.position);
					path.getTangentAt(k, dir);
					pace = lerp(pace, Math.min(1, Math.abs(k - lastK) * 400), 0.15);
					const back = k < lastK, walking = pace > 0.1 && k > 0.002 && k < 0.995;
					lastK = k;
					me.setPose(walking ? 'walk' : k > 0.9 ? 'handshake' : k > 0.1 ? 'stand' : 'teach');
					// the client waits by the screen, then comes over
					way.getPointAt(k, client.root.position);
					way.getTangentAt(k, dir);
					client.setPose(k > 0.93 && !walking ? 'handshake' : walking ? 'walk' : 'stand');
					const at = walking ? Math.atan2(back ? -dir.x : dir.x, back ? -dir.z : dir.z) : k > 0.5 ? -Math.PI / 2 : -1.0;
					client.root.rotation.y += Math.atan2(Math.sin(at - client.root.rotation.y), Math.cos(at - client.root.rotation.y)) * (1 - Math.exp(-f.dt * 7));
					const to = walking ? Math.atan2(back ? -dir.x : dir.x, back ? -dir.z : dir.z) : k > 0.5 ? Math.PI / 2 : 0.3;
					me.root.rotation.y += Math.atan2(Math.sin(to - me.root.rotation.y), Math.cos(to - me.root.rotation.y)) * (1 - Math.exp(-f.dt * 7));
					if (k > 0.5) me.lookAt(client.eyesAt(v));
					else me.lookAt(f.camera.position);
					client.lookAt(me.eyesAt(w));
					me.update(f.dt);
					client.update(f.dt);
					v.copy(me.root.position).add(group.position).y += 1.5;
					for (const p of team) {
						p.lookAt(v);
						p.update(f.dt);
					}
				}
				targets.forEach((m, i) => {
					const k = (t * 0.11 + i / targets.length) % 1, go = ease(k, 0.12, 0.62);
					m.visible = near;
					m.userData.curve.getPoint(go, m.position);
					m.position.y += 0.02 * Math.sin(t * 2 + i) * (1 - go);
					const flat = ease(go, 0.72, 1);
					m.rotation.set(-1.45 * flat, lerp(0.25 * Math.sin(go * Math.PI), i % 3 === 2 ? 0.4 : 0, flat), 0.12 * Math.sin(go * TAU) + (i % 3 === 2 ? 0 : 0.1) * flat);
					m.scale.setScalar(ease(k, 0, 0.1) * (1 - ease(k, 0.9, 1)) * lerp(1.15, 0.7, flat) + 1e-4);
				});
				if (near && t - drawn > 0.1) {
					drawn = t;
					drawBoard(board.g, board.w, board.h, t);
					drawCall(call.g, call.w, call.h, t, ease(u, 2.5, 2.8), faces);
					board.tex.needsUpdate = call.tex.needsUpdate = true;
				}
				if (f.lights && u > 0.3 && u < 4.6) {
					const [a, b] = f.lights, over = ease(u, 2.3, 2.7);
					a.color.set('#ffe2c4'); // the lamps in the room, on the faces
					a.decay = b.decay = 2;
					a.distance = 6;
					a.intensity = 5;
					a.position.set(lerp(-0.7, 0.4, over), 2.1, lerp(-4.6, -1.0, over)).add(group.position);
					b.color.set('#a9c4ff'); // the big screen
					b.distance = 5;
					b.intensity = 2.4;
					b.position.set(0.85, 1.9, -6.6).add(group.position);
				}
				drones.forEach(({ m, to }, i) => {
					const k = (t * 0.045 + i / drones.length) % 1, up = ease(k, 0, 0.16), go = clamp((k - 0.1) / 0.9, 0, 1) ** 1.6;
					v.lerpVectors(pad, to, go);
					v.y += up * 3.4 + Math.sin(go * Math.PI) * 6 + Math.sin(t * 2.2 + i) * 0.04;
					m.position.copy(v);
					w.copy(to).sub(pad);
					m.rotation.set(0.22 * ease(k, 0.1, 0.3), Math.atan2(w.x, w.z), 0.04 * Math.sin(t * 1.7 + i), 'YXZ');
					m.scale.setScalar(1.25 * ease(k, 0, 0.03) * (1 - ease(k, 0.94, 1)));
				});
				// the paper plane takes off at the end of the chapter
				const fk = ease(u, 3.95, 4.85);
				plane.visible = u > 3.9;
				if (plane.visible) {
					flight.getPointAt(Math.min(1, fk + 0.012), w);
					flight.getPointAt(fk, v);
					plane.position.copy(v);
					plane.lookAt(w.add(group.position));
					plane.rotateY(Math.PI);
					plane.rotateZ(Math.sin(t * 3) * 0.25);
				}
			}
		};
	}
};

const COLS = [['GOALS', '#5b9bff'], ['THIS WEEK', '#ff8f5a'], ['REVIEW', '#8f7bff'], ['DELIVERED', '#1fae7a']];
const CARDS = ['Login flow', 'Dashboard', 'Payments', 'Mobile app', 'Reports', 'Go live', 'Invoices', 'Search'];

/** the board: cards travel from goal to delivered, one step at a time */
function drawBoard(g, w, h, t) {
	g.fillStyle = '#f6f8fa';
	g.fillRect(0, 0, w, h);
	g.fillStyle = '#1b2230';
	g.font = `700 46px ${FONTS.body}`;
	g.fillText('Project plan', 40, 66);
	g.fillStyle = '#7a8594';
	g.font = `500 26px ${FONTS.mono}`;
	g.fillText('goal → build → demo → deliver', 340, 63);
	const cw = 385, x0 = 40, top = 100;
	COLS.forEach(([n, c], i) => {
		const x = x0 + i * (cw + 8);
		rr(g, x, top, cw - 8, h - top - 24, 18);
		g.fillStyle = '#e9eef4';
		g.fill();
		g.fillStyle = c;
		rr(g, x, top, cw - 8, 56, 18);
		g.fill();
		g.fillStyle = '#ffffff';
		g.font = `700 28px ${FONTS.body}`;
		g.fillText(n, x + 22, top + 39);
	});
	// every card is a little further along than the one behind it
	const step = t / 5, slots = [0, 0, 0, 0];
	const list = CARDS.map((name, i) => ({ name, i, p: (step + i) % CARDS.length })).sort((a, b) => b.p - a.p);
	for (const { name, i, p } of list) {
		const stage = p / 2, s = Math.min(3, Math.floor(stage)), slide = s < 3 ? ease(stage - s, 0.8, 1) : 0, row = slots[s]++;
		const x = x0 + (s + slide) * (cw + 8) + 14, y = top + 76 + row * 138 - Math.sin(slide * Math.PI) * 26, fade = Math.min(1, p * 3, (CARDS.length - p) * 3), c = COLS[Math.round(s + slide)][1];
		g.globalAlpha = fade;
		g.shadowColor = 'rgba(20, 30, 50, 0.22)';
		g.shadowBlur = 8 + slide * 26;
		g.shadowOffsetY = 4;
		rr(g, x, y, cw - 36, 122, 14);
		g.fillStyle = '#ffffff';
		g.fill();
		g.shadowColor = 'transparent';
		g.fillStyle = c;
		g.fillRect(x, y + 16, 7, 90);
		g.fillStyle = '#1b2230';
		g.font = `600 33px ${FONTS.body}`;
		g.fillText(name, x + 26, y + 48);
		if (s === 3) {
			g.fillStyle = '#1fae7a';
			g.font = `600 25px ${FONTS.mono}`;
			g.fillText('✓ shipped', x + 26, y + 92);
		} else {
			rr(g, x + 26, y + 78, 210, 12, 6);
			g.fillStyle = '#e2e8ef';
			g.fill();
			rr(g, x + 26, y + 78, Math.max(14, 210 * clamp((p % 2) / 1.7)), 12, 6);
			g.fillStyle = c;
			g.fill();
			g.beginPath();
			g.arc(x + cw - 72, y + 84, 17, 0, TAU);
			g.fillStyle = ['#ffb98a', '#9ad1ff', '#c6b2ff', '#a7e3c4'][i % 4];
			g.fill();
		}
		g.globalAlpha = 1;
	}
}

/** the call with the client; `live` 0 → 1 turns it into the shared screen of the finished product */
function drawCall(g, w, h, t, live, faces) {
	g.fillStyle = '#10141f';
	g.fillRect(0, 0, w, h);
	// the client fills the screen, our room sits in the corner
	const pic = (img, x, y, tw, th, zoom) => {
		g.save();
		rr(g, x, y, tw, th, 16);
		g.clip();
		g.fillStyle = '#27364d';
		g.fillRect(x, y, tw, th);
		if (img.naturalWidth) {
			const s = Math.max(tw / img.naturalWidth, th / img.naturalHeight) * zoom, iw = img.naturalWidth * s, ih = img.naturalHeight * s;
			g.drawImage(img, x + (tw - iw) / 2 + Math.sin(t * 0.7) * 3, y + (th - ih) / 2 + Math.sin(t * 1.1) * 2, iw, ih);
		}
		g.restore();
	};
	const label = (s, x, y) => {
		g.font = `600 24px ${FONTS.body}`;
		g.fillStyle = 'rgba(8, 12, 20, 0.7)';
		rr(g, x, y, g.measureText(s).width + 30, 38, 10);
		g.fill();
		g.fillStyle = '#ffffff';
		g.fillText(s, x + 15, y + 27);
	};
	pic(faces.client, 16, 16, w - 32, h - 32, 1.03);
	g.lineWidth = 5;
	g.strokeStyle = `rgba(79, 224, 160, ${0.55 + 0.45 * Math.abs(Math.sin(t * 3.1))})`;
	rr(g, 18, 18, w - 36, h - 36, 15);
	g.stroke();
	label('Client', 36, h - 76);
	pic(faces.room, w - 296, 36, 260, 156, 1.05);
	g.lineWidth = 3;
	g.strokeStyle = '#ffffff';
	rr(g, w - 296, 36, 260, 156, 16);
	g.stroke();
	label('Our room', w - 284, 146);
	['#2b3244', '#2b3244', '#2b3244', '#e8445a'].forEach((c, i) => {
		g.fillStyle = c;
		g.beginPath();
		g.arc(w / 2 - 105 + i * 70, 516, 25, 0, TAU);
		g.fill();
		g.fillStyle = '#ffffff';
		g.fillRect(w / 2 - 113 + i * 70, 512, 16, 8);
	});
	if (live <= 0) return;
	g.globalAlpha = live;
	const q = g.createLinearGradient(0, 0, w, h);
	q.addColorStop(0, '#12324a');
	q.addColorStop(1, '#0d1a30');
	g.fillStyle = q;
	g.fillRect(0, 0, w, h);
	g.fillStyle = '#f4f7fb';
	rr(g, 60, 50, w - 120, h - 100, 20);
	g.fill();
	g.fillStyle = '#1b2230';
	g.fillRect(60, 110, 190, h - 160);
	g.fillStyle = '#5ff0c0';
	rr(g, 84, 138, 142, 24, 8);
	g.fill();
	g.fillStyle = '#3c475c';
	for (let i = 0; i < 6; i++) g.fillRect(84, 190 + i * 42, 90 + (i % 3) * 22, 14);
	g.fillStyle = '#1b2230';
	g.font = `700 30px ${FONTS.body}`;
	g.fillText('Your product is live', 280, 94);
	g.fillStyle = '#1fae7a';
	rr(g, w - 230, 66, 146, 38, 19);
	g.fill();
	g.fillStyle = '#ffffff';
	g.font = `600 22px ${FONTS.mono}`;
	g.fillText('v1.0 live', w - 216, 92);
	['#5b9bff', '#4fd8c0', '#ff8f5a'].forEach((c, i) => {
		g.fillStyle = '#ffffff';
		rr(g, 280 + i * 222, 130, 204, 104, 14);
		g.fill();
		g.fillStyle = c;
		rr(g, 300 + i * 222, 152, 60, 20, 8);
		g.fill();
		g.fillStyle = '#d5dce6';
		g.fillRect(300 + i * 222, 192, 130, 14);
	});
	g.fillStyle = '#ffffff';
	rr(g, 280, 254, 648, 252, 14);
	g.fill();
	for (let i = 0; i < 20; i++) {
		const v = 40 + 150 * (0.35 + 0.4 * (i / 20) + 0.25 * Math.sin(i * 1.3 + t * 0.8)) * live;
		g.fillStyle = i % 4 ? '#5b9bff' : '#4fd8c0';
		rr(g, 304 + i * 30.5, 486 - v, 18, v, 5);
		g.fill();
	}
	g.globalAlpha = 1;
}
