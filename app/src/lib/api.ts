import { badgeWorkerBase, supabase } from './supabase';
import type {
	Announcement, Checkpoint, Criterion, EventRegistrationRow, Host, ManagedEvent, Registration,
	RegStatus, TeamRow, Ticket, UwlEvent, MemberRole, Audience, EventTeam, TeamMatchPreview,
	TeamSubmission, ManagedSubmission, PublicSubmission, JudgeEvent, JudgeAssignment,
	JudgeSubmission, JudgingResult, JudgeFeedback, PeopleChoiceTally, LiveQuestion,
	StudioLiveQuestion, LivePoll, PublicLiveAnnouncement, NetworkingPerson, CareerBooth, CareerMeeting, ManagedCareerMeeting, PassportEvent,
	EventFeedback, ManagedFeedback, EventRecap, SeasonLeader, PublicPassport, OpenBadgeRow, ManagedOpenBadge, OpenBadgeCredential, EventEmailUsage
} from './types';

const EVENT_COLS = '*, host:hosts!events_host_id_fkey(name), cohost:hosts!events_cohost_id_fkey(name)';

function must<T>(r: { data: T | null; error: { message: string } | null }): T {
	if (r.error) throw new Error(r.error.message);
	return r.data as T;
}

// ---------- hosts ----------
let hostCache: Promise<Host[]> | null = null;
export function hosts(): Promise<Host[]> {
	if (!hostCache) {
		hostCache = (async () => {
			const r = await supabase.from('hosts').select('id,name,kind').order('name');
			if (r.error) {
				hostCache = null;
				throw new Error(r.error.message);
			}
			return r.data as Host[];
		})();
	}
	return hostCache;
}

// ---------- public events ----------
export async function publishedEvents(opts: { from?: string; to?: string; past?: boolean } = {}): Promise<UwlEvent[]> {
	let q = supabase.from('events').select(EVENT_COLS).eq('status', 'published');
	const now = new Date().toISOString();
	if (opts.past) q = q.lt('ends_at', now).order('starts_at', { ascending: false }).limit(60);
	else q = q.gte('ends_at', opts.from ?? now).order('starts_at', { ascending: true }).limit(200);
	return must(await q) as UwlEvent[];
}

export async function eventBySlug(slug: string): Promise<UwlEvent | null> {
	return (must(await supabase.from('events').select(EVENT_COLS).eq('slug', slug).maybeSingle()) as UwlEvent) ?? null;
}

export async function eventById(id: string): Promise<UwlEvent | null> {
	return (must(await supabase.from('events').select(EVENT_COLS).eq('id', id).maybeSingle()) as UwlEvent) ?? null;
}

/** Places taken, by event id. */
export async function going(ids: string[]): Promise<Record<string, number>> {
	if (!ids.length) return {};
	const rows = must(await supabase.rpc('event_going', { p_events: ids })) as { event_id: string; going: number }[];
	return Object.fromEntries(rows.map((r) => [r.event_id, r.going]));
}

// ---------- tickets ----------
export async function myRegistrations(userId: string): Promise<(Registration & { event: UwlEvent })[]> {
	// Filter by user: organisers can also read other people's registrations for their events.
	const r = await supabase
		.from('registrations')
		.select(`*, event:events(${EVENT_COLS})`)
		.eq('user_id', userId)
		.neq('status', 'cancelled')
		.order('created_at', { ascending: false });
	return (must(r) as (Registration & { event: UwlEvent })[]).filter((x) => x.event);
}

export async function myRegistration(eventId: string, userId: string): Promise<Registration | null> {
	return (must(
		await supabase.from('registrations').select('*').eq('event_id', eventId).eq('user_id', userId).maybeSingle()
	) as Registration) ?? null;
}

export async function register(eventId: string, needs: string, partnerConsent: boolean, networking: boolean) {
	return must(await supabase.rpc('register_for_event', {
		p_event: eventId, p_needs: needs, p_partner_consent: partnerConsent, p_networking: networking
	})) as Registration;
}

export async function cancelRegistration(eventId: string) {
	must(await supabase.rpc('cancel_registration', { p_event: eventId }));
}

export async function myTicket(eventId: string): Promise<Ticket | null> {
	return must(await supabase.rpc('my_ticket', { p_event: eventId })) as Ticket | null;
}

export async function myCalendarFeedToken(): Promise<string> {
	return must(await supabase.rpc('my_calendar_feed_token', {})) as string;
}
export async function resetCalendarFeedToken(): Promise<string> {
	return must(await supabase.rpc('reset_calendar_feed_token', {})) as string;
}

// ---------- networking, careers and attendance passport ----------
export async function eventNetworkingDirectory(eventId: string): Promise<NetworkingPerson[]> {
	return must(await supabase.rpc('event_networking_directory', { p_event: eventId })) as NetworkingPerson[];
}
export async function careerBoothsPublic(eventId: string): Promise<CareerBooth[]> {
	return must(await supabase.rpc('career_booths_public', { p_event: eventId })) as CareerBooth[];
}
export async function myCareerMeetings(eventId: string): Promise<CareerMeeting[]> {
	return must(await supabase.rpc('my_career_meetings', { p_event: eventId })) as CareerMeeting[];
}
export async function bookCareerMeeting(boothId: string, slot: string, note: string): Promise<string> {
	return must(await supabase.rpc('book_career_meeting', { p_booth: boothId, p_slot: slot, p_note: note })) as string;
}
export async function cancelCareerMeeting(meetingId: string) {
	must(await supabase.rpc('cancel_career_meeting', { p_meeting: meetingId }));
}
export async function careerBoothsManage(eventId: string): Promise<CareerBooth[]> {
	return must(await supabase.rpc('career_booths_manage', { p_event: eventId })) as CareerBooth[];
}
export async function saveCareerBooth(eventId: string, id: string | null, company: string, contact: string, description: string, slots: string[], capacity: number): Promise<string> {
	return must(await supabase.rpc('save_career_booth', { p_event: eventId, p_id: id, p_company: company, p_contact: contact, p_description: description, p_slots: slots, p_capacity: capacity })) as string;
}
export async function deleteCareerBooth(id: string) {
	must(await supabase.rpc('delete_career_booth', { p_booth: id }));
}
export async function careerMeetingsManage(eventId: string): Promise<ManagedCareerMeeting[]> {
	return must(await supabase.rpc('career_meetings_manage', { p_event: eventId })) as ManagedCareerMeeting[];
}
export async function setCareerMeetingStatus(id: string, status: 'accepted' | 'declined') {
	must(await supabase.rpc('set_career_meeting_status', { p_meeting: id, p_status: status }));
}
export async function mySkillsPassport(): Promise<PassportEvent[]> {
	return must(await supabase.rpc('my_skills_passport', {})) as PassportEvent[];
}
export async function submitEventFeedback(eventId: string, rating: number, comment: string) {
	must(await supabase.rpc('submit_event_feedback', { p_event: eventId, p_rating: rating, p_comment: comment }));
}
export async function myEventFeedback(eventId: string): Promise<EventFeedback | null> {
	const rows = must(await supabase.rpc('my_event_feedback', { p_event: eventId })) as EventFeedback[];
	return rows[0] ?? null;
}
export async function eventFeedbackManage(eventId: string): Promise<ManagedFeedback[]> {
	return must(await supabase.rpc('event_feedback_manage', { p_event: eventId })) as ManagedFeedback[];
}
export async function saveEventRecap(eventId: string, body: string, published: boolean) {
	must(await supabase.rpc('save_event_recap', { p_event: eventId, p_body: body, p_published: published }));
}
export async function eventRecapManage(eventId: string): Promise<{ body: string; published: boolean; published_at: string | null } | null> {
	const rows = must(await supabase.rpc('event_recap_manage', { p_event: eventId })) as { body: string; published: boolean; published_at: string | null }[];
	return rows[0] ?? null;
}
export async function publicEventRecap(slug: string): Promise<EventRecap | null> {
	const rows = must(await supabase.rpc('public_event_recap', { p_slug: slug })) as EventRecap[];
	return rows[0] ?? null;
}
export async function seasonLeaderboard(start: string, end: string): Promise<SeasonLeader[]> {
	return must(await supabase.rpc('season_leaderboard', { p_start: start, p_end: end })) as SeasonLeader[];
}
export async function setLeaderboardOptIn(enabled: boolean) {
	must(await supabase.rpc('set_leaderboard_opt_in', { p_enabled: enabled }));
}
export async function setPublicPassport(enabled: boolean): Promise<string | null> {
	return must(await supabase.rpc('set_public_passport', { p_enabled: enabled })) as string | null;
}
export async function myPublicPassport(): Promise<string | null> {
	return must(await supabase.rpc('my_public_passport', {})) as string | null;
}
export async function publicSkillsPassport(token: string): Promise<PublicPassport | null> {
	const rows = must(await supabase.rpc('public_skills_passport', { p_token: token })) as PublicPassport[];
	return rows[0] ?? null;
}
export async function myOpenBadges(): Promise<OpenBadgeRow[]> {
	return must(await supabase.rpc('my_open_badges', {})) as OpenBadgeRow[];
}
export async function issueAttendanceBadge(eventId: string): Promise<{ id: string; credential: OpenBadgeCredential; existing: boolean }> {
	if (!badgeWorkerBase) throw new Error('The Open Badges issuer has not been configured yet.');
	const session = (await supabase.auth.getSession()).data.session;
	if (!session) throw new Error('Sign in to issue your attendance badge.');
	const response = await fetch(`${badgeWorkerBase}/issue`, {
		method: 'POST', headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
		body: JSON.stringify({ eventId })
	});
	const result = await response.json() as { id?: string; credential?: OpenBadgeCredential; existing?: boolean; error?: string };
	if (!response.ok || !result.credential || !result.id) throw new Error(result.error ?? 'The badge could not be issued.');
	return result as { id: string; credential: OpenBadgeCredential; existing: boolean };
}
export async function publicOpenBadge(id: string): Promise<OpenBadgeCredential | null> {
	if (!badgeWorkerBase) throw new Error('The Open Badges issuer has not been configured yet.');
	const response = await fetch(`${badgeWorkerBase}/credentials/${encodeURIComponent(id)}`);
	if (response.status === 404) return null;
	if (!response.ok) throw new Error(response.status === 410 ? 'This credential has been revoked.' : 'The credential could not be loaded.');
	return await response.json() as OpenBadgeCredential;
}
export async function verifyOpenBadge(credential: OpenBadgeCredential): Promise<{ valid: boolean; revoked?: boolean; reason?: string; credential?: OpenBadgeCredential }> {
	if (!badgeWorkerBase) throw new Error('The Open Badges issuer has not been configured yet.');
	const response = await fetch(`${badgeWorkerBase}/verify`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(credential) });
	const result = await response.json() as { valid: boolean; revoked?: boolean; reason?: string; credential?: OpenBadgeCredential; error?: string };
	if (!response.ok) throw new Error(result.error ?? 'Credential verification failed.');
	return result;
}
export async function revokeMyOpenBadge(id: string) {
	must(await supabase.rpc('revoke_my_open_badge', { p_badge: id }));
}
export async function eventBadgesManage(eventId: string): Promise<ManagedOpenBadge[]> {
	return must(await supabase.rpc('event_badges_manage', { p_event: eventId })) as ManagedOpenBadge[];
}
export async function revokeEventBadge(id: string) {
	must(await supabase.rpc('revoke_event_badge', { p_badge: id }));
}

// ---------- announcements ----------
export async function announcements(eventId: string): Promise<Announcement[]> {
	return must(await supabase.from('announcements').select('*').eq('event_id', eventId)
		.order('created_at', { ascending: false }).limit(50)) as Announcement[];
}

export async function myAnnouncements(eventIds: string[]): Promise<Announcement[]> {
	if (!eventIds.length) return [];
	return must(await supabase.from('announcements').select('*').in('event_id', eventIds)
		.order('created_at', { ascending: false }).limit(30)) as Announcement[];
}

export async function postAnnouncement(eventId: string, body: string, audience: Audience, userId: string) {
	must(await supabase.from('announcements').insert({ event_id: eventId, body, audience, created_by: userId }));
}

export async function eventEmailUsage(eventId: string): Promise<EventEmailUsage> {
	const rows = must(await supabase.rpc('event_email_usage', { p_event: eventId })) as EventEmailUsage[];
	return rows[0] ?? { sent_today: 0, queued: 0, failed: 0 };
}

export async function deleteAnnouncement(id: string) {
	must(await supabase.from('announcements').delete().eq('id', id));
}

// ---------- follows ----------
export async function myFollows(): Promise<string[]> {
	return (must(await supabase.from('follows').select('host_id')) as { host_id: string }[]).map((r) => r.host_id);
}
export async function setFollow(userId: string, hostId: string, on: boolean) {
	if (on) must(await supabase.from('follows').upsert({ user_id: userId, host_id: hostId }));
	else must(await supabase.from('follows').delete().eq('user_id', userId).eq('host_id', hostId));
}

// ---------- studio ----------
export async function managedEvents(): Promise<ManagedEvent[]> {
	return must(await supabase.rpc('managed_events')) as ManagedEvent[];
}

export async function eventRegistrations(eventId: string): Promise<EventRegistrationRow[]> {
	return must(await supabase.rpc('event_registrations', { p_event: eventId })) as EventRegistrationRow[];
}

export interface GuestImportResult { added: number; matched: number; skipped: number }
export async function importGuests(eventId: string, rows: { name: string; email: string }[]): Promise<GuestImportResult> {
	const result = must(await supabase.rpc('import_guests', { p_event: eventId, p_rows: rows })) as GuestImportResult[];
	if (!result.length) throw new Error('The import did not return a result.');
	return result[0];
}

export async function setRegistrationStatus(regId: string, status: RegStatus) {
	return must(await supabase.rpc('set_registration_status', { p_registration: regId, p_status: status })) as Registration;
}

export type EventInput = Partial<Omit<UwlEvent, 'id' | 'created_at' | 'updated_at' | 'host' | 'cohost' | 'created_by'>>;

export async function createEvent(input: EventInput): Promise<UwlEvent> {
	return must(await supabase.from('events').insert(input).select(EVENT_COLS).single()) as UwlEvent;
}

export async function updateEvent(id: string, patch: EventInput): Promise<UwlEvent> {
	return must(await supabase.from('events').update(patch).eq('id', id).select(EVENT_COLS).single()) as UwlEvent;
}

export async function deleteEvent(id: string) {
	must(await supabase.from('events').delete().eq('id', id));
}

export async function pendingReview(): Promise<UwlEvent[]> {
	return must(await supabase.from('events').select(EVENT_COLS).eq('status', 'pending_review')
		.order('updated_at', { ascending: true })) as UwlEvent[];
}

/** Upload a banner or logo and return its storage path. */
export async function uploadMedia(eventId: string, kind: 'banner' | 'logo', blob: Blob, ext: string): Promise<string> {
	const path = `events/${eventId}/${kind}-${Date.now().toString(36)}.${ext}`;
	must(await supabase.storage.from('event-media').upload(path, blob, { contentType: blob.type, upsert: false }));
	return path;
}
export async function removeMedia(path: string) {
	await supabase.storage.from('event-media').remove([path]);
}

// ---------- check-in ----------
export interface CheckInResult {
	ok: boolean;
	message: string;
	name?: string;
	university?: string;
	already?: boolean;
}
export async function checkIn(eventId: string, token: string, scannedAt?: string): Promise<CheckInResult> {
	return must(await supabase.rpc('check_in', { p_event: eventId, p_token: token, p_scanned_at: scannedAt ?? null })) as CheckInResult;
}
export interface RosterRow {
	ticket_code: string;
	full_name: string;
	university: string;
	checked_in_at: string | null;
}
export async function checkinRoster(eventId: string): Promise<RosterRow[]> {
	return must(await supabase.rpc('checkin_roster', { p_event: eventId })) as RosterRow[];
}

// ---------- competition settings ----------
export async function checkpoints(eventId: string): Promise<Checkpoint[]> {
	return must(await supabase.from('event_checkpoints').select('*').eq('event_id', eventId).order('due_at')) as Checkpoint[];
}
export async function saveCheckpoint(c: Partial<Checkpoint> & { event_id: string }) {
	const { id, ...rest } = c;
	if (id) must(await supabase.from('event_checkpoints').update(rest).eq('id', id));
	else must(await supabase.from('event_checkpoints').insert(rest));
}
export async function deleteCheckpoint(id: string) {
	must(await supabase.from('event_checkpoints').delete().eq('id', id));
}

export async function criteria(eventId: string): Promise<Criterion[]> {
	return must(await supabase.from('judging_criteria').select('*').eq('event_id', eventId).order('position')) as Criterion[];
}
export async function saveCriterion(c: Partial<Criterion> & { event_id: string }) {
	const { id, ...rest } = c;
	if (id) must(await supabase.from('judging_criteria').update(rest).eq('id', id));
	else must(await supabase.from('judging_criteria').insert(rest));
}
export async function deleteCriterion(id: string) {
	must(await supabase.from('judging_criteria').delete().eq('id', id));
}

// ---------- team ----------
export async function teamList(): Promise<TeamRow[]> {
	return must(await supabase.rpc('team_list')) as TeamRow[];
}
export async function eventTeams(eventId: string): Promise<EventTeam[]> {
	return must(await supabase.rpc('event_teams', { p_event: eventId })) as EventTeam[];
}
export async function createTeam(eventId: string, name: string, idea: string, lookingFor: string[]) {
	return must(await supabase.rpc('create_team', { p_event: eventId, p_name: name, p_idea: idea, p_looking_for: lookingFor })) as string;
}
export async function updateTeam(teamId: string, name: string, idea: string, lookingFor: string[]) {
	must(await supabase.rpc('update_team', { p_team: teamId, p_name: name, p_idea: idea, p_looking_for: lookingFor }));
}
export async function rotateTeamInvite(teamId: string): Promise<string> {
	return must(await supabase.rpc('rotate_team_invite', { p_team: teamId })) as string;
}
export async function joinTeamByCode(code: string): Promise<string> {
	return must(await supabase.rpc('join_team_by_code', { p_code: code })) as string;
}
export async function requestTeamJoin(teamId: string, message = ''): Promise<string> {
	return must(await supabase.rpc('request_team_join', { p_team: teamId, p_message: message })) as string;
}
export async function decideTeamJoinRequest(requestId: string, approve: boolean) {
	must(await supabase.rpc('decide_team_join_request', { p_request: requestId, p_approve: approve }));
}
export async function withdrawTeamJoinRequest(requestId: string) {
	must(await supabase.rpc('withdraw_team_join_request', { p_request: requestId }));
}
export async function transferTeamCaptain(teamId: string, userId: string) {
	must(await supabase.rpc('transfer_team_captain', { p_team: teamId, p_new_captain: userId }));
}
export async function leaveTeam(teamId: string) {
	must(await supabase.rpc('leave_team', { p_team: teamId }));
}
export async function teamMatchOptIn(eventId: string): Promise<boolean> {
	return must(await supabase.rpc('my_team_match_opt_in', { p_event: eventId })) as boolean;
}
export async function setTeamMatchOptIn(eventId: string, optIn: boolean): Promise<boolean> {
	return must(await supabase.rpc('set_team_match_opt_in', { p_event: eventId, p_opt_in: optIn })) as boolean;
}
export async function teamMatchOptInCount(eventId: string): Promise<number> {
	return must(await supabase.rpc('team_match_optin_count', { p_event: eventId })) as number;
}
export async function previewTeamMatches(eventId: string): Promise<TeamMatchPreview> {
	const rows = must(await supabase.rpc('preview_team_matches', { p_event: eventId })) as TeamMatchPreview[];
	if (!rows.length) throw new Error('No preview was returned.');
	return rows[0];
}
export async function confirmTeamMatch(previewId: string): Promise<number> {
	return must(await supabase.rpc('confirm_team_match', { p_preview: previewId })) as number;
}
export async function myTeamSubmission(eventId: string): Promise<TeamSubmission | null> {
	return must(await supabase.rpc('my_team_submission', { p_event: eventId })) as TeamSubmission | null;
}
export async function saveTeamSubmission(eventId: string, submission: Omit<TeamSubmission, 'id' | 'event_id' | 'team_id' | 'status' | 'submitted_at' | 'updated_at'>, submit: boolean): Promise<string> {
	return must(await supabase.rpc('save_team_submission', {
		p_event: eventId, p_title: submission.title, p_tagline: submission.tagline,
		p_description: submission.description, p_repository_url: submission.repository_url,
		p_demo_url: submission.demo_url, p_technologies: submission.technologies, p_submit: submit
	})) as string;
}
export async function eventSubmissions(eventId: string): Promise<ManagedSubmission[]> {
	return must(await supabase.rpc('event_submissions', { p_event: eventId })) as ManagedSubmission[];
}
export async function publicEventSubmissions(eventId: string): Promise<PublicSubmission[]> {
	return must(await supabase.rpc('public_event_showcase', { p_event: eventId })) as PublicSubmission[];
}
export async function myJudgingEvents(): Promise<JudgeEvent[]> {
	return must(await supabase.rpc('my_judging_events')) as JudgeEvent[];
}
export async function judgeEventSubmissions(eventId: string): Promise<JudgeSubmission[]> {
	return must(await supabase.rpc('judge_event_submissions', { p_event: eventId })) as JudgeSubmission[];
}
export async function submitJudgeScore(submissionId: string, scores: Record<string, number>, comment: string) {
	must(await supabase.rpc('submit_judge_score', { p_submission: submissionId, p_scores: scores, p_comment: comment }));
}
export async function declareJudgeConflict(submissionId: string, reason: string) {
	must(await supabase.rpc('declare_judge_conflict', { p_submission: submissionId, p_reason: reason }));
}
export async function inviteEventJudge(eventId: string, email: string): Promise<string> {
	return must(await supabase.rpc('invite_event_judge', { p_event: eventId, p_email: email })) as string;
}
export async function eventJudges(eventId: string): Promise<JudgeAssignment[]> {
	return must(await supabase.rpc('event_judges', { p_event: eventId })) as JudgeAssignment[];
}
export async function removeEventJudge(eventId: string, kind: JudgeAssignment['kind'], id: string) {
	must(await supabase.rpc('remove_event_judge', { p_event: eventId, p_kind: kind, p_id: id }));
}
export async function judgingResults(eventId: string): Promise<JudgingResult[]> {
	return must(await supabase.rpc('judging_results', { p_event: eventId })) as JudgingResult[];
}
export async function eventJudgeFeedback(eventId: string): Promise<JudgeFeedback[]> {
	return must(await supabase.rpc('event_judge_feedback', { p_event: eventId })) as JudgeFeedback[];
}
export async function peopleChoiceTallies(eventId: string): Promise<PeopleChoiceTally[]> {
	return must(await supabase.rpc('people_choice_tallies', { p_event: eventId })) as PeopleChoiceTally[];
}
export async function setPeopleChoiceVotes(submissionId: string, votes: number): Promise<number> {
	return must(await supabase.rpc('set_people_choice_votes', { p_submission: submissionId, p_votes: votes })) as number;
}
export async function publicLiveQuestions(eventId: string): Promise<LiveQuestion[]> {
	return must(await supabase.rpc('public_live_questions', { p_event: eventId })) as LiveQuestion[];
}
export async function askLiveQuestion(eventId: string, question: string, anonymous: boolean): Promise<string> {
	return must(await supabase.rpc('ask_live_question', { p_event: eventId, p_question: question, p_anonymous: anonymous })) as string;
}
export async function setLiveQuestionVote(questionId: string, vote: boolean): Promise<number> {
	return must(await supabase.rpc('set_live_question_vote', { p_question: questionId, p_vote: vote })) as number;
}
export async function studioLiveQuestions(eventId: string): Promise<StudioLiveQuestion[]> {
	return must(await supabase.rpc('studio_live_questions', { p_event: eventId })) as StudioLiveQuestion[];
}
export async function moderateLiveQuestion(questionId: string, hidden: boolean, answer: string) {
	must(await supabase.rpc('moderate_live_question', { p_question: questionId, p_hidden: hidden, p_answer: answer }));
}
export async function publicLivePoll(eventId: string): Promise<LivePoll | null> {
	return must(await supabase.rpc('public_live_poll', { p_event: eventId })) as LivePoll | null;
}
export async function createLivePoll(eventId: string, question: string, options: string[]): Promise<string> {
	return must(await supabase.rpc('create_live_poll', { p_event: eventId, p_question: question, p_options: options })) as string;
}
export async function closeLivePoll(pollId: string) {
	must(await supabase.rpc('close_live_poll', { p_poll: pollId }));
}
export async function castLivePollVote(pollId: string, option: number): Promise<number> {
	return must(await supabase.rpc('cast_live_poll_vote', { p_poll: pollId, p_option: option })) as number;
}
export async function publicLiveAnnouncements(eventId: string): Promise<PublicLiveAnnouncement[]> {
	return must(await supabase.rpc('public_live_announcements', { p_event: eventId })) as PublicLiveAnnouncement[];
}
export async function inviteMember(email: string, role: MemberRole, hostId: string | null, eventId: string | null) {
	return must(await supabase.rpc('invite_member', { p_email: email, p_role: role, p_host: hostId, p_event: eventId })) as string;
}
export async function removeMember(kind: string, id: string) {
	must(await supabase.rpc('remove_member', { p_kind: kind, p_id: id }));
}
