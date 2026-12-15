<script>
	// Exploded view: the platform I build at work, pulled apart layer by layer as you scroll.
	import { onMount } from 'svelte';
	import { experience as ex } from '#lib/data.js';
	import { stickyProgress, range, lerp, easeOut, reveal, tilt, reducedMotion } from '#lib/motion.js';

	/** @type {HTMLElement} */ let section;
	let p = $state(0);
	const n = ex.layers.length;

	// 0 → stacked tight, 1 → fully exploded
	let spread = $derived(easeOut(range(p, 0.05, 0.6)));
	// which layer is "lit" — walks from the database up to the UI
	let active = $derived(Math.min(n - 1, Math.floor(range(p, 0.2, 0.95) * n)));
	let spin = $derived(lerp(-42, -28, p));

	onMount(() => {
		if (reducedMotion()) {
			p = 0.7;
			return;
		}
		const update = () => (p = stickyProgress(section));
		update();
		addEventListener('scroll', update, { passive: true });
		return () => removeEventListener('scroll', update);
	});
</script>

<section id="work" class="work" bind:this={section}>
	<div class="stick">
		<div class="wrap inner">
			<div class="side">
				<p class="eyebrow" data-n="02">Work</p>
				<h2 class="display">My stack, <em>exploded.</em></h2>
				<p class="sub">
					Six layers I work across, from the screen people click to the servers it runs on. At Chanakya they meet in a live
					analytics platform: PostgreSQL → Debezium → Kafka → ClickHouse → SvelteKit.
				</p>
				<ol class="legend">
					{#each [...ex.layers].reverse() as l, i}
						<li class:on={active === i} style="--h:{l.hue}">
							<span class="mono num">0{i + 1}</span>
							<span class="nm">{l.name}</span>
							<span class="note">{l.tech.join(' · ')}</span>
						</li>
					{/each}
				</ol>
			</div>

			<div class="scene" aria-hidden="true">
				<div class="stack" style:transform="rotateX(58deg) rotateZ({spin}deg)">
					{#each ex.layers as l, i}
						{@const fromBottom = n - 1 - i}
						<div
							class="plate"
							class:lit={active === fromBottom}
							style="--h:{l.hue}; transform: translateZ({(fromBottom - (n - 1) / 2) * lerp(12, 62, spread)}px) translate({lerp(0, (fromBottom - 2.5) * -7, spread)}px, {lerp(0, (fromBottom - 2.5) * 7, spread)}px)"
						>
							<span class="pl-name">{l.name}</span>
							<span class="pl-tech mono">{l.tech.slice(0, 3).join(' · ')}</span>
							<span class="pl-idx mono">L{fromBottom + 1}</span>
						</div>
					{/each}
					
				</div>
			</div>
		</div>
	</div>
</section>

<div class="wrap role-wrap">
	<article class="role glass" use:reveal use:tilt={{ max: 3 }}>
		<header>
			<div>
				<h3 class="display">{ex.role}</h3>
				<p class="co">{ex.company} · {ex.place}</p>
			</div>
			<span class="mono period">{ex.period}</span>
		</header>
		<ul>
			{#each ex.points as pt}<li>{pt}</li>{/each}
		</ul>
		<div class="chips">
			{#each ex.stack as s}<span class="chip">{s}</span>{/each}
		</div>
	</article>
</div>

<style>
	.work {
		height: 300vh;
	}
	.stick {
		position: sticky;
		top: 0;
		height: 100vh;
		display: flex;
		align-items: center;
		overflow: hidden;
	}
	.inner {
		display: grid;
		grid-template-columns: 1fr 1.1fr;
		gap: 2rem;
		align-items: center;
	}
	h2 {
		font-size: clamp(2.4rem, 5vw, 4.4rem);
		margin: 1.4rem 0 1rem;
	}
	.sub {
		color: #bdb8b0;
		max-width: 44ch;
		margin: 0 0 2rem;
	}
	.legend {
		list-style: none;
		padding: 0;
		margin: 0;
		border-top: 1px solid var(--line);
	}
	.legend li {
		display: grid;
		grid-template-columns: 2.4rem 7.5rem minmax(0, 1fr);
		gap: 0.5rem;
		align-items: baseline;
		padding: 0.7rem 0;
		border-bottom: 1px solid var(--line);
		color: var(--faint);
		transition: color 0.4s, padding 0.4s var(--ease);
	}
	.legend li.on {
		color: var(--text);
		padding-left: 0.6rem;
	}
	.legend li.on .num {
		color: hsl(var(--h) 90% 65%);
	}
	.nm {
		font-weight: 600;
	}
	.note {
		font-size: 0.88rem;
	}
	.scene {
		perspective: 1600px;
		height: 560px;
		display: grid;
		place-items: center;
	}
	.stack {
		position: relative;
		width: 300px;
		height: 300px;
		transform-style: preserve-3d;
		transition: transform 0.2s linear;
	}
	.plate {
		position: absolute;
		inset: 0;
		border-radius: 26px;
		border: 1px solid hsl(var(--h) 80% 70% / 0.35);
		background:
			linear-gradient(135deg, hsl(var(--h) 80% 60% / 0.16), hsl(var(--h) 60% 40% / 0.04) 60%),
			repeating-linear-gradient(0deg, transparent 0 23px, rgba(255, 255, 255, 0.04) 23px 24px),
			repeating-linear-gradient(90deg, transparent 0 23px, rgba(255, 255, 255, 0.04) 23px 24px);
		backdrop-filter: blur(3px);
		box-shadow:
			inset 0 0 0 1px rgba(255, 255, 255, 0.04),
			inset 0 1px 0 rgba(255, 255, 255, 0.25);
		transition:
			box-shadow 0.5s,
			border-color 0.5s,
			background 0.5s;
		transform-style: preserve-3d;
	}
	.plate.lit {
		border-color: hsl(var(--h) 90% 70% / 0.95);
		background:
			linear-gradient(135deg, hsl(var(--h) 90% 60% / 0.38), hsl(var(--h) 70% 40% / 0.08) 60%),
			repeating-linear-gradient(0deg, transparent 0 23px, rgba(255, 255, 255, 0.06) 23px 24px),
			repeating-linear-gradient(90deg, transparent 0 23px, rgba(255, 255, 255, 0.06) 23px 24px);
		box-shadow:
			0 0 60px hsl(var(--h) 90% 60% / 0.45),
			inset 0 1px 0 rgba(255, 255, 255, 0.4);
	}
	.pl-tech {
		position: absolute;
		left: 22px;
		bottom: 16px;
		font-size: 0.66rem;
		color: hsl(var(--h) 70% 80% / 0.8);
	}
	.pl-name {
		position: absolute;
		left: 22px;
		bottom: 34px;
		font-family: var(--display);
		font-size: 1.9rem;
		color: rgba(255, 255, 255, 0.85);
	}
	.pl-idx {
		position: absolute;
		right: 20px;
		top: 16px;
		color: hsl(var(--h) 80% 75%);
	}
	.beam {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 2px;
		transform-origin: top;
		transform: rotateX(-90deg);
		background: linear-gradient(var(--ember), transparent);
		opacity: 0.8;
	}

	.role-wrap {
		position: relative;
		padding: 4rem 0 6rem;
	}
	.role {
		padding: clamp(1.4rem, 3vw, 2.4rem);
		max-width: 900px;
		margin-left: auto;
	}
	.role header {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		align-items: start;
		flex-wrap: wrap;
	}
	h3 {
		font-size: 2rem;
		margin: 0;
	}
	.co {
		margin: 0.4rem 0 0;
		color: var(--mute);
	}
	.period {
		color: var(--ember);
	}
	ul {
		margin: 1.6rem 0;
		padding: 0;
		list-style: none;
		display: grid;
		gap: 0.8rem;
	}
	li {
		position: relative;
		padding-left: 1.4rem;
		color: #cfcac2;
	}
	ul li::before {
		content: '';
		position: absolute;
		left: 0;
		top: 0.72em;
		width: 0.7rem;
		height: 1px;
		background: var(--ember);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}

	@media (max-width: 900px) {
		.work { height: 260vh; }
		.inner {
			grid-template-columns: 1fr;
			gap: 0;
		}
		.sub { display: none; }
		h2 { margin: 0.8rem 0 0.8rem; }
		.scene {
			height: 250px;
			order: -1;
		}
		.stack {
			width: 160px;
			height: 160px;
		}
		.pl-name { font-size: 1rem; left: 12px; bottom: 10px; }
		.pl-tech { display: none; }
		.legend li {
			grid-template-columns: 2rem 6rem 1fr;
			padding: 0.45rem 0;
			font-size: 0.9rem;
		}
		.note { font-size: 0.74rem; }
		.role-wrap { padding-top: 2rem; }
	}
</style>
