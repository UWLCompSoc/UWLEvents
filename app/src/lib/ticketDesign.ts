// The ticket (the Wallet design) and the image it saves as.
import qrcode from 'qrcode-generator';
import { isCompetition, typeColour, typeName } from '$lib/eventTypes';
import { fDate, fTime } from '$lib/format';
import { isUniversityMode } from '$lib/siteConfig';
import type { Ticket, UwlEvent } from '$lib/types';

export interface TicketField { label: string; value: string; sub: string }
export interface TicketInfo {
	short: string;
	title: string;
	cmd: string;
	name: string;
	about: string;
	dateShort: string;
	days: number;
	daysLabel: string;
	daysValue: string;
	when: TicketField;
	where: TicketField;
	access: TicketField;
	team: TicketField | null;
	pass: string;
	passNote: string;
	note: string;
	code: string;
	token: string;
	checkedIn: boolean;
	colour: string;
	mark: string;
}

const londonDay = (ts: string) => new Date(ts).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });

/** Calendar days the event touches, in UK time. */
export function dayCount(start: string, end: string): number {
	const a = Date.parse(londonDay(start));
	const b = Date.parse(londonDay(end));
	return Math.max(1, Math.round((b - a) / 864e5) + 1);
}

/** "15–16 Dec 2026", or "30 Nov – 2 Dec 2026" across months. */
function dateRange(start: string, end: string): string {
	const sameMonth = fDate(start, { month: 'short', year: 'numeric' }) === fDate(end, { month: 'short', year: 'numeric' });
	return sameMonth
		? `${fDate(start, { day: 'numeric' })}–${fDate(end, { day: 'numeric', month: 'short', year: 'numeric' })}`
		: `${fDate(start, { day: 'numeric', month: 'short' })} – ${fDate(end, { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

const words = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'];

export function ticketInfo(
	e: UwlEvent,
	name: string,
	ticket: Ticket,
	opts: { course?: string; year?: string; team?: string | null } = {}
): TicketInfo {
	const days = dayCount(e.starts_at, e.ends_at);
	const multi = days > 1;
	const short = e.title.replace(/\s+(19|20)\d{2}$/, '').trim() || e.title;
	const online = e.mode === 'online';
	const [place, ...rest] = (e.venue || '').split(',').map((s) => s.trim()).filter(Boolean);
	const competition = isCompetition(e.type);
	const dayList = multi ? (days === 2 ? 'Day 1 + Day 2' : `Days 1–${days}`) : '';
	const when: TicketField = multi
		? { label: 'When', value: dateRange(e.starts_at, e.ends_at), sub: dayList }
		: { label: 'When', value: fDate(e.starts_at, { weekday: 'short', day: 'numeric', month: 'long' }), sub: `${fTime(e.starts_at)}–${fTime(e.ends_at)}` };
	const where: TicketField = online
		? { label: 'Where', value: 'Online', sub: 'Join link on the event page' }
		: { label: 'Where', value: place || 'To be confirmed', sub: rest.join(', ') + (e.mode === 'hybrid' ? (rest.length ? ' · ' : '') + 'or online' : '') };
	const access: TicketField = multi
		? { label: 'Access', value: days === 2 ? 'Both days' : `All ${days} days`, sub: `From ${fTime(e.starts_at)} on day 1` }
		: { label: 'Event', value: typeName(e.type), sub: '' };
	const team: TicketField | null = competition
		? opts.team
			? { label: 'Team', value: opts.team, sub: '' }
			: { label: 'Team', value: 'No team yet', sub: 'Form or join one on the event page' }
		: null;
	const about = [opts.course, opts.year].map((s) => (s || '').trim()).filter(Boolean).join(' · ');
	const covers = multi ? ` and covers ${days === 2 ? 'both days' : `all ${days} days`}` : '';
	return {
		short,
		title: e.title,
		cmd: `$ ${short.length <= 16 && !/\s/.test(short) ? short : e.type} --check-in`,
		name: name || 'Ticket holder',
		about,
		dateShort: fDate(e.starts_at, multi ? { month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' }),
		days,
		daysLabel: multi ? 'Days' : 'Time',
		daysValue: multi ? (days === 2 ? 'Day 1 + 2' : `Days 1–${days}`) : fTime(e.starts_at),
		when,
		where,
		access,
		team,
		pass: competition ? 'Participant' : 'Attendee',
		passNote: multi ? `${words[days] ?? days}-day pass`.replace(/^(\w)/, (c) => c.toUpperCase()) : 'Day pass',
		note: `${online ? '' : 'Bring your student card or photo ID. '}This pass is for one person${covers}. Screenshot it in case the Wi-Fi is slow.`,
		code: ticket.code,
		token: ticket.token ?? '',
		checkedIn: !!ticket.checked_in_at,
		colour: typeColour(e.type),
		mark: isUniversityMode ? 'UWL' : '>_'
	};
}

// ---------- saved image ----------
const NAVY = '#0b2a4f';
const BURGUNDY = '#652E43';
const BLUE = '#0055A3';
const INK = '#0b2340';
const MUTE = '#5a6573';
const SANS = '"Instrument Sans Variable", "Instrument Sans", Arial, sans-serif';
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

type Ctx = CanvasRenderingContext2D & { letterSpacing?: string; fontStretch?: string };

function font(ctx: Ctx, size: number, weight = 400, mono = false, spacing = 0, narrow = false) {
	ctx.font = `${weight} ${size}px ${mono ? MONO : SANS}`;
	if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
	if ('fontStretch' in ctx) ctx.fontStretch = narrow ? 'semi-condensed' : 'normal';
}
function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
	ctx.beginPath();
	ctx.roundRect(x, y, w, h, r);
}
function fit(ctx: Ctx, text: string, width: number): string {
	if (ctx.measureText(text).width <= width) return text;
	let t = text;
	while (t && ctx.measureText(`${t}…`).width > width) t = t.slice(0, -1);
	return `${t.trimEnd()}…`;
}
function lines(ctx: Ctx, text: string, x: number, y: number, width: number, lh: number, max: number): number {
	const out: string[] = [];
	let line = '';
	for (const w of text.split(/\s+/).filter(Boolean)) {
		const next = line ? `${line} ${w}` : w;
		if (line && ctx.measureText(next).width > width) { out.push(line); line = w; } else line = next;
	}
	if (line) out.push(line);
	if (out.length > max) {
		out.length = max;
		let last = out[max - 1];
		while (last && ctx.measureText(`${last}…`).width > width) last = last.slice(0, -1);
		out[max - 1] = `${last.trimEnd()}…`;
	}
	out.forEach((l, i) => ctx.fillText(fit(ctx, l, width), x, y + i * lh));
	return out.length;
}
function qr(ctx: Ctx, token: string, x: number, y: number, size: number, colour: string) {
	const q = qrcode(0, 'M');
	q.addData(token);
	q.make();
	const n = q.getModuleCount();
	const cell = size / n;
	ctx.fillStyle = colour;
	for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) ctx.fillRect(x + c * cell, y + r * cell, Math.ceil(cell), Math.ceil(cell));
}
function punch(ctx: Ctx, x: number, y: number, r: number) {
	ctx.save();
	ctx.globalCompositeOperation = 'destination-out';
	ctx.beginPath();
	ctx.arc(x, y, r, 0, Math.PI * 2);
	ctx.fill();
	ctx.restore();
}
function rings(ctx: Ctx, x: number, y: number, radii: number[], colour: string) {
	ctx.strokeStyle = colour;
	ctx.lineWidth = 1.5;
	for (const r of radii) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke(); }
}
function label(ctx: Ctx, text: string, x: number, y: number, colour: string, mono = true) {
	font(ctx, 11, 600, mono, 2);
	ctx.fillStyle = colour;
	ctx.fillText(text.toUpperCase(), x, y);
}
function drawWallet(ctx: Ctx, t: TicketInfo, W: number, H: number) {
	ctx.fillStyle = NAVY;
	rr(ctx, 0, 0, W, H, 22);
	ctx.fill();
	// header
	ctx.fillStyle = BLUE;
	rr(ctx, 24, 26, 34, 34, 8);
	ctx.fill();
	font(ctx, t.mark.length > 2 ? 11 : 14, 700, t.mark === '>_');
	ctx.fillStyle = '#fff';
	ctx.textAlign = 'center';
	ctx.fillText(t.mark, 41, 48);
	ctx.textAlign = 'left';
	font(ctx, 22, 600, false, -0.3, true);
	ctx.fillText(fit(ctx, t.short, 170), 70, 51);
	ctx.textAlign = 'right';
	label(ctx, 'Date', W - 24, 40, '#8fb3d9', false);
	font(ctx, 19, 600);
	ctx.fillStyle = '#fff';
	ctx.fillText(t.dateShort, W - 24, 64);
	ctx.textAlign = 'left';
	// band
	ctx.save();
	ctx.beginPath();
	ctx.rect(0, 92, W, 126);
	ctx.clip();
	ctx.fillStyle = t.colour;
	ctx.fillRect(0, 92, W, 126);
	ctx.fillStyle = 'rgba(70, 55, 110, 0.75)';
	ctx.beginPath();
	ctx.arc(40, 230, 115, 0, Math.PI * 2);
	ctx.fill();
	rings(ctx, W - 80, 140, [70, 110], 'rgba(255,255,255,0.28)');
	label(ctx, 'Event', 24, 140, 'rgba(255,255,255,0.8)', false);
	font(ctx, 28, 600, false, -0.3);
	ctx.fillStyle = '#fff';
	lines(ctx, t.title, 24, 174, W - 48, 32, 2);
	ctx.restore();
	// attendee
	label(ctx, 'Attendee', 24, 252, '#8fb3d9', false);
	font(ctx, 21, 600);
	ctx.fillStyle = '#fff';
	ctx.fillText(fit(ctx, t.name, W - 48), 24, 278);
	label(ctx, 'Where', 24, 318, '#8fb3d9', false);
	label(ctx, t.daysLabel, 150, 318, '#8fb3d9', false);
	ctx.textAlign = 'right';
	label(ctx, 'Pass', W - 24, 318, '#8fb3d9', false);
	font(ctx, 17, 500);
	ctx.fillStyle = '#fff';
	ctx.fillText(t.pass, W - 24, 342);
	ctx.textAlign = 'left';
	ctx.fillText(fit(ctx, t.where.value, 118), 24, 342);
	ctx.fillText(fit(ctx, t.daysValue, 110), 150, 342);
	// QR
	const q = 164, qx = (W - q) / 2, qy = 400;
	ctx.fillStyle = '#fff';
	rr(ctx, qx, qy, q, q, 12);
	ctx.fill();
	qr(ctx, t.token, qx + 12, qy + 12, q - 24, NAVY);
	ctx.textAlign = 'center';
	font(ctx, 13, 500, false, 1.5);
	ctx.fillStyle = '#c4d3e3';
	ctx.fillText(t.code, W / 2, qy + q + 28);
	if (t.checkedIn) { ctx.fillStyle = '#86e0ae'; ctx.fillText('Checked in', W / 2, qy + q + 50); }
	ctx.textAlign = 'left';
	punch(ctx, W / 2, 0, 34);
}

const SIZE: [number, number] = [380, 640];

/** Draws the ticket at three times its size and returns a PNG. */
export async function ticketImage(t: TicketInfo): Promise<Blob> {
	await Promise.all([document.fonts.load(`600 30px ${SANS}`), document.fonts.load(`400 15px ${SANS}`)]).catch(() => {});
	const [W, H] = SIZE;
	const scale = 3;
	const canvas = document.createElement('canvas');
	canvas.width = W * scale;
	canvas.height = H * scale;
	const ctx = canvas.getContext('2d') as Ctx | null;
	if (!ctx) throw new Error('This browser cannot create the ticket image.');
	ctx.scale(scale, scale);
	drawWallet(ctx, t, W, H);
	return new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not save the ticket image.'))), 'image/png'));
}
