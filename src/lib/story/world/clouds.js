// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// Cloud seas, drifting puffs and running water.

import * as THREE from 'three';
import { rng, TAU } from './kit.js';

const NOISE = /* glsl */ `
	#define saturate( x ) clamp( x, 0.0, 1.0 )
	float h2( vec2 p ) { p = fract( p * vec2( 0.1031, 0.1030 ) ); p += dot( p, p.yx + 33.33 ); return fract( ( p.x + p.y ) * p.x * 43.0 ); }
	float n2( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h2( i ), h2( i + vec2( 1, 0 ) ), f.x ), mix( h2( i + vec2( 0, 1 ) ), h2( i + vec2( 1, 1 ) ), f.x ), f.y ); }`;

/**
 * An endless sheet of cloud seen from above: a height field walked per pixel, lit by the sun.
 * @param {{y: number, depth?: number, size?: number, light: string, shade: string, haze: string, sun: number[], uTime: any, far?: number, scale?: number, cover?: number}} o
 */
export function cloudSea({ y, depth = 12, size = 1600, light, shade, haze, sun, uTime, far = 620, scale = 0.021, cover = 0.35, hole = 0 }) {
	const g = new THREE.CircleGeometry(size / 2, 64).rotateX(-Math.PI / 2);
	const m = new THREE.ShaderMaterial({
		uniforms: { uTime, uLight: { value: new THREE.Color(light) }, uShade: { value: new THREE.Color(shade) }, uHaze: { value: new THREE.Color(haze) }, uSun: { value: new THREE.Vector3(...sun).normalize() }, uDepth: { value: depth }, uFar: { value: far }, uScale: { value: scale }, uCover: { value: cover }, uHole: { value: hole }, uFade: { value: 1 } },
		transparent: true, depthWrite: false, side: THREE.DoubleSide,
		vertexShader: 'varying vec3 vW, vL; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vW = w.xyz; vL = position; gl_Position = projectionMatrix * viewMatrix * w; }',
		fragmentShader: /* glsl */ `
			uniform float uTime, uDepth, uFar, uScale, uCover, uHole, uFade;
			uniform vec3 uLight, uShade, uHaze, uSun;
			varying vec3 vW, vL;
			${NOISE}
			float hgt( vec2 p, float d ) {
				p = p * uScale + vec2( uTime * 0.006, uTime * 0.003 );
				float s = n2( p ) * 0.52 + n2( p * 2.1 + 5.2 ) * 0.26;
				s += abs( n2( p * 4.3 + 1.7 ) - 0.5 ) * 0.24;
				if ( d < 260.0 ) s += ( n2( p * 9.1 + 9.1 ) * 0.07 + n2( p * 19.0 ) * 0.035 ) * smoothstep( 260.0, 120.0, d );
				return s;
			}
			void main() {
				vec3 v = vW - cameraPosition;
				float d = length( v );
				v /= d;
				vec2 q = vW.xz;
				float hh = 0.0;
				if ( v.y < -0.02 ) {
					// walk down through the layer until the ray meets the cloud
					vec2 st = v.xz / max( - v.y, 0.10 ) * uDepth / 14.0;
					float lay = 1.0;
					for ( int i = 0; i < 14; i ++ ) { hh = hgt( q, d ); if ( hh > lay ) break; lay -= 1.0 / 14.0; q += st; }
				} else hh = hgt( q, d );
				float e = 1.4 + d * 0.012;
				float hx = hgt( q + vec2( e, 0.0 ), d ), hz = hgt( q + vec2( 0.0, e ), d ), hs = hgt( q + uSun.xz * 9.0, d );
				vec3 n = normalize( vec3( ( hh - hx ) * uDepth, e, ( hh - hz ) * uDepth ) );
				float dif = saturate( dot( n, uSun ) * 0.6 + 0.4 ) * saturate( 1.0 - ( hs - hh ) * 1.9 );
				vec3 c = mix( uShade, uLight, dif * smoothstep( 0.1, 0.75, hh ) );
				c = mix( c, uHaze, smoothstep( uFar * 0.25, uFar, d ) );
				float a = smoothstep( uCover - 0.13, uCover + 0.13, hh );
				a = mix( a, 1.0, smoothstep( uFar * 0.3, uFar * 0.8, d ) ) * smoothstep( 2.0, 16.0, d ) * uFade;
				if ( uHole > 0.0 ) a *= smoothstep( uHole * 0.7, uHole * 1.5, length( vL.xz ) + ( hh - 0.5 ) * uHole * 0.6 );
				gl_FragColor = vec4( c, a );
			}`
	});
	const o = new THREE.Mesh(g, m);
	o.position.y = y;
	o.frustumCulled = false;
	o.renderOrder = 2;
	return o;
}

let puffTex;
/** soft lit clouds that float around: [x, y, z, size] */
export function puffs(list, { light = '#ffffff', shade = '#a9bccf', sun = [0, 1, 0], opacity = 0.9, uTime }) {
	if (!puffTex) {
		const S = 256, c = document.createElement('canvas'), r = rng(12);
		c.width = S * 2;
		c.height = S * 2;
		const g = c.getContext('2d');
		// four shapes; red = height of the lit side, alpha = density
		for (let k = 0; k < 4; k++) {
			const ox = (k % 2) * S, oy = (k >> 1) * S;
			for (let i = 0; i < 95; i++) {
				const q = r(), a = r() * TAU, d = Math.sqrt(r()) * 0.3, x = S / 2 + Math.cos(a) * d * S * 1.15, yy = S * 0.57 + Math.sin(a) * d * S * 0.62, rad = S * (0.05 + 0.11 * q) * (1.15 - d * 1.6), v = Math.round(60 + 195 * Math.min(1, Math.max(0, 1.15 - yy / S)) * (0.75 + 0.25 * r()));
				const gr = g.createRadialGradient(ox + x, oy + yy, 0, ox + x, oy + yy, rad);
				gr.addColorStop(0, `rgba(${v},${v},${v},0.34)`);
				gr.addColorStop(1, `rgba(${v},${v},${v},0)`);
				g.fillStyle = gr;
				g.fillRect(ox + x - rad, oy + yy - rad, rad * 2, rad * 2);
			}
		}
		puffTex = new THREE.CanvasTexture(c);
	}
	const g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1), r = rng(31), a = new Float32Array(list.length * 4), s = new Float32Array(list.length * 2);
	g.index = b.index;
	g.attributes.position = b.attributes.position;
	g.attributes.uv = b.attributes.uv;
	list.forEach((p, i) => {
		a.set(p, i * 4);
		s.set([Math.floor(r() * 4), r()], i * 2);
	});
	g.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4));
	g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 2));
	g.instanceCount = list.length;
	const o = new THREE.Mesh(g, new THREE.ShaderMaterial({
		uniforms: { uTime, tMap: { value: puffTex }, uLight: { value: new THREE.Color(light) }, uShade: { value: new THREE.Color(shade) }, uA: { value: opacity } },
		transparent: true, depthWrite: false,
		vertexShader: /* glsl */ `
			attribute vec4 aP; attribute vec2 aS; uniform float uTime; varying vec2 vUv; varying float vA;
			void main() {
				vec3 c = aP.xyz + vec3( sin( uTime * 0.05 + aS.y * 20.0 ) * 1.5, sin( uTime * 0.11 + aS.y * 9.0 ) * 0.3, 0.0 );
				vec4 v = viewMatrix * modelMatrix * vec4( c, 1.0 );
				vA = smoothstep( aP.w * 0.4, aP.w * 1.4, - v.z );
				v.xy += position.xy * aP.w * vec2( aS.y > 0.5 ? 1.0 : -1.0, 0.8 );
				vUv = ( uv + vec2( mod( aS.x, 2.0 ), floor( aS.x / 2.0 ) ) ) * 0.5;
				gl_Position = projectionMatrix * v;
			}`,
		fragmentShader: 'uniform sampler2D tMap; uniform vec3 uLight, uShade; uniform float uA; varying vec2 vUv; varying float vA; void main() { vec4 t = texture2D( tMap, vUv ); gl_FragColor = vec4( mix( uShade, uLight, smoothstep( 0.35, 0.95, t.r ) ), t.a * uA * vA ); }'
	}));
	o.frustumCulled = false;
	o.renderOrder = 3;
	return o;
}

/** a ribbon of running water along pts; fall = it drops through the air and turns to foam */
export function water(pts, width, { uTime, fall = false, deep = '#2f7f8c', sky = '#bfe0f2', speed = 0.5 }) {
	const n = pts.length, p = [], uv = [], idx = [];
	let L = 0;
	for (let i = 0; i < n; i++) {
		const a = new THREE.Vector3(...pts[Math.max(0, i - 1)]), b = new THREE.Vector3(...pts[Math.min(n - 1, i + 1)]), c = new THREE.Vector3(...pts[i]), w = (typeof width === 'function' ? width(i / (n - 1)) : width) / 2;
		const d = b.clone().sub(a), sx = fall ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(-d.z, 0, d.x).normalize().multiplyScalar(-1);
		if (i) L += c.distanceTo(new THREE.Vector3(...pts[i - 1]));
		for (const k of [-1, -0.33, 0.33, 1]) {
			p.push(c.x + sx.x * w * k, c.y, c.z + sx.z * w * k + (fall ? (1 - k * k) * 0.25 : 0));
			uv.push(k * 0.5 + 0.5, L);
		}
		if (i < n - 1) for (let k = 0; k < 3; k++) idx.push(i * 4 + k, i * 4 + k + 1, i * 4 + k + 5, i * 4 + k, i * 4 + k + 5, i * 4 + k + 4);
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
	g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
	g.setIndex(idx);
	const o = new THREE.Mesh(g, new THREE.ShaderMaterial({
		uniforms: { uTime, uDeep: { value: new THREE.Color(deep) }, uSky: { value: new THREE.Color(sky) }, uL: { value: L }, uV: { value: speed } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
		vertexShader: 'varying vec2 vUv; varying vec3 vW; void main() { vUv = uv; vec4 w = modelMatrix * vec4( position, 1.0 ); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
		fragmentShader: /* glsl */ `
			uniform float uTime, uL, uV; uniform vec3 uDeep, uSky; varying vec2 vUv; varying vec3 vW;
			${NOISE}
			void main() {
				float s = vUv.y, x = vUv.x, edge = smoothstep( 0.0, 0.16, x ) * smoothstep( 1.0, 0.84, x );
				${fall ? `float f = s / uL;
				float a = n2( vec2( x * 13.0, s * 0.45 - uTime * uV * 2.0 ) ), b = n2( vec2( x * 34.0 + 4.0, s * 0.9 - uTime * uV * 3.2 ) );
				float k = a * 0.6 + b * 0.5;
				vec3 c = mix( mix( uDeep, uSky, 0.55 ), vec3( 1.25 ), smoothstep( 0.3, 0.75, k + f * 0.5 ) );
				gl_FragColor = vec4( c, edge * mix( 0.92, smoothstep( 0.35, 0.8, k ), smoothstep( 0.0, 0.5, f ) ) * smoothstep( 1.0, 0.45, f ) );`
				: `vec3 v = normalize( cameraPosition - vW );
				vec2 q = vec2( x * 3.0, s * 1.4 - uTime * uV );
				float r = n2( q * 2.0 ) + n2( q * 5.0 + 3.0 ) * 0.5, fr = 0.10 + 0.9 * pow( 1.0 - saturate( v.y ), 3.0 );
				vec3 c = mix( uDeep, uSky, saturate( fr + ( r - 0.75 ) * 0.35 ) ) + vec3( 1.0 ) * smoothstep( 1.16, 1.34, r ) * 0.6;
				gl_FragColor = vec4( c, edge * 0.93 );`}
			}`
	}));
	o.renderOrder = 1;
	return o;
}
