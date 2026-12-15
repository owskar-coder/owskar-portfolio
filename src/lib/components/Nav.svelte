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
		<span class="mark">O</span><span class="nm">Owskar<span class="g">.</span></span>
	</a>
	<div class="links">
		{#each links as l}
			<a href={l.href} class:on={current === l.href.slice(1)}>{l.label}</a>
		{/each}
	</div>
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
	.g {
		color: var(--ember);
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
	}
</style>
