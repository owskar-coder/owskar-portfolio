<script>
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { me } from '#lib/data.js';

	/** @type {{children: import('svelte').Snippet}} */
	let { children } = $props();
	const desc = `${me.name} — ${me.role} in ${me.location}. Full-stack systems, data pipelines and the dashboards on top.`;
</script>

<svelte:head>
	<title>{me.name} — {me.role}</title>
	<meta name="description" content={desc} />
	<meta property="og:title" content="{me.name} — {me.role}" />
	<meta property="og:description" content={desc} />
	<meta name="theme-color" content="#07080a" />
	<link rel="icon" href={favicon} />
</svelte:head>

{@render children()}
