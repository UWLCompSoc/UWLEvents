import { redirect } from '@sveltejs/kit';
import { multiEvent } from './siteConfig';

/** Load function for pages that belong to the multi-event platform: home, unless PUBLIC_MULTI_EVENT=true. */
export function multiEventOnly() {
	if (!multiEvent) redirect(302, '/');
}
