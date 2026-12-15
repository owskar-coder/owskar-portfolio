<script>
	import { me } from '#lib/data.js';
	import { reveal } from '#lib/motion.js';
	import { dropEverything, restore } from '#lib/gravity.js';

	let copied = $state(false);
	let fallen = $state(false);

	async function copy() {
		try {
			await navigator.clipboard.writeText(me.email);
			copied = true;
			setTimeout(() => (copied = false), 1800);
		} catch {
			location.href = `mailto:${me.email}`;
		}
	}

	function gravity() {
		if (fallen) {
			restore();
			fallen = false;
		} else {
			dropEverything();
			fallen = true;
		}
	}
</script>

<section id="contact" class="contact">
	<div class="wrap">
		<p class="eyebrow" data-n="06" data-fall>Contact</p>
		<h2 class="display" use:reveal>
			<span data-fall>Have something</span>
			<span data-fall>that needs to</span>
			<span data-fall><em>ship?</em></span>
		</h2>
		<p class="sub" data-fall>{me.status}. I usually reply within a couple of days.</p>

		<div class="mail" data-fall>
			<a class="addr display" href="mailto:{me.email}">{me.email}</a>
			<button class="btn" onclick={copy}>{copied ? 'Copied ✓' : 'Copy'}</button>
		</div>

		<div class="links">
			<a class="btn" data-fall href={me.github} target="_blank" rel="noopener">GitHub ↗</a>
			<a class="btn" data-fall href={me.linkedin} target="_blank" rel="noopener">LinkedIn ↗</a>
			<a class="btn solid" data-fall href={me.resume} download>Download résumé ↓</a>
		</div>
	</div>

	<footer class="wrap">
		<span class="mono" data-fall>© {new Date().getFullYear()} {me.name} · Built with SvelteKit</span>
		<button class="grav mono" class:on={fallen} onclick={gravity}>
			{fallen ? '↺ put it all back' : 'don’t press this'}
		</button>
	</footer>
</section>

<style>
	.contact {
		padding: 8rem 0 2rem;
		border-top: 1px solid var(--line);
		background: radial-gradient(70% 60% at 20% 100%, rgba(255, 106, 61, 0.14), transparent 70%);
	}
	h2 {
		font-size: clamp(3rem, 9vw, 8.5rem);
		margin: 1.6rem 0 1.6rem;
		line-height: 0.92;
	}
	h2 span {
		display: inline-block;
	}
	.sub {
		color: #bdb8b0;
		margin: 0 0 3rem;
		display: inline-block;
	}
	.mail {
		display: flex;
		align-items: center;
		gap: 1rem;
		flex-wrap: wrap;
		padding: 1.2rem 0;
		border-top: 1px solid var(--line);
		border-bottom: 1px solid var(--line);
	}
	.addr {
		font-size: clamp(1.5rem, 4.4vw, 3.4rem);
		text-decoration: none;
		background: linear-gradient(var(--ember), var(--ember)) 0 100% / 0 2px no-repeat;
		transition: background-size 0.6s var(--ease);
		word-break: break-all;
	}
	.addr:hover {
		background-size: 100% 2px;
	}
	.links {
		display: flex;
		gap: 0.7rem;
		flex-wrap: wrap;
		margin-top: 2rem;
	}
	footer {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 1rem;
		margin-top: 7rem;
		color: var(--faint);
		flex-wrap: wrap;
	}
	.grav {
		background: none;
		border: 1px dashed var(--faint);
		color: var(--mute);
		padding: 0.5rem 0.9rem;
		border-radius: 999px;
		cursor: pointer;
		position: relative;
		z-index: 60;
	}
	.grav:hover,
	.grav.on {
		border-color: var(--ember);
		color: var(--ember);
	}
	.grav.on {
		position: fixed;
		right: 1.5rem;
		top: 1.5rem;
		background: var(--ink);
		border-style: solid;
	}
</style>
