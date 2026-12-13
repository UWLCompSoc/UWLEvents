// Achievement badges: what each one is, how it's earned, and the signed-in person's earned list.
// Artwork: static/badges/<key>.svg. Earning rules are enforced in supabase/36_achievements.sql.
import * as api from '$lib/api';
import type { Achievement } from '$lib/types';

export type BadgeFamily = 'start' | 'hack' | 'security' | 'achieve';
export interface BadgeDef { key: string; name: string; family: BadgeFamily; rule: string; awarded?: boolean }

/** Glow colour for the unlock card, one per family (UWL palette). */
export const FAMILY_COLOUR: Record<BadgeFamily, string> = {
	start: '#0055A3',
	hack: '#73A8C8',
	security: '#652E43',
	achieve: '#73A8C8'
};
export const FAMILY_NAME: Record<BadgeFamily, string> = { start: 'Getting started', hack: 'Hacking', security: 'Security', achieve: 'Achievements' };

export const BADGES: BadgeDef[] = [
	{ key: 'first-event', name: 'First event', family: 'start', rule: 'Check in at your first event.' },
	{ key: 'early-bird', name: 'Early bird', family: 'start', rule: 'Register within 48 hours of an event opening for registration.' },
	{ key: 'founding-member', name: 'Founding member', family: 'start', rule: 'Create your account during the launch window.' },
	{ key: 'first-hack', name: 'First hack', family: 'hack', rule: 'Check in at your first hackathon.' },
	{ key: 'team-player', name: 'Team player', family: 'hack', rule: 'Join or form a team at an event.' },
	{ key: 'shipped-it', name: 'Shipped it', family: 'hack', rule: 'Submit a team project before the deadline.' },
	{ key: 'secure-by-design', name: 'Secure by design', family: 'security', rule: 'Awarded by organisers when your project passes the security check.', awarded: true },
	{ key: 'bug-hunter', name: 'Bug hunter', family: 'security', rule: 'Awarded by organisers for a real, responsibly reported security issue.', awarded: true },
	{ key: 'podium', name: 'Podium', family: 'achieve', rule: 'Place 1st to 3rd with your team in published results.' },
	{ key: 'on-a-roll', name: 'On a roll', family: 'achieve', rule: 'Check in at 3 events.' },
	{ key: 'explorer', name: 'Explorer', family: 'achieve', rule: 'Check in at events from 3 different hosts.' },
	{ key: 'helping-hand', name: 'Helping hand', family: 'achieve', rule: 'Judge or volunteer at check-in for an event.' }
];
export const AWARDABLE = BADGES.filter((b) => b.awarded);
const BY_KEY = new Map(BADGES.map((b) => [b.key, b]));
export const badge = (key: string): BadgeDef | undefined => BY_KEY.get(key);
export const badgeSrc = (key: string) => `/badges/${key}.svg`;

/** The signed-in person's badges. Loaded once and refreshed by the unlock watcher. */
export const mine = $state<{ list: Achievement[]; loaded: boolean; error: string }>({ list: [], loaded: false, error: '' });
let inflight: Promise<Achievement[]> | null = null;

export async function refreshMine(): Promise<Achievement[]> {
	if (inflight) return inflight;
	inflight = api
		.myAchievements()
		.then((rows) => {
			mine.list = rows;
			mine.loaded = true;
			mine.error = '';
			return rows;
		})
		.catch((e) => {
			mine.error = e instanceof Error ? e.message : String(e);
			return mine.list;
		})
		.finally(() => (inflight = null));
	return inflight;
}

export function resetMine() {
	mine.list = [];
	mine.loaded = false;
	mine.error = '';
}
