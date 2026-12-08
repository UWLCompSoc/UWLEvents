import { env } from '$env/dynamic/public';

export type OrganisationMode = 'society' | 'university';

export const organisationMode: OrganisationMode = env.PUBLIC_ORGANISATION_MODE === 'university' ? 'university' : 'society';
export const organisationName = env.PUBLIC_ORGANISATION_NAME || (organisationMode === 'university' ? 'University of West London' : 'Computing Society');
export const eventScopeName = env.PUBLIC_EVENT_SCOPE_NAME || 'University of West London';
export const platformName = env.PUBLIC_PLATFORM_NAME || (organisationMode === 'university' ? 'UWL Events' : 'Events at UWL');
export const brandLogoUrl = env.PUBLIC_BRAND_LOGO_URL || '';
export const isUniversityMode = organisationMode === 'university';

export function initials(name = organisationName) {
	return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'E';
}
