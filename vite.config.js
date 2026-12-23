import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			// Static build: `npm run build` → ./build, deploy anywhere (Vercel, Netlify, GitHub Pages)
			adapter: adapter(),
			appDir: 'app',
			// resume.pdf lives in /static — don't fail the build before you've added it
			prerender: {
				handleHttpError: ({ path, message }) => { if (path.endsWith('.pdf')) return console.warn(message); throw new Error(message); },
				// /story/#candles and friends are read by the story itself, not by element ids
				handleMissingId: ({ path, message }) => { if (path.startsWith('/story')) return; throw new Error(message); }
			}
		})
	]
});
