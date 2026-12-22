// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// People, built properly in 3D.
//
// Every person is ONE skinned mesh (one draw call), made procedurally:
//  · a sculpted head — brow ridge, eye sockets, cheekbones, nose, lips, jaw, chin, ears —
//    with real eyes (sclera, iris, pupil, lids), brows, and hair and beard grown as shells
//    over the scalp, so the hairline and beard line sit exactly on the skin;
//  · a lofted body: torso, arms and legs are continuous surfaces with blended weights at
//    every joint, so elbows, knees, hips and the spine bend instead of hinging;
//  · clothes are part of the same surface (hoodie, tee, shirt, kurta, jeans, sneakers…).
// "Me" (LOOKS.me) is matched to the portrait: medium-brown skin, black swept-up hair,
// short boxed beard, thick brows, black hoodie with a green chest print, dark jeans.

import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { textGeometry, rng } from './kit.js';

const TAU = Math.PI * 2;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const sstep = (a, b, x) => {
	const t = clamp01((x - a) / (b - a));
	return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

// ── skeleton ────────────────────────────────────────────────────────────────
// rest pose in metres, character space: feet on y=0, facing +z, the character's left = +x

const PARENT = {
	body: null,
	hips: 'body',
	spine: 'hips',
	chest: 'spine',
	neck: 'chest',
	head: 'neck',
	shL: 'chest',
	elL: 'shL',
	wrL: 'elL',
	shR: 'chest',
	elR: 'shR',
	wrR: 'elR',
	hipL: 'hips',
	knL: 'hipL',
	anL: 'knL',
	hipR: 'hips',
	knR: 'hipR',
	anR: 'knR'
};
const NAMES = Object.keys(PARENT);
const BI = Object.fromEntries(NAMES.map((n, i) => [n, i]));

function joints(f) {
	const sh = f ? 0.17 : 0.188;
	const hx = f ? 0.088 : 0.092;
	const J = {
		body: [0, 0, 0],
		hips: [0, 0.94, 0],
		spine: [0, 1.04, 0],
		chest: [0, 1.25, 0],
		neck: [0, 1.46, -0.012],
		head: [0, 1.536, -0.004],
		shL: [sh, 1.425, -0.018],
		elL: [sh, 1.145, -0.018],
		wrL: [sh, 0.89, -0.006],
		hipL: [hx, 0.9, 0],
		knL: [hx - 0.002, 0.485, 0.006],
		anL: [hx - 0.002, 0.08, -0.012]
	};
	for (const k of ['sh', 'el', 'wr', 'hip', 'kn', 'an']) {
		const [x, y, z] = J[`${k}L`];
		J[`${k}R`] = [-x, y, z];
	}
	return J;
}

/** weight descriptor: blend (1-t)·a + t·b */
const W = (a, b = a, t = 0) => [BI[a], BI[b], clamp01(t)];

// ── mesh accumulator: positions, normals, colours, roughness, skin weights ──

const _col = new THREE.Color();
class Acc {
	constructor() {
		this.P = [];
		this.N = [];
		this.C = [];
		this.R = [];
		this.SI = [];
		this.SW = [];
		this.I = [];
		this.n = 0;
	}
	/**
	 * @param {THREE.BufferGeometry} g positions already in character space
	 * @param {any} color hex | THREE.Color | (x,y,z,i) => THREE.Color
	 * @param {any} weight W(...) | (x,y,z) => W(...)
	 */
	add(g, color, weight, rough = 0.75) {
		if (!g.getAttribute('normal')) g.computeVertexNormals();
		const P = g.getAttribute('position');
		const N = g.getAttribute('normal');
		const fixed = typeof color === 'function' ? null : _col.set(color).clone();
		const base = this.n;
		for (let i = 0; i < P.count; i++) {
			const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
			this.P.push(x, y, z);
			this.N.push(N.getX(i), N.getY(i), N.getZ(i));
			const c = fixed ?? color(x, y, z, i);
			this.C.push(c.r, c.g, c.b);
			this.R.push(typeof rough === 'function' ? rough(x, y, z, i) : rough);
			const w = typeof weight === 'function' ? weight(x, y, z, i) : weight;
			this.SI.push(w[0], w[1], 0, 0);
			this.SW.push(1 - w[2], w[2], 0, 0);
		}
		if (g.index) for (const k of g.index.array) this.I.push(base + k);
		else for (let k = 0; k < P.count; k++) this.I.push(base + k);
		this.n += P.count;
	}
	geometry() {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
		g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
		g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
		g.setAttribute('aRough', new THREE.Float32BufferAttribute(this.R, 1));
		g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.SI, 4));
		g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.SW, 4));
		g.setIndex(this.I);
		g.computeBoundingSphere();
		return g;
	}
}

// ── surface generators ──────────────────────────────────────────────────────

/**
 * A smooth tube through rings, seamless all the way round.
 * axis 'y': ring {y, x?, z?, rx, rf, rb?}  (rf/rb = depth toward the front/back)
 * axis 'z': ring {z, x?, y?, rx, rt, rd?}  (rt/rd = height above/below the centre)
 * Rings ascend along the axis. dome0/dome1 round the ends off (metres; 0 leaves it open).
 * p > 2 makes the cross-section squarer (a superellipse).
 */
function loft(rings, o = {}) {
	const seg = o.seg ?? 24;
	const axis = o.axis ?? 'y';
	const steps = o.domeSteps ?? 4;
	const list = [];
	const dome = (r, len, dir) => {
		const out = [];
		for (let k = 1; k <= steps; k++) {
			const a = (k / steps) * (Math.PI / 2);
			out.push({ ...r, [axis]: r[axis] + Math.sin(a) * len * dir, k: Math.cos(a) });
		}
		return out;
	};
	if (o.dome0) list.push(...dome(rings[0], o.dome0, -1).reverse());
	for (const r of rings) list.push({ ...r, k: 1 });
	if (o.dome1) list.push(...dome(rings[rings.length - 1], o.dome1, 1));

	const pos = [];
	const idx = [];
	const start = [];
	let n = 0;
	for (const r of list) {
		if (r.k < 1e-3) {
			start.push(-(n + 1));
			pos.push(r.x ?? 0, axis === 'y' ? r.y : r.y ?? 0, axis === 'y' ? r.z ?? 0 : r.z);
			n++;
			continue;
		}
		start.push(n);
		const e = 2 / (r.p ?? o.p ?? 2);
		for (let j = 0; j < seg; j++) {
			const th = (j / seg) * TAU;
			const s = Math.sin(th), c = Math.cos(th);
			const se = Math.sign(s) * Math.abs(s) ** e;
			const ce = Math.sign(c) * Math.abs(c) ** e;
			if (axis === 'y') {
				const rz = (c >= 0 ? r.rf : (r.rb ?? r.rf)) * r.k;
				pos.push((r.x ?? 0) + r.rx * r.k * se, r.y, (r.z ?? 0) + rz * ce);
			} else {
				const ry = (c >= 0 ? r.rt : (r.rd ?? r.rt)) * r.k;
				pos.push((r.x ?? 0) + r.rx * r.k * se, (r.y ?? 0) + ry * ce, r.z);
			}
			n++;
		}
	}
	for (let i = 0; i < list.length - 1; i++) {
		const a = start[i], b = start[i + 1];
		if (a >= 0 && b >= 0) {
			for (let j = 0; j < seg; j++) {
				const j1 = (j + 1) % seg;
				idx.push(a + j, a + j1, b + j, b + j, a + j1, b + j1);
			}
		} else if (a < 0) {
			const P = -a - 1;
			for (let j = 0; j < seg; j++) idx.push(P, b + ((j + 1) % seg), b + j);
		} else {
			const P = -b - 1;
			for (let j = 0; j < seg; j++) idx.push(a + j, a + ((j + 1) % seg), P);
		}
	}
	if (axis === 'z') for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
	g.setIndex(idx);
	g.computeVertexNormals();
	return g;
}

/**
 * A flattened tube swept along points lying on a surface.
 * pts: Vector3[], nrm: surface normals, w(t): half-width across, h(t): half-thickness off the surface.
 */
function sweep(pts, nrm, w, h, { seg = 8, lift = 1 } = {}) {
	const pos = [];
	const idx = [];
	const T = new THREE.Vector3();
	const B = new THREE.Vector3();
	const N = new THREE.Vector3();
	const n = pts.length;
	for (let i = 0; i < n; i++) {
		const t = i / (n - 1);
		T.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
		N.copy(nrm[i]).addScaledVector(T, -nrm[i].dot(T)).normalize();
		B.crossVectors(T, N).normalize();
		const ww = w(t), hh = h(t);
		for (let j = 0; j < seg; j++) {
			const a = (j / seg) * TAU;
			const c = Math.cos(a), s = Math.sin(a);
			pos.push(
				pts[i].x + N.x * hh * lift + B.x * ww * c + N.x * hh * s,
				pts[i].y + N.y * hh * lift + B.y * ww * c + N.y * hh * s,
				pts[i].z + N.z * hh * lift + B.z * ww * c + N.z * hh * s
			);
		}
	}
	// end caps
	const c0 = pos.length / 3;
	pos.push(pts[0].x + nrm[0].x * h(0) * lift, pts[0].y + nrm[0].y * h(0) * lift, pts[0].z + nrm[0].z * h(0) * lift);
	const c1 = c0 + 1;
	pos.push(pts[n - 1].x + nrm[n - 1].x * h(1) * lift, pts[n - 1].y + nrm[n - 1].y * h(1) * lift, pts[n - 1].z + nrm[n - 1].z * h(1) * lift);
	for (let i = 0; i < n - 1; i++) {
		for (let j = 0; j < seg; j++) {
			const a = i * seg + j, b = i * seg + ((j + 1) % seg);
			const c = a + seg, d = b + seg;
			idx.push(a, c, b, b, c, d);
		}
	}
	for (let j = 0; j < seg; j++) {
		idx.push(c0, j, (j + 1) % seg);
		const o = (n - 1) * seg;
		idx.push(c1, o + ((j + 1) % seg), o + j);
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
	g.setIndex(idx);
	g.computeVertexNormals();
	return g;
}

function ellipsoid(rx, ry, rz, x, y, z, ws = 16, hs = 12) {
	const g = new THREE.SphereGeometry(1, ws, hs);
	g.deleteAttribute('uv');
	g.scale(rx, ry, rz);
	g.translate(x, y, z);
	return g;
}

// ── the head ────────────────────────────────────────────────────────────────

// width (x) and front/back depth of the skull by height (y on the unit sphere)
const HEAD_PROFILE = [
	// y,    sx,   front, back
	[-1.0, 0.56, 0.92, 0.42],
	[-0.8, 0.76, 0.98, 0.52],
	[-0.55, 0.9, 1.0, 0.66],
	[-0.3, 0.95, 0.98, 0.84],
	[-0.05, 0.99, 0.95, 0.97],
	[0.25, 0.98, 0.95, 1.05],
	[0.6, 0.96, 0.95, 1.05],
	[1.0, 0.95, 0.95, 1.0]
];
function profile(y) {
	const T = HEAD_PROFILE;
	if (y <= T[0][0]) return T[0];
	for (let i = 0; i < T.length - 1; i++) {
		if (y <= T[i + 1][0]) {
			const t = sstep(T[i][0], T[i + 1][0], y);
			return [y, mix(T[i][1], T[i + 1][1], t), mix(T[i][2], T[i + 1][2], t), mix(T[i][3], T[i + 1][3], t)];
		}
	}
	return T[T.length - 1];
}

/** unit-sphere point → sculpted head (still normalised; the face looks down +z) */
function sculpt(x, y, z, F) {
	const [, sx, sf, sb] = profile(y);
	let X = x * sx;
	let Y = y;
	let Z = z * (z > 0 ? sf : sb);
	const ax = Math.abs(x);
	const fw = sstep(0.2, 0.7, z); // only the face gets features
	// forehead slopes back toward the hairline
	Z -= 0.05 * fw * sstep(0.35, 0.9, y);
	// brow ridge
	Z += 0.05 * fw * Math.exp(-((y - 0.26) ** 2) / 0.008) * sstep(0.78, 0.15, ax);
	// eye sockets, wider than tall
	Z -= 0.09 * fw * Math.exp(-((ax - 0.37) ** 2) / 0.02 - ((y - 0.085) ** 2) / 0.008);
	// cheekbones
	Z += 0.035 * fw * Math.exp(-((ax - 0.52) ** 2) / 0.03 - ((y + 0.13) ** 2) / 0.02);
	X += Math.sign(x) * 0.02 * Math.exp(-((y + 0.12) ** 2) / 0.04) * sstep(0.0, 0.6, z);
	// nose: from the bridge down to the tip, then a quick drop to the base
	const nh = F.nose * sstep(0.18, -0.25, y) * (1 - sstep(-0.27, -0.37, y));
	const nw = mix(0.075, 0.13, sstep(0.12, -0.27, y));
	Z += nh * fw * Math.exp(-(x * x) / (nw * nw));
	// nostril wings
	Z += 0.06 * fw * Math.exp(-((ax - 0.13) ** 2) / 0.003 - ((y + 0.3) ** 2) / 0.0035);
	// lips + the philtrum above them
	Z += 0.04 * fw * Math.exp(-(x * x) / 0.05 - ((y + 0.46) ** 2) / 0.012);
	// mouth corners tuck in
	Z -= 0.02 * fw * Math.exp(-((ax - 0.27) ** 2) / 0.004 - ((y + 0.47) ** 2) / 0.004);
	// chin
	Z += F.chin * fw * Math.exp(-(x * x) / 0.07 - ((y + 0.8) ** 2) / 0.014);
	// a flatter underside to the jaw
	if (Y < -0.62) Y = -0.62 + (Y + 0.62) * 0.72;
	// jaw width
	X *= mix(1, F.jaw, sstep(-0.3, -0.75, y));
	return [X, Y, Z];
}

const HEAD_SIZE = new THREE.Vector3(0.079, 0.106, 0.098);

/**
 * A grid sphere sculpted into a head, plus per-vertex unit directions for masks.
 * @returns {{g: THREE.BufferGeometry, dir: Float32Array}}
 */
function headSurface(res, F, C, offset = null) {
	let g = new THREE.SphereGeometry(1, res * 4, res * 3);
	g.deleteAttribute('uv');
	g.deleteAttribute('normal');
	g = mergeVertices(g, 1e-5);
	const P = g.getAttribute('position');
	const dir = new Float32Array(P.count * 3);
	for (let i = 0; i < P.count; i++) {
		const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
		dir[i * 3] = x;
		dir[i * 3 + 1] = y;
		dir[i * 3 + 2] = z;
		const [X, Y, Z] = sculpt(x, y, z, F);
		const o = offset ? offset(x, y, z, i) : null;
		let px = X, py = Y, pz = Z;
		if (o) {
			// grow outward along the sphere direction (+ an extra push for styled volume)
			px += x * o[0] + (o[1] ?? 0);
			py += y * o[0] + (o[2] ?? 0);
			pz += z * o[0] + (o[3] ?? 0);
		}
		P.setXYZ(i, C.x + px * HEAD_SIZE.x, C.y + py * HEAD_SIZE.y, C.z + pz * HEAD_SIZE.z);
	}
	g.computeVertexNormals();
	return { g, dir };
}

/** keep only triangles touching a masked vertex — the rest of a shell is inside the head anyway */
function clip(g, keep) {
	const I = g.index.array;
	const out = [];
	for (let i = 0; i < I.length; i += 3) {
		if (keep[I[i]] || keep[I[i + 1]] || keep[I[i + 2]]) out.push(I[i], I[i + 1], I[i + 2]);
	}
	g.setIndex(out);
	return g;
}

// hairline: the scalp is covered where the sphere direction is above this height
function hairline(x, y, z, style) {
	const a = Math.abs(Math.atan2(x, z)); // 0 at the front, π at the back
	if (style === 'bald') return y > 0.12 && y < 0.55 && a > 1.1 ? -9 : 9;
	const long = style === 'long' || style === 'bun' || style === 'ponytail';
	const wave = 0.018 * Math.sin(a * 17 + 1.3) + 0.012 * Math.sin(a * 31);
	if (a < 0.55) return mix(long ? 0.5 : 0.56, long ? 0.46 : 0.5, sstep(0.0, 0.55, a)) + wave; // forehead
	if (a < 0.95) return mix(long ? 0.46 : 0.5, long ? 0.34 : 0.33, sstep(0.55, 0.95, a)) + wave; // temple corners
	if (a < 1.22) return mix(long ? 0.34 : 0.33, long ? -0.05 : -0.08, sstep(0.95, 1.22, a)); // down to the sideburn
	if (a < 1.36) return mix(-0.08, long ? -0.2 : -0.24, sstep(1.22, 1.36, a)); // sideburn
	if (a < 1.48) return mix(long ? -0.2 : -0.24, long ? 0.05 : 0.16, sstep(1.36, 1.48, a)); // up in front of the ear
	if (a < 1.72) return long ? 0.05 : 0.16; // over the ear
	return mix(long ? 0.05 : 0.16, -0.55, sstep(1.72, 2.0, a)); // behind the ear, down to the nape
}

function buildHead(acc, look, J, res) {
	const F = { nose: look.nose ?? 0.19, chin: look.chin ?? 0.06, jaw: look.jaw ?? 1 };
	const female = look.build === 'f';
	if (female) {
		F.jaw = 0.92;
		F.chin = 0.04;
		F.nose = Math.min(F.nose, 0.16);
	}
	const C = new THREE.Vector3(0, J.head[1] + 0.105, J.head[2] + 0.016);
	const skin = new THREE.Color(look.skin);
	const skinDark = skin.clone().multiplyScalar(0.8);
	const blush = skin.clone().lerp(new THREE.Color('#c0524a'), 0.12);
	const beardCol = new THREE.Color(look.beardColor ?? look.hair?.color ?? '#1a1411');
	const wHead = W('head');
	const beard = look.beard ?? 'none';

	// the face: sculpted surface + soft paint (cheek warmth, jaw shadow, beard shadow)
	const { g: hg, dir } = headSurface(res, F, C);
	const tmp = new THREE.Color();
	acc.add(
		hg,
		(x, y, z, i) => {
			const dx = dir[i * 3], dy = dir[i * 3 + 1], dz = dir[i * 3 + 2];
			tmp.copy(skin);
			// warmth on the cheeks and nose
			const ch = Math.exp(-((Math.abs(dx) - 0.45) ** 2) / 0.03 - ((dy + 0.15) ** 2) / 0.03) * sstep(0.2, 0.7, dz);
			tmp.lerp(blush, ch * 0.8);
			// a touch darker under the jaw and in the eye sockets
			tmp.lerp(skinDark, sstep(-0.55, -0.95, dy) * 0.5);
			tmp.lerp(skinDark, Math.exp(-((Math.abs(dx) - 0.37) ** 2) / 0.015 - ((dy - 0.1) ** 2) / 0.006) * sstep(0.3, 0.8, dz) * 0.45);
			if (beard !== 'none') tmp.lerp(beardCol, beardMask(dx, dy, dz, beard) * (beard === 'stubble' ? 0.35 : 0.55));
			return tmp;
		},
		wHead,
		0.55
	);

	// a raycast helper so features land exactly on the sculpted surface
	const probe = new THREE.Mesh(hg, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
	probe.updateMatrixWorld();
	const ray = new THREE.Raycaster();
	const surf = (x, y, from = 'front') => {
		if (from === 'front') ray.set(new THREE.Vector3(x, y, C.z + 0.3), new THREE.Vector3(0, 0, -1));
		else ray.set(new THREE.Vector3(Math.sign(from) * 0.3, y, x), new THREE.Vector3(-Math.sign(from), 0, 0));
		const hit = ray.intersectObject(probe)[0];
		if (!hit) return { p: new THREE.Vector3(x, y, C.z), n: new THREE.Vector3(0, 0, 1) };
		return { p: hit.point.clone(), n: hit.face.normal.clone() };
	};

	// eyes: sclera, iris, pupil, upper + lower lids, a dark lash line
	const eyeY = C.y + 0.085 * HEAD_SIZE.y;
	const er = 0.0122;
	const irisCol = new THREE.Color(look.eyes ?? '#2b1a10');
	for (const s of [1, -1]) {
		const at = surf(s * 0.0305, eyeY);
		const c = at.p.clone();
		c.z -= er * 0.5;
		acc.add(ellipsoid(er, er, er, c.x, c.y, c.z, 18, 14), '#efe9e1', wHead, 0.2);
		const cap = (r, ang, col, rough) => {
			const g = new THREE.SphereGeometry(r, 18, 4, 0, TAU, 0, ang);
			g.deleteAttribute('uv');
			g.rotateX(Math.PI / 2);
			g.rotateY(s * 0.06);
			g.translate(c.x, c.y, c.z);
			acc.add(g, col, wHead, rough);
		};
		cap(er * 1.004, 0.56, irisCol, 0.15);
		cap(er * 1.008, 0.21, '#070505', 0.1);
		// lids: skin-coloured shells over the top and bottom of the eyeball
		const lid = (t0, t1, col, k) => {
			const g = new THREE.SphereGeometry(er * k, 20, 8, Math.PI / 2 - 1.35, 2.7, t0, t1 - t0);
			g.deleteAttribute('uv');
			g.translate(c.x, c.y, c.z);
			acc.add(g, col, wHead, 0.6);
		};
		lid(0, 1.02, skin.clone().multiplyScalar(0.94), 1.09);
		lid(2.32, Math.PI, skin, 1.07);
		// lash line along the upper lid edge
		const pts = [], nn = [];
		for (let k = 0; k <= 10; k++) {
			const ph = Math.PI / 2 - 1.15 + (k / 10) * 2.3;
			const th = 1.02;
			const v = new THREE.Vector3(-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th));
			pts.push(c.clone().addScaledVector(v, er * 1.1));
			nn.push(v.clone());
		}
		acc.add(sweep(pts, nn, (t) => 0.0009 + 0.0007 * Math.sin(t * Math.PI), () => 0.0009, { seg: 6, lift: 0 }), '#0d0907', wHead, 0.5);
	}

	// brows
	const browCol = new THREE.Color(look.brows ?? look.hair?.color ?? '#120d0b');
	const browW = look.browWeight ?? 1;
	for (const s of [1, -1]) {
		const pts = [], nn = [];
		for (let k = 0; k <= 12; k++) {
			const t = k / 12;
			const x = s * mix(0.011, 0.047, t);
			const y = eyeY + 0.0175 + 0.0045 * Math.sin(Math.PI * Math.min(1, t * 1.25)) - 0.003 * t;
			const at = surf(x, y);
			pts.push(at.p);
			nn.push(at.n);
		}
		acc.add(
			sweep(pts, nn, (t) => mix(0.0042, 0.0022, t) * browW, () => 0.0014 * browW, { seg: 8 }),
			browCol,
			wHead,
			0.9
		);
	}

	// lips: a soft upper and lower lip with a slight smile
	const mouthY = C.y - 0.46 * HEAD_SIZE.y;
	const lipCol = new THREE.Color(look.lips ?? skin.clone().lerp(new THREE.Color('#7a3328'), 0.32).getStyle());
	const lip = (dy, hw, hh, darker) => {
		const pts = [], nn = [];
		for (let k = 0; k <= 14; k++) {
			const t = k / 14;
			const x = mix(-0.0195, 0.0195, t);
			const smile = 0.0014 * (Math.abs(x) / 0.0195) ** 2;
			const bow = dy > 0 ? -0.0007 * Math.exp(-(x * x) / 0.00004) : 0;
			const at = surf(x, mouthY + dy + smile + bow);
			pts.push(at.p);
			nn.push(at.n);
		}
		const prof = (t) => Math.sin(Math.PI * t) ** 0.6;
		acc.add(sweep(pts, nn, (t) => hh * prof(t) + 0.0004, (t) => hw * prof(t) + 0.0003, { seg: 8, lift: 0.4 }), darker ? lipCol.clone().multiplyScalar(0.86) : lipCol, wHead, 0.4);
	};
	lip(0.003, 0.0019, 0.0024, true);
	lip(-0.0033, 0.0024, 0.003, false);

	// ears
	for (const s of [1, -1]) {
		const y = C.y - 0.07 * HEAD_SIZE.y;
		const at = surf(C.z - 0.012, y, s);
		const helix = ellipsoid(0.0085, 0.03, 0.0175, 0, 0, 0, 14, 12);
		helix.rotateY(s * 0.38);
		helix.rotateZ(-s * 0.1);
		helix.translate(at.p.x + s * 0.004, at.p.y, at.p.z - 0.004);
		acc.add(helix, skin, wHead, 0.6);
		const concha = ellipsoid(0.004, 0.016, 0.0095, 0, 0, 0, 10, 8);
		concha.rotateY(s * 0.38);
		concha.translate(at.p.x + s * 0.0095, at.p.y - 0.002, at.p.z - 0.002);
		acc.add(concha, skinDark, wHead, 0.6);
	}

	// beard: a shell over the jaw, cut away around the lips
	if (beard === 'short' || beard === 'full' || beard === 'mustache') {
		const th = beard === 'full' ? 0.06 : 0.026;
		const keep = [];
		const { g } = headSurface(res, F, C, (x, y, z, i) => {
			const m = beardMask(x, y, z, beard);
			keep[i] = m > 0.02;
			const chin = Math.exp(-(x * x) / 0.1 - ((y + 0.85) ** 2) / 0.05) * (beard === 'full' ? 0.05 : 0.02);
			return [mix(-0.03, th + chin, m)];
		});
		clip(g, keep);
		const bc = beardCol.clone();
		const bc2 = beardCol.clone().lerp(skin, 0.22);
		acc.add(g, (x, y, z) => tmp.copy(bc).lerp(bc2, hash(x * 900, y * 900, z * 900) * 0.6), wHead, 0.95);
	}

	// hair: a shell grown over the scalp with clumped strands
	const style = look.hair?.style ?? 'short';
	if (style !== 'none') buildHair(acc, look, F, C, res, style);

	// glasses
	if (look.glasses) {
		const fr = new THREE.Color(look.glasses === true ? '#1b1b1f' : look.glasses);
		for (const s of [1, -1]) {
			const at = surf(s * 0.0305, eyeY);
			const ring = new THREE.TorusGeometry(0.0165, 0.0016, 6, 24);
			ring.scale(1.12, 0.86, 1);
			ring.translate(at.p.x, at.p.y - 0.001, at.p.z + 0.012);
			acc.add(ring, fr, wHead, 0.3);
			const arm = new THREE.CylinderGeometry(0.0012, 0.0012, 0.1, 5);
			arm.rotateX(Math.PI / 2);
			arm.translate(s * 0.073, at.p.y + 0.002, at.p.z - 0.04);
			acc.add(arm, fr, wHead, 0.3);
		}
		const bridge = new THREE.CylinderGeometry(0.0013, 0.0013, 0.018, 5);
		bridge.rotateZ(Math.PI / 2);
		const at = surf(0, eyeY + 0.004);
		bridge.translate(0, at.p.y, at.p.z + 0.006);
		acc.add(bridge, fr, wHead, 0.3);
	}
	return { C, surf };
}

function hash(x, y, z) {
	const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
	return v - Math.floor(v);
}

/** 0..1: how much of this sphere direction is beard (smooth, so the edge is not stair-stepped) */
function beardMask(x, y, z, kind) {
	const a = Math.abs(Math.atan2(x, z));
	const ax = Math.abs(x);
	const front = sstep(0.4, 0.6, z);
	// over the upper lip, under the nose
	const must = sstep(-0.455, -0.43, y) * (1 - sstep(-0.375, -0.35, y)) * sstep(0.31, 0.24, ax) * front;
	if (kind === 'mustache') return must;
	// cheek line: from the bottom of the sideburn, curving down to the corner of the mouth
	const line = a < 0.36 ? -0.46 : a < 1.3 ? -0.46 + 0.32 * ((a - 0.36) / 0.94) ** 1.5 : a < 1.62 ? -0.14 : mix(-0.14, -0.62, sstep(1.62, 1.95, a));
	let m = sstep(line + 0.04, line - 0.05, y) * (1 - sstep(-0.35, -0.6, z));
	// keep the lips clear
	const lips = Math.exp(-(x * x) / 0.042 - ((y + 0.475) ** 2) / 0.0032);
	m *= 1 - sstep(0.18, 0.45, lips);
	return Math.max(m, must);
}

function buildHair(acc, look, F, C, res, style) {
	const col = new THREE.Color(look.hair?.color ?? '#141010');
	const hi = col.clone().lerp(new THREE.Color('#6b5240'), 0.3);
	const keep = [];
	const part = look.hair?.part ?? 0.3;
	const { g, dir } = headSurface(res + 4, F, C, (x, y, z, i) => {
		const h = hairline(x, y, z, style);
		const frontEdge = style === 'quiff' ? sstep(0.9, 0.3, Math.abs(Math.atan2(x, z))) : 0;
		const k = sstep(h - mix(0.06, 0.035, frontEdge), h + mix(0.07, 0.045, frontEdge), y); // 0 below the hairline → 1 above it
		keep[i] = k > 0.02;
		const top = sstep(0.2, 0.95, y);
		const front = sstep(-0.1, 0.8, z);
		const az = Math.atan2(x, z);
		// strands run front → back over the crown; clumps are soft ridges across them
		const clump = Math.abs(Math.sin(az * 9 + Math.sin(y * 7) * 0.8));
		const side = sstep(0.55, 0.85, Math.abs(x)) * (1 - sstep(0.25, 0.6, y)); // short over the ears
		let t;
		let py = 0, pz = 0;
		if (style === 'quiff') {
			const quiff = top * front * sstep(0.9, 0.15, Math.abs(x - 0.06));
			t = 0.04 + 0.12 * top + 0.13 * quiff + 0.07 * frontEdge * sstep(0.3, 0.75, y) + 0.028 * clump * top;
			t -= 0.02 * Math.exp(-((x - part) ** 2) / 0.003) * top * (1 - quiff); // a side part
			py = (0.1 * quiff + 0.05 * frontEdge * sstep(0.35, 0.8, y)) * k;
			pz = (0.05 * quiff + 0.03 * frontEdge) * k;
			t *= 1 - 0.55 * side;
		} else if (style === 'buzz') {
			t = 0.016;
		} else if (style === 'curly') {
			const bump = Math.abs(Math.sin(x * 23) * Math.sin(y * 19) * Math.sin(z * 21));
			t = (0.06 + 0.1 * top + 0.05 * bump) * (1 - 0.3 * side);
		} else if (style === 'long' || style === 'bun' || style === 'ponytail') {
			t = 0.04 + 0.05 * top + 0.016 * clump;
			if (style === 'long') t += 0.035 * sstep(0.2, -0.5, y);
		} else if (style === 'bald') {
			t = 0.018;
		} else {
			t = (0.04 + 0.07 * top + 0.02 * clump * top) * (1 - 0.45 * side);
		}
		return [mix(-0.03, t, k), 0, py, pz];
	});
	clip(g, keep);
	acc.add(
		g,
		(x, y, z, i) => {
			const dx = dir[i * 3], dy = dir[i * 3 + 1], dz = dir[i * 3 + 2];
			const az = Math.atan2(dx, dz);
			const s = Math.abs(Math.sin(az * 9 + Math.sin(dy * 7) * 0.8));
			return _col.copy(col).lerp(hi, s * s * 0.5 * sstep(0.1, 0.9, dy));
		},
		W('head'),
		0.5
	);
	// long hair falls behind the shoulders; a bun or a ponytail sits at the back
	const wHead = W('head');
	if (style === 'long') {
		const rings = [];
		for (let k = 0; k <= 6; k++) {
			const t = k / 6;
			rings.push({ y: mix(C.y - 0.24, C.y - 0.02, t), z: C.z - mix(0.075, 0.045, t), rx: mix(0.1, 0.085, t), rf: mix(0.03, 0.055, t), rb: mix(0.035, 0.05, t), p: 2.4 });
		}
		acc.add(loft(rings, { seg: 22, dome0: 0.02 }), col, (x, y) => (y < C.y - 0.15 ? W('head', 'chest', 0.6) : wHead), 0.5);
	} else if (style === 'bun') {
		acc.add(ellipsoid(0.042, 0.04, 0.04, 0, C.y + 0.06, C.z - 0.1), col, wHead, 0.5);
	} else if (style === 'ponytail') {
		const pts = [], nn = [];
		for (let k = 0; k <= 8; k++) {
			const t = k / 8;
			pts.push(new THREE.Vector3(0, C.y + 0.03 - t * 0.22, C.z - 0.11 - Math.sin(t * 2.4) * 0.03));
			nn.push(new THREE.Vector3(0, 0, -1));
		}
		acc.add(sweep(pts, nn, (t) => mix(0.026, 0.012, t), (t) => mix(0.022, 0.01, t), { seg: 10, lift: 0 }), col, (x, y) => (y < C.y - 0.1 ? W('head', 'chest', 0.5) : wHead), 0.5);
	}
}

// ── body ────────────────────────────────────────────────────────────────────

/** linear blend between bone a (below `y0`) and bone b (above `y1`) */
const blendY = (a, b, y0, y1) => (x, y) => W(a, b, (y - y0) / (y1 - y0));

function buildBody(acc, look, J) {
	const f = look.build === 'f';
	const top = look.top ?? { kind: 'tee', color: '#3a6ea5' };
	const pants = new THREE.Color(look.bottom?.color ?? '#2d3b55');
	const topCol = new THREE.Color(top.color);
	const rib = topCol.clone().multiplyScalar(0.82);
	const skin = new THREE.Color(look.skin);
	const kind = top.kind;
	const kurta = kind === 'kurta';
	const tucked = kind === 'shirt' && !top.untucked;
	const hem = kurta ? 0.62 : tucked ? 1.0 : kind === 'hoodie' ? 0.955 : 0.975;
	const k = f ? 0.92 : 1;

	// torso: crotch → neck base, one continuous surface
	const loose = kind === 'hoodie' ? 1.05 : kind === 'kurta' ? 1.03 : 1; // a hoodie hangs off the body
	const T = [
		// the crotch only fills the sliver between the thighs; the legs' tops make the hips
		{ y: 0.875, rx: 0.04, rf: 0.062, rb: 0.05 },
		{ y: 0.9, rx: 0.1 * (f ? 1.05 : 1), rf: 0.09, rb: 0.09 },
		{ y: 0.945, rx: 0.168 * (f ? 1.06 : 1), rf: 0.098, rb: f ? 0.124 : 0.116, z: -0.006 },
		{ y: 1.0, rx: 0.166 * (f ? 0.92 : 1) * loose, rf: 0.108 * loose, rb: 0.108 * loose },
		{ y: 1.1, rx: 0.166 * (f ? 0.9 : 1) * loose, rf: 0.116 * (f ? 0.95 : 1) * loose, rb: 0.104 * loose, z: 0.005 },
		{ y: 1.2, rx: 0.174 * k * loose, rf: 0.121 * loose, rb: 0.108 * loose, z: 0.008 },
		{ y: 1.3, rx: 0.184 * k * loose, rf: (f ? 0.132 : 0.124) * loose, rb: 0.11 * loose, z: 0.008 },
		{ y: 1.37, rx: 0.196 * k * loose, rf: 0.118 * loose, rb: 0.108 * loose },
		{ y: 1.41, rx: (f ? 0.18 : 0.2) * loose, rf: 0.1 * loose, rb: 0.102 * loose, z: -0.008 },
		{ y: 1.448, rx: (f ? 0.148 : 0.168) * loose, rf: 0.083, rb: 0.088, z: -0.012 },
		{ y: 1.48, rx: 0.108 * k, rf: 0.07, rb: 0.074, z: -0.012 },
		{ y: 1.5, rx: 0.07, rf: 0.062, rb: 0.064, z: -0.01 }
	];
	// a ribbed hem stands proud of the body
	if (!kurta) {
		const at = (y) => {
			let i = 0;
			while (i < T.length - 2 && T[i + 1].y < y) i++;
			const a = T[i], b = T[i + 1];
			const t = (y - a.y) / (b.y - a.y);
			return { y, rx: mix(a.rx, b.rx, t), rf: mix(a.rf, b.rf, t), rb: mix(a.rb, b.rb, t), z: mix(a.z ?? 0, b.z ?? 0, t) };
		};
		const grow = (r, d) => ({ ...r, rx: r.rx + d, rf: r.rf + d, rb: r.rb + d });
		const band = tucked ? 0.022 : 0.04;
		const extra = [grow(at(hem - 0.004), 0.002), grow(at(hem), 0.007), grow(at(hem + band), 0.007), grow(at(hem + band + 0.006), 0.003)];
		T.push(...extra);
		T.sort((a, b) => a.y - b.y);
	}
	const torsoW = (x, y) => {
		if (y < 1.0) return W('hips', 'spine', (y - 0.96) / 0.08);
		if (y < 1.2) return W('spine', 'chest', (y - 1.08) / 0.12);
		if (y < 1.44) return W('chest');
		return W('chest', 'neck', (y - 1.45) / 0.05);
	};
	const belt = new THREE.Color('#3a2a20');
	acc.add(
		loft(T, { seg: 32, p: 2.3, dome0: 0.018, dome1: 0.012 }),
		(x, y, z) => {
			if (tucked && y > 0.975 && y < 1.0) return belt;
			if (y < hem - 0.002) return z > 0.06 && Math.abs(x) < 0.006 && y > 0.88 ? _col.copy(pants).multiplyScalar(0.72) : pants;
			if (y < hem + (tucked ? 0.022 : 0.04) && !tucked) return rib;
			if (kind === 'shirt' && z > 0.08 && Math.abs(x) < 0.008 && y < 1.44) return _col.copy(topCol).multiplyScalar(0.9);
			if ((kind === 'tee' || kind === 'polo') && y > 1.45) return rib;
			return topCol;
		},
		torsoW,
		(x, y) => (y < hem ? 0.85 : 0.9)
	);

	// kurta skirt: from the hips to the knee, flaring a little
	if (kurta) {
		const S = [];
		for (let i = 0; i <= 6; i++) {
			const t = i / 6;
			S.push({ y: mix(0.56, 1.0, t), rx: mix(0.2, 0.163, t), rf: mix(0.13, 0.105, t), rb: mix(0.135, 0.105, t) });
		}
		acc.add(loft(S, { seg: 32, p: 2.2 }), (x, y) => (y < 0.585 ? rib : topCol), (x, y) => W('hips', 'spine', (y - 0.96) / 0.08), 0.9);
	}

	// neck
	const N = [];
	for (const [y, r] of [[1.44, 0.064], [1.5, 0.06], [1.55, 0.057], [1.6, 0.055], [1.63, 0.052]]) N.push({ y, rx: r * (f ? 0.88 : 1), rf: r * (f ? 0.86 : 0.97), rb: r * (f ? 0.9 : 1), z: -0.008 });
	acc.add(loft(N, { seg: 20 }), skin, (x, y) => (y < 1.5 ? W('chest', 'neck', (y - 1.44) / 0.06) : W('neck', 'head', (y - 1.555) / 0.05)), 0.6);

	// arms: shoulder cap → wrist; sleeves are part of the surface
	const sleeve = kind === 'tee' || kind === 'polo' ? 1.3 : 0.9; // where the cloth ends (y)
	for (const s of [1, -1]) {
		const sh = J[s > 0 ? 'shL' : 'shR'];
		const el = J[s > 0 ? 'elL' : 'elR'];
		const wr = J[s > 0 ? 'wrL' : 'wrR'];
		const ka = f ? 0.88 : 1;
		const R = [
			[wr[1] - 0.012, 0.031, 0.028],
			[wr[1] + 0.01, 0.034, 0.031],
			[wr[1] + 0.05, 0.039, 0.036],
			[el[1] - 0.09, 0.044, 0.042],
			[el[1], 0.043, 0.042],
			[el[1] + 0.06, 0.047, 0.046],
			[sh[1] - 0.15, 0.052, 0.051],
			[sh[1] - 0.06, 0.054, 0.054],
			[sh[1] - 0.01, 0.052, 0.052]
		];
		const cuffed = sleeve < 1;
		const rings = R.map(([y, rx, rz]) => {
			let g = 1;
			if (cuffed && y < wr[1] + 0.06 && y > wr[1]) g = kind === 'hoodie' ? 1.2 : 1.1; // cuff
			if (!cuffed && Math.abs(y - sleeve) < 0.03) g = 1.25; // short sleeve opening
			const sleeveOn = y > sleeve - 0.02;
			const kk = sleeveOn && (kind === 'hoodie' || kind === 'shirt' || kind === 'kurta') ? (kind === 'hoodie' ? 1.1 : 1.06) : 1;
			return { y, x: sh[0], z: mix(wr[2], sh[2], (y - wr[1]) / (sh[1] - wr[1])), rx: rx * g * kk * ka, rf: rz * g * kk * ka, rb: rz * g * kk * ka };
		});
		if (!cuffed) {
			// the sleeve hem: a little lip, then bare arm below
			rings.push({ y: sleeve - 0.004, x: sh[0], z: sh[2], rx: 0.058 * ka, rf: 0.056 * ka, rb: 0.056 * ka }, { y: sleeve + 0.012, x: sh[0], z: sh[2], rx: 0.062 * ka, rf: 0.06 * ka, rb: 0.06 * ka });
			rings.sort((a, b) => a.y - b.y);
		}
		const bS = s > 0 ? 'shL' : 'shR', bE = s > 0 ? 'elL' : 'elR', bW = s > 0 ? 'wrL' : 'wrR';
		acc.add(
			loft(rings, { seg: 18, dome1: 0.032, dome0: 0.0 }),
			(x, y) => {
				if (y < sleeve - 0.004) return skin;
				if (cuffed && y < wr[1] + 0.06) return rib;
				return topCol;
			},
			(x, y) => {
				if (y < wr[1] + 0.02) return W(bE, bW, (wr[1] + 0.02 - y) / 0.04);
				if (y < el[1] + 0.05) return W(bE, bS, (y - (el[1] - 0.05)) / 0.1);
				if (y < sh[1] - 0.02) return W(bS);
				return W(bS, 'chest', ((y - (sh[1] - 0.02)) / 0.08) * 0.45);
			},
			(x, y) => (y < sleeve - 0.004 ? 0.6 : 0.9)
		);
		buildHand(acc, s, J, skin);
	}

	// legs
	for (const s of [1, -1]) {
		const hp = J[s > 0 ? 'hipL' : 'hipR'];
		const kn = J[s > 0 ? 'knL' : 'knR'];
		const an = J[s > 0 ? 'anL' : 'anR'];
		const kl = f ? 0.92 : 1;
		const L = [
			[0.09, 0.051, 0.05],
			[0.105, 0.05, 0.05],
			[0.15, 0.049, 0.049],
			[0.24, 0.053, 0.054],
			[0.34, 0.059, 0.06],
			[0.43, 0.058, 0.058],
			[0.49, 0.058, 0.058],
			[0.55, 0.061, 0.062],
			[0.66, 0.07, 0.072],
			[0.8, 0.082, 0.083],
			[0.86, 0.088, 0.088],
			[0.92, 0.093, 0.092],
			[0.99, 0.089, 0.09]
		];
		const rings = L.map(([y, rx, rz]) => ({ y, x: mix(an[0], hp[0], clamp01((y - an[1]) / (hp[1] - an[1]))), z: mix(an[2] + 0.008, 0, clamp01((y - an[1]) / (hp[1] - an[1]))), rx: rx * kl, rf: rz * kl, rb: rz * kl }));
		const bH = s > 0 ? 'hipL' : 'hipR', bK = s > 0 ? 'knL' : 'knR';
		acc.add(
			loft(rings, { seg: 20 }),
			(x, y) => (kurta && y > 0.6 ? pants : look.bottom?.kind === 'shorts' && y < 0.5 ? skin : pants),
			(x, y) => {
				if (y > 0.9) return W(bH, 'hips', (y - 0.9) / 0.09);
				if (y > kn[1] + 0.05) return W(bH);
				if (y > kn[1] - 0.05) return W(bK, bH, (y - (kn[1] - 0.05)) / 0.1);
				return W(bK);
			},
			0.85
		);
		buildFoot(acc, s, J, look);
	}

	// clothing details
	if (kind === 'hoodie') hoodie(acc, look, topCol, rib);
	if (kind === 'shirt' || kind === 'polo' || kind === 'kurta') collar(acc, topCol, kind);
	if (kind === 'tee') {
		const ring = new THREE.TorusGeometry(0.066, 0.0075, 6, 28);
		ring.rotateX(Math.PI / 2);
		ring.scale(1, 1, 0.92);
		ring.translate(0, 1.475, -0.006);
		acc.add(ring, rib, W('chest', 'neck', 0.3), 0.9);
	}
}

function buildHand(acc, s, J, skin) {
	const w = J[s > 0 ? 'wrL' : 'wrR'];
	const bone = W(s > 0 ? 'wrL' : 'wrR');
	acc.add(ellipsoid(0.0135, 0.048, 0.041, w[0] + s * 0.002, w[1] - 0.046, w[2] + 0.004), skin, bone, 0.6);
	const fingers = [
		[-0.026, 0.054],
		[-0.009, 0.068],
		[0.008, 0.072],
		[0.025, 0.064]
	];
	for (const [fz, len] of fingers) {
		const g = new THREE.CapsuleGeometry(0.0078, len - 0.0156, 3, 8);
		g.deleteAttribute('uv');
		g.translate(0, -len / 2 + 0.006, 0);
		g.rotateZ(-s * 0.2);
		g.rotateX(0.08);
		g.translate(w[0] + s * 0.0015, w[1] - 0.084, w[2] + 0.004 + fz);
		acc.add(g, skin, bone, 0.6);
	}
	const th = new THREE.CapsuleGeometry(0.0092, 0.036, 3, 8);
	th.deleteAttribute('uv');
	th.translate(0, -0.024, 0);
	th.rotateX(-0.62);
	th.rotateZ(-s * 0.32);
	th.translate(w[0] - s * 0.004, w[1] - 0.028, w[2] + 0.033);
	acc.add(th, skin, bone, 0.6);
}

function buildFoot(acc, s, J, look) {
	const a = J[s > 0 ? 'anL' : 'anR'];
	const bone = W(s > 0 ? 'anL' : 'anR');
	const shoe = look.shoes ?? { kind: 'sneaker', color: '#ecebe6' };
	const x = a[0];
	const z0 = a[2];
	const sole = shoe.kind === 'sandal' ? 0.012 : shoe.kind === 'formal' ? 0.016 : 0.026;
	const up = [
		[-0.06, 0.034, 0.098],
		[-0.035, 0.04, 0.112],
		[0.015, 0.043, 0.104],
		[0.07, 0.046, 0.08],
		[0.12, 0.044, 0.064],
		[0.158, 0.036, 0.054]
	];
	const body = new THREE.Color(shoe.kind === 'sandal' ? look.skin : shoe.color);
	if (shoe.kind === 'sandal') {
		// bare foot in a flat chappal
		const footR = up.map(([z, hw, top]) => ({ z: z0 + z, x, y: sole + (top * 0.62) / 2, rx: hw * 0.92, rt: (top * 0.62) / 2, p: 2.6 }));
		acc.add(loft(footR, { axis: 'z', seg: 16, dome0: 0.015, dome1: 0.025 }), body, bone, 0.6);
		const strap = new THREE.TorusGeometry(0.044, 0.006, 5, 16, Math.PI);
		strap.scale(1, 0.9, 1);
		strap.rotateY(Math.PI / 2);
		strap.rotateZ(Math.PI / 2);
		strap.translate(x, sole + 0.012, z0 + 0.08);
		acc.add(strap, shoe.color, bone, 0.8);
	} else {
		const rings = up.map(([z, hw, top]) => ({ z: z0 + z, x, y: (sole + top) / 2, rx: hw, rt: (top - sole) / 2, p: 3 }));
		acc.add(loft(rings, { axis: 'z', seg: 20, dome0: 0.014, dome1: 0.026 }), (xx, y, zz) => (shoe.kind === 'sneaker' && (y < sole + 0.008 || (y > 0.084 && zz < z0 - 0.02)) ? _col.set(shoe.accent ?? '#c9c4ba') : body), bone, shoe.kind === 'formal' ? 0.35 : 0.7);
	}
	const soleRings = up.map(([z, hw]) => ({ z: z0 + z, x, y: sole / 2, rx: hw + 0.005, rt: sole / 2, p: 4 }));
	acc.add(loft(soleRings, { axis: 'z', seg: 20, dome0: 0.016, dome1: 0.03, p: 4 }), shoe.sole ?? (shoe.kind === 'formal' ? '#2a1d16' : shoe.kind === 'sandal' ? '#5a3a24' : '#f4f2ed'), bone, 0.8);
}

function hoodie(acc, look, topCol, rib) {
	const wc = W('chest');
	// the hood's rolled edge: frames the neck and comes down to a V at the chest
	const pts = [], nn = [];
	for (let k = 0; k <= 26; k++) {
		const t = k / 26;
		const ph = mix(-2.75, 2.75, t); // 0 = behind the neck
		const front = sstep(1.6, 2.75, Math.abs(ph));
		pts.push(new THREE.Vector3(Math.sin(ph) * mix(0.094, 0.05, front), mix(1.49 + 0.016 * Math.cos(ph), 1.415, front), -0.012 - Math.cos(ph) * mix(0.084, 0.108, front)));
		nn.push(new THREE.Vector3(Math.sin(ph), 0.35, -Math.cos(ph)).normalize());
	}
	acc.add(sweep(pts, nn, (t) => 0.02 + 0.016 * Math.sin(Math.PI * t), (t) => 0.014 + 0.014 * Math.sin(Math.PI * t), { seg: 12, lift: 0.5 }), topCol.clone().multiplyScalar(1.08), W('chest', 'neck', 0.2), 0.92);
	// the hood itself, lying folded on the upper back: a soft teardrop, widest at the collar
	const hood = [];
	for (let k = 0; k <= 6; k++) {
		const t = k / 6;
		const y = mix(1.27, 1.47, t);
		hood.push({ y, z: mix(-0.132, -0.112, t), rx: mix(0.035, 0.115, Math.sin((t * Math.PI) / 2)), rf: 0.012, rb: mix(0.014, 0.03, t), p: 2.2 });
	}
	acc.add(loft(hood, { seg: 20, dome0: 0.03, dome1: 0.0 }), topCol.clone().multiplyScalar(0.97), wc, 0.92);
	// drawstrings with tipped ends
	for (const s of [1, -1]) {
		const P = [], Nn = [];
		const path = [[0.03, 1.43, 0.1], [0.031, 1.4, 0.114], [0.033, 1.35, 0.128], [0.034, 1.3, 0.134], [0.035, 1.262, 0.135]];
		for (const [x, y, z] of path) {
			P.push(new THREE.Vector3(s * x, y, z));
			Nn.push(new THREE.Vector3(0, 0.15, 1).normalize());
		}
		const str = look.top.strings ?? '#d8d4cc';
		acc.add(sweep(P, Nn, () => 0.0034, () => 0.0034, { seg: 6, lift: 1 }), str, wc, 0.7);
		const tip = new THREE.CylinderGeometry(0.0042, 0.0042, 0.016, 6);
		tip.translate(s * 0.0352, 1.252, 0.139);
		acc.add(tip, '#d9d6cf', wc, 0.4);
	}
	// kangaroo pocket: a shallow panel, a shade lighter
	const pocket = loft(
		[
			{ y: 1.05, z: 0.117, rx: 0.12, rf: 0.012, rb: 0.012, p: 3.2 },
			{ y: 1.1, z: 0.123, rx: 0.115, rf: 0.013, rb: 0.013, p: 3.2 },
			{ y: 1.15, z: 0.126, rx: 0.098, rf: 0.012, rb: 0.012, p: 3.2 }
		],
		{ seg: 24, dome0: 0.006, dome1: 0.006 }
	);
	acc.add(pocket, topCol.clone().multiplyScalar(1.06), W('spine', 'chest', 0.35), 0.92);
	// chest print: </> in green, like the logo on my real hoodie
	if (look.top.print) {
		const g = textGeometry(look.top.print, { size: 0.036, depth: 0.003, bevel: 0, curve: 3 });
		g.deleteAttribute('uv');
		g.translate(0, 1.28, 0.1355);
		acc.add(g, look.top.printColor ?? '#2fa34f', wc, 0.6);
	}
}

function collar(acc, topCol, kind) {
	const wc = W('chest', 'neck', 0.25);
	for (const s of [1, -1]) {
		const g = new THREE.BoxGeometry(0.05, 0.004, 0.05, 2, 1, 2);
		g.deleteAttribute('uv');
		g.rotateX(0.5);
		g.rotateY(s * 0.55);
		g.rotateZ(-s * 0.35);
		g.translate(s * 0.035, 1.47, 0.045);
		acc.add(g, topCol, wc, 0.85);
	}
	const band = new THREE.TorusGeometry(0.062, 0.008, 6, 28);
	band.rotateX(Math.PI / 2);
	band.translate(0, 1.485, -0.008);
	acc.add(band, topCol, wc, 0.85);
	if (kind !== 'polo') {
		for (let i = 0; i < (kind === 'kurta' ? 3 : 5); i++) {
			const b = new THREE.SphereGeometry(0.0035, 6, 4);
			b.translate(0, 1.44 - i * 0.065, mix(0.118, 0.128, i / 5));
			acc.add(b, kind === 'kurta' ? '#d9b46a' : '#e8e6e0', W('chest'), 0.4);
		}
	}
}

// ── material ────────────────────────────────────────────────────────────────

/** rim light shared by everyone, so people read against any sky; the engine sets it per scene */
export const RIM = { uRim: { value: 0.35 }, uRimColor: { value: new THREE.Color('#ffd9b5') } };

let MATERIAL = null;
export function personMaterial() {
	if (MATERIAL) return MATERIAL;
	const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0 });
	m.onBeforeCompile = (sh) => {
		sh.uniforms.uRim = RIM.uRim;
		sh.uniforms.uRimColor = RIM.uRimColor;
		sh.vertexShader = sh.vertexShader
			.replace('#include <common>', '#include <common>\nattribute float aRough;\nvarying float vRough;')
			.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRough = aRough;');
		sh.fragmentShader = sh.fragmentShader
			.replace('#include <common>', '#include <common>\nvarying float vRough;\nuniform float uRim;\nuniform vec3 uRimColor;')
			.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vRough;')
			.replace(
				'#include <opaque_fragment>',
				'float rimK = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);\noutgoingLight += uRimColor * rimK * uRim;\n#include <opaque_fragment>'
			);
	};
	m.customProgramCacheKey = () => 'person-rim-1';
	MATERIAL = m;
	return m;
}

// ── looks ───────────────────────────────────────────────────────────────────

export const LOOKS = {
	/** me — matched to the portrait */
	me: {
		build: 'm',
		skin: '#b27552',
		eyes: '#2a170c',
		hair: { style: 'quiff', color: '#121010', part: 0.3 },
		beard: 'short',
		beardColor: '#16110f',
		brows: '#0f0b09',
		browWeight: 1.15,
		lips: '#8a4c40',
		nose: 0.2,
		top: { kind: 'hoodie', color: '#1c1c21', strings: '#2c2c33', print: '</>', printColor: '#34a853' },
		bottom: { kind: 'jeans', color: '#27344b' },
		shoes: { kind: 'sneaker', color: '#eceae4', accent: '#cfcac0', sole: '#f6f4ef' }
	}
};

const SKINS = ['#8d5a3b', '#a8714f', '#b97c57', '#c68e6a', '#77492f', '#d1a07c', '#9a6444', '#b5835e'];
const HAIRS = ['#141010', '#1f1612', '#2e2018', '#3a2a1e', '#0e0c0c'];
const TOPS = ['#3a86ff', '#e76f51', '#2a9d8f', '#f4a261', '#8338ec', '#ffbe0b', '#e5e5e5', '#06d6a0', '#ef476f', '#5c677d', '#f1faee', '#264653'];
const PANTS = ['#2d3b55', '#3b3f4a', '#1f2430', '#5a4a3a', '#2a3a2e', '#4a4f5c'];

/**
 * A believable stranger: deterministic from the seed, override any field.
 * @param {number} seed
 * @param {any} o overrides, e.g. { build: 'f', top: { kind: 'kurta', color: '#…' } }
 */
export function npc(seed, o = {}) {
	const r = rng(seed * 7919 + 13);
	const pick = (a) => a[Math.floor(r() * a.length) % a.length];
	const f = o.build ? o.build === 'f' : r() < 0.45;
	const look = {
		build: f ? 'f' : 'm',
		skin: pick(SKINS),
		eyes: '#24150c',
		hair: { style: f ? pick(['long', 'ponytail', 'bun', 'long']) : pick(['short', 'short', 'quiff', 'buzz', 'curly']), color: pick(HAIRS) },
		beard: f ? 'none' : pick(['none', 'none', 'stubble', 'short', 'mustache']),
		glasses: r() < 0.22,
		top: { kind: f ? pick(['tee', 'kurta', 'shirt']) : pick(['tee', 'shirt', 'polo', 'hoodie', 'tee']), color: pick(TOPS) },
		bottom: { kind: 'jeans', color: pick(PANTS) },
		shoes: { kind: pick(['sneaker', 'formal', 'sneaker']), color: pick(['#ecebe6', '#2a2a2e', '#6a4a32', '#d8d2c6']) }
	};
	if (look.top.kind === 'hoodie') look.top.strings = '#e8e4dc';
	return { ...look, ...o, hair: { ...look.hair, ...(o.hair ?? {}) }, top: { ...look.top, ...(o.top ?? {}) }, bottom: { ...look.bottom, ...(o.bottom ?? {}) }, shoes: { ...look.shoes, ...(o.shoes ?? {}) } };
}

// ── assets: one geometry per look, shared by every copy of that person ──────

const cache = new Map();
function asset(look, detail) {
	const key = JSON.stringify(look) + detail;
	let a = cache.get(key);
	if (a) return a;
	const J = joints(look.build === 'f');
	const acc = new Acc();
	buildBody(acc, look, J);
	buildHead(acc, look, J, detail === 'high' ? 28 : 18);
	a = { J, geometry: acc.geometry() };
	cache.set(key, a);
	return a;
}

// ── poses ───────────────────────────────────────────────────────────────────

const KEYS = [
	'body.rx', 'body.ry', 'body.y', 'body.z', 'hips.rx', 'hips.rz',
	'spine.rx', 'spine.ry', 'spine.rz', 'head.rx', 'head.ry', 'head.rz',
	'shL.rx', 'shL.ry', 'shL.rz', 'elL.rx', 'elL.ry', 'wrL.rx', 'wrL.rz',
	'shR.rx', 'shR.ry', 'shR.rz', 'elR.rx', 'elR.ry', 'wrR.rx', 'wrR.rz',
	'hipL.rx', 'hipL.ry', 'hipL.rz', 'knL.rx', 'anL.rx',
	'hipR.rx', 'hipR.ry', 'hipR.rz', 'knR.rx', 'anR.rx'
];

// seated on a 0.46 m seat: the pelvis drops, thighs level, shins down
const SIT = { 'body.y': -0.38, 'hipL.rx': -1.52, 'hipR.rx': -1.52, 'knL.rx': 1.5, 'knR.rx': 1.5, 'hipL.rz': 0.07, 'hipR.rz': -0.07, 'hipL.ry': 0.06, 'hipR.ry': -0.06 };
const ARMS_DOWN = { 'shL.rz': 0.1, 'shR.rz': -0.1, 'elL.rx': -0.16, 'elR.rx': -0.16, 'elL.ry': -0.1, 'elR.ry': 0.1 };

/** @type {Record<string, (t:number, ph:number)=>Record<string,number>>} */
export const POSES = {
	idle: (t, ph) => ({
		...ARMS_DOWN,
		'spine.rx': 0.02 * Math.sin(t * 1.3 + ph),
		'hips.rz': 0.02 * Math.sin(t * 0.35 + ph),
		'hipL.rz': 0.03, 'hipR.rz': -0.05, 'knR.rx': 0.06,
		'head.ry': 0.12 * Math.sin(t * 0.45 + ph), 'head.rx': 0.03 * Math.sin(t * 0.8 + ph)
	}),
	stand: (t, ph) => ({ ...ARMS_DOWN, 'spine.rx': 0.015 * Math.sin(t * 1.3 + ph), 'hipL.rz': 0.03, 'hipR.rz': -0.03 }),
	walk: (t) => {
		const p = t * 7.5;
		const s = Math.sin(p);
		return {
			'body.y': 0.03 * Math.abs(Math.cos(p)) - 0.02,
			'hipL.rx': -0.45 * s, 'hipR.rx': 0.45 * s,
			'knL.rx': Math.max(0, 0.75 * Math.sin(p + 1.4)), 'knR.rx': Math.max(0, -0.75 * Math.sin(p + 1.4)),
			'shL.rx': 0.38 * s, 'shR.rx': -0.38 * s, 'shL.rz': 0.08, 'shR.rz': -0.08,
			'elL.rx': -0.3, 'elR.rx': -0.3, 'spine.ry': 0.06 * s
		};
	},
	wave: (t) => ({
		// upper arm out to the side, twisted so the elbow bends upward; the forearm swings
		'shL.rz': 0.1, 'elL.rx': -0.16, 'elL.ry': -0.1,
		'shR.rx': -1.45, 'shR.rz': -1.25, 'shR.ry': 0.25, 'elR.rx': -1.45 + 0.28 * Math.sin(t * 7), 'wrR.rz': 0.12 * Math.sin(t * 7 + 0.8),
		'spine.rz': 0.04, 'head.rz': 0.05, 'hipL.rz': 0.03, 'hipR.rz': -0.05, 'knR.rx': 0.05
	}),
	sit: (t, ph) => ({ ...SIT, 'shL.rz': 0.1, 'shR.rz': -0.1, 'elL.rx': -0.9, 'elR.rx': -0.9, 'shL.rx': -0.25, 'shR.rx': -0.25, 'spine.rx': 0.02 * Math.sin(t * 1.2 + ph) }),
	listen: (t, ph) => ({
		...SIT,
		'shL.rx': -0.45, 'shR.rx': -0.45, 'shL.rz': 0.12, 'shR.rz': -0.12, 'elL.rx': -1.05, 'elR.rx': -1.05, 'elL.ry': -0.5, 'elR.ry': 0.5,
		'spine.rx': 0.1 + 0.02 * Math.sin(t * 1.1 + ph), 'head.rx': -0.05 + 0.04 * Math.sin(t * 0.7 + ph), 'head.rz': 0.06 * Math.sin(ph * 3)
	}),
	write: (t, ph) => ({
		...SIT,
		'shL.rx': -0.55, 'shR.rx': -0.62, 'shL.rz': 0.14, 'shR.rz': -0.08, 'elL.rx': -1.0, 'elR.rx': -0.95 + 0.05 * Math.sin(t * 6 + ph),
		'spine.rx': 0.22, 'head.rx': 0.3
	}),
	type: (t) => ({
		...SIT,
		'shL.rx': -0.5, 'shR.rx': -0.5, 'shL.rz': 0.13, 'shR.rz': -0.13,
		'elL.rx': -1.05 + 0.06 * Math.sin(t * 17), 'elR.rx': -1.05 + 0.06 * Math.sin(t * 17 + 1.7), 'elL.ry': -0.15, 'elR.ry': 0.15,
		'head.rx': 0.14, 'spine.rx': 0.1
	}),
	drive: (t) => ({
		...SIT,
		'shL.rx': -1.1, 'shR.rx': -1.1, 'shL.rz': 0.2, 'shR.rz': -0.2, 'elL.rx': -0.35, 'elR.rx': -0.35,
		'spine.rx': 0.05 + 0.02 * Math.sin(t * 9), 'head.rx': -0.04
	}),
	teach: (t) => ({
		'shR.rz': -1.3 + 0.08 * Math.sin(t * 2.2), 'shR.rx': -0.35, 'elR.rx': -0.2,
		'shL.rz': 0.12, 'shL.rx': -0.4, 'elL.rx': -1.25, 'elL.ry': -0.4,
		'spine.ry': -0.12, 'head.ry': -0.3, 'spine.rx': 0.02 * Math.sin(t * 1.5), 'hipL.rz': 0.03, 'hipR.rz': -0.05
	}),
	talk: (t, ph) => ({
		'shL.rz': 0.12, 'elL.rx': -0.2,
		'shR.rx': -0.55 + 0.12 * Math.sin(t * 2.3 + ph), 'shR.rz': -0.15, 'elR.rx': -0.9 + 0.15 * Math.sin(t * 2.9 + ph), 'elR.ry': 0.4,
		'head.rz': 0.04 * Math.sin(t * 1.4 + ph), 'spine.rx': 0.02, 'hipL.rz': 0.03, 'hipR.rz': -0.05
	}),
	cheer: (t) => ({
		'body.y': 0.06 * Math.abs(Math.sin(t * 4.5)),
		'shL.rz': 2.6 + 0.1 * Math.sin(t * 9), 'shR.rz': -2.6 - 0.1 * Math.sin(t * 9), 'shL.rx': -0.15, 'shR.rx': -0.15,
		'elL.rx': -0.25, 'elR.rx': -0.25, 'head.rx': -0.12
	}),
	clap: (t, ph) => {
		const c = Math.sin(t * 9 + ph);
		return {
			'shL.rx': -0.95, 'shR.rx': -0.95, 'shL.rz': 0.32 + 0.1 * c, 'shR.rz': -0.32 - 0.1 * c, 'shL.ry': -0.2, 'shR.ry': 0.2,
			'elL.rx': -0.9, 'elR.rx': -0.9, 'elL.ry': -0.7, 'elR.ry': 0.7, 'head.rx': -0.08, 'body.y': 0.015 * Math.abs(c)
		};
	},
	carry: (t) => ({
		'shL.rx': -0.85, 'shR.rx': -0.85, 'shL.rz': 0.18, 'shR.rz': -0.18,
		'elL.rx': -0.8, 'elR.rx': -0.8, 'elL.ry': -0.5, 'elR.ry': 0.5, 'spine.rx': -0.07 + 0.015 * Math.sin(t * 1.6)
	}),
	work: (t, ph) => ({
		'shL.rx': -0.75, 'shR.rx': -0.75 + 0.12 * Math.sin(t * 2.2 + ph), 'shL.rz': 0.15, 'shR.rz': -0.15,
		'elL.rx': -0.7, 'elR.rx': -0.75 + 0.1 * Math.sin(t * 2.6 + ph), 'elL.ry': -0.4, 'elR.ry': 0.4,
		'spine.rx': 0.24, 'head.rx': 0.32, 'hipL.rz': 0.02, 'hipR.rz': -0.02
	}),
	handshake: (t) => ({
		'shL.rz': 0.1, 'elL.rx': -0.18,
		'shR.rx': -0.85, 'shR.rz': -0.08, 'elR.rx': -0.45 + 0.08 * Math.sin(t * 9), 'elR.ry': 0.3,
		'spine.rx': 0.06, 'hipL.rz': 0.02, 'hipR.rz': -0.04
	}),
	laptop: (t) => ({
		...SIT,
		'hipL.rx': -1.3, 'hipR.rx': -1.3, 'knL.rx': 1.75, 'knR.rx': 1.75,
		'shL.rx': -0.55, 'shR.rx': -0.55, 'shL.rz': 0.14, 'shR.rz': -0.14,
		'elL.rx': -0.95 + 0.06 * Math.sin(t * 15), 'elR.rx': -0.95 + 0.06 * Math.sin(t * 15 + 1.5), 'elL.ry': -0.2, 'elR.ry': 0.2,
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
		'shR.rx': -1.4, 'shR.rz': -0.15, 'elR.rx': -0.08,
		'shL.rz': 0.1, 'elL.rx': -0.18, 'head.ry': -0.1, 'spine.ry': 0.05 * Math.sin(t)
	}),
	hold: (t, ph) => ({
		// cupping something at chest height (the candle in the prologue)
		'shL.rx': -0.32, 'shR.rx': -0.32, 'shL.rz': 0.06, 'shR.rz': -0.06,
		'elL.rx': -1.5, 'elR.rx': -1.5, 'elL.ry': -0.5, 'elR.ry': 0.5, 'wrL.rz': -0.3, 'wrR.rz': 0.3,
		'spine.rx': 0.02 * Math.sin(t * 1.2 + ph), 'head.rx': 0.05, 'hipL.rz': 0.03, 'hipR.rz': -0.05, 'knR.rx': 0.05
	})
};

const LOOK = { idle: 1, stand: 0.6, walk: 0.4, wave: 1, sit: 0.8, listen: 0.5, write: 0.15, type: 0.25, drive: 0.35, teach: 0.6, talk: 0.7, cheer: 0.7, clap: 0.5, carry: 0.7, work: 0.2, handshake: 0.5, laptop: 0.3, skydive: 0, point: 0.5, hold: 0.85 };

// ── a person in the world ───────────────────────────────────────────────────

const _v = new THREE.Vector3();

export class Person {
	/**
	 * @param {any} [look] LOOKS.me, npc(seed), or a literal look
	 * @param {{ s?: number, detail?: 'high'|'low', pose?: string, shadow?: boolean }} [o]
	 */
	constructor(look = LOOKS.me, o = {}) {
		const { J, geometry } = asset(look, o.detail ?? 'low');
		this.J = J;
		this.root = new THREE.Group();
		this.root.scale.setScalar(o.s ?? 1);
		const bones = NAMES.map((n) => {
			const b = new THREE.Bone();
			b.name = n;
			return b;
		});
		NAMES.forEach((n, i) => {
			const p = PARENT[n];
			const pj = p ? J[p] : [0, 0, 0];
			bones[i].position.set(J[n][0] - pj[0], J[n][1] - pj[1], J[n][2] - pj[2]);
			if (p) bones[BI[p]].add(bones[i]);
		});
		this.mesh = new THREE.SkinnedMesh(geometry, personMaterial());
		this.mesh.add(bones[0]);
		bones[0].updateMatrixWorld(true);
		this.mesh.bind(new THREE.Skeleton(bones));
		this.mesh.frustumCulled = false;
		this.mesh.castShadow = o.shadow ?? true;
		this.mesh.receiveShadow = true;
		this.root.add(this.mesh);
		this.b = Object.fromEntries(NAMES.map((n, i) => [n, bones[i]]));
		// elbows bend first, then swing about the upper arm — so ry moves the forearm in or out
		this.b.elL.rotation.order = 'YXZ';
		this.b.elR.rotation.order = 'YXZ';
		this.rest = Object.fromEntries(NAMES.map((n, i) => [n, bones[i].position.clone()]));
		this.body = this.b.body;
		this.head = this.b.head;
		this.chest = this.b.chest;
		// anchors in the palms, for chalk, jugs, phones…
		this.handL = new THREE.Group();
		this.handL.position.set(-0.012, -0.075, 0.012);
		this.b.wrL.add(this.handL);
		this.handR = new THREE.Group();
		this.handR.position.set(0.012, -0.075, 0.012);
		this.b.wrR.add(this.handR);
		/** @type {Record<string, number>} */
		this.cur = Object.fromEntries(KEYS.map((k) => [k, 0]));
		this.pose = o.pose ?? 'idle';
		this.t = Math.random() * 10;
		this.ph = Math.random() * TAU;
		this.look = new THREE.Vector3();
		this.lookOn = false;
		this.update(0, true);
	}

	/** @param {string} name */
	setPose(name) {
		this.pose = name;
		return this;
	}

	/** kept for older callers: the print stays green like the real hoodie */
	setAccent() {}

	/** @param {THREE.Vector3} worldPos */
	lookAt(worldPos) {
		this.look.copy(worldPos);
		this.lookOn = true;
	}

	/** @param {number} dt */
	update(dt, snap = false) {
		this.t += dt;
		const target = (POSES[this.pose] ?? POSES.idle)(this.t, this.ph);
		const k = snap ? 1 : 1 - Math.exp(-dt * 8);
		const c = this.cur;
		for (const key of KEYS) c[key] += ((target[key] ?? 0) - c[key]) * k;
		// turn the head (and a little of the spine) toward the camera
		let yaw = 0, pitch = 0;
		const w = LOOK[this.pose] ?? 0;
		if (this.lookOn && w > 0) {
			this.root.updateWorldMatrix(true, false);
			const p = this.root.worldToLocal(_v.copy(this.look));
			p.y -= 1.62 + c['body.y'];
			yaw = Math.max(-0.85, Math.min(0.85, Math.atan2(p.x, p.z))) * w;
			pitch = Math.max(-0.35, Math.min(0.32, -Math.atan2(p.y, Math.hypot(p.x, p.z)))) * w;
		}
		const b = this.b;
		b.body.position.set(0, c['body.y'], c['body.z']);
		b.body.rotation.set(c['body.rx'], c['body.ry'], 0);
		b.hips.rotation.set(c['hips.rx'], 0, c['hips.rz']);
		const sy = c['spine.ry'] + yaw * 0.3;
		b.spine.rotation.set(c['spine.rx'] * 0.45, sy * 0.4, c['spine.rz'] * 0.5);
		b.chest.rotation.set(c['spine.rx'] * 0.55, sy * 0.6, c['spine.rz'] * 0.5 - c['hips.rz'] * 0.6);
		const hx = c['head.rx'] + pitch, hy = c['head.ry'] + yaw * 0.7, hz = c['head.rz'];
		b.neck.rotation.set(hx * 0.4, hy * 0.4, hz * 0.4);
		b.head.rotation.set(hx * 0.6, hy * 0.6, hz * 0.6);
		b.shL.rotation.set(c['shL.rx'], c['shL.ry'], c['shL.rz']);
		b.shR.rotation.set(c['shR.rx'], c['shR.ry'], c['shR.rz']);
		b.elL.rotation.set(c['elL.rx'], c['elL.ry'], 0);
		b.elR.rotation.set(c['elR.rx'], c['elR.ry'], 0);
		b.wrL.rotation.set(c['wrL.rx'], 0, c['wrL.rz']);
		b.wrR.rotation.set(c['wrR.rx'], 0, c['wrR.rz']);
		b.hipL.rotation.set(c['hipL.rx'], c['hipL.ry'], c['hipL.rz'] - c['hips.rz']);
		b.hipR.rotation.set(c['hipR.rx'], c['hipR.ry'], c['hipR.rz'] - c['hips.rz']);
		b.knL.rotation.x = c['knL.rx'];
		b.knR.rotation.x = c['knR.rx'];
		b.anL.rotation.x = c['anL.rx'];
		b.anR.rotation.x = c['anR.rx'];
	}
}

/** soft ground contact for a person: a dark disc that fades out */
export { NAMES as BONES };
