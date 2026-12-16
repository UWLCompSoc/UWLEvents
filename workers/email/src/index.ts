interface Env {
	SUPABASE_URL: string;
	SUPABASE_SERVICE_ROLE_KEY: string;
	EMAIL_SENDER: string;
	EMAIL_TENANT_ID: string;
	EMAIL_CLIENT_ID: string;
	EMAIL_CLIENT_SECRET: string;
	EMAIL_PROVIDER?: string;
	RESEND_API_KEY?: string;
	EMAIL_WORKER_TOKEN: string;
	PUBLIC_SITE_URL: string;
	EMAIL_ORGANISATION_NAME?: string;
	EMAIL_DAILY_RECIPIENT_LIMIT?: string;
	EMAIL_BATCH_SIZE?: string;
}

interface MailItem {
	id: string;
	recipient_email: string;
	message_type: 'registration_status' | 'event_announcement' | 'judge_invitation' | 'results_published' | 'question_answered' | 'partner_enquiry';
	payload: Record<string, string | number | null>;
	attempts: number;
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
	status,
	headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
});

function escapeHtml(value: string) {
	return value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
}

const ordinal = (n: number) => {
	const s = ['th', 'st', 'nd', 'rd'], v = n % 100;
	return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

function message(item: MailItem, env: Env) {
	const p = Object.fromEntries(Object.entries(item.payload).map(([k, v]) => [k, v == null ? '' : String(v)])) as Record<string, string>;
	const site = env.PUBLIC_SITE_URL.replace(/\/$/, '');
	const organisation = env.EMAIL_ORGANISATION_NAME || 'Computing Society Events';
	const name = p.recipient_name || 'there';
	const event = p.event_title || 'your event';
	const eventUrl = `${env.PUBLIC_SITE_URL.replace(/\/$/, '')}/events/${encodeURIComponent(p.event_slug || '')}`;
	if (item.message_type === 'judge_invitation' && p.invite_token) {
		// 42_studio_roles.sql: judges and lecturers get a one-click link (once, within 14 days).
		const lecturer = p.role === 'lecturer';
		const acceptUrl = `${site}/invite/${encodeURIComponent(p.invite_token)}`;
		const when = p.event_starts_at ? new Date(p.event_starts_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/London' }) : '';
		const what = lecturer ? `view ${event} in Studio (read-only: teams, submissions, judging progress and results)` : `judge ${event}`;
		return {
			subject: lecturer ? `Studio access: ${event}` : `Judge invitation: ${event}`,
			text: `Hello,\n\nYou have been invited to ${what}.${when ? `\n${when}${p.event_venue ? `\n${p.event_venue}` : ''}` : ''}\n\nAccept with one click (you'll be asked to sign in first): ${acceptUrl}\n\nThe link works once, for 14 days. Event details: ${eventUrl}\n\n${organisation}`,
			html: `<p>Hello,</p><p>You have been invited to ${escapeHtml(what)}.</p>${when ? `<p>${escapeHtml(when)}${p.event_venue ? `<br>${escapeHtml(p.event_venue)}` : ''}</p>` : ''}<p><a href="${escapeHtml(acceptUrl)}">Accept the invitation</a></p><p>You'll be asked to sign in first. The link works once, for 14 days.</p><p><a href="${escapeHtml(eventUrl)}">View event details</a></p><p>${escapeHtml(organisation)}</p>`
		};
	}
	if (item.message_type === 'judge_invitation') {
		const workspace = p.event_id ? `/studio/judging/${encodeURIComponent(p.event_id)}` : '/studio/judging';
		const judgingUrl = `${env.PUBLIC_SITE_URL.replace(/\/$/, '')}/signin?next=${encodeURIComponent(workspace)}`;
		const when = p.event_starts_at ? new Date(p.event_starts_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/London' }) : '';
		const venue = p.event_venue ? `\n${p.event_venue}` : '';
		return {
			subject: `Judge invitation: ${event}`,
			text: `Hello,\n\nYou have been invited to judge ${event}.${when ? `\n${when}${venue}` : ''}\n\nAccept the invitation and sign in with this email address to access the event scorecards: ${judgingUrl}\n\nYour judging access is added when you sign in with this invited email address. Event details: ${eventUrl}\n\n${organisation}`,
			html: `<p>Hello,</p><p>You have been invited to judge <strong>${escapeHtml(event)}</strong>.</p>${when ? `<p>${escapeHtml(when)}${venue ? `<br>${escapeHtml(p.event_venue)}` : ''}</p>` : ''}<p><a href="${escapeHtml(judgingUrl)}">Accept invitation and sign in to judge</a></p><p>Sign in using this invited email address. Your judging access is added after you verify it.</p><p><a href="${escapeHtml(eventUrl)}">View event details</a></p><p>${escapeHtml(organisation)}</p>`
		};
	}
	if (item.message_type === 'results_published') {
		const homeUrl = `${site}/events/${encodeURIComponent(p.event_slug || '')}/home#result`;
		const team = p.team_name || 'your team';
		const placement = Number(p.placement) || 0;
		const line = p.outcome === 'winner'
			? `Congratulations: ${team} ${placement ? `placed ${ordinal(placement)}` : 'is a winner'} at ${event}.`
			: p.outcome === 'shortlisted'
				? `Well done: ${team} was shortlisted at ${event}.`
				: `Results for ${event} are now published. ${team} wasn't placed this time, but every project was read and scored by the judges.`;
		return {
			subject: `Results are out: ${event}`,
			text: `Hello ${name},

${line}

See your full result and the judges' feedback on your hackathon home: ${homeUrl}

Thank you for taking part.

${organisation}`,
			html: `<p>Hello ${escapeHtml(name)},</p><p>${escapeHtml(line)}</p><p><a href="${escapeHtml(homeUrl)}">See your result and the judges' feedback</a></p><p>Thank you for taking part.</p><p>${escapeHtml(organisation)}</p>`
		};
	}
	if (item.message_type === 'question_answered') {
		const from = p.contact_name || 'The organiser';
		return {
			subject: `Your question about ${event}`,
			text: `Hello ${name},

${from} answered your question.

You asked:
${p.question || ''}

Answer:
${p.answer || ''}

${eventUrl}

${organisation}`,
			html: `<p>Hello ${escapeHtml(name)},</p><p>${escapeHtml(from)} answered your question about <strong>${escapeHtml(event)}</strong>.</p><p style="color:#5a6573">You asked:<br>${escapeHtml(p.question || '').replace(/\n/g, '<br>')}</p><p>${escapeHtml(p.answer || '').replace(/\n/g, '<br>')}</p><p><a href="${escapeHtml(eventUrl)}">View event</a></p><p>${escapeHtml(organisation)}</p>`
		};
	}
	if (item.message_type === 'partner_enquiry') {
		const interests: Record<string, string> = { sponsor: 'Backing an event', workshop: 'Running a workshop or talk', challenge: 'Setting a challenge', hiring: 'Meeting students to hire', other: 'Something else' };
		const what = interests[p.interest] || p.interest || '';
		const studio = `${site}/studio/enquiries`;
		return {
			subject: `Partner enquiry: ${p.organisation || 'new organisation'}`,
			text: `New partner enquiry

From: ${p.name} <${p.email}>
Organisation: ${p.organisation}
Interested in: ${what}

${p.message}

Reply to ${p.email}, then mark it as handled in Studio: ${studio}`,
			html: `<p><strong>New partner enquiry</strong></p><p>From: ${escapeHtml(p.name || '')} &lt;${escapeHtml(p.email || '')}&gt;<br>Organisation: ${escapeHtml(p.organisation || '')}<br>Interested in: ${escapeHtml(what)}</p><p>${escapeHtml(p.message || '').replace(/\n/g, '<br>')}</p><p>Reply to ${escapeHtml(p.email || '')}, then <a href="${escapeHtml(studio)}">mark it as handled in Studio</a>.</p>`
		};
	}
	if (item.message_type === 'event_announcement') {
		const body = p.body || '';
		return {
			subject: `Update: ${event}`,
			text: `Hello ${name},\n\n${body}\n\n${eventUrl}\n\n${organisation}`,
			html: `<p>Hello ${escapeHtml(name)},</p><p>${escapeHtml(body).replace(/\n/g, '<br>')}</p><p><a href="${escapeHtml(eventUrl)}">View event</a></p><p>${escapeHtml(organisation)}</p>`
		};
	}
	const labels: Record<string, string> = {
		approved: 'Your place is confirmed', pending: 'Your place is awaiting approval', waitlist: 'You are on the waitlist',
		declined: 'Your registration was not approved', cancelled: 'Your place has been cancelled'
	};
	const status = p.status || 'updated';
	const detail = labels[status] || 'Your registration has been updated';
	const when = p.event_starts_at ? new Date(p.event_starts_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/London' }) : '';
	const venue = p.event_venue ? `\n${p.event_venue}` : '';
	const text = `Hello ${name},\n\n${detail} for ${event}.${when ? `\n${when}${venue}` : ''}\n\n${eventUrl}\n\n${organisation}`;
	return {
		subject: `${detail}: ${event}`,
		text,
		html: `<p>Hello ${escapeHtml(name)},</p><p>${escapeHtml(detail)} for <strong>${escapeHtml(event)}</strong>.</p>${when ? `<p>${escapeHtml(when)}${venue ? `<br>${escapeHtml(p.event_venue)}` : ''}</p>` : ''}<p><a href="${escapeHtml(eventUrl)}">View event</a></p><p>${escapeHtml(organisation)}</p>`
	};
}

function supabaseHeaders(env: Env) {
	return { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' };
}

async function rpc<T>(env: Env, name: string, body: unknown): Promise<T> {
	const response = await fetch(`${env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/rpc/${name}`, {
		method: 'POST', headers: supabaseHeaders(env), body: JSON.stringify(body)
	});
	if (!response.ok) throw new Error(`Queue request failed (${response.status}).`);
	const text = await response.text();
	return (text ? JSON.parse(text) : undefined) as T;
}

function configured(env: Env) {
	const common = Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY && env.EMAIL_SENDER);
	return common && (env.EMAIL_PROVIDER === 'resend'
		? Boolean(env.RESEND_API_KEY)
		: Boolean(env.EMAIL_TENANT_ID && env.EMAIL_CLIENT_ID && env.EMAIL_CLIENT_SECRET));
}

async function graphToken(env: Env) {
	const response = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(env.EMAIL_TENANT_ID)}/oauth2/v2.0/token`, {
		method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
		body: new URLSearchParams({ client_id: env.EMAIL_CLIENT_ID, client_secret: env.EMAIL_CLIENT_SECRET, scope: 'https://graph.microsoft.com/.default', grant_type: 'client_credentials' })
	});
	if (!response.ok) throw new Error('Microsoft Graph authentication failed. Check the app registration and tenant consent.');
	const result = await response.json() as { access_token?: string };
	if (!result.access_token) throw new Error('Microsoft Graph did not return an access token.');
	return result.access_token;
}

async function send(item: MailItem, env: Env, token: string | null) {
	const content = message(item, env);
	if (env.EMAIL_PROVIDER === 'resend') {
		const response = await fetch('https://api.resend.com/emails', {
			method: 'POST',
			headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': item.id },
			body: JSON.stringify({ from: env.EMAIL_SENDER, to: [item.recipient_email], subject: content.subject, html: content.html, text: content.text })
		});
		if (!response.ok) throw new Error(`Resend send failed (${response.status}): ${(await response.text()).slice(0, 300)}`);
		return;
	}
	if (!token) throw new Error('Microsoft Graph token is missing.');
	const response = await fetch(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(env.EMAIL_SENDER)}/sendMail`, {
		method: 'POST',
		headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
		body: JSON.stringify({
			message: {
				subject: content.subject,
				body: { contentType: 'HTML', content: content.html },
				toRecipients: [{ emailAddress: { address: item.recipient_email } }]
			}, saveToSentItems: false
		})
	});
	if (!response.ok) throw new Error(`Microsoft Graph send failed (${response.status}): ${(await response.text()).slice(0, 300)}`);
}

async function drain(env: Env) {
	if (!configured(env)) throw new Error('Email Worker is not configured with its approved mailbox and secrets.');
	const dailyLimit = Math.max(1, Math.min(1000, Number(env.EMAIL_DAILY_RECIPIENT_LIMIT || 1000)));
	const batchSize = Math.max(1, Math.min(10, Number(env.EMAIL_BATCH_SIZE || 10)));
	const items = await rpc<MailItem[]>(env, 'claim_email_batch', { p_limit: batchSize, p_daily_limit: dailyLimit });
	if (!items.length) return { claimed: 0, sent: 0, failed: 0 };
	let token: string | null = null;
	let sent = 0;
	let failed = 0;
	for (const item of items) {
		try {
			if (env.EMAIL_PROVIDER !== 'resend') token ??= await graphToken(env);
			await send(item, env, token);
			await rpc(env, 'complete_email', { p_id: item.id, p_success: true, p_error: null });
			sent++;
		} catch (error) {
			const detail = error instanceof Error ? error.message : 'Unknown delivery error';
			try { await rpc(env, 'complete_email', { p_id: item.id, p_success: false, p_error: detail }); } catch { /* The claim lease recovers this row if Supabase is unavailable. */ }
			failed++;
			if (detail.includes('Graph authentication failed')) {
				for (const remaining of items.slice(items.indexOf(item) + 1)) {
					try { await rpc(env, 'complete_email', { p_id: remaining.id, p_success: false, p_error: detail }); } catch { /* lease recovery */ }
				}
				break;
			}
		}
	}
	return { claimed: items.length, sent, failed };
}

async function authorisedDrain(request: Request, env: Env) {
	if (!env.EMAIL_WORKER_TOKEN || request.headers.get('Authorization') !== `Bearer ${env.EMAIL_WORKER_TOKEN}`) return json({ error: 'Not found.' }, 404);
	try { return json(await drain(env)); }
	catch (error) {
		console.error('Email queue error', error instanceof Error ? error.message : 'unknown');
		return json({ error: 'Email queue could not be processed.' }, 503);
	}
}

export default {
	async fetch(request: Request, env: Env) {
		const url = new URL(request.url);
		if (request.method === 'POST' && url.pathname === '/drain') return authorisedDrain(request, env);
		if (request.method === 'GET' && url.pathname === '/health') return json({ ok: true, service: 'uwl-events-email' });
		return json({ error: 'Not found.' }, 404);
	},
	async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
		if (!configured(env)) return;
		ctx.waitUntil(drain(env).catch((error) => console.error('Scheduled email queue error', error instanceof Error ? error.message : 'unknown')));
	}
};
