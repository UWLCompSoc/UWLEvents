// The three ticket designs participants can choose from, and the image each one saves as.
import qrcode from 'qrcode-generator';
import { isCompetition, typeColour, typeName } from '$lib/eventTypes';
import { fDate, fTime } from '$lib/format';
import { isUniversityMode } from '$lib/siteConfig';
import type { Ticket, UwlEvent } from '$lib/types';

export type TicketStyle = 'wallet' | 'pass' | 'wide';
export const TICKET_STYLES: { id: TicketStyle; name: string }[] = [
	{ id: 'wallet', name: 'Wallet' },
	{ id: 'pass', name: 'Pass' },
	{ id: 'wide', name: 'Wide' }
];
const KEY = 'ticket-style';
export function savedStyle(): TicketStyle {
	try {
		const v = localStorage.getItem(KEY);
		if (v === 'wallet' || v === 'pass' || v === 'wide') return v;
	} catch { /* private mode */ }
	return 'pass';
}
export function rememberStyle(s: TicketStyle) {
	try { localStorage.setItem(KEY, s); } catch { /* private mode */ }
}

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
function pill(ctx: Ctx, text: string, x: number, y: number, alignRight = false) {
	font(ctx, 13, 600, true);
	const w = ctx.measureText(text).width + 28;
	const left = alignRight ? x - w : x;
	ctx.fillStyle = BURGUNDY;
	rr(ctx, left, y, w, 28, 14);
	ctx.fill();
	ctx.fillStyle = '#fff';
	ctx.fillText(text, left + 14, y + 19);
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

function drawPass(ctx: Ctx, t: TicketInfo, W: number, H: number) {
	ctx.save();
	rr(ctx, 0, 0, W, H, 24);
	ctx.clip();
	ctx.fillStyle = '#fff';
	ctx.fillRect(0, 0, W, H);
	ctx.fillStyle = NAVY;
	ctx.fillRect(0, 0, W, 206);
	rings(ctx, W - 20, 50, [62, 112], 'rgba(255,255,255,0.16)');
	font(ctx, 30, 600, false, -0.5, true);
	ctx.fillStyle = '#fff';
	ctx.fillText(fit(ctx, t.short, 200), 28, 58);
	pill(ctx, t.pass, W - 26, 36, true);
	font(ctx, 13, 400, true);
	ctx.fillStyle = '#9fb0c4';
	ctx.fillText(fit(ctx, t.cmd, W - 56), 28, 104);
	font(ctx, 32, 600, false, -0.6, true);
	ctx.fillStyle = '#fff';
	ctx.fillText(fit(ctx, t.name, W - 56), 28, 144);
	font(ctx, 15, 400);
	ctx.fillStyle = '#d4dde8';
	if (t.about) ctx.fillText(fit(ctx, t.about, W - 56), 28, 176);
	// fields
	const fields = [t.when, t.where, t.access, t.team].filter((f): f is TicketField => !!f);
	fields.slice(0, 4).forEach((f, i) => {
		const x = i % 2 ? 196 : 28, y = 244 + Math.floor(i / 2) * 72;
		label(ctx, f.label, x, y, BLUE);
		font(ctx, 17, 600);
		ctx.fillStyle = INK;
		ctx.fillText(fit(ctx, f.value, 160), x, y + 26);
		if (f.sub) { font(ctx, 13.5, 400); ctx.fillStyle = MUTE; ctx.fillText(fit(ctx, f.sub, 160), x, y + 46); }
	});
	const cut = 390;
	ctx.strokeStyle = '#c4cdd8';
	ctx.setLineDash([6, 5]);
	ctx.lineWidth = 1.5;
	ctx.beginPath(); ctx.moveTo(24, cut); ctx.lineTo(W - 24, cut); ctx.stroke();
	ctx.setLineDash([]);
	ctx.textAlign = 'center';
	font(ctx, 17, 600);
	ctx.fillStyle = INK;
	ctx.fillText('Scan at the door', W / 2, cut + 46);
	const q = 210, qx = (W - q) / 2, qy = cut + 64;
	ctx.strokeStyle = '#c4cdd8';
	rr(ctx, qx, qy, q, q, 14);
	ctx.stroke();
	qr(ctx, t.token, qx + 16, qy + 16, q - 32, NAVY);
	font(ctx, 15, 600, true, 2);
	ctx.fillStyle = INK;
	ctx.fillText(t.code, W / 2, qy + q + 30);
	if (t.checkedIn) { font(ctx, 13, 600); ctx.fillStyle = '#0b7340'; ctx.fillText('Checked in', W / 2, qy + q + 50); }
	ctx.textAlign = 'left';
	const foot = H - 96;
	ctx.fillStyle = '#f0f3f7';
	ctx.fillRect(0, foot, W, 96);
	ctx.fillStyle = '#dfe5ec';
	ctx.fillRect(0, foot, W, 1);
	font(ctx, 13.5, 400);
	ctx.fillStyle = MUTE;
	lines(ctx, t.note, 28, foot + 28, W - 56, 20, 3);
	ctx.restore();
	punch(ctx, 0, cut, 12);
	punch(ctx, W, cut, 12);
}

function drawWide(ctx: Ctx, t: TicketInfo, W: number, H: number) {
	const L = 240, R = 740;
	ctx.save();
	rr(ctx, 0, 0, W, H, 24);
	ctx.clip();
	ctx.fillStyle = '#fff';
	ctx.fillRect(0, 0, W, H);
	ctx.fillStyle = NAVY;
	ctx.fillRect(0, 0, L, H);
	ctx.fillStyle = '#f0f3f7';
	ctx.fillRect(R, 0, W - R, H);
	ctx.save();
	ctx.beginPath(); ctx.rect(0, 0, L, H); ctx.clip();
	rings(ctx, 30, H - 20, [80, 130], 'rgba(255,255,255,0.14)');
	ctx.restore();
	font(ctx, 30, 600, false, -0.5, true);
	ctx.fillStyle = '#fff';
	lines(ctx, t.short, 28, 62, L - 50, 32, 2);
	font(ctx, 12.5, 400, true);
	ctx.fillStyle = '#9fb0c4';
	ctx.fillText(fit(ctx, t.cmd, L - 50), 28, t.short.length > 12 ? 128 : 96);
	pill(ctx, t.pass, 28, H - 96);
	font(ctx, 15, 400);
	ctx.fillStyle = '#e6edf5';
	ctx.fillText(t.passNote, 28, H - 38);
	// middle
	const x = L + 32, w = R - L - 64;
	label(ctx, 'Name', x, 52, BLUE);
	font(ctx, 34, 600, false, -0.7, true);
	ctx.fillStyle = INK;
	ctx.fillText(fit(ctx, t.name, w), x, 92);
	font(ctx, 15, 400);
	ctx.fillStyle = MUTE;
	if (t.about) ctx.fillText(fit(ctx, t.about, w), x, 120);
	const fields = [t.when, t.where, t.team ?? t.access];
	fields.forEach((f, i) => {
		const fx = x + i * (w / 3);
		label(ctx, f.label, fx, 176, BLUE);
		font(ctx, 16, 600);
		ctx.fillStyle = INK;
		ctx.fillText(fit(ctx, f.value, w / 3 - 14), fx, 200);
		if (f.sub) { font(ctx, 13, 400); ctx.fillStyle = MUTE; lines(ctx, f.sub, fx, 220, w / 3 - 14, 17, 2); }
	});
	ctx.fillStyle = '#dfe5ec';
	ctx.fillRect(x, 268, w, 1);
	font(ctx, 13.5, 400);
	ctx.fillStyle = MUTE;
	lines(ctx, t.note, x, 294, w, 19, 2);
	// stub
	ctx.strokeStyle = '#c4cdd8';
	ctx.setLineDash([6, 5]);
	ctx.lineWidth = 1.5;
	ctx.beginPath(); ctx.moveTo(R, 20); ctx.lineTo(R, H - 20); ctx.stroke();
	ctx.setLineDash([]);
	const cx = (R + W) / 2;
	ctx.textAlign = 'center';
	font(ctx, 16, 600);
	ctx.fillStyle = INK;
	ctx.fillText('Scan at the door', cx, 62);
	const q = 176, qx = cx - q / 2, qy = 80;
	ctx.fillStyle = '#fff';
	rr(ctx, qx, qy, q, q, 14);
	ctx.fill();
	ctx.strokeStyle = '#c4cdd8';
	ctx.stroke();
	qr(ctx, t.token, qx + 20, qy + 20, q - 40, NAVY);
	font(ctx, 14, 600, true, 2);
	ctx.fillStyle = INK;
	ctx.fillText(t.code, cx, qy + q + 28);
	if (t.checkedIn) { font(ctx, 13, 600); ctx.fillStyle = '#0b7340'; ctx.fillText('Checked in', cx, qy + q + 48); }
	ctx.textAlign = 'left';
	ctx.restore();
	punch(ctx, R, 0, 12);
	punch(ctx, R, H, 12);
}

const SIZES: Record<TicketStyle, [number, number]> = { wallet: [380, 640], pass: [380, 816], wide: [960, 360] };

/** Draws the chosen design at three times its size and returns a PNG. */
export async function ticketImage(style: TicketStyle, t: TicketInfo): Promise<Blob> {
	await Promise.all([document.fonts.load(`600 30px ${SANS}`), document.fonts.load(`400 15px ${SANS}`)]).catch(() => {});
	const [W, H] = SIZES[style];
	const scale = 3;
	const canvas = document.createElement('canvas');
	canvas.width = W * scale;
	canvas.height = H * scale;
	const ctx = canvas.getContext('2d') as Ctx | null;
	if (!ctx) throw new Error('This browser cannot create the ticket image.');
	ctx.scale(scale, scale);
	if (style === 'wallet') drawWallet(ctx, t, W, H);
	else if (style === 'pass') drawPass(ctx, t, W, H);
	else drawWide(ctx, t, W, H);
	return new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not save the ticket image.'))), 'image/png'));
}
