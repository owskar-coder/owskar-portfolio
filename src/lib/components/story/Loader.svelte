<script>
	// A candle lights while the world builds; when it's ready the dark opens out from the flame.
	/** @type {{ progress: number, ready: boolean, onrevealed: () => void }} */
	let { progress, ready, onrevealed } = $props();
	let minDone = $state(false);
	let gone = $state(false);
	const pct = $derived(Math.round(Math.min(1, progress) * 100));
	const open = $derived(ready && minDone);

	$effect(() => {
		const t = setTimeout(() => (minDone = true), 1300);
		return () => clearTimeout(t);
	});
	$effect(() => {
		if (!open) return;
		const t = setTimeout(() => {
			gone = true;
			onrevealed();
		}, 1150);
		return () => clearTimeout(t);
	});
</script>

{#if !gone}
	<div class="loader" class:open aria-hidden={open} role="status" aria-live="polite">
		<div class="candle" aria-hidden="true">
			<span class="glow"></span>
			<span class="flame"></span>
			<span class="wick"></span>
			<span class="wax"></span>
		</div>
		<p class="t">Lighting the way</p>
		<p class="n">{String(pct).padStart(3, '0')}%</p>
		<span class="sr-only">Loading the story, {pct} percent</span>
	</div>
{/if}

<style>
	@property --r {
		syntax: '<length-percentage>';
		inherits: false;
		initial-value: 0%;
	}
	.loader {
		--r: 0%;
		position: fixed;
		inset: 0;
		z-index: 90;
		display: grid;
		place-content: center;
		justify-items: center;
		background: #07060d;
		color: #f1ece4;
		-webkit-mask-image: radial-gradient(circle at 50% 44%, transparent var(--r), #000 calc(var(--r) + 1%));
		mask-image: radial-gradient(circle at 50% 44%, transparent var(--r), #000 calc(var(--r) + 1%));
		transition:
			--r 1.1s cubic-bezier(0.7, 0, 0.2, 1),
			opacity 1.1s ease;
	}
	.loader.open {
		--r: 160%;
		opacity: 0.999;
	}
	@supports not (mask-image: radial-gradient(red, blue)) {
		.loader.open {
			opacity: 0;
		}
	}
	.candle {
		position: relative;
		width: 60px;
		height: 150px;
	}
	.wax {
		position: absolute;
		left: 18px;
		bottom: 0;
		width: 24px;
		height: 84px;
		border-radius: 4px 4px 3px 3px;
		background: linear-gradient(#f4efe6 0 16%, #4d8ff2 16% 84%, #f4efe6 84%);
		box-shadow: inset -6px 0 10px rgba(0, 0, 0, 0.25);
	}
	.wick {
		position: absolute;
		left: 29px;
		bottom: 84px;
		width: 2px;
		height: 10px;
		background: #2a1d14;
	}
	.flame {
		position: absolute;
		left: 21px;
		bottom: 90px;
		width: 18px;
		height: 40px;
		border-radius: 50% 50% 45% 45% / 62% 62% 38% 38%;
		background: radial-gradient(circle at 50% 78%, #fff 0 18%, #ffd27a 34%, #ff8a2a 62%, rgba(255, 80, 20, 0) 74%);
		transform-origin: 50% 100%;
		animation: flicker 0.18s infinite alternate;
		filter: blur(0.4px);
	}
	.glow {
		position: absolute;
		left: -60px;
		bottom: 40px;
		width: 180px;
		height: 180px;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 170, 90, 0.35), transparent 65%);
		animation: breathe 2.4s ease-in-out infinite;
	}
	@keyframes flicker {
		from {
			transform: scale(1, 1) skewX(-2deg);
		}
		to {
			transform: scale(0.94, 1.06) skewX(2deg);
		}
	}
	@keyframes breathe {
		50% {
			transform: scale(1.12);
			opacity: 0.8;
		}
	}
	.t {
		margin: 1.6rem 0 0.3rem;
		font: italic 400 1.5rem var(--display);
		letter-spacing: -0.01em;
	}
	.n {
		margin: 0;
		font: 500 0.74rem var(--mono);
		letter-spacing: 0.2em;
		color: #8f8b84;
		font-variant-numeric: tabular-nums;
	}
	@media (prefers-reduced-motion: reduce) {
		.flame,
		.glow {
			animation: none;
		}
	}
</style>
