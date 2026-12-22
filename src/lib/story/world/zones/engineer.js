// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// 02 · The Day Job — Software Engineer, Pune. Out of the tunnel into a cobalt city:
// the CDC pipeline as a glowing sculpture, then the desk on a cut-away office floor.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Builder, liveCanvas, canvasTexture, card, rr, FONTS, rng, ease } from '../kit.js';
import { npc } from '../character.js';

const NIGHT = {
	skyTop: '#020617', skyHorizon: '#0f2b5f', skyBottom: '#03060f',
	fog: '#0b1a3e', fogNear: 30, fogFar: 175,
	hemiSky: '#7d9bff', hemiGround: '#0b1020', hemi: 0.8,
	sun: '#a8c4ff', sunI: 0.95, sunDir: [0.35, 0.6, 0.45], sunGlow: 0.25,
	stars: 0.5, bloom: 0.42, exposure: 1.0, rim: 0.4
};
const TUNNEL = { ...NIGHT, fog: '#0d1226', fogNear: 4, fogFar: 70, hemi: 0.55, sunI: 0.25, bloom: 0.55 };
const RISE = { ...NIGHT, skyTop: '#0a0420', skyHorizon: '#3d1d6e', fog: '#22124a', stars: 0.75, hemiSky: '#b59bff' };

export const OFFICE = { x: -22, z: -85, w: 16, h: 66, floor: 12 };

export default {
	id: 'engineer',
	origin: [0, 0, -300],
	span: 6.6,
	card: [0.5, 1.3],
	stations: {
		'engineer-intro': [1.3, 2.3],
		'engineer-pipeline': [2.9, 3.9],
		'engineer-desk': [4.5, 5.5]
	},
	shots: [
		{ u: 0.4, pos: [0, 2.7, 22], look: [0, 2.8, -4], fov: 54 },
		{ u: 0.9, pos: [0.5, 3.6, -4], look: [-2, 6.5, -40], fov: 50 },
		{ u: 1.3, pos: [4, 6.2, -16], look: [-15, 13, -80], fov: 46 },
		{ u: 2.3, pos: [3.4, 6.4, -19], look: [-15, 13, -82], fov: 46 },
		{ u: 2.9, pos: [0.5, 8.6, -17], look: [24, 3.0, -46], fov: 46 },
		{ u: 3.9, pos: [1.2, 8.2, -19.5], look: [24.5, 3.0, -47], fov: 46 },
		{ u: 4.5, pos: [-12.4, 14.0, -81.4], look: [-17.6, 13.05, -85.9], fov: 42 },
		{ u: 5.5, pos: [-12.9, 13.9, -82.3], look: [-17.6, 13.0, -85.9], fov: 42 },
		{ u: 6.1, pos: [-6, 32, -76], look: [-18, 44, -86], fov: 48 },
		{ u: 6.6, pos: [-9, 58, -77], look: [-20, 66.5, -86], fov: 50 }
	],
	atmosphere: [
		{ u: 0, ...TUNNEL },
		{ u: 0.8, ...NIGHT },
		{ u: 5.6, ...NIGHT },
		{ u: 6.6, ...RISE }
	],

	/** @param {any} ctx */
	build(ctx) {
		const { mats } = ctx;
		const group = new THREE.Group();
		const b = new Builder();
		const s = new Builder();
		const gb = new Builder();
		const R = rng(23);

		// ground, street, sidewalks, lane lights
		b.box(360, 0.1, 340, '#121826', { y: -0.06, z: -90 });
		b.box(12, 0.06, 150, '#0d1119', { y: 0.0, z: -70 });
		b.box(3, 0.16, 150, '#2a3142', { x: 7.5, y: 0.05, z: -70 });
		b.box(3, 0.16, 150, '#2a3142', { x: -7.5, y: 0.05, z: -70 });
		for (let z = -4; z > -142; z -= 5) gb.box(0.14, 0.03, 2.2, '#58e6ff', { y: 0.04, z }, 1.3);
		for (let i = 0; i < 8; i++) b.box(0.6, 0.04, 2.6, '#cfd6e6', { x: -4.2 + i * 1.2, y: 0.03, z: -20 });

		// tunnel exit: arch in a retaining wall, cobalt trim
		const arch = new THREE.Shape();
		const hw = Math.sqrt(5.6 ** 2 - 2.6 ** 2);
		arch.moveTo(-26, 0);
		arch.lineTo(-hw, 0);
		arch.absarc(0, 2.6, 5.6, Math.atan2(-2.6, -hw) + Math.PI * 2, Math.atan2(-2.6, hw), true);
		arch.lineTo(26, 0);
		arch.lineTo(26, 12);
		arch.lineTo(-26, 12);
		arch.lineTo(-26, 0);
		b.add(new THREE.ExtrudeGeometry(arch, { depth: 2.4, bevelEnabled: false, curveSegments: 20 }), '#1b2233', { z: -2.4 });
		gb.add(new THREE.TorusGeometry(5.75, 0.07, 4, 48, Math.PI + 0.97), '#5b9bff', { y: 2.6, z: -2.5, rz: -0.485 }, 1.45);
		gb.box(52, 0.08, 0.1, '#5b9bff', { y: 11.9, z: -2.5 }, 1.3);

		// towers
		// footprints, not centres: a tower must not poke into the plaza or the office block
		const occupied = (x, z, w) =>
			(x + w / 2 > 7 && x - w / 2 < 40 && z - w / 2 < -24 && z + w / 2 > -68) || // pipeline plaza
			(x + w / 2 > -32 && x - w / 2 < -12 && z - w / 2 < -72 && z + w / 2 > -98); // office tower
		const antenna = new Builder();
		for (const side of [-1, 1]) {
			for (let gx = 0; gx < 4; gx++) {
				for (let gz = 0; gz < 10; gz++) {
					const w = 7 + R() * 5;
					const d = 7 + R() * 5;
					const x = side * (16 + gx * 13 + R() * 2);
					const z = -10 - gz * 14 - R() * 3;
					if (occupied(x, z, w + 2)) continue;
					const h = 12 + R() * (gx === 0 ? 34 : 52);
					tower(b, gb, antenna, x, z, w, d, h, side, R);
				}
			}
		}

		// ── the office tower, one floor cut open ─────────────────────
		const O = OFFICE;
		const ox = O.x, oz = O.z, hw2 = O.w / 2, fy = O.floor;
		b.box(O.w, fy, O.w, '#101a2e', { x: ox, y: fy / 2, z: oz });
		b.box(O.w, O.h - fy - 4.4, O.w, '#101a2e', { x: ox, y: fy + 4.4 + (O.h - fy - 4.4) / 2, z: oz });
		b.box(O.w + 0.3, 0.3, O.w + 0.3, '#2b3550', { x: ox, y: fy, z: oz });
		b.box(O.w + 0.3, 0.3, O.w + 0.3, '#2b3550', { x: ox, y: fy + 4.3, z: oz });
		// cut-away floor: back + side walls only
		b.box(0.2, 4.2, O.w, '#1b2740', { x: ox - hw2 + 0.1, y: fy + 2.15, z: oz });
		b.box(O.w, 4.2, 0.2, '#1b2740', { x: ox, y: fy + 2.15, z: oz - hw2 + 0.1 });
		b.box(O.w, 4.2, 0.2, '#1b2740', { x: ox, y: fy + 2.15, z: oz + hw2 - 0.1 });
		b.box(O.w - 0.4, 0.05, O.w - 0.4, '#3a3f4f', { x: ox, y: fy + 0.17, z: oz });
		for (let i = 0; i < 4; i++) {
			b.box(2.7, 0.06, 0.48, '#3a4256', { x: ox + 3 - i * 3.6, y: fy + 4.16, z: oz });
			gb.box(2.55, 0.02, 0.36, '#e9f1ff', { x: ox + 3 - i * 3.6, y: fy + 4.125, z: oz }, 0.92);
		}
		// facade windows on the faces we see (it stands left of the street, so side = -1)
		towerWindows(gb, ox, oz, O.w, O.w, O.h, -1, R, [fy - 0.4, fy + 4.6]);
		b.box(O.w + 1, 1.4, O.w + 1, '#1b2740', { x: ox, y: O.h + 0.7, z: oz });

		// my desk, facing the open side
		const dx = ox + 4.8, dz = oz - 0.2, f0 = fy + 0.2;
		desk(s, b, dx + 0.62, f0, dz, 1.0, 2.2, Math.PI / 2);
		officeChair(s, b, dx - 0.06, f0, dz, Math.PI / 2);
		// laptop (screen faces me)
		b.box(0.3, 0.018, 0.4, '#9aa1ad', { x: dx + 0.43, y: f0 + 0.757, z: dz });
		b.box(0.018, 0.28, 0.4, '#9aa1ad', { x: dx + 0.6, y: f0 + 0.89, z: dz, rz: -0.22 });
		gb.box(0.006, 0.245, 0.36, '#7fb6ff', { x: dx + 0.588, y: f0 + 0.89, z: dz, rz: -0.22 }, 1.05);
		// the mug from the photo
		const mugTex = canvasTexture(256, 160, (g, w, h) => {
			g.fillStyle = '#141414';
			g.fillRect(0, 0, w, h);
			g.font = `500 26px ${FONTS.mono}`;
			g.fillStyle = '#7ee787';
			g.fillText('while(alive){', 18, 56);
			g.fillStyle = '#e6edf3';
			g.fillText('  code();', 18, 94);
			g.fillText('}', 18, 132);
		});
		s.cyl(0.05, 0.05, 0.11, 18, '#141414', { x: dx + 0.5, y: f0 + 0.805, z: dz + 0.55 });
		const mug = card(mugTex, 0.085, 0.055, { transparent: false });
		mug.position.set(dx + 0.449, f0 + 0.805, dz + 0.55);
		mug.rotation.y = -Math.PI / 2;
		group.add(mug);
		// plant
		s.cyl(0.12, 0.1, 0.22, 16, '#d9d2c5', { x: dx + 0.9, y: f0 + 0.86, z: dz - 0.85 });
		for (const [lx, ly, lz, r] of [[0, 1.07, 0, 0.15], [0.07, 1.16, 0.05, 0.11], [-0.06, 1.12, -0.05, 0.1]]) s.ball(r, 2, '#3f8f4a', { x: dx + 0.9 + lx, y: f0 + ly, z: dz - 0.85 + lz });

		// glass partition with two wall screens behind me: code + the live dashboard
		b.box(0.08, 3.4, 6.5, '#28324a', { x: dx - 1.6, y: f0 + 1.7, z: dz });
		const code = canvasTexture(768, 448, drawCode);
		const screenA = card(code, 2.6, 1.52, { transparent: false, glow: 1.08 });
		screenA.position.set(dx - 1.54, f0 + 2.05, dz + 1.55);
		screenA.rotation.y = Math.PI / 2;
		group.add(screenA);
		const dash = liveCanvas(768, 448);
		const screenB = card(dash.tex, 2.6, 1.52, { transparent: false, glow: 1.08 });
		screenB.position.set(dx - 1.54, f0 + 2.05, dz - 1.55);
		screenB.rotation.y = Math.PI / 2;
		group.add(screenB);
		// colleagues
		const shirts = ['#f2c14e', '#6cc4a1', '#e76f51', '#9b8cff', '#f1faee'];
		const colleagues = [[ox - 2, oz + 4.5], [ox - 2, oz - 4.5], [ox - 5.5, oz + 4.5], [ox - 5.5, oz - 4.5]].map(([x, z], i) => {
			const dir = z > oz ? -1 : 1; // facing their desk
			const ry = dir > 0 ? 0 : Math.PI;
			desk(s, b, x, f0, z + dir * 0.72, 1.6, 0.9, ry);
			officeChair(s, b, x, f0, z - dir * 0.04, ry);
			// monitor on a stand
			b.box(0.62, 0.38, 0.03, '#20242c', { x, y: f0 + 1.07, z: z + dir * 1.0 });
			b.box(0.05, 0.28, 0.05, '#20242c', { x, y: f0 + 0.86, z: z + dir * 1.02 });
			gb.box(0.57, 0.33, 0.004, i % 2 ? '#a7c7ff' : '#9fe6ff', { x, y: f0 + 1.07, z: z + dir * 0.983 }, 0.95);
			b.box(0.42, 0.015, 0.14, '#2b2f38', { x, y: f0 + 0.757, z: z + dir * 0.48 }); // keyboard
			const p = ctx.makePerson(npc(60 + i, { top: { kind: i % 2 ? 'shirt' : 'polo', color: shirts[i] } }));
			p.root.position.set(x, f0, z);
			p.root.rotation.y = ry;
			p.setPose('type');
			group.add(p.root);
			return p;
		});

		// ── the pipeline sculpture (on a plaza right of the street) ────
		const px = 6, pz = -46;
		b.box(30, 0.3, 18, '#1a2234', { x: 23, y: 0.15, z: pz });
		gb.box(30.2, 0.05, 0.08, '#58e6ff', { x: 23, y: 0.32, z: pz + 9 }, 1.15);
		const nodes = [];
		const label = (text, sub, x, y, z) => {
			const tex = canvasTexture(512, 160, (g, w, h) => {
				g.fillStyle = 'rgba(6,12,28,0.78)';
				rr(g, 4, 4, w - 8, h - 8, 26);
				g.fill();
				g.strokeStyle = 'rgba(120,200,255,0.65)';
				g.lineWidth = 4;
				rr(g, 4, 4, w - 8, h - 8, 26);
				g.stroke();
				g.fillStyle = '#e8f1ff';
				g.font = `700 60px ${FONTS.body}`;
				g.textAlign = 'center';
				g.fillText(text, w / 2, 82);
				g.fillStyle = '#7fd6ff';
				g.font = `500 28px ${FONTS.mono}`;
				g.fillText(sub, w / 2, 128);
			});
			const m = card(tex, 3.2, 1.0, { glow: 1.08 });
			m.position.set(x, y, z);
			m.rotation.y = -0.35;
			group.add(m);
			return m;
		};
		// 1 PostgreSQL — the database icon
		const pg = { x: px + 5, z: pz };
		s.cyl(1.7, 1.9, 0.6, 24, '#26314a', { x: pg.x, y: 0.6, z: pg.z });
		for (let i = 0; i < 3; i++) {
			s.cyl(1.25, 1.25, 0.72, 28, '#3a6ea8', { x: pg.x, y: 1.4 + i * 0.86, z: pg.z });
			gb.add(new THREE.TorusGeometry(1.26, 0.04, 4, 40), '#7fd6ff', { x: pg.x, y: 1.78 + i * 0.86, z: pg.z, rx: Math.PI / 2 }, 1.4);
		}
		label('PostgreSQL', 'source of truth', pg.x, 5.4, pg.z);
		nodes.push(new THREE.Vector3(pg.x + 1.3, 2.6, pg.z));
		// 2 Debezium — the change-capture eye
		const dbz = { x: px + 11, z: pz };
		s.cyl(0.9, 1.1, 0.6, 18, '#26314a', { x: dbz.x, y: 0.6, z: dbz.z });
		b.box(0.3, 1.6, 0.3, '#33415c', { x: dbz.x, y: 1.6, z: dbz.z });
		gb.add(new THREE.TorusGeometry(1.15, 0.09, 8, 40), '#58e6ff', { x: dbz.x, y: 3.2, z: dbz.z, ry: -0.35 }, 1.45);
		const eye = new THREE.Mesh(new THREE.CircleGeometry(0.75, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color('#9b8cff').multiplyScalar(1.28), side: THREE.DoubleSide }));
		eye.position.set(dbz.x, 3.2, dbz.z);
		eye.rotation.y = -0.35;
		group.add(eye);
		label('Debezium', 'captures every change', dbz.x, 5.4, dbz.z);
		nodes.push(new THREE.Vector3(dbz.x - 1.1, 3.2, dbz.z), new THREE.Vector3(dbz.x + 1.1, 3.2, dbz.z));
		// 3 Kafka — partitions as moving log segments
		const kf = { x: px + 17, z: pz };
		s.cyl(1.4, 1.6, 0.6, 18, '#26314a', { x: kf.x, y: 0.6, z: kf.z });
		for (let p = 0; p < 3; p++) b.box(3.6, 0.08, 0.6, '#33415c', { x: kf.x, y: 1.55 + p * 0.75, z: kf.z });
		const segGeo = new THREE.BoxGeometry(0.42, 0.42, 0.5);
		const segs = new THREE.InstancedMesh(segGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), 3 * 7);
		const segCol = [new THREE.Color('#ff9f43').multiplyScalar(1.21), new THREE.Color('#58e6ff').multiplyScalar(1.21), new THREE.Color('#9b8cff').multiplyScalar(1.21)];
		for (let i = 0; i < 21; i++) segs.setColorAt(i, segCol[Math.floor(i / 7)]);
		group.add(segs);
		label('Kafka', 'ordered event log', kf.x, 5.4, kf.z);
		nodes.push(new THREE.Vector3(kf.x - 1.9, 2.3, kf.z), new THREE.Vector3(kf.x + 1.9, 2.3, kf.z));
		// 4 ClickHouse — columns
		const ch = { x: px + 23, z: pz };
		s.cyl(1.4, 1.6, 0.6, 18, '#26314a', { x: ch.x, y: 0.6, z: ch.z });
		const colMesh = [];
		for (let i = 0; i < 5; i++) {
			const m = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1, 0.34), new THREE.MeshBasicMaterial({ color: new THREE.Color(i % 2 ? '#ffd23f' : '#ffe58a').multiplyScalar(1.18) }));
			m.position.set(ch.x - 0.9 + i * 0.45, 0.9, ch.z);
			group.add(m);
			colMesh.push(m);
		}
		label('ClickHouse', 'columnar analytics', ch.x, 5.4, ch.z);
		nodes.push(new THREE.Vector3(ch.x - 1.3, 2.0, ch.z), new THREE.Vector3(ch.x + 1.3, 2.0, ch.z));
		// 5 the live dashboard
		const db = { x: px + 29.5, z: pz };
		b.box(0.3, 2.4, 0.3, '#33415c', { x: db.x, y: 1.5, z: db.z });
		b.box(5.4, 3.4, 0.2, '#1b2740', { x: db.x, y: 4.2, z: db.z - 0.1, ry: -0.35 });
		const dashBig = card(dash.tex, 5.1, 3.0, { transparent: false, glow: 1.08 });
		dashBig.position.set(db.x + 0.04, 4.2, db.z + 0.02);
		dashBig.rotation.y = -0.35;
		group.add(dashBig);
		nodes.push(new THREE.Vector3(db.x - 2.4, 2.4, db.z));

		// tubes between the stages + data flowing through them
		const pairs = [[0, 1], [2, 3], [4, 5], [6, 7]];
		const curves = pairs.map(([a, c]) => {
			const A = nodes[a], C = nodes[c];
			const M = A.clone().lerp(C, 0.5);
			M.y += 1.4;
			M.z += 0.8;
			return new THREE.QuadraticBezierCurve3(A, M, C);
		});
		const tubeMat = new THREE.MeshStandardMaterial({ color: '#7fd6ff', transparent: true, opacity: 0.22, roughness: 0.1, metalness: 0.3, depthWrite: false });
		for (const c of curves) group.add(new THREE.Mesh(new THREE.TubeGeometry(c, 32, 0.2, 10, false), tubeMat));
		const PER = 9;
		const data = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), new THREE.MeshBasicMaterial({ color: new THREE.Color('#9ff4ff').multiplyScalar(1.56) }), curves.length * PER);
		group.add(data);

		group.add(b.build(mats.solid), s.build(mats.smooth), gb.build(mats.glow));
		const blink = antenna.build(new THREE.MeshBasicMaterial({ vertexColors: true }));
		group.add(blink);

		// me, typing
		const me = ctx.makeAvatar();
		me.root.position.set(dx - 0.05, f0, dz);
		me.root.rotation.y = Math.PI / 2;
		me.setPose('type');
		group.add(me.root);

		const m4 = new THREE.Matrix4();
		const v = new THREE.Vector3();
		let lastDraw = -1;
		return {
			group,
			/** @param {any} f */
			update(f) {
				const t = f.time;
				me.lookAt(f.camera.position);
				me.update(f.dt);
				for (const p of colleagues) p.update(f.dt);
				if (f.lights && f.uL > 3.9) {
					// the office lights actually light the office
					const [a, b2] = f.lights;
					a.color.set('#e8efff');
					a.decay = 2;
					a.distance = 10;
					a.intensity = 7.5;
					a.position.set(dx + 0.4, f0 + 2.9, dz + 0.4).add(group.position);
					b2.color.set('#dfe8ff');
					b2.decay = 2;
					b2.distance = 12;
					b2.intensity = 5;
					b2.position.set(ox - 3.6, f0 + 3.2, oz).add(group.position);
				}
				eye.rotation.z = t * 0.8;
				// data packets along each hop
				let i = 0;
				for (const c of curves) {
					for (let k = 0; k < PER; k++) {
						c.getPoint((t * 0.32 + k / PER) % 1, v);
						m4.makeTranslation(v.x, v.y, v.z);
						data.setMatrixAt(i++, m4);
					}
				}
				data.instanceMatrix.needsUpdate = true;
				// Kafka partitions roll forward
				for (let p = 0; p < 3; p++) {
					for (let k = 0; k < 7; k++) {
						const off = ((t * (0.5 + p * 0.18) + k / 7) % 1) * 3.4 - 1.7;
						m4.makeTranslation(kf.x + off, 1.85 + p * 0.75, kf.z);
						segs.setMatrixAt(p * 7 + k, m4);
					}
				}
				segs.instanceMatrix.needsUpdate = true;
				// columns breathe
				colMesh.forEach((m, j) => {
					const h = 1.2 + 1.6 * (0.5 + 0.5 * Math.sin(t * 1.3 + j * 0.9));
					m.scale.y = h;
					m.position.y = 0.9 + h / 2;
				});
				const bl = 0.5 + 0.5 * Math.sin(t * 3);
				/** @type {THREE.MeshBasicMaterial} */ (blink.material).color.setScalar(0.3 + bl * 1.0);
				// redraw the dashboard ~12×/s
				if (t - lastDraw > 0.08) {
					lastDraw = t;
					drawDash(dash.g, dash.w, dash.h, t);
					dash.tex.needsUpdate = true;
				}
			}
		};
	}
};

/** office desk: a top with softened edges on two panel legs; ry turns it (front = the sitter's side) */
function desk(s, b, x, y, z, w, d, ry = 0) {
	s.push({ x, y, z, ry });
	s.add(rounded(w, 0.04, d, 0.012), '#cdbb9f', { y: 0.72 });
	s.pop();
	b.push({ x, y, z, ry });
	for (const sx of [-1, 1]) b.box(0.05, 0.7, d * 0.86, '#5f6670', { x: sx * (w / 2 - 0.06), y: 0.35 });
	b.box(w - 0.14, 0.24, 0.025, '#5f6670', { y: 0.55, z: -d / 2 + 0.06 });
	b.pop();
}

/** office chair: seat, curved back, gas post, five-star base; the sitter faces +z when ry = 0 */
function officeChair(s, b, x, y, z, ry = 0) {
	s.push({ x, y, z, ry });
	s.add(rounded(0.48, 0.07, 0.46, 0.025), '#2a2f3a', { y: 0.44 });
	s.add(rounded(0.46, 0.5, 0.06, 0.025), '#2a2f3a', { y: 0.8, z: -0.25, rx: -0.12 });
	s.cyl(0.025, 0.025, 0.34, 10, '#8c939e', { y: 0.24 });
	for (let i = 0; i < 5; i++) {
		const a = (i / 5) * Math.PI * 2;
		s.box(0.035, 0.03, 0.3, '#30343c', { x: Math.sin(a) * 0.15, y: 0.06, z: Math.cos(a) * 0.15, ry: a });
		s.sphere(0.03, 8, 6, '#1d2026', { x: Math.sin(a) * 0.29, y: 0.03, z: Math.cos(a) * 0.29 });
	}
	s.pop();
}

/** a box with rounded edges — catches light along every edge like a real object */
function rounded(w, h, d, r) {
	return new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2));
}

/** glass tower with a window grid on the faces that look at the street */
function tower(b, gb, antenna, x, z, w, d, h, side, R) {
	const body = R() < 0.5 ? '#0e1626' : '#131c30';
	b.box(w, h, d, body, { x, y: h / 2, z });
	b.box(w + 0.4, 0.6, d + 0.4, '#1f2a44', { x, y: h + 0.3, z });
	if (R() < 0.55) {
		b.box(w * 0.5, 2.2, d * 0.5, '#18233a', { x, y: h + 1.7, z });
		b.cyl(0.06, 0.06, 4, 4, '#3a4766', { x, y: h + 4.6, z });
		antenna.ball(0.18, 0, '#ff3b4f', { x, y: h + 6.6, z });
	}
	towerWindows(gb, x, z, w, d, h, side, R);
}

function towerWindows(gb, x, z, w, d, h, side, R, skip = null) {
	const cols = ['#cfe4ff', '#9fdcff', '#7fe9ff', '#ffd9a0'];
	const fx = x - side * (w / 2 + 0.02); // face toward the street
	for (let y = 2.4; y < h - 1.5; y += 2.2) {
		if (skip && y > skip[0] && y < skip[1]) continue;
		for (let k = -d / 2 + 1; k < d / 2 - 0.6; k += 1.5) {
			if (R() < 0.3) gb.box(0.04, 1.1, 0.8, cols[(R() * cols.length) | 0], { x: fx, y, z: z + k }, 0.75 + R() * 0.7);
		}
		for (let k = -w / 2 + 1; k < w / 2 - 0.6; k += 1.5) {
			if (R() < 0.24) gb.box(0.8, 1.1, 0.04, cols[(R() * cols.length) | 0], { x: x + k, y, z: z + d / 2 + 0.02 }, 0.7 + R() * 0.65);
		}
	}
}

function drawCode(g, w, h) {
	g.fillStyle = '#0b1020';
	g.fillRect(0, 0, w, h);
	g.fillStyle = '#121a33';
	g.fillRect(0, 0, w, 44);
	for (const [i, c] of ['#ff5f57', '#febc2e', '#28c840'].entries()) {
		g.fillStyle = c;
		g.beginPath();
		g.arc(26 + i * 26, 22, 8, 0, Math.PI * 2);
		g.fill();
	}
	g.fillStyle = '#8aa2d6';
	g.font = `500 20px ${FONTS.mono}`;
	g.fillText('cdc/consumer.js', 120, 29);
	const lines = [
		[['#c792ea', 'import'], ['#e6edf3', ' { Kafka } '], ['#c792ea', 'from'], ['#c3e88d', " 'kafkajs'"]],
		[['#c792ea', 'import'], ['#e6edf3', ' { createClient } '], ['#c792ea', 'from'], ['#c3e88d', " '@clickhouse/client'"]],
		[],
		[['#c792ea', 'const'], ['#82aaff', ' consumer'], ['#e6edf3', ' = kafka.consumer({ groupId: '], ['#c3e88d', "'nipun-live'"], ['#e6edf3', ' })']],
		[['#c792ea', 'await'], ['#e6edf3', ' consumer.subscribe({ topic: '], ['#c3e88d', "'pg.attendance'"], ['#e6edf3', ' })']],
		[],
		[['#c792ea', 'await'], ['#e6edf3', ' consumer.run({']],
		[['#e6edf3', '  eachBatch: '], ['#c792ea', 'async'], ['#e6edf3', ' ({ batch }) => {']],
		[['#e6edf3', '    '], ['#c792ea', 'const'], ['#e6edf3', ' rows = batch.messages.map(toRow)']],
		[['#e6edf3', '    '], ['#c792ea', 'await'], ['#e6edf3', ' clickhouse.insert({ table: '], ['#c3e88d', "'attendance'"], ['#e6edf3', ', values: rows })']],
		[['#e6edf3', '  }']],
		[['#e6edf3', '})']]
	];
	g.font = `500 20px ${FONTS.mono}`;
	lines.forEach((parts, i) => {
		let xx = 56;
		g.fillStyle = '#3d4b70';
		g.fillText(String(i + 1).padStart(2, ' '), 14, 84 + i * 30);
		for (const [c, t] of parts) {
			g.fillStyle = c;
			g.fillText(t, xx, 84 + i * 30);
			xx += g.measureText(t).width;
		}
	});
}

function drawDash(g, w, h, t) {
	g.fillStyle = '#0a1226';
	g.fillRect(0, 0, w, h);
	g.fillStyle = '#e8f1ff';
	g.font = `700 30px ${FONTS.body}`;
	g.fillText('Live attendance', 28, 50);
	g.fillStyle = '#58e6ff';
	g.font = `500 18px ${FONTS.mono}`;
	g.fillText('● streaming', w - 170, 46);
	// tiles
	for (let i = 0; i < 3; i++) {
		const x = 28 + i * 240;
		g.fillStyle = '#121d3a';
		rr(g, x, 74, 220, 86, 14);
		g.fill();
		g.fillStyle = ['#58e6ff', '#9b8cff', '#ffd23f'][i];
		rr(g, x + 14, 92, 10, 50, 5);
		g.fill();
		g.fillStyle = '#c7d3f0';
		g.fillRect(x + 40, 98, 120 + 30 * Math.sin(t * 1.2 + i), 12);
		g.fillStyle = '#5d6c94';
		g.fillRect(x + 40, 124, 90, 10);
	}
	// bars
	const n = 18;
	for (let i = 0; i < n; i++) {
		const v = 0.35 + 0.5 * (0.5 + 0.5 * Math.sin(t * 1.6 + i * 0.7)) * (0.6 + 0.4 * Math.sin(i * 1.7));
		const bh = v * 200;
		g.fillStyle = i % 3 === 0 ? '#9b8cff' : '#58e6ff';
		rr(g, 34 + i * 25, h - 30 - bh, 15, bh, 4);
		g.fill();
	}
	// line
	g.strokeStyle = '#ffd23f';
	g.lineWidth = 3;
	g.beginPath();
	for (let i = 0; i <= 40; i++) {
		const x = 500 + i * 6.4;
		const y = h - 70 - 110 * (0.5 + 0.4 * Math.sin(i * 0.35 + t * 1.5) * Math.cos(i * 0.12));
		i ? g.lineTo(x, y) : g.moveTo(x, y);
	}
	g.stroke();
}
