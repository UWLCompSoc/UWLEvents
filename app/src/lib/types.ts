// Mirrors the tables in supabase/01_schema.sql.

export type EventType = 'hackathon' | 'workshop' | 'bootcamp' | 'talk' | 'careers' | 'competition' | 'social';
export type EventMode = 'in_person' | 'online' | 'hybrid';
export type EventStatus = 'draft' | 'pending_review' | 'published' | 'cancelled';
export type RegStatus = 'pending' | 'approved' | 'waitlist' | 'declined' | 'cancelled';
export type MemberRole = 'admin' | 'organiser' | 'student_organiser' | 'checkin' | 'judge';
export type Audience = 'everyone' | 'confirmed' | 'waitlist';

export interface Host {
	id: string;
	name: string;
	kind: 'school' | 'society' | 'service';
}

export interface Profile {
	id: string;
	email: string | null;
	full_name: string;
	university: string;
	course: string;
	year_of_study: string;
	skills: string[];
	is_uwl: boolean;
	networking_opt_in: boolean;
	event_email_opt_in: boolean;
	leaderboard_opt_in: boolean;
	passport_public_opt_in: boolean;
	calendar_feed_token: string | null;
}

export interface AgendaItem {
	time: string;
	title: string;
	/** Which day of a multi-day event, counting from 1. Missing means day 1. */
	day?: number;
}
export interface Faq {
	q: string;
	a: string;
}
export interface Speaker {
	name: string;
	role: string;
}

export interface UwlEvent {
	id: string;
	slug: string;
	title: string;
	summary: string;
	about: string;
	type: EventType;
	host_id: string;
	cohost_id: string | null;
	starts_at: string;
	ends_at: string;
	venue: string;
	mode: EventMode;
	capacity: number;
	requires_approval: boolean;
	auto_approve_uwl: boolean;
	status: EventStatus;
	review_note: string | null;
	banner_path: string | null;
	logo_path: string | null;
	agenda: AgendaItem[];
	speakers: Speaker[];
	faqs?: Faq[];
	skills: string[];
	max_team_size: number | null;
	submission_deadline: string | null;
	created_by: string | null;
	created_at: string;
	updated_at: string;
	host?: { name: string } | null;
	cohost?: { name: string } | null;
}

export interface Registration {
	id: string;
	event_id: string;
	user_id: string;
	status: RegStatus;
	ticket_code: string;
	needs: string;
	partner_consent: boolean;
	source: string;
	checked_in_at: string | null;
	created_at: string;
}

export interface Ticket {
	code: string;
	status: RegStatus;
	checked_in_at: string | null;
	token: string | null;
}

export interface Member {
	id: string;
	user_id: string;
	role: MemberRole;
	host_id: string | null;
	event_id: string | null;
	host?: { name: string } | null;
}

export interface ManagedEvent {
	id: string;
	slug: string;
	title: string;
	type: EventType;
	host_id: string;
	host_name: string;
	starts_at: string;
	ends_at: string;
	venue: string;
	mode: EventMode;
	capacity: number;
	status: EventStatus;
	requires_approval: boolean;
	banner_path: string | null;
	approved: number;
	pending: number;
	waitlist: number;
	checked_in: number;
	can_manage: boolean;
}

export interface EventRegistrationRow {
	id: string;
	user_id: string;
	status: RegStatus;
	ticket_code: string;
	needs: string;
	partner_consent: boolean;
	source: string;
	checked_in_at: string | null;
	created_at: string;
	full_name: string;
	email: string | null;
	university: string;
	course: string;
	skills: string[];
	is_uwl: boolean;
}

export interface Checkpoint {
	id: string;
	event_id: string;
	title: string;
	description: string;
	due_at: string;
	position: number;
}

/** A checkpoint, or the final project deadline, as shown on the hackathon home page. */
export interface CheckpointStep {
	id: string;
	title: string;
	description: string;
	due_at: string;
	final?: boolean;
}

export interface Criterion {
	id: string;
	event_id: string;
	name: string;
	description: string;
	weight: number;
	position: number;
}

export interface Announcement {
	id: string;
	event_id: string;
	body: string;
	audience: Audience;
	created_by: string | null;
	created_at: string;
}

export interface TeamRow {
	kind: 'member' | 'invite';
	id: string;
	user_id: string | null;
	email: string | null;
	full_name: string;
	role: MemberRole;
	host_id: string | null;
	host_name: string | null;
	event_id: string | null;
	event_title: string | null;
	created_at: string;
}

export type TeamRequestStatus = 'pending' | 'accepted' | 'declined' | 'withdrawn' | 'cancelled';
export interface TeamPerson {
	user_id: string;
	full_name: string;
	university: string;
	course: string;
	year_of_study: string;
	skills: string[];
	is_captain: boolean;
}
export interface TeamJoinRequest {
	id: string;
	user_id: string;
	full_name: string;
	message: string;
	created_at: string;
}
export interface EventTeam {
	id: string;
	event_id: string;
	name: string;
	idea: string;
	looking_for: string[];
	captain_id: string;
	invite_code: string | null;
	members: TeamPerson[];
	my_request_id: string | null;
	my_request_status: TeamRequestStatus | null;
	join_requests: TeamJoinRequest[];
}
export interface TeamMatchPerson {
	user_id: string;
	full_name: string;
	skills: string[];
}
export interface TeamMatchGroup {
	members: TeamMatchPerson[];
}
export interface TeamMatchPreview {
	preview_id: string;
	plan: TeamMatchGroup[];
}
export interface TeamSubmission {
	id: string;
	event_id: string;
	team_id: string;
	title: string;
	tagline: string;
	description: string;
	repository_url: string;
	demo_url: string;
	technologies: string[];
	status: 'draft' | 'submitted';
	submitted_at: string | null;
	updated_at: string;
}
export interface ManagedSubmission extends Omit<TeamSubmission, 'id' | 'event_id'> {
	submission_id: string;
	event_id: string;
	team_name: string;
}
export interface PublicSubmission {
	submission_id: string;
	team_name: string;
	title: string;
	tagline: string;
	description: string;
	repository_url: string;
	demo_url: string;
	technologies: string[];
	submitted_at: string;
}
export interface JudgeEvent {
	event_id: string;
	title: string;
	starts_at: string;
	ends_at: string;
	submissions: number;
	scored: number;
}
export interface JudgeAssignment {
	id: string;
	kind: 'member' | 'invite';
	full_name: string;
	email: string;
	created_at: string;
}
export interface JudgeSubmission {
	submission_id: string;
	team_id: string;
	team_name: string;
	title: string;
	tagline: string;
	description: string;
	repository_url: string;
	demo_url: string;
	technologies: string[];
	scores: Record<string, number> | null;
	comment: string | null;
	judged_at: string | null;
}
export interface JudgingResult {
	submission_id: string;
	team_name: string;
	title: string;
	raw_score: number | null;
	normalized_score: number | null;
	judge_count: number;
}
export interface JudgeFeedback {
	submission_id: string;
	judge_name: string;
	scores: Record<string, number>;
	comment: string;
	updated_at: string;
}
export interface PeopleChoiceTally {
	submission_id: string;
	vote_count: number;
	my_votes: number;
	credits_remaining: number | null;
	voting_open: boolean;
}
export interface LiveQuestion {
	id: string;
	question: string;
	asker_name: string;
	answer: string;
	vote_count: number;
	my_vote: boolean;
	created_at: string;
}
export interface StudioLiveQuestion extends Omit<LiveQuestion, 'vote_count' | 'my_vote'> {
	anonymous: boolean;
	hidden: boolean;
}
export interface LivePoll {
	id: string;
	question: string;
	options: string[];
	status: 'open' | 'closed';
	results: number[];
	total_votes: number;
	my_choice: number | null;
}
export interface PublicLiveAnnouncement {
	body: string;
	created_at: string;
}

export interface NetworkingPerson { full_name: string; university: string; course: string; year_of_study: string; skills: string[] }
export interface CareerBooth { id: string; company_name: string; contact_name: string; description: string; meeting_slots: string[]; capacity_per_slot: number }
export interface CareerMeeting { id: string; booth_id: string; company_name: string; starts_at: string; note: string; status: 'pending' | 'accepted' | 'declined' | 'cancelled' }
export interface ManagedCareerMeeting extends CareerMeeting { attendee_name: string; attendee_university: string }
export interface PassportEvent { event_id: string; event_title: string; event_type: EventType; starts_at: string; checked_in_at: string; skills: string[] }
export interface EventFeedback { rating: number; comment: string }
export interface ManagedFeedback extends EventFeedback { created_at: string }
export interface EventRecap { event_id: string; slug: string; title: string; summary: string; body: string; starts_at: string; ends_at: string; venue: string; mode: EventMode; skills: string[]; checked_in: number; feedback_count: number; average_rating: number | null; published_at: string }
export interface SeasonLeader { rank: number; full_name: string; university: string; events_attended: number; skills_practised: number; points: number }
export interface PublicPassport { full_name: string; university: string; course: string; event_records: { title: string; slug: string; type: EventType; starts_at: string; checked_in_at: string; skills: string[] }[]; skills: string[] }
export interface OpenBadgeRow { id: string; event_id: string; event_title: string; issued_at: string; revoked_at: string | null }
export interface ManagedOpenBadge { id: string; recipient_name: string; issued_at: string; revoked_at: string | null }
export interface EventEmailUsage { sent_today: number; queued: number; failed: number }
export interface OpenBadgeCredential {
	id: string;
	name: string;
	type: string[];
	issuer: { id: string; name: string };
	validFrom: string;
	credentialSubject: { id: string; name: string; achievement: { id: string; name: string; description: string } };
	proof?: { type: string; created: string; cryptosuite: string; proofPurpose: string; proofValue: string };
}
