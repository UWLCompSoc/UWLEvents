import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from '$env/dynamic/public';

const url = env.PUBLIC_SUPABASE_URL ?? '';
const key = env.PUBLIC_SUPABASE_ANON_KEY ?? '';
export const calendarFeedBase = (env.PUBLIC_ICS_FEED_URL ?? '').replace(/\/+$/, '');
export const badgeWorkerBase = (env.PUBLIC_BADGE_WORKER_URL ?? '').replace(/\/+$/, '');

/** False until .env has the Supabase URL and key. The app shows setup steps instead of failing. */
// In dev, a local Supabase (`supabase start`, or the test fake) on http://localhost is allowed too.
const localDev = import.meta.env.DEV && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(url);
export const configured = (/^https:\/\/.+/.test(url) || localDev) && key.length > 20;

/**
 * Studio's "View as" preview is read-only. While it is on, every request that could change data is refused here,
 * before it leaves the browser: inserts, updates, deletes, uploads and any RPC that isn't a known read. The buttons
 * are disabled too; this is the backstop. Nothing about real roles or RLS changes.
 */
export const writeGuard = { on: false };
export const PREVIEW_BLOCKED = 'Preview only: nothing is saved while you preview a role.';
const READ_RPC = /^(public_|my_|event_|can_|judge_event_|judge_next_pair$|judge_submission_tracks$|judging_|managed_events$|checkin_roster$|team_list$|team_match_optin_count$|season_leaderboard$|quest_leaderboard$|people_choice_tallies$|email_quota_today$|career_booths_|career_meetings_manage$|partner_enquiry_list$|preview_team_matches$|review_event_proposals$|studio_live_questions$)/;
export function isWriteRequest(method: string, href: string): boolean {
	const u = new URL(href, 'http://x');
	if (!/\/(rest|storage)\/v1\//.test(u.pathname)) return false; // sign-in and token refresh are not data writes
	if (method === 'GET' || method === 'HEAD') return false;
	const rpc = /\/rest\/v1\/rpc\/([a-z_0-9]+)/.exec(u.pathname)?.[1];
	return !(rpc && READ_RPC.test(rpc));
}
const guardedFetch: typeof fetch = (input, init) => {
	if (writeGuard.on) {
		const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
		const href = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
		if (isWriteRequest(method, href)) {
			return Promise.resolve(new Response(JSON.stringify({ message: PREVIEW_BLOCKED, code: 'preview' }), { status: 403, headers: { 'content-type': 'application/json' } }));
		}
	}
	return fetch(input, init);
};

export const supabase: SupabaseClient = createClient(
	configured ? url : 'https://placeholder.supabase.co',
	configured ? key : 'placeholder-key-placeholder-key',
	{ auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }, global: { fetch: guardedFetch } }
);

export const providers = (env.PUBLIC_AUTH_PROVIDERS ?? 'email,github,google')
	.split(',')
	.map((p) => p.trim().toLowerCase())
	.filter(Boolean);

/** Public URL for a file in the event-media bucket. */
export function mediaUrl(path: string | null | undefined): string | null {
	if (!path) return null;
	return supabase.storage.from('event-media').getPublicUrl(path).data.publicUrl;
}

/** Turn a Postgres or network error into a sentence a person can act on. */
export function errText(e: unknown): string {
	const m = (e as { message?: string })?.message ?? String(e);
	if (/Failed to fetch|NetworkError/i.test(m)) return 'No connection. Check your internet and try again.';
	if (/JWT|not authenticated/i.test(m)) return 'Your session has ended. Sign in again.';
	if (/events_deadline_in_event/.test(m)) return 'Submissions can’t close after the event ends. Move the submission deadline to the end time or earlier, then save again.';
	return m;
}

/**
 * The sign-in methods to show: those listed in PUBLIC_AUTH_PROVIDERS that are also switched on
 * in Supabase. This stops a button appearing for a provider that would only show an error.
 * Falls back to the configured list if Supabase can't be reached.
 */
let providerCache: Promise<string[]> | null = null;
export function enabledProviders(): Promise<string[]> {
	return (providerCache ??= loadProviders());
}
async function loadProviders(): Promise<string[]> {
	if (!configured) return [];
	try {
		const r = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } });
		if (!r.ok) return providers;
		const s = (await r.json()) as { external?: Record<string, boolean> };
		return providers.filter((p) => s.external?.[p] === true);
	} catch {
		return providers;
	}
}
