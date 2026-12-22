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
	<!-- the site's name is the person, not the domain -->
	<meta name="application-name" content={me.name} />
	<meta name="apple-mobile-web-app-title" content={me.name} />
	<meta property="og:site_name" content={me.name} />
	<meta property="og:type" content="website" />
	<meta property="og:title" content="{me.name} — {me.role}" />
	<meta property="og:description" content={desc} />
	<meta name="twitter:card" content="summary" />
	<meta name="theme-color" content="#07080a" />
	<link rel="icon" href={favicon} />
	<link rel="manifest" href="/site.webmanifest" />
</svelte:head>

{@render children()}
