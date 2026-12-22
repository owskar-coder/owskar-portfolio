// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// Candle flames: camera-facing quads with a flickering teardrop shader, instanced.
// One field per zone; bloom turns the HDR core into a real-looking glow.

import * as THREE from 'three';

const geo = new THREE.PlaneGeometry(1, 1.35);
geo.translate(0, 0.5, 0); // base of the quad near the wick

export class FlameField {
	/**
	 * @param {number} max
	 * @param {{value:number}} uTime shared time uniform
	 */
	constructor(max, uTime) {
		this.max = max;
		this.n = 0;
		this.seeds = new Float32Array(max);
		this.tints = new Float32Array(max);
		const g = geo.clone();
		g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(this.seeds, 1));
		g.setAttribute('aTint', new THREE.InstancedBufferAttribute(this.tints, 1));
		const material = new THREE.ShaderMaterial({
			uniforms: { uTime },
			transparent: true,
			depthWrite: false,
			blending: THREE.AdditiveBlending,
			vertexShader: /* glsl */ `
				attribute float aSeed;
				attribute float aTint;
				uniform float uTime;
				varying vec2 vUv;
				varying float vSeed;
				varying float vTint;
				void main() {
					vUv = uv;
					vSeed = aSeed;
					vTint = aTint;
					vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
					float s = length(instanceMatrix[0].xyz);
					float flick = 1.0 + 0.10 * sin(uTime * 13.0 + aSeed * 17.0) + 0.05 * sin(uTime * 29.0 + aSeed * 5.0);
					vec2 off = position.xy * s;
					off.y *= flick;
					c.xy += off;
					gl_Position = projectionMatrix * c;
				}`,
			fragmentShader: /* glsl */ `
				uniform float uTime;
				varying vec2 vUv;
				varying float vSeed;
				varying float vTint;
				void main() {
					// quad spans local y [-0.175, 1.175]; the flame body is y [0, 0.95], half-width ~0.2
					vec2 p = vec2((vUv.x - 0.5) * 3.33, (vUv.y * 1.35 - 0.175) / 0.95);
					float t = uTime * 9.0 + vSeed * 31.0;
					p.x += (sin(t + p.y * 5.0) * 0.09 + sin(t * 1.7 + p.y * 9.0) * 0.04) * p.y;
					float y = clamp(p.y, 0.0, 1.0);
					float w = 1.9 * pow(y, 0.55) * pow(1.0 - y, 1.15) + 1e-4;
					float d = abs(p.x) / w;
					float inside = step(0.0, p.y) * step(p.y, 1.0);
					float body = smoothstep(1.0, 0.5, d) * smoothstep(0.0, 0.07, y) * inside;
					float core = smoothstep(0.6, 0.0, d) * smoothstep(0.66, 0.1, y) * inside;
					vec3 warm = mix(vec3(2.8, 0.9, 0.2), vec3(4.4, 3.5, 2.2), core);
					vec3 cool = mix(vec3(0.3, 0.9, 2.8), vec3(2.6, 3.6, 4.4), core);
					vec3 col = mix(warm, cool, vTint) * body;
					col += vec3(0.25, 0.45, 1.8) * smoothstep(0.16, 0.0, y) * smoothstep(0.9, 0.2, d) * inside * (1.0 - vTint);
					// soft halo around the flame
					vec2 q = (vUv - vec2(0.5, 0.36)) * vec2(1.0, 0.85);
					float halo = exp(-dot(q, q) * 22.0) * 0.32;
					col += mix(vec3(1.6, 0.75, 0.3), vec3(0.4, 0.8, 1.6), vTint) * halo;
					// colour already carries coverage; additive blending adds it as-is
					gl_FragColor = vec4(col, 1.0);
				}`
		});
		this.mesh = new THREE.InstancedMesh(g, material, max);
		this.mesh.count = 0;
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = 5;
		this._m = new THREE.Matrix4();
	}

	/**
	 * @param {number} x @param {number} y @param {number} z
	 * @param {number} [s] flame height in world units
	 * @param {number} [tint] 0 warm candle → 1 cool/blue
	 */
	add(x, y, z, s = 0.2, tint = 0) {
		if (this.n >= this.max) return -1;
		const i = this.n++;
		this._m.makeScale(s, s, s).setPosition(x, y, z);
		this.mesh.setMatrixAt(i, this._m);
		this.seeds[i] = Math.random() * 10;
		this.tints[i] = tint;
		this.mesh.count = this.n;
		this.mesh.instanceMatrix.needsUpdate = true;
		/** @type {THREE.InstancedBufferAttribute} */ (this.mesh.geometry.getAttribute('aSeed')).needsUpdate = true;
		/** @type {THREE.InstancedBufferAttribute} */ (this.mesh.geometry.getAttribute('aTint')).needsUpdate = true;
		return i;
	}

	/** move / rescale an existing flame (e.g. one riding on a moving object) */
	set(i, x, y, z, s) {
		this._m.makeScale(s, s, s).setPosition(x, y, z);
		this.mesh.setMatrixAt(i, this._m);
		this.mesh.instanceMatrix.needsUpdate = true;
	}
}
