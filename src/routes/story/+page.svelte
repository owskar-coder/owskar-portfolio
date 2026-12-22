<script>
	// Story mode: the same portfolio as a scroll-driven walk through six chapters, in 3D.
	// The classic one-page portfolio stays the home page; this is opt-in.
	import Story from '#lib/components/story/Story.svelte';
	import { me } from '#lib/data.js';

	const title = `${me.name} — Story mode`;
	const desc = `${me.name} — family candle business, software engineer, freelancer, mentor, competitive coder and open-source contributor. A life in six chapters, in 3D.`;
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={desc} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={desc} />
	<meta property="og:url" content="{me.site}/story/" />
	<link rel="canonical" href="{me.site}/story/" />
</svelte:head>

<Story />
