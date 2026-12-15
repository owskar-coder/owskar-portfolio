<script>
	import { achievements } from '#lib/data.js';
	import { reveal, tilt } from '#lib/motion.js';
</script>

<section id="achievements" class="wrap ach">
	<p class="eyebrow" data-n="05">Recognition</p>
	<div class="grid">
		<div class="card glass" use:reveal use:tilt={{ max: 4 }}>
			<h3 class="mono">Certifications</h3>
			<ul>
				{#each achievements.certs as c}
					<li><span class="t">{c.title}</span><span class="by">{c.by}</span></li>
				{/each}
			</ul>
		</div>
		<div class="card glass" use:reveal={120} use:tilt={{ max: 4 }}>
			<h3 class="mono">Highlights</h3>
			<ul>
				{#each achievements.wins as w}
					<li><span class="t">{w}</span></li>
				{/each}
			</ul>
		</div>
	</div>
</section>

<style>
	.ach {
		padding: 2rem 0 8rem;
	}
	.grid {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1.2rem;
		margin-top: 2rem;
	}
	.card {
		padding: 1.6rem 1.8rem;
	}
	h3 {
		margin: 0 0 0.6rem;
		font-weight: 400;
		color: var(--mute);
		text-transform: uppercase;
		letter-spacing: 0.14em;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	li {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.95rem 0;
		border-top: 1px solid var(--line);
		flex-wrap: wrap;
	}
	.t {
		font-family: var(--display);
		font-size: 1.2rem;
		line-height: 1.3;
	}
	.by {
		color: var(--mute);
		font-size: 0.9rem;
	}
	@media (max-width: 760px) {
		.grid { grid-template-columns: 1fr; }
		.ach { padding-bottom: 5rem; }
	}
</style>
