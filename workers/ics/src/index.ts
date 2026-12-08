interface Env {
	SUPABASE_URL: string;
	SUPABASE_ANON_KEY: string;
	PUBLIC_ORGANISATION_NAME?: string;
	PUBLIC_PLATFORM_NAME?: string;
}

interface EventRow {
	id: string;
	slug: string;
	title: string;
	summary: string;
	starts_at: string;
	ends_at: string;
	venue: string;
	mode: string;
	host?: { name: string } | null;
	host_name?: string;
}

const EVENT_FIELDS = 'id,slug,title,summary,starts_at,ends_at,venue,mode,host:hosts!events_host_id_fkey(name)';
const PAGE_SIZE = 1000;
const MAX_PAGES = 50;

function response(body: string, status: number, isPrivate = false): Response {
	return new Response(body, {
		status,
		headers: {
			'Content-Type': 'text/calendar; charset=utf-8',
			'Content-Disposition': 'inline; filename="community-events.ics"',
			'Cache-Control': isPrivate ? 'private, no-store' : 'public, max-age=300, s-maxage=300',
			'X-Content-Type-Options': 'nosniff'
		}
	});
}

function error(status: number, message: string): Response {
	return new Response(`${message}\n`, {
		status,
		headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
	});
}

async function supabaseFetch(env: Env, path: string, init: RequestInit = {}): Promise<Response> {
	const base = env.SUPABASE_URL.replace(/\/+$/, '');
	return fetch(`${base}/rest/v1/${path}`, {
		...init,
		headers: {
			apikey: env.SUPABASE_ANON_KEY,
			...(init.body ? { 'Content-Type': 'application/json' } : {}),
			...init.headers
		}
	});
}

async function publicEvents(env: Env, hostId?: string): Promise<EventRow[]> {
	const result: EventRow[] = [];
	for (let page = 0; page < MAX_PAGES; page++) {
		const query = new URLSearchParams({
			select: EVENT_FIELDS,
			status: 'eq.published',
			order: 'starts_at.asc',
			limit: String(PAGE_SIZE),
			offset: String(page * PAGE_SIZE)
		});
		if (hostId) query.set('or', `(host_id.eq.${hostId},cohost_id.eq.${hostId})`);
		const res = await supabaseFetch(env, `events?${query}`);
		if (!res.ok) throw new Error('Supabase could not return the public events.');
		const rows = await res.json() as EventRow[];
		if (!Array.isArray(rows)) throw new Error('Supabase returned an unexpected event list.');
		result.push(...rows);
		if (rows.length < PAGE_SIZE) return result;
	}
	throw new Error('The event list is larger than this feed can fetch in one request.');
}

async function ticketEvents(env: Env, token: string): Promise<EventRow[]> {
	const res = await supabaseFetch(env, 'rpc/user_calendar_events', {
		method: 'POST',
		body: JSON.stringify({ p_token: token })
	});
	if (!res.ok) throw new Error('Supabase could not return the ticket events.');
	const rows = await res.json() as EventRow[];
	if (!Array.isArray(rows)) throw new Error('Supabase returned an unexpected ticket list.');
	return rows;
}

function escapeText(value: string): string {
	return value
		.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
		.replace(/\\/g, '\\\\')
		.replace(/\r\n|\r|\n/g, '\\n')
		.replace(/,/g, '\\,')
		.replace(/;/g, '\\;');
}

function foldLine(line: string): string {
	let output = '';
	let part = '';
	let bytes = 0;
	for (const char of line) {
		const codepoint = char.codePointAt(0) ?? 0;
		const size = codepoint <= 0x7f ? 1 : codepoint <= 0x7ff ? 2 : codepoint <= 0xffff ? 3 : 4;
		if (bytes + size > (output ? 74 : 75)) {
			output += `${part}\r\n `;
			part = char;
			bytes = size;
		} else {
			part += char;
			bytes += size;
		}
	}
	return output + part;
}

function icalDate(value: string): string {
	return new Date(value).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function calendar(events: EventRow[], name: string, platformName: string): string {
	const lines = [
		'BEGIN:VCALENDAR',
		'VERSION:2.0',
		`PRODID:-//${platformName}//Calendar Feeds//EN`,
		'CALSCALE:GREGORIAN',
		'METHOD:PUBLISH',
		`X-WR-CALNAME:${escapeText(name)}`
	];
	for (const event of events) {
		const start = Date.parse(event.starts_at);
		const end = Date.parse(event.ends_at);
		if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
		const host = event.host_name || event.host?.name || 'Event organiser';
		const location = event.mode === 'online' ? 'Online' : event.venue || (event.mode === 'hybrid' ? 'Online and in person' : '');
		const description = [event.summary, `Hosted by: ${host}`].filter(Boolean).join('\n');
		lines.push(
			'BEGIN:VEVENT',
			`UID:${event.id}@events.uwl.ac.uk`,
			`DTSTAMP:${icalDate(new Date().toISOString())}`,
			`DTSTART:${icalDate(event.starts_at)}`,
			`DTEND:${icalDate(event.ends_at)}`,
			`SUMMARY:${escapeText(event.title)}`,
			`DESCRIPTION:${escapeText(description)}`,
			`LOCATION:${escapeText(location)}`,
			'STATUS:CONFIRMED',
			'TRANSP:OPAQUE',
			'END:VEVENT'
		);
	}
	lines.push('END:VCALENDAR');
	return lines.map(foldLine).join('\r\n') + '\r\n';
}

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		if (request.method !== 'GET' && request.method !== 'HEAD') return error(405, 'Use GET to request a calendar feed.');
		if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) return error(503, 'The calendar feed is not configured.');

		const path = new URL(request.url).pathname;
		let events: EventRow[];
		const organisation = env.PUBLIC_ORGANISATION_NAME || 'Computing Society';
		const platform = env.PUBLIC_PLATFORM_NAME || `${organisation} Events`;
		let name = platform;
		let privateFeed = false;
		try {
			if (path === '/feed/all.ics') {
				events = await publicEvents(env);
			} else {
				const host = /^\/feed\/host\/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\.ics$/i.exec(path);
				const user = /^\/feed\/user\/([a-f0-9]{64})\.ics$/i.exec(path);
				if (host) {
					events = await publicEvents(env, host[1].toLowerCase());
					name = `${organisation} events by host`;
				} else if (user) {
					events = await ticketEvents(env, user[1].toLowerCase());
					name = 'My event tickets';
					privateFeed = true;
				} else return error(404, 'Calendar feed not found.');
			}
			if (request.method === 'HEAD') return new Response(null, { status: 200, headers: response('', 200, privateFeed).headers });
			return response(calendar(events, name, platform), 200, privateFeed);
		} catch {
			return error(502, 'The calendar feed could not be loaded. Please try again later.');
		}
	}
};
