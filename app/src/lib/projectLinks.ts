// Project links: the repository rule the database enforces (44), a public-repo check, and YouTube embeds.

/** The same rule as supabase/44: an https GitHub or GitLab repository address. */
export const REPO_RE = /^https:\/\/(www\.)?(github\.com|gitlab\.com)\/[^/\s]+\/\S+$/i;
export const HTTPS_RE = /^https:\/\/\S+$/i;

/**
 * Can anyone open this repository without signing in? Asks GitHub's or GitLab's public API, with no key.
 * true: public. false: the API says it doesn't exist, which is what a private repo looks like from outside.
 * null: couldn't tell (rate limit, offline, another host), so don't warn.
 */
export async function repoIsPublic(url: string, fetcher: typeof fetch = fetch): Promise<boolean | null> {
	let api = '';
	const gh = url.match(/^https:\/\/(?:www\.)?github\.com\/([^/\s?#]+)\/([^/\s?#]+)/i);
	const gl = url.match(/^https:\/\/(?:www\.)?gitlab\.com\/([^?#\s]+)/i);
	if (gh) api = `https://api.github.com/repos/${gh[1]}/${gh[2].replace(/\.git$/i, '')}`;
	else if (gl) {
		// GitLab paths can have subgroups; anything after "/-/" is a page inside the project.
		const path = gl[1].split('/-/')[0].replace(/\/+$/, '').replace(/\.git$/i, '');
		if (!path.includes('/')) return null;
		api = `https://gitlab.com/api/v4/projects/${encodeURIComponent(path)}`;
	} else return null;
	try {
		const r = await fetcher(api, { headers: { Accept: 'application/json' }, credentials: 'omit', referrerPolicy: 'no-referrer' });
		if (r.ok) return true;
		if (r.status === 404) return false;
		return null;
	} catch {
		return null;
	}
}

/** The video id of a YouTube link (watch, youtu.be, shorts, live or embed), or null. */
export function youtubeId(url: string): string | null {
	let u: URL;
	try { u = new URL(url); } catch { return null; }
	const host = u.hostname.replace(/^(www|m)\./, '');
	let id: string | null = null;
	if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
	else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
		id = u.pathname === '/watch' ? u.searchParams.get('v') : (u.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1] ?? null);
	}
	return id && /^[\w-]{6,20}$/.test(id) ? id : null;
}

/** The privacy-enhanced embed address for a YouTube video. */
export const youtubeEmbed = (id: string) => `https://www.youtube-nocookie.com/embed/${id}?rel=0`;
