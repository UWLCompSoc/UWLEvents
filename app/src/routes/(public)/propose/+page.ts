import { multiEventOnly } from '$lib/singleEvent';

// Hidden in single-event mode (see lib/siteConfig.ts). vercel.json redirects it on the server too.
export const load = multiEventOnly;
