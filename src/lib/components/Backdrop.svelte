<!-- Slow-drifting light behind the glass, so the blur has something to bend. -->
<div class="bd" aria-hidden="true">
	<span class="a"></span>
	<span class="b"></span>
	<span class="c"></span>
</div>

<style>
	.bd {
		position: fixed;
		inset: 0;
		z-index: -1;
		overflow: hidden;
		background: var(--ink);
	}
	span {
		position: absolute;
		border-radius: 50%;
		filter: blur(90px);
		opacity: 0.5;
	}
	.a {
		width: 46vw;
		height: 46vw;
		left: -12vw;
		top: 20vh;
		background: #7a2a12;
		animation: drift 32s ease-in-out infinite alternate;
	}
	.b {
		width: 40vw;
		height: 40vw;
		right: -10vw;
		top: 60vh;
		background: #0f4a44;
		animation: drift 40s ease-in-out infinite alternate-reverse;
	}
	.c {
		width: 26vw;
		height: 26vw;
		left: 40vw;
		top: -10vh;
		background: #2a2722;
		animation: drift 28s ease-in-out infinite alternate;
	}
	@keyframes drift {
		to {
			transform: translate(10vw, -12vh) scale(1.2);
		}
	}
</style>
