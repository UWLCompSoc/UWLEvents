import * as Ed25519Multikey from '@digitalbazaar/ed25519-multikey';
import { DataIntegrityProof } from '@digitalbazaar/data-integrity';
import { cryptosuite as eddsaRdfc2022 } from '@digitalbazaar/eddsa-rdfc-2022-cryptosuite';
import jsigs from 'jsonld-signatures';

interface Env {
	SUPABASE_URL: string;
	SUPABASE_ANON_KEY: string;
	SUPABASE_SERVICE_ROLE_KEY: string;
	PUBLIC_SITE_URL: string;
	BADGE_ISSUER_ID: string;
	BADGE_ISSUER_NAME?: string;
	BADGE_KEY_JSON: string;
}

interface AttendanceRow {
	event_id: string;
	event_title: string;
	event_type: string;
	starts_at: string;
	checked_in_at: string;
	skills: string[];
}

interface BadgeRow { id: string; user_id: string; event_id: string; credential: Record<string, any>; revoked_at: string | null }

const json = (body: unknown, status = 200, headers: HeadersInit = {}) => new Response(JSON.stringify(body), {
	status,
	headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers }
});
const fail = (status: number, message: string, headers: HeadersInit = {}) => json({ error: message }, status, headers);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function corsHeaders(request: Request, env: Env): HeadersInit {
	const origin = request.headers.get('Origin');
	const allowed = new Set([env.PUBLIC_SITE_URL.replace(/\/$/, ''), 'http://localhost:5173']);
	return origin && allowed.has(origin.replace(/\/$/, '')) ? {
		'Access-Control-Allow-Origin': origin,
		'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
		'Access-Control-Allow-Headers': 'Authorization, Content-Type',
		'Access-Control-Max-Age': '86400',
		'Vary': 'Origin'
	} : {};
}

function authorizedJson(request: Request, env: Env, body: unknown, status = 200) {
	return json(body, status, corsHeaders(request, env));
}

function accessToken(request: Request): string | null {
	const value = request.headers.get('Authorization') ?? '';
	return /^Bearer\s+\S+$/i.test(value) ? value.replace(/^Bearer\s+/i, '') : null;
}

function supabaseUrl(env: Env, path: string) {
	return `${env.SUPABASE_URL.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}

function headers(env: Env, key: string, bearer = key, extra: HeadersInit = {}): HeadersInit {
	return { apikey: key, Authorization: `Bearer ${bearer}`, ...extra };
}

async function serviceFetch(env: Env, path: string, init: RequestInit = {}) {
	return fetch(supabaseUrl(env, `rest/v1/${path}`), {
		...init,
		headers: headers(env, env.SUPABASE_SERVICE_ROLE_KEY, env.SUPABASE_SERVICE_ROLE_KEY, {
			...(init.body ? { 'Content-Type': 'application/json' } : {}), ...init.headers
		})
	});
}

async function sessionUser(env: Env, token: string) {
	const response = await fetch(supabaseUrl(env, 'auth/v1/user'), { headers: headers(env, env.SUPABASE_ANON_KEY, token) });
	if (!response.ok) return null;
	return await response.json() as { id: string; email?: string };
}

async function signedInRpc<T>(env: Env, token: string, name: string, args: Record<string, unknown>): Promise<T> {
	const response = await fetch(supabaseUrl(env, `rest/v1/rpc/${name}`), {
		method: 'POST',
		headers: headers(env, env.SUPABASE_ANON_KEY, token, { 'Content-Type': 'application/json' }),
		body: JSON.stringify(args)
	});
	if (!response.ok) throw new Error('Supabase could not confirm event attendance.');
	return await response.json() as T;
}

async function signedInProfile(env: Env, token: string, userId: string) {
	const query = new URLSearchParams({ select: 'full_name', id: `eq.${userId}`, limit: '1' });
	const response = await fetch(supabaseUrl(env, `rest/v1/profiles?${query}`), {
		headers: headers(env, env.SUPABASE_ANON_KEY, token)
	});
	if (!response.ok) throw new Error('Supabase could not return your profile.');
	const rows = await response.json() as { full_name: string }[];
	return rows[0] ?? null;
}

async function eventInfo(env: Env, token: string, id: string) {
	const query = new URLSearchParams({ select: 'id,slug,title,summary,type,starts_at,ends_at,skills,status', id: `eq.${id}`, status: 'eq.published', limit: '1' });
	const response = await fetch(supabaseUrl(env, `rest/v1/events?${query}`), {
		headers: headers(env, env.SUPABASE_ANON_KEY, token)
	});
	if (!response.ok) throw new Error('Could not load this published event.');
	const rows = await response.json() as { id: string; slug: string; title: string; summary: string; type: string; starts_at: string; ends_at: string; skills: string[]; status: string }[];
	return rows[0] ?? null;
}

async function issuerKey(env: Env) {
	const pair = await Ed25519Multikey.from(JSON.parse(env.BADGE_KEY_JSON));
	const publicKey = await pair.export({ publicKey: true, includeContext: true });
	return { pair, publicKey };
}

function issuerName(env: Env) { return env.BADGE_ISSUER_NAME || 'Computing Society Events'; }

async function issuerProfile(env: Env, publicKey: Record<string, unknown>) {
	return {
		'@context': [
			'https://www.w3.org/ns/did/v1',
			'https://w3id.org/security/multikey/v1',
			'https://purl.imsglobal.org/spec/ob/v3p0/context-3.0.3.json'
		],
		id: env.BADGE_ISSUER_ID,
		type: ['Profile'],
		name: issuerName(env),
		url: env.PUBLIC_SITE_URL,
		assertionMethod: [publicKey]
	};
}

async function documentLoader(env: Env, issuerDoc: Record<string, unknown>, publicKey: Record<string, unknown>) {
	const issuerId = env.BADGE_ISSUER_ID;
	const keyId = String(publicKey.id);
	const customDocs = new Map<string, unknown>([
		[issuerId, issuerDoc],
		[keyId, publicKey]
	]);
	const cache = new Map<string, Promise<unknown>>();
	const allowedContexts = new Set([
		'https://www.w3.org/ns/credentials/v2',
		'https://purl.imsglobal.org/spec/ob/v3p0/context-3.0.3.json',
		'https://w3id.org/security/data-integrity/v2',
		'https://www.w3.org/ns/did/v1',
		'https://w3id.org/security/multikey/v1'
	]);
	return async (url: string) => {
		if (customDocs.has(url)) return { contextUrl: null, documentUrl: url, document: customDocs.get(url) };
		if (!allowedContexts.has(url)) throw new Error('Credential refers to an unapproved JSON-LD context.');
		let loaded = cache.get(url);
		if (!loaded) {
			loaded = (async () => {
				const response = await fetch(url, { headers: { Accept: 'application/ld+json, application/json' } });
				if (!response.ok) throw new Error(`Could not load credential context: ${url}`);
				return response.json();
			})();
			cache.set(url, loaded);
		}
		return { contextUrl: null, documentUrl: url, document: await loaded };
	};
}

function hashUuid(bytes: Uint8Array) {
	const value = [...bytes.slice(0, 16)];
	value[6] = (value[6] & 0x0f) | 0x50;
	value[8] = (value[8] & 0x3f) | 0x80;
	const hex = value.map((b) => b.toString(16).padStart(2, '0')).join('');
	return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
}

async function recipientId(pair: { secretKeyMultibase?: string }, userId: string) {
	if (!pair.secretKeyMultibase) throw new Error('Badge signing key is missing its secret component.');
	const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pair.secretKeyMultibase), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
	const digest = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(userId)));
	return `urn:uuid:${hashUuid(digest)}`;
}

async function findBadge(env: Env, query: string): Promise<BadgeRow | null> {
	const response = await serviceFetch(env, `badge_credentials?${query}`);
	if (!response.ok) throw new Error('Credential storage is unavailable.');
	const rows = await response.json() as BadgeRow[];
	return rows[0] ?? null;
}

async function issueBadge(request: Request, env: Env) {
	const token = accessToken(request);
	if (!token) return fail(401, 'Sign in to issue an attendance badge.', corsHeaders(request, env));
	const user = await sessionUser(env, token);
	if (!user) return fail(401, 'Your sign-in session has expired. Sign in again.', corsHeaders(request, env));
	let input: { eventId?: string };
	try { input = await request.json() as { eventId?: string }; }
	catch { return fail(400, 'Send a valid JSON request.', corsHeaders(request, env)); }
	if (!input.eventId || !uuidPattern.test(input.eventId)) return fail(400, 'Choose a valid event.', corsHeaders(request, env));

	const [attendance, event, profile] = await Promise.all([
		signedInRpc<AttendanceRow[]>(env, token, 'my_skills_passport', {}),
		eventInfo(env, token, input.eventId),
		signedInProfile(env, token, user.id)
	]);
	const attended = attendance.find((row) => row.event_id === input.eventId);
	if (!event || !profile || !attended || Date.parse(event.ends_at) >= Date.now()) {
		return fail(403, 'An ended, published event you checked in to is required for an attendance badge.', corsHeaders(request, env));
	}

	const existing = await findBadge(env, `event_id=eq.${event.id}&user_id=eq.${user.id}&select=id,credential,revoked_at,user_id,event_id&limit=1`);
	if (existing?.revoked_at) return fail(410, 'This attendance badge was revoked by the event organiser.', corsHeaders(request, env));
	if (existing) return authorizedJson(request, env, { id: existing.id, credential: existing.credential, existing: true });

	const { pair, publicKey } = await issuerKey(env);
	const issuer = await issuerProfile(env, publicKey as Record<string, unknown>);
	const loadDocument = await documentLoader(env, issuer, publicKey as Record<string, unknown>);
	const badgeId = crypto.randomUUID();
	const credentialId = `${new URL(request.url).origin}/credentials/${badgeId}`;
	const achievementId = `${env.BADGE_ISSUER_ID.replace(/\/$/, '')}/achievements/event-attendance`;
	const issuedAt = new Date().toISOString();
	const credential = {
		'@context': [
			'https://www.w3.org/ns/credentials/v2',
			'https://purl.imsglobal.org/spec/ob/v3p0/context-3.0.3.json'
		],
		id: credentialId,
		type: ['VerifiableCredential', 'OpenBadgeCredential'],
		name: `Attendance: ${event.title}`,
		issuer,
		validFrom: issuedAt,
		credentialSubject: {
			id: await recipientId(pair, user.id),
			type: ['AchievementSubject'],
			name: profile.full_name || user.email || `${issuerName(env)} attendee`,
			achievement: {
				id: achievementId,
				type: ['Achievement'],
				name: `Attendance: ${event.title}`,
				description: `Recognises checked-in attendance at a ${issuerName(env)} activity. It does not certify mastery of the event skills.`,
				criteria: { narrative: 'The recipient held an approved event place and was checked in by an authorised event team member.' }
			},
			evidence: {
				id: `${env.PUBLIC_SITE_URL.replace(/\/$/, '')}/events/${event.slug}`,
				type: ['Evidence'],
				name: event.title,
				narrative: `Attendance recorded by ${issuerName(env)} on ${(Date.parse(attended.checked_in_at) ? new Date(attended.checked_in_at) : new Date(event.ends_at)).toISOString().slice(0,10)}.`
			}
		}
	};
	const suite = new DataIntegrityProof({ signer: pair.signer(), cryptosuite: eddsaRdfc2022 });
	const signed = await jsigs.sign(credential, { suite, purpose: new jsigs.purposes.AssertionProofPurpose(), documentLoader: loadDocument });
	const stored = await serviceFetch(env, 'badge_credentials', {
		method: 'POST',
		headers: { Prefer: 'return=representation' },
		body: JSON.stringify({ id: badgeId, event_id: event.id, user_id: user.id, credential: signed, issued_at: issuedAt })
	});
	if (!stored.ok) {
		const raced = await findBadge(env, `event_id=eq.${event.id}&user_id=eq.${user.id}&select=id,credential,revoked_at,user_id,event_id&limit=1`);
		if (raced && !raced.revoked_at) return authorizedJson(request, env, { id: raced.id, credential: raced.credential, existing: true });
		throw new Error('The signed badge could not be saved.');
	}
	return authorizedJson(request, env, { id: badgeId, credential: signed, existing: false });
}

async function getCredential(env: Env, id: string) {
	if (!uuidPattern.test(id)) return null;
	return findBadge(env, `id=eq.${id}&select=id,credential,revoked_at,user_id,event_id&limit=1`);
}

async function verifyCredential(request: Request, env: Env) {
	const text = await request.text();
	if (text.length > 200_000) return fail(413, 'Credential file is too large.', corsHeaders(request, env));
	let credential: Record<string, any>;
	try { credential = JSON.parse(text); }
	catch { return fail(400, 'Choose an Open Badge JSON file.', corsHeaders(request, env)); }
	if (!credential || !Array.isArray(credential.type) || !credential.type.includes('OpenBadgeCredential') || typeof credential.id !== 'string') {
		return authorizedJson(request, env, { valid: false, reason: 'This file is not an Open Badge credential.' }, 200);
	}
	const { pair, publicKey } = await issuerKey(env);
	const issuer = await issuerProfile(env, publicKey as Record<string, unknown>);
	const loadDocument = await documentLoader(env, issuer, publicKey as Record<string, unknown>);
	let signatureValid = false;
	try {
		const suite = new DataIntegrityProof({ verifier: pair.verifier(), cryptosuite: eddsaRdfc2022 });
		const result = await jsigs.verify(credential, { suite, purpose: new jsigs.purposes.AssertionProofPurpose(), documentLoader: loadDocument });
		signatureValid = result.verified === true;
	} catch { signatureValid = false; }
	if (!signatureValid || credential.issuer?.id !== env.BADGE_ISSUER_ID) {
		return authorizedJson(request, env, { valid: false, reason: 'The signature or issuer could not be verified.' });
	}
	const match = credential.id.match(/\/credentials\/([0-9a-f-]{36})$/i);
	const stored = match ? await getCredential(env, match[1]) : null;
	if (!stored) {
		return authorizedJson(request, env, { valid: false, reason: `This credential is not present in the ${issuerName(env)} issuer record.` });
	}
	if (stored.revoked_at) return authorizedJson(request, env, { valid: false, revoked: true, reason: 'This credential has been revoked by its holder or event organiser.' });
	return authorizedJson(request, env, { valid: true, revoked: false, credential });
}

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		const url = new URL(request.url);
		const cors = corsHeaders(request, env);
		if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
		if (request.method === 'GET' && url.pathname === '/health') return json({ ok: true, service: 'uwl-events-badges' }, 200, cors);
		try {
			if (request.method === 'GET' && url.pathname === '/issuer') {
				const { publicKey } = await issuerKey(env);
				return json(await issuerProfile(env, publicKey as Record<string, unknown>), 200, cors);
			}
			if (request.method === 'GET' && url.pathname.startsWith('/credentials/')) {
				const badge = await getCredential(env, url.pathname.split('/').pop() ?? '');
				if (!badge) return fail(404, 'Credential not found.', cors);
				if (badge.revoked_at) return fail(410, 'Credential revoked.', cors);
				return new Response(JSON.stringify(badge.credential), { headers: { ...cors, 'Content-Type': 'application/ld+json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
			}
			if (request.method === 'POST' && url.pathname === '/issue') return await issueBadge(request, env);
			if (request.method === 'POST' && url.pathname === '/verify') return await verifyCredential(request, env);
			return fail(404, 'Not found.', cors);
		} catch (error) {
			console.error('Badge Worker error', error instanceof Error ? error.message : 'unknown');
			return authorizedJson(request, env, { error: 'The badge service could not complete this request.' }, 500);
		}
	}
};
