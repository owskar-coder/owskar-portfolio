// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// Places.
//
// Every place is modelled and lit in a path tracer (see README → "How the graphics are made") and
// arrives as one model whose light is already in it:
//  · flat surfaces carry a light map, curved and small things carry light per vertex
//  · colour, relief and roughness come from scanned surfaces shared by all places
//  · reflections come from a capture of the finished place, dimmed where the baked light is dim
//  · the sun itself, its shadows and all people stay live
//  · leaves are cards from one shared atlas: lit live, light shines through them, they sway in the wind
//
// Things that move are exported separately ("obj:name") with ambient occlusion only and are lit live.

import * as THREE from 'three';
import { loadModel, loadTexture } from './assets.js';
import { MIRROR } from './mirror.js';

/** scanned surfaces: r roughness factor, n relief, lo lowest roughness */
const SCAN = {
	plaster: { n: 0.9 }, paint: { n: 0.8 }, concrete: {}, screed: { r: 0.85 }, asphalt: { n: 1.1 }, tiles: { n: 1.2 }, iron: { m: 0.35 }, rust: { m: 0.3 }, planks: {}, darkwood: { r: 0.75 }, wood: { r: 1.3 }, oak: {},
	brick: { r: 1.4 }, paving: {}, grass: {}, laterite: { r: 1.15 }, dirt: {}, rock: { n: 1.2 }, marble: { r: 0.45 }, granite: { r: 0.32, n: 0.35 }, terrazzo: { r: 0.8, n: 0.4 }, bark: {}, metal: { m: 0.6 }, sack: { r: 1.4 }, meadow: {}
};
/** plain surfaces: roughness, metalness */
const PLAIN = { smooth: [0.55, 0], gloss: [0.22, 0], matte: [0.92, 0], steel: [0.34, 1], brass: [0.3, 1], rubber: [0.8, 0], glass: [0.06, 0], wax: [0.42, 0], glazed: [0.12, 0], cloth: [0.95, 0], paper: [0.8, 0], leaf: [0.55, 0] };

const must = (src, a, b) => {
	if (!src.includes(a)) throw new Error('shader patch target missing: ' + a.slice(0, 60));
	return src.replace(a, b);
};

const LUM = 'vec3( 0.2126, 0.7152, 0.0722 )';

/** the wind every plant moves in; the engine keeps the clock running */
export const WIND = { uTime: { value: 0 } };

/** shared by a whole place: how strong its baked light is right now (candles flicker, neon comes on) */
export const bakeUniform = (v = 1) => ({ value: v });

function patch(m, { kind, scan, props, mirror, sun, uBake, wet, glass }) {
	m.onBeforeCompile = (sh) => {
		sh.uniforms.uBake = uBake;
		Object.assign(sh.uniforms, mirror ? MIRROR : {});
		let v = sh.vertexShader, f = sh.fragmentShader;
		const decl = `${kind === 'v' ? 'attribute vec4 _light;\nvarying vec3 vBaked;\n' : ''}${kind === 'o' ? 'attribute float _ao;\nvarying float vAo;\n' : ''}${mirror ? 'varying vec3 vWP;\n' : ''}`;
		v = must(v, 'void main() {', `${decl}void main() {`);
		v = must(
			v,
			'#include <color_vertex>',
			`#include <color_vertex>
			vColor.rgb = vColor.rgb * ( vColor.rgb * ( vColor.rgb * 0.305306011 + 0.682171111 ) + 0.012522878 );
			${kind === 'v' ? 'vBaked = _light.rgb * _light.rgb;' : ''}${kind === 'o' ? 'vAo = _ao;' : ''}`
		);
		if (mirror) v = must(v, '#include <project_vertex>', '#include <project_vertex>\nvWP = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
		f = must(
			f,
			'void main() {',
			`uniform float uBake;
			${kind === 'v' ? 'varying vec3 vBaked;' : ''}${kind === 'o' ? 'varying float vAo;' : ''}
			${mirror ? 'varying vec3 vWP;\nuniform sampler2D tMirror;\nuniform mat4 uMirrorMat;\nuniform float uMirrorOn;\nuniform vec2 uMirrorPx;' : ''}
			void main() {`
		);
		if (scan || props) {
			// one texture holds relief in RG and roughness in B
			f = must(f, '#include <roughnessmap_fragment>', 'vec3 packed_ = texture2D( normalMap, vNormalMapUv ).xyz;\nfloat roughnessFactor = roughness * packed_.z;');
			f = must(
				f,
				'#include <normal_fragment_maps>',
				'vec3 mapN = vec3( packed_.xy * 2.0 - 1.0, 0.0 );\nmapN.z = sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) );\nmapN.xy *= normalScale;\nnormal = normalize( tbn * mapN );'
			);
		}
		if (wet) {
			// rain stands in the low spots: puddles are dark, flat and mirror the lights
			f = must(f, 'varying vec3 vWP;', `varying vec3 vWP;
			float pn( vec2 p ) { vec2 i = floor( p ), g = fract( p ); g = g * g * ( 3.0 - 2.0 * g ); vec4 h = fract( sin( vec4( dot( i, vec2( 127.1, 311.7 ) ), dot( i + vec2( 1, 0 ), vec2( 127.1, 311.7 ) ), dot( i + vec2( 0, 1 ), vec2( 127.1, 311.7 ) ), dot( i + vec2( 1, 1 ), vec2( 127.1, 311.7 ) ) ) ) * 43758.5453 ); return mix( mix( h.x, h.y, g.x ), mix( h.z, h.w, g.x ), g.y ); }`);
			f = must(f, 'float roughnessFactor = roughness * packed_.z;', `float pool = pn( vWP.xz * 0.21 ) * 0.6 + pn( vWP.xz * 0.63 + 7.3 ) * 0.3 + pn( vWP.xz * 2.1 ) * 0.1;
			pool = smoothstep( 0.50, 0.60, pool );
			float roughnessFactor = mix( 0.30 + 0.35 * packed_.z * roughness, 0.035, pool );
			diffuseColor.rgb *= mix( 0.8, 0.42, pool );`);
			f = must(f, 'mapN.xy *= normalScale;', 'mapN.xy *= normalScale * ( 1.0 - pool ) * 0.7;');
		}
		if (glass) f = must(f, '#include <lights_fragment_maps>', `#include <lights_fragment_maps>
			diffuseColor.a = mix( 0.10, 0.92, pow( 1.0 - saturate( dot( geometryNormal, geometryViewDir ) ), 3.0 ) );`);
		if (props) f = must(f, '#include <metalnessmap_fragment>', 'float metalnessFactor = vColor.a;');
		const live = kind === 'o' ? 'irradiance *= vAo;\nradiance *= mix( vAo, 1.0, 0.3 );' : '';
		const baked =
			kind === 'o'
				? ''
				: `{
				#ifdef USE_LIGHTMAP
					vec3 b = texture2D( lightMap, vLightMapUv ).rgb;
					b *= b;
				#else
					vec3 b = ${kind === 'v' ? 'vBaked' : 'vec3( 0.0 )'};
				#endif
				irradiance = b * uBake;
				#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
					// reflections fade where little light arrives
					float here = dot( irradiance, ${LUM} ), there = dot( getIBLIrradiance( geometryNormal ), ${LUM} );
					vec3 env = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
					radiance = env * clamp( here / max( there, 1e-4 ), 0.0, 1.3 );
				#endif
				${
					mirror
						? `if ( uMirrorOn > 0.0 ) {
					vec4 mp = uMirrorMat * vec4( vWP, 1.0 );
					vec3 wn = inverseTransformDirection( geometryNormal, viewMatrix );
					vec2 muv = mp.xy / mp.w + wn.xz * 0.05;
					float lod = clamp( log2( 1.0 + material.roughness * material.roughness * 90.0 ), 0.0, 6.0 );
					float a = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.2831853;
					vec2 r = uMirrorPx * exp2( lod ) * 0.9;
					vec3 c = vec3( 0.0 );
					for ( int i = 0; i < 6; i ++ ) {
						float an = a + float( i ) * 2.39996323, k = sqrt( ( float( i ) + 0.5 ) / 6.0 );
						c += min( textureLod( tMirror, muv + vec2( cos( an ), sin( an ) * 1.7 ) * k * r, max( 0.0, lod - 1.0 ) ).rgb, vec3( 30.0 ) );
					}
					radiance = mix( radiance, c / 6.0, uMirrorOn );
				}`
						: ''
				}
			}`;
		// indoors the live key light is for people only; the room already has its light
		if (!sun && kind !== 'o') f = must(f, '#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )', '#if 0'));
		if (kind === 'o') f = must(f, '#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n${live}`);
		else f = must(f, '#include <lights_fragment_maps>', baked);
		sh.vertexShader = v;
		sh.fragmentShader = f;
	};
	m.customProgramCacheKey = () => `set-${kind}${scan ? 's' : ''}${props ? 'p' : ''}${mirror ? 'm' : ''}${wet ? 'w' : ''}${glass ? 'g' : ''}${sun ? '+' : ''}`;
}

function leafMaterial(map) {
	const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.62, side: THREE.DoubleSide, alphaTest: 0.42, alphaToCoverage: true });
	m.color.setScalar(1.5); // tints are stored with headroom
	m.onBeforeCompile = (sh) => {
		sh.uniforms.uTime = WIND.uTime;
		let v = sh.vertexShader, f = sh.fragmentShader;
		v = must(v, 'void main() {', 'attribute float _ao;\nvarying float vAo;\nuniform float uTime;\nvoid main() {');
		v = must(
			v,
			'#include <color_vertex>',
			`#include <color_vertex>
			float sway = vColor.a; // 0 at the branch, 1 at the tip
			vColor.a = 1.0;
			vColor.rgb = vColor.rgb * ( vColor.rgb * ( vColor.rgb * 0.305306011 + 0.682171111 ) + 0.012522878 );
			vAo = _ao;`
		);
		v = must(
			v,
			'#include <project_vertex>',
			`vec4 swayed = modelMatrix * vec4( transformed, 1.0 );
			float gust = sin( uTime * 0.8 + swayed.x * 0.31 + swayed.z * 0.23 ) * 0.6 + sin( uTime * 1.73 + swayed.x * 0.83 - swayed.z * 0.57 ) * 0.4;
			float flutter = sin( uTime * 4.3 + dot( swayed.xyz, vec3( 3.1, 2.3, 2.7 ) ) );
			swayed.xyz += sway * ( vec3( 0.07, -0.01, 0.045 ) * gust + vec3( 0.011, 0.015, 0.012 ) * flutter );
			vec4 mvPosition = viewMatrix * swayed;
			gl_Position = projectionMatrix * mvPosition;`
		);
		f = must(f, '#define STANDARD', '#define STANDARD\nvarying float vAo;');
		f = must(
			f,
			'#include <map_fragment>',
			`vec4 leaf = texture2D( map, vMapUv );
			// smaller mip levels wash out the outline: keep the covered area constant
			vec2 tsz = vec2( textureSize( map, 0 ) ), tdx = dFdx( vMapUv * tsz ), tdy = dFdy( vMapUv * tsz );
			leaf.a *= 1.0 + 0.3 * max( 0.0, 0.5 * log2( max( 1e-6, max( dot( tdx, tdx ), dot( tdy, tdy ) ) ) ) );
			diffuseColor *= leaf;`
		);
		// normals follow the crown, not the card, whichever side is seen
		f = must(f, '#include <normal_fragment_begin>', 'float faceDirection = 1.0;\nvec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;');
		f = must(
			f,
			'#include <lights_physical_pars_fragment>',
			`#include <lights_physical_pars_fragment>
			void leafLight( const in IncidentLight l, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 nc, const in PhysicalMaterial material, inout ReflectedLight r ) {
				float nl = dot( n, l.direction ), front = saturate( ( nl + 0.3 ) / 1.3 );
				float through = pow( saturate( 0.45 - 0.55 * dot( l.direction, v ) ), 3.0 ) * 0.85 + saturate( - nl ) * 0.3;
				r.directDiffuse += l.color * RECIPROCAL_PI * material.diffuseColor * ( front + through * vec3( 1.2, 1.1, 0.4 ) ) * mix( 0.55, 1.0, vAo );
				r.directSpecular += l.color * saturate( nl ) * BRDF_GGX( l.direction, v, n, material ) * 0.5;
			}
			#undef RE_Direct
			#define RE_Direct leafLight`
		);
		f = must(f, '#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nirradiance *= vAo;\nradiance *= vAo * 0.5;');
		sh.vertexShader = v;
		sh.fragmentShader = f;
	};
	m.customProgramCacheKey = () => 'set-leaf';
	return m;
}

/** window layout per kind of building, in metres inside one 3.6 × 3.4 m room front: glass x0 x1 y0 y1, mullions, frame */
const FACADE = {
	office: { win: [0.04, 3.56, 0.42, 3.36], bars: 3, frame: 0.035, rooms: [0, 1, 2, 3, 4, 5, 0, 4, 1, 14, 15, 3, 13, 2, 12, 5], wall: 0.42 },
	strip: { win: [0.0, 3.6, 1.15, 2.95], bars: 2, frame: 0.05, rooms: [0, 1, 4, 3, 5, 2, 13, 15, 1, 0, 12, 4, 14, 3, 2, 5], wall: 0.8 },
	home: { win: [0.75, 2.85, 1.2, 2.75], bars: 2, frame: 0.06, rooms: [6, 7, 8, 9, 10, 11, 6, 10, 8, 7, 11, 9, 12, 6, 7, 8], wall: 0.85 }
};

/** walls of windows: behind every pane lies one of 16 furnished rooms, drawn with true depth (no geometry needed) */
export const WINDOWS = { uWindows: { value: 1.7 } };
function facadeMaterial(style, uBake) {
	const F = FACADE[style] ?? FACADE.office;
	const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
	const uRooms = { value: null }, n = (x) => x.toFixed(3);
	m.onBeforeCompile = (sh) => {
		Object.assign(sh.uniforms, { uBake, uRooms, uWindows: WINDOWS.uWindows });
		let v = sh.vertexShader, f = sh.fragmentShader;
		v = must(v, 'void main() {', 'attribute vec4 _light;\nvarying vec3 vBaked, vWP, vWN;\nvarying vec2 vFuv;\nvoid main() {');
		v = must(
			v,
			'#include <color_vertex>',
			`#include <color_vertex>
			vColor.rgb = vColor.rgb * ( vColor.rgb * ( vColor.rgb * 0.305306011 + 0.682171111 ) + 0.012522878 );
			vBaked = _light.rgb * _light.rgb;
			vFuv = uv;`
		);
		v = must(v, '#include <project_vertex>', '#include <project_vertex>\nvWP = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;\nvWN = mat3( modelMatrix ) * normal;');
		f = must(
			f,
			'void main() {',
			`uniform float uBake, uWindows;
			uniform sampler2D uRooms;
			varying vec3 vBaked, vWP, vWN;
			varying vec2 vFuv;
			float hash1( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
			const int ROOMS[ 16 ] = int[ 16 ]( ${F.rooms.join(', ')} );
			void main() {
			vec2 fc = vFuv / vec2( 3.6, 3.4 ), fid = floor( fc ), fm = ( fc - fid ) * vec2( 3.6, 3.4 );
			vec2 fw = fwidth( vFuv ) * 0.75;
			vec2 lo = smoothstep( vec2( ${n(F.win[0])}, ${n(F.win[2])} ) - fw, vec2( ${n(F.win[0])}, ${n(F.win[2])} ) + fw, fm ), hi = 1.0 - smoothstep( vec2( ${n(F.win[1])}, ${n(F.win[3])} ) - fw, vec2( ${n(F.win[1])}, ${n(F.win[3])} ) + fw, fm );
			float pane = lo.x * lo.y * hi.x * hi.y;
			float bar = abs( fract( ( fm.x - ${n(F.win[0])} ) / ${n((F.win[1] - F.win[0]) / F.bars)} + 0.5 ) - 0.5 ) * ${n((F.win[1] - F.win[0]) / F.bars)};
			pane *= smoothstep( ${n(F.frame / 2)} - fw.x, ${n(F.frame / 2)} + fw.x, bar );
			float glassK = pane;
			vec3 roomLight = vec3( 0.0 );
			float h0 = hash1( fid + 0.37 ), h1 = hash1( fid + 17.1 ), h2 = hash1( fid + 41.7 );
			if ( pane > 0.004 ) {
				// walk the view ray through a 3.6 × 3.0 × 5.0 m room behind the pane
				vec3 N = normalize( vWN ), T = normalize( cross( vec3( 0.0, 1.0, 0.0 ), N ) ), V = normalize( vWP - cameraPosition );
				vec3 d = vec3( dot( V, T ) / 1.8, V.y / 1.5, max( 0.02, - dot( V, N ) ) / 5.0 );
				vec2 p0 = vec2( fm.x / 1.8 - 1.0, clamp( ( fm.y - 0.4 ) / 1.5 - 1.0, -1.0, 1.0 ) );
				vec2 tw = ( sign( d.xy ) - p0 ) / ( d.xy + vec2( 1e-5 ) * sign( d.xy ) );
				float t = min( min( tw.x, tw.y ), 1.0 / d.z );
				vec2 q = ( p0 + d.xy * t ) / ( 1.0 + d.z * t );
				if ( h1 > 0.5 ) q.x = - q.x;
				int r = ROOMS[ int( h0 * 15.99 ) ];
				vec2 cellUv = clamp( vec2( q.x, - q.y ) * 0.5 + 0.5, 0.012, 0.988 );
				vec2 at = ( vec2( float( r % 4 ), float( r / 4 ) ) + cellUv ) * 0.25;
				float k = 0.035;
				vec3 c = textureGrad( uRooms, at, dFdx( vFuv ) * k, dFdy( vFuv ) * k ).rgb;
				float on = step( hash1( fid + 5.3 ), vColor.a ) * ( 0.55 + 0.9 * h2 );
				// some blinds are half down
				float blind = step( 0.72, h1 ) * step( ${n(F.win[3])} - ( 0.4 + 1.6 * h2 ), fm.y );
				c = mix( c, vec3( 0.30, 0.25, 0.19 ) * ( 0.72 + 0.28 * step( 0.3, fract( fm.y * 14.0 ) ) * step( fw.y, 0.03 ) ), blind * 0.9 );
				roomLight = c * mix( vec3( 1.0, 0.93, 0.82 ), vec3( 0.90, 0.97, 1.08 ), h2 ) * ( on + 0.012 ) * uWindows;
			}`
		);
		f = must(f, '#include <color_fragment>', 'diffuseColor.rgb *= mix( vColor.rgb, vec3( 0.012, 0.014, 0.017 ), glassK );');
		f = must(f, '#include <roughnessmap_fragment>', `float roughnessFactor = mix( ${n(F.wall)}, 0.05, glassK );`);
		f = must(
			f,
			'#include <normal_fragment_maps>',
			`{
				// no two panes hang perfectly parallel
				vec2 pid = vec2( floor( fc.x * ${F.bars}.0 ), fid.y );
				vec3 tilt = vec3( hash1( pid + 3.1 ) - 0.5, hash1( pid + 7.7 ) - 0.5, hash1( pid + 11.9 ) - 0.5 );
				normal = normalize( normal + tilt * 0.016 * glassK );
			}`
		);
		f = must(
			f,
			'#include <lights_fragment_maps>',
			`{
				irradiance = vBaked * uBake;
				#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
					float here = dot( irradiance, ${LUM} ), there = dot( getIBLIrradiance( geometryNormal ), ${LUM} );
					radiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * mix( clamp( here / max( there, 1e-4 ), 0.0, 1.2 ), 0.8, glassK );
				#endif
			}`
		);
		f = must(
			f,
			'#include <opaque_fragment>',
			`outgoingLight += roomLight * glassK * ( 1.0 - pow( 1.0 - saturate( dot( geometryNormal, geometryViewDir ) ), 4.0 ) );
			#include <opaque_fragment>`
		);
		sh.vertexShader = v;
		sh.fragmentShader = f;
	};
	m.defines = { ...(m.defines ?? {}), USE_UV: '' };
	m.customProgramCacheKey = () => 'set-facade-' + style;
	m.userData.rooms = uRooms;
	return m;
}

function glowMaterial(gain) {
	const m = new THREE.MeshBasicMaterial({ vertexColors: true });
	m.color.setScalar(gain);
	m.onBeforeCompile = (sh) => {
		sh.vertexShader = must(sh.vertexShader, '#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= vColor.rgb;');
	};
	m.customProgramCacheKey = () => 'set-glow';
	return m;
}

/**
 * @param {string} id file name under /story/sets/
 * @param {{ lm?: boolean, props?: boolean, look?: Record<string, {r?:number,n?:number,m?:number,tint?:string}> }} [o] look overrides per material name
 */
export async function loadSet(id, { lm = true, props = false, sun = true, look = {} } = {}) {
	const [g, light, pc, pn] = await Promise.all([
		loadModel(`sets/${id}.glb`),
		lm ? loadTexture(`sets/${id}_lm.webp`, { srgb: true, mips: false, full: true }) : null,
		props ? loadTexture(`sets/${id}_pc.webp`, { srgb: true }) : null,
		props ? loadTexture(`sets/${id}_pn.webp`) : null
	]);
	const root = g.scene.getObjectByName('set') ?? g.scene.children[0];
	const extras = root.userData;
	if (light) light.channel = 1;
	const uBake = bakeUniform(Math.PI * extras.lightScale);
	const mats = new Map(), jobs = [];
	const material = (name) => {
		if (mats.has(name)) return mats.get(name);
		const [full, tail] = name.split('~'), kind = tail ?? 'l', [base, variant] = full.split('.');
		if (kind === 'f') {
			const m = leafMaterial(null);
			m.name = name;
			jobs.push(loadTexture('tex/leaf.webp', { srgb: true }).then((t) => (m.map = t)));
			mats.set(name, m);
			return m;
		}
		if (base === 'facade') {
			const m = facadeMaterial(variant, uBake);
			m.name = name;
			jobs.push(loadTexture('tex/rooms.webp', { srgb: true, full: true }).then((t) => (m.userData.rooms.value = t)));
			mats.set(name, m);
			return m;
		}
		const o = { ...(SCAN[base] ?? {}), ...(look[full] ?? {}) }, scan = base in SCAN, isProps = base === 'props', plain = PLAIN[base] ?? [0.6, 0];
		const m = new THREE.MeshStandardMaterial({
			vertexColors: true,
			color: scan ? new THREE.Color(2, 2, 2) : new THREE.Color(1, 1, 1),
			roughness: scan ? (o.r ?? 1) : isProps ? 1 : (o.r ?? plain[0]),
			metalness: scan ? (o.m ?? 0) : isProps ? 1 : (o.m ?? plain[1]),
			lightMap: kind === 'l' ? light : null
		});
		if (o.tint) m.color.multiply(new THREE.Color(o.tint));
		m.name = name;
		const n = (o.n ?? 1) * (isProps ? 0.9 : 1);
		m.normalScale.set(n, -n);
		if (isProps) {
			m.map = pc;
			m.normalMap = pn;
		}
		if (scan)
			jobs.push(
				Promise.all([loadTexture(`tex/${base}_c.webp`, { srgb: true, repeat: true }), loadTexture(`tex/${base}_n.webp`, { repeat: true })]).then(([c, nn]) => {
					m.map = c;
					m.normalMap = nn;
				})
			);
		if (base === 'glass') {
			m.transparent = true;
			m.opacity = 0.22;
			m.depthWrite = false;
		}
		patch(m, { kind, scan, props: isProps, mirror: variant === 'mirror' || variant === 'wet', wet: variant === 'wet', glass: base === 'glass', sun, uBake });
		mats.set(name, m);
		return m;
	};
	const objects = {}, glows = {}, meshes = {};
	root.traverse((ob) => {
		if (ob.name.startsWith('obj:') || ob.name.startsWith('obj')) {
			const n = (ob.userData.name ?? ob.name).replace(/^obj:?/, '');
			if (!ob.isMesh) objects[n] = ob;
		}
		if (!ob.isMesh) return;
		ob.userData.set = true; // shadows are decided here, not by the engine
		const src = ob.material.name, [mat, tag] = (ob.userData.name ?? ob.name).split('|');
		if (src === 'glow') {
			ob.material = glowMaterial(ob.userData.gain ?? 1);
			(glows[tag ?? 'glow'] ??= []).push(ob);
			ob.userData.noShadow = true;
			return;
		}
		ob.material = material(src);
		// a room must not block the key light that shapes the people inside it
		ob.castShadow = (sun || src.endsWith('~o')) && !/^(glass|rubber)/.test(src); // wires are too thin for a shadow map
		ob.receiveShadow = true;
		(meshes[mat] ??= []).push(ob);
	});
	await Promise.all(jobs);
	return { group: root, extras, objects, glows, meshes, uBake, bake: uBake.value, materials: mats };
}
