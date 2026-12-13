-- Achievement badges: 12 badges people earn by taking part. Artwork lives in app/static/badges/.
-- Separate from the Open Badges credentials in 17_open_badges.sql, which this file does not touch.
-- Ten badges are granted automatically by triggers after check-in, team join, submission, results
-- publishing and role changes. Two (secure-by-design, bug-hunter) are awarded by an event's organisers.
-- Run after 35_event_proposals.sql.

-- ---------- settings ----------
-- One row. Change the Founding Member cut-off without code:
--   update private.achievement_settings set founding_member_until = '2027-03-01 00:00 Europe/London';
create table if not exists private.achievement_settings (
  id boolean primary key default true check (id),
  founding_member_until timestamptz not null
);
insert into private.achievement_settings (id, founding_member_until)
  values (true, '2027-02-01 00:00:00+00') on conflict (id) do nothing;

-- ---------- when an event opened for registration (Early Bird) ----------
-- Registration opens when an event is published. Set by the database, never by the client.
alter table public.events add column if not exists published_at timestamptz;

create or replace function private.stamp_event_published()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.published_at := case when new.status = 'published' then now() end;
  elsif new.status = 'published' and old.status is distinct from 'published' then
    new.published_at := coalesce(old.published_at, now());
  else
    new.published_at := old.published_at;
  end if;
  return new;
end $$;
drop trigger if exists events_stamp_published on public.events;
create trigger events_stamp_published before insert or update on public.events
  for each row execute function private.stamp_event_published();

-- Existing published events: the best record of when they opened is when they were created.
update public.events set published_at = created_at where status = 'published' and published_at is null;

-- ---------- earned badges ----------
create table if not exists public.user_achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  badge_key text not null check (badge_key in (
    'first-event','early-bird','founding-member','first-hack','team-player','shipped-it',
    'secure-by-design','bug-hunter','podium','on-a-roll','explorer','helping-hand')),
  earned_at timestamptz not null default now(),
  event_id uuid references public.events(id) on delete set null,
  awarded_by uuid references public.profiles(id) on delete set null,   -- only for organiser-awarded badges
  note text not null default '' check (char_length(note) <= 300),
  seen_at timestamptz,                                                    -- null until the unlock card was shown
  constraint user_achievements_once unique (user_id, badge_key)
);
create index if not exists user_achievements_event on public.user_achievements (event_id);
alter table public.user_achievements enable row level security;
-- No policies and no grants: only the security-definer functions below read or write it.
revoke all on public.user_achievements from anon, authenticated;

-- Works out every automatic badge for one person. Safe to run any number of times: a badge is
-- added once and never taken away.
create or replace function private.sync_achievements(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_until timestamptz;
begin
  if p_user is null then return; end if;

  -- First Event: first check-in at any event.
  insert into public.user_achievements (user_id, badge_key, earned_at, event_id)
    select p_user, 'first-event', r.checked_in_at, r.event_id from public.registrations r
    where r.user_id = p_user and r.checked_in_at is not null
    order by r.checked_in_at limit 1
  on conflict (user_id, badge_key) do nothing;

  -- First Hack: first check-in at a hackathon.
  insert into public.user_achievements (user_id, badge_key, earned_at, event_id)
    select p_user, 'first-hack', r.checked_in_at, r.event_id
    from public.registrations r join public.events e on e.id = r.event_id
    where r.user_id = p_user and r.checked_in_at is not null and e.type = 'hackathon'
    order by r.checked_in_at limit 1
  on conflict (user_id, badge_key) do nothing;

  -- On a Roll: checked in at 3 events (dated by the third).
  insert into public.user_achievements (user_id, badge_key, earned_at, event_id)
    select p_user, 'on-a-roll', r.checked_in_at, r.event_id from public.registrations r
    where r.user_id = p_user and r.checked_in_at is not null
    order by r.checked_in_at offset 2 limit 1
  on conflict (user_id, badge_key) do nothing;

  -- Explorer: checked in at events from 3 different hosts (dated by the first visit to the third host).
  insert into public.user_achievements (user_id, badge_key, earned_at, event_id)
    select p_user, 'explorer', f.checked_in_at, f.event_id
    from (
      select distinct on (e.host_id) e.host_id, r.checked_in_at, r.event_id
      from public.registrations r join public.events e on e.id = r.event_id
      where r.user_id = p_user and r.checked_in_at is not null
      order by e.host_id, r.checked_in_at
    ) f
    order by f.checked_in_at offset 2 limit 1
  on conflict (user_id, badge_key) do nothing;

  -- Team Player: joined or formed a team.
  insert into public.user_achievements (user_id, badge_key, earned_at, event_id)
    select p_user, 'team-player', tm.joined_at, tm.event_id from public.team_members tm
    where tm.user_id = p_user
    order by tm.joined_at limit 1
  on conflict (user_id, badge_key) do nothing;

  -- Shipped It: their team submitted a project before the deadline (or before the event ended, if none).
  insert into public.user_achievements (user_id, badge_key, earned_at, event_id)
    select p_user, 'shipped-it', s.submitted_at, s.event_id
    from public.team_submissions s
    join public.team_members tm on tm.team_id = s.team_id and tm.user_id = p_user
    join public.events e on e.id = s.event_id
    where s.status = 'submitted' and s.submitted_at <= coalesce(e.submission_deadline, e.ends_at)
    order by s.submitted_at limit 1
  on conflict (user_id, badge_key) do nothing;

  -- Podium: their team placed 1st to 3rd in the main competition, once results are published.
  insert into public.user_achievements (user_id, badge_key, earned_at, event_id)
    select p_user, 'podium', e.results_published_at, e.id
    from public.team_results tr
    join public.team_members tm on tm.team_id = tr.team_id and tm.user_id = p_user
    join public.events e on e.id = tr.event_id
    where tr.track_id is null and tr.outcome = 'winner' and coalesce(tr.placement, 1) between 1 and 3
      and e.results_published_at is not null
    order by e.results_published_at limit 1
  on conflict (user_id, badge_key) do nothing;

  -- Helping Hand: a judge or check-in volunteer role on an event. (Mentors are named on help requests
  -- as free text, not linked to accounts, so they can't be matched to a person yet.)
  insert into public.user_achievements (user_id, badge_key, earned_at, event_id)
    select p_user, 'helping-hand', m.created_at, m.event_id from public.members m
    where m.user_id = p_user and m.role in ('judge', 'checkin') and m.event_id is not null
    order by m.created_at limit 1
  on conflict (user_id, badge_key) do nothing;

  -- Early Bird: registered within 48 hours of an event opening for registration (being published).
  -- Guests imported from Luma don't count: they didn't register here.
  insert into public.user_achievements (user_id, badge_key, earned_at, event_id)
    select p_user, 'early-bird', r.created_at, r.event_id
    from public.registrations r join public.events e on e.id = r.event_id
    where r.user_id = p_user and r.source = 'uwl' and e.published_at is not null
      and r.created_at <= e.published_at + interval '48 hours'
    order by r.created_at limit 1
  on conflict (user_id, badge_key) do nothing;

  -- Founding Member: account created before the launch window closed.
  select s.founding_member_until into v_until from private.achievement_settings s where s.id;
  insert into public.user_achievements (user_id, badge_key, earned_at)
    select p_user, 'founding-member', p.created_at from public.profiles p
    where p.id = p_user and v_until is not null and p.created_at < v_until
  on conflict (user_id, badge_key) do nothing;
end $$;
revoke all on function private.sync_achievements(uuid) from public, anon, authenticated;

-- ---------- triggers ----------
create or replace function private.achievements_after_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid;
begin
  if tg_table_name = 'registrations' or tg_table_name = 'team_members' or tg_table_name = 'members' then
    perform private.sync_achievements(new.user_id);
  elsif tg_table_name = 'profiles' then
    perform private.sync_achievements(new.id);
  elsif tg_table_name = 'team_submissions' then
    if new.status = 'submitted' then
      for v_user in select tm.user_id from public.team_members tm where tm.team_id = new.team_id loop
        perform private.sync_achievements(v_user);
      end loop;
    end if;
  elsif tg_table_name = 'team_results' then
    if exists (select 1 from public.events e where e.id = new.event_id and e.results_published_at is not null) then
      for v_user in select tm.user_id from public.team_members tm where tm.team_id = new.team_id loop
        perform private.sync_achievements(v_user);
      end loop;
    end if;
  elsif tg_table_name = 'events' then
    if new.results_published_at is not null and old.results_published_at is distinct from new.results_published_at then
      for v_user in select distinct tm.user_id from public.team_results tr join public.team_members tm on tm.team_id = tr.team_id
          where tr.event_id = new.id loop
        perform private.sync_achievements(v_user);
      end loop;
    end if;
  end if;
  return null;
end $$;
revoke all on function private.achievements_after_change() from public, anon, authenticated;

drop trigger if exists achievements_registrations on public.registrations;
create trigger achievements_registrations after insert or update of checked_in_at on public.registrations
  for each row execute function private.achievements_after_change();
drop trigger if exists achievements_team_members on public.team_members;
create trigger achievements_team_members after insert on public.team_members
  for each row execute function private.achievements_after_change();
drop trigger if exists achievements_members on public.members;
create trigger achievements_members after insert on public.members
  for each row execute function private.achievements_after_change();
drop trigger if exists achievements_profiles on public.profiles;
create trigger achievements_profiles after insert on public.profiles
  for each row execute function private.achievements_after_change();
drop trigger if exists achievements_team_submissions on public.team_submissions;
create trigger achievements_team_submissions after insert or update of status, submitted_at on public.team_submissions
  for each row execute function private.achievements_after_change();
drop trigger if exists achievements_team_results on public.team_results;
create trigger achievements_team_results after insert or update on public.team_results
  for each row execute function private.achievements_after_change();
drop trigger if exists achievements_events on public.events;
create trigger achievements_events after update of results_published_at on public.events
  for each row execute function private.achievements_after_change();

-- ---------- reading your own badges ----------
-- Also re-checks the automatic badges, so nothing is missed if a trigger didn't apply.
create or replace function public.my_achievements()
returns table (badge_key text, earned_at timestamptz, event_id uuid, event_title text, note text, seen boolean)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in to see your badges' using errcode = '42501'; end if;
  perform private.sync_achievements(auth.uid());
  return query select a.badge_key, a.earned_at, a.event_id, e.title, a.note, a.seen_at is not null
    from public.user_achievements a left join public.events e on e.id = a.event_id
    where a.user_id = auth.uid()
    order by a.earned_at;
end $$;

create or replace function public.mark_achievements_seen(p_keys text[])
returns void language sql security definer set search_path = '' as $$
  update public.user_achievements set seen_at = now()
  where user_id = auth.uid() and badge_key = any (p_keys) and seen_at is null;
$$;

-- Up to three badges for public cards, rarest first. Callers decide whether the person is listed.
create or replace function private.top_badges(p_user uuid)
returns text[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(k order by array_position(array[
      'bug-hunter','secure-by-design','podium','shipped-it','explorer','on-a-roll',
      'first-hack','helping-hand','team-player','founding-member','early-bird','first-event'], k)), '{}')
  from (
    select a.badge_key as k from public.user_achievements a where a.user_id = p_user
    order by array_position(array[
      'bug-hunter','secure-by-design','podium','shipped-it','explorer','on-a-roll',
      'first-hack','helping-hand','team-player','founding-member','early-bird','first-event'], a.badge_key)
    limit 3
  ) t;
$$;
revoke all on function private.top_badges(uuid) from public, anon, authenticated;

-- ---------- organiser-awarded badges ----------
create or replace function public.award_achievement(p_event uuid, p_user uuid, p_badge text, p_note text default '')
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_rows integer;
begin
  if p_badge is null or p_badge not in ('secure-by-design', 'bug-hunter') then
    raise exception 'Organisers can award Secure by Design or Bug Hunter only';
  end if;
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if p_user is null or p_user = auth.uid() then raise exception 'You can''t award a badge to yourself' using errcode = '42501'; end if;
  if not exists (select 1 from public.registrations r where r.event_id = p_event and r.user_id = p_user and r.status = 'approved')
     and not exists (select 1 from public.team_members tm where tm.event_id = p_event and tm.user_id = p_user) then
    raise exception 'They need a confirmed place at this event';
  end if;
  if char_length(coalesce(p_note, '')) > 300 then raise exception 'Keep the note under 300 characters'; end if;
  insert into public.user_achievements (user_id, badge_key, earned_at, event_id, awarded_by, note)
    values (p_user, p_badge, now(), p_event, auth.uid(), btrim(coalesce(p_note, '')))
    on conflict (user_id, badge_key) do nothing;
  get diagnostics v_rows = row_count;
  return case when v_rows = 1 then 'awarded' else 'already' end;
end $$;

-- Only a badge awarded at this event, by someone who can manage it, can be taken back.
create or replace function public.revoke_achievement(p_event uuid, p_user uuid, p_badge text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_badge is null or p_badge not in ('secure-by-design', 'bug-hunter') then
    raise exception 'Only organiser-awarded badges can be revoked';
  end if;
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  delete from public.user_achievements a
  where a.user_id = p_user and a.badge_key = p_badge and a.event_id = p_event;
end $$;

create or replace function public.event_achievement_awards(p_event uuid)
returns table (user_id uuid, full_name text, team_name text, badge_key text, note text, earned_at timestamptz, awarded_by_name text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query select a.user_id, p.full_name, t.name, a.badge_key, a.note, a.earned_at, coalesce(b.full_name, '')
    from public.user_achievements a
    join public.profiles p on p.id = a.user_id
    left join public.team_members tm on tm.event_id = p_event and tm.user_id = a.user_id
    left join public.teams t on t.id = tm.team_id
    left join public.profiles b on b.id = a.awarded_by
    where a.event_id = p_event and a.badge_key in ('secure-by-design', 'bug-hunter')
    order by a.earned_at desc;
end $$;

-- People an organiser can award at this event: confirmed attendees, with their team if they have one.
create or replace function public.event_award_candidates(p_event uuid)
returns table (user_id uuid, full_name text, team_name text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query select p.id, p.full_name, t.name
    from public.registrations r
    join public.profiles p on p.id = r.user_id
    left join public.team_members tm on tm.event_id = p_event and tm.user_id = r.user_id
    left join public.teams t on t.id = tm.team_id
    where r.event_id = p_event and r.status = 'approved' and r.user_id <> auth.uid()
    order by t.name nulls last, p.full_name;
end $$;

-- ---------- badges on public lists (only for people who opted in to that list) ----------
drop function if exists public.season_leaderboard(date, date);
create function public.season_leaderboard(p_start date, p_end date)
returns table(rank integer, full_name text, university text, events_attended integer, skills_practised integer, points integer, badges text[])
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_start is null or p_end is null or p_end <= p_start or p_end - p_start > 370 then raise exception 'Choose a season of up to 370 days'; end if;
  return query with attended as (
    select r.user_id, count(distinct r.event_id)::int event_count,
      array_agg(distinct event_skills.skill) filter (where event_skills.skill is not null) skills
    from public.registrations r join public.events e on e.id = r.event_id
    left join lateral unnest(e.skills) as event_skills(skill) on true
    where r.status = 'approved' and r.checked_in_at is not null and e.status = 'published'
      and (e.starts_at at time zone 'Europe/London') >= p_start::timestamp
      and (e.starts_at at time zone 'Europe/London') < (p_end + 1)::timestamp
    group by r.user_id
  ), scored as (
    select a.user_id, p.full_name, p.university, a.event_count, coalesce(cardinality(a.skills), 0)::int skill_count,
      (a.event_count * 10 + coalesce(cardinality(a.skills), 0))::int score
    from attended a join public.profiles p on p.id = a.user_id
    where p.leaderboard_opt_in and p.full_name <> ''
  )
  select dense_rank() over (order by s.score desc)::int, s.full_name, s.university, s.event_count, s.skill_count, s.score,
    private.top_badges(s.user_id)
  from scored s order by s.score desc, s.full_name limit 100;
end $$;
revoke all on function public.season_leaderboard(date, date) from public;
grant execute on function public.season_leaderboard(date, date) to anon, authenticated;

drop function if exists public.event_networking_directory(uuid);
create function public.event_networking_directory(p_event uuid)
returns table(full_name text, university text, course text, year_of_study text, skills text[], badges text[])
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.events e join public.registrations r on r.event_id = e.id
    where e.id = p_event and e.status = 'published' and r.user_id = auth.uid() and r.status = 'approved'
  ) then raise exception 'A confirmed place is required to view this directory'; end if;
  return query
    select p.full_name, p.university, p.course, p.year_of_study, p.skills, private.top_badges(p.id)
    from public.registrations r join public.profiles p on p.id = r.user_id
    where r.event_id = p_event and r.status = 'approved' and p.networking_opt_in
    order by p.full_name;
end $$;

-- ---------- grants ----------
revoke all on function public.my_achievements(), public.mark_achievements_seen(text[]),
  public.award_achievement(uuid, uuid, text, text), public.revoke_achievement(uuid, uuid, text),
  public.event_achievement_awards(uuid), public.event_award_candidates(uuid),
  public.event_networking_directory(uuid) from public, anon;
grant execute on function public.my_achievements(), public.mark_achievements_seen(text[]),
  public.award_achievement(uuid, uuid, text, text), public.revoke_achievement(uuid, uuid, text),
  public.event_achievement_awards(uuid), public.event_award_candidates(uuid),
  public.event_networking_directory(uuid) to authenticated;

-- ---------- backfill (runs once) ----------
-- Everyone gets the badges their history already earns. They're marked as seen so existing users
-- aren't greeted by a stack of celebrations; they appear on the profile straight away.
do $$
declare
  v_user uuid;
begin
  for v_user in select id from public.profiles loop
    perform private.sync_achievements(v_user);
  end loop;
  update public.user_achievements set seen_at = now() where seen_at is null;
end $$;
