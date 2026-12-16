// Runs after the build.
// 1. Writes the page title, description and link-preview tags into build/index.html from src/lib/hackathon.ts,
//    so the one config file also drives what search engines and WhatsApp, LinkedIn or Slack previews show.
// 2. Makes og:image absolute (previews need a full address) using PUBLIC_SITE_URL, Vercel's own
//    VERCEL_PROJECT_PRODUCTION_URL, or the config's siteUrl.
// 3. Copies index.html to 404.html: Vercel serves it, with a 404 status, for any address that isn't a page of the
//    app. It's the same app shell, so people see the app's own "We couldn't find that page" screen.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { transformWithOxc } from 'vite';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const file = (name) => here(`../build/${name}`);

// hackathon.ts is plain data with no imports, so stripping its types is enough to load it here.
const src = await readFile(here('../src/lib/hackathon.ts'), 'utf8');
const { code } = await transformWithOxc(src, 'hackathon.ts');
const { HACKATHON: H } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);

const raw = process.env.PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '') || H.siteUrl || '';
let site = '';
try { site = raw ? new URL(raw).origin : ''; } catch { site = ''; }

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const name = process.env.PUBLIC_MULTI_EVENT === 'true' ? process.env.PUBLIC_PLATFORM_NAME || H.name : H.name;
const title = `${H.name}: ${H.tagline}`;
const set = (html, re, tag) => {
	if (!re.test(html)) throw new Error(`copy-404: couldn't find ${re} in index.html`);
	return html.replace(re, tag);
};

let html = await readFile(file('index.html'), 'utf8');
html = set(html, /<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
html = set(html, /<meta name="description"[^>]*>/, `<meta name="description" content="${esc(H.description)}" />`);
html = set(html, /<meta property="og:site_name"[^>]*>/, `<meta property="og:site_name" content="${esc(name)}" />`);
html = set(html, /<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(title)}" />`);
html = set(html, /<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(H.description)}" />`);
if (site) {
	html = html.replace('content="/og-default.png"', `content="${site}/og-default.png"`);
	html = html.replace(/(<meta property="og:image"[^>]*>)/, `$1\n\t\t<meta property="og:url" content="${site}/" />\n\t\t<meta property="og:image:alt" content="${esc(`${H.name}, ${H.datesLabel}`)}" />`);
	console.log(`Link preview image set to ${site}/og-default.png.`);
}
await writeFile(file('index.html'), html);
console.log(`Meta tags written from src/lib/hackathon.ts (${H.name}).`);
await writeFile(file('404.html'), html);
console.log('Copied index.html to 404.html.');
