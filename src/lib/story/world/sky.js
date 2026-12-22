// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// Gradient sky dome with a sun glow, plus a star field. Both follow the camera.

import * as THREE from 'three';
import { rng } from './kit.js';

export function createSky() {
	const uniforms = {
		uTop: { value: new THREE.Color() },
		uHorizon: { value: new THREE.Color() },
		uBottom: { value: new THREE.Color() },
		uSun: { value: new THREE.Color() },
		uSunDir: { value: new THREE.Vector3(0, 1, 0) },
		uSunGlow: { value: 0 }
	};
	const dome = new THREE.Mesh(
		new THREE.SphereGeometry(520, 32, 20),
		new THREE.ShaderMaterial({
			uniforms,
			side: THREE.BackSide,
			depthWrite: false,
			fog: false,
			vertexShader: /* glsl */ `
				varying vec3 vDir;
				void main() {
					vDir = normalize(position);
					vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
					gl_Position = p.xyww;
				}`,
			fragmentShader: /* glsl */ `
				uniform vec3 uTop, uHorizon, uBottom, uSun, uSunDir;
				uniform float uSunGlow;
				varying vec3 vDir;
				void main() {
					vec3 d = normalize(vDir);
					float h = d.y;
					vec3 col = h > 0.0
						? mix(uHorizon, uTop, pow(smoothstep(0.0, 0.7, h), 0.75))
						: mix(uHorizon, uBottom, smoothstep(0.0, -0.3, h));
					float s = max(dot(d, normalize(uSunDir)), 0.0);
					col += uSun * (pow(s, 900.0) * 3.5 + pow(s, 24.0) * 0.45 + pow(s, 4.0) * 0.16) * uSunGlow;
					gl_FragColor = vec4(col, 1.0);
					#include <tonemapping_fragment>
					#include <colorspace_fragment>
				}`
		})
	);
	dome.renderOrder = -10;
	dome.frustumCulled = false;

	// stars
	const N = 1600;
	const r = rng(42);
	const pos = new Float32Array(N * 3);
	const size = new Float32Array(N);
	for (let i = 0; i < N; i++) {
		const u = r() * 2 - 1;
		const a = r() * Math.PI * 2;
		const y = Math.abs(u) * 0.95 + 0.05; // upper hemisphere mostly
		const rr = Math.sqrt(1 - y * y);
		pos[i * 3] = Math.cos(a) * rr * 480;
		pos[i * 3 + 1] = y * 480;
		pos[i * 3 + 2] = Math.sin(a) * rr * 480;
		size[i] = 0.6 + Math.pow(r(), 3) * 2.6;
	}
	const sg = new THREE.BufferGeometry();
	sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
	sg.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
	const starU = { uOpacity: { value: 0 }, uTime: { value: 0 }, uPR: { value: 1 } };
	const stars = new THREE.Points(
		sg,
		new THREE.ShaderMaterial({
			uniforms: starU,
			transparent: true,
			depthWrite: false,
			blending: THREE.AdditiveBlending,
			fog: false,
			vertexShader: /* glsl */ `
				attribute float aSize;
				uniform float uTime, uPR;
				varying float vTw;
				void main() {
					vTw = 0.65 + 0.35 * sin(uTime * (0.6 + aSize) + position.x * 0.07);
					vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
					gl_Position = p.xyww;
					gl_PointSize = aSize * uPR * 1.4;
				}`,
			fragmentShader: /* glsl */ `
				uniform float uOpacity;
				varying float vTw;
				void main() {
					float d = length(gl_PointCoord - 0.5);
					float a = smoothstep(0.5, 0.0, d) * uOpacity * vTw;
					gl_FragColor = vec4(vec3(1.0, 0.96, 0.9) * a * 1.6, a);
				}`
		})
	);
	stars.renderOrder = -9;
	stars.frustumCulled = false;

	const group = new THREE.Group();
	group.add(dome, stars);

	return {
		group,
		uniforms,
		starU,
		/** @param {any} a atmosphere state */
		apply(a, time) {
			uniforms.uTop.value.copy(a.skyTop);
			uniforms.uHorizon.value.copy(a.skyHorizon);
			uniforms.uBottom.value.copy(a.skyBottom);
			uniforms.uSun.value.copy(a.sun);
			uniforms.uSunDir.value.copy(a.sunDir);
			uniforms.uSunGlow.value = a.sunGlow;
			starU.uOpacity.value = a.stars;
			starU.uTime.value = time;
			stars.visible = a.stars > 0.01;
		}
	};
}
