// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// 05 · The Arena — competitive programming. A contest night: the clock on the big screen, teams
// with a balloon for every solved problem, a podium, a crowd — and a gold ring to rise through.

import * as THREE from 'three';
import { liveCanvas, canvasTexture, card, rr, FONTS, rng, TAU, ease } from '../kit.js';
import { beam, halo } from '../flame.js';

const RED = {
	skyTop: '#040104', skyHorizon: '#2a0612', skyBottom: '#050102',
	sky: 'day', skyK: 0, skyGain: 1.1, fog: '#2a0a14', fogNear: 26, fogFar: 260, fogSun: 0,
	hemi: 0, sun: '#ffe4c4', sunI: 6, sunDir: [-0.35, 0.62, 0.7], sunGlow: 0,
	stars: 0.6, bloom: 0.5, exposure: 1.35, rim: 0.55, env: 1, dof: 0.1, vignette: 0.34, sat: 1.05, shadowFar: 26
};
const WINS = { ...RED, dof: 0.2 };
const RISE = { ...RED, sunI: 0, dof: 0 };
const SKY = {
	...RED, skyTop: '#3f8fe8', skyHorizon: '#dff3ff', skyBottom: '#ffffff', skyK: 1,
	fog: '#eef6ff', fogNear: 20, fogFar: 200, sun: '#fff6e0', sunI: 0, sunDir: [0.4, 0.8, 0.3], sunGlow: 0.4,
	stars: 0, bloom: 0.25, exposure: 1.05, dof: 0, vignette: 0.2
};

const PROBLEMS = [['A', 'Two Pointers'], ['B', 'Binary Search'], ['C', 'DP on Trees'], ['D', 'Shortest Paths']];

export default {
	id: 'arena',
	origin: [600, 0, -300],
	span: 4.8,
	card: [0, 0.7],
	mirror: { y: 0, u: [0, 3.9] },
	probes: [{ u: 0, at: [0, 3.2, 1.5] }],
	stations: {
		'arena-intro': [0.7, 1.7],
		'arena-wins': [2.3, 3.3]
	},
	shots: [
		{ u: 0, pos: [0, 13, 25], look: [0, 4.6, -8], fov: 50, cut: true },
		{ u: 0.7, pos: [7.2, 3.6, 9.6], look: [-1.6, 4.5, -10], fov: 45, focus: 17 },
		{ u: 1.7, pos: [6.6, 3.3, 8.4], look: [-1.6, 4.5, -10], fov: 45, focus: 16 },
		{ u: 2.3, pos: [-4.4, 2.5, 1.2], look: [0.5, 2.35, -6], fov: 42, focus: 8.6 },
		{ u: 3.3, pos: [-3.9, 2.7, 0.7], look: [0.5, 2.4, -6], fov: 42, focus: 7.8 },
		{ u: 3.8, pos: [-1.5, 9, 3], look: [0, 34, -3], fov: 56 },
		{ u: 4.3, pos: [0, 30, 0.5], look: [0, 70, -2], fov: 56 },
		{ u: 4.8, pos: [0, 78, 1], look: [0, 130, -6], fov: 54 }
	],
	atmosphere: [
		{ u: 0, ...RED },
		{ u: 1.8, ...RED },
		{ u: 2.3, ...WINS },
		{ u: 3.35, ...WINS },
		{ u: 3.75, ...RISE },
		{ u: 4.15, ...RISE, skyK: 0.35 },
		{ u: 4.8, ...SKY }
	],

	/** @param {any} ctx */
	async build(ctx) {
		const { uTime } = ctx;
		const [arena, crowdMap] = await Promise.all([
			ctx.loadSet('arena', { sun: false }),
			new THREE.TextureLoader().loadAsync('/story/tex/crowd.webp'),
			ctx.people('me', 'dev-b', 'stu-a')
		]);
		const group = new THREE.Group(), X = arena.extras, R = rng(57);
		group.add(arena.group);

		// ── the crowd: thousands of standing figures, each a card that sways and jumps ──
		const spots = [];
		X.tiers.forEach(([r, y], i) => {
			const n = Math.floor((TAU * r) / (ctx.mobile ? 1.15 : 0.66));
			for (let k = 0; k < n; k++) {
				const a = ((k + R() * 0.6 + (i % 2) * 0.5) / n) * TAU;
				if (R() > 0.86) continue;
				spots.push([Math.sin(a) * r, y - 0.05, Math.cos(a) * r, a]);
			}
		});
		const cg = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1.15, 2.3).translate(0, 1.11, 0);
		cg.index = quad.index;
		cg.attributes.position = quad.attributes.position;
		cg.attributes.uv = quad.attributes.uv;
		const at = new Float32Array(spots.length * 4), look = new Float32Array(spots.length * 4), tint = new Float32Array(spots.length * 3);
		const CLOTH = ['#c83a4a', '#3a6ac8', '#e0a63a', '#4a9a6a', '#8a5ab8', '#d8d4cc', '#2a2c34', '#38404e', '#b85a8a', '#3a8a9a'].map((c) => new THREE.Color(c));
		spots.forEach(([x, y, z, a], i) => {
			at.set([x, y, z, a + Math.PI], i * 4);
			look.set([Math.floor(R() * 10), R(), 0.9 + R() * 0.16, R()], i * 4);
			const c = CLOTH[Math.floor(R() * CLOTH.length)];
			tint.set([c.r, c.g, c.b], i * 3);
		});
		cg.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 4));
		cg.setAttribute('aLook', new THREE.InstancedBufferAttribute(look, 4));
		cg.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 3));
		cg.instanceCount = spots.length;
		crowdMap.colorSpace = THREE.NoColorSpace;
		crowdMap.anisotropy = 4;
		const crowd = new THREE.Mesh(
			cg,
			new THREE.ShaderMaterial({
				uniforms: { uTime, tMap: { value: crowdMap }, uHype: { value: 0.3 } },
				vertexShader: /* glsl */ `
					attribute vec4 aAt, aLook;
					attribute vec3 aTint;
					uniform float uTime, uHype;
					varying vec2 vUv;
					varying vec3 vTint, vW;
					varying float vPh;
					void main() {
						float jump = abs( sin( uTime * ( 3.4 + aLook.w ) + aLook.y * 6.28 ) ) * 0.16 * uHype * step( 0.35, aLook.w );
						float sway = sin( uTime * 1.3 + aLook.y * 6.28 ) * 0.035 * uv.y;
						vec3 p = position * aLook.z;
						if ( aLook.y > 0.5 ) p.x = - p.x;
						float c = cos( aAt.w ), s = sin( aAt.w );
						vec3 w = aAt.xyz + vec3( c, 0.0, - s ) * ( p.x + sway ) + vec3( 0.0, p.y + jump, 0.0 );
						vUv = ( vec2( mod( aLook.x, 5.0 ), 1.0 - floor( aLook.x / 5.0 ) ) + uv ) / vec2( 5.0, 2.0 );
						vTint = aTint;
						vW = w;
						vPh = aLook.y;
						gl_Position = projectionMatrix * modelViewMatrix * vec4( w, 1.0 );
					}`,
				fragmentShader: /* glsl */ `
					uniform sampler2D tMap;
					uniform float uTime;
					varying vec2 vUv;
					varying vec3 vTint, vW;
					varying float vPh;
					void main() {
						vec4 t = texture2D( tMap, vUv );
						if ( t.a < 0.5 ) discard;
						float cloth = smoothstep( 0.7, 0.95, t.g ), skin = smoothstep( 0.25, 0.5, t.g ) * ( 1.0 - cloth );
						vec3 k = mix( vec3( 0.03, 0.02, 0.02 ), vec3( 0.42, 0.24, 0.16 ), skin );
						k = mix( k, vTint, cloth );
						// lit by the stage in front of them, red light from below, sweeping beams
						float a = atan( vW.x, vW.z ), sweep = pow( 0.5 + 0.5 * sin( a * 3.0 + uTime * 0.7 + vW.y * 0.2 ), 6.0 );
						vec3 light = vec3( 0.40, 0.13, 0.15 ) + vec3( 0.9, 0.55, 0.46 ) * sweep + vec3( 0.5, 0.35, 0.3 ) * smoothstep( 9.0, 0.0, vW.y );
						gl_FragColor = vec4( k * light * ( 0.25 + 1.5 * t.r * t.r ), 1.0 );
					}`
			})
		);
		crowd.frustumCulled = false;
		group.add(crowd);

		// phone lights held up in the crowd
		const NP = ctx.mobile ? 160 : 420, pp = new Float32Array(NP * 3), ps = new Float32Array(NP);
		for (let i = 0; i < NP; i++) {
			const [x, y, z] = spots[Math.floor(R() * spots.length)];
			pp.set([x * 0.985, y + 2.0 + R() * 0.25, z * 0.985], i * 3);
			ps[i] = R();
		}
		const pg = new THREE.BufferGeometry();
		pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
		pg.setAttribute('aSeed', new THREE.BufferAttribute(ps, 1));
		const phones = new THREE.Points(pg, new THREE.ShaderMaterial({
			uniforms: { uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
			vertexShader: 'attribute float aSeed; uniform float uTime; varying float vA; void main() { vec3 p = position; p.x += sin( uTime * 1.2 + aSeed * 40.0 ) * 0.14; vec4 v = modelViewMatrix * vec4( p, 1.0 ); gl_Position = projectionMatrix * v; gl_PointSize = clamp( 420.0 / - v.z, 3.0, 26.0 ); vA = 0.55 + 0.45 * sin( uTime * ( 1.0 + aSeed * 2.0 ) + aSeed * 90.0 ); }',
			fragmentShader: 'varying float vA; void main() { float d = length( gl_PointCoord - 0.5 ) * 2.0; float k = exp( - d * d * 9.0 ) * 5.0 + exp( - d * d * 60.0 ) * 12.0; gl_FragColor = vec4( vec3( 1.0, 0.93, 0.82 ) * k * vA * smoothstep( 1.0, 0.7, d ), 1.0 ); }'
		}));
		phones.frustumCulled = false;
		group.add(phones);

		// ── moving heads ──
		const beams = X.heads.filter((_, i) => i % 2 === 0).map(([x, y, z], i) => {
			const pivot = new THREE.Group();
			pivot.position.set(x, y, z);
			pivot.rotation.order = 'YXZ';
			pivot.add(beam([0, 0, 0], [0, -19, 0], 0.1, 1.9, i % 2 ? '#ff6a7e' : '#ffe2c4', 0.16, uTime, { noise: 0.45, seg: 24 }));
			group.add(pivot);
			return { pivot, a: Math.atan2(x, z + 5), i };
		});
		for (const [x, y, z] of X.heads) {
			const h = halo('#ffd8c8', 1.5, 0.35);
			h.position.set(x, y, z);
			group.add(h);
		}

		// ── screens ──
		const clock = liveCanvas(1280, 480), board = liveCanvas(640, 640);
		const put = (s, tex, glow) => {
			const m = card(tex, s.w, s.h, { transparent: false, glow, fog: false });
			m.position.set(...s.at);
			m.rotation.y = s.ry;
			m.translateZ(0.01);
			group.add(m);
		};
		put(X.screens[0], clock.tex, 1.5);
		put(X.screens[1], board.tex, 1.2);
		put(X.screens[2], board.tex, 1.2);

		// problem cards: panes of light beside the stage
		const cards = PROBLEMS.map(([letter, title], i) => {
			const tex = canvasTexture(640, 340, (g, w, h) => {
				const gr = g.createLinearGradient(0, 0, w, h);
				gr.addColorStop(0, 'rgba(60, 12, 26, 0.92)');
				gr.addColorStop(1, 'rgba(24, 6, 14, 0.80)');
				rr(g, 6, 6, w - 12, h - 12, 26);
				g.fillStyle = gr;
				g.fill();
				g.strokeStyle = '#ff5a74';
				g.lineWidth = 5;
				g.stroke();
				g.fillStyle = '#ff4a68';
				g.font = `700 118px ${FONTS.body}`;
				g.fillText(letter, 40, 142);
				g.fillStyle = '#fff2f4';
				g.font = `700 52px ${FONTS.body}`;
				g.fillText(title, 150, 104);
				g.fillStyle = '#d8a4ae';
				g.font = `500 28px ${FONTS.mono}`;
				g.fillText('1 s · 256 MB', 150, 150);
				rr(g, 40, 210, 340, 84, 42);
				g.fillStyle = '#7ee787';
				g.fill();
				g.fillStyle = '#06210f';
				g.font = `700 44px ${FONTS.body}`;
				g.fillText('✓ Accepted', 74, 267);
			});
			const m = card(tex, 2.5, 1.33, { glow: 1.25, side: THREE.DoubleSide });
			m.position.set(-9.6 + (i % 2) * 2.75, 3.3 - Math.floor(i / 2) * 1.5, -6.8 - (i % 2) * 1.0);
			m.rotation.y = 0.45;
			group.add(m);
			return { m, base: m.position.y };
		});

		// confetti
		const CN = ctx.mobile ? 160 : 420, confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.075, 0.045), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), CN);
		const cc = ['#ffc93a', '#ff3d5e', '#ffffff', '#58d6ff'].map((c) => new THREE.Color(c).multiplyScalar(0.8));
		const conf = Array.from({ length: CN }, (_, i) => {
			confetti.setColorAt(i, cc[i % cc.length]);
			return { x: (R() - 0.5) * 11, z: -6 + (R() - 0.5) * 9, ph: R(), sp: 0.07 + R() * 0.07, rx: R() * 6, ry: R() * 6 };
		});
		confetti.frustumCulled = false;
		group.add(confetti);

		// ── the podium ──
		const stand = (id, pose, x, y, ry) => {
			const p = ctx.person(id, { pose });
			p.root.position.set(x, y, -6);
			p.root.rotation.y = ry;
			group.add(p.root);
			return p;
		};
		const me = stand('me', 'cheer', 0, 1.5, -0.12);
		const finalists = [stand('dev-b', 'clap', -2.3, 1.0, 0.25), stand('stu-a', 'clap', 2.3, 0.7, -0.35)];

		const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
		let lastDraw = -1;
		return {
			group,
			/** @param {any} f */
			update(f) {
				const t = f.time, u = f.uL;
				me.lookAt(f.camera.position);
				me.update(f.dt);
				for (const x of finalists) x.update(f.dt);
				if (f.lights) {
					const [a, b] = f.lights;
					a.color.set('#ff4a66');
					a.intensity = 26;
					a.position.set(-3.2, 3.4, -9.4);
					b.color.set('#ffb45a');
					b.intensity = 26;
					b.position.set(3.2, 3.6, -9.4);
					for (const l of [a, b]) {
						l.decay = 2;
						l.distance = 12;
						l.position.add(group.position);
					}
				}
				crowd.material.uniforms.uHype.value = 0.35 + 0.65 * ease(u, 1.8, 2.4);
				for (const { pivot, a, i } of beams) pivot.rotation.set(0.55 + Math.sin(t * 0.55 + i * 1.7) * 0.42, a + Math.PI + Math.sin(t * 0.37 + i * 2.1) * 0.8, 0);
				cards.forEach((c, i) => (c.m.position.y = c.base + Math.sin(t * 1.1 + i) * 0.07));
				for (let i = 0; i < CN; i++) {
					const c = conf[i], k = (t * c.sp + c.ph) % 1;
					p.set(c.x + Math.sin(t * 0.9 + i) * 0.35, 13 - k * 13, c.z + Math.cos(t * 0.7 + i) * 0.2);
					q.setFromEuler(e.set(c.rx + t * 3, c.ry + t * 2, 0));
					confetti.setMatrixAt(i, m4.compose(p, q, one));
				}
				confetti.instanceMatrix.needsUpdate = true;
				if (t - lastDraw > 0.1) {
					lastDraw = t;
					drawClock(clock.g, clock.w, clock.h, t);
					drawBoard(board.g, board.w, board.h, t);
					clock.tex.needsUpdate = board.tex.needsUpdate = true;
				}
			}
		};
	}
};

function drawClock(g, w, h, t) {
	const gr = g.createLinearGradient(0, 0, 0, h);
	gr.addColorStop(0, '#2a0812');
	gr.addColorStop(1, '#0e0308');
	g.fillStyle = gr;
	g.fillRect(0, 0, w, h);
	// slow diagonal bands
	g.fillStyle = 'rgba(255, 61, 94, 0.08)';
	for (let i = -2; i < 10; i++) {
		const x = i * 180 + ((t * 30) % 180);
		g.beginPath();
		g.moveTo(x, h);
		g.lineTo(x + 70, h);
		g.lineTo(x + 230, 0);
		g.lineTo(x + 160, 0);
		g.fill();
	}
	g.textAlign = 'center';
	g.fillStyle = '#ff5a76';
	g.font = `600 44px ${FONTS.mono}`;
	g.fillText('● CONTEST ENDS IN', w / 2, 92);
	const left = Math.max(0, 7199 - (Math.floor(t * 4) % 7200));
	const hh = String(Math.floor(left / 3600)).padStart(2, '0'), mm = String(Math.floor((left % 3600) / 60)).padStart(2, '0'), ss = String(left % 60).padStart(2, '0');
	g.fillStyle = '#fff0f2';
	g.font = `700 224px ${FONTS.mono}`;
	g.fillText(`${hh}:${mm}:${ss}`, w / 2, 322);
	g.fillStyle = '#e0a8b2';
	g.font = `500 38px ${FONTS.mono}`;
	g.fillText('A ✓   B ✓   C ✓   D ✓      penalty 0', w / 2, 416);
	g.textAlign = 'left';
}

/** an abstract standings table: rows of solved problems lighting up */
function drawBoard(g, w, h, t) {
	g.fillStyle = '#16060c';
	g.fillRect(0, 0, w, h);
	g.fillStyle = '#ff5a76';
	g.font = `700 46px ${FONTS.body}`;
	g.fillText('Standings', 36, 70);
	for (let i = 0; i < 8; i++) {
		const y = 104 + i * 64;
		g.fillStyle = i ? 'rgba(255, 90, 118, 0.10)' : 'rgba(255, 201, 58, 0.22)';
		rr(g, 28, y, w - 56, 54, 12);
		g.fill();
		g.fillStyle = i ? '#f0c4cc' : '#ffd25a';
		g.font = `700 32px ${FONTS.mono}`;
		g.fillText(String(i + 1), 48, y + 38);
		g.fillStyle = i ? 'rgba(240, 196, 204, 0.55)' : '#ffd25a';
		rr(g, 96, y + 20, 150 - ((i * 37) % 60), 14, 7);
		g.fill();
		for (let k = 0; k < 6; k++) {
			const solved = k < 6 - Math.floor(i * 0.75), blink = i === 2 && k === 4 && Math.sin(t * 5) > 0;
			g.fillStyle = blink ? '#ffd25a' : solved ? '#6fdc7c' : 'rgba(255, 255, 255, 0.10)';
			rr(g, 290 + k * 52, y + 10, 40, 34, 8);
			g.fill();
		}
	}
}
