import type { Outcome, PartnerTier, RequirementKey } from './types';

/** What a checkpoint can ask for, in the order organisers and teams see it. */
export const REQUIREMENTS: { key: RequirementKey; label: string; hint: string; kind: 'url' | 'text' | 'check' | 'auto' }[] = [
	{ key: 'description', label: 'Project description', hint: 'What you are building and why', kind: 'text' },
	{ key: 'repo_url', label: 'Code repository', hint: 'Link to GitHub, GitLab or similar', kind: 'url' },
	{ key: 'slides_url', label: 'Slides', hint: 'Link to your slides', kind: 'url' },
	{ key: 'video_url', label: 'Demo video', hint: 'Link to a short video', kind: 'url' },
	{ key: 'live_demo_url', label: 'Live demo', hint: 'Link people can try', kind: 'url' },
	{ key: 'files', label: 'Files', hint: 'Link to a shared folder (OneDrive, Google Drive or similar)', kind: 'url' },
	{ key: 'social_post_url', label: 'Social post', hint: 'Link to a post about your project', kind: 'url' },
	{ key: 'tracks_selected', label: 'Tracks chosen', hint: 'Your team leader chooses tracks below', kind: 'auto' },
	{ key: 'team_confirmed', label: 'Team confirmed', hint: 'Every member confirms they are in the team', kind: 'auto' },
	{ key: 'pitch_opt_in', label: 'Pitching', hint: 'Would your team like to pitch live?', kind: 'check' }
];
export const requirementLabel = (k: string) => REQUIREMENTS.find((r) => r.key === k)?.label ?? k;

export const TIERS: { key: PartnerTier; label: string }[] = [
	{ key: 'headline', label: 'Headline partner' },
	{ key: 'gold', label: 'Gold partner' },
	{ key: 'silver', label: 'Silver partner' },
	{ key: 'community', label: 'Community partner' },
	{ key: 'guest', label: 'Guest' }
];
export const tierLabel = (t: string) => TIERS.find((x) => x.key === t)?.label ?? t;

export const OUTCOMES: { key: Outcome; label: string }[] = [
	{ key: 'winner', label: 'Winner' },
	{ key: 'shortlisted', label: 'Shortlisted' },
	{ key: 'not_placed', label: 'Not placed' }
];
export const outcomeLabel = (o: Outcome, placement?: number | null) =>
	o === 'winner' ? (placement ? `${ordinal(placement)} place` : 'Winner') : o === 'shortlisted' ? 'Shortlisted' : 'Not placed';

export function ordinal(n: number) {
	const s = ['th', 'st', 'nd', 'rd'], v = n % 100;
	return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

/** Only allow web links that start with http(s), so nothing like javascript: is ever rendered as a link. */
export const safeUrl = (u: string | null | undefined) => (u && /^https?:\/\/\S+$/i.test(u) ? u : null);
