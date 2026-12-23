// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// 00 · Prologue — an old stone house at night: rows of lamp niches, steps full of candles, and me on
// a small stage, holding a lit candle from the family business. When the page opens, the light
// passes outward from my hands. Six small tokens of the chapters ahead float around me. Scrolling
// pushes the camera into the flame — and the flame is where chapter 01 begins.

import * as THREE from 'three';
import { Builder, ease, lerp, clamp, TAU } from '../kit.js';
import { FlameField, dust, halo } from '../flame.js';

const NIGHT = {
	skyTop: '#020103', skyHorizon: '#0a0506', skyBottom: '#010101',
	fog: '#140a06', fogNear: 4, fogFar: 60,
	hemiSky: '#ffb070', hemiGround: '#20140e', hemi: 0,
	sun: '#ffdcb8', sunI: 2.3, sunDir: [-0.72, 0.62, 0.95], sunGlow: 0,
	stars: 0, bloom: 0.6, exposure: 1.32, rim: 0.35, env: 1.15, dof: 0.8, vignette: 0.42, contrast: 1.0, sat: 0.92, shadowFar: 9
};

// where the candle sits in my cupped hands (character space, from the 'hold' pose)
const HOLD = { x: 0, y: 1.2, z: 0.33 };

export default {
	id: 'prologue',
	origin: [0, 0, 0],
	span: 2.6,
	mirror: 0,
	probes: [{ u: 0, at: [0, 1.4, 0.9] }],
	shots: [
		{ u: 0, pos: [0, 1.42, 4.7], look: [0, 1.22, 0], fov: 32 },
		{ u: 0.75, pos: [0.18, 1.44, 4.15], look: [0, 1.25, 0], fov: 32 },
		{ u: 1.5, pos: [0.75, 1.42, 2.35], look: [0, 1.3, 0.2], fov: 36 },
		{ u: 2.15, pos: [0.14, 1.38, 1.02], look: [0, 1.34, 0.32], fov: 42 },
		{ u: 2.6, pos: [0, 1.37, 0.46], look: [0, 1.36, 0.25], fov: 52 }
	],
	stations: { hello: [0, 0.8] },
	flashes: [{ u: 2.6, w: 0.4, color: '#ffe7c2' }],
	atmosphere: [
		{ u: 0, ...NIGHT },
		{ u: 1.2, ...NIGHT },
		{ u: 2.6, ...NIGHT, bloom: 0.8, exposure: 1.1, dof: 0.8 }
	],

	/** @param {any} ctx */
	async build(ctx) {
		const { uTime } = ctx;
		const [set, bits] = await Promise.all([ctx.loadSet('prologue', { sun: false }), ctx.loadSet('tokens', { lm: false }), ctx.people('me')]);
		const group = new THREE.Group();
		group.add(set.group);
		const lamps = set.extras.flames, flames = new FlameField(lamps.length + 2, uTime);
		// each lamp lights up a little after its neighbour nearer to me
		const wave = lamps.map(([x, y, z, s]) => {
			flames.add(x, y, z, s);
			return Math.hypot(x, z * 0.7) * 0.3 + Math.random() * 0.35;
		});
		group.add(flames.mesh);
		for (const g of set.glows.ring ?? []) g.material.color.multiplyScalar(2.4);

		// me, holding the candle
		const me = ctx.person('me', { pose: 'hold' });
		me.root.position.set(0, 0.1, 0);
		group.add(me.root);
		// the candle rides on my chest bone, so it moves with my hands as I breathe
		const candle = new THREE.Group();
		const cb = new Builder();
		cb.cyl(0.024, 0.024, 0.1, 28, '#f27aa8', { y: 0.05 });
		cb.cyl(0.0245, 0.0245, 0.02, 28, '#f6f0e6', { y: 0.01 });
		cb.cyl(0.0225, 0.0245, 0.022, 28, '#f6f0e6', { y: 0.109 });
		cb.cyl(0.0011, 0.0013, 0.016, 6, '#1a110b', { y: 0.127 });
		const wax = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, emissive: new THREE.Color('#ff7a35'), emissiveIntensity: 0 });
		wax.onBeforeCompile = (sh) => {
			// light from the flame soaks into the wax and fades downward
			sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying float vWax;\nvoid main() {\nvWax = position.y;');
			sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'varying float vWax;\nvoid main() {').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb * vec3( 1.0, 0.42, 0.14 ) * exp( - ( 0.122 - vWax ) / 0.030 ) * 2.6;');
		};
		candle.add(cb.build(wax));
		const tip = new THREE.Object3D();
		tip.position.y = 0.131;
		candle.add(tip);
		const chestRest = me.J.chest;
		candle.position.set(HOLD.x - chestRest[0], HOLD.y - 0.03 - chestRest[1], HOLD.z - chestRest[2]);
		me.chest.add(candle);
		const flameI = flames.add(0, 0, 0, 0.07);

		// six tokens of the chapters ahead, orbiting slowly
		const tokens = ['candle', 'laptop', 'parcel', 'cap', 'trophy', 'branch'].map((name, i) => {
			const g = new THREE.Group(), o = bits.objects[name];
			o.position.set(0, 0, 0);
			o.rotation.set([0, 0.12, 0.2, 0.22, 0.06, 0][i], 0, [0.1, 0, -0.08, 0.1, -0.08, 0][i]);
			g.add(o);
			g.userData = { a: (i / 6) * TAU + 0.35, r: 1.08 + (i % 2) * 0.26, y: 0.95 + ((i * 0.37) % 1) * 1.05, spin: 0.32 + (i % 3) * 0.1 };
			group.add(g);
			return g;
		});
		const tokenFlame = flames.add(0, 0, 0, 0.05);

		const haze = halo('#ff9448', 7.5, 0.05);
		haze.position.set(0.6, 1.5, -2.6);
		group.add(haze);
		group.add(dust(ctx.mobile ? 160 : 340, [-5, 0.1, -4.5, 5, 4, 3.4], { color: '#ffc890', size: 0.011, opacity: 0.42, uTime }));

		const v = new THREE.Vector3();
		let born = -1, done = false;
		return {
			group,
			/** @param {any} f frame */
			update(f) {
				if (born < 0 && f.shown) born = f.time;
				const age = ctx.reduced ? 99 : born < 0 ? 0 : f.time - born;
				const m = ease(f.uL, 0.55, 1.9); // 0 → 1 as we push in toward the flame
				me.lookAt(f.camera.position);
				me.update(f.dt);

				// the light passes outward, lamp by lamp
				if (!done) {
					let lit = 0;
					wave.forEach((d, i) => {
						const k = clamp((age - 0.25 - d) / 0.45);
						lit += k;
						flames.light(i, k);
					});
					set.k = 0.16 + 0.84 * (lit / Math.max(1, wave.length));
					done = lit >= wave.length;
				}
				const flick = Math.sin(f.time * 9.1) * 0.5 + Math.sin(f.time * 14.3 + 1) * 0.3 + Math.sin(f.time * 23.7) * 0.2;
				set.uBake.value = set.bake * set.k * (1 + flick * 0.022);

				// the flame in my hands, and the light it throws on my face
				group.updateMatrixWorld();
				tip.getWorldPosition(v);
				group.worldToLocal(v);
				flames.set(flameI, v.x, v.y, v.z, 0.07 + m * 0.012);
				if (f.lights) {
					const l = f.lights[0];
					l.color.set('#ffb27c');
					l.decay = 2;
					l.distance = 6;
					l.intensity = 0.34 * (1 + flick * 0.09) * (1 + m * 0.3);
					tip.getWorldPosition(l.position);
					l.position.y += 0.05;
					l.position.z += 0.03;
				}

				// tokens: arrive after the loader lifts, orbit, then scatter as we dive in
				const arrive = ctx.reduced ? 1 : clamp(ease(age, 0.8, 2.8));
				tokens.forEach((t, i) => {
					const d = t.userData;
					const a = d.a + f.time * 0.16;
					const r = d.r * lerp(1.8, 1, arrive) * (1 + m * 1.6);
					t.position.set(0.18 + Math.sin(a) * r, d.y + Math.sin(f.time * 0.9 + i) * 0.05 + m * (i % 2 ? 0.6 : -0.4), Math.cos(a) * r * 0.8);
					// sway around the side that faces the visitor
					t.rotation.y = 0.12 * Math.sin(a) + 0.62 * Math.sin(f.time * d.spin + i * 1.7);
					t.scale.setScalar(Math.max(0.001, arrive * (1 - ease(m, 0.4, 1))));
					if (i === 0) {
						v.set(0.0015, 0.122, 0);
						t.updateMatrixWorld();
						t.children[0].localToWorld(v);
						group.worldToLocal(v);
						flames.set(tokenFlame, v.x, v.y, v.z, 0.075 * t.scale.x);
					}
				});
				haze.material.opacity = set.k;
			}
		};
	}
};
