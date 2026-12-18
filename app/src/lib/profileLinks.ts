// Profile links: LinkedIn, GitHub, a personal website and X or Instagram.
// The same rules as the check constraints in supabase/45_profiles_and_judges.sql, so a bad link is caught
// in the form before the database refuses it.
import type { MemberCard, ProfileLinks } from './types';

export type LinkKey = keyof ProfileLinks;

export const LINKS: { key: LinkKey; label: string; placeholder: string; re: RegExp; problem: string }[] = [
	{
		key: 'linkedin_url', label: 'LinkedIn', placeholder: 'https://www.linkedin.com/in/your-name',
		re: /^https:\/\/([a-z0-9-]+\.)?linkedin\.com\/\S+$/i, problem: 'Use your LinkedIn address, starting https://www.linkedin.com/'
	},
	{
		key: 'github_url', label: 'GitHub', placeholder: 'https://github.com/your-username',
		re: /^https:\/\/(www\.)?github\.com\/[a-z0-9_.-]+\/?$/i, problem: 'Use your GitHub profile, like https://github.com/your-username'
	},
	{
		key: 'website_url', label: 'Personal website', placeholder: 'https://your-site.com',
		re: /^https:\/\/[^\s/]+\.\S+$/i, problem: 'Use a full https:// address'
	},
	{
		key: 'social_url', label: 'X or Instagram', placeholder: 'https://x.com/your-name',
		re: /^https:\/\/(www\.)?(x|twitter|instagram)\.com\/[a-z0-9_.]+\/?$/i, problem: 'Use your X or Instagram profile, like https://x.com/your-name'
	}
];

/** Adds https:// when someone types "github.com/me", and turns http:// into https://. */
export function tidyLink(v: string): string {
	const s = v.trim();
	if (!s) return '';
	if (/^http:\/\//i.test(s)) return 'https://' + s.slice(7);
	if (!/^[a-z]+:/i.test(s)) return 'https://' + s.replace(/^\/+/, '');
	return s;
}

/** A message for each link that won't be accepted. */
export function linkProblems(links: ProfileLinks): Partial<Record<LinkKey, string>> {
	const out: Partial<Record<LinkKey, string>> = {};
	for (const l of LINKS) {
		const v = links[l.key];
		if (v && (v.length > 200 || !l.re.test(v))) out[l.key] = l.problem;
	}
	return out;
}

export const emptyLinks = (): ProfileLinks => ({ linkedin_url: '', github_url: '', website_url: '', social_url: '' });
export const pickLinks = (p: Partial<ProfileLinks> | null | undefined): ProfileLinks => ({
	linkedin_url: p?.linkedin_url ?? '', github_url: p?.github_url ?? '', website_url: p?.website_url ?? '', social_url: p?.social_url ?? ''
});
/** The links someone filled in, in display order. */
export const filledLinks = (p: Partial<ProfileLinks>) =>
	LINKS.filter((l) => p[l.key]).map((l) => ({ ...l, href: p[l.key]!, label: l.key === 'social_url' ? (/instagram\.com/i.test(p[l.key]!) ? 'Instagram' : 'X') : l.label }));

/** Team members from the database: cards since 45, plain names before it. */
export function asMemberCards(list: unknown): MemberCard[] {
	if (!Array.isArray(list)) return [];
	return list.map((m, i) =>
		typeof m === 'string'
			? { user_id: `name-${i}`, full_name: m, headline: '', avatar_path: null, ...emptyLinks() }
			: { ...emptyLinks(), ...({ headline: '', avatar_path: null } as Partial<MemberCard>), ...(m as MemberCard) });
}
