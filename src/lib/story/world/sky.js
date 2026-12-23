// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// The sky: a photographed one (HDR, stored in a square-root curve) over a painted gradient, with sun
// glow, haze at the horizon and stars. Everything follows the camera.

import * as THREE from 'three';
import { rng } from './kit.js';
import { loadTexture } from './assets.js';

/** k: brightness of white in each sky file; sun: where its sun (or moon) sits, as a fraction of the panorama's width */
const SKIES = { dusk: { k: 8, sun: 0.6008 }, day: { k: 8, sun: 0.5949 }, dawn: { k: 8, sun: 0.5965 }, night: { k: 4, sun: 0.5987 }, evening: { k: 8, sun: 0.5994 } };

export function createSky() {
	const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
	black.needsUpdate = true;
	const uniforms = {
		uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uBottom: { value: new THREE.Color() },
		uSun: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunGlow: { value: 0 },
		tSky: { value: black }, uSkyK: { value: 0 }, uSkyGain: { value: 1 }, uSkyRot: { value: 0 }, uSkyTint: { value: new THREE.Color(1, 1, 1) }, uFog: { value: new THREE.Color() }
	};
	const dome = new THREE.Mesh(
		new THREE.SphereGeometry(520, 48, 32),
		new THREE.ShaderMaterial({
			uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
			vertexShader: /* glsl */ `
				varying vec3 vDir;
				void main() {
					vDir = position;
					vec4 p = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
					gl_Position = p.xyww;
				}`,
			fragmentShader: /* glsl */ `
				uniform vec3 uTop, uHorizon, uBottom, uSun, uSunDir, uFog, uSkyTint;
				uniform float uSunGlow, uSkyK, uSkyGain, uSkyRot;
				uniform sampler2D tSky;
				varying vec3 vDir;
				void main() {
					vec3 d = normalize( vDir );
					float h = d.y;
					vec3 col = h > 0.0 ? mix( uHorizon, uTop, pow( smoothstep( 0.0, 0.7, h ), 0.75 ) ) : mix( uHorizon, uBottom, smoothstep( 0.0, -0.3, h ) );
					if ( uSkyK > 0.001 ) {
						// the file holds the upper sky and a little below the horizon
						vec2 uv = vec2( fract( atan( d.z, d.x ) / 6.2831853 + uSkyRot ), ( 1.5707963 - asin( clamp( h, -1.0, 1.0 ) ) ) / 1.7453293 );
						vec3 s = textureLod( tSky, vec2( uv.x, min( uv.y, 0.995 ) ), 0.0 ).rgb;
						col = mix( col, s * s * uSkyGain * uSkyTint, uSkyK );
						col = mix( col, uFog, smoothstep( 0.07, -0.03, h ) * uSkyK );
					}
					float s = max( dot( d, uSunDir ), 0.0 );
					col += uSun * ( pow( s, 1800.0 ) * 9.0 + pow( s, 60.0 ) * 0.35 + pow( s, 6.0 ) * 0.14 ) * uSunGlow;
					gl_FragColor = vec4( col, 1.0 );
				}`
		})
	);
	dome.renderOrder = -10;
	dome.frustumCulled = false;

	const N = 2200, r = rng(42), pos = new Float32Array(N * 3), size = new Float32Array(N * 2);
	for (let i = 0; i < N; i++) {
		const u = r() * 2 - 1, a = r() * Math.PI * 2, y = Math.abs(u) * 0.95 + 0.05, rr = Math.sqrt(1 - y * y);
		pos.set([Math.cos(a) * rr * 480, y * 480, Math.sin(a) * rr * 480], i * 3);
		size.set([0.6 + Math.pow(r(), 4) * 2.4, r()], i * 2);
	}
	const sg = new THREE.BufferGeometry();
	sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
	sg.setAttribute('aSize', new THREE.BufferAttribute(size, 2));
	const starU = { uOpacity: { value: 0 }, uTime: { value: 0 }, uPR: { value: 1 } };
	const stars = new THREE.Points(
		sg,
		new THREE.ShaderMaterial({
			uniforms: starU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
			vertexShader: /* glsl */ `
				attribute vec2 aSize;
				uniform float uTime, uPR;
				varying float vTw, vC;
				void main() {
					vTw = ( 0.7 + 0.3 * sin( uTime * ( 0.6 + aSize.x ) + position.x * 0.07 ) ) * smoothstep( 0.03, 0.3, normalize( position ).y );
					vC = aSize.y;
					vec4 p = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
					gl_Position = p.xyww;
					gl_PointSize = max( 1.6, aSize.x * uPR * 1.5 );
				}`,
			fragmentShader: /* glsl */ `
				uniform float uOpacity;
				varying float vTw, vC;
				void main() {
					float d = length( gl_PointCoord - 0.5 );
					gl_FragColor = vec4( mix( vec3( 1.0, 0.86, 0.7 ), vec3( 0.75, 0.86, 1.0 ), vC ) * smoothstep( 0.5, 0.0, d ) * uOpacity * vTw * 1.5, 1.0 );
				}`
		})
	);
	stars.renderOrder = -9;
	stars.frustumCulled = false;
	const group = new THREE.Group();
	group.add(dome, stars);
	const ready = {};
	let cur = null;
	return {
		group, starU,
		/** fetch a sky before it is needed */
		async load(name) {
			if (!name || ready[name]) return;
			const t = await loadTexture(`sky/${name}.webp`, { srgb: true, mips: false, full: true });
			t.wrapS = THREE.RepeatWrapping;
			t.needsUpdate = true;
			ready[name] = t;
		},
		/** @param {any} a atmosphere state */
		apply(a, time) {
			const q = uniforms;
			q.uTop.value.copy(a.skyTop);
			q.uHorizon.value.copy(a.skyHorizon);
			q.uBottom.value.copy(a.skyBottom);
			q.uFog.value.copy(a.fog);
			q.uSun.value.copy(a.sun);
			q.uSunDir.value.copy(a.skyDir);
			q.uSkyTint.value.copy(a.skyTint);
			q.uSunGlow.value = a.sunGlow;
			const t = ready[a.sky];
			if (t && cur !== a.sky) {
				q.tSky.value = t;
				cur = a.sky;
			}
			q.uSkyK.value = t ? a.skyK : 0;
			const s = SKIES[a.sky] ?? { k: 8, sun: 0 };
			q.uSkyGain.value = a.skyGain * s.k;
			// turn the picture until its sun stands where the light comes from
			q.uSkyRot.value = s.sun - Math.atan2(a.skyDir.z, a.skyDir.x) / (Math.PI * 2) + a.skyRot;
			starU.uOpacity.value = a.stars;
			starU.uTime.value = time;
			stars.visible = a.stars > 0.01;
		}
	};
}
