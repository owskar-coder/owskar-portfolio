<script>
	// Jelly scroll: cards lag and wobble with scroll velocity, each on its own spring.
	import { onMount } from 'svelte';
	import { projects, archive, me } from '#lib/data.js';
	import { tilt, reveal, clamp, reducedMotion } from '#lib/motion.js';

	const FILTERS = [
		{ id: 'all', label: 'All' },
		{ id: 'web', label: 'Full-stack' },
		{ id: 'ml', label: 'AI / ML' },
		{ id: 'tools', label: 'Dev tools' }
	];
	const KIND = { web: 'Full-stack', ml: 'AI / ML', tools: 'Dev tool' };

	let filter = $state('all');
	let list = $derived(filter === 'all' ? projects : projects.filter((p) => p.kind === filter));

	/** @type {HTMLElement} */ let grid;

	onMount(() => {
		if (reducedMotion()) return;
		let last = scrollY;
		let vel = 0;
		/** @type {Map<Element,{x:number,v:number}>} */
		const springs = new Map();
		let raf = 0;
		const loop = () => {
			const y = scrollY;
			vel += (clamp(y - last, -90, 90) - vel) * 0.25;
			last = y;
			const cards = grid.querySelectorAll('.jelly');
			cards.forEach((el, i) => {
				let s = springs.get(el);
				if (!s) springs.set(el, (s = { x: 0, v: 0 }));
				// columns further right are softer → the grid ripples
				const col = i % 3;
				const k = 0.09 - col * 0.018;
				s.v += (vel - s.x) * k;
				s.v *= 0.78;
				s.x += s.v;
				const a = s.x;
				/** @type {HTMLElement} */ (el).style.transform =
					`translate3d(0, ${-a * 0.35}px, 0) skewY(${a * 0.035}deg) scale(${1 + Math.abs(a) * -0.0007}, ${1 + Math.abs(a) * 0.0016})`;
			});
			raf = requestAnimationFrame(loop);
		};
		raf = requestAnimationFrame(loop);
		return () => cancelAnimationFrame(raf);
	});
</script>

<section id="projects" class="wrap projects">
	<div class="head">
		<div>
			<p class="eyebrow" data-n="03">Projects</p>
			<h2 class="display">Things I've <em>shipped.</em></h2>
		</div>
		<div class="filters" role="tablist" aria-label="Filter projects">
			{#each FILTERS as f}
				<button role="tab" aria-selected={filter === f.id} class:on={filter === f.id} onclick={() => (filter = f.id)}>
					{f.label}
				</button>
			{/each}
		</div>
	</div>

	<div class="grid" bind:this={grid}>
		{#each list as p, i (p.name)}
			<div class="jelly">
				<div class="rvw" use:reveal={(i % 3) * 90}>
				<article class="card glass" use:tilt>
					<div class="top mono">
						<span>{String(projects.indexOf(p) + 1).padStart(2, '0')}</span>
						<span class="kind">{KIND[p.kind]}</span>
					</div>
					<h3 class="display">{p.name}</h3>
					<p class="blurb">{p.blurb}</p>
					<div class="chips">
						{#each p.stack as s}<span class="chip">{s}</span>{/each}
					</div>
					{#if p.link}
						<a class="link mono" href={p.link} target="_blank" rel="noopener">
							View code <span aria-hidden="true">↗</span>
							<span class="sr-only">for {p.name} on GitHub</span>
						</a>
					{:else}
						<span class="link mono muted">Private / client build</span>
					{/if}
				</article>
				</div>
			</div>
		{/each}
	</div>

	<div class="more">
		<p class="mono more-h">More from the archive</p>
		<div class="more-list">
			{#each archive as a}
				<a class="chip" href="https://github.com/owskar/{a.repo}" target="_blank" rel="noopener">{a.name} ↗</a>
			{/each}
		</div>
		<a class="all btn" href={me.github} target="_blank" rel="noopener">All 54 repositories on GitHub ↗</a>
	</div>
</section>

<style>
	.projects {
		padding: 8rem 0;
	}
	.head {
		display: flex;
		justify-content: space-between;
		align-items: end;
		gap: 2rem;
		flex-wrap: wrap;
		margin-bottom: 3rem;
	}
	h2 {
		font-size: clamp(2.4rem, 5vw, 4.4rem);
		margin: 1.4rem 0 0;
	}
	.filters {
		display: flex;
		gap: 0.3rem;
		padding: 0.3rem;
		border-radius: 999px;
		border: 1px solid var(--line);
		background: var(--glass);
		backdrop-filter: blur(12px);
	}
	.filters button {
		font: 500 0.88rem var(--body);
		color: var(--mute);
		background: none;
		border: 0;
		padding: 0.55rem 1rem;
		border-radius: 999px;
		cursor: pointer;
		transition: color 0.3s, background 0.3s;
	}
	.filters button:hover {
		color: var(--text);
	}
	.filters button.on {
		background: var(--text);
		color: var(--ink);
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 1.2rem;
	}
	.jelly {
		transform-origin: 50% 0%;
		will-change: transform;
	}
	.rvw {
		height: 100%;
	}
	.card {
		height: 100%;
		padding: 1.5rem;
		display: flex;
		flex-direction: column;
		gap: 0.9rem;
	}
	.top {
		display: flex;
		justify-content: space-between;
		color: var(--mute);
	}
	.kind {
		color: var(--teal);
	}
	h3 {
		font-size: 1.75rem;
		margin: 0.6rem 0 0;
		line-height: 1.05;
	}
	.blurb {
		color: #bdb8b0;
		margin: 0;
		font-size: 0.95rem;
		flex: 1;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
	}
	.link {
		margin-top: 0.4rem;
		padding-top: 0.9rem;
		border-top: 1px solid var(--line);
		text-decoration: none;
		color: var(--text);
		display: flex;
		justify-content: space-between;
	}
	a.link:hover {
		color: var(--ember);
	}
	.muted {
		color: var(--faint);
	}
	.more {
		margin-top: 3rem;
		padding-top: 2rem;
		border-top: 1px solid var(--line);
	}
	.more-h {
		color: var(--mute);
		margin: 0 0 1rem;
	}
	.more-list {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.more-list a {
		text-decoration: none;
		font-size: 0.8rem;
		padding: 0.45rem 0.8rem;
		transition: border-color 0.3s, color 0.3s;
	}
	.more-list a:hover {
		border-color: var(--ember);
		color: var(--ember);
	}
	.all {
		margin-top: 2rem;
	}
	@media (max-width: 980px) {
		.grid { grid-template-columns: repeat(2, 1fr); }
	}
	@media (max-width: 640px) {
		.projects { padding: 5rem 0; }
		.grid { grid-template-columns: 1fr; }
		.filters { width: 100%; overflow-x: auto; }
		.filters button { padding: 0.5rem 0.8rem; white-space: nowrap; }
	}
</style>
