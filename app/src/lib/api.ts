import { badgeWorkerBase, supabase } from './supabase';
import type {
	Achievement, AchievementAward, AwardCandidate,
	Announcement, Checkpoint, Criterion, EventRegistrationRow, Host, ManagedEvent, Registration,
	RegStatus, TeamRow, Ticket, UwlEvent, MemberRole, Audience, EventTeam, TeamMatchPreview, LeaderboardRow, LiveLeaderboardRow, JudgeProgress, StudioPerson,
	TeamSubmission, ManagedSubmission, PublicSubmission, JudgeEvent, JudgeAssignment,
	JudgeSubmission, JudgingResult, JudgeFeedback, PeopleChoiceTally, LiveQuestion,
	StudioLiveQuestion, LivePoll, PublicLiveAnnouncement, NetworkingPerson, CareerBooth, CareerMeeting, ManagedCareerMeeting, PassportEvent,
	EventFeedback, ManagedFeedback, EventRecap, SeasonLeader, PublicPassport, OpenBadgeRow, ManagedOpenBadge, OpenBadgeCredential, EventEmailUsage,
	Track, TeamState, CheckpointSubmissionRow, TeamResultRow, MyTeamResult, PublicResult, Outcome, EventQuestion, InboxQuestion,
	Partner, EventPartner, PartnerTier, PastPartner, PartnerEnquiry, PlatformStats, JudgingMethod, JudgePair, JudgeComparison, EmailQuota,
	Quest, QuestClaim, QuestLeader, MyMentorRequest, MentorRequest, MyProposal, ReviewProposal, EventType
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

/** The next public event that hasn't ended (as TermLine's "Next up"), for the footer card. */
export async function nextPublicEvent(): Promise<UwlEvent | null> {
	const rows = must(await supabase.from('events').select(EVENT_COLS).eq('status', 'published').gte('ends_at', new Date().toISOString()).order('starts_at', { ascending: true }).limit(1)) as UwlEvent[];
	return rows[0] ?? null;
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
/** The hackathon ranking: empty until results are published, except for organisers (a draft). Scores only for organisers and lecturers. */
export async function eventLeaderboard(eventId: string): Promise<LeaderboardRow[]> {
	const rows = must(await supabase.rpc('event_leaderboard', { p_event: eventId })) as LeaderboardRow[];
	return rows.map((r) => ({ ...r, awards: r.awards ?? [], score: r.score === null ? null : Number(r.score), secure_score: r.secure_score === null ? null : Number(r.secure_score) }));
}
/** The live, progress-only ranking during the hack: checkpoints, project submitted, quests. Never scores. */
export async function eventLiveLeaderboard(eventId: string): Promise<LiveLeaderboardRow[]> {
	return must(await supabase.rpc('event_live_leaderboard', { p_event: eventId })) as LiveLeaderboardRow[];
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

export async function emailQuotaToday(eventId: string): Promise<EmailQuota> {
	const rows = must(await supabase.rpc('email_quota_today', { p_event: eventId })) as EmailQuota[];
	return rows[0] ?? { sent_today: 0, queued: 0, to_everyone: 0, to_confirmed: 0, to_waitlist: 0 };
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
		p_demo_url: submission.demo_url, p_technologies: submission.technologies, p_submit: submit,
		p_track: submission.track_id, p_live_url: submission.live_url, p_repo_unreachable: submission.repo_unreachable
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
export async function judgingProgress(eventId: string): Promise<JudgeProgress[]> {
	return must(await supabase.rpc('judging_progress', { p_event: eventId })) as JudgeProgress[];
}
/** Organisers: limit a judge to these teams. An empty list means every team. */
export async function setJudgeAssignments(eventId: string, judgeId: string, teamIds: string[]) {
	must(await supabase.rpc('set_judge_assignments', { p_event: eventId, p_judge: judgeId, p_teams: teamIds }));
}
/** Organisers: invite someone by email to judge or to view the event read-only (lecturer). */
export async function inviteEventMember(eventId: string, email: string, role: 'judge' | 'lecturer'): Promise<'added' | 'invited'> {
	return must(await supabase.rpc('invite_event_member', { p_event: eventId, p_email: email, p_role: role })) as 'added' | 'invited';
}
export async function eventStudioPeople(eventId: string): Promise<StudioPerson[]> {
	return must(await supabase.rpc('event_studio_people', { p_event: eventId })) as StudioPerson[];
}
export async function removeEventMember(eventId: string, kind: StudioPerson['kind'], id: string) {
	must(await supabase.rpc('remove_event_member', { p_event: eventId, p_kind: kind, p_id: id }));
}
/** The one-click invitation link. */
export async function acceptMemberInvite(token: string): Promise<{ role: 'judge' | 'lecturer'; event_id: string }> {
	return must(await supabase.rpc('accept_member_invite', { p_token: token })) as { role: 'judge' | 'lecturer'; event_id: string };
}
export async function removeEventJudge(eventId: string, kind: JudgeAssignment['kind'], id: string) {
	must(await supabase.rpc('remove_event_judge', { p_event: eventId, p_kind: kind, p_id: id }));
}
export async function judgingResults(eventId: string, trackId: string | null = null): Promise<(JudgingResult & { team_id: string })[]> {
	return must(await supabase.rpc('judging_results_for_track', { p_event: eventId, p_track: trackId })) as (JudgingResult & { team_id: string })[];
}
export async function judgeSubmissionTracks(eventId: string): Promise<Record<string, string[]>> {
	const rows = must(await supabase.rpc('judge_submission_tracks', { p_event: eventId })) as { submission_id: string; track_ids: string[] }[];
	return Object.fromEntries(rows.map((r) => [r.submission_id, r.track_ids ?? []]));
}
export async function eventJudgeFeedback(eventId: string): Promise<JudgeFeedback[]> {
	return must(await supabase.rpc('event_judge_feedback', { p_event: eventId })) as JudgeFeedback[];
}
export async function judgeEventMethod(eventId: string): Promise<JudgingMethod> {
	return ((must(await supabase.rpc('judge_event_method', { p_event: eventId })) as string) || 'rubric') as JudgingMethod;
}
export async function judgeNextPair(eventId: string, skip: string[] = []): Promise<JudgePair> {
	return must(await supabase.rpc('judge_next_pair', { p_event: eventId, p_skip: skip })) as JudgePair;
}
export async function submitJudgeComparison(winnerId: string, loserId: string) {
	must(await supabase.rpc('submit_judge_comparison', { p_winner: winnerId, p_loser: loserId }));
}
export async function eventJudgeComparisons(eventId: string): Promise<JudgeComparison[]> {
	return must(await supabase.rpc('event_judge_comparisons', { p_event: eventId })) as JudgeComparison[];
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

// ---------- tracks and checkpoint submissions ----------
export async function tracks(eventId: string): Promise<Track[]> {
	return must(await supabase.from('event_tracks').select('*').eq('event_id', eventId).order('position').order('created_at')) as Track[];
}
export async function saveTrack(t: Partial<Track> & { event_id: string }) {
	const { id, ...rest } = t;
	if (id) must(await supabase.from('event_tracks').update(rest).eq('id', id));
	else must(await supabase.from('event_tracks').insert(rest));
}
export async function deleteTrack(id: string) {
	must(await supabase.from('event_tracks').delete().eq('id', id));
}
export async function myTeamState(eventId: string): Promise<TeamState | null> {
	return must(await supabase.rpc('my_team_state', { p_event: eventId })) as TeamState | null;
}
export async function confirmTeamMembership(eventId: string, confirmed: boolean) {
	must(await supabase.rpc('confirm_team_membership', { p_event: eventId, p_confirmed: confirmed }));
}
export async function setTeamTracks(teamId: string, trackIds: string[]) {
	must(await supabase.rpc('set_team_tracks', { p_team: teamId, p_tracks: trackIds }));
}
export async function submitCheckpoint(checkpointId: string, data: Record<string, string | boolean>) {
	must(await supabase.rpc('submit_checkpoint', { p_checkpoint: checkpointId, p_data: data }));
}
export async function eventCheckpointSubmissions(eventId: string): Promise<CheckpointSubmissionRow[]> {
	return must(await supabase.rpc('event_checkpoint_submissions', { p_event: eventId })) as CheckpointSubmissionRow[];
}
export async function eventTeamTracks(eventId: string): Promise<{ team_id: string; track_id: string }[]> {
	return must(await supabase.rpc('event_team_tracks', { p_event: eventId })) as { team_id: string; track_id: string }[];
}

// ---------- results ----------
export async function eventTeamResults(eventId: string): Promise<TeamResultRow[]> {
	return must(await supabase.rpc('event_team_results', { p_event: eventId })) as TeamResultRow[];
}
export async function setTeamResult(eventId: string, teamId: string, trackId: string | null, outcome: Outcome | null, placement: number | null) {
	must(await supabase.rpc('set_team_result', { p_event: eventId, p_team: teamId, p_track: trackId, p_outcome: outcome ?? '', p_placement: placement }));
}
export async function publishResults(eventId: string, publish: boolean): Promise<number> {
	return must(await supabase.rpc('publish_results', { p_event: eventId, p_publish: publish })) as number;
}
export async function myTeamResult(eventId: string): Promise<MyTeamResult | null> {
	return must(await supabase.rpc('my_team_result', { p_event: eventId })) as MyTeamResult | null;
}
export async function publicEventResults(eventId: string): Promise<PublicResult[]> {
	return must(await supabase.rpc('public_event_results', { p_event: eventId })) as PublicResult[];
}

// ---------- questions to the organiser ----------
export async function askEventQuestion(eventId: string, question: string): Promise<string> {
	return must(await supabase.rpc('ask_event_question', { p_event: eventId, p_question: question })) as string;
}
export async function myEventQuestions(eventId: string, userId: string): Promise<EventQuestion[]> {
	return must(await supabase.from('event_questions').select('id,event_id,question,answer,answered_at,created_at')
		.eq('event_id', eventId).eq('user_id', userId).order('created_at', { ascending: false })) as EventQuestion[];
}
export async function eventQuestionInbox(eventId: string): Promise<InboxQuestion[]> {
	return must(await supabase.rpc('event_question_inbox', { p_event: eventId })) as InboxQuestion[];
}
export async function answerEventQuestion(questionId: string, answer: string) {
	must(await supabase.rpc('answer_event_question', { p_question: questionId, p_answer: answer }));
}
export async function setTeamChannel(teamId: string, url: string) {
	must(await supabase.rpc('set_team_channel', { p_team: teamId, p_url: url }));
}
export async function eventTeamChannels(eventId: string): Promise<Record<string, string | null>> {
	const rows = must(await supabase.rpc('event_team_channels', { p_event: eventId })) as { team_id: string; channel_url: string | null }[];
	return Object.fromEntries(rows.map((r) => [r.team_id, r.channel_url]));
}

// ---------- partners ----------
export async function allPartners(): Promise<Partner[]> {
	return must(await supabase.from('partners').select('*').order('name')) as Partner[];
}
export async function savePartner(p: Partial<Partner> & { name: string }, userId: string): Promise<Partner> {
	const { id, ...rest } = p;
	if (id) return must(await supabase.from('partners').update(rest).eq('id', id).select('*').single()) as Partner;
	return must(await supabase.from('partners').insert({ ...rest, created_by: userId }).select('*').single()) as Partner;
}
export async function uploadPartnerLogo(partnerId: string, blob: Blob, ext: string): Promise<string> {
	const path = `partners/${partnerId}/logo-${Date.now().toString(36)}.${ext}`;
	must(await supabase.storage.from('event-media').upload(path, blob, { contentType: blob.type, upsert: false }));
	return path;
}
export async function eventPartners(eventId: string): Promise<EventPartner[]> {
	return must(await supabase.from('event_partners').select('*, partner:partners(*)').eq('event_id', eventId)
		.order('position').order('created_at')) as EventPartner[];
}
export async function setEventPartner(eventId: string, partnerId: string, tier: PartnerTier, position = 0) {
	must(await supabase.from('event_partners').upsert({ event_id: eventId, partner_id: partnerId, tier, position }));
}
export async function removeEventPartner(eventId: string, partnerId: string) {
	must(await supabase.from('event_partners').delete().eq('event_id', eventId).eq('partner_id', partnerId));
}
export async function publicPastPartners(): Promise<PastPartner[]> {
	return must(await supabase.rpc('public_past_partners')) as PastPartner[];
}
export async function publicPlatformStats(): Promise<PlatformStats> {
	return must(await supabase.rpc('public_platform_stats')) as PlatformStats;
}
export async function submitPartnerEnquiry(e: { name: string; email: string; organisation: string; interest: string; message: string }) {
	must(await supabase.rpc('submit_partner_enquiry', {
		p_name: e.name, p_email: e.email, p_organisation: e.organisation, p_interest: e.interest, p_message: e.message
	}));
}
export async function partnerEnquiries(): Promise<PartnerEnquiry[]> {
	return must(await supabase.rpc('partner_enquiry_list')) as PartnerEnquiry[];
}
export async function markPartnerEnquiry(id: string, handled: boolean) {
	must(await supabase.rpc('mark_partner_enquiry', { p_id: id, p_handled: handled }));
}

// ---------- quests and mentors ----------
export async function questsForMe(eventId: string): Promise<Quest[]> {
	return must(await supabase.rpc('event_quests_for_me', { p_event: eventId })) as Quest[];
}
export async function saveQuest(eventId: string, id: string | null, title: string, description: string, points: number, position: number): Promise<string> {
	return must(await supabase.rpc('save_event_quest', { p_event: eventId, p_id: id, p_title: title, p_description: description, p_points: points, p_position: position })) as string;
}
export async function deleteQuest(id: string) {
	must(await supabase.rpc('delete_event_quest', { p_id: id }));
}
export async function claimQuest(questId: string, proof: string, note: string) {
	must(await supabase.rpc('claim_quest', { p_quest: questId, p_proof: proof, p_note: note }));
}
export async function questClaims(eventId: string): Promise<QuestClaim[]> {
	return must(await supabase.rpc('event_quest_claims', { p_event: eventId })) as QuestClaim[];
}
export async function reviewQuestClaim(claimId: string, approve: boolean) {
	must(await supabase.rpc('review_quest_claim', { p_claim: claimId, p_approve: approve }));
}
export async function questLeaderboard(eventId: string): Promise<QuestLeader[]> {
	return must(await supabase.rpc('quest_leaderboard', { p_event: eventId })) as QuestLeader[];
}
export async function requestMentor(eventId: string, topic: string, details: string, location: string): Promise<string> {
	return must(await supabase.rpc('request_mentor', { p_event: eventId, p_topic: topic, p_details: details, p_location: location })) as string;
}
export async function myMentorRequests(eventId: string): Promise<MyMentorRequest[]> {
	return must(await supabase.rpc('my_mentor_requests', { p_event: eventId })) as MyMentorRequest[];
}
export async function cancelMentorRequest(id: string) {
	must(await supabase.rpc('cancel_mentor_request', { p_id: id }));
}
export async function mentorRequests(eventId: string): Promise<MentorRequest[]> {
	return must(await supabase.rpc('event_mentor_requests', { p_event: eventId })) as MentorRequest[];
}
export async function updateMentorRequest(id: string, status: 'open' | 'claimed' | 'resolved', mentor: string) {
	must(await supabase.rpc('update_mentor_request', { p_id: id, p_status: status, p_mentor: mentor }));
}

// ---------- event proposals ----------
export async function submitProposal(p: { title: string; type: EventType; summary: string; host_id: string | null; preferred_when: string; will_help: boolean }): Promise<string> {
	return must(await supabase.rpc('submit_event_proposal', { p_title: p.title, p_type: p.type, p_summary: p.summary, p_host: p.host_id, p_when: p.preferred_when, p_will_help: p.will_help })) as string;
}
export async function myProposals(): Promise<MyProposal[]> {
	return must(await supabase.rpc('my_event_proposals')) as MyProposal[];
}
export async function proposalsToReview(): Promise<ReviewProposal[]> {
	return must(await supabase.rpc('review_event_proposals')) as ReviewProposal[];
}
export async function decideProposal(id: string, status: 'new' | 'accepted' | 'declined', note: string, eventId: string | null = null) {
	must(await supabase.rpc('decide_event_proposal', { p_id: id, p_status: status, p_note: note, p_event: eventId }));
}

// ---------- achievement badges ----------
export async function myAchievements(): Promise<Achievement[]> {
	return must(await supabase.rpc('my_achievements')) as Achievement[];
}
export async function markAchievementsSeen(keys: string[]) {
	if (keys.length) must(await supabase.rpc('mark_achievements_seen', { p_keys: keys }));
}
export async function awardAchievement(eventId: string, userId: string, badge: string, note: string): Promise<'awarded' | 'already'> {
	return must(await supabase.rpc('award_achievement', { p_event: eventId, p_user: userId, p_badge: badge, p_note: note })) as 'awarded' | 'already';
}
export async function revokeAchievement(eventId: string, userId: string, badge: string) {
	must(await supabase.rpc('revoke_achievement', { p_event: eventId, p_user: userId, p_badge: badge }));
}
export async function eventAchievementAwards(eventId: string): Promise<AchievementAward[]> {
	return must(await supabase.rpc('event_achievement_awards', { p_event: eventId })) as AchievementAward[];
}
export async function eventAwardCandidates(eventId: string): Promise<AwardCandidate[]> {
	return must(await supabase.rpc('event_award_candidates', { p_event: eventId })) as AwardCandidate[];
}
