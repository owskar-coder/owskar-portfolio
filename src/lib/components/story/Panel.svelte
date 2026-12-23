<script>
	import { me } from '#lib/data.js';
	import { chapters } from '#lib/story/content.js';

	/**
	 * @type {{
	 *   s: import('#lib/story/content.js').Station,
	 *   on: boolean,
	 *   tone: string,
	 *   accent: string,
	 *   ink: string,
	 *   onnext: () => void,
	 *   onjump: (id: string) => void,
	 *   onshelf: () => void,
	 *   last?: boolean,
	 *   flow?: boolean
	 * }}
	 */
	let { s, on, tone, accent, ink, onnext, onjump, onshelf, last = false, flow = false } = $props();

	let copied = $state(false);
	async function copy() {
		try {
			await navigator.clipboard.writeText(me.email);
			copied = true;
			setTimeout(() => (copied = false), 1800);
		} catch {
			location.href = `mailto:${me.email}`;
		}
	}

	/**
	 * Counts a stat up from zero each time its panel opens.
	 * @param {HTMLElement} node
	 * @param {boolean} active
	 */
	function countUp(node, active) {
		const raw = node.textContent ?? '';
		const m = raw.match(/^([^\d]*)([\d,]+)(.*)$/);
		let raf = 0;
		const run = () => {
			if (!m || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
			const [, pre, num, post] = m;
			const target = parseInt(num.replace(/,/g, ''), 10);
			const t0 = performance.now();
			const tick = (/** @type {number} */ now) => {
				const k = Math.min(1, (now - t0) / 1200);
				const e = 1 - Math.pow(1 - k, 3);
				node.textContent = pre + Math.round(target * e).toLocaleString('en-IN') + post;
				if (k < 1) raf = requestAnimationFrame(tick);
			};
			raf = requestAnimationFrame(tick);
		};
		if (active) run();
		return {
			/** @param {boolean} a */
			update(a) {
				if (a && !active) run();
				active = a;
			},
			destroy() {
				cancelAnimationFrame(raf);
			}
		};
	}

</script>

<section
	class="panel"
	class:on
	class:flow
	class:hero={s.kind === 'hero'}
	class:contact={s.kind === 'contact'}
	data-side={s.side}
	data-tone={tone}
	data-station={s.id}
	style="--a:{accent}; --ink:{ink}"
	aria-labelledby="t-{s.id}"
>
	<div class="pin">
		<p class="kicker" style="--i:0"><span class="dot" aria-hidden="true"></span>{s.kicker}</p>
		{#if s.kind === 'hero'}
			<h1 id="t-{s.id}" class="title name" style="--i:1">
				{#each s.title.split(' ') as w, wi}<span class="w">{wi ? ' ' : ''}{w}</span>{/each}
			</h1>
		{:else}
			<h2 id="t-{s.id}" class="title" style="--i:1">{@html s.title}</h2>
		{/if}

		{#each s.body ?? [] as p, bi}
			<p class="body" style="--i:{2 + bi}">{p}</p>
		{/each}

		{#if s.stats}
			<dl class="stats" style="--i:4">
				{#each s.stats as st}
					<div>
						<dt use:countUp={on}>{st.v}</dt>
						<dd>{st.k}</dd>
					</div>
				{/each}
			</dl>
		{/if}

		{#if s.steps}
			<ol class="steps" style="--i:4">
				{#each s.steps as st}
					<li><span class="sk">{st.k}</span><span class="sv">{st.v}</span></li>
				{/each}
			</ol>
		{/if}

		{#if s.list}
			<ul class="list" style="--i:5">
				{#each s.list.filter(Boolean) as li}<li>{li}</li>{/each}
			</ul>
		{/if}

		{#if s.chips}
			<div class="chips" style="--i:6">
				{#each s.chips as c}<span class="chip">{c}</span>{/each}
			</div>
		{/if}

		{#if s.kind === 'hero'}
			<nav class="jumps" aria-label="Chapters" style="--i:5">
				{#each chapters.slice(1) as c}
					<button type="button" style="--c:{c.accent}" onclick={() => onjump(c.id)}>
						<span class="cd" aria-hidden="true"></span>{c.n} {c.sub}
					</button>
				{/each}
			</nav>
		{/if}

		{#if s.kind === 'contact'}
			<div class="mail" style="--i:4">
				<a class="addr" href="mailto:{me.email}">{me.email}</a>
				<button type="button" class="copy" onclick={copy}>{copied ? 'Copied ✓' : 'Copy'}</button>
			</div>
			<div class="links" style="--i:5">
				<a class="btn primary" href="mailto:{me.email}">Say hello ↗</a>
				<a class="btn" href={me.github} target="_blank" rel="noopener">GitHub ↗</a>
				<a class="btn" href={me.linkedin} target="_blank" rel="noopener">LinkedIn ↗</a>
				<a class="btn" href={me.resume} download>Résumé ↓</a>
				<a class="btn" href="https://candles.owskar.com" target="_blank" rel="noopener">Owskar Candles ↗</a>
			</div>
			<p class="foot" style="--i:6">
				<button type="button" class="again" onclick={() => onjump('prologue')}>↺ Replay the story</button>
				<a href="/">Classic portfolio →</a>
			</p>
		{/if}

		{#if s.links}
			<div class="links" style="--i:7">
				{#each s.links as l}
					{#if l.shelf}
						<button type="button" class="btn" onclick={onshelf}>{l.label}</button>
					{:else}
						<a class="btn" class:primary={l.primary} href={l.href} target={l.href.startsWith('http') ? '_blank' : undefined} rel="noopener">{l.label}</a>
					{/if}
				{/each}
			</div>
		{/if}

		{#if !last && !flow}
			<button type="button" class="next" onclick={onnext} aria-label="Continue to the next stop">
				{s.kind === 'hero' ? 'Begin the story' : 'Continue'} <span aria-hidden="true">↓</span>
			</button>
		{/if}
	</div>
</section>

<style>
	.panel {
		--panel: #0d0c12;
		--fg: #f1ece4;
		--mute: #b9b2a8;
		--line: rgba(255, 255, 255, 0.1);
		position: fixed;
		top: 50%;
		left: clamp(1rem, 4.2vw, 4rem);
		width: min(452px, 40vw);
		max-height: calc(100svh - 10rem);
		display: flex;
		z-index: 20;
		opacity: 0;
		visibility: hidden;
		transform: translate(-28px, -50%);
		transition:
			opacity 0.45s var(--ease),
			transform 0.8s var(--ease),
			visibility 0s linear 0.8s;
		color: var(--fg);
	}
	.panel[data-side='right'] {
		left: auto;
		right: clamp(1rem, 4.2vw, 4rem);
		transform: translate(28px, -50%);
	}
	.panel.on {
		opacity: 1;
		visibility: visible;
		transform: translate(0, -50%);
		transition-delay: 0s;
	}
	.panel[data-tone='light'] {
		--panel: #fbf7ef;
		--fg: #1d1a16;
		--mute: #5b554c;
		--line: rgba(0, 0, 0, 0.1);
	}
	.pin {
		position: relative;
		overflow: auto;
		overscroll-behavior: contain;
		scrollbar-width: thin;
		padding: 1.55rem 1.65rem 1.25rem;
		border-radius: 24px;
		background:
			radial-gradient(120% 80% at 0% 0%, color-mix(in oklab, var(--a) 16%, transparent), transparent 60%),
			color-mix(in oklab, var(--panel) 82%, transparent);
		border: 1px solid color-mix(in oklab, var(--a) 34%, transparent);
		backdrop-filter: blur(20px) saturate(140%);
		-webkit-backdrop-filter: blur(20px) saturate(140%);
		box-shadow:
			0 50px 90px -40px rgba(0, 0, 0, 0.75),
			inset 0 1px 0 rgba(255, 255, 255, 0.09);
		clip-path: inset(0 0 100% 0 round 24px);
		transition: clip-path 0.95s var(--ease);
	}
	.panel.on .pin {
		clip-path: inset(0 0 0 0 round 24px);
	}
	.pin > :global(*) {
		opacity: 0;
		transform: translateY(14px);
		transition:
			opacity 0.6s var(--ease),
			transform 0.8s var(--ease);
	}
	.panel.on .pin > :global(*) {
		opacity: 1;
		transform: none;
		transition-delay: calc(0.12s + var(--i, 0) * 70ms);
	}

	.kicker {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		margin: 0 0 0.9rem;
		font: 500 0.7rem/1.3 var(--mono);
		text-transform: uppercase;
		letter-spacing: 0.16em;
		color: var(--ink);
	}
	.dot {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: var(--a);
		box-shadow: 0 0 12px var(--a);
		flex: none;
	}
	.title {
		margin: 0 0 1rem;
		font-family: var(--display);
		font-weight: 380;
		font-variation-settings: 'opsz' 144, 'SOFT' 50;
		font-size: clamp(1.85rem, 2.7vw, 2.75rem);
		line-height: 1.02;
		letter-spacing: -0.022em;
	}
	.title :global(em) {
		font-style: italic;
		font-variation-settings: 'opsz' 144, 'SOFT' 100, 'WONK' 1;
		color: var(--ink);
	}
	.name {
		font-size: clamp(2.8rem, 5.4vw, 5.2rem);
		line-height: 0.9;
		font-style: italic;
		font-variation-settings: 'opsz' 144, 'SOFT' 100, 'WONK' 1;
	}
	.name .w:last-child {
		color: var(--ink);
	}
	.body {
		margin: 0 0 0.8rem;
		font-size: 0.98rem;
		line-height: 1.62;
		color: var(--mute);
	}
	.stats {
		display: grid;
		grid-template-columns: 1fr 1fr;
		margin: 1.1rem 0 0.4rem;
		border-top: 1px solid var(--line);
	}
	.stats div {
		padding: 0.85rem 0 0.7rem;
		border-bottom: 1px solid var(--line);
	}
	.stats div:nth-child(odd) {
		padding-right: 0.8rem;
	}
	.stats dt {
		font-family: var(--display);
		font-size: 2.05rem;
		line-height: 1;
		color: var(--fg);
		font-variant-numeric: tabular-nums;
	}
	.stats dd {
		margin: 0.3rem 0 0;
		font: 500 0.68rem/1.3 var(--mono);
		text-transform: uppercase;
		letter-spacing: 0.1em;
		color: var(--mute);
	}
	.steps {
		list-style: none;
		margin: 0.9rem 0 0.4rem;
		padding: 0;
		border-top: 1px solid var(--line);
	}
	.steps li {
		display: grid;
		grid-template-columns: 7.6rem 1fr;
		gap: 0.8rem;
		padding: 0.62rem 0;
		border-bottom: 1px solid var(--line);
		font-size: 0.92rem;
		line-height: 1.45;
	}
	.sk {
		font: 500 0.74rem/1.6 var(--mono);
		color: var(--ink);
	}
	.sv {
		color: var(--mute);
	}
	.list {
		list-style: none;
		margin: 0.9rem 0 0.4rem;
		padding: 0;
		display: grid;
		gap: 0.6rem;
	}
	.list li {
		position: relative;
		padding-left: 1.3rem;
		font-size: 0.95rem;
		line-height: 1.5;
	}
	.list li::before {
		content: '';
		position: absolute;
		left: 0;
		top: 0.72em;
		width: 0.7rem;
		height: 2px;
		border-radius: 2px;
		background: var(--a);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
		margin: 0.9rem 0 0.3rem;
	}
	.chip {
		font: 500 0.7rem var(--mono);
		padding: 0.3rem 0.6rem;
		border-radius: 999px;
		border: 1px solid var(--line);
		color: var(--fg);
		background: color-mix(in oklab, var(--a) 10%, transparent);
	}
	.links {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 1.1rem;
	}
	.btn {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		padding: 0.66rem 1rem;
		border-radius: 999px;
		font: 500 0.88rem var(--body);
		text-decoration: none;
		color: var(--fg);
		background: color-mix(in oklab, var(--fg) 6%, transparent);
		border: 1px solid var(--line);
		cursor: pointer;
		transition:
			background 0.3s,
			transform 0.3s var(--ease),
			border-color 0.3s;
	}
	.btn:hover {
		transform: translateY(-2px);
		border-color: var(--a);
	}
	.btn.primary {
		background: var(--a);
		border-color: transparent;
		color: #0b0a0d;
		font-weight: 600;
	}
	.next {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin: 1.2rem 0 0 auto;
		padding: 0.4rem 0;
		background: none;
		border: 0;
		cursor: pointer;
		font: 500 0.72rem var(--mono);
		text-transform: uppercase;
		letter-spacing: 0.14em;
		color: var(--mute);
	}
	.next span {
		display: inline-block;
		animation: nudge 1.8s var(--ease) infinite;
	}
	.next:hover {
		color: var(--ink);
	}
	@keyframes nudge {
		50% {
			transform: translateY(4px);
		}
	}

	/* hero */
	.hero {
		width: min(560px, 44vw);
	}
	.hero .pin {
		background: none;
		border-color: transparent;
		box-shadow: none;
		backdrop-filter: none;
		-webkit-backdrop-filter: none;
		padding: 0;
		overflow: visible;
	}
	.panel.on.hero .pin {
		clip-path: none;
	}
	/* a soft shade, so the words stay clear of the lamp behind them */
	.hero::before {
		content: '';
		position: absolute;
		inset: -12rem -9rem -12rem -9rem;
		z-index: -1;
		background: radial-gradient(closest-side, rgba(4, 6, 14, 0.86) 35%, transparent);
	}
	.hero .body {
		max-width: 44ch;
		font-size: 1.04rem;
	}
	.hero .next {
		margin: 1.5rem 0 0;
		padding: 0.75rem 1.15rem;
		border-radius: 999px;
		background: var(--a);
		color: #0b0a0d;
		font-weight: 600;
		letter-spacing: 0.1em;
		box-shadow: 0 10px 40px -10px var(--a);
	}
	.hero .next:hover {
		color: #0b0a0d;
		transform: translateY(-2px);
	}
	.jumps {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		margin-top: 1.4rem;
	}
	.jumps button {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		padding: 0.42rem 0.75rem;
		border-radius: 999px;
		border: 1px solid rgba(255, 255, 255, 0.12);
		background: rgba(10, 9, 14, 0.45);
		backdrop-filter: blur(10px);
		color: var(--fg);
		font: 500 0.74rem var(--mono);
		cursor: pointer;
		transition:
			border-color 0.3s,
			transform 0.3s var(--ease);
	}
	.jumps button:hover {
		border-color: var(--c);
		transform: translateY(-2px);
	}
	.cd {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: var(--c);
		box-shadow: 0 0 10px var(--c);
	}

	/* contact */
	.mail {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		flex-wrap: wrap;
		margin: 0.6rem 0 0.2rem;
		padding: 0.9rem 0;
		border-top: 1px solid var(--line);
		border-bottom: 1px solid var(--line);
	}
	.addr {
		font-family: var(--display);
		font-size: clamp(1.15rem, 1.9vw, 1.6rem);
		color: var(--fg);
		text-decoration: none;
		word-break: break-all;
		background: linear-gradient(var(--a), var(--a)) 0 100% / 0 2px no-repeat;
		transition: background-size 0.6s var(--ease);
	}
	.addr:hover {
		background-size: 100% 2px;
	}
	.copy {
		margin-left: auto;
		padding: 0.4rem 0.8rem;
		border-radius: 999px;
		border: 1px solid var(--line);
		background: none;
		color: var(--fg);
		font: 500 0.75rem var(--mono);
		cursor: pointer;
	}
	.foot {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		margin: 1.2rem 0 0;
		font: 500 0.74rem var(--mono);
	}
	.foot a,
	.again {
		color: var(--mute);
		background: none;
		border: 0;
		padding: 0;
		font: inherit;
		cursor: pointer;
		text-decoration: none;
	}
	.foot a:hover,
	.again:hover {
		color: var(--ink);
	}

	/* no-WebGL fallback: panels become an ordinary column */
	.panel.flow,
	.panel.flow[data-side='right'] {
		position: relative;
		top: auto;
		left: auto;
		right: auto;
		bottom: auto;
		width: auto;
		max-height: none;
		opacity: 1;
		visibility: visible;
		transform: none;
	}
	.flow .pin {
		clip-path: none;
		overflow: visible;
	}

	@media (max-width: 760px) {
		.panel,
		.panel[data-side='right'] {
			top: auto;
			bottom: 3.4rem;
			left: 0.7rem;
			right: 0.7rem;
			width: auto;
			max-height: 47svh;
			transform: translateY(26px);
		}
		.panel.on,
		.panel[data-side='right'].on {
			transform: none;
		}
		.pin {
			padding: 1.15rem 1.15rem 0.9rem;
			border-radius: 20px;
		}
		.title {
			font-size: 1.6rem;
			margin-bottom: 0.7rem;
		}
		.body {
			font-size: 0.92rem;
			margin-bottom: 0.6rem;
		}
		.stats dt {
			font-size: 1.6rem;
		}
		.steps li {
			grid-template-columns: 6rem 1fr;
			font-size: 0.86rem;
		}
		.hero {
			max-height: 56svh;
		}
		/* the stage is bright here: darken it behind the words */
		.hero::before {
			content: '';
			position: absolute;
			inset: -3rem -0.7rem -3.4rem;
			z-index: -1;
			background: linear-gradient(transparent, rgba(8, 5, 6, 0.78) 28%, rgba(8, 5, 6, 0.88));
		}
		.hero .pin {
			padding: 0 0.2rem;
		}
		.name {
			font-size: 2.7rem;
		}
		.hero .body {
			font-size: 0.92rem;
		}
		/* one swipeable row of chapters instead of four wrapped rows */
		.jumps {
			flex-wrap: nowrap;
			overflow-x: auto;
			scrollbar-width: none;
			margin: 1rem -0.9rem 0;
			padding: 0 0.9rem 0.2rem;
			mask-image: linear-gradient(90deg, transparent, #000 0.9rem, #000 calc(100% - 1.6rem), transparent);
		}
		.jumps button {
			flex: none;
		}
		.hero .next {
			margin-top: 1rem;
		}
	}
</style>
