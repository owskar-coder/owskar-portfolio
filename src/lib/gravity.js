// Gravity page: everything on screen drops to the floor and piles up.
// Works with transforms only, so the layout underneath never changes and "restore" is clean.

const SELECTOR =
	'[data-fall], nav, .glass, h2, h3, .eyebrow, .btn, .chip, .tag, p, .legend li, .row';

/** @type {{el:HTMLElement, y:number, vy:number, r:number, vr:number, target:number, rest:number, delay:number}[]} */
let bodies = [];
let raf = 0;

export function dropEverything() {
	const vh = innerHeight;
	const vw = innerWidth;
	/** @type {HTMLElement[]} */
	const all = [...document.querySelectorAll(SELECTOR)].filter((el) => {
		if (el.closest('.grav')) return false;
		const r = el.getBoundingClientRect();
		const cs = getComputedStyle(el);
		return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < vh && cs.visibility !== 'hidden' && cs.opacity !== '0';
	});
	// keep only the outermost matches so pieces fall as units
	const picked = all.filter((el) => !all.some((o) => o !== el && o.contains(el)));

	// a coarse height-map so things stack instead of sinking through each other
	const COL = 8;
	const floor = new Float32Array(Math.ceil(vw / COL) + 1);
	const items = picked
		.map((el) => ({ el, r: el.getBoundingClientRect() }))
		.sort((a, b) => b.r.bottom - a.r.bottom);

	bodies = items.map(({ el, r }) => {
		const c0 = Math.max(0, Math.floor(r.left / COL));
		const c1 = Math.min(floor.length - 1, Math.ceil(r.right / COL));
		let h = 0;
		for (let c = c0; c <= c1; c++) h = Math.max(h, floor[c]);
		const pile = Math.min(r.height, 60); // let things overlap a little — looks like a real heap
		for (let c = c0; c <= c1; c++) floor[c] = h + pile;
		const target = Math.max(0, vh - h - r.bottom);
		el.style.transition = 'none';
		el.style.willChange = 'transform';
		return {
			el,
			y: 0,
			vy: -2 - Math.random() * 3,
			r: 0,
			vr: (Math.random() - 0.5) * 3,
			target,
			rest: (Math.random() - 0.5) * 10,
			delay: Math.random() * 18
		};
	});

	document.documentElement.style.overflow = 'hidden';
	cancelAnimationFrame(raf);
	let frame = 0;
	const step = () => {
		frame++;
		let moving = false;
		for (const b of bodies) {
			if (frame < b.delay) {
				moving = true;
				continue;
			}
			b.vy += 0.9;
			b.y += b.vy;
			if (b.y >= b.target) {
				b.y = b.target;
				b.vy *= -0.32;
				b.vr *= 0.5;
				if (Math.abs(b.vy) < 1) b.vy = 0;
			}
			b.r += b.vr;
			b.r += (b.rest - b.r) * (b.y >= b.target - 1 ? 0.15 : 0.01);
			if (b.vy !== 0 || Math.abs(b.rest - b.r) > 0.1) moving = true;
			b.el.style.transform = `translateY(${b.y}px) rotate(${b.r}deg)`;
		}
		if (moving) raf = requestAnimationFrame(step);
	};
	raf = requestAnimationFrame(step);
}

export function restore() {
	cancelAnimationFrame(raf);
	for (const b of bodies) {
		b.el.style.transition = 'transform .9s cubic-bezier(.2,.8,.2,1.15)';
		b.el.style.transform = '';
	}
	const done = bodies;
	setTimeout(() => {
		for (const b of done) {
			b.el.style.transition = '';
			b.el.style.willChange = '';
		}
	}, 950);
	bodies = [];
	document.documentElement.style.overflow = '';
}
