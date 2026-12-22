// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// 03 · After Hours — freelance. A rooftop studio on top of the day-job tower:
// clients' builds ship out as glowing parcels; the process lights up step by step.

import * as THREE from 'three';
import { Builder, stringLights, canvasTexture, card, rr, FONTS, ease, lerp } from '../kit.js';

const VIOLET = {
	skyTop: '#0b0420', skyHorizon: '#4b1d72', skyBottom: '#120622',
	fog: '#2a1048', fogNear: 45, fogFar: 240,
	hemiSky: '#c9a6ff', hemiGround: '#1a0b26', hemi: 0.9,
	sun: '#ff9ad5', sunI: 0.85, sunDir: [-0.6, 0.35, -0.5], sunGlow: 0.5,
	stars: 0.85, bloom: 0.42, exposure: 1.0, rim: 0.4
};
const PREDAWN = { ...VIOLET, skyHorizon: '#ff8f70', skyTop: '#1c0c3a', sun: '#ffb38a', sunDir: [-0.45, 0.12, -0.88], sunGlow: 1.1, stars: 0.4, fog: '#5a2a5e' };

const STEPS = ['DISCOVER', 'SCOPE', 'BUILD', 'DEMO', 'SHIP'];

export default {
	id: 'freelance',
	origin: [-22, 67.4, -385],
	span: 4.8,
	card: [0.4, 1.2],
	also: ['engineer'],
	stations: {
		'freelance-intro': [1.2, 2.2],
		'freelance-process': [2.8, 3.8]
	},
	shots: [
		{ u: 0.35, pos: [11, -1.5, 8.5], look: [0, 1.5, -1], fov: 50 },
		{ u: 0.8, pos: [9.5, 3.6, 9.5], look: [-1, 1.4, -1.5], fov: 46 },
		{ u: 1.2, pos: [3.9, 2.1, 3.3], look: [-1.1, 1.05, -0.9], fov: 42 },
		{ u: 2.2, pos: [3.5, 2.0, 2.9], look: [-1.1, 1.05, -0.9], fov: 42 },
		{ u: 2.8, pos: [0.5, 5.2, 9.5], look: [15, 2.2, -5], fov: 48 },
		{ u: 3.8, pos: [1.2, 5.0, 8.8], look: [15.5, 2.2, -5.5], fov: 48 },
		{ u: 4.3, pos: [-2.5, 3.0, 2.5], look: [-14, 4, -16], fov: 50 },
		{ u: 4.8, pos: [-14, 7, -20], look: [-30, 6, -44], fov: 52 }
	],
	flashes: [{ u: 4.8, w: 0.42, color: '#fff1d6' }],
	atmosphere: [
		{ u: 0, ...VIOLET, skyHorizon: '#3d1d6e', fog: '#22124a' },
		{ u: 1.0, ...VIOLET },
		{ u: 3.9, ...VIOLET },
		{ u: 4.8, ...PREDAWN }
	],

	/** @param {any} ctx */
	build(ctx) {
		const { mats } = ctx;
		const group = new THREE.Group();
		const b = new Builder();
		const s = new Builder();
		const gb = new Builder();

		// roof deck & parapet
		for (const [x, z, w, d] of [[0, 8.3, 17, 0.4], [0, -8.3, 17, 0.4], [8.3, 0, 0.4, 17], [-8.3, 0, 0.4, 17]]) b.box(w, 0.85, d, '#2a2142', { x, y: 0.42, z });
		gb.box(17, 0.05, 0.08, '#b98cff', { y: 0.88, z: 8.5 }, 2.2);
		gb.box(0.08, 0.05, 17, '#b98cff', { x: 8.5, y: 0.88 }, 2.2);
		b.box(9.4, 0.08, 9.4, '#6b4a3a', { x: -1.6, y: 0.04, z: -1.4 });
		for (let i = 0; i < 10; i++) b.box(9.4, 0.085, 0.04, '#523628', { x: -1.6, y: 0.045, z: -6 + i * 0.95 });

		// studio cabin
		const cx = -5.5, cz = -5.8;
		b.box(5.2, 0.2, 4.6, '#241b38', { x: cx, y: 3.2, z: cz });
		for (const [x, z] of [[-2.55, -2.25], [2.55, -2.25], [-2.55, 2.25], [2.55, 2.25]]) b.box(0.14, 3.2, 0.14, '#1c1630', { x: cx + x, y: 1.6, z: cz + z });
		b.box(5.2, 3.2, 0.12, '#1c1630', { x: cx, y: 1.6, z: cz - 2.25 });
		const glassBox = new THREE.Mesh(new THREE.BoxGeometry(5.0, 3.0, 4.4), mats.glass);
		glassBox.position.set(cx, 1.6, cz);
		group.add(glassBox);
		b.box(2.2, 0.06, 0.9, '#c9b79c', { x: cx, y: 0.78, z: cz - 1.4 });
		gb.box(1.2, 0.7, 0.04, '#b98cff', { x: cx, y: 1.3, z: cz - 1.75 }, 1.6);
		// neon sign on the cabin roof
		gb.text('FREELANCE', { size: 0.72, depth: 0.1, bevel: 0 }, '#ff62b4', { x: cx + 0.3, y: 3.45, z: cz + 0.6, ry: Math.PI / 4 }, 1.9);
		gb.text('BUILT TO ORDER', { size: 0.26, depth: 0.04, bevel: 0 }, '#c9a6ff', { x: cx + 0.6, y: 4.35, z: cz + 0.9, ry: Math.PI / 4 }, 1.6);
		b.box(4.6, 0.08, 0.08, '#3a2f55', { x: cx + 0.45, y: 3.4, z: cz + 0.75, ry: Math.PI / 4 });

		// lounge: stool, side table, plants, client board
		b.box(0.55, 0.5, 0.55, '#ff62b4', { x: -0.7, y: 0.25, z: -0.5 });
		b.box(0.6, 0.06, 0.6, '#c9b79c', { x: 0.6, y: 0.62, z: -1.3 });
		b.box(0.06, 0.6, 0.06, '#3a2f55', { x: 0.6, y: 0.3, z: -1.3 });
		for (const [x, z] of [[-6.8, 1.8], [2.8, -6.8], [-1.0, -6.9]]) {
			s.cyl(0.32, 0.25, 0.6, 20, '#d9d2c5', { x, y: 0.3, z });
			s.cyl(0.3, 0.3, 0.04, 20, '#3a2a22', { x, y: 0.59, z });
			s.blob(0.5, '#244f2c', '#4fa65a', { x, y: 1.0, z }, { seed: x * 3 + z });
			s.blob(0.36, '#2c5a32', '#62b86a', { x: x + 0.22, y: 1.38, z: z + 0.1 }, { seed: x * 5 - z });
			s.blob(0.3, '#2c5a32', '#5aae62', { x: x - 0.2, y: 1.3, z: z - 0.15 }, { seed: x * 7 + 1 });
		}
		b.box(2.6, 1.6, 0.08, '#f4f1ea', { x: 2.8, y: 1.9, z: -5.4, ry: -0.3 });
		for (const sx of [-1.1, 1.1]) b.box(0.06, 1.2, 0.06, '#3a2f55', { x: 2.8 + sx * Math.cos(0.3), y: 0.6, z: -5.4 + sx * Math.sin(0.3) });
		const notes = ['#ffd23f', '#ff62b4', '#58e6ff', '#b98cff', '#7ee787', '#ffb14e'];
		for (let i = 0; i < 9; i++) {
			const nx = -0.8 + (i % 3) * 0.75, ny = 2.35 - Math.floor(i / 3) * 0.45;
			gb.box(0.4, 0.32, 0.02, notes[i % notes.length], { x: 2.8 + nx * Math.cos(0.3), y: ny, z: -5.35 + nx * Math.sin(0.3) + 0.05, ry: -0.3 }, 1.2);
		}
		// fairy lights over the deck
		const poles = [[-6.2, 3.2], [3.0, 3.6], [3.2, -3.6], [-6.2, -3.6]];
		for (const [x, z] of poles) b.box(0.08, 3.2, 0.08, '#2a2142', { x, y: 1.6, z });
		for (let i = 0; i < 4; i++) {
			const [ax, az] = poles[i], [bx, bz] = poles[(i + 1) % 4];
			stringLights(b, gb, ax, 3.15, az, bx, 3.15, bz, { n: 12, sag: 0.5, colors: ['#ff62b4', '#c9a6ff', '#ffd27a'] });
		}
		// launch pad
		gb.add(new THREE.TorusGeometry(1.0, 0.05, 4, 32), '#58e6ff', { x: 5.6, y: 0.1, z: -2.0, rx: Math.PI / 2 }, 1.8);
		gb.add(new THREE.TorusGeometry(0.6, 0.04, 4, 32), '#ff62b4', { x: 5.6, y: 0.1, z: -2.0, rx: Math.PI / 2 }, 1.8);

		// process platforms floating off the east edge
		const camAt = new THREE.Vector3(0.8, 5.1, 9.2);
		const P = [[12, 1.6, 4.5], [15.2, 2.5, 0.2], [17.6, 3.4, -4.6], [19.1, 4.3, -9.8], [19.6, 5.2, -15.2]];
		const steps = P.map(([x, y, z], i) => {
			b.cyl(1.55, 1.2, 0.4, 6, '#2a2142', { x, y, z });
			b.cone(1.1, 1.6, 6, '#1f1833', { x, y: y - 1.0, z, rx: Math.PI });
			const rimMat = new THREE.MeshBasicMaterial({ color: '#b98cff' });
			const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.06, 6, 1, true), rimMat);
			rim.position.set(x, y + 0.2, z);
			group.add(rim);
			const tb = new Builder();
			tb.text(String(i + 1).padStart(2, '0'), { size: 0.55, depth: 0.08, bevel: 0 }, '#ffffff', { y: 0.55 }, 1);
			tb.text(STEPS[i], { size: 0.28, depth: 0.05, bevel: 0 }, '#ffffff', { y: 0.12 }, 1);
			const tMat = new THREE.MeshBasicMaterial({ vertexColors: true });
			const tm = tb.build(tMat);
			tm.position.set(x, y + 0.25, z);
			tm.rotation.y = Math.atan2(camAt.x - x, camAt.z - z);
			group.add(tm);
			if (i < P.length - 1) {
				const [nx, ny, nz] = P[i + 1];
				const a = new THREE.Vector3(x, y + 0.1, z), c = new THREE.Vector3(nx, ny + 0.1, nz);
				const len = a.distanceTo(c) - 3.1;
				const mid = a.clone().lerp(c, 0.5);
				const dash = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, len), new THREE.MeshBasicMaterial({ color: new THREE.Color('#c9a6ff').multiplyScalar(1.21) }));
				dash.position.copy(mid);
				dash.lookAt(c);
				group.add(dash);
			}
			return { rimMat, tMat };
		});

		group.add(b.build(mats.solid), s.build(mats.smooth), gb.build(mats.glow));

		// parcels: client builds flying out to the city
		const targets = [new THREE.Vector3(48, -30, 26), new THREE.Vector3(66, -40, -34), new THREE.Vector3(-42, -34, 40), new THREE.Vector3(30, -48, -70)];
		const pad = new THREE.Vector3(5.6, 0.6, -2.0);
		const parcelCols = ['#ff62b4', '#58e6ff', '#b98cff', '#ffd23f'];
		const parcels = targets.map((T, i) => {
			const m = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), new THREE.MeshBasicMaterial({ color: new THREE.Color(parcelCols[i]).multiplyScalar(1.18) }));
			group.add(m);
			return { m, T };
		});

		// paper plane
		const pg = new THREE.BufferGeometry();
		pg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.5, -0.32, 0.02, 0.3, 0, -0.06, 0.25, 0, 0, -0.5, 0, -0.06, 0.25, 0.32, 0.02, 0.3], 3));
		pg.computeVertexNormals();
		const plane = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff6ea').multiplyScalar(1.21), side: THREE.DoubleSide }));
		plane.scale.setScalar(0.9);
		group.add(plane);
		const flight = new THREE.CatmullRomCurve3([
			new THREE.Vector3(-0.4, 1.2, 0.2),
			new THREE.Vector3(-3, 2.6, -3),
			new THREE.Vector3(-9, 3.6, -10),
			new THREE.Vector3(-18, 6.5, -26),
			new THREE.Vector3(-30, 6.2, -44),
			new THREE.Vector3(-46, 8, -70)
		]);

		// me, laptop on lap
		const me = ctx.makeAvatar();
		me.root.position.set(-0.7, 0.03, -0.5);
		me.root.rotation.y = Math.PI / 4;
		me.setPose('laptop');
		const lap = new THREE.Group();
		const lb = new Builder();
		lb.box(0.36, 0.02, 0.26, '#c9ccd3', {});
		lb.box(0.36, 0.24, 0.015, '#c9ccd3', { y: 0.12, z: -0.13, rx: -0.25 });
		lap.add(lb.build(mats.solid));
		const lscreen = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#c9a6ff').multiplyScalar(1.14) }));
		lscreen.position.set(0, 0.12, -0.12);
		lscreen.rotation.x = -0.25;
		lap.add(lscreen);
		lap.position.set(0, 0.7, 0.42);
		me.root.add(lap);
		group.add(me.root);

		const v = new THREE.Vector3();
		return {
			group,
			/** @param {any} f */
			update(f) {
				const u = f.uL, t = f.time;
				me.lookAt(f.camera.position);
				me.update(f.dt);
				// steps light up one by one during the process station
				steps.forEach((st, i) => {
					const k = ease(u, 2.75 + i * 0.16, 2.95 + i * 0.16);
					st.rimMat.color.setRGB(lerp(0.4, 1.22, k), lerp(0.28, 0.72, k), lerp(0.6, 1.3, k));
					st.tMat.color.setScalar(lerp(0.35, 1.05, k));
				});
				parcels.forEach(({ m, T }, i) => {
					const k = (t * 0.16 + i / parcels.length) % 1;
					v.lerpVectors(pad, T, k);
					v.y += Math.sin(k * Math.PI) * 16;
					m.position.copy(v);
					m.rotation.set(t * 1.3 + i, t * 0.9, 0);
					m.scale.setScalar(Math.min(1, k * 6) * (1 - k * 0.7));
				});
				// the paper plane takes off at the end of the chapter
				const fk = ease(u, 3.95, 4.85);
				plane.visible = u > 3.9;
				flight.getPointAt(fk, v);
				plane.position.copy(v);
				flight.getPointAt(Math.min(1, fk + 0.01), v);
				plane.lookAt(v);
				plane.rotateY(Math.PI);
				plane.rotateZ(Math.sin(t * 3) * 0.25);
			}
		};
	}
};
