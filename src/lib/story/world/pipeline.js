// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// The camera: everything that happens to the picture after the scene is drawn.
//
//   scene (HDR, optional MSAA) → background lens blur → bloom → film tone curve and grade
//   → FXAA, light sharpening, vignette, grain and dithering → screen
//
// The scene can be drawn smaller than the screen; the last step scales it up and sharpens it, so
// slower machines lose a little softness instead of frames.

import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VERT = /* glsl */ `
out vec2 vUv;
void main() {
	vUv = uv;
	gl_Position = vec4( position.xy, 0.0, 1.0 );
}`;

const pass = (uniforms, fragmentShader, extra = {}) =>
	new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, vertexShader: VERT, fragmentShader: `precision highp float;\nin vec2 vUv;\nlayout(location = 0) out vec4 o;\n${fragmentShader}`, depthTest: false, depthWrite: false, toneMapped: false, ...extra });

const u = (value) => ({ value });
const V2 = () => new THREE.Vector2(1, 1);

/** circle of confusion for whatever lies behind the subject, 0…1 */
const COC = /* glsl */ `
uniform float uFocus, uAperture, uNear, uFar;
float viewZ( float d ) { return uNear * uFar / ( uFar - d * ( uFar - uNear ) ); }
float coc( float d ) { float z = viewZ( d ); return clamp( uAperture * max( 0.0, 1.0 - uFocus / z ), 0.0, 1.0 ); }`;

const LEVELS = 6;

export function createPipeline(renderer, { samples = 0, aa = true } = {}) {
	const float = renderer.extensions.has('EXT_color_buffer_float');
	const hdr = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
	const small = float ? { ...hdr, type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } : hdr;
	const quad = new FullScreenQuad();
	let scale = 1, OW = 2, OH = 2, W = 2, H = 2;
	let main;
	const makeMain = (n) => {
		main?.depthTexture?.dispose();
		main?.dispose();
		main = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: n, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
	};
	makeMain(samples);
	const mips = Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(2, 2, small));
	const dofA = new THREE.WebGLRenderTarget(2, 2, hdr), dofB = new THREE.WebGLRenderTarget(2, 2, hdr);
	const ldr = new THREE.WebGLRenderTarget(2, 2, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });

	const lens = { uFocus: u(5), uAperture: u(0), uNear: u(0.1), uFar: u(900) };

	// ── bloom: 13-tap down, tent up ──
	const down = pass(
		{ t: u(null), px: u(V2()), uThr: u(1), uFirst: u(0) },
		/* glsl */ `
		uniform sampler2D t; uniform vec2 px; uniform float uThr, uFirst;
		vec3 s( float x, float y ) { return min( texture( t, vUv + vec2( x, y ) * px ).rgb, vec3( 60.0 ) ); }
		vec3 w( vec3 c ) { return c / ( 1.0 + max( c.r, max( c.g, c.b ) ) * uFirst ); }
		void main() {
			vec3 a = s(-2.,2.), b = s(0.,2.), c = s(2.,2.), d = s(-2.,0.), e = s(0.,0.), f = s(2.,0.), g = s(-2.,-2.), h = s(0.,-2.), i = s(2.,-2.);
			vec3 j = s(-1.,1.), k = s(1.,1.), l = s(-1.,-1.), m = s(1.,-1.);
			vec3 r = w( ( j + k + l + m ) * 0.25 ) * 0.5 + ( w( ( a + b + d + e ) * 0.25 ) + w( ( b + c + e + f ) * 0.25 ) + w( ( d + e + g + h ) * 0.25 ) + w( ( e + f + h + i ) * 0.25 ) ) * 0.125;
			if ( uFirst > 0.5 ) {
				float br = max( r.r, max( r.g, r.b ) );
				r /= max( 1e-3, 1.0 - br );                      // undo the anti-firefly weight
				br = max( r.r, max( r.g, r.b ) );
				float q = clamp( br - uThr * 0.5, 0.0, uThr );   // soft knee
				r *= max( q * q / ( 2.0 * uThr + 1e-4 ), br - uThr ) / max( br, 1e-4 );
			}
			o = vec4( max( r, 0.0 ), 1.0 );
		}`
	);
	const up = pass(
		{ t: u(null), px: u(V2()), k: u(1) },
		/* glsl */ `
		uniform sampler2D t; uniform vec2 px; uniform float k;
		void main() {
			vec3 c = texture( t, vUv ).rgb * 4.0;
			c += ( texture( t, vUv + vec2( px.x, 0. ) ).rgb + texture( t, vUv - vec2( px.x, 0. ) ).rgb + texture( t, vUv + vec2( 0., px.y ) ).rgb + texture( t, vUv - vec2( 0., px.y ) ).rgb ) * 2.0;
			c += texture( t, vUv + px ).rgb + texture( t, vUv - px ).rgb + texture( t, vUv + vec2( px.x, -px.y ) ).rgb + texture( t, vUv + vec2( -px.x, px.y ) ).rgb;
			o = vec4( c * k / 16.0, 1.0 );
		}`,
		{ blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true }
	);

	// ── lens blur behind the subject, half resolution; sharp things never bleed into it ──
	const pre = pass(
		{ t: u(null), tD: u(null), px: u(V2()), ...lens },
		/* glsl */ `
		uniform sampler2D t, tD; uniform vec2 px; ${COC}
		void main() {
			vec4 s = vec4( 0.0 );
			for ( int i = 0; i < 4; i ++ ) {
				vec2 q = vUv + ( vec2( i & 1, i >> 1 ) - 0.5 ) * px;
				float c = coc( texture( tD, q ).r );
				s += vec4( min( texture( t, q ).rgb, vec3( 24.0 ) ) * c, c );
			}
			o = s * 0.25;
		}`
	);
	const blur = pass(
		{ t: u(null), uR: u(V2()), uSeed: u(0) },
		/* glsl */ `
		uniform sampler2D t; uniform vec2 uR;
		void main() {
			vec4 c0 = texture( t, vUv );
			float r = c0.a;
			vec4 s = c0;
			float a = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.2831853;
			for ( int i = 0; i < 26; i ++ ) {
				float k = sqrt( ( float( i ) + 0.6 ) / 26.0 ), an = a + float( i ) * 2.39996323;
				s += textureLod( t, vUv + vec2( cos( an ), sin( an ) ) * k * r * uR, 0.0 );
			}
			float cover = smoothstep( 0.0, 0.06, r );
			o = vec4( s.rgb / max( s.a, 1e-4 ) * cover, cover );
		}`
	);
	const soften = pass(
		{ t: u(null), px: u(V2()) },
		/* glsl */ `
		uniform sampler2D t; uniform vec2 px;
		void main() {
			vec4 c = texture( t, vUv ) * 2.0;
			c += texture( t, vUv + px * vec2( 1.2, 0.5 ) ) + texture( t, vUv + px * vec2( -0.5, 1.2 ) ) + texture( t, vUv + px * vec2( -1.2, -0.5 ) ) + texture( t, vUv + px * vec2( 0.5, -1.2 ) );
			o = c / 6.0;
		}`
	);

	// ── exposure, tone curve and grade ──
	const grade = pass(
		{
			t: u(null), tB: u(null), tDof: u(null), tD: u(null), pxB: u(V2()), uDof: u(0), ...lens,
			uExp: u(1), uBloom: u(0.4), uContrast: u(1), uSat: u(1), uLift: u(new THREE.Color(0, 0, 0)), uGain: u(new THREE.Color(1, 1, 1))
		},
		/* glsl */ `
		uniform sampler2D t, tB, tDof, tD; uniform vec2 pxB; uniform float uDof, uExp, uBloom, uContrast, uSat; uniform vec3 uLift, uGain; ${COC}
		// AgX (Troy Sobotka), fitted by Benjamin Wrensch: highlights roll off to white like film
		vec3 curve( vec3 x ) { vec3 a = x * x, b = a * a; return 15.5 * b * a - 40.14 * b * x + 31.96 * b - 6.868 * a * x + 0.4298 * a + 0.1191 * x - 0.00232; }
		vec3 agx( vec3 c ) {
			c = mat3( 0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104 ) * c;
			c = clamp( ( log2( max( c, 1e-9 ) ) + 12.47393 ) / 16.5, 0.0, 1.0 );
			c = curve( c );
			float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
			c = pow( max( c * uGain + uLift * ( 1.0 - c ), 0.0 ), vec3( 1.18 * uContrast ) );
			l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
			c = l + ( c - l ) * uSat * 1.24;
			return mat3( 1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116 ) * c;
		}
		vec3 tent( sampler2D s, vec2 p ) {
			vec3 c = texture( s, p ).rgb * 2.0;
			c += texture( s, p + pxB ).rgb + texture( s, p - pxB ).rgb + texture( s, p + vec2( pxB.x, -pxB.y ) ).rgb + texture( s, p + vec2( -pxB.x, pxB.y ) ).rgb;
			return c / 6.0;
		}
		void main() {
			vec3 c = min( max( texture( t, vUv ).rgb, 0.0 ), 1e4 );
			if ( uDof > 0.5 ) {
				vec4 b = texture( tDof, vUv );
				float k = smoothstep( 0.03, 0.16, coc( texture( tD, vUv ).r ) ) * step( 0.02, b.a );
				c = mix( c, b.rgb / max( b.a, 1e-3 ), k );
			}
			if ( uBloom > 0.0 ) c += tent( tB, vUv ) * uBloom;
			c = clamp( agx( c * uExp ), 0.0, 1.0 );
			o = vec4( c, dot( c, vec3( 0.299, 0.587, 0.114 ) ) );
		}`
	);

	// ── to the screen ──
	const finish = pass(
		{ t: u(null), px: u(V2()), uTime: u(0), uVig: u(0.3), uGrain: u(0.018), uSharp: u(0.25), uAspect: u(1.6) },
		/* glsl */ `
		uniform sampler2D t; uniform vec2 px; uniform float uTime, uVig, uGrain, uSharp, uAspect;
		float hash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
		float L( vec2 p ) { return textureLod( t, p, 0.0 ).a; }
		vec3 fxaa( vec2 p ) {
			float M = L( p ), S = L( p + vec2( 0., px.y ) ), N = L( p - vec2( 0., px.y ) ), E = L( p + vec2( px.x, 0. ) ), Q = L( p - vec2( px.x, 0. ) );
			float hi = max( M, max( max( S, N ), max( E, Q ) ) ), lo = min( M, min( min( S, N ), min( E, Q ) ) ), rg = hi - lo;
			vec3 raw = textureLod( t, p, 0.0 ).rgb;
			if ( rg < max( 0.0312, hi * 0.10 ) ) return raw;
			float NW = L( p - px ), SE = L( p + px ), NE = L( p + vec2( px.x, -px.y ) ), SW = L( p + vec2( -px.x, px.y ) );
			float eh = abs( NW + SW - 2.0 * Q ) + abs( N + S - 2.0 * M ) * 2.0 + abs( NE + SE - 2.0 * E );
			float ev = abs( NW + NE - 2.0 * N ) + abs( Q + E - 2.0 * M ) * 2.0 + abs( SW + SE - 2.0 * S );
			bool hz = eh >= ev;
			float a = hz ? N : Q, b = hz ? S : E, ga = abs( a - M ), gb = abs( b - M );
			float len = hz ? px.y : px.x; bool st = ga >= gb; if ( st ) len = - len;
			float loc = 0.5 * ( ( st ? a : b ) + M ), g = 0.25 * max( ga, gb );
			float sub = clamp( abs( ( 2.0 * ( N + S + E + Q ) + NW + NE + SW + SE ) / 12.0 - M ) / rg, 0.0, 1.0 ); sub = smoothstep( 0.0, 1.0, sub ); sub = sub * sub * 0.7;
			vec2 off = hz ? vec2( px.x, 0. ) : vec2( 0., px.y ), q = p + ( hz ? vec2( 0., len * 0.5 ) : vec2( len * 0.5, 0. ) );
			vec2 p1 = q - off, p2 = q + off; float e1 = L( p1 ) - loc, e2 = L( p2 ) - loc; bool d1 = abs( e1 ) >= g, d2 = abs( e2 ) >= g;
			for ( int i = 0; i < 7; i ++ ) {
				float k = i < 3 ? 1.0 : i < 5 ? 2.0 : 5.0;
				if ( ! d1 ) { p1 -= off * k; e1 = L( p1 ) - loc; d1 = abs( e1 ) >= g; }
				if ( ! d2 ) { p2 += off * k; e2 = L( p2 ) - loc; d2 = abs( e2 ) >= g; }
				if ( d1 && d2 ) break;
			}
			float l1 = hz ? p.x - p1.x : p.y - p1.y, l2 = hz ? p2.x - p.x : p2.y - p.y; bool n1 = l1 < l2;
			float e = ( ( n1 ? e1 : e2 ) < 0.0 ) != ( M - loc < 0.0 ) ? 0.5 - min( l1, l2 ) / ( l1 + l2 ) : 0.0;
			float f = max( e, sub ) * len;
			return textureLod( t, p + ( hz ? vec2( 0., f ) : vec2( f, 0. ) ), 0.0 ).rgb;
		}
		void main() {
			#ifdef AA
				vec3 c = fxaa( vUv );
			#else
				vec3 c = texture( t, vUv ).rgb;
			#endif
			// gentle contrast-aware sharpening
			vec3 n = texture( t, vUv - vec2( 0., px.y ) ).rgb, s = texture( t, vUv + vec2( 0., px.y ) ).rgb, w = texture( t, vUv - vec2( px.x, 0. ) ).rgb, e = texture( t, vUv + vec2( px.x, 0. ) ).rgb;
			vec3 lo = min( c, min( min( n, s ), min( w, e ) ) ), hi = max( c, max( max( n, s ), max( w, e ) ) );
			vec3 amt = sqrt( clamp( min( lo, 1.0 - hi ) / max( hi, 1e-3 ), 0.0, 1.0 ) ) * uSharp;
			c = clamp( c + ( c - ( n + s + w + e ) * 0.25 ) * amt, lo, hi );
			vec2 q = ( vUv - 0.5 ) * vec2( mix( 1.0, uAspect, 0.35 ), 1.0 );
			c *= 1.0 - uVig * smoothstep( 0.12, 0.95, dot( q, q ) * 2.4 );
			float lum = dot( c, vec3( 0.3, 0.6, 0.1 ) ), r1 = hash( gl_FragCoord.xy + fract( uTime ) * 613.0 ), r2 = hash( gl_FragCoord.yx + fract( uTime * 1.37 ) * 911.0 + 7.0 );
			c += ( r1 - 0.5 ) * uGrain * ( 1.0 - 0.6 * lum );   // film grain
			c += ( r1 + r2 - 1.0 ) / 255.0;                       // dithering: no bands in dark gradients
			o = vec4( c, 1.0 );
		}`,
		{ defines: aa ? { AA: 1 } : {} }
	);

	const draw = (m, target, clear = false) => {
		quad.material = m;
		renderer.setRenderTarget(target);
		if (clear) renderer.clear(true, false, false);
		quad.render(renderer);
	};

	function resize() {
		W = Math.max(2, Math.round(OW * scale));
		H = Math.max(2, Math.round(OH * scale));
		main.setSize(W, H);
		ldr.setSize(W, H);
		const hw = Math.max(2, W >> 1), hh = Math.max(2, H >> 1);
		dofA.setSize(hw, hh);
		dofB.setSize(hw, hh);
		mips.forEach((m, i) => m.setSize(Math.max(2, hw >> i), Math.max(2, hh >> i)));
	}

	const P = {
		/** scene resolution relative to the canvas */
		get scale() { return scale; },
		set scale(v) { scale = v; resize(); },
		get samples() { return main.samples; },
		set samples(n) { if (n !== main.samples) { makeMain(n); resize(); } },
		bloom: true,
		dof: true,
		get target() { return main; },
		get size() { return [W, H]; },
		/** canvas size in real pixels */
		setSize(w, h) { OW = w; OH = h; resize(); },
		/** @param {any} k look of this moment: exposure, bloom, dof, focus, contrast, sat, vignette, lift, gain, time */
		render(scene, camera, k) {
			const auto = renderer.autoClear;
			renderer.autoClear = true;
			renderer.setRenderTarget(main);
			renderer.render(scene, camera);
			renderer.autoClear = false;
			const D = main.depthTexture, useDof = P.dof && k.dof > 0.02;
			lens.uNear.value = camera.near;
			lens.uFar.value = camera.far;
			lens.uFocus.value = k.focus;
			lens.uAperture.value = k.dof;
			if (useDof) {
				pre.uniforms.t.value = main.texture;
				pre.uniforms.tD.value = D;
				pre.uniforms.px.value.set(1 / W, 1 / H);
				draw(pre, dofA);
				const r = H * 0.024;
				blur.uniforms.t.value = dofA.texture;
				blur.uniforms.uR.value.set(r / W, r / H);
				draw(blur, dofB);
				soften.uniforms.t.value = dofB.texture;
				soften.uniforms.px.value.set(1 / dofB.width, 1 / dofB.height);
				draw(soften, dofA);
			}
			const bloom = P.bloom && k.bloom > 0;
			if (bloom) {
				let src = main;
				mips.forEach((m, i) => {
					down.uniforms.t.value = src.texture;
					down.uniforms.px.value.set(1 / src.width, 1 / src.height);
					down.uniforms.uFirst.value = i ? 0 : 1;
					down.uniforms.uThr.value = 1 / k.exposure;
					draw(down, m);
					src = m;
				});
				for (let i = LEVELS - 1; i > 0; i--) {
					up.uniforms.t.value = mips[i].texture;
					up.uniforms.px.value.set(1 / mips[i].width, 1 / mips[i].height);
					up.uniforms.k.value = 0.86;
					draw(up, mips[i - 1]);
				}
			}
			const g = grade.uniforms;
			g.t.value = main.texture;
			g.tD.value = D;
			g.tDof.value = dofA.texture;
			g.uDof.value = useDof ? 1 : 0;
			g.tB.value = mips[0].texture;
			g.pxB.value.set(0.5 / mips[0].width, 0.5 / mips[0].height);
			g.uBloom.value = bloom ? k.bloom * 0.3 : 0;
			g.uExp.value = k.exposure;
			g.uContrast.value = k.contrast;
			g.uSat.value = k.sat;
			if (k.lift) g.uLift.value.copy(k.lift);
			if (k.gain) g.uGain.value.copy(k.gain);
			draw(grade, ldr);
			const f = finish.uniforms;
			f.t.value = ldr.texture;
			f.px.value.set(1 / W, 1 / H);
			f.uTime.value = k.time;
			f.uVig.value = k.vignette;
			f.uSharp.value = scale < 0.99 ? 0.6 : 0.32;
			f.uAspect.value = W / H;
			draw(finish, null);
			renderer.autoClear = auto;
		},
		dispose() {
			main.depthTexture.dispose();
			for (const r of [main, ldr, dofA, dofB, ...mips]) r.dispose();
			for (const m of [down, up, pre, blur, soften, grade, finish]) m.dispose();
			quad.dispose();
		}
	};
	return P;
}
