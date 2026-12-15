import { HACKATHON } from './hackathon';
import { londonInputToISO } from './format';

/** UK local "2027-03-16T09:00" → epoch milliseconds. */
export const londonMs = (local: string) => Date.parse(londonInputToISO(local) ?? local);

export const hackTimes = {
	checkIn: londonMs(HACKATHON.times.checkIn),
	hackingStarts: londonMs(HACKATHON.times.hackingStarts),
	hackingEnds: londonMs(HACKATHON.times.hackingEnds),
	close: londonMs(HACKATHON.times.close)
};

export type HackPhase = 'before' | 'live' | 'over';

/** before: counting down to check-in. live: check-in until close. over: after close. */
export function hackPhase(now = Date.now()): HackPhase {
	if (now < hackTimes.checkIn) return 'before';
	if (now < hackTimes.close) return 'live';
	return 'over';
}

export interface Remaining {
	days: number;
	hours: number;
	minutes: number;
	seconds: number;
}

export function remaining(to: number, now = Date.now()): Remaining {
	let s = Math.max(0, Math.floor((to - now) / 1000));
	const days = Math.floor(s / 86400);
	s -= days * 86400;
	const hours = Math.floor(s / 3600);
	s -= hours * 3600;
	const minutes = Math.floor(s / 60);
	return { days, hours, minutes, seconds: s - minutes * 60 };
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** The screen-reader sentence, at minute precision: "97 days and 4 hours to go". */
export function remainingText(r: Remaining): string {
	if (r.days > 0) return `${plural(r.days, 'day')} and ${plural(r.hours, 'hour')} to go`;
	if (r.hours > 0) return `${plural(r.hours, 'hour')} and ${plural(r.minutes, 'minute')} to go`;
	if (r.minutes > 0) return `${plural(r.minutes, 'minute')} to go`;
	return 'Less than a minute to go';
}

/** A mailto link to every organiser at once. */
export function organiserMailto(subject = '') {
	const to = HACKATHON.organisers.map((o) => o.email).join(',');
	return `mailto:${to}${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`;
}

/** "2027-03-16" → "Tuesday 16 March". */
export function dayLabel(date: string) {
	return new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/London' }).format(new Date(`${date}T12:00:00Z`));
}
