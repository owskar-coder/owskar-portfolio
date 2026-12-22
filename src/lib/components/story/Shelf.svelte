<script>
	// The project shelf: every build from data.js, in a modal over the story.
	import { onMount, tick } from 'svelte';
	import { fade, fly } from 'svelte/transition';
	import { projects, archive, me } from '#lib/data.js';

	/** @type {{ onclose: () => void }} */
	let { onclose } = $props();

	const FILTERS = [
		{ id: 'all', label: 'All' },
		{ id: 'web', label: 'Full-stack' },
		{ id: 'ml', label: 'AI / ML' },
		{ id: 'tools', label: 'Dev tools' }
	];
	/** @type {Record<string, string>} */
	const KIND = { web: 'Full-stack', ml: 'AI / ML', tools: 'Dev tool' };
	let filter = $state('all');
	let list = $derived(filter === 'all' ? projects : projects.filter((p) => p.kind === filter));
	/** @type {HTMLButtonElement} */ let closeBtn;
	/** @type {Element | null} */ let opener = null;

	onMount(() => {
		opener = document.activeElement;
		tick().then(() => closeBtn?.focus());
		const onKey = (/** @type {KeyboardEvent} */ e) => {
			if (e.key === 'Escape') onclose();
		};
		addEventListener('keydown', onKey);
		document.documentElement.style.overflow = 'hidden';
		return () => {
			removeEventListener('keydown', onKey);
			document.documentElement.style.overflow = '';
			if (opener instanceof HTMLElement) opener.focus();
		};
	});
</script>

<div class="scrim" transition:fade={{ duration: 250 }} onclick={onclose} role="presentation"></div>
<div class="shelf" role="dialog" aria-modal="true" aria-labelledby="shelf-title" transition:fly={{ y: 40, duration: 500 }}>
	<header>
		<div>
			<p class="k">The project shelf</p>
			<h2 id="shelf-title">Things I've <em>shipped.</em></h2>
		</div>
		<button type="button" class="x" bind:this={closeBtn} onclick={onclose} aria-label="Close the project shelf">✕</button>
	</header>
	<div class="filters" role="tablist" aria-label="Filter projects">
		{#each FILTERS as f}
			<button type="button" role="tab" aria-selected={filter === f.id} class:on={filter === f.id} onclick={() => (filter = f.id)}>{f.label}</button>
		{/each}
	</div>
	<div class="grid">
		{#each list as p (p.name)}
			<article>
				<p class="kind">{KIND[p.kind]}</p>
				<h3>{p.name}</h3>
				<p class="blurb">{p.blurb}</p>
				<div class="chips">{#each p.stack as s}<span>{s}</span>{/each}</div>
				{#if p.link}
					<a href={p.link} target="_blank" rel="noopener">View code ↗<span class="sr-only"> for {p.name}</span></a>
				{:else}
					<span class="priv">Private / client build</span>
				{/if}
			</article>
		{/each}
	</div>
	<footer>
		<p>More from the archive:</p>
		<div class="arch">
			{#each archive as a}<a href="https://github.com/owskar/{a.repo}" target="_blank" rel="noopener">{a.name} ↗</a>{/each}
		</div>
		<a class="all" href={me.github} target="_blank" rel="noopener">Everything on GitHub ↗</a>
	</footer>
</div>

<style>
	.scrim {
		position: fixed;
		inset: 0;
		z-index: 70;
		background: rgba(5, 4, 8, 0.6);
		backdrop-filter: blur(6px);
	}
	.shelf {
		position: fixed;
		z-index: 71;
		inset: 4vh max(1rem, calc(50% - 560px));
		overflow: auto;
		overscroll-behavior: contain;
		padding: clamp(1.2rem, 3vw, 2.2rem);
		border-radius: 26px;
		background: #0f0e14;
		border: 1px solid rgba(255, 255, 255, 0.1);
		color: #f1ece4;
		box-shadow: 0 60px 120px -40px rgba(0, 0, 0, 0.9);
	}
	header {
		display: flex;
		justify-content: space-between;
		align-items: start;
		gap: 1rem;
	}
	.k {
		margin: 0;
		font: 500 0.72rem var(--mono);
		text-transform: uppercase;
		letter-spacing: 0.16em;
		color: var(--accent, #ffb35c);
	}
	h2 {
		margin: 0.5rem 0 1.2rem;
		font: 380 clamp(2rem, 4vw, 3.2rem) / 1 var(--display);
		letter-spacing: -0.02em;
	}
	h2 em {
		font-style: italic;
		color: var(--accent, #ffb35c);
	}
	.x {
		width: 44px;
		height: 44px;
		border-radius: 50%;
		border: 1px solid rgba(255, 255, 255, 0.15);
		background: none;
		color: inherit;
		font-size: 1rem;
		cursor: pointer;
	}
	.filters {
		display: inline-flex;
		gap: 0.3rem;
		padding: 0.3rem;
		border-radius: 999px;
		border: 1px solid rgba(255, 255, 255, 0.1);
		margin-bottom: 1.4rem;
		flex-wrap: wrap;
	}
	.filters button {
		font: 500 0.86rem var(--body);
		color: #a8a198;
		background: none;
		border: 0;
		padding: 0.5rem 0.95rem;
		border-radius: 999px;
		cursor: pointer;
	}
	.filters button.on {
		background: #f1ece4;
		color: #0f0e14;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
		gap: 0.9rem;
	}
	article {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
		padding: 1.2rem;
		border-radius: 18px;
		background: rgba(255, 255, 255, 0.035);
		border: 1px solid rgba(255, 255, 255, 0.08);
	}
	.kind {
		margin: 0;
		font: 500 0.7rem var(--mono);
		color: var(--accent, #ffb35c);
	}
	h3 {
		margin: 0;
		font: 400 1.5rem/1.1 var(--display);
	}
	.blurb {
		margin: 0;
		flex: 1;
		font-size: 0.9rem;
		color: #b9b2a8;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
	}
	.chips span {
		font: 500 0.68rem var(--mono);
		padding: 0.25rem 0.55rem;
		border-radius: 999px;
		border: 1px solid rgba(255, 255, 255, 0.1);
	}
	article a,
	.priv {
		padding-top: 0.7rem;
		border-top: 1px solid rgba(255, 255, 255, 0.08);
		font: 500 0.78rem var(--mono);
		color: #f1ece4;
		text-decoration: none;
	}
	article a:hover {
		color: var(--accent, #ffb35c);
	}
	.priv {
		color: #6d675f;
	}
	footer {
		margin-top: 1.8rem;
		padding-top: 1.2rem;
		border-top: 1px solid rgba(255, 255, 255, 0.08);
	}
	footer p {
		margin: 0 0 0.8rem;
		font: 500 0.75rem var(--mono);
		color: #8f8b84;
	}
	.arch {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	.arch a {
		font: 500 0.74rem var(--mono);
		padding: 0.4rem 0.75rem;
		border-radius: 999px;
		border: 1px solid rgba(255, 255, 255, 0.1);
		color: #d6d0c7;
		text-decoration: none;
	}
	.all {
		display: inline-block;
		margin-top: 1.2rem;
		color: var(--accent, #ffb35c);
		font: 500 0.85rem var(--body);
	}
</style>
