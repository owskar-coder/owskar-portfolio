// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// The story is one long timeline measured in "units" (one unit ≈ one screen of scroll).
// Each zone contributes camera shots, atmosphere keyframes, colour flashes and panel ranges,
// all in its own local units; this file stitches them into a single sequence.

import * as THREE from 'three';

export const DEFAULT_ATMOS = {
	skyTop: '#0a0a1a',
	skyHorizon: '#1a1a2e',
	skyBottom: '#050508',
	fog: '#14141f',
	fogNear: 20,
	fogFar: 160,
	hemiSky: '#8899cc',
	hemiGround: '#221811',
	hemi: 0.9,
	sun: '#ffe0b0',
	sunI: 1.6,
	sunDir: [0.4, 0.8, 0.3],
	sunGlow: 0,
	stars: 0,
	bloom: 0.8,
	exposure: 1,
	rim: 0.25, // soft rim light on people, from the sky colour
	env: 1, // how strongly the captured surroundings light people and movable things
	dof: 0, // blur behind the subject
	contrast: 1,
	sat: 1,
	vignette: 0.32,
	lift: '#000000', // tint of the shadows
	gain: '#ffffff', // tint of the highlights
	fogSun: 0, // haze lit by the sun
	shadowFar: 40, // metres of live shadows in front of the camera
	sky: null, // photographic sky, see sky.js
	skyTint: '#ffffff',
	skyK: 1,
	skyGain: 1,
	skyRot: 0
};

const COLOR_KEYS = /** @type {const} */ (['skyTop', 'skyHorizon', 'skyBottom', 'fog', 'hemiSky', 'hemiGround', 'sun', 'lift', 'gain', 'skyTint']);
const NUM_KEYS = /** @type {const} */ (['fogNear', 'fogFar', 'hemi', 'sunI', 'sunGlow', 'stars', 'bloom', 'exposure', 'rim', 'env', 'dof', 'contrast', 'sat', 'vignette', 'fogSun', 'shadowFar', 'skyK', 'skyGain', 'skyRot']);

function prepAtmos(a) {
	/** @type {any} */
	const o = { u: a.u };
	for (const k of COLOR_KEYS) o[k] = new THREE.Color(a[k] ?? DEFAULT_ATMOS[k]);
	for (const k of NUM_KEYS) o[k] = a[k] ?? DEFAULT_ATMOS[k];
	o.sky = a.sky ?? DEFAULT_ATMOS.sky;
	o.sunDir = new THREE.Vector3(...(a.sunDir ?? DEFAULT_ATMOS.sunDir)).normalize();
	// where the sun stands in the sky picture, when the live light comes from somewhere else (rooms, stages)
	o.skyDir = new THREE.Vector3(...(a.skyDir ?? a.sunDir ?? DEFAULT_ATMOS.sunDir)).normalize();
	return o;
}

export const makeAtmosState = () => prepAtmos({ u: 0 });

const add3 = (a, o) => new THREE.Vector3(a[0] + o[0], a[1] + o[1], a[2] + o[2]);

/**
 * @param {any[]} zones each { id, origin, span, shots, atmosphere, flashes?, stations?, card? }
 */
export function buildTimeline(zones) {
	let start = 0;
	const shots = [];
	const atmos = [];
	const flashes = [];
	const stations = [];
	const cards = [];
	const chapters = [];
	for (const z of zones) {
		const o = z.origin;
		z.start = start;
		z.end = start + z.span;
		chapters.push({ id: z.id, from: z.start, to: z.end });
		for (const s of z.shots) {
			const pos = add3(s.pos, o), look = add3(s.look, o);
			shots.push({ ...s, u: start + s.u, pos, look, dist: pos.distanceTo(look) });
		}
		for (const a of z.atmosphere) atmos.push(prepAtmos({ ...a, u: start + a.u }));
		for (const f of z.flashes ?? []) flashes.push({ ...f, u: start + f.u });
		for (const [id, r] of Object.entries(z.stations ?? {})) {
			stations.push({ id, zone: z.id, from: start + r[0], to: start + r[1] });
		}
		if (z.card) cards.push({ zone: z.id, from: start + z.card[0], to: start + z.card[1] });
		start = z.end;
	}
	atmos.sort((a, b) => a.u - b.u);

	// split shots into continuous runs; a `cut` starts a new run (hide it under a flash)
	/** @type {any[]} */
	const runs = [];
	let cur = null;
	for (const s of shots) {
		if (!cur || s.cut) {
			cur = { shots: [] };
			runs.push(cur);
		}
		cur.shots.push(s);
	}
	for (const r of runs) {
		if (r.shots.length === 1) r.shots.push({ ...r.shots[0], u: r.shots[0].u + 1e-3 });
		r.from = r.shots[0].u;
		r.to = r.shots[r.shots.length - 1].u;
		r.pos = new THREE.CatmullRomCurve3(r.shots.map((s) => s.pos), false, 'centripetal');
		r.look = new THREE.CatmullRomCurve3(r.shots.map((s) => s.look), false, 'centripetal');
	}
	stations.sort((a, b) => a.from - b.from);
	return { total: start, runs, atmos, flashes, stations, cards, chapters };
}

const smoothstep = (t) => t * t * (3 - 2 * t);

/**
 * Camera at story position u.
 * @returns {{fov:number, roll:number, focus:number}}
 */
export function sampleCamera(tl, u, outPos, outLook) {
	let run = tl.runs[0];
	for (const r of tl.runs) if (r.from <= u) run = r;
	const sh = run.shots;
	let i = 0;
	while (i < sh.length - 2 && sh[i + 1].u <= u) i++;
	const a = sh[i];
	const b = sh[i + 1];
	let f = b.u > a.u ? (u - a.u) / (b.u - a.u) : 1;
	f = Math.min(1, Math.max(0, f));
	if (b.ease) f = smoothstep(f);
	const t = (i + f) / (sh.length - 1);
	run.pos.getPoint(t, outPos);
	run.look.getPoint(t, outLook);
	return {
		fov: (a.fov ?? 45) + ((b.fov ?? 45) - (a.fov ?? 45)) * f,
		roll: (a.roll ?? 0) + ((b.roll ?? 0) - (a.roll ?? 0)) * f,
		// distance to whatever should be sharp; by default the point the camera looks at
		focus: (a.focus ?? a.dist) + ((b.focus ?? b.dist) - (a.focus ?? a.dist)) * f
	};
}

export function sampleAtmos(tl, u, out) {
	const A = tl.atmos;
	let a = A[0];
	let b = A[0];
	if (u >= A[A.length - 1].u) {
		a = b = A[A.length - 1];
	} else if (u > A[0].u) {
		let i = 0;
		while (i < A.length - 2 && A[i + 1].u <= u) i++;
		a = A[i];
		b = A[i + 1];
	}
	const f = b.u > a.u ? smoothstep(Math.min(1, Math.max(0, (u - a.u) / (b.u - a.u)))) : 0;
	for (const k of COLOR_KEYS) out[k].lerpColors(a[k], b[k], f);
	for (const k of NUM_KEYS) out[k] = a[k] + (b[k] - a[k]) * f;
	out.sky = f < 0.5 ? a.sky : b.sky;
	out.sunDir.lerpVectors(a.sunDir, b.sunDir, f).normalize();
	out.skyDir.lerpVectors(a.skyDir, b.skyDir, f).normalize();
	return out;
}

/** full-screen colour flash that hides cuts: peaks at f.u, lasts ±f.w units */
export function sampleFlash(tl, u) {
	let best = 0;
	let color = '#000';
	for (const f of tl.flashes) {
		const d = Math.abs(u - f.u);
		if (d >= f.w) continue;
		const hold = f.hold ?? 0.3;
		const k = d < f.w * hold ? 1 : 1 - (d - f.w * hold) / (f.w * (1 - hold));
		const s = smoothstep(k);
		if (s > best) {
			best = s;
			color = f.color;
		}
	}
	return { opacity: best, color };
}

/** 0→1→0 bump across [from, to] with soft shoulders */
export function bump(u, from, to, edge = 0.28) {
	if (u <= from || u >= to) return 0;
	const span = to - from;
	const k = (u - from) / span;
	const e = edge;
	if (k < e) return smoothstep(k / e);
	if (k > 1 - e) return smoothstep((1 - k) / e);
	return 1;
}
