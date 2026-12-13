// Dates are stored as UTC and always shown in UK time, whatever the viewer's device is set to.
const TZ = 'Europe/London';
const HOUR = 36e5;
const DAY = 864e5;

const fmt = (ts: number | string | Date, o: Intl.DateTimeFormatOptions) =>
	new Date(ts).toLocaleString('en-GB', { timeZone: TZ, ...o });

export const fDate = (ts: string | number, o: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) =>
	fmt(ts, o);
export const fTime = (ts: string | number) => fmt(ts, { hour: '2-digit', minute: '2-digit' });
export const fDay = (ts: string | number) => fmt(ts, { day: 'numeric' });
export const fMonthShort = (ts: string | number) => fmt(ts, { month: 'short' });
export const fMonthYear = (ts: string | number) => fmt(ts, { month: 'long', year: 'numeric' });

const dayKey = (ts: string | number) => fmt(ts, { day: 'numeric', month: 'numeric', year: 'numeric' });

/** "Tue 20 Jan · 14:00–17:00" or "Sat 20 – Sun 21 Mar". */
export function fWhen(start: string, end: string): string {
	if (dayKey(start) === dayKey(end)) return `${fDate(start)} · ${fTime(start)}–${fTime(end)}`;
	const days = (Date.parse(end) - Date.parse(start)) / DAY;
	if (days > 7) return `${fDate(start, { day: 'numeric', month: 'short' })} – ${fDate(end, { day: 'numeric', month: 'short' })}`;
	return `${fDate(start, { weekday: 'short', day: 'numeric' })} – ${fDate(end)}`;
}

/** Always with times: "Wed 17 Mar, 10:00–16:00" or "Wed 17 Mar, 10:00 – Thu 18 Mar, 16:00". */
export function fWhenFull(start: string, end: string): string {
	if (dayKey(start) === dayKey(end)) return `${fDate(start)}, ${fTime(start)}–${fTime(end)}`;
	return `${fDate(start)}, ${fTime(start)} – ${fDate(end)}, ${fTime(end)}`;
}

export function until(start: string, end: string, now = Date.now()): string {
	const ms = Date.parse(start) - now;
	if (ms < 0) return Date.parse(end) < now ? 'Ended' : 'Happening now';
	const d = Math.ceil(ms / DAY);
	if (ms < 12 * HOUR) return 'Today';
	if (d <= 1) return 'Tomorrow';
	if (d < 14) return `In ${d} days`;
	if (d < 60) return `In ${Math.round(d / 7)} weeks`;
	return `In ${Math.round(d / 30)} months`;
}

export function ago(ts: string, now = Date.now()): string {
	const m = Math.round((now - Date.parse(ts)) / 6e4);
	if (m < 1) return 'just now';
	if (m < 60) return `${m} min ago`;
	const h = Math.round(m / 60);
	if (h < 48) return `${h} h ago`;
	return fDate(ts, { day: 'numeric', month: 'short' });
}

export const plural = (n: number, w: string, many = w + 's') => `${n} ${n === 1 ? w : many}`;

export const isPast = (e: { ends_at: string }, now = Date.now()) => Date.parse(e.ends_at) < now;
export const isLive = (e: { starts_at: string; ends_at: string }, now = Date.now()) =>
	Date.parse(e.starts_at) <= now && Date.parse(e.ends_at) >= now;

/** Minutes UK time is ahead of UTC at a given moment (0 or 60). */
function londonOffset(ts: number): number {
	const p = Object.fromEntries(
		new Intl.DateTimeFormat('en-GB', {
			timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
			hour: '2-digit', minute: '2-digit', second: '2-digit'
		}).formatToParts(new Date(ts)).map((x) => [x.type, x.value])
	);
	const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
	return Math.round((asUtc - ts) / 6e4);
}

/** "2027-03-20T09:00" typed as UK time → ISO string in UTC. */
export function londonInputToISO(v: string): string | null {
	const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(v);
	if (!m) return null;
	const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
	let ts = guess - londonOffset(guess) * 6e4;
	ts = guess - londonOffset(ts) * 6e4; // second pass settles the clock-change edge
	return new Date(ts).toISOString();
}

/** ISO string → "2027-03-20T09:00" in UK time, for datetime-local inputs. */
export function isoToLondonInput(iso: string | null | undefined): string {
	if (!iso) return '';
	const ts = Date.parse(iso);
	return new Date(ts + londonOffset(ts) * 6e4).toISOString().slice(0, 16);
}

export function initials(name: string): string {
	return (
		name
			.split(/\s+/)
			.filter((x) => x && !/^Dr\.?$/i.test(x))
			.map((x) => x[0])
			.join('')
			.slice(0, 2)
			.toUpperCase() || '?'
	);
}

export function hash(s: string): number {
	let a = 7;
	for (const c of s) a = (a * 31 + c.charCodeAt(0)) >>> 0;
	return a;
}

const AV = ['#0055A3', '#652E43', '#2f6f8f', '#3C3C3B', '#2c6e49', '#7a5200', '#4b3f9e', '#8a3a2a', '#00698a'];
export const avatarColour = (name: string) => AV[hash(name) % AV.length];

/** CSV text with quoted fields, for spreadsheet exports. */
export function toCsv(rows: (string | number | boolean | null | undefined)[][]): string {
	return rows
		.map((r) => r.map((v) => {
			let s = String(v ?? '');
			if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // stop spreadsheet formula injection
			return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
		}).join(','))
		.join('\n');
}

export function download(name: string, text: string, type = 'text/csv') {
	const url = URL.createObjectURL(new Blob([text], { type }));
	const a = Object.assign(document.createElement('a'), { href: url, download: name });
	a.click();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}
