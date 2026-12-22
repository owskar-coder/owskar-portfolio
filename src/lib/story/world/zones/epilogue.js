// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// 07 · The Next Chapter — a dawn hilltop. One big candle, six small ones in the colours
// of the six chapters, floating contact glyphs. The story ends where it began: a flame.

import * as THREE from 'three';
import { Builder, tree, canvasTexture, rng, TAU, jitter } from '../kit.js';
import { FlameField } from '../flame.js';

const DAWN = {
	skyTop: '#2e2a6b', skyHorizon: '#ffb27a', skyBottom: '#3a2030',
	fog: '#d98f74', fogNear: 40, fogFar: 210,
	hemiSky: '#ffd8bc', hemiGround: '#4a3530', hemi: 0.9,
	sun: '#ffc896', sunI: 1.75, sunDir: [-0.75, 0.42, 0.35], sunGlow: 0.25,
	stars: 0.15, bloom: 0.38, exposure: 0.95, rim: 0.3
};

export const CHAPTER_COLORS = ['#ffb14e', '#5b9bff', '#b98cff', '#e0a400', '#ff3d5e', '#39d353'];

export default {
	id: 'epilogue',
	origin: [600, 0, -600],
	span: 2.3,
	card: [0.15, 0.95],
	stations: { contact: [1.0, 2.35] },
	shots: [
		{ u: 0, pos: [3, 34, 26], look: [0, 2, -2], fov: 50, cut: true },
		{ u: 0.6, pos: [7, 6.2, 16.5], look: [0, 2.8, -1], fov: 46 },
		{ u: 1.0, pos: [6.6, 3.9, 12.8], look: [-0.4, 2.9, -1], fov: 44 },
		{ u: 2.3, pos: [6.1, 3.7, 11.6], look: [-0.4, 2.9, -1], fov: 44 }
	],
	atmosphere: [{ u: 0, ...DAWN, fog: '#f0c8b2', fogNear: 18, fogFar: 140 }, { u: 0.7, ...DAWN }, { u: 2.3, ...DAWN }],

	/** @param {any} ctx */
	build(ctx) {
		const { mats } = ctx;
		const group = new THREE.Group();
		const b = new Builder();
		const s = new Builder();
		const gb = new Builder();
		const flames = new FlameField(16, ctx.uTime);
		group.add(flames.mesh);
		const R = rng(91);

		// hilltop
		b.box(400, 0.1, 400, '#5d7a45', { y: -0.4 });
		const hill = new THREE.IcosahedronGeometry(1, 2);
		const hp = hill.getAttribute('position');
		// position-hashed jitter keeps the non-indexed triangles stitched together
		for (let i = 0; i < hp.count; i++) hp.setY(i, Math.max(hp.getY(i), 0) * (1 + (jitter(hp.getX(i), hp.getY(i), hp.getZ(i), 91) - 0.5) * 0.1));
		b.add(hill, '#6b8a4e', { y: -6.2, sx: 34, sy: 6.4, sz: 34 });
		s.cyl(12.5, 12.8, 0.4, 40, '#cdbba8', { y: 0.2 });
		for (const r of [4.5, 8.5]) s.add(new THREE.TorusGeometry(r, 0.08, 4, 64), '#b6a490', { y: 0.41, rx: Math.PI / 2 });
		// distant ridges
		for (let i = 0; i < 9; i++) {
			const a = -1.2 + i * 0.3;
			b.cone(26 + R() * 18, 30 + R() * 24, 5, i % 2 ? '#6a5577' : '#7b6283', { x: Math.sin(a) * 150, y: 8, z: -Math.cos(a) * 150 - 20 });
		}
		for (const [x, z] of [[-14, -8], [15, -10], [-18, 6], [19, 9]]) tree(b, x, z, { s: 1.4, kind: 'pine', leaf: '#3f6b3e', leaf2: '#5a8a50', soft: s });

		// the big candle (pink, white moulded ends — like the real ones)
		const C = { x: 0, z: -2.5 };
		s.cyl(1.05, 1.25, 0.5, 28, '#f4efe6', { x: C.x, y: 0.65, z: C.z });
		s.cyl(1.05, 1.05, 3.3, 28, '#f27aa8', { x: C.x, y: 2.55, z: C.z });
		s.cyl(1.05, 1.05, 0.55, 28, '#f4efe6', { x: C.x, y: 4.47, z: C.z });
		s.cyl(0.05, 0.05, 0.3, 6, '#2a1d14', { x: C.x, y: 4.9, z: C.z });
		flames.add(C.x, 4.98, C.z, 1.0);
		// six chapter candles in an arc
		CHAPTER_COLORS.forEach((c, i) => {
			const a = -1.05 + (i / 5) * 2.1;
			const x = C.x + Math.sin(a) * 4.2, z = C.z + Math.cos(a) * 4.2;
			const h = 0.9 + (i % 2) * 0.35;
			s.cyl(0.24, 0.27, 0.16, 12, '#f4efe6', { x, y: 0.48, z });
			s.cyl(0.24, 0.24, h, 12, c, { x, y: 0.56 + h / 2, z });
			s.cyl(0.24, 0.24, 0.14, 12, '#f4efe6', { x, y: 0.63 + h, z });
			flames.add(x, 0.76 + h, z, 0.36);
		});

		// LET'S TALK floats above the big candle, clear of the candle ring; solid lit letters,
		// because glowing ones bloomed into mush against the bright dawn
		b.text("LET'S TALK", { size: 0.95, depth: 0.2, bevel: 0.03 }, '#fff1dc', { x: C.x - 0.6, y: 6.7, z: C.z - 2.4, ry: 0.3 });
		group.add(b.build(mats.solid), s.build(mats.smooth), gb.build(mats.glow));
		const glyphs = [['@', '#ffb14e', [2.3, 4.55, -1.0]], ['</>', '#5b9bff', [4.2, 2.3, -1.3]], ['CV', '#39d353', [3.9, 4.1, -3.3]]].map(([t, c, p]) => {
			const gbb = new Builder();
			gbb.text(String(t), { size: 0.8, depth: 0.22, bevel: 0.03 }, String(c), {});
			const m = gbb.build(mats.smooth);
			const [x, y, z] = /** @type {number[]} */ (p);
			m.position.set(x, y, z);
			group.add(m);
			return { m, y };
		});

		// glow halo around the big flame
		const halo = new THREE.Mesh(
			new THREE.PlaneGeometry(1, 1),
			new THREE.MeshBasicMaterial({
				map: canvasTexture(128, 128, (g) => {
					const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
					grd.addColorStop(0, 'rgba(255,190,120,0.9)');
					grd.addColorStop(1, 'rgba(255,120,60,0)');
					g.fillStyle = grd;
					g.fillRect(0, 0, 128, 128);
				}),
				transparent: true,
				depthWrite: false,
				blending: THREE.AdditiveBlending
			})
		);
		halo.position.set(C.x, 5.6, C.z);
		halo.scale.setScalar(2.2);
		halo.material.opacity = 0.32;
		group.add(halo);

		// embers
		const EN = 120;
		const ep = new Float32Array(EN * 3);
		const es = new Float32Array(EN);
		for (let i = 0; i < EN; i++) {
			const a = R() * TAU, r = R() * 6;
			ep.set([C.x + Math.cos(a) * r, 0.5, C.z + Math.sin(a) * r], i * 3);
			es[i] = R();
		}
		const eg = new THREE.BufferGeometry();
		eg.setAttribute('position', new THREE.BufferAttribute(ep, 3));
		eg.setAttribute('aSeed', new THREE.BufferAttribute(es, 1));
		const eu = { uTime: ctx.uTime };
		const embers = new THREE.Points(
			eg,
			new THREE.ShaderMaterial({
				uniforms: eu,
				transparent: true,
				depthWrite: false,
				blending: THREE.AdditiveBlending,
				vertexShader: /* glsl */ `
					attribute float aSeed;
					uniform float uTime;
					varying float vA;
					void main() {
						float k = fract(aSeed + uTime * 0.07);
						vec3 p = position;
						p.y += k * 9.0;
						p.x += sin(uTime * 0.5 + aSeed * 30.0) * 0.8 * k;
						vec4 mv = modelViewMatrix * vec4(p, 1.0);
						gl_Position = projectionMatrix * mv;
						gl_PointSize = 22.0 / -mv.z;
						vA = (1.0 - k) * smoothstep(0.0, 0.1, k);
					}`,
				fragmentShader: /* glsl */ `
					varying float vA;
					void main() {
						float d = length(gl_PointCoord - 0.5);
						float a = smoothstep(0.5, 0.0, d) * vA;
						gl_FragColor = vec4(vec3(2.2, 1.2, 0.5) * a, a);
					}`
			})
		);
		embers.frustumCulled = false;
		group.add(embers);

		const me = ctx.makeAvatar();
		me.root.position.set(2.4, 0.4, 1.6);
		me.root.rotation.y = 0.55;
		me.setPose('wave');
		group.add(me.root);

		return {
			group,
			/** @param {any} f */
			update(f) {
				const t = f.time;
				me.lookAt(f.camera.position);
				me.update(f.dt);
				glyphs.forEach((g, i) => {
					g.m.rotation.y = Math.sin(t * 0.6 + i) * 0.6;
					g.m.position.y = g.y + Math.sin(t * 1.1 + i * 2) * 0.18;
				});
				halo.quaternion.copy(f.camera.quaternion);
				halo.scale.setScalar(2.2 + Math.sin(t * 8) * 0.06);
			}
		};
	}
};
