// Mirrors the tables in supabase/01_schema.sql.

export type EventType = 'hackathon' | 'workshop' | 'bootcamp' | 'talk' | 'careers' | 'competition' | 'social';
export type EventMode = 'in_person' | 'online' | 'hybrid';
export type EventStatus = 'draft' | 'pending_review' | 'published' | 'cancelled';
export type RegStatus = 'pending' | 'approved' | 'waitlist' | 'declined' | 'cancelled';
export type MemberRole = 'admin' | 'organiser' | 'student_organiser' | 'checkin' | 'judge' | 'lecturer';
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
	avatar_path?: string | null;
	/** "What you do", e.g. "Year 2 Computer Science, UWL" (45). Required by the profile step. */
	headline: string;
	linkedin_url: string;
	github_url: string;
	website_url: string;
	/** X or Instagram. */
	social_url: string;
	/** Judge profile (45): shown on the site when show_as_judge is on. */
	job_title: string;
	organisation: string;
	bio: string;
	show_as_judge: boolean;
}

/** The links a person can add to their profile. */
export interface ProfileLinks {
	linkedin_url: string;
	github_url: string;
	website_url: string;
	/** X or Instagram. */
	social_url: string;
}

/** A team member as teammates and judges see them (45). Never an email address. */
export interface MemberCard extends ProfileLinks {
	user_id: string;
	full_name: string;
	headline: string;
	avatar_path: string | null;
}

/** A judge on the public "Meet the judges" list (45). */
export interface PublicJudge extends ProfileLinks {
	full_name: string;
	job_title: string;
	organisation: string;
	bio: string;
	avatar_path: string | null;
	/** 'lecturer' for a lecturer who also judges. */
	role: 'judge' | 'lecturer';
}

export interface AgendaItem {
	time: string;
	title: string;
	/** Which day of a multi-day event, counting from 1. Missing means day 1. */
	day?: number;
	/** Optional session details: who runs it, which partner, and a recording once it has happened. */
	speaker?: string;
	partner_id?: string;
	replay_url?: string;
}
export interface Perk {
	title: string;
	description?: string;
	url?: string;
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
	contact_name?: string | null;
	contact_email?: string | null;
	discord_handle?: string | null;
	discord_invite?: string | null;
	perks?: Perk[];
	results_published_at?: string | null;
	/** How the main competition is judged. Partner challenges always use the rubric. */
	judging_method?: JudgingMethod;
	/** Highest score per criterion: 10, or 5 for HackUWL (38_hackuwl_judging.sql). */
	score_max?: number;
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
	avatar_path?: string | null;
}

export interface Checkpoint {
	id: string;
	event_id: string;
	title: string;
	description: string;
	due_at: string;
	position: number;
	requirements?: CheckpointRequirement[];
	allow_late?: boolean;
}

export type RequirementKey = 'description' | 'repo_url' | 'slides_url' | 'video_url' | 'live_demo_url' | 'files'
	| 'tracks_selected' | 'team_confirmed' | 'social_post_url' | 'pitch_opt_in';
export interface CheckpointRequirement {
	key: RequirementKey;
	required: boolean;
}

/** A checkpoint, or the final project deadline, as shown on the hackathon home page. */
export interface CheckpointStep {
	id: string;
	title: string;
	description: string;
	due_at: string;
	final?: boolean;
	requirements?: CheckpointRequirement[];
	allow_late?: boolean;
}

export interface Criterion {
	id: string;
	event_id: string;
	name: string;
	description: string;
	weight: number;
	position: number;
	track_id?: string | null;
}

export interface Track {
	id: string;
	event_id: string;
	kind: 'main' | 'partner';
	name: string;
	brief: string;
	prize: string;
	position: number;
	partner_id: string | null;
	/** Main tracks only: teams may submit without a live link (e.g. hardware). */
	live_url_optional?: boolean;
}
export interface TeamState {
	team_id: string;
	members: (MemberCard & { confirmed: boolean })[];
	tracks: string[];
	channel_url: string | null;
	submissions: { checkpoint_id: string; data: Record<string, string | boolean>; submitted_at: string; late: boolean }[];
}
export interface CheckpointSubmissionRow {
	checkpoint_id: string;
	team_id: string;
	team_name: string;
	data: Record<string, string | boolean>;
	submitted_at: string;
	late: boolean;
}
export type Outcome = 'winner' | 'shortlisted' | 'not_placed';
export interface TeamResultRow { team_id: string; track_id: string | null; outcome: Outcome; placement: number | null }
export interface MyTeamResult {
	published_at: string;
	outcomes: { track_id: string | null; track_name: string | null; outcome: Outcome; placement: number | null }[];
	feedback: string[];
}
export interface PublicResult {
	track_id: string | null;
	track_name: string;
	track_kind: 'main' | 'partner';
	team_name: string;
	title: string | null;
	tagline: string | null;
	outcome: Outcome;
	placement: number | null;
	submission_id: string | null;
}
export interface EventQuestion {
	id: string;
	event_id: string;
	question: string;
	answer: string | null;
	answered_at: string | null;
	created_at: string;
}
export interface InboxQuestion {
	id: string;
	user_id: string;
	full_name: string;
	email: string | null;
	question: string;
	answer: string | null;
	answered_at: string | null;
	created_at: string;
}
export type PartnerTier = 'headline' | 'gold' | 'silver' | 'community' | 'guest';
export interface Partner {
	id: string;
	name: string;
	website: string | null;
	about: string;
	logo_path: string | null;
	created_by: string | null;
}
export interface EventPartner { event_id: string; partner_id: string; tier: PartnerTier; position: number; partner: Partner }
export interface PastPartner { id: string; name: string; website: string | null; logo_path: string | null; event_count: number }
export interface PartnerEnquiry {
	id: string;
	name: string;
	email: string;
	organisation: string;
	interest: 'sponsor' | 'workshop' | 'challenge' | 'hiring' | 'other';
	message: string;
	handled_at: string | null;
	created_at: string;
}
export interface PlatformStats { events: number; hackathons: number; tickets: number; attended: number; projects: number; partners: number }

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
	avatar_path?: string | null;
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
	logo_path?: string | null;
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
	/** The running project. Required except for tracks with live_url_optional (44). */
	live_url: string;
	track_id: string | null;
	/** The repo check couldn't open the repository when the team submitted. */
	repo_unreachable: boolean;
	technologies: string[];
	status: 'draft' | 'submitted';
	submitted_at: string | null;
	updated_at: string;
}
export interface ManagedSubmission extends Omit<TeamSubmission, 'id' | 'event_id'> {
	submission_id: string;
	event_id: string;
	team_name: string;
	logo_path?: string | null;
	members?: MemberCard[];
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
	logo_path: string | null;
	members: MemberCard[];
	/** The team's main track. */
	track_id: string | null;
	title: string;
	tagline: string;
	description: string;
	repository_url: string;
	demo_url: string;
	live_url: string;
	repo_unreachable: boolean;
	technologies: string[];
	/** This judge declared a conflict: no scores, can't score. */
	conflict: boolean;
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

export interface NetworkingPerson { full_name: string; university: string; course: string; year_of_study: string; skills: string[]; badges?: string[] }
export interface CareerBooth { id: string; company_name: string; contact_name: string; description: string; meeting_slots: string[]; capacity_per_slot: number }
export interface CareerMeeting { id: string; booth_id: string; company_name: string; starts_at: string; note: string; status: 'pending' | 'accepted' | 'declined' | 'cancelled' }
export interface ManagedCareerMeeting extends CareerMeeting { attendee_name: string; attendee_university: string }
export interface PassportEvent { event_id: string; event_title: string; event_type: EventType; starts_at: string; checked_in_at: string; skills: string[] }
export interface EventFeedback { rating: number; comment: string }
export interface ManagedFeedback extends EventFeedback { created_at: string }
export interface EventRecap { event_id: string; slug: string; title: string; summary: string; body: string; starts_at: string; ends_at: string; venue: string; mode: EventMode; skills: string[]; checked_in: number; feedback_count: number; average_rating: number | null; published_at: string }
export interface SeasonLeader { rank: number; full_name: string; university: string; events_attended: number; skills_practised: number; points: number; badges?: string[] }

// Achievement badges (36_achievements.sql)
export interface Achievement { badge_key: string; earned_at: string; event_id: string | null; event_title: string | null; event_slug: string | null; note: string; seen: boolean }
export interface AwardCandidate { user_id: string; full_name: string; team_name: string | null }
export interface AchievementAward { user_id: string; full_name: string; team_name: string | null; badge_key: string; note: string; earned_at: string; awarded_by_name: string }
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

export type JudgingMethod = 'rubric' | 'pairwise' | 'both';
export interface JudgePair { a: string | null; b: string | null; done: number; possible: number }
export interface JudgeComparison { winner_id: string; loser_id: string; judge_id: string }
export interface EmailQuota { sent_today: number; queued: number; to_everyone: number; to_confirmed: number; to_waitlist: number }
export type QuestClaimStatus = 'pending' | 'approved' | 'rejected';
export interface Quest { id: string; title: string; description: string; points: number; claim_status: QuestClaimStatus | null; proof_url: string | null }
export interface QuestClaim { id: string; quest_id: string; quest_title: string; points: number; team_id: string; team_name: string; claimed_by_name: string; proof_url: string; note: string; status: QuestClaimStatus; created_at: string }
export interface QuestLeader { team_id: string; team_name: string; points: number; quests: number }
export type MentorStatus = 'open' | 'claimed' | 'resolved' | 'cancelled';
export interface MyMentorRequest { id: string; topic: string; details: string; location: string; status: MentorStatus; mentor_name: string; created_at: string; queue_position: number | null }
export interface MentorRequest { id: string; requester_name: string; team_name: string | null; topic: string; details: string; location: string; status: MentorStatus; mentor_name: string; created_at: string; updated_at: string }
export type ProposalStatus = 'new' | 'accepted' | 'declined';
export interface MyProposal { id: string; title: string; type: EventType; host_name: string | null; status: ProposalStatus; reviewer_note: string; event_id: string | null; created_at: string }
export interface ReviewProposal { id: string; title: string; type: EventType; summary: string; preferred_when: string; will_help: boolean; host_id: string | null; host_name: string | null; proposer_name: string; proposer_email: string; status: ProposalStatus; reviewer_note: string; event_id: string | null; created_at: string }

/** One row of the hackathon leaderboard (40_hackathon_leaderboard.sql). */
export interface LeaderboardRow {
	rank: number | null;
	team_id: string;
	team_name: string;
	logo_path: string | null;
	submission_id: string;
	title: string;
	tagline: string;
	track_name: string | null;
	/** Wins: 'Overall' or a track's name, with the placement if one was set. */
	awards: { track: string; placement: number | null }[];
	/** Scores, judge counts and breakdowns: organisers and lecturers only (44). Null for everyone else. */
	score: number | null;
	secure_score: number | null;
	judge_count: number | null;
	is_mine: boolean;
	draft: boolean;
	breakdown: { criterion: string; weight: number; average: number }[] | null;
}

/** One row of the live, progress-only leaderboard (44_leaderboard_phases_and_submissions.sql). Never has scores. */
export interface LiveLeaderboardRow {
	rank: number;
	team_id: string;
	team_name: string;
	logo_path: string | null;
	track_name: string | null;
	/** Titles of the checkpoints the team has submitted, in order. */
	checkpoints: string[];
	project_submitted: boolean;
	quests: number;
	is_mine: boolean;
}

/** Judging progress per judge, without email addresses (42_studio_roles.sql). */
export interface JudgeProgress {
	judge_id: string;
	full_name: string;
	/** Empty: the judge sees every team. */
	assigned_teams: string[];
	to_score: number;
	scored: number;
}
/** A judge or lecturer for one event, or a pending invitation. */
export interface StudioPerson {
	id: string;
	kind: 'member' | 'invite';
	role: 'judge' | 'lecturer';
	user_id: string | null;
	full_name: string;
	email: string;
	created_at: string;
	/** An organiser hid them from the public judges list. */
	hidden_from_site: boolean;
	/** They ticked "Show me as a judge". */
	opted_in: boolean;
	/** Name, title and organisation are filled in. */
	profile_done: boolean;
}
