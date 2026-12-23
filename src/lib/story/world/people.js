// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// People.
//
// Every person is a real sculpted, textured and rigged model (see README → "How the graphics are
// made"). The models share one 67-bone skeleton, so the same poses drive everybody:
//  · skin    light softens and reddens where it wraps around the face, and glows through ears
//  · hair    thousands of ribbon locks lit like strands (two shifted highlights along the hair)
//  · eyes    wet cornea over a painted iris; they track the camera and blink
//  · cloth   draped by a cloth solver, folds baked to a normal map, knit detail and soft fuzz on top
//
// Models are bound in a relaxed stance while the poses below are written for a straight one (arms
// hanging, palms in). Each bone carries D, the turn from its bind stance to the straight stance, so a
// pose rotation R becomes  D(parent)⁻¹ · R · D(bone).

import * as THREE from 'three';
import { loadModel, loadTexture } from './assets.js';

const TAU = Math.PI * 2;

/** soft light from behind that separates people from the scene; the engine sets it per place */
export const RIM = { uRim: { value: 0.35 }, uRimColor: { value: new THREE.Color('#ffd9b5') } };

// ── shading ─────────────────────────────────────────────────────────────────

const PARS = THREE.ShaderChunk.lights_physical_pars_fragment;
const must = (src, a, b) => {
	if (!src.includes(a)) throw new Error('shader patch target missing: ' + a.slice(0, 60));
	return src.replace(a, b);
};

const NL = 'vec3 irradiance = dotNL * directLight.color;';
const DIFF = 'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );';

/** shared: ambient occlusion from vertex colour red, and the rim light */
function base(sh, { ao = 'vColor.r', rim = 1 } = {}) {
	sh.uniforms.uRim = RIM.uRim;
	sh.uniforms.uRimColor = RIM.uRimColor;
	sh.fragmentShader = must(sh.fragmentShader, 'void main() {', 'uniform float uRim;\nuniform vec3 uRimColor;\nvoid main() {');
	if (ao) {
		sh.fragmentShader = must(sh.fragmentShader, '#include <color_fragment>', '');
		sh.fragmentShader = must(
			sh.fragmentShader,
			'#include <aomap_fragment>',
			`#include <aomap_fragment>
			{
				float vAO = ${ao};
				reflectedLight.indirectDiffuse *= computeMultiBounceOcclusion( vAO, material.diffuseContribution );
				reflectedLight.indirectSpecular *= mix( vAO * vAO, 1.0, 0.15 );
				reflectedLight.directSpecular *= smoothstep( 0.0, 0.55, vAO );
			}`
		);
	}
	sh.fragmentShader = must(
		sh.fragmentShader,
		'#include <opaque_fragment>',
		`{
			float nv = saturate( dot( geometryNormal, geometryViewDir ) );
			float up = saturate( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).y * geometryNormal.y * 0.5 + 0.62 );
			outgoingLight += uRimColor * uRim * ${rim.toFixed(2)} * pow( 1.0 - nv, 3.2 ) * up * ( 0.12 + diffuseColor.rgb );
		}
		#include <opaque_fragment>`
	);
}

export function skinMaterial(tex) {
	const m = new THREE.MeshPhysicalMaterial({
		map: tex.c, normalMap: tex.n, roughnessMap: tex.r ?? null, vertexColors: true,
		roughness: tex.r ? 1 : 0.5, metalness: 0, ior: 1.42, specularIntensity: 0.85, normalScale: new THREE.Vector2(1.15, 1.15)
	});
	m.onBeforeCompile = (sh) => {
		base(sh, { rim: 0.8 });
		let p = must(
			PARS,
			NL,
			`${NL}
			// light softens as it wraps around skin, red the furthest
			float ndlF = dot( geometryNormal, directLight.direction ), ndlS = dot( gSmooth, directLight.direction );
			vec3 bend = vec3( mix( ndlF, ndlS, 0.75 ), mix( ndlF, ndlS, 0.4 ), mix( ndlF, ndlS, 0.2 ) );
			vec3 wr = vec3( 0.34, 0.12, 0.07 );
			vec3 skinIrr = saturate( ( bend + wr ) / ( 1.0 + wr ) ) * directLight.color;
			float thru = pow( saturate( dot( geometryViewDir, - normalize( directLight.direction + gSmooth * 0.45 ) ) ), 3.0 ) * gThin;
			skinIrr += directLight.color * thru * vec3( 1.5, 0.34, 0.16 );`
		);
		p = must(p, DIFF, 'reflectedLight.directDiffuse += skinIrr * diffuseBRDF * ( 1.0 - F );');
		sh.fragmentShader = must(sh.fragmentShader, '#include <lights_physical_pars_fragment>', `vec3 gSmooth;\nfloat gThin;\n${p}`);
		sh.fragmentShader = must(
			sh.fragmentShader,
			'#include <lights_physical_fragment>',
			`gSmooth = nonPerturbedNormal;\ngThin = ${tex.r ? 'texture2D( roughnessMap, vRoughnessMapUv ).r' : 'vColor.g'};\n#include <lights_physical_fragment>`
		);
	};
	m.customProgramCacheKey = () => 'skin' + (tex.r ? 1 : 0);
	return m;
}

export function eyeMaterial(map) {
	const m = new THREE.MeshPhysicalMaterial({ map, roughness: 0.42, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, specularIntensity: 0.4 });
	m.onBeforeCompile = (sh) => {
		base(sh, { ao: null, rim: 0 });
		sh.vertexShader = must(sh.vertexShader, 'void main() {', 'varying vec3 vEyeN;\nvoid main() {\nvEyeN = normal;');
		sh.fragmentShader = must(sh.fragmentShader, 'uniform float uRim;', 'varying vec3 vEyeN;\nuniform float uRim;');
		sh.fragmentShader = must(
			sh.fragmentShader,
			'#include <color_fragment>',
			`#include <color_fragment>
			// the upper lid and lashes shade the eyeball, the corners fall off
			vec3 en = normalize( vEyeN );
			float lid = smoothstep( 0.62, -0.05, en.y ) * smoothstep( 1.05, 0.35, abs( en.x ) );
			diffuseColor.rgb *= mix( vec3( 0.30, 0.24, 0.23 ), vec3( 0.93, 0.90, 0.88 ), lid );`
		);
		sh.fragmentShader = must(
			sh.fragmentShader,
			'#include <opaque_fragment>',
			`{
				// a window-like catchlight that is always there, so the eyes never go dead
				vec3 h1 = normalize( geometryViewDir + normalize( vec3( -0.42, 0.62, 0.66 ) ) );
				float c1 = smoothstep( 0.9935, 0.9975, dot( geometryNormal, h1 ) );
				vec3 h2 = normalize( geometryViewDir + normalize( vec3( 0.62, 0.05, 0.6 ) ) );
				float c2 = smoothstep( 0.996, 0.9985, dot( geometryNormal, h2 ) );
				outgoingLight += ( c1 * 0.85 + c2 * 0.16 ) * ( 0.35 + 1.6 * reflectedLight.indirectDiffuse + reflectedLight.directDiffuse );
			}
			#include <opaque_fragment>`
		);
	};
	m.customProgramCacheKey = () => 'eye';
	return m;
}

/** strands: textured ribbon locks, or tiny solid hairs (brows, lashes, beard) when there is no map */
export function hairMaterial({ map = null, color = '#0d0a09', sheen = '#4a3a30', msaa = false, gloss = 1 } = {}) {
	const m = new THREE.MeshStandardMaterial({ color, map, vertexColors: true, roughness: 0.62, metalness: 0, side: THREE.DoubleSide });
	if (map) {
		m.alphaTest = msaa ? 0.18 : 0.42;
		m.alphaToCoverage = msaa;
	}
	const uSheen = { value: new THREE.Color(sheen) }, uGloss = { value: gloss };
	m.onBeforeCompile = (sh) => {
		sh.uniforms.uSheen = uSheen;
		sh.uniforms.uGloss = uGloss;
		base(sh, { rim: 0.55 });
		sh.vertexShader = must(sh.vertexShader, 'void main() {', 'attribute vec4 tangent;\nvarying vec3 vStrand;\nvoid main() {');
		sh.vertexShader = must(
			sh.vertexShader,
			'#include <skinnormal_vertex>',
			`#include <skinnormal_vertex>
			vec3 strandT = tangent.xyz;
			#ifdef USE_SKINNING
				strandT = vec4( skinMatrix * vec4( strandT, 0.0 ) ).xyz;
			#endif
			vStrand = normalize( normalMatrix * strandT );`
		);
		const a = PARS.indexOf('void RE_Direct_Physical'), b = PARS.indexOf('\n}', a) + 2;
		const direct = `
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 L = directLight.direction, H = normalize( L + geometryViewDir );
	float w = saturate( ( dot( geometryNormal, L ) + 0.32 ) / 1.32 );
	vec3 t1 = normalize( gStrand + geometryNormal * ( gShift - 0.08 ) ), t2 = normalize( gStrand + geometryNormal * ( gShift + 0.14 ) );
	float d1 = dot( t1, H ), d2 = dot( t2, H );
	float s1 = pow( sqrt( max( 0.0, 1.0 - d1 * d1 ) ), 110.0 ), s2 = pow( sqrt( max( 0.0, 1.0 - d2 * d2 ) ), 22.0 );
	vec3 light = directLight.color * w * gHairAO;
	reflectedLight.directSpecular += light * uGloss * ( s1 * vec3( 0.030 ) + s2 * uSheen * 0.075 * gTone );
	float tl = dot( gStrand, L );
	reflectedLight.directDiffuse += light * mix( sqrt( max( 0.0, 1.0 - tl * tl ) ), 1.0, 0.4 ) * material.diffuseContribution * RECIPROCAL_PI;
}`;
		sh.fragmentShader = must(
			sh.fragmentShader,
			'#include <lights_physical_pars_fragment>',
			`varying vec3 vStrand;\nuniform vec3 uSheen;\nuniform float uGloss;\nvec3 gStrand;\nfloat gShift, gHairAO, gTone;\n${PARS.slice(0, a)}${direct}${PARS.slice(b)}`
		);
		sh.fragmentShader = must(
			sh.fragmentShader,
			'#include <map_fragment>',
			map
				? `vec4 lock = texture2D( map, vMapUv );
				diffuseColor.a *= lock.a;
				gShift = ( lock.r - 0.5 ) * 0.55;
				gTone = 0.35 + 1.1 * lock.g;`
				: 'gShift = 0.0; gTone = 0.7;'
		);
		sh.fragmentShader = must(
			sh.fragmentShader,
			'#include <lights_physical_fragment>',
			`gStrand = normalize( vStrand );
			gHairAO = vColor.r;
			diffuseColor.rgb *= 0.7 + 0.6 * vColor.g;
			#include <lights_physical_fragment>`
		);
		sh.fragmentShader = must(
			sh.fragmentShader,
			'#include <opaque_fragment>',
			`outgoingLight -= reflectedLight.indirectSpecular * 0.45;
			#include <opaque_fragment>`
		);
	};
	m.customProgramCacheKey = () => 'hair' + (map ? 1 : 0);
	return m;
}

/** knit / twill detail tiled over the baked folds */
let knit;
function knitTexture() {
	if (knit) return knit;
	const S = 128, d = new Uint8Array(S * S * 4);
	const h = (x, y) => {
		const u = (x / S) * TAU * 16, v = (y / S) * TAU * 16;
		return Math.sin(u) * 0.5 + 0.5 * Math.sin(v + (Math.floor((x / S) * 32) % 2) * Math.PI) + 0.25 * Math.sin(u * 0.5 + v * 1.5);
	};
	for (let y = 0; y < S; y++)
		for (let x = 0; x < S; x++) {
			const i = (y * S + x) * 4;
			d[i] = 128 + 58 * (h(x - 1, y) - h(x + 1, y));
			d[i + 1] = 128 + 58 * (h(x, y - 1) - h(x, y + 1));
			d[i + 2] = 160 + 60 * h(x, y);
			d[i + 3] = 255;
		}
	knit = new THREE.DataTexture(d, S, S);
	knit.wrapS = knit.wrapT = THREE.RepeatWrapping;
	knit.magFilter = THREE.LinearFilter;
	knit.minFilter = THREE.LinearMipmapLinearFilter;
	knit.generateMipmaps = true;
	knit.anisotropy = 4;
	knit.needsUpdate = true;
	return knit;
}

export function clothMaterial(tex, { fuzz = 0.5, tile = 46, color = '#ffffff', vao = false } = {}) {
	const m = new THREE.MeshStandardMaterial({
		map: tex.c, normalMap: tex.n ?? null, color,
		...(tex.orm ? { aoMap: tex.orm, roughnessMap: tex.orm, metalnessMap: tex.orm, roughness: 1, metalness: 1 } : { roughness: 0.82, metalness: 0 }),
		vertexColors: vao
	});
	const uF = { value: fuzz }, uT = { value: tile };
	m.onBeforeCompile = (sh) => {
		base(sh, { ao: vao ? 'vColor.r' : null, rim: 0.75 });
		sh.uniforms.uFuzz = uF;
		sh.uniforms.uTile = uT;
		sh.uniforms.tKnit = { value: knitTexture() };
		sh.fragmentShader = must(sh.fragmentShader, 'uniform float uRim;', 'uniform float uFuzz, uTile;\nuniform sampler2D tKnit;\nuniform float uRim;');
		if (tex.n)
			sh.fragmentShader = must(
				sh.fragmentShader,
				'#include <normal_fragment_maps>',
				THREE.ShaderChunk.normal_fragment_maps.replace(
					'mapN.xy *= normalScale;',
					`mapN.xy *= normalScale;
					vec3 kn = texture2D( tKnit, vNormalMapUv * uTile ).xyz;
					mapN.xy += ( kn.xy - 0.5 ) * 0.62 * ( 1.0 - metalnessFactor );
					diffuseColor.rgb *= 0.72 + 0.45 * kn.z;`
				)
			);
		sh.fragmentShader = must(
			sh.fragmentShader,
			'#include <lights_physical_fragment>',
			`{
				float g = 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) );
				diffuseColor.rgb += uFuzz * ( 1.0 - metalnessFactor ) * pow( g, 2.6 ) * ( 0.10 + 0.45 * diffuseColor.rgb );
			}
			#include <lights_physical_fragment>`
		);
	};
	m.customProgramCacheKey = () => `cloth${vao ? 1 : 0}${tex.n ? 1 : 0}${tex.orm ? 1 : 0}`;
	return m;
}

// ── loading ─────────────────────────────────────────────────────────────────

const templates = new Map();
const pending = new Map();
let OPT = { msaa: false, anisotropy: 4 };
export const configurePeople = (o) => (OPT = { ...OPT, ...o });
const texture = (name, srgb = false) => loadTexture('people/' + name, { srgb });

/** pull bones, geometry and rest data out of a loaded model */
function template(gltf, materials) {
	const root = gltf.scene.getObjectByName('me') ?? gltf.scene.children[0];
	const T = { bones: [], meshes: [], extras: root.userData, materials };
	const walk = (o, parent) => {
		if (o.isSkinnedMesh || o.isMesh) return;
		const i = T.bones.length;
		T.bones.push({ name: o.name, parent, p: o.position.clone(), D: new THREE.Quaternion(...(o.userData.D ?? [0, 0, 0, 1])) });
		o.children.forEach((c) => walk(c, i));
	};
	root.children.forEach((c) => !c.isMesh && walk(c, -1));
	const names = T.bones.map((b) => b.name);
	gltf.scene.traverse((o) => {
		if (!o.isSkinnedMesh) return;
		// remap this mesh's joint order onto the shared skeleton
		const map = o.skeleton.bones.map((b) => names.indexOf(b.name));
		const inv = names.map(() => new THREE.Matrix4());
		o.skeleton.boneInverses.forEach((m, k) => inv[map[k]].copy(m));
		if (map.some((v, k) => v !== k)) {
			const a = o.geometry.attributes.skinIndex;
			for (let k = 0; k < a.count; k++) a.setXYZW(k, map[a.getX(k)], map[a.getY(k)], map[a.getZ(k)], map[a.getW(k)]);
		}
		T.meshes.push({ name: o.name, geometry: o.geometry, inverses: inv, bind: o.bindMatrix.clone(), morphs: o.morphTargetDictionary ?? null });
	});
	return T;
}

async function loadMe(lite) {
	const t = (n, s) => texture(`me-${n}.webp`, s);
	const [g, sc, sn, sr, cc, cn, co, hc, hn, hair, eye] = await Promise.all([
		loadModel(`people/${lite ? 'me-lite' : 'me'}.glb`),
		t('skin_c', true), t('skin_n'), t('skin_r'), t('cloth_c', true), t('cloth_n'), t('cloth_orm'), t('shoes_c', true), t('shoes_n'),
		texture('hair.webp'), texture('eye.webp', true)
	]);
	const M = (templates.get('me') ?? templates.get('me-lite'))?.materials ?? {
		skin: skinMaterial({ c: sc, n: sn, r: sr }),
		eyes: eyeMaterial(eye),
		hair: hairMaterial({ map: hair, msaa: OPT.msaa }),
		fine: hairMaterial({ color: '#0b0807', gloss: 0.5 }),
		cloth: clothMaterial({ c: cc, n: cn, orm: co }),
		shoes: clothMaterial({ c: hc, n: hn }, { fuzz: 0.1, tile: 0, vao: true })
	};
	return template(g, M);
}

async function loadCast(id) {
	const [g, c, n, hair, eye] = await Promise.all([
		loadModel(`people/${id}.glb`), texture(`${id}_c.webp`, true), texture(`${id}_n.webp`), texture(`${id}_h.webp`).catch(() => null), texture('eye.webp', true)
	]);
	const x = g.scene.children[0]?.userData ?? {};
	return template(g, {
		skin: skinMaterial({ c, n }),
		eyes: eyeMaterial(eye),
		hair: hair && hairMaterial({ map: hair, msaa: OPT.msaa, color: x.hairColor ?? '#0d0a09' }),
		fine: hairMaterial({ color: x.fineColor ?? '#0b0807', gloss: 0.5 }),
		cloth: clothMaterial({ c, n }, { fuzz: 0.3, tile: 96, vao: true })
	});
}

/** make sure a character is in memory: 'me', 'me-lite', or a cast id */
const _h = new THREE.Vector3();
export function loadPerson(id) {
	if (templates.has(id)) return Promise.resolve(templates.get(id));
	if (!pending.has(id))
		pending.set(id, (id.startsWith('me') ? loadMe(id === 'me-lite') : loadCast(id)).then((T) => {
			templates.set(id, T);
			return T;
		}).catch((e) => {
			pending.delete(id);
			throw e;
		}));
	return pending.get(id);
}

// ── poses ───────────────────────────────────────────────────────────────────

const KEYS = [
	'body.rx', 'body.ry', 'body.y', 'body.z', 'hips.rx', 'hips.rz',
	'spine.rx', 'spine.ry', 'spine.rz', 'head.rx', 'head.ry', 'head.rz',
	'shL.rx', 'shL.ry', 'shL.rz', 'elL.rx', 'elL.ry', 'wrL.rx', 'wrL.ry', 'wrL.rz',
	'shR.rx', 'shR.ry', 'shR.rz', 'elR.rx', 'elR.ry', 'wrR.rx', 'wrR.ry', 'wrR.rz',
	'hipL.rx', 'hipL.ry', 'hipL.rz', 'knL.rx', 'anL.rx',
	'hipR.rx', 'hipR.ry', 'hipR.rz', 'knR.rx', 'anR.rx'
];

// seated on a 0.46 m seat: the pelvis drops, thighs level, shins down
const SIT = { 'body.y': -0.38, 'hipL.rx': -1.52, 'hipR.rx': -1.52, 'knL.rx': 1.5, 'knR.rx': 1.5, 'hipL.rz': 0.09, 'hipR.rz': -0.09, 'hipL.ry': 0.06, 'hipR.ry': -0.06 };
const ARMS_DOWN = { 'shL.rz': 0.14, 'shR.rz': -0.14, 'shL.rx': 0.03, 'shR.rx': 0.03, 'elL.rx': -0.24, 'elR.rx': -0.24, 'elL.ry': -0.1, 'elR.ry': 0.1 };
const CONTRA = { 'hips.rz': 0.035, 'hipL.rz': -0.01, 'hipR.rz': -0.045, 'hipR.ry': -0.16, 'hipL.ry': 0.1, 'knR.rx': 0.1, 'anR.rx': -0.06, 'spine.rz': -0.02 };

/** @type {Record<string, (t:number, ph:number)=>Record<string,number>>} */
export const POSES = {
	idle: (t, ph) => ({
		...ARMS_DOWN, ...CONTRA,
		'spine.rx': 0.02 * Math.sin(t * 1.3 + ph),
		'hips.rz': 0.03 + 0.02 * Math.sin(t * 0.35 + ph),
		'head.ry': 0.12 * Math.sin(t * 0.45 + ph), 'head.rx': 0.03 * Math.sin(t * 0.8 + ph)
	}),
	stand: (t, ph) => ({ ...ARMS_DOWN, ...CONTRA, 'spine.rx': 0.015 * Math.sin(t * 1.3 + ph) }),
	walk: (t) => {
		const p = t * 7.5;
		const s = Math.sin(p);
		return {
			'body.y': 0.03 * Math.abs(Math.cos(p)) - 0.02,
			'hipL.rx': -0.45 * s, 'hipR.rx': 0.45 * s,
			'knL.rx': Math.max(0, 0.75 * Math.sin(p + 1.4)), 'knR.rx': Math.max(0, -0.75 * Math.sin(p + 1.4)),
			'shL.rx': 0.38 * s, 'shR.rx': -0.38 * s, 'shL.rz': 0.12, 'shR.rz': -0.12,
			'elL.rx': -0.3, 'elR.rx': -0.3, 'spine.ry': 0.06 * s
		};
	},
	wave: (t) => ({
		...ARMS_DOWN, ...CONTRA,
		// upper arm out to the side, twisted so the elbow bends upward; the forearm swings
		'shR.rx': -1.45, 'shR.rz': -1.12, 'shR.ry': 0.25, 'elR.rx': -1.62 + 0.24 * Math.sin(t * 6.4), 'elR.ry': 0, 'wrR.rz': 0.14 * Math.sin(t * 6.4 + 0.9),
		'spine.rz': 0.03, 'head.rz': 0.05, 'spine.rx': 0.012 * Math.sin(t * 1.3)
	}),
	sit: (t, ph) => ({ ...SIT, 'shL.rz': 0.12, 'shR.rz': -0.12, 'elL.rx': -0.9, 'elR.rx': -0.9, 'shL.rx': -0.25, 'shR.rx': -0.25, 'elL.ry': -0.25, 'elR.ry': 0.25, 'spine.rx': 0.03 + 0.02 * Math.sin(t * 1.2 + ph) }),
	listen: (t, ph) => ({
		...SIT,
		'shL.rx': -0.45, 'shR.rx': -0.45, 'shL.rz': 0.14, 'shR.rz': -0.14, 'elL.rx': -1.05, 'elR.rx': -1.05, 'elL.ry': -0.5, 'elR.ry': 0.5,
		'spine.rx': 0.1 + 0.02 * Math.sin(t * 1.1 + ph), 'head.rx': -0.05 + 0.04 * Math.sin(t * 0.7 + ph), 'head.rz': 0.06 * Math.sin(ph * 3)
	}),
	write: (t, ph) => ({
		...SIT,
		'shL.rx': -0.55, 'shR.rx': -0.62, 'shL.rz': 0.16, 'shR.rz': -0.1, 'elL.rx': -1.0, 'elR.rx': -0.95 + 0.05 * Math.sin(t * 6 + ph), 'elL.ry': -0.4, 'elR.ry': 0.35,
		'spine.rx': 0.22, 'head.rx': 0.3
	}),
	type: (t) => ({
		...SIT,
		// finger tips rest on keys 0.735 m above the floor, 0.54 m in front of the seat
		'shL.rx': -0.6, 'shR.rx': -0.6, 'shL.rz': 0.15, 'shR.rz': -0.15,
		'elL.rx': -1.16 + 0.015 * Math.sin(t * 9), 'elR.rx': -1.16 + 0.015 * Math.sin(t * 9 + 1.7), 'elL.ry': -0.15, 'elR.ry': 0.15, 'wrL.ry': -1.15, 'wrR.ry': 1.15, 'wrL.rx': 0.12, 'wrR.rx': 0.12,
		'head.rx': 0.14, 'spine.rx': 0.1
	}),
	drive: (t) => ({
		...SIT,
		'shL.rx': -1.1, 'shR.rx': -1.1, 'shL.rz': 0.2, 'shR.rz': -0.2, 'elL.rx': -0.35, 'elR.rx': -0.35,
		'spine.rx': 0.05 + 0.02 * Math.sin(t * 9), 'head.rx': -0.04
	}),
	teach: (t) => ({
		...CONTRA,
		'shR.rz': -1.3 + 0.08 * Math.sin(t * 2.2), 'shR.rx': -0.35, 'elR.rx': -0.35,
		'shL.rz': 0.14, 'shL.rx': -0.4, 'elL.rx': -1.25, 'elL.ry': -0.4,
		'spine.ry': -0.12, 'head.ry': -0.3, 'spine.rx': 0.02 * Math.sin(t * 1.5)
	}),
	talk: (t, ph) => ({
		...ARMS_DOWN, ...CONTRA,
		'shR.rx': -0.45 + 0.1 * Math.sin(t * 2.3 + ph), 'shR.rz': -0.18, 'elR.rx': -1.0 + 0.15 * Math.sin(t * 2.9 + ph), 'elR.ry': 0.35, 'wrR.ry': -0.5,
		'head.rz': 0.04 * Math.sin(t * 1.4 + ph), 'spine.rx': 0.02
	}),
	cheer: (t) => ({
		'body.y': 0.06 * Math.abs(Math.sin(t * 4.5)),
		'shL.rz': 2.55 + 0.1 * Math.sin(t * 9), 'shR.rz': -2.55 - 0.1 * Math.sin(t * 9), 'shL.rx': -0.15, 'shR.rx': -0.15,
		'elL.rx': -0.35, 'elR.rx': -0.35, 'head.rx': -0.12, 'hipL.rz': 0.07, 'hipR.rz': -0.07
	}),
	clap: (t, ph) => {
		const c = Math.sin(t * 9 + ph);
		return {
			'shL.rx': -0.62, 'shR.rx': -0.62, 'shL.rz': 0.16 + 0.05 * c, 'shR.rz': -0.16 - 0.05 * c,
			'elL.rx': -1.35, 'elR.rx': -1.35, 'elL.ry': -0.58 + 0.12 * c, 'elR.ry': 0.58 - 0.12 * c, 'head.rx': -0.08, 'body.y': 0.012 * Math.abs(c), 'hipL.rz': 0.05, 'hipR.rz': -0.05
		};
	},
	carry: (t) => ({
		'shL.rx': -0.85, 'shR.rx': -0.85, 'shL.rz': 0.18, 'shR.rz': -0.18,
		'elL.rx': -0.8, 'elR.rx': -0.8, 'elL.ry': -0.5, 'elR.ry': 0.5, 'spine.rx': -0.07 + 0.015 * Math.sin(t * 1.6), 'hipL.rz': 0.06, 'hipR.rz': -0.06
	}),
	work: (t, ph) => ({
		'shL.rx': -0.75, 'shR.rx': -0.75 + 0.12 * Math.sin(t * 2.2 + ph), 'shL.rz': 0.15, 'shR.rz': -0.15,
		'elL.rx': -0.7, 'elR.rx': -0.75 + 0.1 * Math.sin(t * 2.6 + ph), 'elL.ry': -0.4, 'elR.ry': 0.4, 'wrL.ry': -0.7, 'wrR.ry': 0.7,
		'spine.rx': 0.24, 'head.rx': 0.32, 'hipL.rz': 0.05, 'hipR.rz': -0.05
	}),
	handshake: (t) => ({
		...ARMS_DOWN, 'hipL.rz': 0.05, 'hipR.rz': -0.06,
		'shR.rx': -0.85, 'shR.rz': -0.08, 'elR.rx': -0.45 + 0.08 * Math.sin(t * 9), 'elR.ry': 0.3,
		'spine.rx': 0.06
	}),
	laptop: (t) => ({
		...SIT,
		'hipL.rx': -1.3, 'hipR.rx': -1.3, 'knL.rx': 1.75, 'knR.rx': 1.75,
		'shL.rx': -0.55, 'shR.rx': -0.55, 'shL.rz': 0.14, 'shR.rz': -0.14,
		'elL.rx': -0.95 + 0.02 * Math.sin(t * 9), 'elR.rx': -0.95 + 0.02 * Math.sin(t * 9 + 1.5), 'elL.ry': -0.2, 'elR.ry': 0.2, 'wrL.ry': -1.15, 'wrR.ry': 1.15,
		'head.rx': 0.26, 'spine.rx': 0.12
	}),
	skydive: (t) => ({
		'body.rx': 1.25,
		'shL.rz': 1.7 + 0.1 * Math.sin(t * 6), 'shR.rz': -1.7 - 0.1 * Math.sin(t * 6),
		'elL.rx': -0.6, 'elR.rx': -0.6,
		'hipL.rz': 0.28, 'hipR.rz': -0.28, 'knL.rx': 0.7 + 0.1 * Math.sin(t * 7), 'knR.rx': 0.7 + 0.1 * Math.sin(t * 7 + 1),
		'head.rx': -0.7
	}),
	point: (t) => ({
		...ARMS_DOWN, ...CONTRA,
		'shR.rx': -1.4, 'shR.rz': -0.15, 'elR.rx': -0.12, 'elR.ry': 0, 'head.ry': -0.1, 'spine.ry': 0.05 * Math.sin(t)
	}),
	hold: (t, ph) => ({
		// cupping something at chest height (the candle in the prologue)
		...CONTRA,
		'shL.rx': -0.38, 'shR.rx': -0.38, 'shL.rz': 0.1, 'shR.rz': -0.1,
		'elL.rx': -1.42, 'elR.rx': -1.42, 'elL.ry': -0.5, 'elR.ry': 0.5, 'wrL.ry': 0.7, 'wrR.ry': -0.7,
		'spine.rx': 0.02 * Math.sin(t * 1.2 + ph), 'head.rx': 0.05
	})
};

/** how much each pose lets the head follow the camera */
const LOOK = { idle: 1, stand: 0.6, walk: 0.4, wave: 1, sit: 0.8, listen: 0.5, write: 0.15, type: 0.25, drive: 0.35, teach: 0.6, talk: 0.7, cheer: 0.7, clap: 0.5, carry: 0.7, work: 0.2, handshake: 0.5, laptop: 0.3, skydive: 0, point: 0.5, hold: 0.85 };
const SMILE = { wave: 0.75, cheer: 1, handshake: 0.7, clap: 0.6, hold: 0.25, idle: 0.3, teach: 0.35, talk: 0.35 };

// finger curl per joint [knuckle, middle, tip] for index → little, and the thumb [in, bend, tip]
const HAND = {
	relax: { f: [[0.16, 0.34, 0.2], [0.24, 0.42, 0.24], [0.3, 0.48, 0.28], [0.34, 0.5, 0.3]], th: [0.12, 0.12, 0.1], s: 0 },
	open: { f: [[0.02, 0.08, 0.05], [0, 0.06, 0.04], [0.02, 0.08, 0.05], [0.05, 0.12, 0.08]], th: [-0.12, 0, 0], s: 0.13 },
	flat: { f: [[0.06, 0.12, 0.06], [0.06, 0.12, 0.06], [0.07, 0.13, 0.07], [0.08, 0.15, 0.08]], th: [0.05, 0.05, 0.05], s: 0.02 },
	fist: { f: [[1.25, 1.55, 0.9], [1.3, 1.6, 0.95], [1.32, 1.6, 0.95], [1.35, 1.55, 0.95]], th: [0.55, 0.6, 0.6], s: 0 },
	grip: { f: [[0.75, 0.95, 0.55], [0.8, 1.0, 0.55], [0.82, 1.0, 0.55], [0.85, 1.0, 0.55]], th: [0.4, 0.3, 0.3], s: 0 },
	pen: { f: [[0.75, 0.7, 0.35], [0.85, 0.85, 0.45], [1.05, 1.1, 0.6], [1.15, 1.15, 0.65]], th: [0.45, 0.4, 0.3], s: 0 },
	type: { f: [[0.3, 0.6, 0.35], [0.34, 0.66, 0.38], [0.34, 0.66, 0.38], [0.3, 0.62, 0.36]], th: [0.1, 0.15, 0.1], s: 0.05 },
	cup: { f: [[0.45, 0.5, 0.3], [0.48, 0.55, 0.32], [0.5, 0.58, 0.34], [0.52, 0.6, 0.36]], th: [0.2, 0.2, 0.15], s: 0.02 },
	shake: { f: [[0.35, 0.5, 0.3], [0.38, 0.55, 0.32], [0.42, 0.6, 0.34], [0.46, 0.62, 0.36]], th: [0.05, 0.2, 0.2], s: 0 },
	point: { f: [[0.02, 0.05, 0.03], [1.2, 1.4, 0.8], [1.25, 1.45, 0.85], [1.3, 1.45, 0.85]], th: [0.45, 0.5, 0.4], s: 0 }
};
const HANDS = {
	wave: ['relax', 'open'], write: ['flat', 'pen'], type: ['type', 'type'], laptop: ['type', 'type'], drive: ['grip', 'grip'], teach: ['cup', 'pen'], talk: ['relax', 'open'], cheer: ['fist', 'fist'],
	clap: ['flat', 'flat'], carry: ['cup', 'cup'], work: ['cup', 'cup'], handshake: ['relax', 'shake'], skydive: ['open', 'open'], point: ['relax', 'point'], hold: ['cup', 'cup']
};

/** soft dark spots where shoes meet the ground; the baked light cannot know about people who move */
let contactGeo, contactMat;
function contactPatch() {
	if (!contactGeo) {
		contactGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
		contactMat = new THREE.ShaderMaterial({
			transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
			vertexShader: 'varying vec2 vUv;\nvoid main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
			fragmentShader: 'varying vec2 vUv;\nvoid main() { float d = dot( vUv, vUv ); float a = 0.62 * pow( max( 0.0, 1.0 - d ), 2.4 ); if ( a < 0.004 ) discard; gl_FragColor = vec4( 0.0, 0.0, 0.0, a ); }'
		});
	}
	const m = new THREE.Mesh(contactGeo, contactMat);
	m.renderOrder = 1;
	m.userData.noProbe = true;
	m.castShadow = m.receiveShadow = false;
	return m;
}

const FINGERS = [2, 3, 4, 5];
/** hip height of the person the seated poses were written for */
const HIP = 0.93;
const _v = new THREE.Vector3(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4();

export class Person {
	/**
	 * @param {string} id 'me' or a cast member; must already be loaded with loadPerson()
	 * @param {{ s?: number, pose?: string, shadow?: boolean, tint?: string }} [o]
	 */
	constructor(id = 'me', o = {}) {
		const T = templates.get(id) ?? templates.get('me') ?? templates.get('me-lite');
		if (!T) throw new Error(`character "${id}" is not loaded`);
		this.id = id;
		this.J = T.extras.J;
		// seats have one height for everybody: shorter legs, less far down
		this.seat = HIP - (this.J?.hipL?.[1] ?? HIP);
		this.eyeH = this.J?.eyL?.[1] ?? 1.62;
		/** friendliness of the resting face */
		this.warmth = o.warmth ?? (id.startsWith('me') ? 0.25 : 0.42);
		this.root = new THREE.Group();
		this.root.scale.setScalar(o.s ?? 1);
		const bones = T.bones.map((d) => {
			const b = new THREE.Bone();
			b.name = d.name;
			b.position.copy(d.p);
			return b;
		});
		T.bones.forEach((d, i) => d.parent >= 0 && bones[d.parent].add(bones[i]));
		this.root.add(bones[0]);
		this.b = Object.fromEntries(T.bones.map((d, i) => [d.name, bones[i]]));
		/** @type {Record<string, [THREE.Quaternion, THREE.Quaternion]>} */
		this.D = Object.fromEntries(T.bones.map((d) => [d.name, [d.parent >= 0 ? T.bones[d.parent].D.clone().invert() : new THREE.Quaternion(), d.D]]));
		this.hipsY = this.b.hips.position.y + (T.extras.drop ?? 0);
		this.meshes = [];
		this.morph = [];
		const skel = new Map();
		for (const m of T.meshes) {
			const mat = T.materials[m.name];
			if (!mat) continue;
			const s = new THREE.SkinnedMesh(m.geometry, o.tint && m.name === 'cloth' ? tinted(mat, o.tint) : mat);
			s.name = m.name;
			const key = m.inverses[0].elements.join();
			if (!skel.has(key)) skel.set(key, new THREE.Skeleton(bones, m.inverses));
			s.bind(skel.get(key), m.bind);
			s.frustumCulled = false;
			s.castShadow = (o.shadow ?? true) && m.name !== 'eyes' && m.name !== 'fine';
			s.receiveShadow = m.name !== 'eyes';
			this.root.add(s);
			this.meshes.push(s);
			if (m.morphs) this.morph.push(s);
		}
		// one patch per shoe and a wide faint one between them
		this.contact = o.contact === false ? null : [contactPatch(), contactPatch(), contactPatch()];
		if (this.contact) {
			this.contact[0].scale.set(0.3, 1, 0.46);
			this.contact[1].scale.set(0.3, 1, 0.46);
			this.contact[2].scale.set(0.95, 1, 0.8);
			this.root.add(...this.contact);
		}
		this.mesh = this.meshes[0];
		this.body = this.b.body;
		this.head = this.b.head;
		this.chest = this.b.chest;
		// anchors in the palms, turned so their axes match the straight stance
		const palm = (s) => {
			const g = new THREE.Group(), d = this.D['wr' + s][1].clone().invert();
			g.quaternion.copy(d);
			g.position.set(s === 'L' ? -0.03 : 0.03, -0.085, 0.012).applyQuaternion(d);
			this.b['wr' + s].add(g);
			return g;
		};
		this.handL = palm('L');
		this.handR = palm('R');
		/** @type {Record<string, number>} */
		this.cur = Object.fromEntries(KEYS.map((k) => [k, 0]));
		this.fing = { L: new Float32Array(16), R: new Float32Array(16) };
		this.handPose = null;
		this.pose = o.pose ?? 'idle';
		this.t = Math.random() * 10;
		this.ph = Math.random() * TAU;
		this.look = new THREE.Vector3();
		this.lookOn = false;
		this.yaw = this.pitch = this.eyeX = this.eyeY = 0;
		this.blinkAt = 1 + Math.random() * 3;
		this.face = { blink: 0, smile: 0, talk: 0, brow: 0 };
		this.update(0, true);
	}

	/** @param {string} name */
	setPose(name) {
		this.pose = name;
		return this;
	}

	/** override the fingers of the current pose: setHands('grip', 'pen'), or null to go back */
	setHands(l, r = l) {
		this.handPose = l ? [l, r] : null;
		return this;
	}

	setAccent() {}

	/** a point between the eyes, in the world @param {THREE.Vector3} out */
	eyesAt(out) {
		return this.root.getWorldPosition(out).add(_h.set(0, 1.6 * this.root.scale.y, 0));
	}

	/** @param {THREE.Vector3} worldPos */
	lookAt(worldPos) {
		this.look.copy(worldPos);
		this.lookOn = true;
	}

	/** set a bone from a rotation written in the straight stance */
	turn(name, x, y, z, order = 'XYZ') {
		const [a, c] = this.D[name];
		this.b[name].quaternion.copy(a).multiply(_q.setFromEuler(_e.set(x, y, z, order))).multiply(c);
	}

	/** @param {number} dt */
	update(dt, snap = false) {
		this.t += dt;
		const target = (POSES[this.pose] ?? POSES.idle)(this.t, this.ph);
		const k = snap ? 1 : 1 - Math.exp(-dt * 8);
		const c = this.cur;
		if (target['hipL.rx'] < -1 && target['body.y']) target['body.y'] += this.seat;
		for (const key of KEYS) c[key] += ((target[key] ?? 0) - c[key]) * k;
		// turn the head (and a little of the spine) toward the camera; the eyes lead
		let yaw = 0, pitch = 0, ex = 0, ey = 0;
		const w = LOOK[this.pose] ?? 0;
		if (this.lookOn) {
			this.root.updateWorldMatrix(true, false);
			const p = this.root.worldToLocal(_v.copy(this.look));
			p.y -= this.eyeH + c['body.y'];
			const ty = Math.atan2(p.x, p.z) - c['body.ry'], tp = -Math.atan2(p.y, Math.hypot(p.x, p.z));
			yaw = Math.max(-0.85, Math.min(0.85, ty)) * w;
			pitch = Math.max(-0.35, Math.min(0.32, tp)) * w;
			if (Math.abs(ty) < 1.35 && w > 0) {
				ex = Math.max(-0.42, Math.min(0.42, ty - yaw - c['head.ry'] - c['spine.ry']));
				ey = Math.max(-0.22, Math.min(0.26, tp - pitch - c['head.rx'] - c['spine.rx']));
			}
		}
		const kl = snap ? 1 : 1 - Math.exp(-dt * 5), ke = snap ? 1 : 1 - Math.exp(-dt * 16);
		this.yaw += (yaw - this.yaw) * kl;
		this.pitch += (pitch - this.pitch) * kl;
		this.eyeX += (ex - this.eyeX) * ke;
		this.eyeY += (ey - this.eyeY) * ke;
		yaw = this.yaw;
		pitch = this.pitch;

		const b = this.b, breathe = 0.012 * Math.sin(this.t * 1.7 + this.ph);
		b.body.position.set(0, c['body.y'], c['body.z']);
		this.turn('body', c['body.rx'], c['body.ry'], 0);
		b.hips.position.y = this.hipsY;
		this.turn('hips', c['hips.rx'], 0, c['hips.rz']);
		const sx = c['spine.rx'], sy = c['spine.ry'] + yaw * 0.3, sz = c['spine.rz'];
		this.turn('spine', sx * 0.25, sy * 0.25, sz * 0.3 - c['hips.rz'] * 0.3);
		this.turn('spine2', sx * 0.35, sy * 0.35, sz * 0.35 - c['hips.rz'] * 0.3);
		this.turn('chest', sx * 0.4 - breathe * 0.5, sy * 0.4, sz * 0.35 - c['hips.rz'] * 0.3);
		const hx = c['head.rx'] + pitch, hy = c['head.ry'] + yaw * 0.7, hz = c['head.rz'];
		this.turn('neck', hx * 0.4 + breathe * 0.5, hy * 0.4, hz * 0.4);
		this.turn('head', hx * 0.6, hy * 0.6, hz * 0.6);
		this.turn('eyL', this.eyeY, this.eyeX, 0);
		this.turn('eyR', this.eyeY, this.eyeX, 0);
		for (const s of ['L', 'R']) {
			const g = s === 'L' ? 1 : -1, rz = c[`sh${s}.rz`];
			// the collarbone lifts with a raised arm; the arm itself is corrected so it still points where the pose says
			const lift = g * 0.34 * Math.max(0, Math.min(1, (Math.abs(rz) - 0.8) / 1.7)) + g * breathe * 0.8;
			this.turn('cl' + s, 0, 0, lift);
			const [a, d] = this.D['sh' + s];
			_q.setFromEuler(_e.set(c[`sh${s}.rx`], c[`sh${s}.ry`], rz, 'XYZ'));
			_q2.setFromEuler(_e.set(0, 0, -lift, 'XYZ')).multiply(_q);
			b['sh' + s].quaternion.copy(a).multiply(_q2).multiply(d);
			this.turn('el' + s, c[`el${s}.rx`], c[`el${s}.ry`], 0, 'YXZ');
			// half of the wrist's roll happens along the forearm
			const roll = c[`wr${s}.ry`];
			this.turn('tw' + s, 0, roll * 0.55, 0);
			this.turn('wr' + s, c[`wr${s}.rx`], roll * 0.45, c[`wr${s}.rz`]);
			this.turn('hip' + s, c[`hip${s}.rx`], c[`hip${s}.ry`], c[`hip${s}.rz`] - c['hips.rz']);
			this.turn('kn' + s, c[`kn${s}.rx`], 0, 0);
			// soles stay level when the leg swings out
			this.turn('an' + s, c[`an${s}.rx`], 0, -c[`hip${s}.rz`] * 0.9);
		}
		this.fingers(k, snap);
		this.expression(dt, snap);
		if (this.contact) this.ground();
	}

	/** keep the contact shadows under the shoes; they fade when a foot leaves the ground */
	ground() {
		const c = this.contact, up = this.cur['body.rx'] > 0.6;
		let x = 0, z = 0, n = 0;
		this.root.updateWorldMatrix(true, false);
		['L', 'R'].forEach((s, i) => {
			const an = this.b['an' + s];
			let m = an;
			const v = _v.copy(an.position);
			while ((m = m.parent) && m !== this.root) v.applyQuaternion(m.quaternion).add(m.position);
			const lift = Math.max(0, v.y - 0.09), k = up ? 0 : Math.max(0, 1 - lift * 5);
			c[i].visible = k > 0.03;
			c[i].position.set(v.x, 0.004, v.z + 0.045);
			c[i].scale.set(0.3 * (0.6 + 0.4 * k), 1, 0.46 * k + 0.01);
			x += v.x * k;
			z += v.z * k;
			n += k;
		});
		c[2].visible = n > 0.2;
		if (n > 0.2) c[2].position.set(x / n, 0.003, z / n + 0.03);
	}

	fingers(k, snap) {
		const names = this.handPose ?? HANDS[this.pose] ?? ['relax', 'relax'];
		const typing = names[0] === 'type';
		['L', 'R'].forEach((s, i) => {
			const h = HAND[names[i]] ?? HAND.relax, cur = this.fing[s], g = s === 'L' ? -1 : 1;
			let moved = snap || typing;
			const set = (j, v) => {
				const n = cur[j] + (v - cur[j]) * k;
				if (Math.abs(n - cur[j]) > 1e-4) moved = true;
				cur[j] = n;
			};
			h.f.forEach((f, a) => f.forEach((v, j) => set(a * 3 + j, v)));
			h.th.forEach((v, j) => set(12 + j, v));
			set(15, h.s);
			if (!moved) return;
			FINGERS.forEach((n, a) => {
				const tap = typing ? 0.16 * Math.max(0, Math.sin(this.t * (9 + a * 2.3) + a * 1.9 + i * 2.6)) : 0;
				// curl about the front-back axis of a hanging hand, spread about its thickness
				this.turn(`f${n}1${s}`, (1.5 - a) * cur[15], 0, g * (cur[a * 3] + tap));
				this.turn(`f${n}2${s}`, 0, 0, g * (cur[a * 3 + 1] + tap * 0.4));
				this.turn(`f${n}3${s}`, 0, 0, g * cur[a * 3 + 2]);
			});
			this.turn(`f11${s}`, 0.25 * cur[12], g * cur[12] * 1.1, 0, 'YXZ');
			this.turn(`f12${s}`, 0.5 * cur[13], g * cur[13] * 0.6, 0, 'YXZ');
			this.turn(`f13${s}`, 0.6 * cur[14], g * cur[14] * 0.5, 0, 'YXZ');
		});
	}

	expression(dt, snap) {
		const f = this.face, k = snap ? 1 : 1 - Math.exp(-dt * 5);
		this.blinkAt -= dt;
		if (this.blinkAt < -0.16) this.blinkAt = 1.6 + Math.random() * 3.6;
		f.blink = Math.max(0.16, this.blinkAt < 0 ? Math.sin((-this.blinkAt / 0.16) * Math.PI) : 0);
		f.smile += (Math.max(this.warmth, SMILE[this.pose] ?? 0.15) - f.smile) * k;
		const speaking = this.pose === 'talk' || this.pose === 'teach';
		f.talk += ((speaking ? Math.max(0, Math.sin(this.t * 9.1) * 0.6 + Math.sin(this.t * 13.7) * 0.5) : 0) - f.talk) * (snap ? 1 : 1 - Math.exp(-dt * 18));
		f.brow += (((speaking ? 0.25 : 0) + 0.18 * Math.max(0, Math.sin(this.t * 0.7 + this.ph))) - f.brow) * k;
		for (const m of this.morph) {
			const d = m.morphTargetDictionary, i = m.morphTargetInfluences;
			for (const n in f) if (d[n] !== undefined) i[d[n]] = f[n];
		}
	}
}

const tints = new Map();
function tinted(mat, color) {
	const key = mat.uuid + color;
	if (!tints.has(key)) {
		const m = mat.clone();
		m.onBeforeCompile = mat.onBeforeCompile;
		m.customProgramCacheKey = mat.customProgramCacheKey;
		m.color.set(color);
		tints.set(key, m);
	}
	return tints.get(key);
}
