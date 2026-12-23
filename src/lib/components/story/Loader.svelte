<script>
	// The story boots like a project: a small terminal builds it, then opens up into the first scene.
	/** @type {{ progress: number, ready: boolean, onrevealed: () => void }} */
	let { progress, ready, onrevealed } = $props();
	let minDone = $state(false);
	let gone = $state(false);
	const pct = $derived(Math.round(Math.min(1, progress) * 100));
	const open = $derived(ready && minDone);
	const steps = ['study', 'work', 'clients', 'launch'];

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
		<div class="term" aria-hidden="true">
			<div class="top"><i></i><i></i><i></i><span>story — build</span></div>
			<p><b>$</b> npm run story</p>
			{#each steps as s, i (s)}
				<p class="row" class:done={pct >= (i + 1) * 23} class:now={pct >= i * 23 && pct < (i + 1) * 23}>
					<b>{pct >= (i + 1) * 23 ? '✓' : '·'}</b> {s}
				</p>
			{/each}
			<div class="track"><span style="transform: scaleX({pct / 100})"></span></div>
			<p class="n">{open ? 'ready' : 'building'} <em>{String(pct).padStart(3, ' ')}%</em><span class="caret"></span></p>
		</div>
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
	.term {
		width: min(340px, 84vw);
		padding: 0 1.2rem 1.1rem;
		border-radius: 14px;
		border: 1px solid rgba(255, 255, 255, 0.12);
		background: #0c1120;
		box-shadow: 0 30px 90px -20px rgba(79, 224, 200, 0.28);
		font: 500 0.86rem/1.9 var(--mono);
		color: #aeb9d2;
	}
	.top {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		margin: 0 -1.2rem 0.8rem;
		padding: 0.6rem 0.9rem;
		border-bottom: 1px solid rgba(255, 255, 255, 0.08);
		font-size: 0.74rem;
		line-height: 1;
	}
	.top i {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: #ff5f57;
	}
	.top i:nth-child(2) {
		background: #febc2e;
	}
	.top i:nth-child(3) {
		background: #28c840;
	}
	.top span {
		margin-left: 0.5rem;
	}
	.term p {
		margin: 0;
	}
	.term b {
		display: inline-block;
		width: 1.2em;
		color: #4fe0c8;
	}
	.row {
		opacity: 0.45;
		transition: opacity 0.3s;
	}
	.row.done,
	.row.now {
		opacity: 1;
		color: #f1f5fb;
	}
	.track {
		height: 4px;
		margin: 0.8rem 0 0.5rem;
		border-radius: 4px;
		overflow: hidden;
		background: rgba(255, 255, 255, 0.1);
	}
	.track span {
		display: block;
		height: 100%;
		background: linear-gradient(90deg, #5b9bff, #4fe0c8);
		transform-origin: left;
		transition: transform 0.25s;
	}
	.n em {
		font-style: normal;
		color: #4fe0c8;
		white-space: pre;
		font-variant-numeric: tabular-nums;
	}
	.caret {
		display: inline-block;
		width: 0.55em;
		height: 1.1em;
		margin-left: 0.5em;
		vertical-align: -0.2em;
		background: #4fe0c8;
		animation: blink 1s steps(1) infinite;
	}
	@keyframes blink {
		55% {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.caret {
			animation: none;
		}
	}
</style>
