import { writeFile } from 'node:fs/promises';
import * as Ed25519Multikey from '@digitalbazaar/ed25519-multikey';

const controller = process.argv[2];
if (!controller || !/^https:\/\//.test(controller)) {
	console.error('Usage: npm run keygen -- https://your-worker.workers.dev/issuer');
	process.exit(1);
}

const pair = await Ed25519Multikey.generate({ controller });
const secret = await pair.export({ publicKey: true, secretKey: true, includeContext: true });
await writeFile(new URL('../badge-key.json', import.meta.url), JSON.stringify(secret, null, 2), { flag: 'wx', mode: 0o600 });
console.log(`Created ignored local key file: ${new URL('../badge-key.json', import.meta.url).pathname}`);
console.log('Keep this private key secret. Do not commit it or paste it into the app.');
