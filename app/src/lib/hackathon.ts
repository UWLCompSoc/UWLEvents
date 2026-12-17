// ─────────────────────────────────────────────────────────────────────────────
// HackUWL: the one file to edit for next year's hackathon.
//
// The home page, header, footer, schedule, page titles, meta tags and link previews read only
// from this file plus the event's row in the database (found by `slug`). See README.md,
// "Reusing this for next year".
//
// Rules for this file:
// - Plain data only, no imports (the build script reads it to write the meta tags).
// - Times are UK local time as you'd say them ("2027-03-16T09:00"); the app converts them.
// - UK English, sentence case, plain words.
// ─────────────────────────────────────────────────────────────────────────────

export interface AgendaItem {
	/** "09:00", UK time. */
	time: string;
	/** Optional end time for a slot, e.g. "18:00". */
	end?: string;
	title: string;
	/** start: hacking begins. checkpoint: something is due. */
	kind?: 'start' | 'checkpoint';
	/** Judges are needed for this slot: listed on the judges' briefing in Studio. */
	judges?: boolean;
}
export interface AgendaDay {
	label: string;
	/** "2027-03-16" */
	date: string;
	items: AgendaItem[];
}

export const HACKATHON = {
	/** The event's slug in Studio (the end of its /events/... address). */
	slug: 'hackuwl-b4335',
	name: 'HackUWL',
	/** The wordmark is drawn as text: lead in the main colour, tail in the accent colour. */
	wordmark: { lead: 'Hack', tail: 'UWL' },
	tagline: 'Two days. One team. Ship it.',
	/** One or two sentences for search results and link previews. */
	description: 'HackUWL is the University of West London’s student hackathon: two days to build something real, 16–17 March 2027 in Ealing. Free, with food provided.',
	host: 'University of West London',
	venue: 'UWL, St Mary’s Road, Ealing',
	datesLabel: 'Tue 16 – Wed 17 March 2027',
	siteUrl: 'https://hackuwl.vercel.app',

	/** Key moments, UK time. The countdown runs to checkIn; "live" lasts until close. */
	times: {
		checkIn: '2027-03-16T09:00',
		hackingStarts: '2027-03-16T12:00',
		hackingEnds: '2027-03-17T13:00',
		close: '2027-03-17T17:00'
	},

	maxTeamSize: 4,
	/** "Who it's for", shown in #about. */
	about: [
		'UWL students on any course, at any level. You don’t need to be a programmer.',
		'Teams of up to 4. Coming on your own? We’ll match you with a team on the morning.',
		'Free to enter, with breakfast and lunch on both days.',
		'Mentors and judges visit every team, so you’re never stuck for long.'
	],

	tracks: [
		{ name: 'Build for West London', blurb: 'Real problems from the people and businesses around campus.' },
		{ name: 'Hardware & IoT', blurb: 'Sensors, boards and connected devices.' },
		{ name: 'Games & digital play', blurb: 'Games, toys and playful experiments.', partner: 'whimsi.fun' }
	],
	tracksNote: 'Security counts in every track: judges look at how safely your project handles people’s data.',

	agenda: [
		{
			label: 'Day 1',
			date: '2027-03-16',
			items: [
				{ time: '09:00', title: 'Check-in, breakfast and team matching' },
				{ time: '10:00', title: 'Welcome and challenge briefs' },
				{ time: '10:30', title: 'Opening talk: AI and entrepreneurship (whimsi.fun)' },
				{ time: '11:00', title: 'Guest talk' },
				{ time: '11:30', title: 'Guest talk' },
				{ time: '12:00', title: 'Hacking starts', kind: 'start' },
				{ time: '13:00', title: 'Lunch' },
				{ time: '15:00', end: '18:00', title: 'Mentors and judges visit every team', judges: true },
				{ time: '18:00', title: 'Checkpoint 1, Day 1 ends', kind: 'checkpoint' }
			]
		},
		{
			label: 'Day 2',
			date: '2027-03-17',
			items: [
				{ time: '09:00', title: 'Doors open, breakfast until 10:00' },
				{ time: '10:00', title: 'Hacking continues' },
				{ time: '13:00', title: 'Final submission, then lunch', kind: 'checkpoint' },
				{ time: '14:00', end: '15:30', title: 'Judging at tables, with guest talks', judges: true },
				{ time: '15:30', end: '16:15', title: 'Finalist demos', judges: true },
				{ time: '16:15', title: 'Networking' },
				{ time: '16:30', title: 'Prizes and awards' },
				{ time: '16:50', title: 'Photos and thank-yous' },
				{ time: '17:00', title: 'Close' }
			]
		}
	] as AgendaDay[],

	/**
	 * Judging: every criterion is scored from 1 to `scale`. Weights are percentages. Studio's "Use the HackUWL
	 * criteria" button adds these (supabase/43_hackuwl_event_setup.sql did the same for the 2027 event).
	 */
	judging: {
		scale: 5,
		/** Equal weighted scores are ranked by this criterion (supabase/40_hackathon_leaderboard.sql does the same). */
		tieBreak: 'Secure by design',
		criteria: [
			{ name: 'Idea and impact', description: 'Is it a real problem, for real people? How much would it help?', weight: 20 },
			{ name: 'Technical execution', description: 'Does it work? How well is it built for two days?', weight: 20 },
			{ name: 'Secure by design', description: 'Does it protect people’s data and resist misuse? Were security choices made on purpose?', weight: 25 },
			{ name: 'Design and usability', description: 'Is it clear, accessible and pleasant to use?', weight: 15 },
			{ name: 'Presentation', description: 'Did the team explain the problem, the solution and the demo clearly?', weight: 10 },
			{ name: 'Learning and growth', description: 'What did the team learn or try for the first time?', weight: 10 }
		]
	},

	/** Shown as placeholders until confirmed: set `confirmed: true` and fill in the prize. `judgedBy` is optional. */
	prizes: [
		{ title: 'Overall winner', prize: 'To be announced', confirmed: false },
		{ title: 'Best in each track', prize: 'To be announced', confirmed: false },
		{ title: 'Best Security Hack', prize: 'To be announced', confirmed: false, judgedBy: 'the SECURE Centre' },
		{ title: 'People’s choice', prize: 'To be announced', confirmed: false }
	] as { title: string; prize: string; confirmed: boolean; judgedBy?: string }[],

	/** Names as text for now. Add `url` to link one. */
	partners: [{ name: 'whimsi.fun' }, { name: 'Lovable' }, { name: 'RS' }] as { name: string; url?: string }[],

	/** Shown wherever contacts appear: the footer's call to action, the FAQ and the event pages. */
	organisers: [
		{ name: 'Umar Muhammad', role: 'Organiser', email: '33146455@student.uwl.ac.uk' },
		{ name: 'Sodeeq Gbadegesin', role: 'Organiser', email: '33107543@student.uwl.ac.uk' },
		{ name: 'Joiada Fernandes', role: 'President, Comp Society', email: '35103775@student.uwl.ac.uk' }
	] as { name: string; role: string; email: string }[],

	/** `contacts: true` lists the organisers, with their email addresses, under the answer. */
	faq: [
		{ q: 'Who can take part?', a: 'Any UWL student, on any course and at any level. Design, business and media students are just as welcome as computing students.' },
		{ q: 'How much does it cost?', a: 'Nothing. Tickets are free, and breakfast and lunch are provided on both days.' },
		{ q: 'Do I need a team?', a: 'No. Teams are up to 4 people. If you come on your own, we’ll match you with a team at check-in on Day 1.' },
		{ q: 'Do I need to be able to code?', a: 'No. Good teams mix skills: research, design, pitching and testing all matter. Mentors are there to help.' },
		{ q: 'Is it overnight?', a: 'No. Day 1 runs from 09:00 to 18:00 and Day 2 from 09:00 to 17:00. You can keep working at home in between.' },
		{ q: 'What should I bring?', a: 'A laptop and charger, your student ID, and any hardware you want to use. Bring a water bottle too.' },
		{ q: 'When do we submit?', a: 'There’s a checkpoint at 18:00 on Day 1 and the final submission is at 13:00 on Day 2. You submit from your hackathon home page.' },
		{ q: 'I have access needs or dietary requirements. What should I do?', a: 'Tell us when you get your ticket. There’s a box for it on the registration form, and we’ll be in touch.' },
		{ q: 'Who do I contact with questions?', a: 'Email any of the organisers below, or all of them at once.', contacts: true }
	] as { q: string; a: string; contacts?: boolean }[]
} as const;

export type Hackathon = typeof HACKATHON;
