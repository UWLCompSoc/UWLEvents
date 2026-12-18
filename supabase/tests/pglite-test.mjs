// Runs every supabase/NN_*.sql file in an in-memory Postgres (PGlite) with stand-ins for
// Supabase's auth and storage schemas, then checks security rules and the main flows.
// Usage (from any empty folder):  npm i @electric-sql/pglite  then
//   node path/to/pglite-test.mjs path/to/supabase
// Each check prints "ok" or "err". Lines marked "(should fail)" are expected to print "err".
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import fs from 'node:fs';
const dir = process.argv[2];
const db = new PGlite({ extensions: { pgcrypto } });
const stub = `
create schema extensions;
create role anon nologin; create role authenticated nologin; create role service_role nologin;
grant usage on schema public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated;
create schema auth;
grant usage on schema auth to anon, authenticated;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, email_confirmed_at timestamptz, raw_user_meta_data jsonb default '{}'::jsonb, raw_app_meta_data jsonb default '{}'::jsonb);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
grant execute on function auth.uid() to anon, authenticated;
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
alter table storage.objects enable row level security; grant usage on schema storage to anon, authenticated; grant all on storage.objects to anon, authenticated;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'),1)-1] $$;
`;
await db.exec(stub);
await db.exec('create extension pgcrypto schema extensions;');
for (const f of fs.readdirSync(dir).filter((f) => /^\d\d_.*\.sql$/.test(f)).sort()) {
  let sql = fs.readFileSync(`${dir}/${f}`, 'utf8');
  sql = sql.replace(/create extension if not exists pgcrypto[^;]*;/i, '');
  try { await db.exec(sql); console.log('OK  ', f); }
  catch (e) { console.log('FAIL', f, e.message, e.position ? sql.slice(Math.max(0,e.position-200), +e.position+80) : ''); process.exit(1); }
}
globalThis.db = db;
const q = async (sql, params) => (await db.query(sql, params)).rows;
// A submitted project needs these (44): a 100-character description, a public repo, a demo video and a live link.
const DESC = 'Students struggle to find teammates. Our app matches people by skills and keeps profiles private by default.';
const SUB_FIELDS = `description, repository_url, demo_url, live_url`;
const SUB_VALUES = `'${DESC}', 'https://github.com/uwl/project', 'https://youtu.be/dQw4w9WgXcQ', 'https://project.example'`;
const as = async (uid, fn) => {
  await db.exec(`set test.uid = '${uid ?? ''}'; set role ${uid ? 'authenticated' : 'anon'};`);
  try { return await fn(); } finally { await db.exec(`reset role; set test.uid = '';`); }
};
const tryq = async (label, p) => { try { const r = await p; console.log('  ok  ', label, JSON.stringify(r).slice(0, 220)); return r; } catch (e) { console.log('  err ', label, '→', e.message); return null; } };

// users
const mk = async (email, name, verified = true) => (await q(`insert into auth.users (email, email_confirmed_at, raw_user_meta_data) values ($1, ${verified ? 'now()' : 'null'}, $2) returning id`, [email, { full_name: name }]))[0].id;
const admin = await mk('admin@uwl.ac.uk', 'Ada Admin');
await q(`select private.make_admin('admin@uwl.ac.uk')`);
const stu = await mk('21000001@student.uwl.ac.uk', 'Sam Student');
const guest = await mk('guest@gmail.com', 'Gina Guest');
const guest2 = await mk('g2@gmail.com', 'Gus Guest');
const fake = await mk('fake@uwl.ac.uk', 'Not Verified', false);
const lumaAccount = await mk('luma.account@example.com', 'Luma Account');
console.log('profiles', await q('select full_name, email, is_uwl from public.profiles order by email'));

const hosts = await q('select id, name, kind from public.hosts order by name');
const school = hosts.find((h) => h.kind === 'school'); const soc = hosts.find((h) => h.kind === 'society');
console.log('demo events', (await q(`select count(*) from public.events`))[0]);

// invites
const orgEmail = 'org@uwl.ac.uk';
await as(admin, () => tryq('admin invites organiser (not yet signed up)', q(`select public.invite_member($1, 'organiser', $2, null)`, [orgEmail, school.id])));
await as(admin, () => tryq('admin invites student organiser', q(`select public.invite_member($1, 'student_organiser', $2, null)`, ['21000001@student.uwl.ac.uk', soc.id])));
const org = await mk(orgEmail, 'Olu Organiser');
console.log('org roles', await q('select role, host_id is not null as scoped from public.members where user_id = $1', [org]));
await as(stu, () => tryq('student tries to invite (should fail)', q(`select public.invite_member('x@y.com', 'admin', null, null)`)));
await as(stu, () => tryq('student cannot change system-owned UWL status (should fail)', q(`update public.profiles set is_uwl = false where id = auth.uid() returning is_uwl`)));
await as(stu, () => tryq('student edits own profile details', q(`update public.profiles set full_name='Sam S' where id = auth.uid() returning full_name`)));

// events
const ev = await as(org, () => tryq('organiser creates published event', q(`insert into public.events (title, type, host_id, starts_at, ends_at, venue, capacity, status) values ('Test workshop', 'workshop', $1, now() + interval '2 days', now() + interval '2 days 2 hours', 'Room 1', 2, 'published') returning id, slug, status, created_by = auth.uid() as mine`, [school.id])));
const evId = ev[0].id;
const independentHost = hosts.find((h) => h.name === 'Independent');
if (!independentHost) throw new Error('Independent host migration did not create its host.');
const independentEvent = await as(guest, () => q(`insert into public.events (title, type, host_id, starts_at, ends_at, venue, capacity, status)
  values ('Independent workshop', 'workshop', $1, now() + interval '2 days', now() + interval '2 days 2 hours', 'Room 4', 10, 'published')
  returning id, status, created_by`, [independentHost.id]));
if (independentEvent[0].status !== 'pending_review' || independentEvent[0].created_by !== guest) {
  throw new Error(`Independent events must be owned and approval-gated: ${JSON.stringify(independentEvent[0])}`);
}
const independentRole = await q(`select role, host_id, event_id from public.members where user_id=$1 and event_id=$2`, [guest, independentEvent[0].id]);
if (independentRole.length !== 1 || independentRole[0].role !== 'student_organiser' || independentRole[0].host_id !== null) {
  throw new Error(`Independent event creator needs event-scoped management access: ${JSON.stringify(independentRole)}`);
}
const independentManaged = await as(guest, () => q(`select id, can_manage from public.managed_events() where id=$1`, [independentEvent[0].id]));
if (independentManaged.length !== 1 || !independentManaged[0].can_manage) throw new Error('Independent event creator must be able to manage their event in Studio.');
await as(guest, () => q(`insert into storage.objects (bucket_id, name) values ('event-media', $1)`, [`events/${independentEvent[0].id}/banner-independent.webp`]));
await as(guest, () => tryq('independent creator cannot publish without approval (should fail)', q(`update public.events set status='published' where id=$1`, [independentEvent[0].id])));
await as(null, () => tryq('anonymous cannot create independent events (should fail)', q(`insert into public.events (title, type, host_id, starts_at, ends_at, venue, capacity)
  values ('Anonymous event', 'workshop', $1, now() + interval '2 days', now() + interval '2 days 2 hours', 'Room 4', 10) returning id`, [independentHost.id])));
console.log('  ok   independent events are creator-managed and require admin approval');
const lumaEv = await as(org, () => q(`insert into public.events (title, type, host_id, starts_at, ends_at, venue, capacity, status) values ('Luma import test', 'workshop', $1, now() + interval '4 days', now() + interval '4 days 2 hours', 'Room 3', 10, 'published') returning id`, [school.id]));
const lumaEventId = lumaEv[0].id;
const lumaRows = [
  { name: 'Luma Account', email: 'luma.account@example.com' },
  { name: 'Future Guest', email: 'future.guest@example.com' },
  { name: 'Duplicate Guest', email: 'future.guest@example.com' },
  { name: 'Bad Address', email: 'not-an-email' },
  { name: 'Unverified User', email: 'fake@uwl.ac.uk' }
];
await as(null, () => tryq('anonymous Luma import denied (should fail)', q(`select * from public.import_guests($1, $2::jsonb)`, [lumaEventId, JSON.stringify(lumaRows)])));
await as(guest, () => tryq('student cannot import Luma guests (should fail)', q(`select * from public.import_guests($1, $2::jsonb)`, [lumaEventId, JSON.stringify(lumaRows)])));
await as(stu, () => tryq('other host cannot import Luma guests (should fail)', q(`select * from public.import_guests($1, $2::jsonb)`, [lumaEventId, JSON.stringify(lumaRows)])));
const lumaCounts = await as(org, () => q(`select * from public.import_guests($1, $2::jsonb)`, [lumaEventId, JSON.stringify(lumaRows)]));
if (lumaCounts[0].added !== 1 || lumaCounts[0].matched !== 2 || lumaCounts[0].skipped !== 2) throw new Error(`Unexpected Luma import counts: ${JSON.stringify(lumaCounts)}`);
console.log('  ok   Luma import counts', JSON.stringify(lumaCounts[0]));
await as(org, () => tryq('manager reads queued guests', q(`select email from public.pending_guests where event_id=$1 order by email`, [lumaEventId])));
await as(null, () => tryq('anonymous cannot read queued guests (should fail)', q(`select email from public.pending_guests where event_id=$1`, [lumaEventId])));
await as(guest, () => tryq('student cannot read queued guests', q(`select email from public.pending_guests where event_id=$1`, [lumaEventId])));
await as(stu, () => tryq('other host cannot read queued guests', q(`select email from public.pending_guests where event_id=$1`, [lumaEventId])));
await as(org, () => tryq('manager cannot directly write queued guests (should fail)', q(`insert into public.pending_guests (event_id, email, full_name) values ($1, 'direct@example.com', 'Direct Guest')`, [lumaEventId])));
const futureGuest = await mk('future.guest@example.com', 'Future Guest');
const matchedGuest = await q(`select r.status, r.source, p.full_name from public.registrations r join public.profiles p on p.id=r.user_id where r.event_id=$1 and r.user_id=$2`, [lumaEventId, futureGuest]);
if (matchedGuest.length !== 1 || matchedGuest[0].status !== 'approved' || matchedGuest[0].source !== 'luma') throw new Error(`Pending guest was not matched on verified sign-in: ${JSON.stringify(matchedGuest)}`);
console.log('  ok   verified sign-in matches queued Luma guest', JSON.stringify(matchedGuest[0]));
await q(`update auth.users set email_confirmed_at=now() where id=$1`, [fake]);
const verifiedExistingGuest = await q(`select r.status, r.source from public.registrations r where r.event_id=$1 and r.user_id=$2`, [lumaEventId, fake]);
if (verifiedExistingGuest.length !== 1 || verifiedExistingGuest[0].status !== 'approved' || verifiedExistingGuest[0].source !== 'luma') throw new Error(`Verified existing account was not matched: ${JSON.stringify(verifiedExistingGuest)}`);
console.log('  ok   email verification matches queued Luma guest', JSON.stringify(verifiedExistingGuest[0]));
await as(org, () => tryq('organiser creates event for other host (should fail)', q(`insert into public.events (title, type, host_id, starts_at, ends_at, venue, capacity) values ('Nope', 'talk', $1, now()+interval '1 day', now()+interval '1 day 1 hour', 'x', 5) returning id`, [soc.id])));
const sev = await as(stu, () => tryq('student organiser creates published event → pending_review', q(`insert into public.events (title, type, host_id, starts_at, ends_at, venue, capacity, status) values ('Society hack', 'hackathon', $1, now() + interval '5 days', now() + interval '6 days', 'Hall', 50, 'published') returning id, status`, [soc.id])));
await as(stu, () => tryq('student organiser tries to publish (should fail)', q(`update public.events set status='published' where id=$1 returning status`, [sev[0].id])));
await as(admin, () => tryq('admin approves', q(`update public.events set status='published' where id=$1 returning status`, [sev[0].id])));
await as(stu, () => tryq('student organiser adds checkpoint', q(`insert into public.event_checkpoints (event_id, title, due_at) values ($1, 'Team formed', now() + interval '5 days 2 hours') returning title`, [sev[0].id])));
await as(stu, () => tryq('student organiser adds criterion', q(`insert into public.judging_criteria (event_id, name, weight) values ($1, 'Impact', 40) returning name, weight`, [sev[0].id])));
await as(stu, () => tryq('set max team size', q(`update public.events set max_team_size = 4, submission_deadline = now() + interval '5 days 20 hours' where id=$1 returning max_team_size`, [sev[0].id])));
await as(guest, () => tryq('guest adds criterion (should fail)', q(`insert into public.judging_criteria (event_id, name, weight) values ($1, 'Hack', 40) returning name`, [sev[0].id])));
await as(null, () => tryq('anon reads criteria of published', q(`select name from public.judging_criteria where event_id=$1`, [sev[0].id])));

// registrations: capacity 2
await as(stu, () => tryq('student registers', q(`select status, ticket_code from public.register_for_event($1, '', false, true)`, [evId])));
const ownFeedToken = await as(stu, () => q(`select public.my_calendar_feed_token() as token`));
const oldFeedToken = ownFeedToken[0].token;
if (!/^[a-f0-9]{64}$/.test(oldFeedToken)) throw new Error('Calendar feed token must contain 256 bits of lowercase hex.');
const guestFeedToken = await as(guest, () => q(`select public.my_calendar_feed_token() as token`));
if (guestFeedToken[0].token === oldFeedToken) throw new Error('Calendar tokens must be unique per user.');
const ticketFeed = await as(null, () => q(`select id from public.user_calendar_events($1)`, [oldFeedToken]));
if (!ticketFeed.some((r) => r.id === evId)) throw new Error('A valid ticket feed token did not return its approved event.');
console.log('  ok   private calendar feed returns approved tickets');
await as(null, () => tryq('anonymous cannot create a calendar token (should fail)', q(`select public.my_calendar_feed_token()`)));
await as(stu, () => tryq('student cannot edit token directly (should fail)', q(`update public.profiles set calendar_feed_token='${'a'.repeat(64)}' where id=auth.uid() returning calendar_feed_token`)));
await as(stu, () => tryq('student can still edit own course', q(`update public.profiles set course='BSc Computing' where id=auth.uid() returning course`)));
const stillOwnToken = await as(stu, () => q(`select public.my_calendar_feed_token() as token`));
if (stillOwnToken[0].token !== oldFeedToken) throw new Error('Reading a calendar token should not rotate it.');
const resetFeedToken = await as(stu, () => q(`select public.reset_calendar_feed_token() as token`));
const newFeedToken = resetFeedToken[0].token;
if (newFeedToken === oldFeedToken || !/^[a-f0-9]{64}$/.test(newFeedToken)) throw new Error('Reset must issue a new 256-bit feed token.');
const revokedFeed = await as(null, () => q(`select id from public.user_calendar_events($1)`, [oldFeedToken]));
if (revokedFeed.length) throw new Error('The previous calendar token must stop working after reset.');
console.log('  ok   resetting a calendar token revokes the previous link');
await as(guest, () => tryq('guest registers', q(`select status from public.register_for_event($1, 'vegan', true, false)`, [evId])));
await as(guest2, () => tryq('guest2 registers → waitlist', q(`select status from public.register_for_event($1, '', false, false)`, [evId])));
await as(null, () => tryq('anon event_going', q(`select * from public.event_going(array[$1]::uuid[])`, [evId])));
await as(guest, () => tryq('guest reads all registrations (should only see own)', q(`select count(*) from public.registrations`)));
await as(guest, () => tryq('guest direct insert registration (should fail)', q(`insert into public.registrations (event_id, user_id, status) values ($1, auth.uid(), 'approved')`, [evId])));
const t = await as(stu, () => tryq('student my_ticket', q(`select public.my_ticket($1) as t`, [evId])));
await as(guest, () => tryq('guest cancels → guest2 promoted', q(`select public.cancel_registration($1)`, [evId])));
console.log('  statuses', await q(`select p.full_name, r.status from public.registrations r join public.profiles p on p.id=r.user_id where event_id=$1`, [evId]));
const token = t[0].t.token;
await as(guest, () => tryq('guest tries check-in (should fail)', q(`select public.check_in($1, $2, null)`, [evId, token])));
await as(org, () => tryq('organiser checks in with QR', q(`select public.check_in($1, $2, null) as r`, [evId, token])));
await as(org, () => tryq('check-in again → already', q(`select public.check_in($1, $2, null) as r`, [evId, token])));
await as(org, () => tryq('forged signature', q(`select public.check_in($1, $2, null) as r`, [evId, t[0].t.code + '.ABCDEF123456'])));
await as(org, () => tryq('roster', q(`select * from public.checkin_roster($1)`, [evId])));
await as(org, () => tryq('managed_events', q(`select title, approved, waitlist, checked_in, can_manage from public.managed_events()`)));
await as(org, () => tryq('event_registrations', q(`select full_name, status from public.event_registrations($1)`, [evId])));
await as(org, () => tryq('invite checkin volunteer', q(`select public.invite_member('vol@gmail.com', 'checkin', null, $1)`, [evId])));
await as(admin, () => tryq('team_list', q(`select role, email, kind from public.team_list()`)));
await as(org, () => tryq('announcement', q(`insert into public.announcements (event_id, body, audience, created_by) values ($1, 'Hi', 'confirmed', auth.uid()) returning id`, [evId])));
await as(stu, () => tryq('student sees confirmed announcement', q(`select body from public.announcements where event_id=$1`, [evId])));
await as(guest, () => tryq('cancelled guest sees none', q(`select body from public.announcements where event_id=$1`, [evId])));
await as(org, () => tryq('set_registration_status decline', q(`select status from public.set_registration_status((select id from public.registrations where event_id=$1 and user_id=$2), 'declined')`, [evId, guest2])));
await as(admin, () => tryq('remove last admin (should fail)', q(`select public.remove_member('member', (select id from public.members where role='admin'))`)));
await as(org, () => tryq('storage upload policy', q(`insert into storage.objects (bucket_id, name) values ('event-media', $1) returning name`, [`events/${evId}/banner-1.webp`])));
await as(guest, () => tryq('storage upload by guest (should fail)', q(`insert into storage.objects (bucket_id, name) values ('event-media', $1) returning name`, [`events/${evId}/x.webp`])));
await as(org, () => tryq('delete published event by organiser (should do nothing)', q(`delete from public.events where id=$1 returning id`, [evId])));
await as(null, () => tryq('anon reads private schema (should fail)', q(`select * from private.app_secrets`)));
const d = await as(org, () => tryq('organiser creates draft (RETURNING path)', q(`insert into public.events (title, type, host_id, starts_at, ends_at, venue, capacity) values ('Draft talk', 'talk', $1, now()+interval '3 days', now()+interval '3 days 1 hour', 'Room 2', 30) returning status`, [school.id])));
await as(guest, () => tryq('guest cannot see the draft', q(`select count(*) from public.events where title='Draft talk'`)));
await as(stu, () => tryq('student organiser deletes own pending event', q(`insert into public.events (title, type, host_id, starts_at, ends_at, venue, capacity) values ('Temp', 'social', $1, now()+interval '3 days', now()+interval '3 days 1 hour', 'Bar', 30) returning id`, [soc.id]).then(async r => q(`delete from public.events where id=$1 returning id`, [r[0].id]))));

// teams: only approved attendees may view or change the roster; the database enforces the event limit.
const teamEvent = await as(org, () => q(`insert into public.events (title, type, host_id, starts_at, ends_at, venue, capacity, status, max_team_size)
  values ('Team flow test', 'hackathon', $1, now() + interval '2 days', now() + interval '3 days', 'Hall', 5, 'published', 2) returning id`, [school.id]));
const teamEventId = teamEvent[0].id;
const otherOrg = await mk('other.organiser@example.com', 'Other Organiser');
await as(admin, () => q(`select public.invite_member($1, 'organiser', $2, null)`, ['other.organiser@example.com', soc.id]));
const waiter = await mk('waiter@example.com', 'Waitlisted Attendee');
for (const uid of [stu, guest, guest2, lumaAccount, fake, waiter]) {
  await as(uid, () => q(`select status from public.register_for_event($1, '', false, false)`, [teamEventId]));
}
const waiterRegistration = await q(`select status from public.registrations where event_id=$1 and user_id=$2`, [teamEventId, waiter]);
if (waiterRegistration[0]?.status !== 'waitlist') throw new Error(`Team access fixture must be waitlisted: ${JSON.stringify(waiterRegistration)}`);
await as(null, () => tryq('anonymous cannot read event teams (should fail)', q(`select * from public.event_teams($1)`, [teamEventId])));
await as(otherOrg, () => tryq('organiser of another host cannot read event teams (should fail)', q(`select * from public.event_teams($1)`, [teamEventId])));
await as(org, () => tryq('event manager without a ticket cannot create a team (should fail)', q(`select public.create_team($1, 'Staff team', '', '{}')`, [teamEventId])));
await as(stu, () => tryq('teams cannot be created for a non-team event (should fail)', q(`select public.create_team($1, 'Workshop team', '', '{}')`, [evId])));
const teamA = await as(stu, () => q(`select public.create_team($1, 'Byte Club', 'Build an access app', array['Design','Data']) as id`, [teamEventId]));
const teamAId = teamA[0].id;
const codeA = await as(stu, () => q(`select invite_code from public.event_teams($1) where id=$2`, [teamEventId, teamAId]));
if (!codeA[0]?.invite_code) throw new Error('A team captain must receive an invite code.');
await as(stu, () => q(`select public.update_team($1, 'Byte Club', 'Build an accessible app', array['Design'])`, [teamAId]));
await as(guest, () => tryq('non-captain cannot edit team details (should fail)', q(`select public.update_team($1, 'Renamed', '', '{}')`, [teamAId])));
const waiterTeamAccess = await as(waiter, () => q(`select public.is_approved_event_attendee($1) as attendee, public.can_manage_event($1) as manager`, [teamEventId]));
if (waiterTeamAccess[0].attendee || waiterTeamAccess[0].manager) throw new Error('A waitlisted attendee must not have team access.');
await as(waiter, () => tryq('waitlisted attendee cannot read event teams (should fail)', q(`select * from public.event_teams($1)`, [teamEventId])));
await as(guest, () => tryq('approved attendee reads event teams', q(`select id, name from public.teams where event_id=$1`, [teamEventId])));
await as(guest, () => tryq('approved attendees can read team membership', q(`select user_id from public.team_members where team_id=$1`, [teamAId])));
await as(stu, () => tryq('team member can read own invite record', q(`select code from public.team_invites where team_id=$1 and code=$2`, [teamAId, codeA[0].invite_code])));
await as(guest, () => tryq('other attendees cannot read team invite codes', q(`select code from public.team_invites where team_id=$1`, [teamAId])));
await as(guest, () => tryq('attendee cannot change team membership directly (should fail)', q(`delete from public.team_members where team_id=$1 returning user_id`, [teamAId])));
await as(guest, () => tryq('attendee cannot write team rows directly (should fail)', q(`insert into public.teams (event_id, name, captain_id) values ($1, 'Direct write', auth.uid())`, [teamEventId])));
const requestA = await as(guest, () => q(`select public.request_team_join($1, 'I can help with design') as id`, [teamAId]));
await as(waiter, () => tryq('waitlisted attendee cannot request a team place (should fail)', q(`select public.request_team_join($1, '')`, [teamAId])));
await as(waiter, () => tryq('unrelated attendee cannot read another person’s join request', q(`select id from public.team_join_requests where id=$1`, [requestA[0].id])));
await as(guest2, () => tryq('attendee cannot write join requests directly (should fail)', q(`insert into public.team_join_requests (team_id, event_id, user_id) values ($1, $2, auth.uid())`, [teamAId, teamEventId])));
await as(guest2, () => tryq('another attendee cannot decide a join request (should fail)', q(`select public.decide_team_join_request($1, true)`, [requestA[0].id])));
await as(stu, () => q(`select public.decide_team_join_request($1, true)`, [requestA[0].id]));
await as(guest2, () => tryq('server blocks adding a member beyond max team size (should fail)', q(`select public.join_team_by_code($1)`, [codeA[0].invite_code])));
await as(guest2, () => tryq('server blocks a join request to a full team (should fail)', q(`select public.request_team_join($1, '')`, [teamAId])));
const teamAState = await q(`select captain_id, (select count(*) from public.team_members m where m.team_id=t.id)::int as members from public.teams t where id=$1`, [teamAId]);
if (teamAState[0].members !== 2) throw new Error('Accepting a request must add one member within capacity.');
await as(stu, () => tryq('captain cannot leave before transferring captaincy (should fail)', q(`select public.leave_team($1)`, [teamAId])));
await as(guest2, () => tryq('non-member cannot leave someone else’s team (should fail)', q(`select public.leave_team($1)`, [teamAId])));
await as(guest, () => tryq('non-captain cannot transfer captaincy (should fail)', q(`select public.transfer_team_captain($1, $2)`, [teamAId, stu])));
await as(stu, () => q(`select public.transfer_team_captain($1, $2)`, [teamAId, guest]));
await as(stu, () => q(`select public.leave_team($1)`, [teamAId]));
await as(guest, () => q(`select public.leave_team($1)`, [teamAId]));
if ((await q(`select count(*)::int as n from public.teams where id=$1`, [teamAId]))[0].n !== 0) throw new Error('A captain leaving alone should disband the team.');
const teamB = await as(guest2, () => q(`select public.create_team($1, 'West Side Devs', '', '{}') as id`, [teamEventId]));
const teamBId = teamB[0].id;
const codeBOld = (await as(guest2, () => q(`select invite_code from public.event_teams($1) where id=$2`, [teamEventId, teamBId])))[0].invite_code;
await as(fake, () => tryq('non-captain cannot rotate a team invite (should fail)', q(`select public.rotate_team_invite($1)`, [teamBId])));
const codeBNew = (await as(guest2, () => q(`select public.rotate_team_invite($1) as code`, [teamBId])))[0].code;
if (codeBOld === codeBNew) throw new Error('Rotating an invite must revoke the prior code.');
await as(fake, () => tryq('revoked invite code cannot be used (should fail)', q(`select public.join_team_by_code($1)`, [codeBOld])));
await as(lumaAccount, () => q(`select public.join_team_by_code($1)`, [codeBNew]));
await as(lumaAccount, () => tryq('attendee cannot join a second team in one event (should fail)', q(`select public.create_team($1, 'Second team', '', '{}')`, [teamEventId])));
const teamC = await as(fake, () => q(`select public.create_team($1, 'Green Thumbs', '', '{}') as id`, [teamEventId]));
const requestC = await as(guest, () => q(`select public.request_team_join($1, '') as id`, [teamC[0].id]));
await as(lumaAccount, () => tryq('attendee cannot withdraw another person’s request (should fail)', q(`select public.withdraw_team_join_request($1)`, [requestC[0].id])));
await as(guest, () => q(`select public.withdraw_team_join_request($1)`, [requestC[0].id]));
await as(guest, () => q(`select public.request_team_join($1, '')`, [teamC[0].id]));
const requestCId = (await as(fake, () => q(`select id from public.team_join_requests where team_id=$1 and user_id=$2`, [teamC[0].id, guest])))[0].id;
await as(fake, () => q(`select public.decide_team_join_request($1, false)`, [requestCId]));
const requestStatus = (await q(`select status from public.team_join_requests where id=$1`, [requestCId]))[0].status;
if (requestStatus !== 'declined') throw new Error(`Declining a team request should save declined, got ${requestStatus}.`);
console.log('  ok   team creation, approval, capacity, invite rotation and captain lifecycle');

// auto-match: opt-in is private, grouping balances skill rarity, and organisers must confirm a current preview.
const matchEvent = await as(org, () => q(`insert into public.events (title, type, host_id, starts_at, ends_at, venue, capacity, status, max_team_size)
  values ('Auto-match test', 'hackathon', $1, now() + interval '2 days', now() + interval '3 days', 'Hall', 4, 'published', 2) returning id`, [school.id]));
const matchEventId = matchEvent[0].id;
const matchUsers = [
  await mk('matcher1@example.com', 'Ari Designer'),
  await mk('matcher2@example.com', 'Bea Backend'),
  await mk('matcher3@example.com', 'Cal Designer'),
  await mk('matcher4@example.com', 'Dee Data'),
  await mk('matchwait@example.com', 'Waitlisted Matcher')
];
for (const uid of matchUsers) await as(uid, () => q(`select status from public.register_for_event($1, '', false, false)`, [matchEventId]));
for (const [uid, skills] of [[matchUsers[0], ['Design']], [matchUsers[1], ['Backend']], [matchUsers[2], ['Design']], [matchUsers[3], ['Data']]]) {
  await as(uid, () => q(`update public.profiles set skills=$1::text[] where id=auth.uid()`, [skills]));
}
const waitMatchStatus = await q(`select status from public.registrations where event_id=$1 and user_id=$2`, [matchEventId, matchUsers[4]]);
if (waitMatchStatus[0]?.status !== 'waitlist') throw new Error('Auto-match waitlist fixture must be waitlisted.');
await as(null, () => tryq('anonymous cannot opt into team matching (should fail)', q(`select public.set_team_match_opt_in($1, true)`, [matchEventId])));
await as(matchUsers[4], () => tryq('waitlisted attendee cannot opt into team matching (should fail)', q(`select public.set_team_match_opt_in($1, true)`, [matchEventId])));
const initialMatchStatus = await as(matchUsers[0], () => q(`select public.my_team_match_opt_in($1) as opted_in`, [matchEventId]));
if (initialMatchStatus[0].opted_in) throw new Error('Attendees should start opted out of auto-match.');
await as(matchUsers[0], () => q(`select public.set_team_match_opt_in($1, true)`, [matchEventId]));
await as(matchUsers[1], () => q(`select public.set_team_match_opt_in($1, true)`, [matchEventId]));
await as(matchUsers[2], () => q(`select public.set_team_match_opt_in($1, true)`, [matchEventId]));
await as(matchUsers[3], () => q(`select public.set_team_match_opt_in($1, true)`, [matchEventId]));
const privateOptIns = await as(matchUsers[0], () => q(`select user_id from public.team_match_optins where event_id=$1`, [matchEventId]));
if (privateOptIns.length !== 1 || privateOptIns[0].user_id !== matchUsers[0]) throw new Error('Attendees may only read their own auto-match opt-in.');
await as(matchUsers[0], () => tryq('attendee cannot edit opt-in rows directly (should fail)', q(`delete from public.team_match_optins where event_id=$1 returning user_id`, [matchEventId])));
const matchCount = await as(org, () => q(`select public.team_match_optin_count($1) as n`, [matchEventId]));
if (matchCount[0].n !== 4) throw new Error(`Expected four confirmed opt-ins; got ${matchCount[0].n}.`);
await as(matchUsers[0], () => tryq('attendee cannot list opted-in participants (should fail)', q(`select public.team_match_optin_count($1)`, [matchEventId])));
await as(otherOrg, () => tryq('other host cannot generate an auto-match preview (should fail)', q(`select * from public.preview_team_matches($1)`, [matchEventId])));
const oldMatchPreview = await as(org, () => q(`select * from public.preview_team_matches($1)`, [matchEventId]));
const oldPlan = oldMatchPreview[0].plan;
if (oldPlan.length !== 2 || oldPlan.some((g) => g.members.length !== 2)) throw new Error(`Auto-match should make two teams of two: ${JSON.stringify(oldPlan)}`);
const designPerTeam = oldPlan.map((g) => g.members.filter((m) => m.skills.some((s) => s.toLowerCase() === 'design')).length);
if (designPerTeam.some((n) => n > 1) || designPerTeam.filter((n) => n === 1).length !== 2) throw new Error(`The skill-balanced preview should spread designers across the two teams: ${JSON.stringify(oldPlan)}`);
await as(matchUsers[0], () => tryq('attendee cannot see organiser match previews (should fail)', q(`select * from public.team_match_previews where event_id=$1`, [matchEventId])));
await as(matchUsers[3], () => q(`select public.set_team_match_opt_in($1, false)`, [matchEventId]));
await as(org, () => tryq('stale preview cannot be confirmed (should fail)', q(`select public.confirm_team_match($1)`, [oldMatchPreview[0].preview_id])));
await as(matchUsers[3], () => q(`select public.set_team_match_opt_in($1, true)`, [matchEventId]));
const currentMatchPreview = await as(org, () => q(`select * from public.preview_team_matches($1)`, [matchEventId]));
await as(null, () => tryq('anonymous cannot confirm team matches (should fail)', q(`select public.confirm_team_match($1)`, [currentMatchPreview[0].preview_id])));
const createdGroups = await as(org, () => q(`select public.confirm_team_match($1) as n`, [currentMatchPreview[0].preview_id]));
if (createdGroups[0].n !== 2) throw new Error(`Expected two confirmed teams, got ${createdGroups[0].n}.`);
const matchedTeamRows = await q(`select t.name, count(tm.user_id)::int as members from public.teams t join public.team_members tm on tm.team_id=t.id where t.event_id=$1 group by t.id order by t.name`, [matchEventId]);
if (matchedTeamRows.length !== 2 || matchedTeamRows.some((t) => t.members !== 2)) throw new Error(`Confirmed groups are not within the event team size: ${JSON.stringify(matchedTeamRows)}`);
const remainingMatchOptIns = await q(`select count(*)::int as n from public.team_match_optins where event_id=$1`, [matchEventId]);
if (remainingMatchOptIns[0].n !== 0) throw new Error('Matched attendees must be removed from the opt-in list.');
await as(org, () => tryq('organiser cannot confirm a preview twice (should fail)', q(`select public.confirm_team_match($1)`, [currentMatchPreview[0].preview_id])));
console.log('  ok   auto-match opt-in, skill-balanced preview, stale-plan checks and organiser confirmation');

// project submissions: only event team members may write, organisers can review and public pages show submitted entries.
const submissionTeam = await q(`select tm.team_id, tm.user_id from public.team_members tm
  where tm.event_id=$1 and tm.user_id=$2`, [matchEventId, matchUsers[0]]);
if (!submissionTeam.length) throw new Error('Auto-match fixture should have placed the submitter on a team.');
const otherTeamUser = (await q(`select user_id from public.team_members where event_id=$1 and team_id<>$2 limit 1`, [matchEventId, submissionTeam[0].team_id]))[0].user_id;
await as(matchUsers[4], () => tryq('waitlisted attendee cannot save a project (should fail)', q(`select public.save_team_submission($1,$2,$3,$4,$5,$6,$7::text[],$8)`, [matchEventId, 'Demo App', 'A short pitch', '', '', '', [], false])));
const projectArgs = [matchEventId, 'Campus Connect', 'Find your next project teammate.', DESC, 'https://github.com/uwl/campus-connect', 'https://youtu.be/dQw4w9WgXcQ', ['Svelte', 'Supabase']];
await as(matchUsers[0], () => q(`select public.save_team_submission($1,$2,$3,$4,$5,$6,$7::text[],$8)`, [...projectArgs, false]));
// Submitting checks every required field and names what's missing; drafts don't.
await as(matchUsers[0], () => q(`select public.save_team_submission($1,'Half done','A pitch','','','','{}'::text[],false)`, [matchEventId]));
const missingMsg = await as(matchUsers[0], () => q(`select public.save_team_submission($1,'Half done','A pitch','short','https://example.com/x','','{}'::text[],true)`, [matchEventId]).then(() => '', (e) => e.message));
if (!/a description of at least 100 characters, a public GitHub or GitLab repository link, a demo video link and a live link/.test(missingMsg)) throw new Error(`Submitting an incomplete project should list what's missing: ${missingMsg}`);
const longPitch = await as(matchUsers[0], () => q(`select public.save_team_submission($1,$2,$3,$4,$5,$6,$7::text[],true,null,'https://campus-connect.example')`, [matchEventId, 'Campus Connect', 'x'.repeat(121), DESC, 'https://github.com/uwl/campus-connect', 'https://youtu.be/dQw4w9WgXcQ', []]).then(() => '', (e) => e.message));
if (!/120 characters/.test(longPitch)) throw new Error(`A pitch over 120 characters should be refused: ${longPitch}`);
await q(`update public.team_submissions set status = 'draft' where team_id = $1`, [submissionTeam[0].team_id]);
const savedProject = await as(matchUsers[0], () => q(`select public.my_team_submission($1) as project`, [matchEventId]));
if (savedProject[0].project.status !== 'draft') throw new Error('Saving without submit should leave a draft.');
await as(matchUsers[0], () => q(`select public.save_team_submission($1,$2,$3,$4,$5,$6,$7::text[],$8,null,'https://campus-connect.example',true)`, [...projectArgs, true]));
if (!(await q(`select repo_unreachable from public.team_submissions where team_id = $1`, [submissionTeam[0].team_id]))[0].repo_unreachable) throw new Error('The repo warning should be stored with the submission.');
const otherTeamProject = await as(otherTeamUser, () => q(`select public.my_team_submission($1) as project`, [matchEventId]));
if (otherTeamProject[0].project !== null) throw new Error('A different team must not receive another team’s private project draft.');
await as(null, () => tryq('anonymous cannot read a team project draft (should fail)', q(`select public.my_team_submission($1)`, [matchEventId])));
const managedProjects = await as(org, () => q(`select * from public.event_submissions($1)`, [matchEventId]));
if (managedProjects.length !== 1 || managedProjects[0].team_id !== submissionTeam[0].team_id || managedProjects[0].status !== 'submitted') throw new Error('Organiser should see the team’s submitted project.');
await as(null, () => tryq('anonymous cannot browse organiser submissions (should fail)', q(`select * from public.event_submissions($1)`, [matchEventId])));
const publicProjects = await as(null, () => q(`select * from public.public_event_submissions($1)`, [matchEventId]));
if (publicProjects.length !== 1 || publicProjects[0].title !== 'Campus Connect') throw new Error('Public showcase should list submitted projects only.');
await as(matchUsers[0], () => tryq('project links must use HTTPS (should fail)', q(`select public.save_team_submission($1,$2,$3,$4,$5,$6,$7::text[],$8)`, [matchEventId, 'Bad link', 'A useful short pitch', '', 'http://example.com', '', [], true])));
console.log('  ok   project drafts, approved-member access, organiser review and public submitted-project showcase');

// judging: only invited judges can score, all rubric criteria are required, conflicts recuse a judge, results stay organiser-only.
const secondProjectArgs = [matchEventId, 'Study Buddy', 'Turn study sessions into shared progress.', DESC, 'https://gitlab.com/uwl/study-buddy', 'https://www.loom.com/share/abc', ['TypeScript']];
await as(otherTeamUser, () => q(`select public.save_team_submission($1,$2,$3,$4,$5,$6,$7::text[],$8,null,'https://study.example')`, [...secondProjectArgs, true]));
const submissionRows = await as(org, () => q(`select * from public.event_submissions($1) order by title`, [matchEventId]));
const projectA = submissionRows.find((p) => p.title === 'Campus Connect');
const projectB = submissionRows.find((p) => p.title === 'Study Buddy');
if (!projectA || !projectB) throw new Error('Judging fixture needs two submitted projects.');
await as(org, () => q(`insert into public.judging_criteria(event_id,name,description,weight,position) values
  ($1,'Impact','Benefit to students',70,0),($1,'Execution','Does the demo work?',30,1)`, [matchEventId]));
const rubric = await q(`select id from public.judging_criteria where event_id=$1 order by position`, [matchEventId]);
const judgeOne = await mk('judge1@example.com', 'Jules Judge One');
const judgeTwo = await mk('judge2@example.com', 'Jules Judge Two');
const judgeIdOne = await as(org, () => q(`select public.invite_event_judge($1,'judge1@example.com') as result`, [matchEventId]));
const judgeIdTwo = await as(org, () => q(`select public.invite_event_judge($1,'judge2@example.com') as result`, [matchEventId]));
if (judgeIdOne[0].result !== 'added' || judgeIdTwo[0].result !== 'added') throw new Error('Known judges should receive event access immediately.');
const pendingJudge = await as(org, () => q(`select public.invite_event_judge($1,'future-judge@example.com') as result`, [matchEventId]));
if (pendingJudge[0].result !== 'invited') throw new Error('An unknown judge should be invited for their first sign-in.');
const judgeInvitation = await q(`select payload->>'event_id' as event_id from public.email_outbox
  where event_id=$1 and recipient_email='future-judge@example.com' and message_type='judge_invitation'
  order by created_at desc limit 1`, [matchEventId]);
if (judgeInvitation[0]?.event_id !== matchEventId) throw new Error('Judge invitation email must include its event id for the direct sign-in link.');
const judgeAssignments = await as(org, () => q(`select * from public.event_judges($1)`, [matchEventId]));
if (judgeAssignments.length !== 3 || !judgeAssignments.some((j) => j.kind === 'invite')) throw new Error('Organisers should see active judges and pending judge invitations.');
const judgeOnlyProjects = await as(judgeOne, () => q(`select * from public.judge_event_submissions($1) order by title`, [matchEventId]));
if (judgeOnlyProjects.length !== 2 || judgeOnlyProjects.some((p) => p.scores !== null)) throw new Error('A judge should see submitted projects and only their own scorecards.');
await as(otherOrg, () => tryq('unassigned organiser cannot access judge workspace (should fail)', q(`select * from public.judge_event_submissions($1)`, [matchEventId])));
await as(judgeOne, () => tryq('judge must score every criterion (should fail)', q(`select public.submit_judge_score($1,$2::jsonb,$3)`, [projectA.submission_id, JSON.stringify({ [rubric[0].id]: 8 }), 'Incomplete rubric'])));
const scorePayload = (impact, execution) => JSON.stringify({ [rubric[0].id]: impact, [rubric[1].id]: execution });
await as(judgeOne, () => q(`select public.submit_judge_score($1,$2::jsonb,$3)`, [projectA.submission_id, scorePayload(9, 9), 'Excellent student impact.']));
await as(judgeOne, () => q(`select public.submit_judge_score($1,$2::jsonb,$3)`, [projectB.submission_id, scorePayload(5, 5), '']));
await as(judgeTwo, () => q(`select public.submit_judge_score($1,$2::jsonb,$3)`, [projectA.submission_id, scorePayload(8, 8), '']));
await as(judgeTwo, () => q(`select public.submit_judge_score($1,$2::jsonb,$3)`, [projectB.submission_id, scorePayload(10, 10), '']));
await as(judgeTwo, () => q(`select public.declare_judge_conflict($1,'I advised this team before the event.')`, [projectA.submission_id]));
const recusedQueue = await as(judgeTwo, () => q(`select * from public.judge_event_submissions($1)`, [matchEventId]));
if (recusedQueue.length !== 2 || !recusedQueue.find((r) => r.submission_id === projectA.submission_id).conflict
  || recusedQueue.find((r) => r.submission_id === projectA.submission_id).scores !== null
  || recusedQueue.find((r) => r.submission_id === projectB.submission_id).conflict) throw new Error('Conflict declaration must recuse the judge from that team and show it as a conflict.');
const judgingResults = await as(org, () => q(`select * from public.judging_results($1)`, [matchEventId]));
const rankedA = judgingResults.find((r) => r.submission_id === projectA.submission_id);
const rankedB = judgingResults.find((r) => r.submission_id === projectB.submission_id);
if (judgingResults.length !== 2 || rankedA.judge_count !== 1 || rankedB.judge_count !== 2 || Number(rankedA.raw_score) <= Number(rankedB.raw_score)) throw new Error(`Weighted results or recusal totals are wrong: ${JSON.stringify(judgingResults)}`);
const privateFeedback = await as(org, () => q(`select * from public.event_judge_feedback($1)`, [matchEventId]));
if (privateFeedback.length !== 3 || !privateFeedback.some((f) => f.comment === 'Excellent student impact.')) throw new Error('Organisers should be able to review private judge feedback.');
await as(judgeOne, () => tryq('judges cannot see overall results (should fail)', q(`select * from public.judging_results($1)`, [matchEventId])));
await as(judgeOne, () => tryq('judges cannot read other judges’ feedback (should fail)', q(`select * from public.event_judge_feedback($1)`, [matchEventId])));
await as(org, () => tryq('organiser cannot read judge comments through score table (should fail)', q(`select * from public.submission_judge_scores`)));
console.log('  ok   judge invites, private rubric scores, conflict recusal and organiser-only normalised results');

// people's choice: confirmed attendees spend up to 25 credits with a per-project quadratic cost.
await q(`update public.events set starts_at=now()-interval '1 hour' where id=$1`, [matchEventId]);
const publicEntries = await as(null, () => q(`select * from public.public_event_showcase($1)`, [matchEventId]));
if (publicEntries.length !== 2) throw new Error('Public showcase should return both submitted projects with IDs.');
const startingBallots = await as(matchUsers[0], () => q(`select * from public.people_choice_tallies($1)`, [matchEventId]));
if (startingBallots.some((v) => v.credits_remaining !== 25 || v.my_votes !== 0 || !v.voting_open)) throw new Error('An approved attendee should start with 25 credits while voting is open.');
const projectIdA = projectA.submission_id;
const projectIdB = projectB.submission_id;
const spendNine = await as(matchUsers[0], () => q(`select public.set_people_choice_votes($1,3) as remaining`, [projectIdA]));
if (spendNine[0].remaining !== 16) throw new Error('Three votes should cost nine credits.');
const spendSixteen = await as(matchUsers[0], () => q(`select public.set_people_choice_votes($1,4) as remaining`, [projectIdB]));
if (spendSixteen[0].remaining !== 0) throw new Error('Four votes should cost sixteen credits, exhausting the 25-credit budget.');
await as(matchUsers[0], () => tryq('quadratic voting cannot exceed the event budget (should fail)', q(`select public.set_people_choice_votes($1,4)`, [projectIdA])));
await as(matchUsers[4], () => tryq('waitlisted attendee cannot vote (should fail)', q(`select public.set_people_choice_votes($1,1)`, [projectIdA])));
await as(null, () => tryq('anonymous attendee cannot vote (should fail)', q(`select public.set_people_choice_votes($1,1)`, [projectIdA])));
await as(otherTeamUser, () => q(`select public.set_people_choice_votes($1,1)`, [projectIdB]));
const totalBallots = await as(null, () => q(`select * from public.people_choice_tallies($1)`, [matchEventId]));
if (totalBallots.find((v) => v.submission_id === projectIdA)?.vote_count !== 3 || totalBallots.find((v) => v.submission_id === projectIdB)?.vote_count !== 5) throw new Error(`Public vote totals are wrong: ${JSON.stringify(totalBallots)}`);
if (totalBallots.some((v) => v.my_votes !== 0 || v.credits_remaining !== null)) throw new Error('Anonymous tallies must not expose anyone’s ballot or an attendee budget.');
await q(`update public.events set ends_at=now()-interval '1 minute' where id=$1`, [matchEventId]);
const closedBallots = await as(matchUsers[0], () => q(`select * from public.people_choice_tallies($1)`, [matchEventId]));
if (closedBallots.some((v) => v.voting_open)) throw new Error('Voting must close when the event ends.');
await as(matchUsers[0], () => tryq('voting is closed after the event ends (should fail)', q(`select public.set_people_choice_votes($1,2)`, [projectIdA])));
console.log('  ok   people’s-choice quadratic costs, confirmed-ticket gate, public totals and event close');

// live Q&A and polls: attendee-only posts/votes, organiser moderation and a public screen reads safe content only.
const liveEvent = await as(org, () => q(`insert into public.events (title, type, host_id, starts_at, ends_at, venue, capacity, status)
  values ('Live interaction test', 'talk', $1, now()-interval '1 hour', now()+interval '2 hours', 'Auditorium', 2, 'published') returning id`, [school.id]));
const liveEventId = liveEvent[0].id;
const liveAttendee = await mk('live-attendee@example.com', 'Live Attendee');
const liveAttendeeTwo = await mk('live-attendee2@example.com', 'Second Live Attendee');
const liveWaiter = await mk('live-waiter@example.com', 'Waitlisted Live Guest');
for (const uid of [liveAttendee, liveAttendeeTwo, liveWaiter]) await as(uid, () => q(`select public.register_for_event($1,'',false,false)`, [liveEventId]));
const anonymousQuestion = await as(liveAttendee, () => q(`select public.ask_live_question($1,'What inspired this project?',true) as id`, [liveEventId]));
const namedQuestion = await as(liveAttendeeTwo, () => q(`select public.ask_live_question($1,'How can students get involved?',false) as id`, [liveEventId]));
await as(liveWaiter, () => tryq('waitlisted attendee cannot ask a live question (should fail)', q(`select public.ask_live_question($1,'Can I ask something?',true)`, [liveEventId])));
await as(liveAttendeeTwo, () => q(`select public.set_live_question_vote($1,true)`, [anonymousQuestion[0].id]));
const visibleQuestions = await as(null, () => q(`select * from public.public_live_questions($1)`, [liveEventId]));
if (visibleQuestions.length !== 2 || visibleQuestions.find((item) => item.id === anonymousQuestion[0].id)?.asker_name !== 'Anonymous' || visibleQuestions.find((item) => item.id === namedQuestion[0].id)?.asker_name !== 'Second Live Attendee') throw new Error(`Public Q&A did not preserve anonymous identity: ${JSON.stringify(visibleQuestions)}`);
await as(org, () => q(`select public.moderate_live_question($1,false,'The project began as a class idea.')`, [anonymousQuestion[0].id]));
await as(otherOrg, () => tryq('other organiser cannot moderate this event Q&A (should fail)', q(`select public.moderate_live_question($1,true,'')`, [namedQuestion[0].id])));
await as(org, () => q(`select public.moderate_live_question($1,true,'')`, [namedQuestion[0].id]));
const moderatedQuestions = await as(org, () => q(`select * from public.studio_live_questions($1)`, [liveEventId]));
const attendeeQuestions = await as(null, () => q(`select * from public.public_live_questions($1)`, [liveEventId]));
if (moderatedQuestions.length !== 2 || moderatedQuestions.find((item) => item.id === anonymousQuestion[0].id)?.answer === '' || attendeeQuestions.length !== 1) throw new Error('Organiser answer/hide controls did not update public Q&A.');
const pollId = await as(org, () => q(`select public.create_live_poll($1,'Which session should return?',$2::text[]) as id`, [liveEventId, ['Design studio', 'Career panel', 'Project clinic']]));
await as(org, () => tryq('organiser cannot open two live polls at once (should fail)', q(`select public.create_live_poll($1,'Another question?',$2::text[])`, [liveEventId, ['Yes','No']])));
await as(liveAttendee, () => q(`select public.cast_live_poll_vote($1,1)`, [pollId[0].id]));
await as(liveAttendee, () => q(`select public.cast_live_poll_vote($1,2)`, [pollId[0].id]));
await as(liveAttendeeTwo, () => q(`select public.cast_live_poll_vote($1,0)`, [pollId[0].id]));
await as(liveWaiter, () => tryq('waitlisted attendee cannot vote in a poll (should fail)', q(`select public.cast_live_poll_vote($1,0)`, [pollId[0].id])));
const pollResults = (await as(null, () => q(`select public.public_live_poll($1) as poll`, [liveEventId])))[0].poll;
if (pollResults.total_votes !== 2 || pollResults.results[0] !== 1 || pollResults.results[1] !== 0 || pollResults.results[2] !== 1) throw new Error(`Poll results should count one vote per confirmed attendee: ${JSON.stringify(pollResults)}`);
await as(org, () => q(`select public.close_live_poll($1)`, [pollId[0].id]));
await as(liveAttendee, () => tryq('closed poll cannot accept votes (should fail)', q(`select public.cast_live_poll_vote($1,0)`, [pollId[0].id])));
await as(org, () => q(`insert into public.announcements(event_id,body,audience,created_by) values ($1,'Public screen notice','everyone',auth.uid()),($1,'Private attendee notice','confirmed',auth.uid())`, [liveEventId]));
const screenAnnouncements = await as(null, () => q(`select * from public.public_live_announcements($1)`, [liveEventId]));
if (screenAnnouncements.length !== 1 || screenAnnouncements[0].body !== 'Public screen notice') throw new Error('Public live screen must not display attendee-only announcements.');
console.log('  ok   attendee Q&A, anonymous questions, moderation, live polls and safe projector announcements');

// 24: access needs are cleared 30 days after an event ends, and only then
await q(`update public.events set starts_at = now() - interval '40 days', ends_at = now() - interval '39 days' where id = $1`, [evId]);
await q(`update public.registrations set needs = 'step-free access' where event_id = $1`, [evId]);
await tryq('purge clears needs for events over 30 days old', q(`select private.purge_old_needs() as cleared`));
const leftNeeds = await q(`select count(*)::int as n from public.registrations where event_id = $1 and needs <> ''`, [evId]);
if (leftNeeds[0].n !== 0) throw new Error('Access needs were not cleared after 30 days.');
await as(stu, () => tryq('students cannot run the purge (should fail)', q(`select private.purge_old_needs()`)));

// 36: achievement badges
{
  const keysOf = async (uid) => (await as(uid, () => q(`select badge_key from public.my_achievements()`))).map((r) => r.badge_key).sort();
  const hostRows = await q(`select id from public.hosts order by name limit 3`);
  const bOrg = await mk('badge.org@uwl.ac.uk', 'Badge Organiser');
  await q(`insert into public.members (user_id, role, host_id) values ($1, 'organiser', $2)`, [bOrg, hostRows[0].id]);
  const bStu = await mk('badge.student@student.uwl.ac.uk', 'Bea Badge');
  const bPeer = await mk('badge.peer@student.uwl.ac.uk', 'Pat Peer');
  // Founding Member: accounts created before the launch-window end. Moving the date stops new grants.
  if (!(await keysOf(bStu)).includes('founding-member')) throw new Error('Founding Member should be granted inside the launch window.');
  await q(`update private.achievement_settings set founding_member_until = now() - interval '1 day'`);
  const late = await mk('late.joiner@example.com', 'Late Joiner');
  if ((await keysOf(late)).includes('founding-member')) throw new Error('Founding Member must not be granted after the launch window.');
  // Three events from three hosts; the first is a hackathon with teams.
  const mkEv = async (title, type, host) => (await q(`insert into public.events (title, type, host_id, starts_at, ends_at, venue, capacity, status, max_team_size, submission_deadline, created_by)
    values ($1, $2, $3, now() - interval '2 hours', now() + interval '1 day', 'Hall', 50, 'published', 4, now() + interval '20 hours', $4) returning id, published_at`, [title, type, host, bOrg]))[0];
  const hackB = await mkEv('Badge hack', 'hackathon', hostRows[0].id);
  const talkB = await mkEv('Badge talk', 'talk', hostRows[1].id);
  const socialB = await mkEv('Badge social', 'social', hostRows[2].id);
  if (!hackB.published_at) throw new Error('Publishing an event must stamp published_at.');
  for (const e of [hackB, talkB, socialB]) for (const u of [bStu, bPeer]) await q(`insert into public.registrations (event_id, user_id, status) values ($1, $2, 'approved')`, [e.id, u]);
  if (!(await keysOf(bStu)).includes('early-bird')) throw new Error('Registering within 48 hours of publishing should earn Early Bird.');
  // A late registration doesn't.
  const lateEv = (await q(`insert into public.events (title, type, host_id, starts_at, ends_at, venue, capacity, status, created_by) values ('Old news', 'talk', $1, now() + interval '9 days', now() + interval '9 days 1 hour', 'Room', 20, 'published', $2) returning id`, [hostRows[1].id, bOrg]))[0];
  await q(`update public.events set published_at = now() - interval '3 days' where id = $1`, [lateEv.id]);
  const stamped = await q(`select published_at > now() - interval '1 minute' as fresh from public.events where id = $1`, [lateEv.id]);
  if (!stamped[0].fresh) throw new Error('published_at must not be changed by a plain update.');
  await q(`alter table public.events disable trigger events_stamp_published`);
  await q(`update public.events set published_at = now() - interval '3 days' where id = $1`, [lateEv.id]);
  await q(`alter table public.events enable trigger events_stamp_published`);
  await q(`insert into public.registrations (event_id, user_id, status) values ($1, $2, 'approved')`, [lateEv.id, late]);
  if ((await keysOf(late)).includes('early-bird')) throw new Error('Registering 3 days after publishing must not earn Early Bird.');
  // Check-ins: first event, first hack, on a roll (3), explorer (3 hosts).
  await q(`update public.registrations set checked_in_at = now() - interval '3 minutes' where event_id = $1 and user_id = $2`, [hackB.id, bStu]);
  let k = await keysOf(bStu);
  if (!k.includes('first-event') || !k.includes('first-hack') || k.includes('on-a-roll')) throw new Error(`First check-in badges wrong: ${k}`);
  await q(`update public.registrations set checked_in_at = now() - interval '2 minutes' where event_id = $1 and user_id = $2`, [talkB.id, bStu]);
  await q(`update public.registrations set checked_in_at = now() - interval '1 minute' where event_id = $1 and user_id = $2`, [socialB.id, bStu]);
  k = await keysOf(bStu);
  if (!k.includes('on-a-roll') || !k.includes('explorer')) throw new Error(`Three check-ins at three hosts should earn On a Roll and Explorer: ${k}`);
  // Teams, submission before the deadline, published podium result.
  const bTeam = await as(bStu, () => q(`select public.create_team($1, 'Badge Builders', 'An idea', array['Design']) as id`, [hackB.id]));
  if (!(await keysOf(bStu)).includes('team-player')) throw new Error('Creating a team should earn Team Player.');
  await q(`insert into public.team_submissions (event_id, team_id, title, tagline, ${SUB_FIELDS}, status, submitted_at) values ($1, $2, 'Badge app', 'It awards badges', ${SUB_VALUES}, 'submitted', now())`, [hackB.id, bTeam[0].id]);
  if (!(await keysOf(bStu)).includes('shipped-it')) throw new Error('Submitting before the deadline should earn Shipped It.');
  await as(bOrg, () => q(`select public.set_team_result($1, $2, null, 'winner', 2)`, [hackB.id, bTeam[0].id]));
  if ((await keysOf(bStu)).includes('podium')) throw new Error('Podium must wait until results are published.');
  await q(`update public.events set results_published_at = now() where id = $1`, [hackB.id]);
  if (!(await keysOf(bStu)).includes('podium')) throw new Error('A published 2nd place should earn Podium.');
  // Helping Hand: judge role on an event.
  await q(`insert into public.members (user_id, role, event_id, created_by) values ($1, 'judge', $2, $3)`, [bPeer, hackB.id, bOrg]);
  if (!(await keysOf(bPeer)).includes('helping-hand')) throw new Error('A judge role should earn Helping Hand.');
  // Organiser awards: never to yourself, never by a student, only Secure by Design / Bug Hunter.
  await q(`insert into public.registrations (event_id, user_id, status) values ($1, $2, 'approved') on conflict do nothing`, [hackB.id, bOrg]);
  const selfAward = await as(bOrg, () => tryq('organiser cannot award a badge to themselves (should fail)', q(`select public.award_achievement($1, $2, 'bug-hunter', '')`, [hackB.id, bOrg])));
  if (selfAward) throw new Error('Self-awarding a badge must fail.');
  const studentAward = await as(bPeer, () => tryq('student cannot award badges (should fail)', q(`select public.award_achievement($1, $2, 'bug-hunter', '')`, [hackB.id, bStu])));
  if (studentAward) throw new Error('Students must not award badges.');
  const autoAward = await as(bOrg, () => tryq('organiser cannot hand out automatic badges (should fail)', q(`select public.award_achievement($1, $2, 'podium', '')`, [hackB.id, bPeer])));
  if (autoAward) throw new Error('Automatic badges must not be awardable.');
  const directInsert = await as(bStu, () => tryq('student cannot insert badges directly (should fail)', q(`insert into public.user_achievements (user_id, badge_key) values (auth.uid(), 'bug-hunter')`)));
  if (directInsert) throw new Error('Direct inserts into user_achievements must be refused.');
  const awarded = await as(bOrg, () => q(`select public.award_achievement($1, $2, 'bug-hunter', 'Reported an auth bypass responsibly') as r`, [hackB.id, bStu]));
  if (awarded[0].r !== 'awarded' || !(await keysOf(bStu)).includes('bug-hunter')) throw new Error('Organiser award failed.');
  const awards = await as(bOrg, () => q(`select * from public.event_achievement_awards($1)`, [hackB.id]));
  if (awards.length !== 1 || awards[0].team_name !== 'Badge Builders') throw new Error(`Award list wrong: ${JSON.stringify(awards)}`);
  await as(bOrg, () => q(`select public.revoke_achievement($1, $2, 'bug-hunter')`, [hackB.id, bStu]));
  if ((await keysOf(bStu)).includes('bug-hunter')) throw new Error('Revoking should remove the badge.');
  await as(bOrg, () => q(`select public.award_achievement($1, $2, 'secure-by-design', '')`, [hackB.id, bStu]));
  // Privacy: no direct reads, and public lists only show badges of people who opted in to them.
  const directRead = await as(bPeer, () => tryq('students cannot read the badge table directly (should fail)', q(`select * from public.user_achievements`)));
  if (directRead) throw new Error('Direct reads of user_achievements must be refused.');
  const dirHidden = await as(bPeer, () => q(`select * from public.event_networking_directory($1)`, [hackB.id]));
  if (dirHidden.some((r) => r.full_name === 'Bea Badge')) throw new Error('Unlisted people must not appear in the directory.');
  const season = [new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10), new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10)];
  const lbHidden = await as(null, () => q(`select * from public.season_leaderboard($1, $2)`, season));
  if (lbHidden.some((r) => r.full_name === 'Bea Badge')) throw new Error('Unlisted people must not appear on the leaderboard.');
  await q(`update public.profiles set networking_opt_in = true, leaderboard_opt_in = true where id = $1`, [bStu]);
  const dirShown = (await as(bPeer, () => q(`select * from public.event_networking_directory($1)`, [hackB.id]))).find((r) => r.full_name === 'Bea Badge');
  if (!dirShown || dirShown.badges.length !== 3 || dirShown.badges[0] !== 'secure-by-design') throw new Error(`Listed people show up to 3 badges, rarest first: ${JSON.stringify(dirShown)}`);
  const lbShown = (await as(null, () => q(`select * from public.season_leaderboard($1, $2)`, season))).find((r) => r.full_name === 'Bea Badge');
  if (!lbShown || lbShown.badges.length !== 3) throw new Error(`Leaderboard should show 3 badges for an opted-in person: ${JSON.stringify(lbShown)}`);
  // Seen flag for the unlock card.
  const unseen = (await as(bStu, () => q(`select badge_key from public.my_achievements() where not seen`))).length;
  await as(bStu, () => q(`select public.mark_achievements_seen($1::text[])`, [['podium', 'secure-by-design']]));
  const unseenAfter = (await as(bStu, () => q(`select badge_key from public.my_achievements() where not seen`))).length;
  if (unseenAfter !== unseen - 2) throw new Error('Marking badges as seen should clear exactly those.');
  console.log('  ok   achievement badges: automatic grants, organiser awards, no self-awarding, privacy and seen flags');

  // 37: the replay card links to the badge's event, only while that event is published
{
  const linked = (await as(bStu, () => q(`select badge_key, event_slug from public.my_achievements() where event_id = $1`, [hackB.id])));
  const [{ slug }] = await q(`select slug from public.events where id = $1`, [hackB.id]);
  if (!linked.length || linked.some((r) => r.event_slug !== slug)) throw new Error(`Badges from a published event should carry its slug: ${JSON.stringify(linked)}`);
  await q(`update public.events set status = 'cancelled' where id = $1`, [hackB.id]);
  const hidden = (await as(bStu, () => q(`select event_slug from public.my_achievements() where event_id = $1`, [hackB.id])));
  if (hidden.some((r) => r.event_slug !== null)) throw new Error('A cancelled event must not be linked from a badge.');
  await q(`update public.events set status = 'published' where id = $1`, [hackB.id]);
  console.log('  ok   badge replay card: event link only for published events');
}
}

// ---------- HackUWL (38 onwards; 43 sets up the event) ----------
// The event with slug hackuwl-b4335, its teams, and a user per role. Later blocks reuse these.
const must = (cond, msg) => { if (!cond) throw new Error(msg); };
const refused = async (label, uid, sql, params) => {
  const r = await as(uid, () => tryq(`${label} (should fail)`, q(sql, params)));
  must(r === null, `${label}: expected a refusal, got ${JSON.stringify(r)}`);
};
const hk = {};
{
  const [h] = await q(`select id from public.hosts order by name limit 1`);
  hk.org = await mk('hk.org@uwl.ac.uk', 'Hana Organiser');
  await q(`insert into public.members (user_id, role, host_id) values ($1, 'organiser', $2)`, [hk.org, h.id]);
  [hk.ev] = await q(`insert into public.events (title, type, host_id, starts_at, ends_at, venue, capacity, status, max_team_size, submission_deadline, created_by)
    values ('HackUWL test', 'hackathon', $1, now() - interval '1 day', now() + interval '1 day', 'Ealing', 100, 'published', 4, now() + interval '20 hours', $2) returning id`, [h.id, hk.org]);
  await q(`update public.events set slug = 'hackuwl-b4335' where id = $1`, [hk.ev.id]);
  // Re-running 43 now that the event exists adds the criteria, scale and tracks; running it twice changes nothing.
  for (let i = 0; i < 2; i++) await db.exec(fs.readFileSync(`${dir}/43_hackuwl_event_setup.sql`, 'utf8'));
  for (let i = 0; i < 2; i++) await db.exec(fs.readFileSync(`${dir}/44_leaderboard_phases_and_submissions.sql`, 'utf8'));
  // 44 replaces functions that 45 extends, so 45 runs again after it.
  for (let i = 0; i < 2; i++) await db.exec(fs.readFileSync(`${dir}/45_profiles_and_judges.sql`, 'utf8'));
  const crit = await q(`select name, weight::float as w from public.judging_criteria where event_id = $1 and track_id is null order by position`, [hk.ev.id]);
  must(crit.length === 6 && crit.reduce((s, c) => s + c.w, 0) === 100 && crit[2].name === 'Secure by design' && crit[2].w === 25, `HackUWL criteria wrong: ${JSON.stringify(crit)}`);
  const [{ score_max }] = await q(`select score_max from public.events where id = $1`, [hk.ev.id]);
  must(score_max === 5, 'HackUWL scores 1 to 5');
  const trs = await q(`select name from public.event_tracks where event_id = $1 and kind = 'main' order by position`, [hk.ev.id]);
  must(trs.length === 3 && trs[0].name === 'Build for West London', `HackUWL tracks wrong: ${JSON.stringify(trs)}`);

  // Five teams with submitted projects, one judge.
  hk.students = []; hk.teams = []; hk.subs = [];
  for (let i = 1; i <= 6; i++) {
    const u = await mk(`hk.s${i}@student.uwl.ac.uk`, `Student ${i}`);
    await q(`insert into public.registrations (event_id, user_id, status) values ($1, $2, 'approved')`, [hk.ev.id, u]);
    hk.students.push(u);
  }
  for (let i = 0; i < 5; i++) {
    const [t] = await as(hk.students[i], () => q(`select public.create_team($1, $2, 'Idea', '{}') as id`, [hk.ev.id, `Team ${i + 1}`]));
    const [s] = await q(`insert into public.team_submissions (event_id, team_id, title, tagline, ${SUB_FIELDS}, track_id, status, submitted_at) values ($1, $2, $3, 'A useful thing', ${SUB_VALUES},
      (select id from public.event_tracks where event_id = $1 and kind = 'main' order by position limit 1), 'submitted', now()) returning id`, [hk.ev.id, t.id, `Project ${i + 1}`]);
    hk.teams.push(t.id); hk.subs.push(s.id);
  }
  hk.judge = await mk('hk.judge@example.com', 'Jo Judge');
  await q(`insert into public.members (user_id, role, event_id, created_by) values ($1, 'judge', $2, $3)`, [hk.judge, hk.ev.id, hk.org]);
  hk.crit = await q(`select id, name from public.judging_criteria where event_id = $1 and track_id is null order by position`, [hk.ev.id]);
  hk.score = (vals) => Object.fromEntries(hk.crit.map((c, i) => [c.id, vals[i]]));
  await refused('a score of 6 on a 1–5 scale', hk.judge, `select public.submit_judge_score($1, $2, '')`, [hk.subs[0], hk.score([6, 5, 5, 5, 5, 5])]);
  await as(hk.judge, () => q(`select public.submit_judge_score($1, $2, '')`, [hk.subs[0], hk.score([5, 5, 5, 5, 5, 5])]));
  console.log('  ok   HackUWL judging: six criteria, 1–5 scale, three tracks, idempotent migration');
}

// ---------- Photos (39) ----------
{
  const [me, other] = hk.students; const captain = hk.students[0]; const member = hk.students[5];
  const team = hk.teams[0];
  const outsider = await mk('hk.out@example.com', 'Olly Outsider');
  const ins = (bucket, name) => `insert into storage.objects (bucket_id, name) values ('${bucket}', '${name}') returning name`;
  const buckets = await q(`select id, file_size_limit::int as lim, allowed_mime_types as types from storage.buckets where id in ('avatars', 'team-logos') order by id`);
  must(buckets.length === 2 && buckets.every((b) => b.lim === 2097152 && b.types.join() === 'image/jpeg,image/png,image/webp'), `photo buckets wrong: ${JSON.stringify(buckets)}`);

  // Avatars: your own folder only.
  await as(me, () => q(ins('avatars', `${me}/a1.webp`)));
  await refused('uploading into someone else\'s avatar folder', me, ins('avatars', `${other}/a1.webp`));
  await refused('uploading an avatar into a nested folder', me, ins('avatars', `${me}/x/a1.webp`));
  const old = await as(me, () => q(`select public.set_my_avatar($1) as old`, [`${me}/a1.webp`]));
  must(old[0].old === null, 'first avatar has no old path');
  await refused('pointing your avatar at someone else\'s file', me, `select public.set_my_avatar($1)`, [`${other}/a1.webp`]);
  await refused('pointing your avatar at a non-image', me, `select public.set_my_avatar($1)`, [`${me}/a1.svg`]);
  await refused('setting avatar_path directly', me, `update public.profiles set avatar_path = 'x' where id = $1 returning id`, [me]);
  const [{ avatar_path }] = await q(`select avatar_path from public.profiles where id = $1`, [me]);
  must(avatar_path === `${me}/a1.webp`, 'avatar path saved');
  // The team list shows the avatar.
  const teams = await as(other, () => q(`select members, logo_path from public.event_teams($1)`, [hk.ev.id]));
  must(teams.some((t) => t.members.some((m) => m.avatar_path === `${me}/a1.webp`)), 'event_teams includes avatar_path');
  // Another attendee can't delete it; the organiser can, and can clear it.
  const del = (bucket, name) => `delete from storage.objects where bucket_id = '${bucket}' and name = '${name}' returning name`;
  const delOther = await as(other, () => q(del('avatars', `${me}/a1.webp`)));
  must(delOther.length === 0, 'another attendee cannot delete an avatar');
  const delOut = await as(outsider, () => q(del('avatars', `${me}/a1.webp`)));
  must(delOut.length === 0, 'an outsider cannot delete an avatar');
  await refused('an attendee removing someone else\'s avatar', other, `select public.remove_person_avatar($1)`, [me]);
  const [{ remove_person_avatar: removed }] = await as(hk.org, () => q(`select public.remove_person_avatar($1)`, [me]));
  must(removed === `${me}/a1.webp`, 'remove returns the old path');
  const delOrg = await as(hk.org, () => q(del('avatars', `${me}/a1.webp`)));
  must(delOrg.length === 1, 'the organiser can delete the avatar file');
  const regs = await as(hk.org, () => q(`select user_id, avatar_path from public.event_registrations($1)`, [hk.ev.id]));
  must(regs.find((r) => r.user_id === me).avatar_path === null, 'event_registrations shows the cleared avatar');

  // Team pictures: the captain only.
  await as(captain, () => q(ins('team-logos', `${team}/t1.png`)));
  await refused('a team member uploading the team picture', other, ins('team-logos', `${team}/t2.png`));
  await refused('an outsider uploading a team picture', outsider, ins('team-logos', `${team}/t3.png`));
  await as(captain, () => q(`select public.set_team_logo($1, $2)`, [team, `${team}/t1.png`]));
  await refused('a member setting the team picture', member, `select public.set_team_logo($1, $2)`, [team, `${team}/t1.png`]);
  await refused('the captain pointing at another team\'s folder', captain, `select public.set_team_logo($1, $2)`, [team, `${hk.teams[1]}/t1.png`]);
  const [t1] = await as(other, () => q(`select logo_path from public.event_teams($1) where id = $2`, [hk.ev.id, team]));
  must(t1.logo_path === `${team}/t1.png`, 'event_teams includes logo_path');
  await refused('an outsider clearing a team picture', outsider, `select public.set_team_logo($1, null)`, [team]);
  await as(hk.org, () => q(`select public.set_team_logo($1, null)`, [team]));
  const delT = await as(hk.org, () => q(del('team-logos', `${team}/t1.png`)));
  must(delT.length === 1, 'the organiser can delete a team picture');
  console.log('  ok   photos: own avatar folder, captain-only team pictures, organiser removal');
}

// ---------- Leaderboard (40) ----------
{
  const lb = (uid) => as(uid, () => q(`select * from public.event_leaderboard($1)`, [hk.ev.id]));
  // Scores on 1–5, criteria in order: idea, technical, secure, design, presentation, learning.
  // Team 1 has all 5s (from above); Teams 2 and 3 have two judges each; Team 4 is low; Team 5 is unscored.
  const j2 = await mk('hk.judge2@example.com', 'Kim Judge');
  await q(`insert into public.members (user_id, role, event_id, created_by) values ($1, 'judge', $2, $3)`, [j2, hk.ev.id, hk.org]);
  const sc = (uid, sub, vals) => as(uid, () => q(`select public.submit_judge_score($1, $2, 'Nice work')`, [sub, hk.score(vals)]));
  await sc(hk.judge, hk.subs[1], [5, 5, 3, 4, 4, 4]);
  await sc(j2, hk.subs[1], [5, 5, 4, 4, 5, 5]);        // Team 2: 4.375
  await sc(hk.judge, hk.subs[2], [4, 4, 5, 3, 4, 4]);
  await sc(j2, hk.subs[2], [5, 4, 5, 4, 4, 4]);        // Team 3: 4.275
  await sc(hk.judge, hk.subs[3], [2, 2, 2, 2, 2, 2]);  // Team 4: 2
  // Before publishing: organiser sees a draft; attendees and the public see nothing.
  const draft = await lb(hk.org);
  must(draft.length === 5 && draft.every((r) => r.draft), `organiser sees a 5-row draft: ${JSON.stringify(draft.map((r) => [r.rank, r.team_name, r.score]))}`);
  must(draft[0].team_name === 'Team 1' && Number(draft[0].score) === 5, 'top team has 5.000');
  must(draft.map((r) => r.team_name).join() === 'Team 1,Team 2,Team 3,Team 4,Team 5', `draft order: ${draft.map((r) => r.team_name)}`);
  must(draft[4].rank === null && draft[4].score === null, 'an unscored team has no rank');
  must(draft[0].breakdown.length === 6 && draft[0].breakdown[2].criterion === 'Secure by design', 'organiser sees the breakdown');
  must((await lb(hk.students[1])).length === 0, 'attendees see nothing before publishing');
  must((await lb(null)).length === 0, 'the public sees nothing before publishing');
  must((await lb(hk.judge)).length === 0, 'judges see nothing before publishing');

  // Tie-break: make Team 3's weighted score equal Team 2's but with a higher security average.
  await sc(j2, hk.subs[2], [5, 5, 5, 5, 4, 4]); // sub2 averages 4.5,4.5,5,4,4,4 → 0.9+0.9+1.25+0.6+0.4+0.4 = 4.45
  await sc(j2, hk.subs[1], [5, 5, 4, 5, 5, 5]); // sub1 averages 5,5,3.5,4.5,4.5,4.5 → 1+1+0.875+0.675+0.45+0.45 = 4.45
  const tie = await lb(hk.org);
  const t2 = tie.find((r) => r.team_name === 'Team 2'), t3 = tie.find((r) => r.team_name === 'Team 3');
  must(Number(t2.score) === Number(t3.score), `tie set up: ${t2.score} vs ${t3.score}`);
  must(t3.rank < t2.rank && Number(t3.secure_score) > Number(t2.secure_score), 'ties go to the higher Secure by design score');

  // Live board (44): progress only, public once the event has started, never scores.
  const live = (uid) => as(uid, () => q(`select * from public.event_live_leaderboard($1)`, [hk.ev.id]));
  const [was] = await q(`select starts_at, ends_at, submission_deadline from public.events where id = $1`, [hk.ev.id]);
  await q(`update public.events set starts_at = now() + interval '1 day', ends_at = now() + interval '2 days', submission_deadline = null where id = $1`, [hk.ev.id]);
  must((await live(null)).length === 0, 'the live board is empty before the event starts');
  await q(`update public.events set starts_at = now() - interval '1 hour' where id = $1`, [hk.ev.id]);
  const [cp] = await q(`insert into public.event_checkpoints (event_id, title, due_at) values ($1, 'Checkpoint 1', now() + interval '1 hour') returning id`, [hk.ev.id]);
  await q(`insert into public.checkpoint_submissions (checkpoint_id, event_id, team_id, data) values ($1, $2, $3, '{}')`, [cp.id, hk.ev.id, hk.teams[3]]);
  const [qu] = await q(`insert into public.event_quests (event_id, title) values ($1, 'Ship a dark mode') returning id`, [hk.ev.id]);
  await q(`insert into public.quest_claims (event_id, quest_id, team_id, claimed_by, status) values ($1, $2, $3, $4, 'approved')`, [hk.ev.id, qu.id, hk.teams[4], hk.students[4]]);
  const lv = await live(null);
  must(lv.length === 5 && lv[0].team_name === 'Team 4' && lv[0].rank === 1 && lv[0].checkpoints[0] === 'Checkpoint 1', `checkpoints rank first: ${JSON.stringify(lv.map((r) => [r.rank, r.team_name]))}`);
  must(lv[1].team_name === 'Team 5' && lv[1].quests === 1 && lv[1].project_submitted, 'then a submitted project with quests');
  must(lv[1].track_name === 'Build for West London', `each team shows its track: ${lv[1].track_name}`);
  must(lv.slice(2).every((r) => r.rank === 3), 'equal progress shares a rank');
  must(!/score|breakdown|judge/i.test(JSON.stringify(Object.keys(lv[0]))) && !JSON.stringify(lv).includes('Nice work'), 'no scores in the live board');
  await q(`update public.events set starts_at = $2, ends_at = $3, submission_deadline = $4 where id = $1`, [hk.ev.id, was.starts_at, was.ends_at, was.submission_deadline]);
  // Hardware & IoT: the live link is optional (43 adds the track, 44 marks it).
  const noLive = (track) => q(`update public.team_submissions set live_url = '', track_id = (select id from public.event_tracks where event_id = $1 and name = $2) where id = $3`, [hk.ev.id, track, hk.subs[4]]).then(() => '', (e) => e.message);
  must(/a live link/.test(await noLive('Games & digital play')), 'a live link is required outside hardware');
  must((await noLive('Hardware & IoT')) === '', 'hardware projects can skip the live link');

  // Publish: everyone sees position, team, track and awards. Scores and breakdowns only for organisers and lecturers.
  await as(hk.org, () => q(`select public.set_team_result($1, $2, null, 'winner', 1)`, [hk.ev.id, hk.teams[0]]));
  await as(hk.org, () => q(`select public.publish_results($1, true)`, [hk.ev.id]));
  const pub = await lb(hk.students[1]);
  must(pub.length === 5 && pub.every((r) => !r.draft), 'published ranking visible to attendees');
  must(pub.every((r) => r.score === null && r.secure_score === null && r.breakdown === null && r.judge_count === null), 'no scores for attendees, even their own team');
  must(pub.find((r) => r.is_mine).team_name === 'Team 2', 'your own team is marked');
  must(pub[0].awards.length === 1 && pub[0].awards[0].track === 'Overall' && pub[0].awards[0].placement === 1, `awards listed: ${JSON.stringify(pub[0].awards)}`);
  must(pub[0].track_name === 'Build for West London', 'final rows show the track');
  const anonRows = await lb(null);
  must(anonRows.length === 5 && anonRows.every((r) => r.score === null && r.breakdown === null && !r.is_mine), 'the public sees the ranking, no scores');
  must(anonRows.map((r) => r.rank).join() === '1,2,3,4,', `positions stay: ${anonRows.map((r) => r.rank)}`);
  must(Number((await lb(hk.org))[0].score) === 5, 'organisers still get scores');
  must(!JSON.stringify(pub).includes(hk.judge) && !JSON.stringify(pub).includes('Nice work'), 'no judge ids or comments in the leaderboard');
  console.log('  ok   leaderboard: weighted score, Secure by design tie-break, progress-only live board, no public scores, awards');
}

// ---------- Lecturers, judges and invitation links (41, 42) ----------
{
  const ev = hk.ev.id;
  const invite = (uid, email, role) => as(uid, () => q(`select public.invite_event_member($1, $2, $3) as r`, [ev, email, role]));
  const tokenFor = async (email) => (await q(`select payload->>'invite_token' as t, payload->>'role' as role from public.email_outbox where recipient_email = $1 order by created_at desc limit 1`, [email]))[0];

  // Invitations: organisers only, judge or lecturer only.
  await refused('an attendee inviting a lecturer', hk.students[0], `select public.invite_event_member($1, 'x@uwl.ac.uk', 'lecturer')`, [ev]);
  await refused('inviting someone as an organiser', hk.org, `select public.invite_event_member($1, 'x@uwl.ac.uk', 'organiser')`, [ev]);
  const [{ r: r1 }] = await invite(hk.org, 'lena.lecturer@uwl.ac.uk', 'lecturer');
  must(r1 === 'invited', 'a new address is invited');
  const t1 = await tokenFor('lena.lecturer@uwl.ac.uk');
  must(t1.t && t1.role === 'lecturer', 'the invitation email carries a token and the role');
  // One click: whoever signs in and opens the link gets the role, once.
  const lec = await mk('lena.personal@gmail.com', 'Lena Lecturer');
  const [{ accept_member_invite: acc }] = await as(lec, () => q(`select public.accept_member_invite($1)`, [t1.t]));
  must(acc.role === 'lecturer' && acc.event_id === ev, 'the link adds the lecturer role for the event');
  await as(lec, () => q(`select public.accept_member_invite($1)`, [t1.t])); // opening it again is fine
  await refused('a second person using the same link', hk.students[2], `select public.accept_member_invite($1)`, [t1.t]);
  await refused('a made-up token', hk.students[2], `select public.accept_member_invite(gen_random_uuid())`);
  await invite(hk.org, 'old.invite@uwl.ac.uk', 'judge');
  const old = await tokenFor('old.invite@uwl.ac.uk');
  await q(`update public.member_invites set created_at = now() - interval '15 days' where token = $1`, [old.t]);
  await refused('an expired link', hk.students[2], `select public.accept_member_invite($1)`, [old.t]);
  // An existing verified account gets access straight away.
  const lec2 = await mk('lee.lecturer@uwl.ac.uk', 'Lee Lecturer');
  const [{ r: r2 }] = await invite(hk.org, 'lee.lecturer@uwl.ac.uk', 'lecturer');
  must(r2 === 'added', 'an existing account is added straight away');
  const people = await as(hk.org, () => q(`select role, kind, email from public.event_studio_people($1)`, [ev]));
  must(people.some((p) => p.role === 'lecturer' && p.kind === 'member') && people.some((p) => p.role === 'judge' && p.kind === 'invite'), 'organisers see judges, lecturers and pending invitations');
  await refused('a lecturer listing judges and lecturers (emails)', lec, `select * from public.event_studio_people($1)`, [ev]);

  // Lecturers: read-only views, no personal data, no edits.
  const seen = await as(lec, () => q(`select id, can_manage from public.managed_events() where id = $1`, [ev]));
  must(seen.length === 1 && seen[0].can_manage === false, 'the lecturer sees the event in Studio, without manage rights');
  must((await as(lec, () => q(`select * from public.event_submissions($1)`, [ev]))).length === 5, 'lecturer sees submissions');
  must((await as(lec, () => q(`select * from public.event_teams($1)`, [ev]))).length === 5, 'lecturer sees teams');
  must((await as(lec, () => q(`select * from public.judging_results($1)`, [ev]))).length === 5, 'lecturer sees judging results');
  must((await as(lec, () => q(`select * from public.judging_progress($1)`, [ev]))).length >= 2, 'lecturer sees judging progress');
  await as(lec, () => q(`select * from public.event_team_results($1)`, [ev]));
  const [{ d }] = await as(lec, () => q(`select public.can_see_draft_results($1) as d`, [ev]));
  must(d === true, 'lecturers can see the draft ranking');
  const prog = await as(lec, () => q(`select * from public.judging_progress($1)`, [ev]));
  must(!JSON.stringify(prog).includes('@'), 'judging progress has no email addresses');
  await refused('a lecturer reading registrations (attendee list and emails)', lec, `select * from public.event_registrations($1)`, [ev]);
  await refused('a lecturer reading the judge list (emails)', lec, `select * from public.event_judges($1)`, [ev]);
  await refused('a lecturer setting a result', lec, `select public.set_team_result($1, $2, null, 'winner', 1)`, [ev, hk.teams[0]]);
  await refused('a lecturer publishing results', lec, `select public.publish_results($1, false)`, [ev]);
  await refused('a lecturer inviting people', lec, `select public.invite_event_member($1, 'y@uwl.ac.uk', 'judge')`, [ev]);
  await refused('a lecturer assigning judges', lec, `select public.set_judge_assignments($1, $2, '{}')`, [ev, hk.judge]);
  await refused('a lecturer scoring', lec, `select public.submit_judge_score($1, $2, '')`, [hk.subs[0], hk.score([3, 3, 3, 3, 3, 3])]);
  await refused('a lecturer uploading event media', lec, `insert into storage.objects (bucket_id, name) values ('event-media', $1) returning name`, [`events/${ev}/x.webp`]);
  const upd = await as(lec, () => q(`update public.events set title = 'Hacked' where id = $1 returning id`, [ev]));
  must(upd.length === 0, 'a lecturer cannot edit the event');
  const crit = await as(lec, () => q(`update public.judging_criteria set weight = 50 where event_id = $1 returning id`, [ev]));
  must(crit.length === 0, 'a lecturer cannot change the criteria');
  await refused('a lecturer removing a photo', lec, `select public.remove_person_avatar($1)`, [hk.students[0]]);
  const lecOther = await as(lec2, () => q(`select * from public.event_submissions($1)`, [ev]));
  must(lecOther.length === 5, 'the second lecturer also has access');

  // Judges: no attendee lists, emails or other judges' scores.
  await refused('a judge reading registrations', hk.judge, `select * from public.event_registrations($1)`, [ev]);
  await refused('a judge reading the judge list', hk.judge, `select * from public.event_judges($1)`, [ev]);
  await refused('a judge reading combined results', hk.judge, `select * from public.judging_results($1)`, [ev]);
  await refused('a judge reading other judges\' feedback', hk.judge, `select * from public.event_judge_feedback($1)`, [ev]);
  await refused('a judge reading judging progress', hk.judge, `select * from public.judging_progress($1)`, [ev]);
  await refused('a judge reading submissions as an organiser', hk.judge, `select * from public.event_submissions($1)`, [ev]);
  const own = await as(hk.judge, () => q(`select scores from public.judge_event_submissions($1) where scores is not null`, [ev]));
  must(own.length === 4, `a judge sees only their own scores (${own.length})`);

  // Assignments: a judge with assignments sees and scores only those teams.
  must((await as(hk.judge, () => q(`select * from public.judge_event_submissions($1)`, [ev]))).length === 5, 'no assignments: every team');
  await refused('an attendee assigning judges', hk.students[0], `select public.set_judge_assignments($1, $2, $3)`, [ev, hk.judge, [hk.teams[0]]]);
  await as(hk.org, () => q(`select public.set_judge_assignments($1, $2, $3)`, [ev, hk.judge, [hk.teams[0], hk.teams[1]]]));
  const mine = await as(hk.judge, () => q(`select team_id from public.judge_event_submissions($1)`, [ev]));
  must(mine.length === 2 && mine.every((m) => [hk.teams[0], hk.teams[1]].includes(m.team_id)), 'the judge sees only assigned teams');
  await refused('a judge scoring an unassigned team', hk.judge, `select public.submit_judge_score($1, $2, '')`, [hk.subs[3], hk.score([3, 3, 3, 3, 3, 3])]);
  await as(hk.judge, () => q(`select public.submit_judge_score($1, $2, '')`, [hk.subs[1], hk.score([4, 4, 4, 4, 4, 4])]));
  const [mj] = await as(hk.judge, () => q(`select submissions from public.my_judging_events() where event_id = $1`, [ev]));
  must(mj.submissions === 2, 'my_judging_events counts only assigned teams');
  const prog2 = await as(hk.org, () => q(`select to_score, assigned_teams from public.judging_progress($1) where judge_id = $2`, [ev, hk.judge]));
  must(prog2[0].to_score === 2 && prog2[0].assigned_teams.length === 2, 'progress shows the assignment');
  await as(hk.org, () => q(`select public.set_judge_assignments($1, $2, '{}')`, [ev, hk.judge]));
  must((await as(hk.judge, () => q(`select * from public.judge_event_submissions($1)`, [ev]))).length === 5, 'clearing assignments shows every team again');
  // Removing a lecturer ends their access.
  const [lm] = await q(`select id from public.members where user_id = $1 and role = 'lecturer'`, [lec2]);
  await as(hk.org, () => q(`select public.remove_event_member($1, 'member', $2)`, [ev, lm.id]));
  await refused('a removed lecturer', lec2, `select * from public.event_submissions($1)`, [ev]);
  console.log('  ok   studio roles: lecturer read-only, judge assignments and privacy, one-click invitation links');
}

// ---------- Profiles, judges on show, team members for judges (45) ----------
{
  const ev = hk.ev.id;
  const me = hk.students[0];
  // Profile fields: own row only, links checked for https and the right site.
  await as(me, () => q(`update public.profiles set headline = 'Year 2 Computer Science, UWL', linkedin_url = 'https://www.linkedin.com/in/student-one',
    github_url = 'https://github.com/student-one', website_url = 'https://student.one', social_url = 'https://x.com/student_one' where id = $1`, [me]));
  for (const [col, bad] of [['linkedin_url', 'http://linkedin.com/in/x'], ['linkedin_url', 'https://evil.com/linkedin.com'], ['github_url', 'https://gitlab.com/x'],
    ['social_url', 'https://facebook.com/x'], ['website_url', 'javascript:alert(1)'], ['headline', 'x'.repeat(81)], ['bio', 'x'.repeat(201)]]) {
    await refused(`saving ${col} = ${bad.slice(0, 30)}`, me, `update public.profiles set ${col} = $2 where id = $1 returning id`, [me, bad]);
  }
  const otherRow = await as(me, () => q(`update public.profiles set headline = 'Hacked' where id = $1 returning id`, [hk.students[1]]));
  must(otherRow.length === 0, 'nobody can edit someone else\'s profile');

  // GitHub sign-ins get their GitHub link; other sign-ins don't.
  const [gh] = await q(`insert into auth.users (email, email_confirmed_at, raw_user_meta_data, raw_app_meta_data) values ('octo@example.com', now(), $1, $2) returning id`,
    [{ full_name: 'Octo Cat', user_name: 'octo-cat', avatar_url: 'https://avatars.githubusercontent.com/u/1' }, { provider: 'github' }]);
  const [ghp] = await q(`select full_name, github_url from public.profiles where id = $1`, [gh.id]);
  must(ghp.full_name === 'Octo Cat' && ghp.github_url === 'https://github.com/octo-cat', `GitHub sign-in prefill: ${JSON.stringify(ghp)}`);
  const [plain] = await q(`select full_name, github_url from public.profiles where id = $1`, [hk.students[2]]);
  must(plain.github_url === '', 'email sign-ins get no GitHub link');

  // Teammates and judges see name, "what you do", photo and links, never emails.
  const [st] = await as(me, () => q(`select public.my_team_state($1) as s`, [ev]));
  const card = st.s.members.find((m) => m.user_id === me);
  must(card.headline === 'Year 2 Computer Science, UWL' && card.github_url === 'https://github.com/student-one' && 'confirmed' in card, 'my_team_state has member cards');
  must(!JSON.stringify(st.s).includes('@'), 'my_team_state has no email addresses');
  const js = await as(hk.judge, () => q(`select team_id, members, conflict from public.judge_event_submissions($1)`, [ev]));
  const t1 = js.find((r) => r.team_id === hk.teams[0]);
  must(t1.members.length === 1 && t1.members[0].full_name === 'Student 1' && t1.members[0].linkedin_url.includes('linkedin'), `judge sees team members: ${JSON.stringify(t1.members)}`);
  must(!JSON.stringify(js).includes('@'), 'judges see no email addresses');
  await q(`insert into public.submission_judge_conflicts (event_id, team_id, judge_id) values ($1, $2, $3) on conflict do nothing`, [ev, hk.teams[0], hk.judge]);
  const jc = (await as(hk.judge, () => q(`select members, conflict, scores from public.judge_event_submissions($1) where team_id = $2`, [ev, hk.teams[0]])))[0];
  must(jc.conflict === true && jc.scores === null && jc.members.length === 1, 'a conflicted judge still sees who is in the team');
  await q(`delete from public.submission_judge_conflicts where event_id = $1 and team_id = $2 and judge_id = $3`, [ev, hk.teams[0], hk.judge]);
  const os = await as(hk.org, () => q(`select members from public.event_submissions($1) limit 1`, [ev]));
  must(Array.isArray(os[0].members) && !JSON.stringify(os).includes('@'), 'organisers see member cards without emails');

  // Meet the judges: only complete, opted-in, not hidden; anyone can read it; no emails.
  const list = () => as(null, () => q(`select * from public.public_event_judges($1)`, [ev]));
  must((await list()).every((j) => j.full_name !== 'Jo Judge'), 'a judge without a title and organisation is not listed');
  await as(hk.judge, () => q(`update public.profiles set job_title = 'Head of security', organisation = 'Acme', bio = 'Builds safe things.' where id = $1`, [hk.judge]));
  let pub = await list();
  const jo = pub.find((j) => j.full_name === 'Jo Judge');
  must(jo && jo.organisation === 'Acme' && jo.role === 'judge', `the judge is listed: ${JSON.stringify(pub)}`);
  must(!JSON.stringify(pub).includes('@'), 'the public judges list has no email addresses');
  await as(hk.judge, () => q(`update public.profiles set show_as_judge = false where id = $1`, [hk.judge]));
  must(!(await list()).some((j) => j.full_name === 'Jo Judge'), 'unticking "Show me" removes the judge');
  await as(hk.judge, () => q(`update public.profiles set show_as_judge = true where id = $1`, [hk.judge]));
  const [jm] = await q(`select id from public.members where user_id = $1 and role = 'judge' and event_id = $2`, [hk.judge, ev]);
  await refused('a judge hiding themselves via the organiser call', hk.judge, `select public.set_member_on_site($1, $2, false)`, [ev, jm.id]);
  await as(hk.org, () => q(`select public.set_member_on_site($1, $2, false)`, [ev, jm.id]));
  must(!(await list()).some((j) => j.full_name === 'Jo Judge'), 'an organiser can hide a judge');
  const people = await as(hk.org, () => q(`select hidden_from_site, opted_in, profile_done from public.event_studio_people($1) where user_id = $2`, [ev, hk.judge]));
  must(people[0].hidden_from_site === true && people[0].opted_in === true && people[0].profile_done === true, 'Team and roles shows the site status');
  await as(hk.org, () => q(`select public.set_member_on_site($1, $2, true)`, [ev, jm.id]));
  must((await list()).some((j) => j.full_name === 'Jo Judge'), 'showing the judge again');
  // A lecturer who doesn't judge isn't listed; one who also judges is, as a lecturer.
  const lj = await mk('lj@uwl.ac.uk', 'Lee Lecturer');
  await q(`update public.profiles set job_title = 'Senior lecturer', organisation = 'UWL' where id = $1`, [lj]);
  await q(`insert into public.members (user_id, role, event_id, created_by) values ($1, 'lecturer', $2, $3)`, [lj, ev, hk.org]);
  must(!(await list()).some((j) => j.full_name === 'Lee Lecturer'), 'a lecturer who does not judge is not listed');
  await q(`insert into public.members (user_id, role, event_id, created_by) values ($1, 'judge', $2, $3)`, [lj, ev, hk.org]);
  pub = await list();
  must(pub.find((j) => j.full_name === 'Lee Lecturer')?.role === 'lecturer' && pub.filter((j) => j.full_name === 'Lee Lecturer').length === 1, 'a lecturer who judges is listed once, as a lecturer');
  console.log('  ok   profiles: links checked, GitHub prefill, member cards for teammates and judges, public judges list');
}
