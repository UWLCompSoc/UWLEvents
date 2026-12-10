// Vercel serves build/404.html, with a 404 status, for any address that isn't a page of the app.
// It's the same app shell, so people see the app's own "We couldn't find that page" screen.
// Link previews (WhatsApp, LinkedIn, Slack) need an absolute og:image address, so when the site's address is
// known at build time (PUBLIC_SITE_URL, or Vercel's own VERCEL_PROJECT_PRODUCTION_URL) it is written in here.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const file = (name) => fileURLToPath(new URL(`../build/${name}`, import.meta.url));
const raw = process.env.PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '');
let site = '';
try { site = raw ? new URL(raw).origin : ''; } catch { site = ''; }

let html = await readFile(file('index.html'), 'utf8');
if (site) {
	html = html.replace('content="/og-default.png"', `content="${site}/og-default.png"`);
	await writeFile(file('index.html'), html);
	console.log(`Link preview image set to ${site}/og-default.png.`);
}
await writeFile(file('404.html'), html);
console.log('Copied index.html to 404.html.');
