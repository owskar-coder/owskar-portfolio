<script>
	import Backdrop from '#lib/components/Backdrop.svelte';
	import Nav from '#lib/components/Nav.svelte';
	import Hero from '#lib/components/Hero.svelte';
	import Portal from '#lib/components/Portal.svelte';
	import About from '#lib/components/About.svelte';
	import Doors from '#lib/components/Doors.svelte';
	import Work from '#lib/components/Work.svelte';
	import Projects from '#lib/components/Projects.svelte';
	import Skills from '#lib/components/Skills.svelte';
	import Achievements from '#lib/components/Achievements.svelte';
	import Contact from '#lib/components/Contact.svelte';
	import { me } from '#lib/data.js';

	const title = `${me.name} — ${me.role}`;
	const desc = `${me.name} — ${me.role} in ${me.location}. Full-stack systems, data pipelines and the dashboards on top.`;

	// Tells search engines the site's name is the person, not the domain.
	// Google reads this from the home page for the "site name" shown above results.
	const ld = JSON.stringify({
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'WebSite',
				'@id': `${me.site}/#website`,
				name: me.name,
				alternateName: [me.first, `${me.name} — ${me.role}`],
				url: `${me.site}/`
			},
			{
				'@type': 'Person',
				'@id': `${me.site}/#me`,
				name: me.name,
				jobTitle: me.role,
				url: `${me.site}/`,
				image: `${me.site}/og.jpg`,
				sameAs: [me.github, me.linkedin]
			}
		]
	}).replace(/</g, '\\u003c');
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={desc} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={desc} />
	<meta property="og:url" content="{me.site}/" />
	<link rel="canonical" href="{me.site}/" />
	{@html `<script type="application/ld+json">${ld}</script>`}
</svelte:head>

<Backdrop />
<Nav />
<main>
	<Hero />
	<Portal />
	<About />
	<Doors />
	<Work />
	<Projects />
	<Skills />
	<Achievements />
	<Contact />
</main>
