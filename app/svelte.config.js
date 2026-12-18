import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { loadEnv } from 'vite';

// The content security policy only allows this site, Supabase and the optional Workers configured in .env
// (or in Vercel's environment variables). SvelteKit adds hashes for its own inline start-up script.
const env = loadEnv(process.env.NODE_ENV === 'development' ? 'development' : 'production', process.cwd(), 'PUBLIC_');
const dev = process.env.NODE_ENV === 'development';
// In dev, a local Supabase on http://localhost is allowed too (`supabase start`, or the test fake).
const originOf = (u) => { try { return u && (/^https:\/\//.test(u) || (dev && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(u))) ? new URL(u).origin : ''; } catch { return ''; } };
const supabase = originOf(env.PUBLIC_SUPABASE_URL);
const sockets = supabase ? supabase.replace(/^http(s?):/, 'ws$1:') : '';
const workers = [originOf(env.PUBLIC_ICS_FEED_URL), originOf(env.PUBLIC_BADGE_WORKER_URL)].filter(Boolean);
const images = [supabase, originOf(env.PUBLIC_BRAND_LOGO_URL)].filter(Boolean);
// Without a Supabase URL at build time a strict connect-src would block every request, so fall back to any https/wss origin.
if (!supabase && process.env.NODE_ENV !== 'development') console.warn('[csp] PUBLIC_SUPABASE_URL is not set: connect-src falls back to https: and wss:');
// The project form checks a repository is public with GitHub's and GitLab's free, keyless APIs.
const repoChecks = ['https://api.github.com', 'https://gitlab.com'];
// "Finish your profile" offers a GitHub sign-in's own photo: shown, then copied into our storage.
const githubAvatars = 'https://avatars.githubusercontent.com';
images.push(githubAvatars);
const connect = supabase ? [supabase, sockets, ...workers, ...repoChecks, githubAvatars] : ['https:', 'wss:'];

/** @type {import('@sveltejs/kit').Config} */
export default {
	preprocess: vitePreprocess(),
	kit: {
		// A static single-page app: it runs on any free static host (Cloudflare Pages, Vercel, Netlify).
		adapter: adapter({ fallback: 'index.html' }),
		csp: {
			mode: 'hash',
			directives: {
				'default-src': ['self'],
				'script-src': ['self'],
				'style-src': ['self', 'unsafe-inline'],
				'img-src': ['self', 'data:', 'blob:', ...images],
				'font-src': ['self', 'data:'],
				'connect-src': ['self', ...connect],
				'media-src': ['self', 'blob:'],
				'worker-src': ['self', 'blob:'],
				'manifest-src': ['self'],
				// Judges watch YouTube demo videos inline, from the privacy-enhanced domain.
				'frame-src': ['https://www.youtube-nocookie.com'],
				'object-src': ['none'],
				'base-uri': ['self'],
				'form-action': ['self']
			}
		}
	}
};
