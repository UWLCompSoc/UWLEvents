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

export const supabase: SupabaseClient = createClient(
	configured ? url : 'https://placeholder.supabase.co',
	configured ? key : 'placeholder-key-placeholder-key',
	{ auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } }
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
