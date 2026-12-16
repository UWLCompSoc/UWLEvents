import { env } from '$env/dynamic/public';
import { HACKATHON } from './hackathon';

export type OrganisationMode = 'society' | 'university';

export const organisationMode: OrganisationMode = env.PUBLIC_ORGANISATION_MODE === 'university' ? 'university' : 'society';
export const organisationName = env.PUBLIC_ORGANISATION_NAME || (organisationMode === 'university' ? 'University of West London' : 'Computing Society');
export const eventScopeName = env.PUBLIC_EVENT_SCOPE_NAME || 'University of West London';
/**
 * Off (the default): the site is one hackathon's site (lib/hackathon.ts). Explore, Propose, Partners and the
 * leaderboard redirect home, and Studio hides "Create an event", Event ideas and Partner enquiries.
 * PUBLIC_MULTI_EVENT=true brings the multi-event platform back (also remove the redirects in vercel.json).
 */
export const multiEvent = env.PUBLIC_MULTI_EVENT === 'true';
/** The site's name in titles and copy: the hackathon's own name unless the multi-event platform is on. */
export const platformName = multiEvent ? env.PUBLIC_PLATFORM_NAME || 'Events at UWL' : HACKATHON.name;
/** A tab title ending in the site name, without repeating it when the page is already named after the site ("HackUWL", not "HackUWL · HackUWL"). */
export const tabTitle = (...parts: string[]) => [...parts.filter((p) => p && p !== platformName), platformName].join(' · ');
/** Where people send privacy requests and questions. Set PUBLIC_CONTACT_EMAIL before launch. */
export const contactEmail = (env.PUBLIC_CONTACT_EMAIL || '').trim();
/** Optional public page for the organisers, e.g. the society's Students' Union page. */
export const organisationUrl = (env.PUBLIC_ORGANISATION_URL || '').trim();
/** Footer contact link: email when set, otherwise the organisers' page, otherwise the enquiry form. */
export const contactLink = {
	href: contactEmail ? `mailto:${contactEmail}` : organisationUrl || '/partners#enquire',
	label: contactEmail ? 'Contact us' : organisationMode === 'university' ? 'Contact the events team' : `Contact the ${organisationName} committee`,
	external: !contactEmail && !!organisationUrl
};
/** The address sign-in emails come from, shown on the sign-in page. Supabase's own sender unless custom SMTP is set up. */
export const authEmailFrom = (env.PUBLIC_AUTH_EMAIL_FROM || '').trim() || 'noreply@mail.app.supabase.io';
export const brandLogoUrl = env.PUBLIC_BRAND_LOGO_URL || '';
export const isUniversityMode = organisationMode === 'university';
/** Keep in step with EMAIL_DAILY_RECIPIENT_LIMIT in workers/email/wrangler.toml (the sender plan's daily cap). */
export const emailDailyLimit = Math.max(1, Number(env.PUBLIC_EMAIL_DAILY_LIMIT) || 100);

export function initials(name = organisationName) {
	return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'E';
}
