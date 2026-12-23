// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// 01 · The Family Flame — Owskar Candles, Peth Vadgaon (Kolhapur).
// A small-town street at golden hour: the workshop floor (melt → mould → cool → count → seal → box),
// the order desk, the loading bay, and the road out through the sugarcane — then a tunnel to the city.

import * as THREE from 'three';
import { canvasTexture, FONTS, rr, ease, clamp, blobShadow, TAU } from '../kit.js';
import { FlameField, dust, beam, steam } from '../flame.js';
import { tunnelExit } from './exit.js';

// the sun hangs low over the end of the street; the light maps were baked with exactly this direction
const SUN = [0.36, 0.245, -0.9];
const DUSK = {
	skyTop: '#6f6f96', skyHorizon: '#f0b898', skyBottom: '#4a3a34',
	fog: '#d8a184', fogNear: 26, fogFar: 520, fogSun: 0.35,
	hemi: 0, sun: '#ffb671', sunI: 3.4, sunDir: SUN, sunGlow: 0.3,
	sky: 'dusk', skyGain: 0.62,
	stars: 0, bloom: 0.42, exposure: 1.12, rim: 0.32, env: 1, dof: 0.14, vignette: 0.3, sat: 1.04, shadowFar: 44
};
const INSIDE = { ...DUSK, bloom: 0.45, exposure: 1.3, dof: 0.2, shadowFar: 26, rim: 0.28 };
const DESK = { ...DUSK, exposure: 1.2, dof: 0.3, shadowFar: 22 };
const ROAD = { ...DUSK, exposure: 1.08, dof: 0.1, shadowFar: 60 };
const TUNNEL = { ...ROAD, fog: '#0b0e1c', fogNear: 14, fogFar: 150, fogSun: 0, sunI: 0, sunGlow: 0, bloom: 0.6, exposure: 1.15, env: 0.9 };

export default {
	id: 'candles',
	origin: [0, 0, -100],
	span: 9.6,
	card: [0, 0.8],
	mirror: { y: 0, u: [8.7, 9.6] },
	probes: [
		{ u: 0, at: [0.4, 1.7, -7] },
		{ u: 2.05, at: [-11.8, 1.6, -13.4] },
		{ u: 3.95, at: [-7.0, 1.5, -1.2] },
		{ u: 5.5, at: [0.2, 1.6, -14] },
		{ u: 7.3, at: [-0.8, 2.2, -62] },
		{ u: 8.95, at: [0, 2.2, -134] }
	],
	stations: {
		'candles-intro': [0.8, 1.85],
		'candles-floor': [2.6, 3.65],
		'candles-deals': [4.35, 5.4],
		'candles-road': [6.0, 7.0]
	},
	shots: [
		{ u: 0, pos: [2.2, 1.9, 13.5], look: [-2.5, 2.7, -8], fov: 40, cut: true },
		{ u: 0.8, pos: [2.9, 1.75, -2.4], look: [-4.6, 2.35, -11.2], fov: 42, focus: 8.2 },
		{ u: 1.85, pos: [2.7, 1.72, -3.3], look: [-4.7, 2.35, -11.6], fov: 42, focus: 7.4 },
		{ u: 2.25, pos: [-1.6, 1.9, -9.4], look: [-12.5, 1.5, -12.6], fov: 48 },
		{ u: 2.6, pos: [-7.3, 1.8, -10.4], look: [-14.4, 1.2, -12.7], fov: 50, focus: 5.2 },
		{ u: 3.65, pos: [-8.0, 1.72, -11.2], look: [-14.6, 1.15, -13.6], fov: 50, focus: 4.4 },
		{ u: 3.85, pos: [-4.2, 1.9, -9.3], look: [-7, 1.6, -3], fov: 48 },
		{ u: 4.05, pos: [-1.4, 1.9, -6.2], look: [-7, 1.5, -1.2], fov: 46 },
		{ u: 4.35, pos: [-2.2, 1.6, -3.0], look: [-7.6, 1.35, -0.6], fov: 42, focus: 5.0 },
		{ u: 5.4, pos: [-2.5, 1.58, -2.6], look: [-7.6, 1.35, -0.5], fov: 42, focus: 4.6 },
		{ u: 5.75, pos: [2.9, 1.9, -6.6], look: [-1.8, 1.2, -15], fov: 44 },
		{ u: 6.0, pos: [3.1, 1.6, -9.6], look: [-1.4, 1.35, -16.4], fov: 44, focus: 5.6 },
		{ u: 7.0, pos: [2.7, 1.65, -10.4], look: [-1.3, 1.2, -18.4], fov: 44, focus: 6.4 },
		{ u: 7.6, pos: [2.2, 2.6, -27], look: [-1.1, 1.4, -44], fov: 48 },
		{ u: 8.2, pos: [1.7, 2.5, -55], look: [-0.4, 1.7, -74], fov: 50 },
		{ u: 8.75, pos: [1.7, 2.0, -88], look: [2.0, 2.2, -106], fov: 52 },
		{ u: 9.15, pos: [0, 2.4, -112], look: [0, 2.7, -134], fov: 54 },
		{ u: 9.6, pos: [0, 2.3, -150], look: [0, 2.6, -176], fov: 58 }
	],
	atmosphere: [
		{ u: 0, ...DUSK },
		{ u: 1.95, ...DUSK },
		{ u: 2.4, ...INSIDE },
		{ u: 3.65, ...INSIDE },
		{ u: 4.15, ...DESK },
		{ u: 5.45, ...DESK },
		{ u: 5.85, ...DUSK },
		{ u: 7.1, ...DUSK },
		{ u: 7.7, ...ROAD },
		{ u: 8.95, ...ROAD },
		{ u: 9.3, ...TUNNEL },
		{ u: 9.6, ...TUNNEL }
	],

	/** @param {any} ctx */
	async build(ctx) {
		const { uTime } = ctx;
		const [town, road, truck] = await Promise.all([
			ctx.loadSet('candles', { props: true }),
			ctx.loadSet('road'),
			ctx.loadSet('tempo', { lm: false }),
			ctx.people('me', 'elder', 'crew-a', 'crew-b', 'crew-c')
		]);
		const group = new THREE.Group();
		group.add(town.group, road.group, tunnelExit(-199.8));
		const flames = new FlameField(town.extras.flames.length + 2, uTime);
		for (const [x, y, z, s] of town.extras.flames) flames.add(x, y, z, s);
		group.add(flames.mesh);

		// ── the air: steam over the vats, dust in the light from the roof windows ──
		const inside = new THREE.Group();
		for (const [x, y, z] of town.extras.steam ?? []) {
			const s = steam(9, { color: '#fff0e2', opacity: 0.1, r0: 0.35, r1: 1.0, h: 2.1, spread: 0.35, speed: 0.12, uTime, seed: Math.round(z * 10) });
			s.position.set(x, y, z);
			inside.add(s);
		}
		for (const [x, z] of [[-14.2, -8.4], [-10.8, -14.6], [-14.2, -18.2]]) inside.add(beam([x, 6.3, z], [x - 0.5, 0.1, z + 0.7], 0.5, 1.05, '#ffd9ae', 0.07, uTime));
		inside.add(dust(ctx.mobile ? 120 : 260, [-18.5, 0.3, -20.5, -6, 4.6, -5], { color: '#ffd9a8', size: 0.012, opacity: 0.35, uTime }));
		group.add(inside);

		// ── the six steps, named over the machines while we stand on the floor ──
		const steps = [
			['1', 'MELT', -17.2, 2.42, -10.7],
			['2', 'MOULD', -14.7, 1.95, -12.9],
			['3', 'COOL', -18.9, 2.62, -16.2],
			['4', 'COUNT', -11.4, 1.72, -18.8],
			['5', 'SEAL', -11.3, 1.62, -16.7],
			['6', 'BOX', -7.9, 2.05, -20.2]
		].map(([n, t, x, y, z]) => {
			const s = stepLabel(n, t);
			s.position.set(x, y, z);
			s.userData.y = y;
			group.add(s);
			return s;
		});

		// ── the tempo (three-wheeler goods carrier) ──
		const tempo = new THREE.Group();
		tempo.add(truck.group);
		group.add(tempo);
		const wheels = ['wF', 'wL', 'wR'].map((n) => truck.objects[n]);
		const path = new THREE.CatmullRomCurve3(
			[[-1.9, -15], [-1.6, -30], [-1.4, -60], [-0.8, -86], [1.6, -96.5], [7.4, -103.2], [17, -107.4], [34, -111], [70, -115.6]].map(([x, z]) => new THREE.Vector3(x, 0, z))
		);
		const pathLength = path.getLength();
		const under = blobShadow(2.1, 3.9, 0.6);
		group.add(under);

		// ── me, in five places ──
		const mine = (pose, x, y, z, ry, s) => {
			const p = ctx.person('me', { pose, s });
			p.root.position.set(x, y, z);
			p.root.rotation.y = ry;
			group.add(p.root);
			return p;
		};
		const greet = mine('wave', -2.6, 0.15, -8.4, 0.74);
		const pour = mine('carry', -11.6, 0.06, -12.6, 0.9); // a jug of molten wax for the moulds
		pour.chest.add(jug());
		const deal = mine('handshake', -7.25, 0.18, -0.55, Math.PI / 2);
		const carry = mine('carry', 0.4, 0.004, -12.6, 0.55);
		carry.chest.add(carton());
		const driver = ctx.person('me', { pose: 'drive', s: 0.94 });
		driver.root.position.set(0, 0.36, -0.72);
		driver.root.rotation.y = Math.PI; // the tempo's nose points to -z
		tempo.add(driver.root);
		const avatars = [greet, pour, deal, carry, driver];

		// ── the customer, and the people who make the candles ──
		const other = (id, pose, x, y, z, ry) => {
			const p = ctx.person(id, { pose });
			p.root.position.set(x, y, z);
			p.root.rotation.y = ry;
			group.add(p.root);
			return p;
		};
		const customer = other('elder', 'handshake', -6.22, 0.18, -0.21, -Math.PI / 2);
		const crew = [
			other('crew-a', 'work', -12.42, 0.06, -17.0, Math.PI / 2),
			other('crew-b', 'work', -13.75, 0.06, -14.5, -Math.PI / 2),
			other('crew-c', 'work', -18.35, 0.06, -17.4, -Math.PI / 2 + 0.1)
		];
		const locals = [customer, ...crew];

		const camPos = new THREE.Vector3(), warm = new THREE.Color('#ffc890');
		return {
			group,
			/** @param {any} f */
			update(f) {
				const u = f.uL;
				camPos.copy(f.camera.position);
				town.group.visible = u < 8.4;
				road.group.visible = u < 2.3 || u > 3.7;
				inside.visible = u < 4.2;
				greet.root.visible = u < 2.15;
				pour.root.visible = u >= 1.9 && u < 4.0;
				deal.root.visible = u >= 3.6 && u < 5.85;
				carry.root.visible = u >= 5.5 && u < 6.9;
				driver.root.visible = u >= 6.5;
				customer.root.visible = u > 3.6 && u < 6.0;
				for (const p of crew) p.root.visible = u > 0.4 && u < 4.4;
				for (const p of [...avatars, ...locals]) {
					if (!p.root.visible) continue;
					p.lookAt(camPos);
					p.update(f.dt);
				}
				if (f.lights) {
					const [a, b] = f.lights;
					if (u > 1.7 && u < 4.1) {
						// people on the floor stand under two hanging lamps
						const k = ease(u, 1.7, 2.2) * (1 - ease(u, 3.75, 4.1));
						lampLight(a, group, warm, -13.3, 3.3, -13.0, 14, 11 * k);
						lampLight(b, group, warm, -11.4, 3.3, -17.4, 10, 7 * k);
					} else if (u > 4.0 && u < 5.8) {
						// the tube light over the order desk
						lampLight(a, group, warm, -7.9, 2.85, -1.9, 9, 7 * ease(u, 4.0, 4.3) * (1 - ease(u, 5.5, 5.8)));
					}
				}
				// the tempo leaves the bay and takes the district road at the fork
				const k = ease(u, 6.55, 9.0), p = path.getPointAt(k), t1 = path.getTangentAt(k), t2 = path.getTangentAt(Math.min(1, k + 0.012));
				const yaw = Math.atan2(t1.x, t1.z) + Math.PI;
				tempo.position.copy(p);
				tempo.rotation.y = yaw;
				const moving = clamp(Math.min((k - 0.0005) * 400, (0.9995 - k) * 400));
				tempo.position.y = moving * 0.006 * Math.sin(f.time * 21);
				for (const w of wheels) w.rotation.x = (-k * pathLength) / 0.235;
				wheels[0].rotation.order = 'YXZ';
				wheels[0].rotation.y = clamp((Math.atan2(t2.x, t2.z) + Math.PI - yaw) * 2.4, -0.5, 0.5);
				tempo.visible = u > 5.2;
				under.visible = tempo.visible;
				under.position.set(p.x, 0.012, p.z);
				under.rotation.z = yaw;
				// step labels rise one after another
				const pop = ease(u, 2.35, 2.75) * (1 - ease(u, 3.75, 4.05));
				steps.forEach((m, i) => {
					const s = ease(pop, i * 0.08, i * 0.08 + 0.5);
					m.visible = s > 0.01;
					m.material.opacity = s;
					m.position.y = m.userData.y - (1 - s) * 0.18 + Math.sin(f.time * 1.4 + i) * 0.012;
				});
			}
		};
	}
};

function lampLight(l, group, color, x, y, z, distance, intensity) {
	l.color.copy(color);
	l.decay = 2;
	l.distance = distance;
	l.intensity = intensity;
	l.position.set(x, y, z).add(group.position);
}

/** a small floating tag: number in an amber disc, name beside it */
function stepLabel(n, text) {
	const tex = canvasTexture(512, 160, (g, w, h) => {
		g.clearRect(0, 0, w, h);
		g.font = `700 62px ${FONTS.body}`;
		const tw = g.measureText(text).width, bw = 132 + tw + 44, x0 = (w - bw) / 2;
		rr(g, x0, 26, bw, 108, 54);
		g.fillStyle = 'rgba(28, 16, 10, 0.72)';
		g.fill();
		g.lineWidth = 3;
		g.strokeStyle = 'rgba(255, 205, 140, 0.55)';
		g.stroke();
		g.beginPath();
		g.arc(x0 + 58, 80, 38, 0, TAU);
		g.fillStyle = '#ffb45c';
		g.fill();
		g.fillStyle = '#2a140a';
		g.textAlign = 'center';
		g.textBaseline = 'middle';
		g.font = `700 50px ${FONTS.body}`;
		g.fillText(n, x0 + 58, 84);
		g.textAlign = 'left';
		g.font = `700 62px ${FONTS.body}`;
		g.fillStyle = '#fff4e2';
		g.fillText(text, x0 + 118, 84);
	});
	const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, opacity: 0 }));
	s.scale.set(0.96, 0.3, 1);
	s.renderOrder = 20;
	s.userData.noProbe = true;
	return s;
}

/** a steel jug full of molten wax, held at chest height */
function jug() {
	const g = new THREE.Group();
	const steel = new THREE.MeshStandardMaterial({ color: '#c9ced2', roughness: 0.3, metalness: 1, side: THREE.DoubleSide });
	const body = new THREE.Mesh(new THREE.LatheGeometry([[0, -0.12], [0.098, -0.12], [0.106, -0.11], [0.112, -0.02], [0.104, 0.07], [0.099, 0.11], [0.106, 0.128], [0.1, 0.13], [0.094, 0.11]].map(([x, y]) => new THREE.Vector2(x, y)), 40), steel);
	const spout = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.1, 18, 1, true, 0, Math.PI * 2), steel);
	spout.position.set(0, 0.112, 0.108);
	spout.rotation.x = 2.25;
	const handle = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.0085, 10, 26, Math.PI * 1.1), steel);
	handle.position.set(-0.108, 0.0, 0);
	handle.rotation.set(0, 0, Math.PI / 2 - 0.15);
	const wax = new THREE.Mesh(new THREE.CircleGeometry(0.097, 36), new THREE.MeshPhysicalMaterial({ color: '#f58fae', emissive: '#ff6a3c', emissiveIntensity: 0.18, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }));
	wax.rotation.x = -Math.PI / 2;
	wax.position.y = 0.092;
	g.add(body, spout, handle, wax);
	g.position.set(0, -0.03, 0.46);
	return g;
}

/** one master carton of candles */
function carton() {
	const label = canvasTexture(512, 384, (g, w, h) => {
		g.fillStyle = '#bd8f5d';
		g.fillRect(0, 0, w, h);
		for (let i = 0; i < 900; i++) {
			g.fillStyle = `rgba(${i % 2 ? '70,40,16' : '230,190,140'},${0.03 + 0.05 * Math.random()})`;
			g.fillRect(Math.random() * w, Math.random() * h, 8 + Math.random() * 60, 1.5);
		}
		g.fillStyle = '#4a2412';
		g.textAlign = 'center';
		g.font = `700 50px ${FONTS.body}`;
		g.fillText('OWSKAR CANDLES', w / 2, 170);
		g.font = `600 32px ${FONTS.body}`;
		g.fillText('100 DOZEN · 180 GM', w / 2, 228);
		g.font = `500 27px ${FONTS.mono}`;
		g.fillText('1,200 CANDLES', w / 2, 278);
	});
	const paper = new THREE.MeshStandardMaterial({ color: '#c08f5c', roughness: 0.86 }), face = new THREE.MeshStandardMaterial({ map: label, roughness: 0.86 });
	const g = new THREE.Group();
	g.add(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.32), [paper, paper, paper, paper, face, face]));
	const tape = new THREE.Mesh(new THREE.BoxGeometry(0.422, 0.002, 0.05), new THREE.MeshStandardMaterial({ color: '#d9b479', roughness: 0.25 }));
	tape.position.y = 0.151;
	g.add(tape);
	g.position.set(0, -0.02, 0.5);
	return g;
}
