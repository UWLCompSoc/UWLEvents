// Serves /events/<slug> with the event's own title, description and image in the HTML, so links shared on
// WhatsApp, LinkedIn, Teams, Slack or X show a proper preview. The page itself is still the normal app.
// Unknown or unpublished events get a 404 status (the app shows its "We couldn't find that event" page).
import { SLUG, config, escapeHtml, fetchWithTimeout, mediaUrl, origin, supabaseGet } from './_lib.js';

const html = (body, status, cache) => new Response(body, {
	status,
	headers: {
		'Content-Type': 'text/html; charset=utf-8',
		'Cache-Control': cache,
		'X-Content-Type-Options': 'nosniff'
	}
});

function describe(e) {
	const when = new Date(e.starts_at).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });
	const where = e.mode === 'online' ? 'Online' : String(e.venue || '').split(',')[0];
	const lead = e.summary || 'A free event';
	return `${lead} · ${when}${where ? ` · ${where}` : ''} · Free ticket`.slice(0, 280);
}

/** Put the event's details into the app's HTML shell. Exported for tests. */
export function inject(shell, e, cfg, site, slug) {
	const url = `${site}/events/${encodeURIComponent(slug)}`;
	const title = `${e.title} · ${cfg.platformName}`;
	const desc = describe(e);
	const image = e.banner_path ? mediaUrl(cfg, e.banner_path) : `${site}/og-default.png`;
	const tags = [
		`<link rel="canonical" href="${escapeHtml(url)}" />`,
		`<meta property="og:type" content="website" />`,
		`<meta property="og:site_name" content="${escapeHtml(cfg.platformName)}" />`,
		`<meta property="og:title" content="${escapeHtml(e.title)}" />`,
		`<meta property="og:description" content="${escapeHtml(desc)}" />`,
		`<meta property="og:url" content="${escapeHtml(url)}" />`,
		`<meta property="og:image" content="${escapeHtml(image)}" />`,
		`<meta property="og:image:alt" content="${escapeHtml(e.title)}" />`,
		`<meta name="twitter:card" content="summary_large_image" />`,
		`<meta name="twitter:title" content="${escapeHtml(e.title)}" />`,
		`<meta name="twitter:description" content="${escapeHtml(desc)}" />`,
		`<meta name="twitter:image" content="${escapeHtml(image)}" />`
	].join('\n\t\t');
	return shell
		.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`)
		.replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${escapeHtml(desc)}" />`)
		.replace(/<meta property="og:[^>]*>\s*/g, '')
		.replace(/<meta name="twitter:[^>]*>\s*/g, '')
		.replace('</head>', `\t${tags}\n\t</head>`);
}

export function notFound(shell) {
	return shell.replace('</head>', '\t<meta name="robots" content="noindex" />\n\t</head>');
}

export async function GET(request, deps = {}) {
	const fetchImpl = deps.fetch ?? fetch;
	const cfg = config(deps.env);
	const url = new URL(request.url);
	const slug = (url.searchParams.get('slug') || url.pathname.split('/')[2] || '').toLowerCase();
	const site = origin(request);

	let shell;
	try {
		const r = await fetchWithTimeout(`${site}/index.html`, { headers: { Accept: 'text/html' } }, 4000, fetchImpl);
		if (!r.ok) throw new Error(String(r.status));
		shell = await r.text();
	} catch {
		return html('<!doctype html><meta charset="utf-8"><title>Please refresh</title><p>Something went wrong loading this page. Please refresh.</p>', 503, 'no-store');
	}

	if (!SLUG.test(slug)) return html(notFound(shell), 404, 'public, max-age=0, s-maxage=300');
	try {
		const rows = await supabaseGet(cfg,
			`events?slug=eq.${encodeURIComponent(slug)}&status=eq.published&select=title,summary,banner_path,starts_at,mode,venue&limit=1`, fetchImpl);
		const e = Array.isArray(rows) ? rows[0] : null;
		if (!e) return html(notFound(shell), 404, 'public, max-age=0, s-maxage=60');
		return html(inject(shell, e, cfg, site, slug), 200, 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400');
	} catch {
		// The database is unreachable or slow: serve the plain app so the page still works.
		return html(shell, 200, 'public, max-age=0, s-maxage=30');
	}
}
