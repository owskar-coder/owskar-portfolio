// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// 02 · The Day Job — Software Engineer, Pune. Out of the tunnel into the city after rain:
// on a plaza I show the live map of schools and the dashboard it feeds, then up to the office at night.

import * as THREE from 'three';
import { canvasTexture, liveCanvas, card, FONTS, rr, ease, clamp, rng } from '../kit.js';
import { beam, flow, halo, steam } from '../flame.js';
import { tunnelExit } from './exit.js';

const NIGHT = {
	skyTop: '#0a1230', skyHorizon: '#3a3560', skyBottom: '#05070f',
	sky: 'dusk', skyGain: 0.1, skyTint: '#8a90e6', skyDir: [0.16, 0.03, -1], // the last light, at the end of the street
	fog: '#1b2146', fogNear: 45, fogFar: 520, fogSun: 0,
	hemi: 0, sun: '#ffe9d0', sunI: 0, sunDir: [0.75, 0.62, 0.3], sunGlow: 0,
	stars: 0.3, bloom: 0.55, exposure: 1.9, rim: 0.3, env: 1, dof: 0.05, vignette: 0.34, sat: 1.06, shadowFar: 12
};
const TUNNEL = { ...NIGHT, fog: '#0b0e1c', fogNear: 14, fogFar: 150, bloom: 0.6, exposure: 1.15, env: 0.9, stars: 0, sat: 1 };
const PLAZA = { ...NIGHT, dof: 0.12, exposure: 1.75 };
const OFFICE = { ...NIGHT, exposure: 1.25, sunI: 1.5, dof: 0.32, bloom: 0.45, fogNear: 60 };
const RISE = { ...NIGHT, skyTint: '#a884e0', fog: '#2a1e4e', stars: 0.75 };

/** where the detailed office stands inside the tower */
export const DESK = [-22, 12.2, -85];

export default {
	id: 'engineer',
	origin: [0, 0, -300],
	span: 6.6,
	card: [0.5, 1.3],
	mirror: { y: 0, u: [0, 4.35] },
	probes: [
		{ u: 0, at: [0, 2.2, 40] },
		{ u: 0.55, at: [1, 3.2, -22] },
		{ u: 2.6, at: [14, 2.4, -34] },
		{ u: 4.3, at: [-18.4, 13.9, -83.4] },
		{ u: 5.75, at: [-6, 40, -74] }
	],
	stations: {
		'engineer-intro': [1.3, 2.3],
		'engineer-live': [2.9, 3.9],
		'engineer-desk': [4.5, 5.5]
	},
	shots: [
		{ u: 0.4, pos: [0, 2.7, 22], look: [0, 2.8, -4], fov: 54 },
		{ u: 0.9, pos: [0.5, 3.6, -4], look: [-2, 6.5, -40], fov: 50 },
		{ u: 1.3, pos: [4, 6.2, -16], look: [-13, 11, -80], fov: 46 },
		{ u: 2.3, pos: [3.4, 6.0, -18.6], look: [-13, 11, -82], fov: 46 },
		{ u: 2.9, pos: [9.2, 2.3, -26.4], look: [17.4, 2.75, -38.2], fov: 44, focus: 10 },
		{ u: 3.9, pos: [9.8, 2.2, -27.2], look: [17.6, 2.75, -38.4], fov: 44, focus: 9 },
		{ u: 4.2, pos: [-0.5, 10.5, -52], look: [-16, 13.6, -82], fov: 46 },
		{ u: 4.38, pos: [-11.6, 13.9, -79.6], look: [-19.2, 13.2, -85.0], fov: 42 },
		{ u: 4.5, pos: [-16.3, 13.75, -82.0], look: [-20.2, 13.2, -85.4], fov: 33, focus: 4.8 },
		{ u: 5.5, pos: [-16.7, 13.7, -82.5], look: [-20.2, 13.2, -85.4], fov: 33, focus: 4.3 },
		{ u: 5.72, pos: [-11.2, 14.6, -80.2], look: [-18, 16, -86], fov: 46 },
		{ u: 6.1, pos: [-6, 32, -74], look: [-18, 44, -86], fov: 48 },
		{ u: 6.6, pos: [-9, 58, -75], look: [-20, 66.5, -86], fov: 50 }
	],
	atmosphere: [
		{ u: 0, ...TUNNEL },
		{ u: 0.4, ...TUNNEL },
		{ u: 0.85, ...NIGHT },
		{ u: 2.4, ...NIGHT },
		{ u: 2.85, ...PLAZA },
		{ u: 3.95, ...PLAZA },
		{ u: 4.45, ...OFFICE },
		{ u: 5.5, ...OFFICE },
		{ u: 5.8, ...NIGHT },
		{ u: 6.6, ...RISE }
	],

	/** @param {any} ctx */
	async build(ctx) {
		const { uTime } = ctx;
		const [city, office, traffic] = await Promise.all([
			ctx.loadSet('plaza', { props: true, sun: false }),
			ctx.loadSet('office', { props: true, sun: false }),
			ctx.loadSet('traffic', { lm: false, sun: false }),
			ctx.people('me', 'dev-a', 'dev-b')
		]);
		const group = new THREE.Group(), room = office.group;
		room.position.set(...DESK);
		group.add(city.group, room);
		const X = city.extras, exit = tunnelExit(0.2);
		group.add(exit);

		// ── lamps: a cone of lit mist under the nearest ones ──
		const air = new THREE.Group();
		for (const [x, y, z] of X.lamps) {
			if (z < -112 || z > 0) continue;
			air.add(beam([x, y, z], [x, 0.2, z], 0.12, 3.4, '#ffc98e', 0.05, uTime, { noise: 0.35, seg: 24 }));
			const h = halo('#ffc58a', 2.6, 0.16);
			h.position.set(x, y - 0.05, z);
			air.add(h);
		}
		air.traverse((o) => (o.userData.noProbe = true));
		group.add(air);

		// ── traffic ──
		const cars = [], T = traffic.objects;
		const lane = (src, x, v, off, dir) => {
			const o = src.clone();
			o.traverse((q) => (q.castShadow = false));
			o.position.set(x, 0, 0);
			o.rotation.y = dir > 0 ? Math.PI : 0;
			group.add(o);
			cars.push({ o, v, off, dir });
		};
		lane(T.car, -2.0, 8.5, 0, -1);
		lane(T.auto, -2.2, 7, 95, -1);
		lane(T.car2, -1.9, 9, 190, -1);
		lane(T.car2, 2.0, 8.6, 30, 1);
		lane(T.auto, 2.3, 6.8, 120, 1);
		lane(T.car, 1.9, 9.2, 215, 1);
		const train = new THREE.Group();
		for (let i = 0; i < 4; i++) {
			const c = T.train.clone();
			c.position.set(i * 19.2, 0, 0);
			train.add(c);
		}
		train.position.set(-200, 8.95, -118.5);
		group.add(train);
		const lanes = [];
		for (let i = -9; i < 9; i++) {
			const x = i * 34 + 17;
			if (Math.abs(x) > 20) lanes.push([[x - 2, 1, -130], [x - 2, 1, -470], '#ff2a18'], [[x + 2, 1, -470], [x + 2, 1, -130], '#fff0d8']);
		}
		for (let i = 0; i < 10; i++) {
			const z = -129 - i * 33;
			lanes.push([[-330, 1, z], [330, 1, z], '#fff0d8'], [[330, 1, z - 3], [-330, 1, z - 3], '#ff2a18']);
		}
		lanes.push([[-2.5, 1, -126], [-2.5, 1, -470], '#ff2a18'], [[2.5, 1, -470], [2.5, 1, -126], '#fff0d8']);
		const far = flow(lanes, ctx.mobile ? 6 : 12, { uTime, size: 0.55, power: 5 });
		far.userData.noProbe = true;
		group.add(far);

		// ── the live map: every school a glowing column, and what they send to the dashboard ──
		const holo = schoolMap(X.holo, X.screen, uTime);
		group.add(holo.group);
		const host = ctx.person('me', { pose: 'teach' });
		host.root.position.set(...X.me);
		host.root.rotation.y = X.holo.ry + 0.1;
		group.add(host.root);
		const dash = liveCanvas(1024, 576);
		const wall = card(dash.tex, X.screen.w, X.screen.h, { transparent: false, glow: 1.5 });
		wall.position.set(...X.screen.at);
		wall.rotation.y = X.screen.ry;
		group.add(wall);

		// ── the office ──
		const code = canvasTexture(1024, 576, drawCode), mono = canvasTexture(512, 294, drawTerminal);
		const show = (s, tex, glow) => {
			const m = card(tex, s.w, s.h, { transparent: false, glow });
			m.position.set(...s.at);
			m.rotation.y = s.ry;
			room.add(m);
		};
		show(office.extras.walls[0], dash.tex, 0.95);
		show(office.extras.walls[1], code, 0.95);
		(office.extras.screens ?? []).forEach((s, i) => show(s, i % 2 ? mono : code, 1.0));
		for (const at of office.extras.steam ?? []) {
			const s = steam(5, { color: '#fff4ea', opacity: 0.09, r0: 0.012, r1: 0.05, h: 0.2, spread: 0.012, speed: 0.16, uTime });
			s.position.set(...at);
			room.add(s);
		}
		const sit = (id, x, z, ry) => {
			const p = ctx.person(id, { pose: 'type' });
			p.root.position.set(x, 0, z);
			p.root.rotation.y = ry;
			room.add(p.root);
			return p;
		};
		const me = sit('me', 2.1, -0.1, Math.PI / 2);
		const team = [sit('dev-b', -3.91, 0.65, -Math.PI / 2), sit('dev-a', -5.89, -1.3, Math.PI / 2)];

		const warm = new THREE.Color('#ffb875'), cool = new THREE.Color('#9fc4ff');
		let drawn = -1;
		return {
			group,
			/** @param {any} f */
			update(f) {
				const t = f.time, u = f.u >= 0 && f.uL >= 0 ? f.uL : 0, inside = u > 4.0 && u < 6.0, plaza = u < 4.4;
				exit.material.opacity = 1 - ease(u, 0.02, 0.34);
				exit.visible = u < 0.35;
				room.visible = u > 0.3 && u < 6.6;
				air.visible = u > 0.2;
				holo.group.visible = host.root.visible = plaza && u > 1.2;
				if (host.root.visible) {
					host.lookAt(f.camera.position);
					host.update(f.dt);
					holo.update(t, ease(u, 2.2, 3.1));
				}
				me.root.visible = inside;
				for (const p of team) p.root.visible = inside;
				if (inside) {
					me.lookAt(f.camera.position);
					me.update(f.dt);
					for (const p of team) p.update(f.dt);
				}
				if (f.lights && u > 1.6 && u < 4.05) {
					const [a, b] = f.lights;
					point(a, group, cool, X.me[0] - 1.3, 1.8, X.me[2] + 0.7, 5, 4.5); // the map on my face
					point(b, group, warm, X.me[0] - 0.6, 3.0, X.me[2] + 2.4, 7, 14); // a street lamp behind the camera
				}
				if (f.lights && u > 4.1 && u < 6) {
					const [a, b] = f.lights, k = ease(u, 4.1, 4.4) * (1 - ease(u, 5.6, 6));
					point(a, group, warm, -22 + 3.1, 12.2 + 1.35, -85 + 0.95, 4, 1.5 * k); // the desk lamp
					point(b, group, cool, -22 + 2.62, 12.2 + 1.0, -85 - 0.1, 1.6, 0.35 * k); // the laptop
				}
				for (const c of cars) {
					// from the far end of the street through the tunnel and back round
					const L = 260, k = (t * c.v + c.off) % L;
					c.o.position.z = c.dir < 0 ? 60 - k : -200 + k;
					c.o.visible = u < 4.4 || u > 5.7;
				}
				train.position.x = -270 + ((t * 17 + 150) % 520);
				if (t - drawn > 0.09 && u > 0.4 && u < 6) {
					drawn = t;
					drawDash(dash.g, dash.w, dash.h, t);
					dash.tex.needsUpdate = true;
				}
			}
		};
	}
};

function point(l, group, color, x, y, z, distance, intensity) {
	l.color.copy(color);
	l.decay = 2;
	l.distance = distance;
	l.intensity = intensity;
	l.position.set(x, y, z).add(group.position);
}

function drawTerminal(g, w, h) {
	g.fillStyle = '#0a0f1c';
	g.fillRect(0, 0, w, h);
	const r = rng(8);
	for (let i = 0; i < 17; i++) {
		let x = 16 + (i % 5 ? 14 : 0);
		for (let k = 0; k < 2 + r() * 5; k++) {
			const l = 16 + r() * 70;
			g.fillStyle = ['#7ee787', '#82aaff', '#c792ea', '#aab6d0', '#ffcb6b'][Math.floor(r() * 5)];
			g.globalAlpha = 0.85;
			g.fillRect(x, 14 + i * 16, l, 6);
			x += l + 9;
			if (x > w - 60) break;
		}
	}
	g.globalAlpha = 1;
}

function drawCode(g, w, h) {
	g.fillStyle = '#0b1020';
	g.fillRect(0, 0, w, h);
	g.fillStyle = '#121a33';
	g.fillRect(0, 0, w, 52);
	['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => {
		g.fillStyle = c;
		g.beginPath();
		g.arc(30 + i * 28, 26, 9, 0, Math.PI * 2);
		g.fill();
	});
	g.fillStyle = '#8aa2d6';
	g.font = `500 23px ${FONTS.mono}`;
	g.fillText('dashboard/Attendance.svelte', 140, 34);
	const K = '#c792ea', T = '#e6edf3', S = '#c3e88d', F = '#82aaff', C = '#5d6c94';
	const lines = [
		[[T, '<'], [K, 'script'], [T, '>']],
		[[K, '  import'], [T, ' Chart '], [K, 'from'], [S, " '$lib/Chart.svelte'"]],
		[[K, '  let'], [T, ' { school } = '], [F, '$props'], [T, '()']],
		[[K, '  let'], [T, ' rows = '], [F, '$state'], [T, '([])']],
		[],
		[[C, '  // new marks arrive as teachers save them']],
		[[F, '  $effect'], [T, '(() => {']],
		[[K, '    const'], [T, ' live = '], [F, 'subscribe'], [T, '(school.id, (row) => {']],
		[[T, '      rows = ['], [K, '...'], [T, 'rows, row].'], [F, 'slice'], [T, '(-60)']],
		[[T, '    })']],
		[[K, '    return'], [T, ' () => live.'], [F, 'close'], [T, '()']],
		[[T, '  })']],
		[[T, '</'], [K, 'script'], [T, '>']],
		[],
		[[T, '<'], [F, 'Chart'], [T, ' {rows} title='], [S, '"Present today"'], [T, ' />']]
	];
	lines.forEach((parts, i) => {
		let x = 66;
		const y = 92 + i * 32;
		g.fillStyle = '#3d4b70';
		g.fillText(String(i + 1).padStart(2, ' '), 18, y);
		for (const [c, s] of parts) {
			g.fillStyle = c;
			g.fillText(s, x, y);
			x += g.measureText(s).width;
		}
	});
}

function drawDash(g, w, h, t) {
	const box = (x, y, bw, bh, title) => {
		rr(g, x, y, bw, bh, 14);
		g.fillStyle = '#101a34';
		g.fill();
		if (!title) return;
		g.fillStyle = '#8fa3d0';
		g.font = `600 17px ${FONTS.body}`;
		g.fillText(title, x + 18, y + 28);
	};
	g.fillStyle = '#070d1d';
	g.fillRect(0, 0, w, h);
	g.fillStyle = '#eef4ff';
	g.font = `700 34px ${FONTS.body}`;
	g.fillText('Live attendance', 30, 54);
	g.fillStyle = `rgba(74, 240, 170, ${0.55 + 0.45 * Math.sin(t * 4)})`;
	g.beginPath();
	g.arc(w - 172, 42, 7, 0, Math.PI * 2);
	g.fill();
	g.fillStyle = '#4af0aa';
	g.font = `500 20px ${FONTS.mono}`;
	g.fillText('streaming', w - 154, 49);
	// three gauges
	['Present', 'Late', 'Absent'].forEach((n, i) => {
		const x = 30 + i * 200, c = ['#58e6ff', '#ffd23f', '#ff7a90'][i], k = [0.86, 0.34, 0.2][i] + 0.03 * Math.sin(t * 0.8 + i * 2);
		box(x, 82, 184, 164, n);
		g.lineCap = 'round';
		g.lineWidth = 15;
		g.strokeStyle = '#1d2a4e';
		g.beginPath();
		g.arc(x + 92, 184, 44, Math.PI * 0.8, Math.PI * 2.2);
		g.stroke();
		g.strokeStyle = c;
		g.beginPath();
		g.arc(x + 92, 184, 44, Math.PI * 0.8, Math.PI * (0.8 + 1.4 * k));
		g.stroke();
	});
	// classes × hours
	box(630, 82, 364, 164, 'By class');
	for (let y = 0; y < 5; y++)
		for (let x = 0; x < 14; x++) {
			const k = 0.5 + 0.5 * Math.sin(x * 1.7 + y * 2.9 + t * 0.7 * ((x + y) % 3 ? 1 : 0.4));
			g.fillStyle = `rgba(${90 + 60 * k}, ${120 + 110 * k}, 255, ${0.18 + 0.82 * k})`;
			g.fillRect(648 + x * 23.6, 122 + y * 22.5, 20, 19);
		}
	// arrivals over time
	box(30, 262, 584, 284, 'Marked in the last minute');
	const n = 26;
	for (let i = 0; i < n; i++) {
		const s = Math.floor(t * 1.6) + i, v = 0.2 + 0.72 * Math.abs(Math.sin(s * 12.9898) * 0.6 + Math.sin(s * 0.45) * 0.4), y = v * 196 * (i === n - 1 ? (t * 1.6) % 1 : 1);
		g.fillStyle = i === n - 1 ? '#aef4ff' : i % 5 ? '#3f8cff' : '#7a6bff';
		rr(g, 52 + i * 21, 526 - y, 14, y, 4);
		g.fill();
	}
	// trend
	box(630, 262, 364, 284, 'This term');
	const y = (i) => 470 - 130 * (0.45 + 0.28 * Math.sin(i * 0.31 + t * 0.6) + 0.2 * Math.sin(i * 0.83 - t * 0.35));
	g.beginPath();
	for (let i = 0; i <= 40; i++) g.lineTo(650 + i * 8.1, y(i));
	g.strokeStyle = '#ffd23f';
	g.lineWidth = 4;
	g.stroke();
	g.lineTo(974, 526);
	g.lineTo(650, 526);
	g.fillStyle = 'rgba(255, 210, 63, 0.13)';
	g.fill();
}

/** a hologram on the round table: hexagons for schools, height = who is in class right now */
function schoolMap({ at, ry, r }, screen, uTime) {
	const group = new THREE.Group(), table = new THREE.Group(), R = rng(17), cells = [];
	table.position.set(...at);
	table.rotation.y = ry;
	group.add(table);
	const s = 0.17;
	for (let q = -14; q <= 14; q++)
		for (let p = -14; p <= 14; p++) {
			const x = s * 1.76 * (q + p / 2), z = s * 1.53 * p, d = Math.hypot(x, z);
			// the outline of a district, not a disc
			if (d > r * (0.8 + 0.13 * Math.sin(Math.atan2(z, x) * 3 + 1) + 0.07 * Math.sin(Math.atan2(z, x) * 7))) continue;
			const n = 0.5 + 0.5 * Math.sin(x * 1.9 + 1) * Math.cos(z * 1.6 - x);
			cells.push({ x, z, h: 0.1 + 0.95 * n * n + R() * 0.16, ph: R() * 6.28, late: R() < 0.05, d });
		}
	const mat = new THREE.ShaderMaterial({
		transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime },
		vertexShader: 'varying float vY; varying vec3 vC, vN, vV; void main() { vY = position.y; vC = instanceColor; vec4 w = modelViewMatrix * instanceMatrix * vec4( position, 1.0 ); vN = normalize( normalMatrix * normal ); vV = normalize( - w.xyz ); gl_Position = projectionMatrix * w; }',
		fragmentShader: 'varying float vY; varying vec3 vC, vN, vV; void main() { float rim = pow( 1.0 - abs( dot( normalize( vN ), normalize( vV ) ) ), 1.5 ); float top = smoothstep( 0.93, 1.0, vY ); gl_FragColor = vec4( vC * ( 0.05 + 0.3 * vY * vY + 0.16 * rim + top * 0.75 ), 1.0 ); }'
	});
	const cols = new THREE.InstancedMesh(new THREE.CylinderGeometry(s * 0.86, s * 0.86, 1, 6).translate(0, 0.5, 0), mat, cells.length);
	const lo = new THREE.Color('#1c5cff'), hi = new THREE.Color('#4ff0d8'), amber = new THREE.Color('#ff8a3c'), c = new THREE.Color(), m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), k3 = new THREE.Vector3();
	for (let i = 0; i < cells.length; i++) cols.setColorAt(i, lo);
	cols.frustumCulled = false;
	table.add(cols);
	// a scan line sweeps the district
	const ring = new THREE.Mesh(new THREE.RingGeometry(0.985, 1, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#7fe8ff').multiplyScalar(2.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
	table.add(ring);
	const glow = halo('#3f9cff', 9, 0.07);
	glow.position.y = 0.8;
	table.add(glow);

	// marks fly from the tallest schools to the dashboard
	const from = cells.filter((x) => x.h > 0.6 && !x.late).sort((a, b) => a.ph - b.ph).slice(0, 11), up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
	const right = new THREE.Vector3(Math.cos(screen.ry), 0, -Math.sin(screen.ry)), curves = from.map((a, i) => {
		const A = new THREE.Vector3(a.x, a.h, a.z).applyAxisAngle(up, ry).add(new THREE.Vector3(...at)), B = new THREE.Vector3(...screen.at).addScaledVector(right, (i / 10 - 0.5) * screen.w * 0.8);
		B.y += Math.sin(i * 2.3) * 1.6;
		const M = A.clone().lerp(B, 0.45);
		M.y = Math.max(A.y, B.y) + 1.1 + (i % 3) * 0.4;
		return new THREE.QuadraticBezierCurve3(A, M, B);
	});
	for (const cv of curves) {
		const line = new THREE.Mesh(new THREE.TubeGeometry(cv, 40, 0.011, 5), new THREE.MeshBasicMaterial({ color: '#3fa8ff', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
		group.add(line);
	}
	const PER = 4, dots = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.036, 0.16, 3, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#9ff4ff').multiplyScalar(3.5) }), curves.length * PER);
	dots.frustumCulled = false;
	group.add(dots);
	group.traverse((o) => (o.userData.noProbe = true));
	return {
		group,
		update(t, grow) {
			const sweep = (t * 0.55) % 1.35;
			ring.scale.setScalar(Math.max(0.01, sweep * r));
			ring.material.opacity = 1 - ease(sweep, 0.75, 1.05);
			cells.forEach((a, i) => {
				const hit = Math.exp(-(((a.d / r - sweep) / 0.07) ** 2)), k = ease(grow * 1.5 - (a.d / r) * 0.5, 0, 1);
				const h = (a.h * (0.86 + 0.14 * Math.sin(t * 0.9 + a.ph)) + hit * 0.1) * k + 0.012;
				cols.setMatrixAt(i, m.compose(p.set(a.x, 0, a.z), q, k3.set(1, h, 1)));
				c.copy(lo).lerp(hi, clamp(a.h * 1.1));
				if (a.late) c.lerp(amber, 0.75 + 0.25 * Math.sin(t * 3 + a.ph));
				cols.setColorAt(i, c.multiplyScalar(0.75 + hit * 1.4));
			});
			cols.instanceMatrix.needsUpdate = cols.instanceColor.needsUpdate = true;
			let n = 0;
			curves.forEach((cv, j) => {
				for (let k = 0; k < PER; k++) {
					const x = (t * (0.2 + (j % 3) * 0.03) + k / PER + j * 0.13) % 1;
					cv.getPoint(x, p);
					cv.getTangent(x, d);
					dots.setMatrixAt(n++, m.compose(p, q.setFromUnitVectors(up, d), one));
				}
			});
			q.identity();
			dots.instanceMatrix.needsUpdate = true;
		}
	};
}
