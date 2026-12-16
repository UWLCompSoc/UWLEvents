// Shared helpers for the Vercel functions in this folder. Files starting with "_" are not deployed as functions.
// Only the public Supabase URL and anon key are used here: row-level security decides what they can read.

export const SLUG = /^[a-z0-9][a-z0-9-]{0,119}$/;

export function config(env = process.env) {
	return {
		supabaseUrl: (env.PUBLIC_SUPABASE_URL || '').replace(/\/+$/, ''),
		anonKey: env.PUBLIC_SUPABASE_ANON_KEY || '',
		// Single-event mode (the default) always uses the hackathon's name, whatever PUBLIC_PLATFORM_NAME says.
		platformName: env.PUBLIC_MULTI_EVENT === 'true' ? env.PUBLIC_PLATFORM_NAME || 'Events at UWL' : 'HackUWL',
		scopeName: env.PUBLIC_EVENT_SCOPE_NAME || 'University of West London'
	};
}

export const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const escapeXml = escapeHtml;

/** fetch with a timeout, so a slow database never holds a page up. */
export async function fetchWithTimeout(url, init = {}, ms = 2500, fetchImpl = fetch) {
	const ctl = new AbortController();
	const t = setTimeout(() => ctl.abort(), ms);
	try { return await fetchImpl(url, { ...init, signal: ctl.signal }); }
	finally { clearTimeout(t); }
}

export async function supabaseGet(cfg, path, fetchImpl = fetch) {
	if (!/^https:\/\//.test(cfg.supabaseUrl) || !cfg.anonKey) throw new Error('Supabase is not configured');
	const r = await fetchWithTimeout(`${cfg.supabaseUrl}/rest/v1/${path}`, {
		headers: { apikey: cfg.anonKey, Authorization: `Bearer ${cfg.anonKey}`, Accept: 'application/json' }
	}, 2500, fetchImpl);
	if (!r.ok) throw new Error(`Supabase responded ${r.status}`);
	return r.json();
}

export const origin = (request) => {
	const u = new URL(request.url);
	return `${u.protocol}//${u.host}`;
};

export const mediaUrl = (cfg, path) =>
	path ? `${cfg.supabaseUrl}/storage/v1/object/public/event-media/${String(path).split('/').map(encodeURIComponent).join('/')}` : '';
