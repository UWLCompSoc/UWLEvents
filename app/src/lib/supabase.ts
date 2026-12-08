import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from '$env/dynamic/public';

const url = env.PUBLIC_SUPABASE_URL ?? '';
const key = env.PUBLIC_SUPABASE_ANON_KEY ?? '';
export const calendarFeedBase = (env.PUBLIC_ICS_FEED_URL ?? '').replace(/\/+$/, '');
export const badgeWorkerBase = (env.PUBLIC_BADGE_WORKER_URL ?? '').replace(/\/+$/, '');

/** False until .env has the Supabase URL and key. The app shows setup steps instead of failing. */
export const configured = /^https:\/\/.+/.test(url) && key.length > 20;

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
	return m;
}
