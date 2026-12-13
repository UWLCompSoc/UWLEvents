import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const staticWorker = fileURLToPath(new URL('../static/service-worker.js', import.meta.url));
const workerOut = fileURLToPath(new URL('../build/service-worker.js', import.meta.url));
const immutableDir = fileURLToPath(new URL('../build/_app/immutable/', import.meta.url));

async function walk(dir) {
	const files = [];
	for (const entry of await readdir(dir, { withFileTypes: true })) {
		const full = join(dir, entry.name);
		if (entry.isDirectory()) files.push(...await walk(full));
		else files.push(full);
	}
	return files;
}

const immutableFiles = await walk(immutableDir);
const urls = [
	'/',
	'/_app/env.js',
	'/offline.html',
	'/manifest.webmanifest',
	'/brand/uwl-mark.svg',
	'/icons/icon-192.png',
	...immutableFiles.map((file) => `/_app/immutable/${relative(immutableDir, file).split(sep).join('/')}`)
].sort();
const version = createHash('sha256').update(urls.join('\n')).digest('hex').slice(0, 12);
const source = await readFile(staticWorker, 'utf8');
const precache = `const CACHE_NAME = 'uwl-events-shell-${version}';\nconst PRECACHE_URLS = ${JSON.stringify(urls)};`;
if (!source.includes('/* __UWL_PWA_BUILD_INJECT__ */')) throw new Error('Service worker build marker is missing');
await writeFile(workerOut, source.replace('/* __UWL_PWA_BUILD_INJECT__ */\nconst CACHE_NAME = \'uwl-events-shell-v1\';\nconst PRECACHE_URLS = [\'/\',\'/offline.html\',\'/manifest.webmanifest\'];', precache));
console.log(`Generated service worker with ${urls.length} cached app resources.`);
