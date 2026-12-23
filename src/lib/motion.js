// Small motion helpers shared by the sections.

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
/** maps v from [a,b] to [0,1], clamped */
export const range = (v, a, b) => clamp((v - a) / (b - a));
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);

export const reducedMotion = () =>
	typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Progress (0→1) of a tall section while its sticky child is pinned.
 * @param {HTMLElement} el
 */
export function stickyProgress(el) {
	const r = el.getBoundingClientRect();
	const span = r.height - innerHeight;
	return span <= 0 ? 0 : clamp(-r.top / span);
}

/**
 * Runs `fn` every animation frame while the element is near the viewport.
 * @param {HTMLElement} el
 * @param {(t:number)=>void} fn
 */
export function onFrameWhileVisible(el, fn) {
	let raf = 0;
	let visible = false;
	const loop = (t) => {
		fn(t);
		if (visible) raf = requestAnimationFrame(loop);
	};
	const io = new IntersectionObserver(
		([e]) => {
			const was = visible;
			visible = e.isIntersecting;
			if (visible && !was) raf = requestAnimationFrame(loop);
			if (!visible) cancelAnimationFrame(raf);
		},
		{ rootMargin: '200px 0px' }
	);
	io.observe(el);
	return () => {
		io.disconnect();
		cancelAnimationFrame(raf);
	};
}

/**
 * Svelte action: glass tilt + moving specular highlight.
 * @param {HTMLElement} node
 * @param {{max?:number}} [opts]
 */
export function tilt(node, opts = {}) {
	const max = opts.max ?? 7;
	if (reducedMotion() || matchMedia('(hover: none)').matches) return {};
	node.style.transition = 'transform .6s cubic-bezier(.2,.7,.1,1)';
	const move = (e) => {
		const r = node.getBoundingClientRect();
		const x = (e.clientX - r.left) / r.width;
		const y = (e.clientY - r.top) / r.height;
		node.style.setProperty('--mx', `${x * 100}%`);
		node.style.setProperty('--my', `${y * 100}%`);
		node.style.transition = 'transform .15s linear';
		node.style.transform = `perspective(900px) rotateX(${(0.5 - y) * max}deg) rotateY(${(x - 0.5) * max}deg) translateZ(0)`;
	};
	const leave = () => {
		node.style.transition = 'transform .7s cubic-bezier(.2,.7,.1,1)';
		node.style.transform = '';
	};
	node.addEventListener('pointermove', move);
	node.addEventListener('pointerleave', leave);
	return {
		destroy() {
			node.removeEventListener('pointermove', move);
			node.removeEventListener('pointerleave', leave);
		}
	};
}

/**
 * Svelte action: fade/raise in once when scrolled into view.
 * @param {HTMLElement} node
 * @param {number} [delay]
 */
export function reveal(node, delay = 0) {
	node.classList.add('rv');
	node.style.transitionDelay = `${delay}ms`;
	const io = new IntersectionObserver(
		(entries) => {
			if (entries.some((e) => e.isIntersecting)) {
				node.classList.add('in');
				io.disconnect();
			}
		},
		{ threshold: 0.15 }
	);
	io.observe(node);
	return { destroy: () => io.disconnect() };
}
