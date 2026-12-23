// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// Fire, dust, steam and haze: everything that glows in the air.

import * as THREE from 'three';
import { rng } from './kit.js';

const quad = new THREE.PlaneGeometry(1, 1.35);
quad.translate(0, 0.5, 0); // base of the quad near the wick

/** Candle flames: camera-facing, instanced. HDR on purpose: the bloom turns them into light. */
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
		this.power = new Float32Array(max).fill(1);
		const g = quad.clone();
		g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(this.seeds, 1));
		g.setAttribute('aTint', new THREE.InstancedBufferAttribute(this.tints, 1));
		g.setAttribute('aPower', new THREE.InstancedBufferAttribute(this.power, 1).setUsage(THREE.DynamicDrawUsage));
		this.uniforms = { uTime, uGain: { value: 1 } };
		const material = new THREE.ShaderMaterial({
			uniforms: this.uniforms,
			transparent: true,
			depthWrite: false,
			blending: THREE.CustomBlending,
			blendSrc: THREE.OneFactor,
			blendDst: THREE.OneMinusSrcAlphaFactor,
			vertexShader: /* glsl */ `
				attribute float aSeed, aTint, aPower;
				uniform float uTime;
				varying vec2 vUv;
				varying float vSeed, vTint, vPower;
				void main() {
					vUv = uv;
					vSeed = aSeed;
					vTint = aTint;
					vPower = aPower;
					vec4 c = modelViewMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );
					float s = length( instanceMatrix[0].xyz ) * smoothstep( 0.0, 0.6, aPower );
					float flick = 1.0 + 0.07 * sin( uTime * 11.0 + aSeed * 17.0 ) + 0.05 * sin( uTime * 23.0 + aSeed * 5.0 );
					vec2 off = position.xy * s;
					off.y *= flick;
					c.xy += off;
					c.z += s * 0.12;
					gl_Position = projectionMatrix * c;
				}`,
			fragmentShader: /* glsl */ `
				uniform float uTime, uGain;
				varying vec2 vUv;
				varying float vSeed, vTint, vPower;
				float n1( float x ) { float i = floor( x ), f = fract( x ); f = f * f * ( 3.0 - 2.0 * f ); return mix( fract( sin( i * 91.7 ) * 437.5 ), fract( sin( ( i + 1.0 ) * 91.7 ) * 437.5 ), f ); }
				void main() {
					// the quad spans local y [-0.175, 1.175]; the flame body is y [0, 0.97]
					vec2 p = vec2( ( vUv.x - 0.5 ) * 1.0, ( vUv.y * 1.35 - 0.175 ) / 0.97 );
					float t = uTime * 5.0 + vSeed * 31.0, y = clamp( p.y, 0.0, 1.0 );
					p.x += ( ( n1( t * 0.7 ) - 0.5 ) * 0.16 + sin( t * 2.3 + y * 6.0 ) * 0.022 ) * y * y;
					float w = 0.47 * pow( y, 0.52 ) * pow( 1.0 - y, 1.02 ) + 1e-4;
					float d = abs( p.x ) / w, inside = step( 0.0, p.y ) * step( p.y, 1.0 );
					float edge = smoothstep( 1.0, 0.45, d ) * inside * smoothstep( 1.0, 0.86, y );
					// blue skirt, dim cone around the wick, bright luminous zone, orange shoulders and tip
					float lum = smoothstep( 0.06, 0.40, y ) * ( 1.0 - 0.55 * smoothstep( 0.55, 1.0, y ) );
					float cone = smoothstep( 0.9, 0.0, length( vec2( p.x / 0.075, ( y - 0.12 ) / 0.17 ) ) );
					float hot = smoothstep( 1.05, 0.05, d ) * lum;
					vec3 warm = mix( vec3( 5.2, 1.35, 0.16 ), vec3( 11.0, 6.4, 2.3 ), hot );
					vec3 cool = mix( vec3( 0.4, 1.6, 6.0 ), vec3( 4.0, 7.5, 11.0 ), hot );
					vec3 col = mix( warm, cool, vTint ) * edge * ( 0.12 + 0.95 * lum ) * ( 1.0 - 0.72 * cone );
					float skirt = smoothstep( 0.0, 0.05, y ) * smoothstep( 0.34, 0.08, y ) * smoothstep( 1.0, 0.72, d ) * smoothstep( 0.2, 0.9, d + 0.35 ) * inside;
					col += vec3( 0.10, 0.28, 1.5 ) * skirt * ( 1.0 - vTint );
					// the air right around it
					vec2 q = ( vUv - vec2( 0.5, 0.42 ) ) * vec2( 1.0, 0.9 );
					float halo = exp( - dot( q, q ) * 26.0 ) * 0.30 * smoothstep( 0.5, 0.2, length( q ) );
					col += mix( vec3( 1.5, 0.62, 0.20 ), vec3( 0.4, 0.8, 1.6 ), vTint ) * halo;
					col *= uGain * min( vPower, 1.0 );
					gl_FragColor = vec4( col, edge * lum * 0.8 * min( vPower, 1.0 ) );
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
		this.seeds[i] = (i * 0.6180339) % 1 * 10;
		this.tints[i] = tint;
		this.mesh.count = this.n;
		this.mesh.instanceMatrix.needsUpdate = true;
		this.mesh.geometry.getAttribute('aSeed').needsUpdate = true;
		this.mesh.geometry.getAttribute('aTint').needsUpdate = true;
		return i;
	}

	/** move / rescale an existing flame (e.g. one riding on a moving object) */
	set(i, x, y, z, s) {
		this._m.makeScale(s, s, s).setPosition(x, y, z);
		this.mesh.setMatrixAt(i, this._m);
		this.mesh.instanceMatrix.needsUpdate = true;
	}

	/** 0 = out, 1 = burning */
	light(i, k) {
		if (Math.abs(this.power[i] - k) < 1e-3) return;
		this.power[i] = k;
		this.mesh.geometry.getAttribute('aPower').needsUpdate = true;
	}
}

/** soft motes drifting through the light */
export function dust(n, [x0, y0, z0, x1, y1, z1], { color = '#ffcf9a', size = 0.012, opacity = 0.5, uTime, seed = 5, speed = 0.06 }) {
	const r = rng(seed), p = new Float32Array(n * 3), a = new Float32Array(n * 2);
	for (let i = 0; i < n; i++) {
		p.set([x0 + r() * (x1 - x0), y0 + r() * (y1 - y0), z0 + r() * (z1 - z0)], i * 3);
		a.set([r(), 0.4 + r() * r() * 1.6], i * 2);
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.BufferAttribute(p, 3));
	g.setAttribute('aR', new THREE.BufferAttribute(a, 2));
	const m = new THREE.ShaderMaterial({
		uniforms: { uTime, uColor: { value: new THREE.Color(color) }, uSize: { value: size }, uOp: { value: opacity }, uH: { value: 720 }, uBox: { value: new THREE.Vector2(y0, y1) }, uSp: { value: speed } },
		transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
		vertexShader: /* glsl */ `
			attribute vec2 aR; uniform float uTime, uSize, uH, uSp; uniform vec2 uBox; varying float vA;
			void main() {
				float t = uTime + aR.x * 100.0;
				vec3 q = position + vec3( sin( t * 0.21 + aR.x * 40.0 ), 0.0, cos( t * 0.17 + aR.x * 70.0 ) ) * 0.22;
				q.y = uBox.x + mod( q.y - uBox.x + uTime * uSp * aR.y, uBox.y - uBox.x );
				vec4 v = modelViewMatrix * vec4( q, 1.0 );
				gl_Position = projectionMatrix * v;
				float px = uSize * aR.y * uH * projectionMatrix[1][1] * 0.5 / max( 0.2, - v.z );
				gl_PointSize = clamp( px, 1.4, 26.0 );
				float e = min( smoothstep( uBox.x, uBox.x + 0.4, q.y ), smoothstep( uBox.y, uBox.y - 0.6, q.y ) );
				vA = ( 0.55 + 0.45 * sin( t * 1.3 + aR.x * 60.0 ) ) * min( 1.0, px / 1.4 ) * e * smoothstep( 0.25, 1.0, - v.z );
			}`,
		fragmentShader: /* glsl */ `
			uniform vec3 uColor; uniform float uOp; varying float vA;
			void main() { float d = length( gl_PointCoord - 0.5 ); gl_FragColor = vec4( uColor * smoothstep( 0.5, 0.0, d ) * uOp * vA, 1.0 ); }`
	});
	const o = new THREE.Points(g, m);
	o.frustumCulled = false;
	o.renderOrder = 6;
	return o;
}

let glowTex;
/** a soft round glow in the air (lamps, haze behind a person) */
export function halo(color = '#ffb070', size = 1, power = 1, { fog = true } = {}) {
	if (!glowTex) {
		const S = 128, d = new Uint8Array(S * S * 4);
		for (let y = 0; y < S; y++)
			for (let x = 0; x < S; x++) {
				const q = Math.hypot(x - 63.5, y - 63.5) / 64, k = Math.max(0, 1 - q), v = Math.min(1, (0.72 * Math.exp(-q * q * 7) + 0.28 * Math.exp(-q * q * 60)) * Math.min(1, k * 3));
				d.set([255 * v, 255 * v, 255 * v, 255], (y * S + x) * 4);
			}
		glowTex = new THREE.DataTexture(d, S, S);
		glowTex.magFilter = glowTex.minFilter = THREE.LinearFilter;
		glowTex.needsUpdate = true;
	}
	const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(color).multiplyScalar(power), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog }));
	s.scale.setScalar(size);
	s.renderOrder = 4;
	return s;
}

/** a visible shaft of light from a to b, soft at its edges and full of drifting dust */
export function beam(a, b, r0, r1, color, power, uTime, { noise = 0.5, seg = 32 } = {}) {
	const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B);
	const g = new THREE.CylinderGeometry(r0, r1, L, seg, 1, true);
	g.translate(0, -L / 2, 0);
	const m = new THREE.ShaderMaterial({
		uniforms: { uTime, uColor: { value: new THREE.Color(color) }, uP: { value: power }, uN: { value: noise } },
		transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
		vertexShader: /* glsl */ `
			varying vec3 vN, vV, vW; varying float vK;
			void main() { vK = uv.y; vec4 w = modelMatrix * vec4( position, 1.0 ); vW = w.xyz; vec4 v = viewMatrix * w; vV = - v.xyz; vN = normalize( normalMatrix * normal ); gl_Position = projectionMatrix * v; }`,
		fragmentShader: /* glsl */ `
			uniform vec3 uColor; uniform float uTime, uP, uN; varying vec3 vN, vV, vW; varying float vK;
			float h( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
			float ns( vec3 x ) { vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( mix( h( i ), h( i + vec3( 1, 0, 0 ) ), f.x ), mix( h( i + vec3( 0, 1, 0 ) ), h( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( h( i + vec3( 0, 0, 1 ) ), h( i + vec3( 1, 0, 1 ) ), f.x ), mix( h( i + vec3( 0, 1, 1 ) ), h( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
			void main() {
				float e = abs( dot( normalize( vN ), normalize( vV ) ) );
				float k = pow( e, 2.6 ) * pow( max( vK, 0.0 ), 1.35 ) * smoothstep( 0.0, 0.12, 1.0 - vK + 0.06 );
				float n = mix( 1.0, ns( vW * 1.6 + vec3( 0.0, - uTime * 0.12, uTime * 0.05 ) ) * 1.5, uN );
				gl_FragColor = vec4( uColor * uP * k * n * smoothstep( 0.3, 2.5, length( vV ) ), 1.0 );
			}`
	});
	const o = new THREE.Mesh(g, m);
	o.position.copy(A);
	o.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), B.sub(A).normalize());
	o.renderOrder = 7;
	return o;
}

/** steam or smoke: a few soft puffs that rise, turn and thin out */
export function steam(n, { color = '#ffffff', opacity = 0.16, r0 = 0.05, r1 = 0.4, h = 1.2, spread = 0.1, speed = 0.25, uTime, seed = 9 }) {
	const r = rng(seed), g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1), a = new Float32Array(n * 4);
	g.index = b.index;
	g.attributes.position = b.attributes.position;
	g.attributes.uv = b.attributes.uv;
	for (let i = 0; i < n; i++) a.set([i / n + r() * 0.05, r(), (r() - 0.5) * 2, (r() - 0.5) * 2], i * 4);
	g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4));
	g.instanceCount = n;
	const m = new THREE.ShaderMaterial({
		uniforms: { uTime, uColor: { value: new THREE.Color(color) }, uOp: { value: opacity }, uR: { value: new THREE.Vector4(r0, r1, h, spread) }, uSp: { value: speed } },
		transparent: true, depthWrite: false,
		vertexShader: /* glsl */ `
			attribute vec4 aS; uniform float uTime, uSp; uniform vec4 uR; varying vec2 vUv; varying float vA, vS;
			void main() {
				float k = fract( aS.x + uTime * uSp );
				vec3 c = vec3( aS.z, 0.0, aS.w ) * uR.w * ( 0.4 + k ) + vec3( sin( uTime * 0.7 + aS.y * 20.0 ) * 0.10 * k, k * uR.z, 0.0 );
				float s = mix( uR.x, uR.y, k ), an = aS.y * 6.28 + uTime * 0.15 * ( aS.y - 0.5 );
				vec4 v = modelViewMatrix * vec4( c, 1.0 );
				vec2 q = mat2( cos( an ), - sin( an ), sin( an ), cos( an ) ) * position.xy;
				v.xy += q * s * 2.0;
				vUv = uv; vS = aS.y; vA = smoothstep( 0.0, 0.15, k ) * pow( 1.0 - k, 1.4 );
				gl_Position = projectionMatrix * v;
			}`,
		fragmentShader: /* glsl */ `
			uniform vec3 uColor; uniform float uOp; varying vec2 vUv; varying float vA, vS;
			float h( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5 ); }
			float ns( vec2 x ) { vec2 i = floor( x ), f = fract( x ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + vec2( 1, 1 ) ), f.x ), f.y ); }
			void main() {
				vec2 q = vUv * 2.0 - 1.0; float d = length( q );
				float n = ns( vUv * 3.0 + vS * 17.0 ) * 0.6 + ns( vUv * 7.0 + vS * 31.0 ) * 0.4;
				gl_FragColor = vec4( uColor, smoothstep( 1.0, 0.1, d + ( n - 0.5 ) * 0.7 ) * vA * uOp );
			}`
	});
	const o = new THREE.Mesh(g, m);
	o.frustumCulled = false;
	o.renderOrder = 6;
	return o;
}

/**
 * Small lights that travel: traffic far away, seen as points.
 * @param {number[][][]} lanes each [[x,y,z],[x,y,z], colour]
 */
export function flow(lanes, per, { uTime, size = 0.5, speed = 11, power = 5, seed = 3 }) {
	const r = rng(seed), n = lanes.length * per, a = new Float32Array(n * 3), b = new Float32Array(n * 3), c = new Float32Array(n * 3), s = new Float32Array(n * 2), k = new THREE.Color();
	lanes.forEach(([p, q, col], i) => {
		k.set(col);
		const len = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
		for (let j = 0; j < per; j++) {
			const o = i * per + j;
			a.set(p, o * 3);
			b.set(q, o * 3);
			c.set([k.r, k.g, k.b], o * 3);
			s.set([r(), ((0.7 + 0.6 * r()) * speed) / len], o * 2);
		}
	});
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.BufferAttribute(a, 3));
	g.setAttribute('aTo', new THREE.BufferAttribute(b, 3));
	g.setAttribute('aCol', new THREE.BufferAttribute(c, 3));
	g.setAttribute('aRun', new THREE.BufferAttribute(s, 2));
	const m = new THREE.Points(
		g,
		new THREE.ShaderMaterial({
			uniforms: { uTime, uSize: { value: size }, uPower: { value: power } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
			vertexShader: /* glsl */ `
				attribute vec3 aTo, aCol;
				attribute vec2 aRun;
				uniform float uTime, uSize;
				varying vec3 vCol;
				void main() {
					float t = fract( aRun.x + uTime * aRun.y );
					vec4 p = modelViewMatrix * vec4( mix( position, aTo, t ), 1.0 );
					vCol = aCol * smoothstep( 0.0, 0.04, t ) * smoothstep( 1.0, 0.96, t );
					gl_Position = projectionMatrix * p;
					gl_PointSize = clamp( uSize * 1400.0 / - p.z, 2.0, 40.0 );
				}`,
			fragmentShader: /* glsl */ `
				uniform float uPower;
				varying vec3 vCol;
				void main() { float d = length( gl_PointCoord - 0.5 ); gl_FragColor = vec4( vCol * uPower * pow( smoothstep( 0.5, 0.0, d ), 2.0 ), 1.0 ); }`
		})
	);
	m.frustumCulled = false;
	return m;
}
