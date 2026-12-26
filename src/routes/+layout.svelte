<script>
	import '../app.css';
	import { me } from '#lib/data.js';

	/** @type {{children: import('svelte').Snippet}} */
	let { children } = $props();
	const card = `${me.site}/og.jpg`; // picture shown when a link is shared
</script>

<svelte:head>
	<!-- title, description and address are set by each page -->
	<!-- the site's name is the person, not the domain -->
	<meta name="application-name" content={me.name} />
	<meta name="apple-mobile-web-app-title" content={me.name} />
	<meta property="og:site_name" content={me.name} />
	<meta property="og:type" content="website" />
	<meta property="og:image" content={card} />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content="{me.name} as a 3D character, coding at a desk at night" />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="theme-color" content="#07080a" />
	<link rel="icon" href="/favicon.ico" sizes="48x48" />
	<link rel="icon" href="/icon-192.png" type="image/png" sizes="192x192" />
	<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
	<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
	<link rel="manifest" href="/site.webmanifest" />
</svelte:head>

{@render children()}
