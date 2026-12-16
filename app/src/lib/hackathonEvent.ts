// HackUWL's event row, with the parts people read taken from lib/hackathon.ts, so the config file is the one
// source of truth for the agenda, tracks and contacts. Tickets, teams, checkpoints, judging and results stay in
// the database. Other events are returned unchanged.
import { HACKATHON } from './hackathon';
import type { AgendaItem, Track, UwlEvent } from './types';

export const isHackathon = (e: { slug: string } | null | undefined) => !!e && e.slug === HACKATHON.slug;

export interface ConfigAgendaItem extends AgendaItem {
	kind?: 'start' | 'checkpoint';
	end?: string;
}

/** The config agenda in the event row's shape: one list, `day` counting from 1. */
export function configAgenda(): ConfigAgendaItem[] {
	return HACKATHON.agenda.flatMap((d, i) =>
		d.items.map((a) => ({ time: a.end ? `${a.time}–${a.end}` : a.time, title: a.title, day: i + 1, kind: a.kind, end: a.end }))
	);
}

/**
 * Tracks as the config describes them. Each is matched by name to the event's database track (which team
 * choices and track judging need); one without a match has a `config-` id and can't be chosen.
 * Partner challenges exist only in the database, so they follow unchanged.
 */
export function configTracks(db: Track[], eventId = ''): Track[] {
	const key = (s: string) => s.trim().toLowerCase();
	const main = HACKATHON.tracks.map((t, i): Track => {
		const row = db.find((r) => r.kind === 'main' && key(r.name) === key(t.name));
		const partner = 'partner' in t && t.partner ? ` With ${t.partner}.` : '';
		return {
			id: row?.id ?? `config-${i}`,
			event_id: row?.event_id ?? eventId,
			kind: 'main',
			name: t.name,
			brief: `${t.blurb}${partner}`,
			prize: row?.prize ?? '',
			position: i,
			partner_id: row?.partner_id ?? null
		};
	});
	return [...main, ...db.filter((r) => r.kind === 'partner')];
}

export const tracksChoosable = (tracks: Track[]) => tracks.every((t) => !t.id.startsWith('config-'));

/** The event row with the config's agenda when it is HackUWL. */
export function withConfig<T extends UwlEvent | null>(e: T): T {
	if (!e || !isHackathon(e)) return e;
	return { ...e, agenda: configAgenda() };
}

/** People to contact: the config's organisers for HackUWL. */
export function organiserContacts() {
	return HACKATHON.organisers.map((o) => ({ name: o.name, role: 'role' in o ? (o.role as string) : 'Organiser', email: o.email }));
}
