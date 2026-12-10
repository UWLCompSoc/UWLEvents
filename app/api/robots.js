// /robots.txt: public pages can be indexed; private areas can't. Points crawlers at the sitemap on this host.
import { origin } from './_lib.js';

export function GET(request) {
	const site = origin(request);
	const body = [
		'User-agent: *',
		'Allow: /',
		'Disallow: /studio',
		'Disallow: /my',
		'Disallow: /profile',
		'Disallow: /auth/',
		'Disallow: /signin',
		'Disallow: /live/',
		'Disallow: /passport/',
		'Disallow: /events/*/home',
		'',
		`Sitemap: ${site}/sitemap.xml`,
		''
	].join('\n');
	return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
