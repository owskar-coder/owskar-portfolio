<script>
	import { about, me } from '#lib/data.js';
	import { tilt, reveal } from '#lib/motion.js';
</script>

<section id="about" class="wrap about">
	<p class="eyebrow" data-n="01">About</p>

	<div class="grid">
		<div class="text">
			<p class="lead display" use:reveal>
				Hi, I'm {me.first}. I care about systems that <em>keep working</em> after the demo.
			</p>
			{#each about.paragraphs as p, i}
				<p class="body" use:reveal={100 + i * 80}>{p}</p>
			{/each}
		</div>

		<aside class="card glass" use:tilt use:reveal={150}>
			<div class="card-head mono">
				<span>at a glance</span><span class="live"><i></i>{me.location}</span>
			</div>
			<dl>
				{#each about.facts as f}
					<div>
						<dt class="mono">{f.k}</dt>
						<dd>{f.v}</dd>
					</div>
				{/each}
			</dl>
			<p class="freelance">{about.freelance}</p>
		</aside>
	</div>
</section>

<style>
	.about {
		padding: 10rem 0 8rem;
	}
	.grid {
		display: grid;
		grid-template-columns: 1.4fr 1fr;
		gap: clamp(2rem, 6vw, 6rem);
		margin-top: 2.5rem;
		align-items: start;
	}
	.lead {
		font-size: clamp(2rem, 4.2vw, 3.6rem);
		margin: 0 0 2rem;
		line-height: 1.05;
	}
	.body {
		color: #bdb8b0;
		max-width: 56ch;
		margin: 0 0 1.1rem;
	}
	.card {
		padding: 1.6rem;
		position: sticky;
		top: 7rem;
	}
	.card-head {
		display: flex;
		justify-content: space-between;
		color: var(--mute);
		padding-bottom: 1rem;
		border-bottom: 1px solid var(--line);
	}
	.live {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		color: var(--text);
	}
	.live i {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: var(--teal);
	}
	dl {
		margin: 0;
		display: grid;
		grid-template-columns: 1fr 1fr;
	}
	dl div {
		padding: 1.1rem 0;
		border-bottom: 1px solid var(--line);
	}
	dt {
		color: var(--mute);
		font-size: 0.7rem;
		text-transform: uppercase;
		letter-spacing: 0.1em;
	}
	dd {
		margin: 0.25rem 0 0;
		font-family: var(--display);
		font-size: 1.45rem;
		line-height: 1.2;
	}
	.freelance {
		margin: 1.2rem 0 0;
		font-size: 0.92rem;
		color: #bdb8b0;
	}
	@media (max-width: 860px) {
		.about { padding: 6rem 0 5rem; }
		.grid { grid-template-columns: 1fr; }
		.card { position: relative; top: 0; }
	}
</style>
