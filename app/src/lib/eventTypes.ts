import type { EventMode, EventStatus, EventType, MemberRole, RegStatus } from './types';

export const TYPES: Record<EventType, { name: string; colour: string; blurb: string }> = {
	hackathon: { name: 'Hackathon', colour: '#0055A3', blurb: 'Build something in a day or two, in a team' },
	workshop: { name: 'Workshop', colour: '#00698a', blurb: 'Hands-on sessions to learn a skill in an afternoon' },
	bootcamp: { name: 'Bootcamp', colour: '#652E43', blurb: 'Multi-week courses with a certificate at the end' },
	talk: { name: 'Talk & panel', colour: '#3C3C3B', blurb: 'Hear from industry leaders, alumni and researchers' },
	careers: { name: 'Careers', colour: '#2c6e49', blurb: 'Fairs and networking with employers' },
	competition: { name: 'Competition', colour: '#8a4b00', blurb: 'Pitch nights, CTFs and judged challenges' },
	social: { name: 'Social', colour: '#5b3f8f', blurb: 'Meet people, join societies, have fun' }
};
export const TYPE_KEYS = Object.keys(TYPES) as EventType[];

export const MODES: Record<EventMode, string> = { in_person: 'In person', online: 'Online', hybrid: 'Hybrid' };

export const STATUS: Record<EventStatus, string> = {
	draft: 'Draft',
	pending_review: 'Awaiting approval',
	published: 'Published',
	cancelled: 'Cancelled'
};

export const REG_STATUS: Record<RegStatus, string> = {
	pending: 'Requested',
	approved: 'Confirmed',
	waitlist: 'Waitlist',
	declined: 'Declined',
	cancelled: 'Cancelled'
};

export const ROLES: Record<MemberRole, { name: string; blurb: string }> = {
	admin: { name: 'Admin', blurb: 'Every event, approvals and the team' },
	organiser: { name: 'Staff organiser', blurb: 'Create and publish events for their school or service' },
	student_organiser: { name: 'Student organiser', blurb: 'Run society events. The events team approves them before they go live' },
	checkin: { name: 'Check-in volunteer', blurb: 'Check guests in at one event' },
	judge: { name: 'Judge', blurb: 'Score submissions for one event' },
	lecturer: { name: 'Lecturer', blurb: 'View one event in Studio, read-only: teams, submissions, judging progress and results' }
};

/** Competitions get team size, checkpoints and judging criteria, set by the organiser. */
export const isCompetition = (t: EventType) => t === 'hackathon' || t === 'competition';

export const typeName = (t: EventType) => TYPES[t]?.name ?? t;
export const typeColour = (t: EventType) => TYPES[t]?.colour ?? '#0055A3';
