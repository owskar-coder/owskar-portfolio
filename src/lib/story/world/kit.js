// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// Low-poly construction kit.
// Every static prop in a zone is baked into ONE vertex-coloured mesh per material,
// so a whole neighbourhood costs a couple of draw calls.

import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import fontData from '../fonts/hanken-700.typeface.json';

export const font = new Font(fontData);
export const TAU = Math.PI * 2;

const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

/**
 * @typedef {{x?:number,y?:number,z?:number,rx?:number,ry?:number,rz?:number,s?:number,sx?:number,sy?:number,sz?:number}} T
 */

/** @param {T} [t] */
export function mat4(t = {}) {
	_p.set(t.x ?? 0, t.y ?? 0, t.z ?? 0);
	_e.set(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0, 'YXZ');
	_q.setFromEuler(_e);
	const s = t.s ?? 1;
	_s.set(t.sx ?? s, t.sy ?? s, t.sz ?? s);
	return new THREE.Matrix4().compose(_p, _q, _s);
}

export class Builder {
	constructor() {
		/** @type {THREE.BufferGeometry[]} */
		this.parts = [];
		this.stack = [new THREE.Matrix4()];
	}
	/** @param {T} t */
	push(t) {
		this.stack.push(this.stack[this.stack.length - 1].clone().multiply(mat4(t)));
		return this;
	}
	pop() {
		if (this.stack.length > 1) this.stack.pop();
		return this;
	}
	/**
	 * @param {THREE.BufferGeometry} geo
	 * @param {THREE.ColorRepresentation | ((x:number, y:number, z:number) => THREE.Color)} color
	 *   a colour, or a function of the part's own (untransformed) vertex position
	 * @param {T} [t]
	 * @param {number} [glow] multiplier, >1 pushes the colour into HDR so bloom catches it
	 */
	add(geo, color, t, glow = 1) {
		const g = geo.index ? geo.toNonIndexed() : geo.clone();
		for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
		if (!g.getAttribute('normal')) g.computeVertexNormals();
		g.clearGroups();
		const n = g.getAttribute('position').count;
		const arr = new Float32Array(n * 3);
		if (typeof color === 'function') {
			const P = g.getAttribute('position');
			for (let i = 0; i < n; i++) {
				const c = color(P.getX(i), P.getY(i), P.getZ(i));
				arr[i * 3] = c.r * glow;
				arr[i * 3 + 1] = c.g * glow;
				arr[i * 3 + 2] = c.b * glow;
			}
		} else {
			_c.set(color);
			const r = _c.r * glow, gg = _c.g * glow, b = _c.b * glow;
			for (let i = 0; i < n; i++) {
				arr[i * 3] = r;
				arr[i * 3 + 1] = gg;
				arr[i * 3 + 2] = b;
			}
		}
		const m = this.stack[this.stack.length - 1].clone();
		if (t) m.multiply(mat4(t));
		g.applyMatrix4(m);
		g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
		this.parts.push(g);
		return this;
	}
	box(w, h, d, color, t, glow) {
		return this.add(new THREE.BoxGeometry(w, h, d), color, t, glow);
	}
	cyl(rt, rb, h, seg, color, t, glow) {
		return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), color, t, glow);
	}
	cone(r, h, seg, color, t, glow) {
		return this.add(new THREE.ConeGeometry(r, h, seg), color, t, glow);
	}
	ball(r, detail, color, t, glow) {
		return this.add(new THREE.IcosahedronGeometry(r, detail), color, t, glow);
	}
	sphere(r, ws, hs, color, t, glow) {
		return this.add(new THREE.SphereGeometry(r, ws, hs), color, t, glow);
	}
	plane(w, h, color, t, glow) {
		return this.add(new THREE.PlaneGeometry(w, h), color, t, glow);
	}
	/**
	 * Organic blob — a softly lumpy sphere with smooth normals, shaded from `under` (bottom)
	 * to `over` (top). Foliage, bushes, clouds. Put it on a smooth-material builder.
	 */
	blob(r, under, over, t, { detail = 2, lump = 0.13, seed = 1, sy = 1, span = null } = {}) {
		let geo = new THREE.IcosahedronGeometry(r, detail);
		geo.deleteAttribute('normal');
		geo.deleteAttribute('uv');
		geo = mergeVertices(geo);
		const p = geo.getAttribute('position');
		for (let i = 0; i < p.count; i++) {
			const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
			const k = 1 + (jitter((x / r) * 1.6, (y / r) * 1.6, (z / r) * 1.6, seed) - 0.5) * lump * 2;
			p.setXYZ(i, x * k, y * k * sy, z * k);
		}
		geo.computeVertexNormals();
		const a = new THREE.Color(under);
		const c = new THREE.Color(over);
		const out = new THREE.Color();
		// span: [y0, y1] in the parent's space — shade a whole canopy as one shape, not lump by lump
		const y0 = span ? span[0] - (t?.y ?? 0) : -r * sy;
		const y1 = span ? span[1] - (t?.y ?? 0) : r * sy;
		return this.add(geo, (x, y) => out.copy(a).lerp(c, smooth(clamp((y - y0) / (y1 - y0)))), t);
	}
	/** @param {string} str @param {Parameters<typeof textGeometry>[1]} opts */
	text(str, opts, color, t, glow) {
		return this.add(textGeometry(str, opts), color, t, glow);
	}
	get size() {
		return this.parts.length;
	}
	/** @param {THREE.Material} material */
	build(material, name = '') {
		const mesh = new THREE.Mesh(
			this.parts.length ? mergeGeometries(this.parts, false) : new THREE.BufferGeometry(),
			material
		);
		this.parts.length = 0;
		mesh.geometry.computeBoundingSphere();
		mesh.name = name;
		return mesh;
	}
}

/**
 * Extruded 3D text, centred on x, sitting on y=0, centred on z.
 * @param {string} str
 * @param {{size?:number, depth?:number, bevel?:number, curve?:number, align?:'left'|'center'|'right'}} [o]
 */
export function textGeometry(str, o = {}) {
	const size = o.size ?? 1;
	const depth = o.depth ?? size * 0.25;
	const bevel = o.bevel ?? size * 0.03;
	const g = new TextGeometry(str, {
		font,
		size,
		depth,
		curveSegments: o.curve ?? 5,
		bevelEnabled: bevel > 0,
		bevelThickness: bevel,
		bevelSize: bevel * 0.7,
		bevelSegments: 1
	});
	g.computeBoundingBox();
	const bb = /** @type {THREE.Box3} */ (g.boundingBox);
	const align = o.align ?? 'center';
	const dx = align === 'center' ? -(bb.min.x + bb.max.x) / 2 : align === 'right' ? -bb.max.x : -bb.min.x;
	g.translate(dx, 0, -depth / 2);
	return g;
}

export function createMaterials() {
	return {
		/** faceted, lit, vertex-coloured: the whole low-poly world */
		solid: new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.86, metalness: 0.03 }),
		/** same but smooth normals (cylinders, candles, rounded things) */
		smooth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.04 }),
		/** unlit, HDR vertex colours: windows, neon, bulbs, signs — bloom picks these up */
		glow: glowMaterial(),
		/** additive glow (beams, halos) */
		beam: new THREE.MeshBasicMaterial({
			vertexColors: true,
			transparent: true,
			opacity: 0.22,
			blending: THREE.AdditiveBlending,
			depthWrite: false,
			side: THREE.DoubleSide
		}),
		glass: new THREE.MeshStandardMaterial({
			color: 0xbfd6ff,
			transparent: true,
			opacity: 0.16,
			roughness: 0.08,
			metalness: 0.4,
			depthWrite: false,
			side: THREE.DoubleSide
		})
	};
}

/**
 * Unlit vertex-coloured glow with a soft knee: brightness above 1.0 keeps only a third of its
 * excess (scaled as a whole, so neon keeps its colour) — a sign authored at 2.5× reads as lit,
 * not as a white smear under bloom.
 */
export function glowMaterial(knee = 0.34) {
	const m = new THREE.MeshBasicMaterial({ vertexColors: true });
	m.onBeforeCompile = (sh) => {
		sh.fragmentShader = sh.fragmentShader.replace(
			'#include <color_fragment>',
			`#include <color_fragment>\n\tfloat glowMax = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b);\n\tif (glowMax > 1.0) diffuseColor.rgb *= (1.0 + (glowMax - 1.0) * ${knee.toFixed(2)}) / glowMax; // keeps the hue`
		);
	};
	m.customProgramCacheKey = () => `glow-knee-${knee}`;
	return m;
}

/**
 * A canvas drawn once and wrapped as a texture.
 * @param {number} w @param {number} h
 * @param {(g:CanvasRenderingContext2D, w:number, h:number)=>void} draw
 */
export function canvasTexture(w, h, draw) {
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
	draw(g, w, h);
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 8;
	return t;
}

/** A live canvas you can redraw every frame (screens, timers, chalkboards). */
export function liveCanvas(w, h) {
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
	const tex = new THREE.CanvasTexture(c);
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.anisotropy = 8;
	return { canvas: c, g, tex, w, h };
}

/**
 * Flat textured card. Unlit, so it reads like a screen or a printed sign.
 * @param {THREE.Texture} tex @param {number} w @param {number} h
 */
export function card(tex, w, h, { glow = 1, transparent = true, side = THREE.FrontSide, fog = true } = {}) {
	const m = new THREE.MeshBasicMaterial({ map: tex, transparent, side, fog });
	m.color.setScalar(glow);
	const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
	return mesh;
}

export const FONTS = {
	display: '"Fraunces Variable", Georgia, serif',
	body: '"Hanken Grotesk", system-ui, sans-serif',
	mono: '"JetBrains Mono", ui-monospace, monospace'
};

/** rounded-rect path helper for canvas drawing */
export function rr(g, x, y, w, h, r) {
	g.beginPath();
	g.moveTo(x + r, y);
	g.arcTo(x + w, y, x + w, y + h, r);
	g.arcTo(x + w, y + h, x, y + h, r);
	g.arcTo(x, y + h, x, y, r);
	g.arcTo(x, y, x + w, y, r);
	g.closePath();
}

/** deterministic pseudo-random, so the world is identical on every visit */
export function rng(seed = 1) {
	let s = seed >>> 0 || 1;
	return () => {
		s ^= s << 13;
		s ^= s >>> 17;
		s ^= s << 5;
		return ((s >>> 0) % 100000) / 100000;
	};
}

// ── shared props ────────────────────────────────────────────────────────────

/**
 * Low-poly tree.
 * @param {Builder} b
 */
export function tree(b, x, z, { s = 1, y = 0, leaf = '#3f7d3a', leaf2 = null, trunk = '#5e4130', kind = 'round', seed = 1, soft = null } = {}) {
	const r = rng(seed * 97 + Math.round(x * 13 + z * 7));
	const ry = r() * TAU;
	b.push({ x, y, z, s, ry });
	if (soft && kind !== 'palm') {
		soft.push({ x, y, z, s, ry });
		const under = new THREE.Color(leaf).multiplyScalar(0.55);
		const over = new THREE.Color(leaf2 ?? leaf).multiplyScalar(1.1);
		const k = seed * 13 + Math.round(x * 7 - z * 3);
		if (kind === 'pine') {
			soft.cyl(0.11, 0.17, 1.4, 10, trunk, { y: 0.7 });
			const tiers = [[1.35, 2.0, 1.6], [1.05, 1.7, 2.55], [0.75, 1.4, 3.35], [0.45, 1.05, 4.0]];
			tiers.forEach(([rad, h, ty], i) => {
				const cone = new THREE.ConeGeometry(rad, h, 14, 3);
				const cu = new THREE.Color(leaf).multiplyScalar(0.5 + i * 0.08);
				const co = new THREE.Color(leaf2 ?? leaf).multiplyScalar(1.05);
				const out = new THREE.Color();
				soft.add(cone, (cx, cy) => out.copy(cu).lerp(co, smooth(clamp(cy / h + 0.5))), { y: ty, ry: i * 0.7 });
			});
		} else {
			soft.cyl(0.12, 0.2, 2.1, 10, trunk, { y: 1.05 });
			soft.cyl(0.05, 0.09, 1.0, 7, trunk, { x: 0.28, y: 1.95, rz: -0.62 });
			soft.cyl(0.05, 0.08, 0.9, 7, trunk, { x: -0.25, y: 1.8, rz: 0.72, ry: 0.4 });
			const blobs = [[0, 2.85, 0, 1.0], [0.68, 2.6, 0.22, 0.74], [-0.62, 2.55, -0.18, 0.72], [0.18, 3.35, -0.28, 0.7], [-0.25, 3.05, 0.58, 0.62], [0.5, 3.15, -0.62, 0.56], [-0.55, 3.2, -0.5, 0.5]];
			blobs.forEach(([bx, by, bz, br], i) => soft.blob(br, under, over, { x: bx, y: by, z: bz }, { seed: k + i, sy: 0.92, span: [1.95, 3.95] }));
		}
		soft.pop();
		b.pop();
		return;
	}
	if (kind === 'palm') {
		for (let i = 0; i < 5; i++) b.cyl(0.11 - i * 0.012, 0.13 - i * 0.012, 0.9, 5, trunk, { y: 0.45 + i * 0.85, rz: (i - 2) * 0.04 });
		for (let i = 0; i < 7; i++) {
			const a = (i / 7) * TAU;
			b.add(new THREE.ConeGeometry(0.28, 2.2, 3), leaf, { x: Math.cos(a) * 0.9, y: 4.3, z: Math.sin(a) * 0.9, rx: Math.sin(a) * 1.25, rz: -Math.cos(a) * 1.25, sz: 0.25 });
		}
		b.ball(0.22, 0, '#6b5a2a', { y: 4.4 });
	} else if (kind === 'pine') {
		b.cyl(0.12, 0.16, 1.2, 5, trunk, { y: 0.6 });
		b.cone(1.25, 2.2, 7, leaf, { y: 2.0 });
		b.cone(0.95, 1.8, 7, leaf2 ?? leaf, { y: 3.0 });
		b.cone(0.6, 1.3, 7, leaf, { y: 3.85 });
	} else {
		b.cyl(0.14, 0.2, 1.8, 6, trunk, { y: 0.9 });
		b.ball(1.15, 0, leaf, { y: 2.55, sy: 0.9 });
		b.ball(0.8, 0, leaf2 ?? leaf, { x: 0.55, y: 2.95, z: 0.3 });
		b.ball(0.7, 0, leaf, { x: -0.5, y: 2.2, z: -0.35 });
	}
	b.pop();
}

/**
 * Street lamp: post in `b`, bulb in the glow builder.
 * @param {Builder} b @param {Builder} gb
 */
export function lamp(b, gb, x, z, { h = 4.4, ry = 0, color = '#ffd49a', post = '#2c2a2e', glow = 1.5, y = 0 } = {}) {
	b.push({ x, y, z, ry });
	b.cyl(0.07, 0.1, h, 6, post, { y: h / 2 });
	b.box(0.9, 0.07, 0.07, post, { x: 0.4, y: h - 0.05 });
	b.cyl(0.18, 0.26, 0.18, 6, post, { x: 0.8, y: h - 0.1 });
	b.pop();
	gb.push({ x, y, z, ry });
	gb.sphere(0.13, 14, 10, color, { x: 0.8, y: h - 0.25 }, glow);
	gb.pop();
}

/** puffy low-poly cloud */
export function cloud(b, x, y, z, { s = 1, color = '#ffffff', seed = 3, shade = '#dfe7f0' } = {}) {
	const r = rng(seed);
	b.push({ x, y, z, s });
	const n = 5 + Math.floor(r() * 3);
	for (let i = 0; i < n; i++) {
		const rad = 1.2 + r() * 1.4;
		b.blob(rad, shade, color, { x: (i - n / 2) * 1.5 + r() * 0.8, y: r() * 0.9, z: (r() - 0.5) * 1.8 }, { detail: 1, lump: 0.06, seed: seed * 7 + i, sy: 0.72 });
	}
	b.pop();
}

/** a ring of glowing bulbs hanging on a sagging wire between two points */
export function stringLights(b, gb, ax, ay, az, bx, by, bz, { n = 14, sag = 0.8, colors = ['#ffd27a', '#ff8fb8', '#8fc1ff'], glow = 1.45 } = {}) {
	let px = ax, py = ay, pz = az;
	for (let i = 1; i <= n; i++) {
		const t = i / n;
		const x = ax + (bx - ax) * t;
		const z = az + (bz - az) * t;
		const y = ay + (by - ay) * t - Math.sin(t * Math.PI) * sag;
		const dx = x - px, dy = y - py, dz = z - pz;
		const len = Math.hypot(dx, dy, dz);
		const wire = new THREE.CylinderGeometry(0.012, 0.012, len, 3);
		const m = new THREE.Matrix4().lookAt(new THREE.Vector3(px, py, pz), new THREE.Vector3(x, y, z), new THREE.Vector3(0, 1, 0));
		wire.rotateX(Math.PI / 2);
		wire.applyMatrix4(m);
		wire.translate((px + x) / 2, (py + y) / 2, (pz + z) / 2);
		b.add(wire, '#1d1a1a');
		if (i < n) gb.sphere(0.05, 10, 8, colors[i % colors.length], { x, y: y - 0.07, z }, glow);
		px = x;
		py = y;
		pz = z;
	}
}

/** soft dark ellipse under characters and vehicles — fakes a contact shadow */
export function blobShadow(w = 1, d = 1, opacity = 0.35) {
	const tex = canvasTexture(128, 128, (g) => {
		const grd = g.createRadialGradient(64, 64, 4, 64, 64, 62);
		grd.addColorStop(0, 'rgba(0,0,0,1)');
		grd.addColorStop(1, 'rgba(0,0,0,0)');
		g.fillStyle = grd;
		g.fillRect(0, 0, 128, 128);
	});
	// the texture is black with a radial alpha, so the default white tint keeps it black
	const m = new THREE.Mesh(
		new THREE.PlaneGeometry(w, d),
		new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity, depthWrite: false })
	);
	m.rotation.x = -Math.PI / 2;
	m.position.y = 0.02;
	m.renderOrder = 1;
	return m;
}

/** deterministic 0..1 noise from a position: identical corners get identical values */
export const jitter = (x, y, z, seed = 0) => {
	const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 19.19) * 43758.5453;
	return v - Math.floor(v);
};

/** helper: lerp, clamp, smoothstep, range */
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const range = (v, a, b) => clamp((v - a) / (b - a));
export const smooth = (t) => t * t * (3 - 2 * t);
export const ease = (v, a, b) => smooth(range(v, a, b));
