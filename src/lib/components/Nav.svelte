<script>
	import { onMount } from 'svelte';
	import { me } from '#lib/data.js';

	const links = [
		{ href: '#about', label: 'About' },
		{ href: '#work', label: 'Work' },
		{ href: '#projects', label: 'Projects' },
		{ href: '#skills', label: 'Skills' }
	];
	let progress = $state(0);
	let current = $state('');

	onMount(() => {
		const ids = ['about', 'work', 'projects', 'skills', 'contact'];
		const onScroll = () => {
			const max = document.documentElement.scrollHeight - innerHeight;
			progress = max > 0 ? scrollY / max : 0;
			let cur = '';
			for (const id of ids) {
				const el = document.getElementById(id);
				if (el && el.getBoundingClientRect().top < innerHeight * 0.45) cur = id;
			}
			current = cur;
		};
		onScroll();
		addEventListener('scroll', onScroll, { passive: true });
		return () => removeEventListener('scroll', onScroll);
	});
</script>

<nav aria-label="Main">
	<a class="brand" href="#top" aria-label="{me.name}, back to top">
		<span class="mark">O</span><span class="nm">{me.first} <span class="last">{me.name.split(' ').slice(1).join(' ')}</span></span>
	</a>
	<div class="links">
		{#each links as l}
			<a href={l.href} class:on={current === l.href.slice(1)}>{l.label}</a>
		{/each}
	</div>
	<a class="story" href="/story/" title="Walk through my life in 3D — six chapters">
		<span class="spark" aria-hidden="true">✦</span> Story mode <span class="tag">3D</span>
	</a>
	<a class="cta" href="#contact">Contact</a>
	<span class="bar" style:transform="scaleX({progress})"></span>
</nav>

<style>
	nav {
		position: fixed;
		top: 1rem;
		left: 50%;
		translate: -50% 0;
		z-index: 50;
		display: flex;
		align-items: center;
		gap: 1.6rem;
		padding: 0.45rem 0.45rem 0.45rem 0.6rem;
		border-radius: 999px;
		border: 1px solid var(--line);
		background: rgba(14, 15, 18, 0.55);
		backdrop-filter: blur(20px) saturate(160%);
		-webkit-backdrop-filter: blur(20px) saturate(160%);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.1),
			0 20px 40px -20px rgba(0, 0, 0, 0.8);
		overflow: hidden;
	}
	a {
		text-decoration: none;
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 0.55rem;
		font-weight: 600;
	}
	.mark {
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		border-radius: 50%;
		font-family: var(--display);
		font-style: italic;
		font-size: 1.1rem;
		background: var(--ember);
		color: var(--ink);
	}
	.nm {
		white-space: nowrap;
	}
	.last {
		color: var(--mute);
		font-weight: 500;
	}
	.links {
		display: flex;
		gap: 0.2rem;
	}
	.links a {
		font-size: 0.9rem;
		color: var(--mute);
		padding: 0.45rem 0.8rem;
		border-radius: 999px;
		transition: color 0.3s, background 0.3s;
	}
	.links a:hover,
	.links a.on {
		color: var(--text);
		background: rgba(255, 255, 255, 0.06);
	}
	.cta {
		font-size: 0.9rem;
		font-weight: 500;
		padding: 0.55rem 1.05rem;
		border-radius: 999px;
		background: var(--text);
		color: var(--ink);
		transition: background 0.3s;
	}
	.cta:hover {
		background: var(--ember);
	}
	.story {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		font-size: 0.88rem;
		font-weight: 500;
		color: var(--text);
		padding: 0.5rem 0.6rem 0.5rem 0.8rem;
		margin-right: -1rem;
		border-radius: 999px;
		border: 1px solid color-mix(in oklab, var(--ember) 55%, transparent);
		background: color-mix(in oklab, var(--ember) 12%, transparent);
		white-space: nowrap;
		transition:
			background 0.3s,
			border-color 0.3s;
	}
	.story:hover {
		background: color-mix(in oklab, var(--ember) 24%, transparent);
		border-color: var(--ember);
	}
	.spark {
		color: var(--ember);
	}
	.tag {
		font: 600 0.62rem var(--mono, monospace);
		letter-spacing: 0.08em;
		padding: 0.15rem 0.35rem;
		border-radius: 6px;
		background: var(--ember);
		color: var(--ink);
	}
	.bar {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 1px;
		background: var(--ember);
		transform-origin: left;
	}
	@media (max-width: 720px) {
		nav {
			left: 1rem;
			right: 1rem;
			translate: none;
			justify-content: space-between;
		}
		.links {
			display: none;
		}
		nav {
			gap: 0.6rem;
		}
		.last {
			display: none;
		}
		.story {
			margin-right: 0;
			margin-left: auto;
			padding: 0.45rem 0.55rem 0.45rem 0.7rem;
		}
	}
	@media (max-width: 380px) {
		.story .tag {
			display: none;
		}
	}
</style>
