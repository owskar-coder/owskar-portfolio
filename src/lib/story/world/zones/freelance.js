// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// 03 · After Hours — freelance. A rooftop studio on top of the day-job tower: clients' builds
// leave by drone; five floating platforms show the process, one small scene for every step.

import * as THREE from 'three';
import { canvasTexture, card, FONTS, ease, lerp, clamp } from '../kit.js';
import { flow, halo, dust } from '../flame.js';

const VIOLET = {
	skyTop: '#0b0420', skyHorizon: '#4b1d72', skyBottom: '#120622',
	sky: 'dusk', skyGain: 0.13, skyTint: '#a884e0', skyDir: [-0.5, 0.03, -0.87],
	fog: '#2a1e4e', fogNear: 45, fogFar: 520, fogSun: 0,
	hemi: 0, sun: '#ffd6ae', sunI: 1.5, sunDir: [0.62, 0.62, 0.48], sunGlow: 0,
	stars: 0.75, bloom: 0.55, exposure: 1.5, rim: 0.45, env: 1, dof: 0.2, vignette: 0.32, sat: 1.06, shadowFar: 14
};
const ARRIVE = { ...VIOLET, sunI: 0, dof: 0.05, exposure: 1.7 };
const STEPS_ = { ...VIOLET, dof: 0.05, exposure: 1.6 };
const PREDAWN = { ...VIOLET, skyGain: 0.4, skyTint: '#ffb09a', fog: '#6a3f62', stars: 0.3, exposure: 1.5, dof: 0.05 };

const STEPS = [['DISCOVER', '#ff7ab8'], ['SCOPE', '#6fb4ff'], ['BUILD', '#ffa652'], ['DEMO', '#b08bff'], ['SHIP', '#5ff0c0']];

export default {
	id: 'freelance',
	origin: [-22, 67.4, -385],
	span: 4.8,
	card: [0.4, 1.2],
	also: ['engineer'],
	probes: [{ u: 0, at: [1.6, 2.2, 1.6] }, { u: 2.6, at: [13, 5.0, 1] }],
	stations: {
		'freelance-intro': [1.2, 2.2],
		'freelance-process': [2.8, 3.8]
	},
	shots: [
		{ u: 0.35, pos: [11, -0.6, 8.5], look: [0, 1.5, -1], fov: 50 },
		{ u: 0.8, pos: [9.2, 3.4, 8.6], look: [-1, 1.4, -1.5], fov: 44 },
		{ u: 1.2, pos: [2.35, 1.6, 2.65], look: [-1.2, 1.3, -1.1], fov: 42, focus: 4.2 },
		{ u: 2.2, pos: [1.95, 1.5, 2.25], look: [-1.2, 1.3, -1.1], fov: 42, focus: 3.7 },
		{ u: 2.8, pos: [0.5, 5.4, 9.5], look: [15, 2.6, -4.6], fov: 46 },
		{ u: 3.8, pos: [1.4, 5.2, 8.7], look: [15.5, 2.8, -5.2], fov: 45 },
		{ u: 4.3, pos: [-2.5, 5.6, 2.5], look: [-14, 6, -16], fov: 50 },
		{ u: 4.8, pos: [-14, 9, -20], look: [-30, 9, -44], fov: 52 }
	],
	flashes: [{ u: 4.8, w: 0.42, color: '#fff1d6' }],
	atmosphere: [
		{ u: 0, ...ARRIVE },
		{ u: 0.6, ...ARRIVE },
		{ u: 1.1, ...VIOLET },
		{ u: 2.3, ...VIOLET },
		{ u: 2.8, ...STEPS_ },
		{ u: 3.9, ...STEPS_ },
		{ u: 4.8, ...PREDAWN }
	],

	/** @param {any} ctx */
	async build(ctx) {
		const { uTime } = ctx;
		const [roof] = await Promise.all([ctx.loadSet('roof', { props: true, sun: false }), ctx.people('me')]);
		const group = new THREE.Group(), X = roof.extras;
		group.add(roof.group);

		// me on the sofa, the laptop on my knees
		const me = ctx.person('me', { pose: 'laptop' });
		me.root.position.set(X.sofa[0], X.sofa[1], X.sofa[2]);
		me.root.rotation.y = X.sofa[3];
		const lap = roof.objects.lap;
		lap.position.set(0, 0.645, 0.4);
		lap.rotation.set(-0.06, 0, 0);
		me.root.add(lap);
		group.add(me.root);

		// air: lamp dust and soft glows
		const motes = dust(ctx.mobile ? 60 : 140, [-6, 0.4, -4, 5, 3.6, 5], { color: '#ffd9a8', size: 0.012, uTime });
		group.add(motes);
		for (const [x, y, z, c, s, k] of [[-3.3, 3.75, -3.5, '#ff4fa8', 6.5, 0.12], [-5.2, 1.7, -5.2, '#ffcf9a', 6, 0.05]]) {
			const h = halo(c, s, k);
			h.position.set(x, y, z);
			h.userData.noProbe = true;
			group.add(h);
		}

		// the five steps: a ring of light and a name for each, linked by a line of light
		const camAt = new THREE.Vector3(0.9, 5.3, 9.1);
		const steps = X.platforms.map(([x, y, z], i) => {
			const g = new THREE.Group(), [name, c] = STEPS[i];
			g.position.set(x, y, z);
			g.rotation.y = Math.atan2(camAt.x - x, camAt.z - z);
			const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.035, 8, 72).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: c }));
			ring.position.y = -0.08;
			const tex = canvasTexture(640, 220, (q, w, h) => {
				q.textAlign = 'center';
				q.fillStyle = c;
				q.font = `600 62px ${FONTS.mono}`;
				q.fillText(`0${i + 1}`, w / 2, 70);
				q.fillStyle = '#ffffff';
				q.font = `700 96px ${FONTS.body}`;
				q.fillText(name, w / 2, 172);
			});
			const s = 1 + i * 0.13; // the far ones a little larger, so every name reads
			const label = card(tex, 2.6 * s, 0.894 * s, { fog: false });
			label.position.set(0, -0.85 * s, 1.35);
			const glow = halo(c, 6, 0.2);
			glow.position.set(0, 0.5, -1.2);
			g.add(ring, label, glow);
			g.userData.noProbe = true;
			group.add(g);
			return { ring: ring.material, label: label.material, glow: glow.material, base: new THREE.Color(c) };
		});
		const links = [];
		for (let i = 0; i < 4; i++) {
			const a = new THREE.Vector3(...X.platforms[i]), b = new THREE.Vector3(...X.platforms[i + 1]), d = b.clone().sub(a).normalize();
			a.addScaledVector(d, 1.65);
			b.addScaledVector(d, -1.65);
			links.push([a.toArray(), b.toArray(), STEPS[i + 1][1]]);
		}
		const line = flow(links, 14, { uTime, size: 0.06, speed: 0.55, power: 4, seed: 5 });
		line.userData.noProbe = true;
		group.add(line);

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
		const flight = new THREE.CatmullRomCurve3([[-0.4, 1.6, 0.2], [-3, 4.6, -1], [-9, 6.2, -10], [-18, 8.5, -26], [-30, 9.0, -44], [-46, 11, -70]].map((p) => new THREE.Vector3(...p)));

		const v = new THREE.Vector3(), w = new THREE.Vector3();
		return {
			group,
			/** @param {any} f */
			update(f) {
				const u = f.uL, t = f.time;
				me.root.visible = u > 0.2 && u < 4.7;
				me.lookAt(f.camera.position);
				me.update(f.dt);
				if (f.lights && u > 0.3 && u < 4.6) {
					const [a, b] = f.lights;
					a.color.set('#b9a0ff');
					a.decay = 2;
					a.distance = 2;
					a.intensity = 0.35;
					a.position.set(-0.32, 1.12, -0.12).add(group.position); // laptop screen on my face
					b.color.set('#ff5fae');
					b.decay = 2;
					b.distance = 9;
					b.intensity = 3.2;
					b.position.set(-2.9, 3.3, -2.6).add(group.position); // neon on my shoulders
				}
				const seen = u > 0.2;
				steps.forEach((s, i) => {
					const k = ease(u, 2.55 + i * 0.16, 2.78 + i * 0.16);
					s.ring.color.copy(s.base).multiplyScalar(lerp(0.35, 5, k));
					s.label.color.setScalar(lerp(0.12, 1.25, k));
					s.glow.opacity = seen ? k : 0;
				});
				line.visible = u > 2.4;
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
