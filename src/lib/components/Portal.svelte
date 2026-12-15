<script>
	// Letter portal: scroll straight through the counter of the "o".
	import { onMount } from 'svelte';
	import { stickyProgress, range, easeInOut, reducedMotion } from '#lib/motion.js';

	const WORD_A = 'hell';
	const WORD_B = 'o';
	const WORD_C = '.';

	/** @type {HTMLElement} */ let section;
	let W = $state(1200), H = $state(800);
	let fs = $state(300), x0 = $state(0), base = $state(0);
	let ox = $state(0), oy = $state(0); // centre of the o's counter
	let scale = $state(1);
	let wordOpacity = $state(1);
	let inside = $state(0);
	let hint = $state(1);

	const FONT = (s) => `300 ${s}px "Fraunces Variable", Georgia, serif`;

	function measure() {
		W = innerWidth;
		H = innerHeight;
		const c = document.createElement('canvas').getContext('2d');
		fs = Math.min(W * 0.36, H * 0.55);
		c.font = FONT(fs);
		const full = c.measureText(WORD_A + WORD_B + WORD_C).width;
		const before = c.measureText(WORD_A).width;
		const o = c.measureText(WORD_B);
		x0 = (W - full) / 2;
		base = H / 2 + (o.actualBoundingBoxAscent - o.actualBoundingBoxDescent) / 2;
		ox = x0 + before + (o.actualBoundingBoxRight - o.actualBoundingBoxLeft) / 2;
		oy = base - (o.actualBoundingBoxAscent - o.actualBoundingBoxDescent) / 2;
		const oInk = o.actualBoundingBoxRight + o.actualBoundingBoxLeft;
		// scale at which the counter (≈ 28% of the glyph width) swallows the screen
		const diag = Math.hypot(Math.max(ox, W - ox), Math.max(oy, H - oy));
		return diag / (oInk * 0.26);
	}

	onMount(() => {
		let full = measure();
		const still = reducedMotion();
		const update = () => {
			const p = stickyProgress(section);
			const e = easeInOut(range(p, 0.08, 0.72));
			const max = full * 1.35;
			scale = still ? 1 : Math.exp(Math.log(max) * e);
			inside = still ? range(p, 0.2, 0.5) : range(scale, full * 0.55, full * 1.05);
			wordOpacity = still ? 1 - inside : 1 - range(p, 0.72, 0.8);
			hint = 1 - range(p, 0.02, 0.12);
		};
		const resize = () => {
			full = measure();
			update();
		};
		document.fonts.load(FONT(100)).then(resize);
		update();
		addEventListener('scroll', update, { passive: true });
		addEventListener('resize', resize);
		return () => {
			removeEventListener('scroll', update);
			removeEventListener('resize', resize);
		};
	});
</script>

<section class="portal" bind:this={section} aria-label="Introduction">
	<div class="stick">
		<div class="reveal" style:opacity={inside} style:transform="scale({1.25 - inside * 0.25})">
			<p class="mono small">from the first table to the last pixel</p>
			<p class="display big">Schema <em>to</em> ship.</p>
		</div>

		<svg
			class="word"
			viewBox="0 0 {W} {H}"
			preserveAspectRatio="none"
			aria-hidden="true"
			style:opacity={wordOpacity}
		>
			<g style:transform="scale({scale})" style:transform-origin="{ox}px {oy}px">
				<text x={x0} y={base} font-size={fs}
					><tspan>{WORD_A}</tspan><tspan class="o">{WORD_B}</tspan><tspan>{WORD_C}</tspan></text
				>
			</g>
		</svg>

		<p class="hint mono" style:opacity={hint}>keep scrolling — straight through the “o”</p>
	</div>
</section>

<style>
	.portal {
		height: 320vh;
	}
	.stick {
		position: sticky;
		top: 0;
		height: 100vh;
		overflow: hidden;
	}
	.word {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		will-change: opacity;
	}
	g {
		will-change: transform;
	}
	text {
		font-family: 'Fraunces Variable', Georgia, serif;
		font-weight: 300;
		fill: var(--text);
	}
	.o {
		fill: var(--ember);
	}
	.reveal {
		position: absolute;
		inset: 0;
		display: grid;
		place-content: center;
		text-align: center;
		background:
			radial-gradient(60% 60% at 50% 45%, rgba(255, 106, 61, 0.18), transparent 70%),
			var(--ink);
	}
	.big {
		font-size: clamp(3.2rem, 11vw, 10rem);
		margin: 0;
	}
	.small {
		color: var(--mute);
		text-transform: uppercase;
		letter-spacing: 0.2em;
		margin: 0 0 1.4rem;
	}
	.hint {
		position: absolute;
		bottom: 2.2rem;
		width: 100%;
		text-align: center;
		color: var(--mute);
	}
</style>
