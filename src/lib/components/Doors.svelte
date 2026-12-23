<script>
	// Eight doors into the 3D story: real stills of every chapter. The one under the cursor opens up.
	import { chapters } from '#lib/story/content.js';
	import { reveal } from '#lib/motion.js';

	const link = (/** @type {string} */ id) => (id === 'prologue' ? '/story/' : `/story/#${id === 'epilogue' ? 'contact' : id}`);
	let open = $state(0);
</script>

<section id="story" class="wrap doors">
	<p class="eyebrow" data-n="3D">The same story, walked through</p>
	<h2 class="display" use:reveal>Pick a door. <em>Step inside.</em></h2>
	<ul use:reveal={100}>
		{#each chapters as c, i (c.id)}
			<li class:open={open === i} style="--c: {c.accent}">
				<a href={link(c.id)} onpointerenter={() => (open = i)} onfocus={() => (open = i)}>
					<img src="/story/doors/{c.id}.webp" alt="" width="960" height="640" loading="lazy" decoding="async" />
					<span class="n mono">{c.n}</span>
					<span class="t">
						<b>{c.title}</b>
						<span>{c.sub}</span>
					</span>
				</a>
			</li>
		{/each}
	</ul>
</section>

<style>
	.doors {
		padding: 5rem 0 6rem;
	}
	h2 {
		font-size: clamp(2.4rem, 6vw, 4.6rem);
		margin: 1.2rem 0 2.2rem;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		gap: 0.5rem;
		height: 27rem;
	}
	li {
		flex: 1 1 0;
		min-width: 0;
		transition: flex-grow 0.7s var(--ease);
	}
	li.open {
		flex-grow: 7;
	}
	a {
		position: relative;
		display: block;
		height: 100%;
		overflow: hidden;
		border-radius: 18px;
		border: 1px solid var(--line);
		color: #fff;
		text-decoration: none;
		transition: border-color 0.4s;
	}
	.open a {
		border-color: var(--c);
	}
	img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		filter: saturate(0.75) brightness(0.62);
		transition: filter 0.6s;
	}
	.open img {
		filter: none;
	}
	a::after {
		content: '';
		position: absolute;
		inset: 45% 0 0;
		background: linear-gradient(transparent, rgba(5, 6, 10, 0.85));
	}
	.n {
		position: absolute;
		top: 1rem;
		left: 0;
		right: 0;
		text-align: center;
		text-shadow: 0 1px 6px #000;
		z-index: 1;
	}
	.t {
		position: absolute;
		left: 1.4rem;
		bottom: 1.2rem;
		z-index: 1;
		display: grid;
		white-space: nowrap;
		opacity: 0;
		transition: opacity 0.25s;
	}
	.open .t {
		opacity: 1;
		transition: opacity 0.5s 0.25s;
	}
	.t b {
		font: italic 400 2rem/1.15 var(--display);
	}
	.t span {
		color: color-mix(in oklab, var(--c) 55%, #fff);
	}
	@media (max-width: 760px) {
		ul {
			flex-direction: column;
			height: auto;
		}
		li,
		li.open {
			flex: none;
			height: 7.5rem;
		}
		img,
		.open img {
			filter: brightness(0.85);
		}
		.t,
		.open .t {
			opacity: 1;
			left: 1.1rem;
			bottom: 0.8rem;
		}
		.t b {
			font-size: 1.45rem;
		}
		.n {
			left: auto;
			right: 1.1rem;
		}
	}
</style>
