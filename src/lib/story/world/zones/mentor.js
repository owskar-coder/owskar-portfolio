// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// 04 · Passing the Flame — mentoring juniors. A sunny campus lawn, a chalkboard that
// draws a final-year-project roadmap as you scroll, students, caps in the air.

import * as THREE from 'three';
import { Builder, tree, liveCanvas, canvasTexture, card, rr, FONTS, rng, ease, TAU } from '../kit.js';
import { npc } from '../character.js';

const DAY = {
	skyTop: '#3f8fe0', skyHorizon: '#ffe8c2', skyBottom: '#d8c3a0',
	fog: '#d6e7f2', fogNear: 50, fogFar: 240,
	hemiSky: '#d8ecff', hemiGround: '#6b8a4a', hemi: 1.15,
	sun: '#fff1d6', sunI: 2.4, sunDir: [0.5, 0.75, 0.45], sunGlow: 0.6,
	stars: 0, bloom: 0.18, exposure: 0.95, rim: 0.18
};

export default {
	id: 'mentor',
	origin: [300, 0, -300],
	span: 4.25,
	card: [0, 0.7],
	stations: {
		'mentor-intro': [0.7, 1.7],
		'mentor-projects': [2.3, 3.3]
	},
	shots: [
		{ u: 0, pos: [16, 9, 26], look: [0, 2.5, -6], fov: 44, cut: true },
		{ u: 0.7, pos: [8.4, 3.4, 9.4], look: [-1, 1.7, -4.6], fov: 42 },
		{ u: 1.7, pos: [7.6, 3.2, 8.4], look: [-1, 1.7, -4.6], fov: 42 },
		{ u: 2.3, pos: [-7.5, 3.0, 5.5], look: [-1.2, 1.9, -5.5], fov: 44 },
		{ u: 3.3, pos: [-7.0, 2.8, 4.6], look: [-1.4, 1.9, -5.6], fov: 44 },
		{ u: 3.9, pos: [-2.7, 1.9, -1.6], look: [-2.75, 1.75, -7], fov: 46 },
		{ u: 4.25, pos: [-2.7, 1.8, -5.3], look: [-2.75, 1.75, -7.5], fov: 46 }
	],
	flashes: [{ u: 4.25, w: 0.36, color: '#10241b' }],
	atmosphere: [{ u: 0, ...DAY }, { u: 4.25, ...DAY }],

	/** @param {any} ctx */
	build(ctx) {
		const { mats } = ctx;
		const group = new THREE.Group();
		const b = new Builder();
		const s = new Builder();
		const gb = new Builder();
		const R = rng(41);

		// lawn + paths
		b.box(400, 0.1, 400, '#79b956', { y: -0.06, z: -40 });
		b.box(4, 0.06, 60, '#e7d8b8', { x: 9, y: 0.0, z: -10 });
		b.box(60, 0.06, 3.4, '#e7d8b8', { x: 0, y: 0.0, z: -14 });
		b.box(18, 0.06, 18, '#e7d8b8', { x: 0, y: 0.0, z: -32 });

		// the college: brick block, white columns, pediment, name band
		const bz = -27;
		b.box(40, 12, 9, '#b5553a', { y: 6, z: bz });
		b.box(40.6, 0.5, 9.6, '#f2ece1', { y: 12.2, z: bz });
		b.box(40.6, 0.4, 9.6, '#f2ece1', { y: 4.1, z: bz });
		for (let fl = 0; fl < 3; fl++) {
			for (let i = 0; i < 12; i++) {
				const x = -17 + i * 3.1;
				if (Math.abs(x) < 4) continue;
				b.box(1.5, 1.9, 0.1, '#f2ece1', { x, y: 2.0 + fl * 3.6, z: bz + 4.52 });
				b.box(1.2, 1.6, 0.06, '#36506e', { x, y: 2.0 + fl * 3.6, z: bz + 4.58 });
			}
		}
		for (let i = 0; i < 4; i++) s.cyl(0.42, 0.48, 9, 14, '#f4efe6', { x: -3 + i * 2, y: 4.8, z: bz + 6.2 });
		b.box(9.4, 0.5, 3, '#f2ece1', { y: 9.5, z: bz + 6 });
		const ped = new THREE.Shape();
		ped.moveTo(-4.9, 0);
		ped.lineTo(4.9, 0);
		ped.lineTo(0, 2.3);
		ped.lineTo(-4.9, 0);
		b.add(new THREE.ExtrudeGeometry(ped, { depth: 2.8, bevelEnabled: false }), '#f4efe6', { y: 9.75, z: bz + 4.6 });
		for (let i = 0; i < 4; i++) b.box(10 - i * 0.6, 0.3, 1.2, '#e2d8c6', { y: 0.15 + i * 0.3, z: bz + 8.6 - i * 0.55 });
		b.text('ENGINEERING COLLEGE', { size: 0.62, depth: 0.08, bevel: 0 }, '#1f3b5c', { y: 9.25, z: bz + 7.55 });
		s.cyl(0.6, 0.6, 0.08, 24, '#ffffff', { y: 10.75, z: bz + 7.45, rx: Math.PI / 2 });
		b.box(0.05, 0.45, 0.04, '#222', { y: 10.9, z: bz + 7.5 });
		b.box(0.32, 0.05, 0.04, '#222', { x: 0.12, y: 10.75, z: bz + 7.5 });

		// trees: neem-green and flame-orange gulmohar
		for (const [x, z, kind] of [[-14, -4, 'g'], [13, -6, 'g'], [-18, 8, 'n'], [18, 6, 'n'], [-8, 14, 'g'], [24, -14, 'n'], [-26, -12, 'n'], [8, 18, 'g'], [-24, 20, 'n'], [30, 16, 'g']]) {
			// gulmohar: green leaves underneath, flame-orange blossom on top
			tree(b, Number(x), Number(z), { s: 1.6, kind: 'round', leaf: kind === 'g' ? '#4f8a38' : '#4f9a3c', leaf2: kind === 'g' ? '#ff6a2c' : '#74bd55', trunk: '#6a4a32', soft: s });
		}
		// a big shade tree over the class
		tree(b, 3.5, -8.5, { s: 2.4, kind: 'round', leaf: '#4f9a3c', leaf2: '#74bd55', soft: s, seed: 5 });

		// the chalkboard on an easel
		const board = { x: -2.75, z: -6.4, ry: -0.3 };
		b.push({ x: board.x, z: board.z, ry: board.ry });
		b.box(3.5, 2.15, 0.12, '#8a5a36', { y: 1.95 });
		b.box(0.1, 2.9, 0.1, '#6b4529', { x: -1.6, y: 1.45, z: -0.25, rx: -0.12 });
		b.box(0.1, 2.9, 0.1, '#6b4529', { x: 1.6, y: 1.45, z: -0.25, rx: -0.12 });
		b.box(3.3, 0.08, 0.18, '#6b4529', { y: 0.86, z: 0.08 });
		b.pop();
		const chalk = liveCanvas(1024, 600);
		const boardFace = card(chalk.tex, 3.24, 1.9, { transparent: false });
		boardFace.position.set(board.x + Math.sin(board.ry) * 0.07, 1.95, board.z + Math.cos(board.ry) * 0.07);
		boardFace.rotation.y = board.ry;
		group.add(boardFace);

		// benches + students facing the board
		const shirts = ['#3a86ff', '#ff006e', '#ffbe0b', '#8338ec', '#06d6a0', '#fb5607', '#e5e5e5'];
		const students = [];
		let k = 0;
		for (const [bx, bz2] of [[-2.4, -1.4], [1.2, -1.4], [-0.6, 0.9]]) {
			// a slatted wooden bench on iron legs
			for (let sl = 0; sl < 3; sl++) s.add(new THREE.BoxGeometry(2.6, 0.035, 0.17), '#a5744b', { x: bx, y: 0.48, z: bz2 - 0.2 + sl * 0.2 });
			for (const sx of [-1.1, 1.1]) {
				b.box(0.05, 0.46, 0.05, '#2d2a28', { x: bx + sx, y: 0.23, z: bz2 - 0.22 });
				b.box(0.05, 0.46, 0.05, '#2d2a28', { x: bx + sx, y: 0.23, z: bz2 + 0.22 });
				b.box(0.05, 0.05, 0.5, '#2d2a28', { x: bx + sx, y: 0.44, z: bz2 });
			}
			for (const off of [-0.6, 0.6]) {
				const look = npc(80 + k, { top: { color: shirts[k % shirts.length] } });
				const p = ctx.makePerson(look);
				p.root.position.set(bx + off, 0.03, bz2 + 0.05);
				p.root.rotation.y = Math.PI - 0.15;
				p.setPose(k % 2 === 0 ? 'laptop' : k % 3 ? 'listen' : 'write');
				if (k % 2 === 0) {
					// a laptop open on the lap
					const lap = new THREE.Group();
					const lb = new Builder();
					lb.box(0.3, 0.016, 0.21, '#c4c9d1', {});
					lb.box(0.3, 0.2, 0.012, '#c4c9d1', { y: 0.1, z: -0.1, rx: -0.3 });
					lap.add(lb.build(mats.smooth));
					const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.17), new THREE.MeshBasicMaterial({ color: new THREE.Color('#cfe4ff') }));
					scr.position.set(0, 0.1, -0.093);
					scr.rotation.x = -0.3;
					scr.rotation.y = Math.PI;
					lap.add(scr);
					lap.position.set(0, 0.69, 0.42);
					lap.rotation.y = Math.PI;
					p.root.add(lap);
				}
				group.add(p.root);
				students.push(p);
				k++;
			}
		}

		// career signpost
		b.cyl(0.08, 0.1, 3.8, 8, '#6b4529', { x: 7, y: 1.9, z: -3 });
		const signs = [
			['Résumé →', '#ffbe0b', 0.4],
			['Mock interviews →', '#3a86ff', -0.5],
			['Learning roadmap →', '#06d6a0', 0.9],
			['Internships →', '#ff006e', -1.1]
		];
		signs.forEach(([t, c, ang], i) => {
			const tex = canvasTexture(512, 112, (g, w, h) => {
				g.fillStyle = String(c);
				g.beginPath();
				g.moveTo(0, 0);
				g.lineTo(w - 50, 0);
				g.lineTo(w, h / 2);
				g.lineTo(w - 50, h);
				g.lineTo(0, h);
				g.fill();
				g.fillStyle = '#111';
				g.font = `700 46px ${FONTS.body}`;
				g.fillText(String(t), 24, 72);
			});
			const m = card(tex, 1.9, 0.42, { side: THREE.DoubleSide });
			m.position.set(7 + Math.cos(Number(ang)) * 0.95, 3.3 - i * 0.48, -3 - Math.sin(Number(ang)) * 0.95);
			m.rotation.y = Number(ang);
			group.add(m);
		});

		group.add(b.build(mats.solid), s.build(mats.smooth), gb.build(mats.glow));

		// graduation caps
		const capGeo = new Builder();
		capGeo.box(0.46, 0.035, 0.46, '#14161c');
		capGeo.cyl(0.15, 0.17, 0.13, 10, '#14161c', { y: -0.08 });
		capGeo.cyl(0.006, 0.006, 0.22, 3, '#ffbe0b', { x: 0.2, y: -0.1, z: 0.2 });
		capGeo.ball(0.025, 0, '#ffbe0b', { x: 0.2, y: -0.22, z: 0.2 });
		const capMesh = capGeo.build(mats.solid);
		const caps = Array.from({ length: 7 }, (_, i) => {
			const m = capMesh.clone();
			group.add(m);
			return { m, x: -2.4 + (i % 4) * 1.3 + R() * 0.4, z: -1.2 + Math.floor(i / 4) * 2.2, ph: R(), sp: 0.8 + R() * 0.4 };
		});

		// birds
		const birdGeo = new THREE.BufferGeometry();
		birdGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0.15, 0, 0, 0, 0.1, 0, 0, -0.1, 0.5, 0.15, 0, 0, 0, 0.1, 0, 0, -0.1], 3));
		const birdMat = new THREE.MeshBasicMaterial({ color: '#2a2a33', side: THREE.DoubleSide });
		const birds = Array.from({ length: 6 }, (_, i) => {
			const m = new THREE.Mesh(birdGeo, birdMat);
			group.add(m);
			return { m, ph: i * 0.7, r: 30 + i * 4, y: 16 + (i % 3) * 3 };
		});

		// me, teaching
		const me = ctx.makeAvatar();
		me.root.position.set(0.3, 0.05, -5.4);
		me.root.rotation.y = 0.15;
		me.setPose('teach');
		group.add(me.root);
		const chalkPiece = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.1), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
		chalkPiece.position.set(0, -0.05, 0.03);
		me.handR.add(chalkPiece);

		let drawn = -1;
		const teacherAt = new THREE.Vector3();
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
					drawChalk(chalk.g, chalk.w, chalk.h, prog);
					chalk.tex.needsUpdate = true;
				}
				// caps fly during the projects station
				const on = ease(u, 2.2, 2.45) * (1 - ease(u, 3.5, 3.8));
				for (const c of caps) {
					const k = (t * 0.45 * c.sp + c.ph) % 1;
					const y = 1.2 + Math.sin(k * Math.PI) * 5.5 * on;
					c.m.visible = on > 0.02;
					c.m.position.set(c.x + (k - 0.5) * 0.8, y, c.z);
					c.m.rotation.set(k * TAU * 1.5, k * TAU, k * TAU * 0.5);
				}
				for (const bd of birds) {
					const a = t * 0.08 + bd.ph;
					bd.m.position.set(Math.cos(a) * bd.r, bd.y + Math.sin(t * 0.7 + bd.ph) * 1.5, -20 + Math.sin(a) * bd.r * 0.5);
					bd.m.rotation.y = -a;
					bd.m.scale.set(1.4, 1 + Math.sin(t * 9 + bd.ph * 5) * 0.6, 1.4);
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
	g.font = `500 24px ${FONTS.mono}`;
	notes.forEach(([t, x, y], i) => {
		g.fillStyle = chalk(a(0.3 + i * 0.12, 0.42 + i * 0.12) * 0.85);
		g.fillText(String(t), Number(x), Number(y));
	});
	g.fillStyle = chalk(a(0.75, 0.9));
	g.font = `italic 400 44px ${FONTS.display}`;
	g.fillText('+ career: roadmap · résumé · mock interviews', 48, 470);
	// a little flame doodle
	const fk = a(0.88, 1);
	if (fk > 0) {
		g.strokeStyle = `rgba(255,200,120,${fk})`;
		g.lineWidth = 5;
		g.beginPath();
		g.moveTo(930, 560);
		g.bezierCurveTo(880, 520, 905, 470, 930, 440);
		g.bezierCurveTo(955, 470, 980, 520, 930, 560);
		g.stroke();
	}
}
