// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// 04 · Passing the Flame — mentoring juniors. A class on a sunny campus lawn, a chalkboard that
// draws a final-year-project roadmap as you scroll, petals drifting over the lawn.

import * as THREE from 'three';
import { liveCanvas, card, FONTS, rng, ease, TAU } from '../kit.js';
import { dust } from '../flame.js';

const DAY = {
	skyTop: '#3f8fe0', skyHorizon: '#dfeaf2', skyBottom: '#d8c3a0',
	sky: 'day', skyGain: 1.25, fog: '#cfdfe8', fogNear: 60, fogFar: 420, fogSun: 0.2,
	hemi: 0, sun: '#fff0d2', sunI: 4.2, sunDir: [-0.55, 0.6, 0.5], sunGlow: 0.2,
	stars: 0, bloom: 0.18, exposure: 1.42, contrast: 1.06, rim: 0.2, env: 1, dof: 0.12, vignette: 0.16, sat: 1.1, shadowFar: 46
};

export default {
	id: 'mentor',
	origin: [300, 0, -300],
	span: 4.25,
	card: [0, 0.7],
	probes: [{ u: 0, at: [2, 2.4, 1] }],
	stations: {
		'mentor-intro': [0.7, 1.7],
		'mentor-projects': [2.3, 3.3]
	},
	shots: [
		{ u: 0, pos: [0.5, 7.5, 23], look: [-0.5, 3.6, -8], fov: 46, cut: true },
		{ u: 0.7, pos: [4.6, 2.2, 3.6], look: [-0.8, 1.5, -5.4], fov: 38, focus: 9.6 },
		{ u: 1.7, pos: [4.0, 2.05, 2.8], look: [-0.8, 1.5, -5.4], fov: 38, focus: 8.8 },
		{ u: 2.3, pos: [-6.4, 2.3, 3.6], look: [-1.0, 1.75, -5.5], fov: 43, focus: 10 },
		{ u: 3.3, pos: [-5.8, 2.2, 2.7], look: [-1.1, 1.75, -5.6], fov: 43, focus: 9 },
		{ u: 3.9, pos: [-2.6, 1.95, -1.9], look: [-2.75, 1.85, -7], fov: 46 },
		{ u: 4.25, pos: [-2.72, 1.9, -5.5], look: [-2.75, 1.9, -7.5], fov: 46 }
	],
	flashes: [{ u: 4.25, w: 0.36, color: '#10241b' }],
	atmosphere: [{ u: 0, ...DAY, dof: 0 }, { u: 0.7, ...DAY }, { u: 4.25, ...DAY }],

	/** @param {any} ctx */
	async build(ctx) {
		const { uTime } = ctx;
		const CLASS = ['stu-b', 'dev-b', 'crew-c', 'stu-a', 'dev-a', 'stu-b'];
		const [campus] = await Promise.all([ctx.loadSet('campus', { props: true }), ctx.people('me', ...new Set(CLASS))]);
		const group = new THREE.Group(), X = campus.extras, R = rng(41);
		group.add(campus.group);

		// the chalkboard
		const chalk = liveCanvas(1280, 750);
		chalk.g.scale(1.25, 1.25);
		const face = card(chalk.tex, X.board.w, X.board.h, { transparent: false, glow: 1.0 });
		face.position.set(X.board.at[0] + Math.sin(X.board.ry) * X.board.off, X.board.at[1], X.board.at[2] + Math.cos(X.board.ry) * X.board.off);
		face.rotation.y = X.board.ry;
		group.add(face);

		// the class
		const students = X.seats.map(([x, z], i) => {
			const p = ctx.person(CLASS[i], { pose: i % 3 === 1 ? 'write' : 'listen' });
			p.root.position.set(x, 0, z);
			p.root.rotation.y = Math.PI - 0.15 - x * 0.05;
			group.add(p.root);
			return p;
		});

		// me, teaching with a piece of chalk
		const me = ctx.person('me', { pose: 'teach' });
		me.root.position.set(0.1, 0, -5.4);
		me.root.rotation.y = 0.2;
		group.add(me.root);
		const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.07, 8), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 }));
		stick.position.set(0, -0.05, 0.03);
		stick.rotation.x = 0.9;
		me.handR.add(stick);

		// petals of the flame trees drift across the lawn
		const PN = ctx.mobile ? 26 : 60, petals = new THREE.InstancedMesh(new THREE.CircleGeometry(0.034, 6).scale(1, 0.62, 1), new THREE.MeshStandardMaterial({ color: '#ff5a34', roughness: 0.8, side: THREE.DoubleSide }), PN);
		petals.frustumCulled = false;
		const drift = Array.from({ length: PN }, (_, i) => {
			petals.setColorAt(i, new THREE.Color(['#ff5a34', '#ff7a3c', '#f2402c'][i % 3]));
			return { x: -8 + R() * 14, z: -9 + R() * 11, ph: R(), sp: 0.7 + R() * 0.6, a: R() * TAU };
		});
		group.add(petals);

		// a graduation cap waits on the books, on the project table
		const cap = campus.objects.cap;
		cap.position.set(2.08, 1.0, -6.3);
		cap.rotation.set(0.05, 0.5, -0.06);

		// birds
		const birdGeo = new THREE.BufferGeometry();
		birdGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.6, 0.12, 0.08, 0, 0, 0.12, 0, 0, -0.1, 0.6, 0.12, 0.08, 0, 0, -0.1, 0, 0, 0.12], 3));
		const birdMat = new THREE.MeshBasicMaterial({ color: '#2c2c36', side: THREE.DoubleSide });
		const birds = Array.from({ length: 9 }, (_, i) => {
			const m = new THREE.Mesh(birdGeo, birdMat);
			group.add(m);
			return { m, ph: i * 0.23 + (i % 3) * 0.05, r: 36 + (i % 3) * 3, y: 22 + (i % 4) * 1.4 };
		});
		// pollen in the sunlight
		const motes = dust(ctx.mobile ? 60 : 150, [-7, 0.3, -9, 6, 4.5, 3], { color: '#fff0c0', size: 0.012, uTime });
		group.add(motes);

		let drawn = -1;
		const teacherAt = new THREE.Vector3(), m4 = new THREE.Matrix4(), pv = new THREE.Vector3(), q4 = new THREE.Quaternion(), eu = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
		return {
			group,
			/** @param {any} f */
			update(f) {
				const u = f.uL, t = f.time;
				me.lookAt(f.camera.position);
				me.update(f.dt);
				teacherAt.copy(me.root.position).add(group.position);
				teacherAt.y = 1.6;
				for (const p of students) {
					p.lookAt(teacherAt);
					p.update(f.dt);
				}
				const prog = Math.round(ease(u, 0.3, 3.0) * 60) / 60;
				if (prog !== drawn) {
					drawn = prog;
					drawChalk(chalk.g, 1024, 600, prog);
					chalk.tex.needsUpdate = true;
				}
				drift.forEach((d, i) => {
					const k = (t * 0.045 * d.sp + d.ph) % 1;
					pv.set(d.x + k * 3.2 + Math.sin(t * 0.9 + d.a) * 0.35, 5.6 * (1 - k) + 0.02, d.z + Math.cos(t * 0.7 + d.a) * 0.3);
					petals.setMatrixAt(i, m4.compose(pv, q4.setFromEuler(eu.set(t * 1.7 * d.sp + d.a, d.a, t * 1.1 + d.a)), one));
				});
				petals.instanceMatrix.needsUpdate = true;
				for (const b of birds) {
					const a = t * 0.07 + b.ph;
					b.m.position.set(Math.cos(a) * b.r, b.y + Math.sin(t * 0.7 + b.ph) * 1.2, -24 + Math.sin(a) * b.r * 0.6);
					b.m.rotation.y = -a;
					b.m.scale.set(1, 1 + Math.sin(t * 8 + b.ph * 9) * 3, 1);
				}
			}
		};
	}
};

/** the roadmap, drawn in chalk as the story scrolls */
function drawChalk(g, w, h, p) {
	g.fillStyle = '#1f4a38';
	g.fillRect(0, 0, w, h);
	// smudges
	g.fillStyle = 'rgba(255,255,255,0.035)';
	for (let i = 0; i < 26; i++) {
		g.beginPath();
		g.ellipse((i * 137) % w, (i * 89) % h, 90, 30, i, 0, Math.PI * 2);
		g.fill();
	}
	const chalk = (alpha) => `rgba(245,245,235,${alpha})`;
	g.lineCap = 'round';
	g.lineJoin = 'round';
	const a = (from, to) => Math.max(0, Math.min(1, (p - from) / (to - from)));

	g.fillStyle = chalk(a(0, 0.12));
	g.font = `italic 400 66px ${FONTS.display}`;
	g.fillText('Final Year Project', 48, 92);
	g.strokeStyle = chalk(a(0.05, 0.15));
	g.lineWidth = 4;
	g.beginPath();
	g.moveTo(48, 112);
	g.lineTo(48 + 520 * a(0.05, 0.18), 116);
	g.stroke();

	const boxes = ['Idea', 'Design', 'Build', 'Viva'];
	const bw = 190, bh = 92, y0 = 200;
	boxes.forEach((t, i) => {
		const x = 48 + i * 245;
		const k = a(0.15 + i * 0.14, 0.27 + i * 0.14);
		if (k <= 0) return;
		g.strokeStyle = chalk(0.92);
		g.lineWidth = 5;
		g.beginPath();
		const per = 2 * (bw + bh);
		let len = per * k;
		const pts = [[x, y0], [x + bw, y0], [x + bw, y0 + bh], [x, y0 + bh], [x, y0]];
		g.moveTo(x, y0);
		for (let j = 1; j < pts.length && len > 0; j++) {
			const [px, py] = pts[j - 1], [qx, qy] = pts[j];
			const seg = Math.hypot(qx - px, qy - py);
			const f = Math.min(1, len / seg);
			g.lineTo(px + (qx - px) * f, py + (qy - py) * f);
			len -= seg;
		}
		g.stroke();
		g.fillStyle = chalk(k);
		g.font = `600 44px ${FONTS.body}`;
		g.textAlign = 'center';
		g.fillText(t, x + bw / 2, y0 + 60);
		g.textAlign = 'left';
		if (i < boxes.length - 1 && k > 0.9) {
			const ax = x + bw + 10;
			g.beginPath();
			g.moveTo(ax, y0 + bh / 2);
			g.lineTo(ax + 36, y0 + bh / 2);
			g.lineTo(ax + 26, y0 + bh / 2 - 10);
			g.moveTo(ax + 36, y0 + bh / 2);
			g.lineTo(ax + 26, y0 + bh / 2 + 10);
			g.stroke();
		}
	});
	const notes = [
		['pick a real problem', 48, 360],
		['architecture + stack', 293, 360],
		['code reviews', 538, 360],
		['report · demo · viva', 783, 360]
	];
	g.font = `600 19px ${FONTS.body}`;
	notes.forEach(([t, x, y], i) => {
		g.fillStyle = chalk(a(0.3 + i * 0.12, 0.42 + i * 0.12) * 0.85);
		g.fillText(String(t), Number(x), Number(y));
	});
	g.fillStyle = chalk(a(0.75, 0.9));
	g.font = `italic 400 44px ${FONTS.display}`;
	g.fillText('+ career: roadmap · résumé · mock interviews', 48, 470);
	// signed off with a small code mark
	const fk = a(0.88, 1);
	g.fillStyle = `rgba(150, 240, 210, ${fk})`;
	g.font = `600 46px ${FONTS.mono}`;
	g.fillText('</>', 880, 545);
}
