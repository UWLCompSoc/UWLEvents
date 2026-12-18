import type { User } from '@supabase/supabase-js';
import { configured, supabase } from './supabase';
import type { Member, Profile } from './types';

export const auth = $state({
	ready: false,
	user: null as User | null,
	profile: null as Profile | null,
	roles: [] as Member[]
});

let started = false;
let loadingFor: string | null = null;
const offlineAuthKey = (id: string) => `uwl-offline-auth-${id}`;

async function load(user: User | null) {
	auth.user = user;
	if (!user) {
		if (typeof localStorage !== 'undefined') {
			for (const key of Object.keys(localStorage)) {
				if (key.startsWith('uwl-offline-auth-') || key.startsWith('uwl-offline-event-')) localStorage.removeItem(key);
			}
		}
		auth.profile = null;
		auth.roles = [];
		loadingFor = null;
		return;
	}
	if (loadingFor === user.id && auth.profile) return;
	loadingFor = user.id;
	const [p, r] = await Promise.all([
		supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
		supabase.from('members').select('id,user_id,role,host_id,event_id,host:hosts(name)').eq('user_id', user.id)
	]);
	if (loadingFor !== user.id) return;
	const key = offlineAuthKey(user.id);
	let cached: { profile: Profile | null; roles: Member[] } | null = null;
	try { cached = JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { /* ignore invalid local cache */ }
	if (!p.error && !r.error) {
		auth.profile = (p.data as Profile) ?? null;
		auth.roles = (r.data as unknown as Member[]) ?? [];
		const profile = auth.profile;
		localStorage.setItem(key, JSON.stringify({
			profile: profile ? { id: profile.id, full_name: profile.full_name } : null,
			roles: auth.roles
		}));
	} else {
		const fallbackProfile = cached?.profile as Pick<Profile, 'id' | 'full_name'> | null | undefined;
		// Offline: just enough to show a name. No headline key, so "Finish your profile" never shows offline.
		auth.profile = !p.error ? (p.data as Profile) ?? null : fallbackProfile ? ({
			id: fallbackProfile.id, email: null, full_name: fallbackProfile.full_name,
			university: '', course: '', year_of_study: '', skills: [], is_uwl: false,
			networking_opt_in: false, calendar_feed_token: null,
			event_email_opt_in: false,
			leaderboard_opt_in: false, passport_public_opt_in: false
		} as unknown as Profile) : null;
		auth.roles = !r.error ? (r.data as unknown as Member[]) ?? [] : cached?.roles ?? [];
	}
}

/** `beforeReady` runs before the session is read and before `auth.ready`, so page guards wait for it. */
export async function initAuth(beforeReady?: () => Promise<void>) {
	if (started || !configured) {
		auth.ready = true;
		return;
	}
	started = true;
	if (beforeReady) await beforeReady().catch(() => {});
	const { data } = await supabase.auth.getSession();
	await load(data.session?.user ?? null);
	auth.ready = true;
	supabase.auth.onAuthStateChange((event, session) => {
		// Supabase advises not to await other calls inside this callback.
		setTimeout(() => {
			if (event === 'SIGNED_OUT') loadingFor = null;
			load(session?.user ?? null);
		}, 0);
	});
}

export async function refreshProfile() {
	loadingFor = null;
	const user = (await supabase.auth.getSession()).data.session?.user ?? null;
	await load(user);
}

export async function signOut() {
	await supabase.auth.signOut();
}

// ---------- role helpers ----------
export const isAdmin = () => auth.roles.some((r) => r.role === 'admin');
// Studio is for people with a role: admins, organisers, judges, lecturers and check-in volunteers.
export const hasStudio = () => auth.roles.length > 0;
/** Organisers (or admins): can invite judges and lecturers from Team and roles. */
export const isOrganiser = () => auth.roles.some((r) => r.role === 'admin' || r.role === 'organiser' || r.role === 'student_organiser');
/** Judges with no other role see only Studio → Judging. */
export const isJudgeOnly = () => auth.roles.length > 0 && auth.roles.every((r) => r.role === 'judge');
/**
 * "Finish your profile" (45): a full name and "what you do" are needed before anything else. Only once the
 * database has the headline column, so a deploy that runs before migration 45 never locks anyone out.
 */
export const profileIncomplete = () => {
	const p = auth.profile;
	if (!auth.user || !p || !('headline' in p)) return false;
	return !p.full_name?.trim() || !p.headline?.trim();
};
/** Judges fill in a title and organisation before judging (45). */
export const isJudge = () => auth.roles.some((r) => r.role === 'judge');
export const needsJudgeProfile = () => {
	const p = auth.profile;
	return isJudge() && !!p && 'job_title' in p && (!p.job_title?.trim() || !p.organisation?.trim());
};
/** Hosts the person can create events for. Admins can use any host. */
export const myHostIds = () =>
	auth.roles.filter((r) => (r.role === 'organiser' || r.role === 'student_organiser') && r.host_id).map((r) => r.host_id!);
export const canPublishFor = (hostId: string) =>
	isAdmin() || auth.roles.some((r) => r.role === 'organiser' && r.host_id === hostId);
export const displayName = () =>
	auth.profile?.full_name || auth.user?.user_metadata?.full_name || auth.user?.email?.split('@')[0] || 'You';
export function roleSummary(): string {
	if (isAdmin()) return 'Admin · all events';
	const r = auth.roles[0];
	if (!r) return 'Independent event creator';
	const where = r.host?.name ?? 'one event';
	return { organiser: 'Organiser', student_organiser: 'Student organiser', checkin: 'Check-in', judge: 'Judge', lecturer: 'Lecturer (view only)', admin: 'Admin' }[r.role] + ' · ' + where;
}
