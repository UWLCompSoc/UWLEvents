import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
export default {
	preprocess: vitePreprocess(),
	kit: {
		// A static single-page app: it runs on any free static host (Cloudflare Pages, Vercel, Netlify).
		adapter: adapter({ fallback: 'index.html' })
	}
};
