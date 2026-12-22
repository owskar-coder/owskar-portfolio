<script>
	import { onMount } from 'svelte';
	import { me } from '#lib/data.js';
	import { clamp, reducedMotion } from '#lib/motion.js';

	/** @type {HTMLCanvasElement} */
	let canvas;
	/** @type {HTMLElement} */
	let section;
	let count = $state(0);

	onMount(() => {
		const ctx = canvas.getContext('2d', { alpha: true });
		const still = reducedMotion();
		let W = 0, H = 0, dpr = 1, img, buf;
		/** @type {Float32Array} */ let P; // x y z vx vy vz hx hy hz sx sy sz (scatter dir) color
		let N = 0;
		/** @type {Uint32Array} */ let colors;
		const STRIDE = 12;
		const mouse = { x: -9999, y: -9999, nx: 0.5, ny: 0.5, sx: 0.5, sy: 0.5 };
		let scatter = 0; // driven by scroll
		let raf = 0;
		let t0 = performance.now();

		// little-endian ABGR packed colours
		const pack = (r, g, b, a = 255) => (a << 24) | (b << 16) | (g << 8) | r;
		const PALETTE = [
			[236, 232, 225],
			[236, 232, 225],
			[236, 232, 225],
			[214, 208, 199],
			[255, 106, 61],
			[95, 212, 196]
		];

		function sample() {
			const rect = section.getBoundingClientRect();
			dpr = Math.min(devicePixelRatio || 1, 2);
			W = Math.floor(rect.width);
			H = Math.floor(innerHeight);
			canvas.width = W * dpr;
			canvas.height = H * dpr;
			canvas.style.height = H + 'px';
			img = ctx.createImageData(canvas.width, canvas.height);
			buf = new Uint32Array(img.data.buffer);

			// render the name off-screen and read its pixels
			const off = document.createElement('canvas');
			off.width = W;
			off.height = H;
			const o = off.getContext('2d');
			const mobile = W < 720;
			let fs = Math.min(H * (mobile ? 0.3 : 0.46), 400);
			o.font = `italic 400 ${fs}px "Fraunces Variable", Georgia, serif`;
			if ('letterSpacing' in o) o.letterSpacing = `${fs * 0.03}px`;
			const w = o.measureText(me.first).width;
			const maxW = W * (mobile ? 0.78 : 0.84);
			if (w > maxW) {
				fs *= maxW / w;
				o.font = `italic 400 ${fs}px "Fraunces Variable", Georgia, serif`;
			}
			if ('letterSpacing' in o) o.letterSpacing = `${fs * 0.03}px`;
			o.fillStyle = '#fff';
			o.textAlign = 'center';
			o.textBaseline = 'alphabetic';
			const baseY = H * (mobile ? 0.38 : 0.47);
			o.fillText(me.first, W / 2, baseY);
			const data = o.getImageData(0, 0, W, H).data;

			// pick a step so we land near the target particle count
			let filled = 0;
			for (let i = 3; i < data.length; i += 4 * 3) if (data[i] > 128) filled++;
			filled *= 3;
			const target = mobile ? 9000 : 26000;
			const layers = 3; // extrude the letters into a volume — the "statue"
			const step = Math.max(1, Math.sqrt((filled * layers) / target));

			const pts = [];
			for (let y = 0; y < H; y += step) {
				for (let x = 0; x < W; x += step) {
					const xi = Math.floor(x), yi = Math.floor(y);
					if (data[(yi * W + xi) * 4 + 3] > 128) {
						for (let l = 0; l < layers; l++) pts.push(x - W / 2, y - H / 2, (l - 1) * 14 + (Math.random() - 0.5) * 10);
					}
				}
			}
			// ambient dust around the statue
			const dust = mobile ? 300 : 900;
			for (let i = 0; i < dust; i++) pts.push((Math.random() - 0.5) * W * 1.3, (Math.random() - 0.5) * H * 1.2, (Math.random() - 0.5) * 900);

			N = pts.length / 3;
			count = N - dust;
			const old = P;
			P = new Float32Array(N * STRIDE);
			colors = new Uint32Array(N);
			for (let i = 0; i < N; i++) {
				const j = i * STRIDE;
				const hx = pts[i * 3], hy = pts[i * 3 + 1], hz = pts[i * 3 + 2];
				const isDust = i >= N - dust;
				// start from a wide cloud so the name assembles on load
				const a = Math.random() * Math.PI * 2, r = 300 + Math.random() * 900;
				const prev = old && i < old.length / STRIDE ? i * STRIDE : -1;
				P[j] = prev >= 0 ? old[prev] : still ? hx : Math.cos(a) * r;
				P[j + 1] = prev >= 0 ? old[prev + 1] : still ? hy : Math.sin(a) * r * 0.6;
				P[j + 2] = prev >= 0 ? old[prev + 2] : still ? hz : (Math.random() - 0.5) * 1200;
				P[j + 6] = hx;
				P[j + 7] = hy;
				P[j + 8] = hz;
				// direction this particle flies when the page scrolls
				const d = Math.random() * Math.PI * 2;
				P[j + 9] = Math.cos(d) * (0.4 + Math.random());
				P[j + 10] = Math.sin(d) * (0.4 + Math.random()) - 0.6;
				P[j + 11] = (Math.random() - 0.3) * 2;
				const c = isDust ? [120, 118, 114] : PALETTE[Math.random() < 0.9 ? (Math.random() * 4) | 0 : 4 + ((Math.random() * 2) | 0)];
				colors[i] = pack(c[0], c[1], c[2]);
			}
		}

		function frame(now) {
			const t = (now - t0) / 1000;
			mouse.sx += (mouse.nx - mouse.sx) * 0.05;
			mouse.sy += (mouse.ny - mouse.sy) * 0.05;
			// slow idle sway + cursor steering = it reads as an object in space
			const sway = W < 720 ? 0.35 : 1;
			const ry = ((mouse.sx - 0.5) * 0.7 + Math.sin(t * 0.35) * 0.12) * sway;
			const rx = (mouse.sy - 0.5) * -0.35 + Math.cos(t * 0.27) * 0.05;
			const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx);
			const f = 1100;
			const ox = W / 2, oy = H / 2;
			const sc = scatter * scatter * 900;
			const mxp = mouse.x, myp = mouse.y;
			const R2 = 120 * 120;

			buf.fill(0);
			const cw = canvas.width, ch = canvas.height;
			const size = dpr >= 1.5 ? 2 : 1;

			for (let i = 0; i < N; i++) {
				const j = i * STRIDE;
				let x = P[j], y = P[j + 1], z = P[j + 2];
				let vx = P[j + 3], vy = P[j + 4], vz = P[j + 5];
				const tx = P[j + 6] + P[j + 9] * sc;
				const ty = P[j + 7] + P[j + 10] * sc;
				const tz = P[j + 8] + P[j + 11] * sc;
				vx += (tx - x) * 0.028;
				vy += (ty - y) * 0.028;
				vz += (tz - z) * 0.028;

				// rotate to screen space
				let X = x * cy + z * sy;
				let Z = -x * sy + z * cy;
				let Y = y * cx - Z * sx;
				Z = y * sx + Z * cx;
				const k = f / (f + Z);
				const px = ox + X * k, py = oy + Y * k;

				// cursor pushes dots away in screen space
				const dx = px - mxp, dy = py - myp;
				const d2 = dx * dx + dy * dy;
				if (d2 < R2) {
					const d = Math.sqrt(d2) + 0.001;
					const force = (1 - d / 120) * 6;
					vx += (dx / d) * force;
					vy += (dy / d) * force;
					vz -= force * 2;
				}
				vx *= 0.86; vy *= 0.86; vz *= 0.86;
				P[j] = x + vx; P[j + 1] = y + vy; P[j + 2] = z + vz;
				P[j + 3] = vx; P[j + 4] = vy; P[j + 5] = vz;

				if (k <= 0) continue;
				const ix = (px * dpr) | 0, iy = (py * dpr) | 0;
				if (ix < 0 || iy < 0 || ix >= cw - 1 || iy >= ch - 1) continue;
				// depth fog: far dots get dimmer
				const fog = clamp(1.15 - Z / 700, 0.15, 1);
				const c = colors[i];
				const a = ((fog * 255) | 0) << 24;
				const col = (c & 0x00ffffff) | a;
				const p = iy * cw + ix;
				buf[p] = col;
				if (size === 2) {
					buf[p + 1] = col;
					buf[p + cw] = col;
					buf[p + cw + 1] = col;
				}
			}
			ctx.putImageData(img, 0, 0);
			raf = requestAnimationFrame(frame);
		}

		const onMove = (e) => {
			const r = canvas.getBoundingClientRect();
			mouse.x = e.clientX - r.left;
			mouse.y = e.clientY - r.top;
			mouse.nx = mouse.x / r.width;
			mouse.ny = mouse.y / r.height;
		};
		const onLeave = () => {
			mouse.x = mouse.y = -9999;
			mouse.nx = mouse.ny = 0.5;
		};
		const onScroll = () => {
			scatter = clamp(scrollY / (innerHeight * 0.9));
		};
		let lastW = 0;
		const onResize = () => {
			if (Math.abs(innerWidth - lastW) < 40 && lastW) return; // ignore mobile URL-bar resizes
			lastW = innerWidth;
			sample();
		};

		let visible = true;
		const io = new IntersectionObserver(([e]) => {
			visible = e.isIntersecting;
			cancelAnimationFrame(raf);
			if (visible) raf = requestAnimationFrame(frame);
		});

		document.fonts.load('italic 400 100px "Fraunces Variable"').finally(() => {
			lastW = innerWidth;
			sample();
			onScroll();
			io.observe(section);
		});

		addEventListener('pointermove', onMove, { passive: true });
		document.addEventListener('pointerleave', onLeave);
		addEventListener('scroll', onScroll, { passive: true });
		addEventListener('resize', onResize);
		return () => {
			cancelAnimationFrame(raf);
			io.disconnect();
			removeEventListener('pointermove', onMove);
			document.removeEventListener('pointerleave', onLeave);
			removeEventListener('scroll', onScroll);
			removeEventListener('resize', onResize);
		};
	});
</script>

<section class="hero" bind:this={section} id="top">
	<canvas bind:this={canvas} aria-hidden="true"></canvas>
	<h1 class="sr-only">{me.name} — {me.role}, {me.location}</h1>

	<div class="corner tl mono" data-fall>
		<span class="dot"></span>{me.status}
	</div>
	<div class="corner tr mono" data-fall>
		{me.location}<br /><span class="mute">{count ? count.toLocaleString('en-IN') : '—'} particles · move your cursor</span>
	</div>

	<div class="copy wrap">
		<div class="left">
			<p class="kicker mono">{me.name} — {me.role}</p>
			<p class="headline display">{me.headline}</p>
		</div>
		<div class="right">
			<p class="intro">{me.intro}</p>
			<div class="ctas">
				<a class="btn solid" href="#projects">See the work <span aria-hidden="true">↘</span></a>
				<a class="btn" href="#contact">Get in touch</a>
			</div>
			<a class="story-link" href="/story/">
				<span class="orb" aria-hidden="true"></span>
				<span class="sl-text">
					<b>Story mode</b>
					<span>Walk through my life in 3D — candles, code, students, contests</span>
				</span>
				<span class="arrow" aria-hidden="true">→</span>
			</a>
		</div>
	</div>

	<div class="scroll mono" aria-hidden="true"><span></span>scroll</div>
</section>

<style>
	.hero {
		position: relative;
		height: 100svh;
		min-height: 640px;
		overflow: hidden;
	}
	canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	.corner {
		position: absolute;
		top: 6.2rem;
		color: var(--text);
		line-height: 1.7;
	}
	.tl {
		left: 2rem;
		display: flex;
		align-items: center;
		gap: 0.6rem;
	}
	.tr {
		right: 2rem;
		text-align: right;
	}
	.mute {
		color: var(--mute);
	}
	.dot {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: var(--teal);
		box-shadow: 0 0 0 0 var(--teal);
		animation: ping 2.4s infinite;
	}
	@keyframes ping {
		70% { box-shadow: 0 0 0 9px transparent; }
		100% { box-shadow: 0 0 0 0 transparent; }
	}
	.copy {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 3.2rem;
		display: grid;
		grid-template-columns: 1.25fr 1fr;
		gap: 3rem;
		align-items: end;
		pointer-events: none;
	}
	.copy :global(a) {
		pointer-events: auto;
	}
	.kicker {
		color: var(--mute);
		margin: 0 0 1rem;
	}
	.headline {
		font-size: clamp(1.9rem, 3.3vw, 3.1rem);
		margin: 0;
		max-width: 17ch;
		line-height: 1.05;
	}
	.intro {
		color: #bdb8b0;
		margin: 0 0 1.4rem;
		max-width: 40ch;
	}
	.ctas {
		display: flex;
		gap: 0.7rem;
		flex-wrap: wrap;
	}
	/* the door into story mode */
	.story-link {
		margin-top: 1rem;
		display: inline-flex;
		align-items: center;
		gap: 0.85rem;
		max-width: 100%;
		padding: 0.6rem 1rem 0.6rem 0.6rem;
		border-radius: 18px;
		border: 1px solid color-mix(in oklab, var(--ember) 45%, transparent);
		background: linear-gradient(100deg, color-mix(in oklab, var(--ember) 16%, transparent), rgba(255, 255, 255, 0.02));
		backdrop-filter: blur(12px);
		-webkit-backdrop-filter: blur(12px);
		color: var(--text);
		text-decoration: none;
		transition:
			transform 0.35s var(--ease),
			border-color 0.35s;
	}
	.story-link:hover {
		transform: translateY(-2px);
		border-color: var(--ember);
	}
	.orb {
		flex: none;
		width: 38px;
		height: 38px;
		border-radius: 50%;
		background: radial-gradient(circle at 50% 68%, #fff 0 9%, #ffd27a 22%, #ff8a2a 46%, #ff6a3d22 70%, transparent 72%);
		box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--ember) 50%, transparent);
		animation: breathe 2.4s ease-in-out infinite;
	}
	@keyframes breathe {
		50% {
			filter: brightness(1.25);
			transform: scale(1.06);
		}
	}
	.sl-text {
		display: grid;
		line-height: 1.3;
		min-width: 0;
	}
	.sl-text b {
		font-weight: 600;
		font-size: 0.95rem;
	}
	.sl-text span {
		font-size: 0.8rem;
		color: var(--mute);
	}
	.arrow {
		margin-left: auto;
		color: var(--ember);
		transition: translate 0.35s var(--ease);
	}
	.story-link:hover .arrow {
		translate: 4px 0;
	}
	.scroll {
		position: absolute;
		left: 50%;
		bottom: 1rem;
		transform: translateX(-50%);
		color: var(--faint);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.4rem;
	}
	.scroll span {
		width: 1px;
		height: 28px;
		background: linear-gradient(var(--mute), transparent);
		animation: drip 2s var(--ease) infinite;
		transform-origin: top;
	}
	@keyframes drip {
		0% { transform: scaleY(0); }
		50% { transform: scaleY(1); }
		100% { transform: scaleY(1); opacity: 0; }
	}
	@media (max-width: 820px) {
		.copy {
			grid-template-columns: 1fr;
			gap: 1.2rem;
			bottom: 2.6rem;
		}
		.corner {
			top: 5.2rem;
		}
		.tl { left: 1.25rem; }
		.tr { display: none; }
		.scroll { display: none; }
		.intro { font-size: 0.95rem; margin-bottom: 1rem; }
	}
</style>
