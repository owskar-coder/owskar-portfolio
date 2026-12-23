// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// 07 · The Next Chapter — a hilltop at dawn. One big candle, six small ones in the colours of the
// six chapters, clay lamps, ridges in the mist. The story ends where it began: a flame.

import * as THREE from 'three';
import { rng, TAU } from '../kit.js';
import { FlameField, halo, dust } from '../flame.js';
import { cloudSea, puffs } from '../clouds.js';

const SUN = [-0.86, 0.3, 0.1];
const DAWN = {
	skyTop: '#2e2a6b', skyHorizon: '#ffb27a', skyBottom: '#c98f7c',
	sky: 'dawn', skyGain: 0.62, skyTint: '#ffd9c4', fog: '#d9a48e', fogNear: 30, fogFar: 620, fogSun: 0.5,
	hemi: 0, sun: '#ffc48c', sunI: 3, sunDir: SUN, sunGlow: 0.35,
	stars: 0.1, bloom: 0.45, exposure: 1.3, contrast: 1.06, rim: 0.45, env: 1, dof: 0.1, vignette: 0.28, sat: 1.12, shadowFar: 40
};

export default {
	id: 'epilogue',
	origin: [600, 0, -600],
	span: 2.3,
	card: [0.15, 0.95],
	probes: [{ u: 0, at: [2.6, 2.4, 3.4] }],
	stations: { contact: [1.0, 2.35] },
	shots: [
		{ u: 0, pos: [3, 30, 26], look: [0, 2, -2], fov: 50, cut: true },
		{ u: 0.6, pos: [6.6, 4.6, 13.6], look: [0, 3.2, -1.4], fov: 46 },
		{ u: 1.0, pos: [5.5, 2.3, 8.6], look: [-0.2, 3.25, -2.4], fov: 46, focus: 7.4 },
		{ u: 2.3, pos: [5.0, 2.2, 7.7], look: [-0.2, 3.25, -2.4], fov: 46, focus: 6.6 }
	],
	atmosphere: [{ u: 0, ...DAWN, fogNear: 14, fogFar: 260, dof: 0 }, { u: 0.7, ...DAWN }, { u: 2.3, ...DAWN }],

	/** @param {any} ctx */
	async build(ctx) {
		const { uTime } = ctx;
		const [hill] = await Promise.all([ctx.loadSet('hill', { props: true }), ctx.people('me')]);
		const group = new THREE.Group(), X = hill.extras, R = rng(91);
		group.add(hill.group);
		const flames = new FlameField(X.flames.length + 2, uTime);
		for (const [x, y, z, s] of X.flames) flames.add(x, y, z, s);
		group.add(flames.mesh);
		for (const [x, y, z, s] of X.flames) {
			if (s < 0.1) continue;
			const h = halo('#ffb070', s > 0.5 ? 5.5 : 1.5, s > 0.5 ? 0.35 : 0.3);
			h.position.set(x, y + s * 0.6, z);
			group.add(h);
		}

		// mist in the valleys
		const sea = cloudSea({ y: -17, depth: 9, light: '#ffe2c8', shade: '#a98596', haze: '#e2b09a', sun: SUN, uTime, far: 560, scale: 0.016, cover: 0.3 });
		const list = Array.from({ length: 22 }, () => {
			const a = Math.PI + (R() - 0.5) * 3.4, r = 58 + R() * 120;
			return [Math.sin(a) * r, -13 + R() * 6, Math.cos(a) * r, 26 + R() * 34];
		}).sort((a, b) => a[2] - b[2]);
		group.add(sea, puffs(list, { light: '#ffe9d6', shade: '#b48f9c', uTime, opacity: 0.6 }));
		group.add(dust(ctx.mobile ? 60 : 160, [-7, 0.5, -7, 7, 6, 7], { color: '#ffc487', size: 0.014, uTime }));

		// embers rising from the big candle
		const EN = 90, ep = new Float32Array(EN * 3), es = new Float32Array(EN);
		for (let i = 0; i < EN; i++) {
			const a = R() * TAU, r = R() * 0.5;
			ep.set([Math.cos(a) * r, 5.0, -2.5 + Math.sin(a) * r], i * 3);
			es[i] = R();
		}
		const eg = new THREE.BufferGeometry();
		eg.setAttribute('position', new THREE.BufferAttribute(ep, 3));
		eg.setAttribute('aSeed', new THREE.BufferAttribute(es, 1));
		const embers = new THREE.Points(eg, new THREE.ShaderMaterial({
			uniforms: { uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
			vertexShader: 'attribute float aSeed; uniform float uTime; varying float vA; void main() { float k = fract( aSeed + uTime * 0.06 ); vec3 p = position; p.y += k * 7.0; p.x += sin( uTime * 0.5 + aSeed * 30.0 ) * 1.4 * k + k * 1.2; p.z += cos( uTime * 0.4 + aSeed * 50.0 ) * k; vec4 v = modelViewMatrix * vec4( p, 1.0 ); gl_Position = projectionMatrix * v; gl_PointSize = 34.0 / - v.z; vA = ( 1.0 - k ) * smoothstep( 0.0, 0.1, k ); }',
			fragmentShader: 'varying float vA; void main() { float d = length( gl_PointCoord - 0.5 ); gl_FragColor = vec4( vec3( 6.0, 2.6, 0.8 ) * smoothstep( 0.5, 0.0, d ) * vA, 1.0 ); }'
		}));
		embers.frustumCulled = false;
		group.add(embers);

		// contact signs float beside me
		const signs = [['at', [3.0, 3.55, 0.2]], ['code', [4.25, 2.75, -0.4]], ['cv', [4.0, 4.3, -1.6]]].map(([n, p]) => {
			const o = hill.objects[n];
			o.position.set(...p);
			group.add(o);
			return { o, y: p[1] };
		});

		const me = ctx.person('me', { pose: 'wave' });
		me.root.position.set(2.3, 0.4, 2.3);
		me.root.rotation.y = 0.5;
		group.add(me.root);

		return {
			group,
			/** @param {any} f */
			update(f) {
				const t = f.time;
				me.lookAt(f.camera.position);
				me.update(f.dt);
				if (f.lights) {
					const [a, b] = f.lights, k = 1 + 0.05 * Math.sin(t * 9) + 0.04 * Math.sin(t * 13.7);
					a.color.set('#ff9a4a');
					a.intensity = 34 * k;
					a.position.set(0, 5.7, -2.5).add(group.position);
					b.color.set('#ffc79a');
					b.intensity = 5;
					b.position.set(3.8, 2.6, 5.0).add(group.position);
					a.decay = b.decay = 2;
					a.distance = 16;
					b.distance = 6;
				}
				signs.forEach((s, i) => {
					s.o.rotation.y = 0.45 + Math.sin(t * 0.6 + i) * 0.45;
					s.o.position.y = s.y + Math.sin(t * 1.1 + i * 2) * 0.09;
				});
			}
		};
	}
};
