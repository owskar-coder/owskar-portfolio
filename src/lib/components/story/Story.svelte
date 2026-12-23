<script>
	// Story mode: a scroll-driven walk through six chapters of my life, in 3D.
	import { onMount } from 'svelte';
	import { fly, fade } from 'svelte/transition';
	import { cubicInOut } from 'svelte/easing';
	import { chapters, stations, sides, chapterById } from '#lib/story/content.js';
	import { me } from '#lib/data.js';
	import photoUrl from '#lib/assets/owskar-portrait.jpg';
	import Panel from './Panel.svelte';
	import Shelf from './Shelf.svelte';
	import Loader from './Loader.svelte';

	/** @type {HTMLCanvasElement} */ let canvas;
	/** @type {HTMLElement} */ let track;
	/** @type {HTMLElement} */ let flashEl;
	/** @type {HTMLElement} */ let fillEl;
	/** @type {HTMLElement} */ let markEl;
	/** @type {Record<string, HTMLElement>} */ const cardEls = {};

	let station = $state(/** @type {string | null} */ ('hello'));
	let chapter = $state('prologue');
	let progress = $state(0);
	let ready = $state(false);
	let revealed = $state(false);
	let fallback = $state(false);
	let menuOpen = $state(false);
	let shelfOpen = $state(false);
	let curtain = $state(/** @type {string | null} */ (null));
	let spans = $state(/** @type {{id: string, from: number, to: number}[]} */ ([]));
	let total = $state(1);
	let waiting = $state(false);
	let reduced = false;

	/** @type {any} */ let world = null;
	let curU = 0;
	/** @type {string | null} */ let lastCard = null;

	const theme = $derived(chapterById[chapter] ?? chapters[0]);
	const railGrad = $derived(
		spans.length
			? `linear-gradient(90deg, ${spans
					.map((sp) => {
						const c = chapterById[sp.id].accent;
						return `${c} ${((sp.from / total) * 100).toFixed(2)}%, ${c} ${((sp.to / total) * 100).toFixed(2)}%`;
					})
					.join(', ')})`
			: 'none'
	);

	/** called by the engine every frame — continuous values go straight to the DOM */
	function onState(/** @type {any} */ s) {
		curU = s.u;
		flashEl.style.opacity = s.flashK.toFixed(3);
		if (s.flashK > 0.001) flashEl.style.background = s.flash;
		if (lastCard && lastCard !== s.card) cardEls[lastCard]?.style.setProperty('--k', '0');
		if (s.card) cardEls[s.card]?.style.setProperty('--k', s.cardK.toFixed(3));
		lastCard = s.card;
		fillEl.style.transform = `scaleX(${s.p.toFixed(4)})`;
		markEl.style.left = `${(s.p * 100).toFixed(3)}%`;
		if (s.station !== station) station = s.station;
		if (s.chapter !== chapter) chapter = s.chapter;
		if (s.waiting !== waiting) waiting = s.waiting;
	}

	/** keeps a handle on each chapter card so onState can drive it without re-rendering */
	function register(/** @type {HTMLElement} */ node, /** @type {string} */ id) {
		cardEls[id] = node;
		return { destroy: () => delete cardEls[id] };
	}

	const wait = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));

	/** jump to a chapter or a station; long jumps go through a curtain instead of a dizzy fly-through */
	async function jump(/** @type {string} */ id, instant = false) {
		if (!world) return;
		const isChapter = !!chapterById[id];
		const target = isChapter ? world.chapterU(id) : world.stationU(id);
		const chap = isChapter ? id : (stations.find((s) => s.id === id)?.chapter ?? 'prologue');
		history.replaceState(null, '', id === 'prologue' ? location.pathname : `#${id}`);
		if (instant || reduced) {
			await world.prepare(id).catch(() => {});
			world.goto(target, true);
			return;
		}
		if (Math.abs(target - curU) > 7.5) {
			curtain = chap;
			// the next place finishes loading behind the curtain
			await Promise.all([wait(650), world.prepare(id).catch(() => {})]);
			world.goto(target, true);
			await wait(320);
			curtain = null;
		} else world.goto(target);
	}

	function next() {
		if (!world) return;
		const n = world.stations.find((/** @type {any} */ s) => s.from > curU + 0.08);
		if (n) world.goto(world.stationU(n.id));
	}
	function prev() {
		if (!world) return;
		let p = null;
		for (const s of world.stations) if (s.from < curU - 0.3) p = s;
		world.goto(p ? world.stationU(p.id) : 0);
	}

	/** curtain wipe used for long jumps */
	function wipe(/** @type {Element} */ node, { duration = 600, up = true } = {}) {
		return {
			duration,
			easing: cubicInOut,
			css: (/** @type {number} */ t) => `clip-path: inset(${up ? (1 - t) * 100 : 0}% 0 ${up ? 0 : (1 - t) * 100}% 0)`
		};
	}

	onMount(() => {
		reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
		const hasGL = (() => {
			try {
				const c = document.createElement('canvas');
				return !!(c.getContext('webgl2') || c.getContext('webgl'));
			} catch {
				return false;
			}
		})();
		if (!hasGL) {
			fallback = true;
			return;
		}
		document.documentElement.classList.add('story-mode');
		if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
		let destroyed = false;

		import('#lib/story/world/engine.js')
			.then(async ({ createWorld }) => {
				const id = decodeURIComponent(location.hash.slice(1));
				const start = chapterById[id] || stations.some((s) => s.id === id) ? id : undefined;
				const w = await createWorld({
					canvas,
					track,
					sides,
					start,
					reduced,
					onState,
					onProgress: (/** @type {number} */ k) => (progress = k)
				});
				if (destroyed) return w.destroy();
				world = w;
				spans = w.chapters;
				total = w.total;
				if (start) jump(start, true);
				else w.goto(0, true);
				ready = true;
				// dev-only handle for automated screenshots
				if (import.meta.env.DEV) /** @type {any} */ (window).__story = { world: w, jump };
			})
			.catch((e) => {
				console.error('[story] 3D failed, showing the flat version', e);
				fallback = true;
				document.documentElement.classList.remove('story-mode');
			});

		const onKey = (/** @type {KeyboardEvent} */ e) => {
			if (shelfOpen) return;
			if (menuOpen) {
				if (e.key === 'Escape') menuOpen = false;
				return;
			}
			if (e.metaKey || e.ctrlKey || e.altKey) return;
			if (e.key === 'ArrowRight' || e.key === 'j') {
				e.preventDefault();
				next();
			} else if (e.key === 'ArrowLeft' || e.key === 'k') {
				e.preventDefault();
				prev();
			} else if (e.key === 'm') menuOpen = true;
		};
		addEventListener('keydown', onKey);
		return () => {
			destroyed = true;
			world?.destroy();
			removeEventListener('keydown', onKey);
			document.documentElement.classList.remove('story-mode');
		};
	});

	function revealed_() {
		revealed = true;
		world?.reveal();
	}
</script>

<a class="skip" href="/">Skip the 3D story — read the portfolio</a>

<div class="story" class:fallback data-tone={theme.tone} style="--accent:{theme.accent}; --ink:{theme.ink}">
	<canvas class="gl" bind:this={canvas} aria-hidden="true"></canvas>
	<div class="vignette" aria-hidden="true"></div>
	<div class="flash" bind:this={flashEl} aria-hidden="true"></div>

	{#if fallback}
		<figure class="me">
			<img src={photoUrl} alt="Portrait of {me.name} at a desk with a laptop" width="460" height="460" />
		</figure>
	{/if}

	<header class="hud">
		<a
			class="brand"
			href="/"
			onclick={(e) => {
				if (!world) return;
				e.preventDefault();
				jump('prologue');
			}}
		>
			<span class="mark" aria-hidden="true">O</span>
			<span class="who">
				<b>{me.name}</b>
				<span class="where" aria-live="polite">
					{#key chapter}
						<span in:fly={{ y: 14, duration: 500, delay: 120 }} out:fly={{ y: -14, duration: 300 }}>{theme.n} — {theme.title}</span>
					{/key}
				</span>
			</span>
		</a>
		<nav class="acts" aria-label="Site">
			<a class="classic" href="/">Classic view</a>
			<button type="button" class="menu" onclick={() => (menuOpen = true)} aria-expanded={menuOpen} aria-haspopup="dialog">
				Journey <span class="burger" aria-hidden="true"><i></i><i></i></span>
			</button>
		</nav>
	</header>

	{#if waiting && revealed && !curtain}
		<p class="loading" role="status" transition:fade={{ duration: 250 }}>Lighting the next place…</p>
	{/if}

	<div class="cards" aria-hidden="true">
		{#each chapters.slice(1) as c (c.id)}
			<div class="card" data-tone={c.tone} style="--a:{c.accent}; --ink:{c.ink}" use:register={c.id}>
				<p class="cn">Chapter {c.n}</p>
				<p class="ct">{c.title}</p>
				<p class="cs">{c.sub} · {c.place}</p>
			</div>
		{/each}
	</div>

	<main class="panels">
		{#each stations as s, i (s.id)}
			{@const c = chapterById[s.chapter]}
			<Panel
				{s}
				on={fallback || (revealed && station === s.id)}
				flow={fallback}
				tone={fallback ? 'dark' : c.tone}
				accent={c.accent}
				ink={fallback && c.tone === 'light' ? c.accent : c.ink}
				last={i === stations.length - 1}
				onnext={next}
				onjump={(id) => jump(id)}
				onshelf={() => (shelfOpen = true)}
			/>
		{/each}
	</main>

	{#if revealed && station === 'hello'}
		<div class="hint" transition:fade={{ duration: 400 }} aria-hidden="true"><span class="line"></span>or scroll</div>
	{/if}

	<nav class="rail" aria-label="Journey progress" class:hide={!ready}>
		<div class="bar" style="--g:{railGrad}">
			<span class="fill" bind:this={fillEl}></span>
		</div>
		<span class="flame" bind:this={markEl} aria-hidden="true"></span>
		<div class="segs">
			{#each spans as sp (sp.id)}
				{@const c = chapterById[sp.id]}
				<button type="button" style="flex:{sp.to - sp.from}; --c:{c.accent}" class:cur={chapter === sp.id} onclick={() => jump(sp.id)}>
					<span class="tip">{c.n} · {c.title}</span>
					<span class="sr-only">Go to {c.title}</span>
				</button>
			{/each}
		</div>
	</nav>

	<div class="track" bind:this={track} aria-hidden="true"></div>
</div>

{#if menuOpen}
	<div class="journey" role="dialog" aria-modal="true" aria-label="Journey map" transition:fade={{ duration: 280 }}>
		<div class="jhead">
			<p class="jk">The journey · jump anywhere</p>
			<button type="button" class="jx" onclick={() => (menuOpen = false)}>Close <span aria-hidden="true">✕</span></button>
		</div>
		<ol>
			{#each chapters as c, i (c.id)}
				<li style="--c:{c.accent}" in:fly={{ y: 36, delay: 40 + i * 45, duration: 650 }}>
					<button
						type="button"
						class:cur={chapter === c.id}
						onclick={() => {
							menuOpen = false;
							jump(c.id);
						}}
					>
						<span class="jn">{c.n}</span>
						<span class="jt">{c.title}</span>
						<span class="js">{c.sub} · {c.place}</span>
					</button>
				</li>
			{/each}
		</ol>
		<div class="jfoot">
			<a href="mailto:{me.email}">{me.email}</a>
			<a href={me.github} target="_blank" rel="noopener">GitHub ↗</a>
			<a href={me.linkedin} target="_blank" rel="noopener">LinkedIn ↗</a>
			<a href="/">Classic portfolio →</a>
			<span class="keys">← → stops · M map</span>
		</div>
	</div>
{/if}

{#if curtain}
	{@const c = chapterById[curtain]}
	<div class="curtain" style="--a:{c.accent}" in:wipe={{ up: true }} out:wipe={{ up: false, duration: 650 }} aria-hidden="true">
		<p class="cn">Chapter {c.n}</p>
		<p class="ct">{c.title}</p>
	</div>
{/if}

{#if shelfOpen}
	<Shelf onclose={() => (shelfOpen = false)} />
{/if}

{#if !fallback}
	<Loader {progress} {ready} onrevealed={revealed_} />
{/if}

<noscript>
	<p class="nojs">This story needs JavaScript. <a href="/">Read the portfolio →</a></p>
</noscript>

<style>
	@property --accent {
		syntax: '<color>';
		inherits: true;
		initial-value: #ffb35c;
	}
	@property --ink {
		syntax: '<color>';
		inherits: true;
		initial-value: #ffc98a;
	}
	:global(html.story-mode) {
		scroll-behavior: auto;
	}
	.story {
		transition:
			--accent 0.9s ease,
			--ink 0.9s ease;
	}
	.gl {
		position: fixed;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
		z-index: 0;
		background: #07060d;
		touch-action: pan-y;
	}
	.vignette {
		position: fixed;
		inset: 0;
		z-index: 1;
		pointer-events: none;
		background: radial-gradient(120% 90% at 50% 45%, transparent 60%, rgba(0, 0, 0, 0.2));
	}
	.flash {
		position: fixed;
		inset: 0;
		z-index: 12;
		pointer-events: none;
		opacity: 0;
	}
	.track {
		position: relative;
		z-index: -1;
		height: 100vh;
	}

	/* hud */
	.hud {
		position: fixed;
		top: 1rem;
		left: clamp(0.8rem, 3vw, 2rem);
		right: clamp(0.8rem, 3vw, 2rem);
		z-index: 40;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		pointer-events: none;
	}
	.hud > :global(*) {
		pointer-events: auto;
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 0.7rem;
		text-decoration: none;
		color: #f4efe7;
		padding: 0.35rem 0.9rem 0.35rem 0.35rem;
		border-radius: 999px;
		background: rgba(12, 11, 16, 0.66);
		border: 1px solid rgba(255, 255, 255, 0.1);
		backdrop-filter: blur(16px) saturate(150%);
		-webkit-backdrop-filter: blur(16px) saturate(150%);
	}
	.mark {
		display: grid;
		place-items: center;
		width: 34px;
		height: 34px;
		border-radius: 50%;
		background: var(--accent);
		color: #0b0a0d;
		font: italic 400 1.15rem var(--display);
		box-shadow: 0 0 22px color-mix(in oklab, var(--accent) 60%, transparent);
	}
	.who {
		display: grid;
		line-height: 1.15;
	}
	.who b {
		font-weight: 600;
		font-size: 0.9rem;
	}
	.where {
		display: grid;
		overflow: hidden;
		font: 500 0.7rem var(--mono);
		color: var(--accent); /* the pill is always dark, so the accent reads in every chapter */
		height: 1.1em;
	}
	.where > :global(span) {
		grid-area: 1 / 1;
		white-space: nowrap;
	}
	.acts {
		display: flex;
		gap: 0.5rem;
		align-items: center;
	}
	.classic,
	.menu {
		display: inline-flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0.62rem 1rem;
		border-radius: 999px;
		font: 500 0.85rem var(--body);
		color: #f4efe7;
		text-decoration: none;
		background: rgba(12, 11, 16, 0.42);
		border: 1px solid rgba(255, 255, 255, 0.1);
		backdrop-filter: blur(16px);
		-webkit-backdrop-filter: blur(16px);
		cursor: pointer;
		transition: border-color 0.3s;
	}
	.classic:hover,
	.menu:hover {
		border-color: var(--accent);
	}
	.menu {
		background: #f4efe7;
		color: #0b0a0d;
		border-color: transparent;
	}
	.burger {
		display: grid;
		gap: 4px;
	}
	.burger i {
		display: block;
		width: 16px;
		height: 1.5px;
		background: currentColor;
	}
	.skip {
		position: fixed;
		left: 1rem;
		right: 1rem;
		top: 1rem;
		transform: translateY(calc(-100% - 2rem));
		z-index: 100;
		padding: 0.7rem 1rem;
		border-radius: 10px;
		background: #f4efe7;
		color: #0b0a0d;
		font-weight: 600;
	}
	.skip:focus {
		transform: none;
	}

	/* chapter title cards */
	.cards {
		position: fixed;
		inset: 0;
		z-index: 15;
		display: grid;
		place-items: center;
		pointer-events: none;
	}
	.card {
		--k: 0;
		grid-area: 1 / 1;
		text-align: center;
		color: #fbf7f0;
		opacity: var(--k);
		transform: translateY(calc((1 - var(--k)) * 34px)) scale(calc(0.94 + var(--k) * 0.06));
		filter: blur(calc((1 - var(--k)) * 10px));
		text-shadow: 0 2px 40px rgba(0, 0, 0, 0.45);
	}
	.card[data-tone='light'] {
		color: #1d1a16;
		text-shadow: 0 2px 40px rgba(255, 255, 255, 0.6);
	}
	.cn {
		margin: 0;
		font: 500 0.78rem var(--mono);
		letter-spacing: 0.3em;
		text-transform: uppercase;
		color: var(--a);
	}
	.ct {
		margin: 0.5rem 0;
		font: italic 380 clamp(3rem, 9vw, 8.4rem) / 0.95 var(--display);
		font-variation-settings: 'opsz' 144, 'SOFT' 100, 'WONK' 1;
		letter-spacing: -0.03em;
	}
	.cs {
		margin: 0;
		font: 500 1rem var(--body);
		opacity: 0.85;
	}

	.loading {
		position: fixed;
		left: 50%;
		top: 50%;
		translate: -50% -50%;
		z-index: 30;
		margin: 0;
		padding: 0.7rem 1.2rem;
		border-radius: 999px;
		font: 500 0.85rem var(--mono);
		color: #f4efe7;
		background: rgba(12, 11, 16, 0.72);
		border: 1px solid var(--accent);
	}

	.hint {
		position: fixed;
		left: 50%;
		bottom: 4.6rem;
		translate: -50% 0;
		z-index: 25;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.5rem;
		font: 500 0.7rem var(--mono);
		letter-spacing: 0.2em;
		text-transform: uppercase;
		color: rgba(244, 239, 231, 0.7);
	}
	.line {
		width: 1px;
		height: 30px;
		background: linear-gradient(var(--accent), transparent);
		transform-origin: top;
		animation: drip 2s var(--ease) infinite;
	}
	@keyframes drip {
		0% {
			transform: scaleY(0);
		}
		55% {
			transform: scaleY(1);
		}
		100% {
			transform: scaleY(1);
			opacity: 0;
		}
	}

	/* progress rail */
	.rail {
		position: fixed;
		left: 50%;
		bottom: 1rem;
		translate: -50% 0;
		width: min(620px, calc(100% - 1.6rem));
		height: 26px;
		z-index: 35;
		transition: opacity 0.6s;
	}
	.rail.hide {
		opacity: 0;
		pointer-events: none;
	}
	.bar {
		position: absolute;
		left: 0;
		right: 0;
		top: 11px;
		height: 4px;
		border-radius: 4px;
		overflow: hidden;
		background: rgba(255, 255, 255, 0.12);
	}
	.bar::before,
	.fill {
		content: '';
		position: absolute;
		inset: 0;
		background: var(--g);
	}
	.bar::before {
		opacity: 0.3;
	}
	.fill {
		transform-origin: left;
		transform: scaleX(0);
	}
	.flame {
		position: absolute;
		top: 1px;
		left: 0;
		width: 12px;
		height: 18px;
		translate: -50% 0;
		border-radius: 50% 50% 45% 45% / 62% 62% 38% 38%;
		background: radial-gradient(circle at 50% 75%, #fff 0 20%, #ffd27a 38%, #ff8a2a 66%, transparent 76%);
		filter: drop-shadow(0 0 6px #ff9a4a);
		animation: flick 0.2s infinite alternate;
		pointer-events: none;
	}
	@keyframes flick {
		to {
			transform: scale(0.92, 1.08);
		}
	}
	.segs {
		position: absolute;
		inset: 0;
		display: flex;
	}
	.segs button {
		position: relative;
		min-width: 0;
		background: none;
		border: 0;
		padding: 0;
		cursor: pointer;
	}
	.segs button::after {
		content: '';
		position: absolute;
		right: 0;
		top: 9px;
		width: 2px;
		height: 8px;
		background: rgba(10, 9, 14, 0.9);
	}
	.segs button:last-child::after {
		display: none;
	}
	.tip {
		position: absolute;
		bottom: 26px;
		left: 50%;
		translate: -50% 4px;
		white-space: nowrap;
		padding: 0.3rem 0.6rem;
		border-radius: 8px;
		font: 500 0.7rem var(--mono);
		color: #0b0a0d;
		background: var(--c);
		opacity: 0;
		pointer-events: none;
		transition:
			opacity 0.25s,
			translate 0.25s;
	}
	.segs button:hover .tip,
	.segs button:focus-visible .tip {
		opacity: 1;
		translate: -50% 0;
	}

	/* journey map */
	.journey {
		position: fixed;
		inset: 0;
		z-index: 80;
		overflow: auto;
		padding: clamp(1.2rem, 4vw, 3rem);
		background: rgba(8, 7, 12, 0.94);
		backdrop-filter: blur(14px);
		-webkit-backdrop-filter: blur(14px);
		color: #f4efe7;
	}
	.jhead {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}
	.jk {
		margin: 0;
		font: 500 0.74rem var(--mono);
		letter-spacing: 0.2em;
		text-transform: uppercase;
		color: #8f8b84;
	}
	.jx {
		padding: 0.6rem 1rem;
		border-radius: 999px;
		border: 1px solid rgba(255, 255, 255, 0.15);
		background: none;
		color: inherit;
		font: 500 0.85rem var(--body);
		cursor: pointer;
	}
	.journey ol {
		list-style: none;
		padding: 0;
		margin: 2rem 0;
		max-width: 1100px;
	}
	.journey li button {
		width: 100%;
		display: grid;
		grid-template-columns: 3.4rem 1fr auto;
		align-items: baseline;
		gap: 1rem;
		padding: 0.85rem 0.4rem;
		border: 0;
		border-bottom: 1px solid rgba(255, 255, 255, 0.08);
		background: none;
		color: inherit;
		text-align: left;
		cursor: pointer;
		transition:
			padding 0.4s var(--ease),
			background 0.4s;
	}
	.journey li button:hover,
	.journey li button.cur {
		padding-left: 1.2rem;
		background: linear-gradient(90deg, color-mix(in oklab, var(--c) 18%, transparent), transparent 70%);
	}
	.jn {
		font: 500 0.8rem var(--mono);
		color: var(--c);
	}
	.jt {
		font: italic 380 clamp(1.8rem, 4.6vw, 3.6rem) / 1.05 var(--display);
		font-variation-settings: 'opsz' 144, 'SOFT' 100, 'WONK' 1;
		letter-spacing: -0.02em;
	}
	.js {
		font: 500 0.78rem var(--mono);
		color: #8f8b84;
		text-align: right;
	}
	.jfoot {
		display: flex;
		flex-wrap: wrap;
		gap: 1.2rem;
		font: 500 0.8rem var(--mono);
	}
	.jfoot a {
		color: #d6d0c7;
	}
	.keys {
		margin-left: auto;
		color: #6d675f;
	}

	/* curtain for long jumps */
	.curtain {
		position: fixed;
		inset: 0;
		z-index: 85;
		display: grid;
		place-content: center;
		text-align: center;
		background: radial-gradient(80% 80% at 50% 50%, color-mix(in oklab, var(--a) 55%, #0b0a0d), #0b0a0d);
		color: #fbf7f0;
	}
	.curtain .cn {
		color: #fbf7f0;
		opacity: 0.8;
	}

	.nojs {
		position: fixed;
		inset: auto 1rem 1rem;
		z-index: 100;
		padding: 1rem;
		border-radius: 12px;
		background: #f4efe7;
		color: #0b0a0d;
	}

	/* no-WebGL fallback: a readable, colour-coded long page */
	.fallback .gl,
	.fallback .cards,
	.fallback .rail,
	.fallback .track,
	.fallback .vignette {
		display: none;
	}
	.fallback .panels {
		display: grid;
		gap: 1.2rem;
		width: min(760px, 100% - 2rem);
		margin: 0 auto;
		padding: 1rem 0 5rem;
	}
	.me {
		margin: 7rem auto 1.5rem;
		width: min(760px, 100% - 2rem);
	}
	.me img {
		width: 160px;
		height: 160px;
		border-radius: 50%;
		object-fit: cover;
		border: 2px solid var(--accent);
	}

	@media (max-width: 760px) {
		.classic {
			display: none;
		}
		.who b {
			font-size: 0.82rem;
		}
		.journey li button {
			grid-template-columns: 2.4rem 1fr;
		}
		.js {
			grid-column: 2;
			text-align: left;
		}
		.hint {
			display: none;
		}
	}
</style>
