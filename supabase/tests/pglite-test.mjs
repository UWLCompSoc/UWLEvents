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
create table auth.users (id uuid primary key default gen_random_uuid(), email text, email_confirmed_at timestamptz, raw_user_meta_data jsonb default '{}'::jsonb);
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
await as(stu, () => tryq('student cannot edit token directly (should fail)', q(`update public.profiles set calendar_feed_token='${'a'.repeat(64)}' where id=auth.uid()`)));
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
