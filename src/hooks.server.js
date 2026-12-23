/**
 * Runs while the pages are prerendered: puts the two fonts seen first into the <head>, so the
 * browser fetches them right away instead of after the stylesheet.
 * @type {import('@sveltejs/kit/hooks').Handle}
 */
export const handle = ({ event, resolve }) =>
	resolve(event, {
		preload: ({ type, path }) =>
			type === 'js' ||
			type === 'css' ||
			(type === 'font' && /(fraunces-latin-full-normal|hanken-grotesk-latin-400-normal)[^/]*\.woff2$/.test(path))
	});
