<script>
	// Spiral: every skill wrapped onto a slowly turning glass helix. Drag to spin it.
	import { onMount } from 'svelte';
	import { skills } from '#lib/data.js';
	import { reveal, onFrameWhileVisible, reducedMotion } from '#lib/motion.js';

	// the spiral shows the headline skills; the list beside it has everything
	const flat = skills.flatMap((g, gi) => g.items.slice(0, 4).map((s) => ({ s, gi })));
	const HUES = [18, 46, 150, 190, 280, 330, 222];

	/** @type {HTMLElement} */ let scene;
	let angle = $state(0);
	let radius = $state(190);
	let pitch = $state(540 / flat.length);

	onMount(() => {
		const sizes = () => {
			const m = innerWidth < 700;
			radius = m ? 110 : 190;
			pitch = (m ? 360 : 540) / flat.length;
		};
		sizes();
		addEventListener('resize', sizes);
		const still = reducedMotion();
		let vel = 0.18;
		let dragging = false, lastX = 0;
		const down = (e) => {
			dragging = true;
			lastX = e.clientX;
			scene.setPointerCapture(e.pointerId);
		};
		const move = (e) => {
			if (!dragging) return;
			const dx = e.clientX - lastX;
			lastX = e.clientX;
			angle += dx * 0.4;
			vel = dx * 0.4;
		};
		const up = () => (dragging = false);
		scene.addEventListener('pointerdown', down);
		scene.addEventListener('pointermove', move);
		scene.addEventListener('pointerup', up);
		scene.addEventListener('pointercancel', up);
		const stop = onFrameWhileVisible(scene, (t) => {
			if (still || dragging) return;
			vel += (0.18 - vel) * 0.03;
			angle += vel;
		});
		return () => {
			stop();
			removeEventListener('resize', sizes);
		};
	});
</script>

<section id="skills" class="wrap skills">
	<div class="cols">
		<div class="scene" bind:this={scene} aria-hidden="true">
			<div class="helix">
				{#each flat as k, i}
					{@const th = ((i * 41 + angle) * Math.PI) / 180}
					{@const z = Math.cos(th)}
					{@const d = (z + 1) / 2}
					<span
						class="tag"
						style="--h:{HUES[k.gi]}; z-index:{Math.round(d * 100)}; opacity:{0.18 + d * 0.82}; transform: translate3d({Math.sin(th) * radius}px, {(i - (flat.length - 1) / 2) * pitch}px, 0) scale({0.72 + d * 0.38})"
						>{k.s}</span
					>
				{/each}
			</div>
			<p class="drag mono">drag to spin</p>
		</div>

		<div class="list">
			<p class="eyebrow" data-n="04">Skills</p>
			<h2 class="display">The <em>toolbox.</em></h2>
			{#each skills as g, gi}
				<div class="row" use:reveal={gi * 70}>
					<span class="mono g" style="--h:{HUES[gi]}">{g.group}</span>
					<span class="items">{g.items.join(' · ')}</span>
				</div>
			{/each}
		</div>
	</div>
</section>

<style>
	.skills {
		padding: 6rem 0 8rem;
	}
	.cols {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 3rem;
		align-items: center;
	}
	.scene {
		height: 620px;
		display: grid;
		place-items: center;
		cursor: grab;
		touch-action: pan-y;
		position: relative;
		user-select: none;
	}
	.scene:active {
		cursor: grabbing;
	}
	.helix {
		position: relative;
		width: 0;
		height: 0;
	}
	.tag {
		position: absolute;
		left: 0;
		top: 0;
		translate: -50% -50%;
		white-space: nowrap;
		font: 500 0.9rem var(--body);
		padding: 0.45rem 0.85rem;
		border-radius: 999px;
		border: 1px solid hsl(var(--h) 80% 70% / 0.4);
		background: linear-gradient(140deg, hsl(var(--h) 80% 60% / 0.22), rgba(255, 255, 255, 0.03));
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.2);
		color: var(--text);
	}
	.drag {
		position: absolute;
		bottom: -1.2rem;
		color: var(--faint);
	}
	h2 {
		font-size: clamp(2.4rem, 5vw, 4.4rem);
		margin: 1.4rem 0 2rem;
	}
	.row {
		display: grid;
		grid-template-columns: 9.5rem 1fr;
		gap: 1rem;
		padding: 1rem 0;
		border-top: 1px solid var(--line);
	}
	.g {
		color: hsl(var(--h) 85% 68%);
		text-transform: uppercase;
		letter-spacing: 0.1em;
		font-size: 0.72rem;
		padding-top: 0.2rem;
	}
	.items {
		color: #cfcac2;
	}
	@media (max-width: 860px) {
		.cols { grid-template-columns: 1fr; gap: 0; }
		.scene { height: 420px; order: 2; }
		.row { grid-template-columns: 1fr; gap: 0.2rem; }
		.skills { padding: 4rem 0; }
	}
</style>
