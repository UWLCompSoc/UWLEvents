// /sitemap.xml: the public pages plus every published event and recap.
import { config, escapeXml, origin, supabaseGet } from './_lib.js';

const STATIC = ['/', '/explore', '/leaderboard', '/partners', '/privacy', '/code-of-conduct'];

export function build(site, events) {
	const now = new Date();
	const url = (loc, lastmod, priority) =>
		`\t<url><loc>${escapeXml(site + loc)}</loc>${lastmod ? `<lastmod>${new Date(lastmod).toISOString().slice(0, 10)}</lastmod>` : ''}${priority ? `<priority>${priority}</priority>` : ''}</url>`;
	const lines = STATIC.map((p) => url(p, null, p === '/' ? '1.0' : '0.6'));
	for (const e of events) {
		const upcoming = Date.parse(e.ends_at) > now.getTime();
		lines.push(url(`/events/${encodeURIComponent(e.slug)}`, e.updated_at, upcoming ? '0.9' : '0.5'));
	}
	return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${lines.join('\n')}\n</urlset>\n`;
}

export async function GET(request, deps = {}) {
	const cfg = config(deps.env);
	let events = [];
	try {
		const rows = await supabaseGet(cfg, 'events?status=eq.published&select=slug,updated_at,ends_at&order=starts_at.desc&limit=1000', deps.fetch ?? fetch);
		if (Array.isArray(rows)) events = rows.filter((e) => typeof e.slug === 'string');
	} catch { /* still list the static pages */ }
	return new Response(build(origin(request), events), {
		headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400' }
	});
}
