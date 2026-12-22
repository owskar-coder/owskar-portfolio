// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// 01 · The Family Flame — Owskar Candles, Peth Vadgaon (Kolhapur).
// Workshop floor (melt → mould → cool → count → seal → box), the order desk,
// the loading bay, and the road out to the district — then a tunnel to the city.

import * as THREE from 'three';
import { Builder, tree, lamp, stringLights, canvasTexture, card, rr, FONTS, rng, ease, blobShadow, jitter } from '../kit.js';
import { npc } from '../character.js';
import { FlameField } from '../flame.js';

const DUSK = {
	skyTop: '#25184a', skyHorizon: '#ff8d55', skyBottom: '#3a1c12',
	fog: '#b8674a', fogNear: 46, fogFar: 220,
	hemiSky: '#ffc49a', hemiGround: '#4a2a1c', hemi: 1.0,
	sun: '#ffb070', sunI: 2.0, sunDir: [-0.25, 0.24, -1], sunGlow: 0.55,
	stars: 0.15, bloom: 0.38, exposure: 1.0, rim: 0.3
};
const INSIDE = { ...DUSK, fogNear: 40, fogFar: 200, hemi: 1.05, hemiSky: '#fff0de', hemiGround: '#5a4a3c', sunI: 1.0, bloom: 0.32 };
const ROAD = { ...DUSK, skyTop: '#1c1438', skyHorizon: '#ea6f3c', fog: '#9a4f3a', sunI: 1.7, stars: 0.35 };
const TUNNEL = { ...ROAD, fog: '#0e1128', fogNear: 4, fogFar: 70, hemi: 0.55, hemiSky: '#a98cff', sunI: 0.25, sunGlow: 0, bloom: 0.6 };

const PINK = '#f27aa8';
const BLUE = '#4d8ff2';
const WAX_WHITE = '#f4efe6';

export default {
	id: 'candles',
	origin: [0, 0, -100],
	span: 9.6,
	card: [0, 0.8],
	stations: {
		'candles-intro': [0.8, 1.85],
		'candles-floor': [2.6, 3.65],
		'candles-deals': [4.35, 5.4],
		'candles-road': [6.0, 7.0]
	},
	shots: [
		{ u: 0, pos: [24, 13, 34], look: [-6, 2.5, -10], fov: 40, cut: true },
		{ u: 0.8, pos: [10.5, 4.2, -6], look: [-6, 4.0, -13.5], fov: 42 },
		{ u: 1.85, pos: [9.5, 3.9, -8.5], look: [-6, 3.9, -13.5], fov: 42 },
		{ u: 2.25, pos: [-1.5, 3.1, -11], look: [-13, 1.8, -12], fov: 46 },
		{ u: 2.6, pos: [-6.6, 2.95, -8.6], look: [-15.5, 1.3, -13], fov: 50 },
		{ u: 3.65, pos: [-7.4, 2.75, -9.4], look: [-15.5, 1.25, -14.5], fov: 50 },
		{ u: 3.85, pos: [-4.4, 2.7, -9.6], look: [-6, 1.8, -3], fov: 48 },
		{ u: 4.05, pos: [-1.6, 2.5, -6.5], look: [-6.5, 1.5, -1.5], fov: 46 },
		{ u: 4.35, pos: [0.6, 2.2, -4.6], look: [-6.8, 1.3, -0.3], fov: 44 },
		{ u: 5.4, pos: [0.2, 2.1, -4.0], look: [-6.9, 1.3, -0.3], fov: 44 },
		{ u: 5.75, pos: [3.8, 2.7, -6.5], look: [-1.8, 1.2, -15], fov: 46 },
		{ u: 6.0, pos: [4.4, 2.45, -9.4], look: [-1.6, 1.15, -16.4], fov: 46 },
		{ u: 7.0, pos: [3.9, 2.6, -10.6], look: [-1.4, 1.1, -19], fov: 46 },
		{ u: 7.6, pos: [2.6, 3.3, -27], look: [-1.2, 1.3, -44], fov: 48 },
		{ u: 8.2, pos: [1.6, 3.4, -55], look: [-0.6, 1.4, -74], fov: 50 },
		{ u: 8.75, pos: [0.6, 3.1, -86], look: [2.5, 1.8, -104], fov: 52 },
		{ u: 9.15, pos: [0, 2.7, -112], look: [0, 2.6, -134], fov: 54 },
		{ u: 9.6, pos: [0, 2.6, -150], look: [0, 2.6, -176], fov: 56 }
	],
	atmosphere: [
		{ u: 0, ...DUSK },
		{ u: 2.0, ...DUSK },
		{ u: 2.6, ...INSIDE },
		{ u: 3.7, ...INSIDE },
		{ u: 4.3, ...DUSK },
		{ u: 7.2, ...DUSK },
		{ u: 8.4, ...ROAD },
		{ u: 9.1, ...ROAD },
		{ u: 9.6, ...TUNNEL }
	],

	/** @param {any} ctx */
	build(ctx) {
		const { mats } = ctx;
		const group = new THREE.Group();
		const b = new Builder(); // lit, faceted
		const s = new Builder(); // lit, smooth
		const gb = new Builder(); // glow
		const flames = new FlameField(90, ctx.uTime);
		group.add(flames.mesh);
		const R = rng(11);

		// ── ground, street, sidewalks ───────────────────────────────────
		b.box(320, 0.1, 300, '#6e5036', { y: -0.06, z: -60 });
		b.box(6.4, 0.06, 74, '#3b3433', { y: 0.0, z: 3 }); // village street
		b.box(1.3, 0.16, 74, '#a99b88', { x: 3.85, y: 0.05, z: 3 });
		b.box(1.3, 0.16, 74, '#a99b88', { x: -3.85, y: 0.05, z: 3 });
		b.box(6, 0.06, 92, '#3a3434', { y: 0.0, z: -79 }); // country road
		for (let z = -36; z > -120; z -= 4) b.box(0.16, 0.07, 2, '#e6dfcc', { y: 0.02, z });
		b.box(0.5, 0.07, 92, '#8c7a5c', { x: 3.25, y: 0.0, z: -79 });
		b.box(0.5, 0.07, 92, '#8c7a5c', { x: -3.25, y: 0.0, z: -79 });

		// ── the workshop ───────────────────────────────────────────────
		const H = 6.4;
		const plaster = '#eadfc8';
		const band = '#4f948c';
		b.box(0.35, H, 18.4, plaster, { x: -19.9, y: H / 2, z: -13 });
		b.box(14.6, H, 0.35, plaster, { x: -12.7, y: H / 2, z: -21.9 });
		b.box(14.6, H, 0.35, plaster, { x: -12.7, y: H / 2, z: -4.1 });
		b.box(0.4, H, 3, plaster, { x: -5.6, y: H / 2, z: -20.5 });
		b.box(0.4, H, 3, plaster, { x: -5.6, y: H / 2, z: -5.5 });
		b.box(0.4, H - 4.6, 12, plaster, { x: -5.6, y: 4.6 + (H - 4.6) / 2, z: -13 });
		// teal dado inside, dark plinth outside
		b.box(0.08, 1.2, 17.6, band, { x: -19.68, y: 0.6, z: -13 });
		b.box(14, 1.2, 0.08, band, { x: -12.7, y: 0.6, z: -21.68 });
		b.box(14, 1.2, 0.08, band, { x: -12.7, y: 0.6, z: -4.32 });
		b.box(0.5, 0.45, 3, '#5b3a2a', { x: -5.45, y: 0.22, z: -20.5 });
		b.box(0.5, 0.45, 3, '#5b3a2a', { x: -5.45, y: 0.22, z: -5.5 });
		b.box(14.4, 0.06, 17.6, '#8e8880', { x: -12.7, y: 0.03, z: -13 }); // floor
		// sheet roof with a slight pitch + beams
		b.box(15.6, 0.22, 19, '#8b97a3', { x: -12.6, y: H + 0.32, z: -13, rz: 0.05 });
		for (let z = -20; z <= -6; z += 3.5) b.box(14.2, 0.22, 0.22, '#6c625a', { x: -12.7, y: H - 0.2, z });
		// rolling shutter, rolled up
		s.cyl(0.33, 0.33, 12.1, 14, '#7c858d', { x: -5.35, y: 4.85, z: -13, rx: Math.PI / 2 });
		b.box(0.12, 4.6, 0.18, '#59616a', { x: -5.35, y: 2.3, z: -19 });
		b.box(0.12, 4.6, 0.18, '#59616a', { x: -5.35, y: 2.3, z: -7 });
		// the sign
		b.box(0.28, 1.6, 13.4, '#2a1913', { x: -5.2, y: 5.55, z: -13 });
		b.box(0.3, 0.08, 13.6, '#c9883e', { x: -5.18, y: 6.38, z: -13 });
		b.box(0.3, 0.08, 13.6, '#c9883e', { x: -5.18, y: 4.72, z: -13 });
		// text runs toward -z when turned to face the street (+x), so +z is the reader's left
		gb.text('OWSKAR CANDLES', { size: 0.78, depth: 0.12, bevel: 0.02 }, '#ffcf7a', { x: -5.0, y: 5.42, z: -13.5, ry: Math.PI / 2 }, 1.12);
		gb.text('WHOLESALE CANDLE MANUFACTURER  ·  PETH VADGAON', { size: 0.2, depth: 0.04, bevel: 0 }, '#ffb35c', { x: -5.02, y: 4.98, z: -13, ry: Math.PI / 2 }, 1.0);
		flames.add(-4.95, 5.5, -8.5, 0.62);

		// office annex (orders & deals) on the street side
		b.box(0.3, 3.4, 5.4, plaster, { x: -10.6, y: 1.7, z: -1.3 });
		b.box(5.1, 3.4, 0.3, plaster, { x: -8.05, y: 1.7, z: 1.4 });
		b.box(5.4, 0.2, 5.8, '#8b97a3', { x: -8.0, y: 3.5, z: -1.3 });
		b.box(0.06, 1.1, 5.1, band, { x: -10.42, y: 0.55, z: -1.3 });
		b.box(5.0, 0.06, 5.4, '#8a8278', { x: -8.05, y: 0.03, z: -1.3 });
		b.box(1.6, 0.1, 6.0, '#d4582f', { x: -5.0, y: 3.1, z: -1.3, rz: -0.22 }); // awning
		for (let i = 0; i < 6; i++) b.box(1.62, 0.11, 0.42, '#f1e4cf', { x: -5.0, y: 3.11, z: -3.6 + i * 0.95, rz: -0.22 });
		gb.text('BULK ORDERS', { size: 0.3, depth: 0.05, bevel: 0 }, '#ffc46b', { x: -5.62, y: 3.52, z: -1.3, ry: Math.PI / 2 }, 1.05);
		// desk, ledger, phone, steel cupboard, calendar
		b.box(0.85, 0.06, 1.8, '#7a4b2c', { x: -8.6, y: 0.78, z: -1.3 });
		b.box(0.8, 0.74, 0.06, '#6a3f24', { x: -8.6, y: 0.38, z: -2.15 });
		b.box(0.8, 0.74, 0.06, '#6a3f24', { x: -8.6, y: 0.38, z: -0.45 });
		b.box(0.36, 0.03, 0.5, '#f5f1e6', { x: -8.5, y: 0.83, z: -1.6, ry: 0.1 }); // ledger
		b.box(0.38, 0.035, 0.03, '#b23a2a', { x: -8.5, y: 0.83, z: -1.6, ry: 0.1 });
		b.box(0.14, 0.03, 0.2, '#2b2b2f', { x: -8.45, y: 0.82, z: -0.95 }); // calculator
		b.box(0.08, 0.02, 0.16, '#111', { x: -8.75, y: 0.82, z: -0.7 }); // phone
		b.box(0.6, 1.9, 1.0, '#8d969c', { x: -10.1, y: 0.95, z: 0.6 }); // almirah
		b.box(0.02, 1.7, 0.02, '#5c646a', { x: -9.79, y: 0.95, z: 0.6 });
		b.box(0.04, 0.75, 0.55, '#f2ede2', { x: -10.43, y: 2.05, z: -2.4 }); // calendar
		b.box(0.05, 0.16, 0.55, '#c0392b', { x: -10.42, y: 2.35, z: -2.4 });
		b.box(0.55, 0.9, 0.55, '#4a3428', { x: -9.4, y: 0.45, z: -1.3 }); // chair
		// a small brass diya on the desk
		s.cyl(0.07, 0.05, 0.05, 10, '#c98a2e', { x: -8.75, y: 0.84, z: -2.0 });
		flames.add(-8.75, 0.87, -2.0, 0.1);

		// ── production floor ───────────────────────────────────────────
		// 1 · melt: brick stove + steel vat + molten wax
		b.box(2.7, 0.95, 2.7, '#9b4a33', { x: -16.8, y: 0.475, z: -7.4 });
		gb.box(0.05, 0.42, 0.9, '#ff7a2a', { x: -15.44, y: 0.4, z: -7.4 }, 1.6);
		s.cyl(1.12, 1.0, 1.15, 18, '#a7b0b8', { x: -16.8, y: 1.52, z: -7.4 });
		s.add(new THREE.TorusGeometry(1.12, 0.05, 6, 24), '#c4ccd3', { x: -16.8, y: 2.1, z: -7.4, rx: Math.PI / 2 });
		s.cyl(0.19, 0.19, 0.78, 12, '#c8352d', { x: -15.0, y: 0.39, z: -5.4 }); // LPG cylinder
		s.cyl(0.07, 0.07, 0.1, 8, '#2a2a2a', { x: -15.0, y: 0.83, z: -5.4 });
		const waxMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb48c').multiplyScalar(1.18) });
		const wax = new THREE.Mesh(new THREE.CircleGeometry(1.05, 24), waxMat);
		wax.rotation.x = -Math.PI / 2;
		wax.position.set(-16.8, 2.06, -7.4);
		group.add(wax);
		// pouring jug
		s.cyl(0.16, 0.2, 0.32, 10, '#c7ced4', { x: -14.3, y: 1.15, z: -8.4 });

		// 2 · mould: steel table with a mould block full of candles
		b.box(1.7, 0.08, 5.0, '#9aa3ab', { x: -13.2, y: 0.95, z: -10.6 });
		for (const dz of [-2.3, 2.3]) for (const dx of [-0.75, 0.75]) b.box(0.08, 0.95, 0.08, '#6f777f', { x: -13.2 + dx, y: 0.47, z: -10.6 + dz });
		b.box(1.25, 0.5, 4.5, '#7d868e', { x: -13.2, y: 1.24, z: -10.6 });

		// 3 · cool: racks along the back wall
		for (const z of [-18.2, -15, -11.8]) for (const x of [-19.4, -18.3]) b.box(0.07, 2.4, 0.07, '#5d5853', { x, y: 1.2, z });
		for (let lv = 0; lv < 4; lv++) b.box(1.2, 0.05, 6.6, '#7a726b', { x: -18.85, y: 0.35 + lv * 0.6, z: -15 });

		// 4 · count & 5 · seal: packing table
		b.box(1.5, 0.08, 3.8, '#8a5a3a', { x: -12.4, y: 0.9, z: -16.6 });
		for (const dz of [-1.7, 1.7]) for (const dx of [-0.65, 0.65]) b.box(0.08, 0.9, 0.08, '#6b4529', { x: -12.4 + dx, y: 0.45, z: -16.6 + dz });

		// 6 · box: master cartons
		const label = canvasTexture(512, 320, (g, w, h) => {
			g.fillStyle = '#c99a66';
			g.fillRect(0, 0, w, h);
			g.strokeStyle = '#4a2e1a';
			g.lineWidth = 8;
			g.strokeRect(18, 18, w - 36, h - 36);
			g.fillStyle = '#3b2414';
			g.textAlign = 'center';
			g.font = `700 64px ${FONTS.body}`;
			g.fillText('OWSKAR CANDLES', w / 2, 112);
			g.font = `600 40px ${FONTS.body}`;
			g.fillText('100 DOZEN · 180 GM', w / 2, 184);
			g.font = `500 32px ${FONTS.mono}`;
			g.fillText('1,200 CANDLES', w / 2, 248);
		});
		const cartons = [];
		const carton = (x, y, z, ry = 0) => {
			b.box(0.95, 0.62, 0.64, '#b98a5a', { x, y: y + 0.31, z, ry });
			b.box(0.96, 0.02, 0.12, '#d8b98b', { x, y: y + 0.625, z, ry });
			cartons.push([x, y, z, ry]);
		};
		for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) carton(-8.4 - j * 1.0, i * 0.63, -19.9, 0);
		for (let i = 0; i < 2; i++) carton(-10.6, i * 0.63, -20.6, 0.04);
		for (let i = 0; i < 3; i++) carton(-8.4, i * 0.63, -21.0 + 2.2, Math.PI / 2);
		for (const [x, y, z, ry] of cartons) {
			const lbl = card(label, 0.62, 0.39, { transparent: false });
			const facing = ry > 1 ? new THREE.Vector3(0.48, 0, 0) : new THREE.Vector3(0, 0, 0.325);
			lbl.position.set(x + facing.x, y + 0.31, z + facing.z);
			lbl.rotation.y = ry > 1 ? Math.PI / 2 : 0;
			group.add(lbl);
		}

		// hanging bulbs + tube lights
		for (const [x, z] of [[-16.5, -8], [-13, -11], [-12.5, -16.5], [-9, -13], [-17, -16]]) {
			b.cyl(0.008, 0.008, 1.2, 3, '#222', { x, y: H - 0.8, z });
			gb.ball(0.1, 2, '#ffd9a0', { x, y: H - 1.45, z }, 1.5);
		}
		gb.box(0.05, 0.06, 1.6, '#e8f4ff', { x: -19.66, y: 3.4, z: -9 }, 1.3);
		gb.box(1.6, 0.06, 0.05, '#e8f4ff', { x: -13, y: 3.4, z: -21.66 }, 1.3);

		// process labels floating over each step (pop in during the floor station)
		const steps = [
			['1 MELT', -16.8, 3.0, -7.4],
			['2 MOULD', -13.2, 2.3, -10.6],
			['3 COOL', -18.6, 3.0, -15],
			['4 COUNT', -12.4, 1.95, -15.6],
			['5 SEAL', -12.4, 1.95, -17.8],
			['6 BOX', -9.0, 2.6, -19.9]
		];
		const stepMeshes = steps.map(([t, x, y, z], i) => {
			const sb = new Builder();
			sb.text(String(t), { size: 0.26, depth: 0.04, bevel: 0 }, i % 2 ? '#ffd28a' : '#ffb35c', {}, 1.0);
			const m = sb.build(mats.glow);
			m.position.set(Number(x), Number(y), Number(z));
			m.rotation.y = Math.PI / 2 - 0.35;
			m.scale.setScalar(0.001);
			group.add(m);
			return m;
		});

		// ── candles (instanced): mould, racks, packets ─────────────────
		const candles = candleBatch(1100, mats);
		group.add(candles.body, candles.ends);
		const c = new THREE.Color();
		// mould: 5 rows × 24, poking out of the block
		for (let r = 0; r < 5; r++) {
			for (let k = 0; k < 24; k++) {
				candles.add(-13.2 - 0.48 + r * 0.24, 1.66, -10.6 - 2.07 + k * 0.18, 0, 0, 0, c.set(r % 2 ? PINK : BLUE));
			}
		}
		// cooling racks: lying down, mixed colours
		for (let lv = 0; lv < 4; lv++) {
			for (let k = 0; k < 44; k++) {
				for (let row = 0; row < 2; row++) {
					candles.add(-18.85 - 0.2 + row * 0.42, 0.42 + lv * 0.6, -18.1 + k * 0.142, 0, 0, Math.PI / 2, c.set((k + lv) % 3 ? BLUE : PINK));
				}
			}
		}
		// dozen packets on the packing table: 6 × 2 candles each
		const film = new Builder();
		for (let p = 0; p < 8; p++) {
			const px = -12.4 + (p % 2 ? 0.3 : -0.3);
			const pz = -18.0 + Math.floor(p / 2) * 0.85;
			const col = p % 3 ? BLUE : PINK;
			// a dozen: 6 side by side × 2 layers, all lying along z
			for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) candles.add(px - 0.19 + i * 0.075, 0.98 + j * 0.074, pz, Math.PI / 2, 0, 0, c.set(col));
			film.box(0.48, 0.17, 0.38, '#ffffff', { x: px, y: 1.02, z: pz });
		}
		candles.finish();
		const filmMesh = film.build(
			new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.22, roughness: 0.1, depthWrite: false })
		);
		group.add(filmMesh);
		// one lit sample candle on the desk
		s.cyl(0.045, 0.05, 0.3, 10, PINK, { x: -8.4, y: 0.96, z: -0.8 });
		s.cyl(0.046, 0.046, 0.06, 10, WAX_WHITE, { x: -8.4, y: 1.12, z: -0.8 });
		flames.add(-8.4, 1.17, -0.8, 0.12);

		// ── the street: houses, temple, lamps, trees, festoons ─────────
		const pastel = ['#e9c46a', '#5fb3ad', '#e8a0b4', '#efe6d8', '#7aa7e0', '#f2b880', '#c7d98c'];
		const houses = [
			[9.5, 13, 7, 7.5, 6.2, 'flat'],
			[9.2, 4.5, 6, 6.6, 4.4, 'tile'],
			[9.8, -22.5, 7, 7.4, 6.4, 'flat'],
			[9.4, -31, 5.5, 6.4, 4.0, 'tile'],
			[-9.5, 9, 6, 6.6, 5.4, 'flat'],
			[-9.0, -27.5, 6, 6.4, 4.6, 'tile']
		];
		houses.forEach(([x, z, w, d, h, roof], i) =>
			house(b, gb, flames, { x, z, w, d, h, roof, color: pastel[i % pastel.length], ry: x > 0 ? -Math.PI / 2 : Math.PI / 2, seed: i + 3 })
		);
		temple(b, gb, flames, 10.2, -39.5);
		for (let z = 14; z > -36; z -= 11) {
			if (z > -12 || z < -4) lamp(b, gb, 4.55, z, { ry: Math.PI, h: 4.6 }); // not in front of the sign
			const lz = z - 5.5;
			if (lz < 1 && lz > -23) continue; // keep the workshop front and the order desk clear
			lamp(b, gb, -4.55, lz, { ry: 0, h: 4.6 });
		}
		for (const z of [8, -2, -26]) stringLights(b, gb, -4.4, 5.3, z, 4.4, 5.3, z, { n: 16, sag: 0.9 });
		stringLights(b, gb, -5.4, 6.5, -21.6, -5.4, 6.5, -4.4, { n: 20, sag: 0.4, colors: ['#ffd27a', '#ffb35c'] });
		for (const [x, z, k] of [[6.4, 18, 'palm'], [-6.6, 16, 'round'], [15.5, -12, 'round'], [-6.6, -24, 'palm'], [6.6, -27, 'palm'], [-14, 4, 'round'], [16, -1, 'palm']]) {
			tree(b, Number(x), Number(z), { kind: /** @type {any} */ (k), s: 1.15, leaf: '#3f7a35', leaf2: '#5a9a42', soft: s });
		}
		// diyas along the workshop step
		for (let z = -21.2; z <= -4.8; z += 2.05) {
			if (z > -19 && z < -7) continue;
			s.cyl(0.07, 0.05, 0.05, 8, '#b5652d', { x: -5.1, y: 0.47, z });
			flames.add(-5.1, 0.5, z, 0.1);
		}
		// a street sign pointing at the workshop
		b.box(0.08, 2.2, 0.08, '#2f2f33', { x: 3.4, y: 1.1, z: 16 });
		const arrowTex = canvasTexture(512, 192, (g, w, h) => {
			g.fillStyle = '#1e3c32';
			rr(g, 0, 0, w, h, 24);
			g.fill();
			g.strokeStyle = '#f3ead6';
			g.lineWidth = 6;
			rr(g, 10, 10, w - 20, h - 20, 18);
			g.stroke();
			g.fillStyle = '#f3ead6';
			g.font = `700 56px ${FONTS.body}`;
			g.textAlign = 'center';
			g.fillText('← Owskar Candles', w / 2, 92);
			g.font = `500 30px ${FONTS.mono}`;
			g.fillText('Koshti Gali · Shivaji Pet', w / 2, 148);
		});
		const sign = card(arrowTex, 2.2, 0.82, { transparent: false });
		sign.position.set(3.4, 2.4, 16.05);
		group.add(sign);

		// ── road out: sugarcane, milestones, the fork, hills, tunnel ──
		for (const side of [1, -1]) {
			for (let k = 0; k < 18; k++) {
				const x = side * (6.5 + k * 2.1);
				const len = 48 - (k % 3) * 4;
				b.box(0.8, 2.0 + (k % 2) * 0.3, len, k % 4 === 0 ? '#5b9a32' : '#4c8a2b', { x, y: 1.0, z: -70 });
				for (let z = -70 - len / 2 + 1; z < -70 + len / 2; z += 2.6) {
					b.cone(0.75, 1.0, 4, '#86b84a', { x, y: 2.5 + R() * 0.3, z: z + R(), ry: R() * 3 });
				}
			}
		}
		const towns = ['KOLHAPUR', 'ICHALKARANJI', 'JAYSINGPUR', 'HATKANANGALE', 'KAGAL', 'GADHINGLAJ'];
		towns.forEach((t, i) => {
			const z = -38 - i * 9.5;
			const x = i % 2 ? -4.1 : 4.1;
			b.box(0.5, 0.62, 0.24, '#f3efe6', { x, y: 0.31, z });
			s.cyl(0.25, 0.25, 0.24, 12, '#f08a24', { x, y: 0.62, z, rx: Math.PI / 2 });
			const tx = canvasTexture(256, 128, (g, w, h) => {
				g.fillStyle = '#f3efe6';
				g.fillRect(0, 0, w, h);
				g.fillStyle = '#2b2b2b';
				g.textAlign = 'center';
				g.font = `700 ${t.length > 10 ? 26 : 34}px ${FONTS.body}`;
				g.fillText(t, w / 2, 76);
			});
			const m = card(tx, 0.48, 0.24, { transparent: false });
			m.position.set(x, 0.32, z + 0.125);
			group.add(m);
		});
		// branch road to the district deliveries
		const branch = new THREE.CatmullRomCurve3([
			new THREE.Vector3(0, 0, -92),
			new THREE.Vector3(2, 0, -100),
			new THREE.Vector3(10, 0, -106),
			new THREE.Vector3(30, 0, -112),
			new THREE.Vector3(70, 0, -118)
		]);
		const bp = branch.getSpacedPoints(30);
		for (let i = 1; i < bp.length; i++) {
			const a = bp[i - 1], q = bp[i];
			const len = a.distanceTo(q);
			b.box(5.4, 0.06, len + 0.3, '#3a3434', { x: (a.x + q.x) / 2, y: 0.005, z: (a.z + q.z) / 2, ry: Math.atan2(q.x - a.x, q.z - a.z) });
		}
		const forkTex = canvasTexture(640, 320, (g, w, h) => {
			g.fillStyle = '#17603f';
			rr(g, 0, 0, w, h, 26);
			g.fill();
			g.strokeStyle = '#f2f2ea';
			g.lineWidth = 7;
			rr(g, 12, 12, w - 24, h - 24, 18);
			g.stroke();
			g.fillStyle = '#f2f2ea';
			g.font = `700 50px ${FONTS.body}`;
			g.fillText('↑  Pune', 46, 104);
			g.font = `500 26px ${FONTS.mono}`;
			g.fillText('Chapter 02 · the day job', 110, 142);
			g.font = `700 50px ${FONTS.body}`;
			g.fillText('↗  Deliveries', 46, 222);
			g.font = `500 26px ${FONTS.mono}`;
			g.fillText('Kolhapur district', 110, 260);
		});
		b.box(0.12, 3.6, 0.12, '#33363a', { x: -5.6, y: 1.8, z: -95 });
		b.box(0.12, 3.6, 0.12, '#33363a', { x: -2.4, y: 1.8, z: -95 });
		const fork = card(forkTex, 3.6, 1.8, { transparent: false });
		fork.position.set(-4.0, 3.0, -94.92);
		group.add(fork);
		// the Sahyadri foothills, with a tunnel bored through
		const hill = (x, y, z, sx, sy, sz, col, seed) => {
			const geo = new THREE.IcosahedronGeometry(1, 2);
			const p = geo.getAttribute('position');
			for (let i = 0; i < p.count; i++) {
				// jitter by position, not by index: the geometry is non-indexed, so every corner
				// exists once per triangle and must move identically or the surface tears
				const k = 1 + (jitter(p.getX(i), p.getY(i), p.getZ(i), seed) - 0.5) * 0.18;
				p.setXYZ(i, p.getX(i) * k, Math.max(p.getY(i), -0.2) * k, p.getZ(i) * k);
			}
			b.add(geo, col, { x, y, z, sx, sy, sz });
		};
		hill(-46, -4, -132, 44, 22, 24, '#5d6a3a', 3);
		hill(44, -4, -134, 46, 20, 26, '#566535', 4);
		hill(-34, -4, -150, 26, 22, 34, '#617040', 5);
		hill(34, -4, -152, 26, 20, 34, '#5d6a3a', 8);
		hill(0, 10.3, -160, 14, 9, 44, '#617040', 9); // ridge: its flat underside stays above the tube
		hill(-90, -4, -170, 60, 36, 40, '#4c5a34', 6);
		hill(92, -4, -176, 64, 40, 40, '#4a5832', 7);
		// tunnel portal: an arch whose opening is the tube's circle (centre y 2.6, r 5.6) cut off by the road
		const arch = new THREE.Shape();
		const a0 = Math.atan2(-2.6, -Math.sqrt(5.6 ** 2 - 2.6 ** 2));
		const a1 = Math.atan2(-2.6, Math.sqrt(5.6 ** 2 - 2.6 ** 2));
		arch.moveTo(-9.5, 0);
		arch.lineTo(-Math.sqrt(5.6 ** 2 - 2.6 ** 2), 0);
		arch.absarc(0, 2.6, 5.6, a0 + Math.PI * 2, a1, true);
		arch.lineTo(9.5, 0);
		arch.lineTo(9.5, 11);
		arch.lineTo(-9.5, 11);
		arch.lineTo(-9.5, 0);
		b.add(new THREE.ExtrudeGeometry(arch, { depth: 2.4, bevelEnabled: false, curveSegments: 20 }), '#8f8579', { z: -120.4 });
		b.box(19.4, 0.9, 2.9, '#a79c8f', { y: 11.2, z: -119.2 });
		gb.add(new THREE.TorusGeometry(5.75, 0.07, 4, 48, Math.PI + 0.97), '#ffcf8a', { y: 2.6, z: -117.9, rz: -0.485 }, 1.4);
		const tube = new THREE.CylinderGeometry(5.6, 5.6, 84, 28, 1, true);
		tube.rotateX(Math.PI / 2);
		const tunnelMat = new THREE.MeshStandardMaterial({ color: '#1d1a24', roughness: 0.9, side: THREE.DoubleSide, flatShading: true });
		const tunnelMesh = new THREE.Mesh(tube, tunnelMat);
		tunnelMesh.position.set(0, 2.6, -160);
		group.add(tunnelMesh);
		b.box(6.4, 0.06, 84, '#2a2730', { y: 0.0, z: -160 });
		// rings + words inside the tunnel: warm at the mouth, cobalt at the far end
		const warm = new THREE.Color('#ffb14e');
		const cool = new THREE.Color('#5b9bff');
		const words = ['HTML', 'CSS', 'JavaScript', 'Java', 'Python', 'SQL', 'C++', 'Node.js', 'React', 'Svelte', 'PostgreSQL', 'Kafka', 'Docker', 'Linux', 'Git', 'ClickHouse', 'Debezium', 'FastAPI', 'TensorFlow', 'OpenCV'];
		let wi = 0;
		for (let z = -122, i = 0; z > -200; z -= 6, i++) {
			const t = (i * 6) / 78;
			const col = warm.clone().lerp(cool, t);
			gb.add(new THREE.TorusGeometry(5.35, 0.075, 6, 48), col, { y: 2.6, z }, 2.2);
			if (i % 2 === 0) {
				for (let k = 0; k < 3; k++) {
					const ang = (-0.95 + k * 0.95 + (i % 4 ? 0.3 : -0.2)) * 1.0;
					const rad = 4.25;
					const w = words[wi++ % words.length];
					gb.text(w, { size: 0.5, depth: 0.06, bevel: 0 }, col, { x: Math.sin(ang) * rad, y: 2.6 + Math.cos(ang) * rad - 0.25, z: z - 3, rz: -ang }, 1.6);
				}
			}
		}
		// floor lights in the tunnel
		for (let z = -122; z > -200; z -= 3) {
			gb.box(0.16, 0.04, 0.9, '#ffd9a8', { x: -2.9, y: 0.05, z }, 1.25);
			gb.box(0.16, 0.04, 0.9, '#9cc3ff', { x: 2.9, y: 0.05, z }, 1.25);
		}

		group.add(b.build(mats.solid, 'candles-solid'), s.build(mats.smooth, 'candles-smooth'), gb.build(mats.glow, 'candles-glow'));

		// ── the tempo (three-wheeler goods carrier) ────────────────────
		const tempo = makeTempo(mats);
		group.add(tempo.group);
		const path = new THREE.CatmullRomCurve3([
			new THREE.Vector3(-1.9, 0, -15),
			new THREE.Vector3(-1.6, 0, -30),
			new THREE.Vector3(-1.4, 0, -60),
			new THREE.Vector3(-0.8, 0, -86),
			new THREE.Vector3(1.6, 0, -98),
			new THREE.Vector3(9, 0, -105),
			new THREE.Vector3(28, 0, -111.5),
			new THREE.Vector3(70, 0, -118)
		]);
		const tShadow = blobShadow(2.2, 4, 0.45);
		group.add(tShadow);

		// ── me, in five places ─────────────────────────────────────────
		const greet = ctx.makeAvatar();
		greet.root.position.set(-3.9, 0.18, -8.2);
		greet.root.rotation.y = 1.4;
		greet.setPose('wave');
		// on the floor, carrying a jug of molten wax to the moulds
		const pour = ctx.makeAvatar();
		pour.root.position.set(-12.5, 0.06, -13.5);
		pour.root.rotation.y = 0.9;
		pour.setPose('carry');
		const steel = new THREE.MeshStandardMaterial({ color: '#c7ced4', roughness: 0.28, metalness: 0.75 });
		const jug = new THREE.Group();
		jug.add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.24, 18), steel));
		const spout = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.09, 10), steel);
		spout.position.set(0, 0.1, 0.11);
		spout.rotation.x = 1.1;
		jug.add(spout);
		const waxTop = new THREE.Mesh(new THREE.CircleGeometry(0.095, 18), new THREE.MeshStandardMaterial({ color: '#ffb48c', emissive: '#ff8a4c', emissiveIntensity: 0.35, roughness: 0.4 }));
		waxTop.rotation.x = -Math.PI / 2;
		waxTop.position.y = 0.1;
		jug.add(waxTop);
		jug.position.set(0, -0.02, 0.47);
		pour.chest.add(jug);
		// at the order desk, closing a deal
		const deal = ctx.makeAvatar();
		deal.root.position.set(-7.25, 0.06, -0.55);
		deal.root.rotation.y = Math.PI / 2;
		deal.setPose('handshake');
		// out to the loading bay with a master carton
		const carry = ctx.makeAvatar();
		carry.root.position.set(0.4, 0.06, -12.6);
		carry.root.rotation.y = 0.55;
		carry.setPose('carry');
		const box = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.26, 0.34), new THREE.MeshStandardMaterial({ color: '#b98a5a', roughness: 0.9 }));
		box.position.set(0, -0.02, 0.5);
		carry.chest.add(box);
		const lid = new THREE.Mesh(new THREE.BoxGeometry(0.305, 0.01, 0.06), new THREE.MeshStandardMaterial({ color: '#d8b98b', roughness: 0.9 }));
		lid.position.set(0, 0.112, 0.5);
		carry.chest.add(lid);
		// and driving the tempo out of the village
		const driver = ctx.makeAvatar({ s: 0.9 });
		driver.setPose('drive');
		driver.root.position.set(0, 0.49, -0.86);
		driver.root.rotation.y = Math.PI; // the tempo's nose is -z
		tempo.group.add(driver.root);
		const avatars = [greet, pour, deal, carry, driver];
		for (const a of [greet, pour, deal, carry]) group.add(a.root);

		// the customer shaking hands: our hands meet over the desk
		const customer = ctx.makePerson(
			npc(3, { build: 'm', top: { kind: 'kurta', color: '#ece6da' }, bottom: { color: '#4a4f5c' }, hair: { style: 'short', color: '#2a211d' }, beard: 'mustache', glasses: true, shoes: { kind: 'sandal', color: '#6a4a32' } })
		);
		customer.root.position.set(-6.22, 0.06, -0.21);
		customer.root.rotation.y = -Math.PI / 2;
		customer.setPose('handshake');
		group.add(customer.root);

		// the people who make the candles
		const crew = [
			[npc(41, { build: 'f', top: { kind: 'kurta', color: '#2a9d8f' }, hair: { style: 'bun', color: '#1a1210' }, shoes: { kind: 'sandal', color: '#7a4a2a' } }), -13.55, -16.3, Math.PI / 2],
			[npc(42, { build: 'm', top: { kind: 'tee', color: '#e76f51' }, beard: 'stubble', shoes: { kind: 'sandal', color: '#4a3a2a' } }), -17.9, -12.9, -Math.PI / 2 + 0.25],
			[npc(43, { build: 'm', top: { kind: 'shirt', color: '#5c677d', untucked: true }, hair: { style: 'short' } }), -14.15, -9.4, Math.PI / 2]
		].map(([look, x, z, ry]) => {
			const p = ctx.makePerson(look);
			p.root.position.set(x, 0.06, z);
			p.root.rotation.y = ry;
			p.setPose('work');
			group.add(p.root);
			return p;
		});
		const locals = [customer, ...crew];

		// steam over the vat
		const steam = puffs(40, -16.8, 2.1, -7.4, '#fff3e6');
		group.add(steam.points);

		const camPos = new THREE.Vector3();
		return {
			group,
			/** @param {any} f */
			update(f) {
				const u = f.uL;
				camPos.copy(f.camera.position);
				// who is visible where
				greet.root.visible = u < 2.15;
				pour.root.visible = u >= 2.0 && u < 4.0;
				deal.root.visible = u >= 3.9 && u < 5.75;
				carry.root.visible = u >= 5.6 && u < 6.6;
				driver.root.visible = u >= 6.5;
				for (const a of avatars) {
					if (!a.root.visible) continue;
					a.lookAt(camPos);
					a.update(f.dt);
				}
				if (f.lights) {
					const [a, b2] = f.lights;
					if (u > 1.9 && u < 4.1) {
						// the workshop floor under its hanging bulbs
						a.color.set('#ffd2a0');
						a.decay = 2;
						a.distance = 16;
						a.intensity = 5.5;
						a.position.set(-13.2, 4.9, -12.5).add(group.position);
						b2.color.set('#ffd9b0');
						b2.decay = 2;
						b2.distance = 12;
						b2.intensity = 3.2;
						b2.position.set(-10.2, 4.2, -18.2).add(group.position);
					} else if (u > 4.0 && u < 5.8) {
						// the bulb over the order desk
						a.color.set('#ffcf98');
						a.decay = 2;
						a.distance = 9;
						a.intensity = 3.4;
						a.position.set(-7.6, 2.9, -0.9).add(group.position);
					}
				}
				customer.root.visible = u > 3.6 && u < 6.0;
				for (const p of crew) p.root.visible = u > 1.6 && u < 4.4;
				for (const p of locals) {
					if (!p.root.visible) continue;
					p.lookAt(camPos);
					p.update(f.dt);
				}
				// tempo leaves the bay and takes the district road at the fork
				const k = ease(u, 6.55, 9.0);
				const p = path.getPointAt(k);
				const tan = path.getTangentAt(Math.min(0.999, k + 0.001));
				tempo.group.position.copy(p);
				tempo.group.rotation.y = Math.atan2(tan.x, tan.z) + Math.PI;
				tempo.spin(k * 140);
				tShadow.position.set(p.x, 0.03, p.z);
				tShadow.rotation.z = -tempo.group.rotation.y;
				// steps pop in on the floor
				const pop = ease(u, 2.35, 2.75) * (1 - ease(u, 3.75, 4.05));
				stepMeshes.forEach((m, i) => {
					const s2 = Math.max(0.001, ease(pop, i * 0.08, i * 0.08 + 0.5));
					m.scale.setScalar(s2);
					m.position.y = Number(steps[i][2]) + Math.sin(f.time * 2 + i) * 0.04;
				});
				waxMat.color.setRGB(1.16, 0.74 + Math.sin(f.time * 3) * 0.04, 0.48);
				steam.update(f.time);
			}
		};
	}
};

// ── helpers ────────────────────────────────────────────────────────────────

function candleBatch(max, mats) {
	const body = new THREE.CylinderGeometry(0.036, 0.036, 0.22, 8);
	const eb = new Builder();
	eb.cyl(0.036, 0.036, 0.06, 8, WAX_WHITE, { y: 0.14 });
	eb.cyl(0.036, 0.046, 0.06, 8, WAX_WHITE, { y: -0.14 });
	eb.cyl(0.005, 0.005, 0.04, 3, '#2a1d14', { y: 0.19 });
	const endsGeo = eb.build(mats.smooth).geometry;
	const bodyMesh = new THREE.InstancedMesh(body, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, emissive: 0x000000 }), max);
	const endMesh = new THREE.InstancedMesh(endsGeo, mats.smooth, max);
	const m = new THREE.Matrix4();
	const q = new THREE.Quaternion();
	const e = new THREE.Euler();
	const one = new THREE.Vector3(1, 1, 1);
	const v = new THREE.Vector3();
	let n = 0;
	return {
		body: bodyMesh,
		ends: endMesh,
		add(x, y, z, rx, ry, rz, color) {
			if (n >= max) return;
			q.setFromEuler(e.set(rx, ry, rz));
			m.compose(v.set(x, y, z), q, one);
			bodyMesh.setMatrixAt(n, m);
			endMesh.setMatrixAt(n, m);
			bodyMesh.setColorAt(n, color);
			n++;
		},
		finish() {
			bodyMesh.count = endMesh.count = n;
			bodyMesh.instanceMatrix.needsUpdate = true;
			endMesh.instanceMatrix.needsUpdate = true;
			if (bodyMesh.instanceColor) bodyMesh.instanceColor.needsUpdate = true;
			bodyMesh.computeBoundingSphere();
			endMesh.computeBoundingSphere();
		}
	};
}

/** @param {Builder} b @param {Builder} gb @param {FlameField} flames */
function house(b, gb, flames, { x, z, w, d, h, roof, color, ry, seed }) {
	const r = rng(seed * 31);
	b.push({ x, z, ry });
	gb.push({ x, z, ry });
	b.box(w + 0.3, 0.35, d + 0.3, '#7d6a58', { y: 0.17 });
	b.box(w, h, d, color, { y: h / 2 });
	const floors = Math.max(1, Math.floor(h / 2.9));
	// door (front faces +z)
	b.box(1.1, 2.1, 0.12, '#5a3a28', { x: -w * 0.22, y: 1.05 + 0.3, z: d / 2 + 0.04 });
	b.box(1.35, 0.14, 0.2, '#efe8da', { x: -w * 0.22, y: 2.48, z: d / 2 + 0.06 });
	for (let fl = 0; fl < floors; fl++) {
		const wy = 1.6 + fl * 2.8;
		for (let k = 0; k < 2; k++) {
			const wx = fl === 0 ? w * 0.22 : -w * 0.22 + k * w * 0.44;
			if (fl === 0 && k === 1) continue;
			b.box(1.1, 1.2, 0.1, '#f1ead9', { x: wx, y: wy, z: d / 2 + 0.03 });
			const lit = r() < 0.6;
			if (lit) gb.box(0.86, 0.96, 0.05, r() < 0.5 ? '#ffcf8a' : '#ffe2b5', { x: wx, y: wy, z: d / 2 + 0.07 }, 1.25);
			else b.box(0.86, 0.96, 0.05, '#2b2d38', { x: wx, y: wy, z: d / 2 + 0.07 });
			b.box(1.25, 0.1, 0.3, '#d9cfbd', { x: wx, y: wy - 0.68, z: d / 2 + 0.12 });
		}
		if (fl > 0 && r() < 0.6) {
			b.box(w * 0.7, 0.12, 1.0, '#d8cfc0', { y: wy - 0.95, z: d / 2 + 0.5 });
			b.box(w * 0.7, 0.6, 0.06, '#5f6b74', { y: wy - 0.6, z: d / 2 + 0.98 });
		}
	}
	if (roof === 'tile') {
		const pitch = 0.5;
		const half = w / 2 + 0.4;
		const slope = half / Math.cos(pitch);
		b.box(slope, 0.16, d + 0.8, '#b5542e', { x: -half / 2, y: h + Math.tan(pitch) * half * 0.5, rz: pitch });
		b.box(slope, 0.16, d + 0.8, '#a84b28', { x: half / 2, y: h + Math.tan(pitch) * half * 0.5, rz: -pitch });
	} else {
		b.box(w, 0.4, 0.2, color, { y: h + 0.2, z: d / 2 - 0.1 });
		b.box(w, 0.4, 0.2, color, { y: h + 0.2, z: -d / 2 + 0.1 });
		b.box(0.2, 0.4, d, color, { x: w / 2 - 0.1, y: h + 0.2 });
		b.box(0.2, 0.4, d, color, { x: -w / 2 + 0.1, y: h + 0.2 });
		b.cyl(0.55, 0.55, 0.95, 10, '#1d1f22', { x: w * 0.22, y: h + 0.5, z: -d * 0.15 }); // water tank
		b.cyl(0.58, 0.58, 0.06, 10, '#2c2e32', { x: w * 0.22, y: h + 1.0, z: -d * 0.15 });
	}
	b.pop();
	gb.pop();
	// a diya on the step of every other house
	if (seed % 2) {
		const c = Math.cos(ry), s = Math.sin(ry);
		const lx = w * 0.05, lz = d / 2 + 0.5;
		flames.add(x + lx * c + lz * s, 0.42, z - lx * s + lz * c, 0.11);
	}
}

/** small Hanuman temple — the workshop's address is "near Hanuman Mandir" */
function temple(b, gb, flames, x, z) {
	b.push({ x, z, ry: -Math.PI / 2 });
	b.box(5.2, 0.4, 5.2, '#d9cbb3', { y: 0.2 });
	b.box(4.4, 0.4, 4.4, '#e6dac5', { y: 0.6 });
	b.box(3.2, 2.8, 3.2, '#f4ede0', { y: 2.2 });
	b.box(1.2, 1.9, 0.2, '#e8742a', { y: 1.75, z: 1.62 });
	for (let i = 0; i < 5; i++) b.box(2.9 - i * 0.5, 0.55, 2.9 - i * 0.5, i % 2 ? '#e0662a' : '#d65a22', { y: 3.85 + i * 0.52 });
	b.cone(0.5, 1.0, 8, '#e0662a', { y: 6.75 });
	b.ball(0.2, 1, '#e8b43a', { y: 7.35 });
	b.cyl(0.03, 0.03, 2.2, 4, '#3a2a1a', { x: 0.2, y: 8.2 });
	b.add(new THREE.ConeGeometry(0.45, 1.3, 3), '#ff8a1c', { x: 0.75, y: 8.95, rz: -Math.PI / 2, sz: 0.1 });
	b.pop();
	flames.add(x - 1.75, 0.92, z - 0.5, 0.13);
	flames.add(x - 1.75, 0.92, z + 0.5, 0.13);
}

function makeTempo(mats) {
	const b = new Builder();
	const gb = new Builder();
	// chassis + cargo bed (front of the vehicle is -z)
	b.box(1.5, 0.16, 2.6, '#2d3036', { y: 0.55, z: 0.45 });
	b.box(1.56, 0.08, 2.4, '#6c4a2e', { y: 0.67, z: 0.55 });
	for (const sx of [-0.76, 0.76]) b.box(0.06, 0.48, 2.4, '#3a6ea5', { x: sx, y: 0.95, z: 0.55 });
	b.box(1.56, 0.48, 0.06, '#3a6ea5', { y: 0.95, z: 1.74 });
	// crates: blue + orange
	for (let i = 0; i < 2; i++) {
		for (let j = 0; j < 4; j++) {
			for (let k = 0; k < 2; k++) {
				b.box(0.66, 0.36, 0.5, (i + j + k) % 2 ? '#2f6fd6' : '#f08a24', { x: -0.35 + i * 0.7, y: 0.9 + k * 0.38, z: -0.2 + j * 0.54 });
			}
		}
	}
	b.box(0.62, 0.42, 0.42, '#b98a5a', { x: 0.2, y: 1.71, z: 0.6, ry: 0.15 });
	b.box(0.62, 0.42, 0.42, '#b98a5a', { x: -0.3, y: 1.71, z: 1.1, ry: -0.1 });
	// cabin: front nose, back wall, roof, pillars — open sides so the driver shows
	b.box(1.3, 1.0, 0.1, '#f2a33a', { y: 1.15, z: -1.72 });
	b.box(1.0, 0.5, 0.5, '#f2a33a', { y: 0.62, z: -1.5 });
	b.box(1.4, 1.25, 0.08, '#f2a33a', { y: 1.3, z: -0.42 });
	b.box(1.55, 0.1, 1.5, '#f4f1ea', { y: 1.98, z: -1.1 });
	for (const sx of [-0.66, 0.66]) b.box(0.07, 1.1, 0.07, '#f2a33a', { x: sx, y: 1.4, z: -1.72 });
	b.box(1.16, 0.5, 0.04, '#9fc7e8', { y: 1.5, z: -1.76 });
	b.box(0.5, 0.05, 0.05, '#222', { y: 1.15, z: -1.45 }); // handlebar
	b.box(0.7, 0.12, 0.5, '#3a2a22', { y: 0.85, z: -0.85 }); // seat
	gb.ball(0.11, 1, '#fff4d6', { y: 0.95, z: -1.8 }, 3.2);
	gb.box(0.14, 0.08, 0.04, '#ff3b2a', { x: 0.6, y: 0.75, z: 1.77 }, 2.4);
	gb.box(0.14, 0.08, 0.04, '#ff3b2a', { x: -0.6, y: 0.75, z: 1.77 }, 2.4);
	const group = new THREE.Group();
	group.add(b.build(mats.solid), gb.build(mats.glow));
	const wheelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.18, 12);
	wheelGeo.rotateZ(Math.PI / 2);
	const wheelMat = new THREE.MeshStandardMaterial({ color: '#1c1c1f', roughness: 0.9, flatShading: true });
	const wheels = [[0, 0.3, -1.55], [-0.68, 0.3, 0.95], [0.68, 0.3, 0.95]].map(([x, y, z]) => {
		const w = new THREE.Mesh(wheelGeo, wheelMat);
		w.position.set(x, y, z);
		group.add(w);
		return w;
	});
	return {
		group,
		spin(a) {
			for (const w of wheels) w.rotation.x = -a;
		}
	};
}

/** rising, fading puffs (steam) */
function puffs(n, x, y, z, color) {
	const pos = new Float32Array(n * 3);
	const seed = new Float32Array(n);
	for (let i = 0; i < n; i++) {
		pos[i * 3] = x + (Math.random() - 0.5) * 1.4;
		pos[i * 3 + 1] = y;
		pos[i * 3 + 2] = z + (Math.random() - 0.5) * 1.4;
		seed[i] = Math.random();
	}
	const geo = new THREE.BufferGeometry();
	geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
	geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
	const uniforms = { uTime: { value: 0 }, uColor: { value: new THREE.Color(color) } };
	const points = new THREE.Points(
		geo,
		new THREE.ShaderMaterial({
			uniforms,
			transparent: true,
			depthWrite: false,
			vertexShader: /* glsl */ `
				attribute float aSeed;
				uniform float uTime;
				varying float vA;
				void main() {
					float k = fract(aSeed + uTime * 0.18);
					vec3 p = position;
					p.y += k * 2.6;
					p.x += sin(uTime + aSeed * 20.0) * 0.3 * k;
					vec4 mv = modelViewMatrix * vec4(p, 1.0);
					gl_Position = projectionMatrix * mv;
					gl_PointSize = (40.0 + 80.0 * k) / -mv.z;
					vA = (1.0 - k) * smoothstep(0.0, 0.15, k) * 0.28;
				}`,
			fragmentShader: /* glsl */ `
				uniform vec3 uColor;
				varying float vA;
				void main() {
					float d = length(gl_PointCoord - 0.5);
					float a = smoothstep(0.5, 0.05, d) * vA;
					gl_FragColor = vec4(uColor, a);
				}`
		})
	);
	points.frustumCulled = false;
	return { points, update: (t) => (uniforms.uTime.value = t) };
}
