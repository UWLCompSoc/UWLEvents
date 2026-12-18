import { env } from '$env/dynamic/public';
import { HACKATHON } from './hackathon';

export type OrganisationMode = 'society' | 'university';

export const organisationMode: OrganisationMode = env.PUBLIC_ORGANISATION_MODE === 'university' ? 'university' : 'society';
export const organisationName = env.PUBLIC_ORGANISATION_NAME || (organisationMode === 'university' ? 'University of West London' : 'Computing Society');
export const eventScopeName = env.PUBLIC_EVENT_SCOPE_NAME || 'University of West London';
/** The site's name in titles and copy: the site is one hackathon's (lib/hackathon.ts). */
export const platformName = HACKATHON.name;
/** A tab title ending in the site name, without repeating it when the page is already named after the site ("HackUWL", not "HackUWL · HackUWL"). */
export const tabTitle = (...parts: string[]) => [...parts.filter((p) => p && p !== platformName), platformName].join(' · ');
/** Where people send privacy requests and questions. Set PUBLIC_CONTACT_EMAIL before launch. */
export const contactEmail = (env.PUBLIC_CONTACT_EMAIL || '').trim();
/** The address sign-in emails come from, shown on the sign-in page. Supabase's own sender unless custom SMTP is set up. */
export const authEmailFrom = (env.PUBLIC_AUTH_EMAIL_FROM || '').trim() || 'noreply@mail.app.supabase.io';
export const brandLogoUrl = env.PUBLIC_BRAND_LOGO_URL || '';
export const isUniversityMode = organisationMode === 'university';
/** Keep in step with EMAIL_DAILY_RECIPIENT_LIMIT in workers/email/wrangler.toml (the sender plan's daily cap). */
export const emailDailyLimit = Math.max(1, Number(env.PUBLIC_EMAIL_DAILY_LIMIT) || 100);

export function initials(name = organisationName) {
	return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'E';
}
