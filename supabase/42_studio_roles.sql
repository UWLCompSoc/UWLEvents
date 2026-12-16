-- 42: Studio access for lecturers and judges, invitation links and judge assignments.
--
-- Lecturer (event-scoped, read-only): sees the event in Studio (overview, schedule, numbers, teams,
--   submissions, judging progress and results, including the draft ranking). Never attendee lists or emails,
--   never anything that edits. Enforced by can_view_event in the read functions below; every write
--   function still requires can_manage_event.
-- Judge (event-scoped): judging only. Sees and scores the teams assigned to them, or every team when
--   they have no assignments. Judges never get attendee lists, emails or other judges' scores.
-- Organisers invite either role by email. The email carries a one-click link (/invite/<token>) that
--   works once, for 14 days, for whoever signs in and opens it. Signing in with the invited address
--   (verified) also accepts it, as before.
-- Run after 41_lecturer_role.sql. Safe to run more than once.

-- ---------- scope and invitation tokens ----------

alter table public.members drop constraint if exists members_scope;
alter table public.members add constraint members_scope check (
  (role = 'admin' and host_id is null and event_id is null) or
  (role in ('organiser','student_organiser') and (host_id is not null or event_id is not null)) or
  (role in ('checkin','judge','lecturer') and event_id is not null)
);

alter table public.member_invites add column if not exists token uuid not null default gen_random_uuid();
create unique index if not exists member_invites_token on public.member_invites (token);

-- ---------- who can see what ----------

create or replace function public.can_view_event(p_event uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (public.can_manage_event(p_event) or exists (
    select 1 from public.members m where m.user_id = auth.uid() and m.role = 'lecturer' and m.event_id = p_event));
$$;
revoke execute on function public.can_view_event(uuid) from public, anon;
grant execute on function public.can_view_event(uuid) to authenticated;

-- Lecturers see the draft ranking too (40_hackathon_leaderboard.sql).
create or replace function public.can_see_draft_results(p_event uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(public.can_view_event(p_event), false);
$$;

-- ---------- judge assignments ----------

create table if not exists public.judge_assignments (
  event_id uuid not null references public.events(id) on delete cascade,
  judge_id uuid not null references public.profiles(id) on delete cascade,
  team_id uuid not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (event_id, judge_id, team_id),
  constraint judge_assignments_team_fk foreign key (team_id, event_id) references public.teams(id, event_id) on delete cascade
);
alter table public.judge_assignments enable row level security;
revoke all on public.judge_assignments from anon, authenticated;

-- True when the calling judge may see this team: it is assigned to them, or they have no assignments.
create or replace function public.judge_assigned(p_event uuid, p_team uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.judge_assignments a where a.event_id = p_event and a.judge_id = auth.uid())
      or exists (select 1 from public.judge_assignments a where a.event_id = p_event and a.judge_id = auth.uid() and a.team_id = p_team);
$$;
revoke execute on function public.judge_assigned(uuid, uuid) from public, anon;
grant execute on function public.judge_assigned(uuid, uuid) to authenticated;

-- Organisers replace one judge's assignments (an empty list means the judge sees every team).
create or replace function public.set_judge_assignments(p_event uuid, p_judge uuid, p_teams uuid[])
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if not exists (select 1 from public.members where user_id = p_judge and role = 'judge' and event_id = p_event) then
    raise exception 'That person is not a judge for this event';
  end if;
  if exists (select 1 from unnest(coalesce(p_teams, '{}')) t(id) where not exists (select 1 from public.teams where id = t.id and event_id = p_event)) then
    raise exception 'Team not found';
  end if;
  delete from public.judge_assignments where event_id = p_event and judge_id = p_judge;
  insert into public.judge_assignments (event_id, judge_id, team_id, created_by)
    select distinct p_event, p_judge, t.id, auth.uid() from unnest(coalesce(p_teams, '{}')) t(id);
end $$;

-- Organisers and lecturers: judging progress, without email addresses.
create or replace function public.judging_progress(p_event uuid)
returns table (judge_id uuid, full_name text, assigned_teams uuid[], to_score integer, scored integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_view_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query
    select m.user_id, coalesce(nullif(p.full_name, ''), 'Judge'),
      coalesce((select array_agg(a.team_id order by a.created_at) from public.judge_assignments a where a.event_id = p_event and a.judge_id = m.user_id), '{}'),
      (select count(*)::int from public.team_submissions s where s.event_id = p_event and s.status = 'submitted'
        and (not exists (select 1 from public.judge_assignments a where a.event_id = p_event and a.judge_id = m.user_id)
             or exists (select 1 from public.judge_assignments a where a.event_id = p_event and a.judge_id = m.user_id and a.team_id = s.team_id))
        and not exists (select 1 from public.submission_judge_conflicts c where c.event_id = p_event and c.team_id = s.team_id and c.judge_id = m.user_id)),
      (select count(*)::int from public.submission_judge_scores j join public.team_submissions s on s.id = j.submission_id
        where j.event_id = p_event and j.judge_id = m.user_id and s.status = 'submitted')
    from public.members m join public.profiles p on p.id = m.user_id
    where m.role = 'judge' and m.event_id = p_event
    order by p.full_name;
end $$;

revoke execute on function public.set_judge_assignments(uuid, uuid, uuid[]) from public, anon;
revoke execute on function public.judging_progress(uuid) from public, anon;
grant execute on function public.set_judge_assignments(uuid, uuid, uuid[]) to authenticated;
grant execute on function public.judging_progress(uuid) to authenticated;

-- ---------- inviting judges and lecturers ----------

-- Organisers invite someone to judge or to view the event read-only. Always queues an email with a
-- one-click link. If the address already has a verified account, access starts straight away.
create or replace function public.invite_event_member(p_event uuid, p_email text, p_role public.member_role)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(trim(p_email));
  v_user uuid;
  v_event public.events;
  v_token uuid;
  v_result text := 'invited';
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if p_role not in ('judge', 'lecturer') then raise exception 'Invite people as a judge or a lecturer'; end if;
  if v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or char_length(v_email) > 254 then
    raise exception 'Enter a valid email address';
  end if;
  select * into v_event from public.events where id = p_event;
  if not found then raise exception 'Event not found'; end if;

  insert into public.member_invites (email, role, event_id, created_by) values (v_email, p_role, p_event, auth.uid())
    on conflict on constraint invites_unique
    do update set accepted_at = null, token = gen_random_uuid(), created_at = now(), created_by = excluded.created_by
    returning token into v_token;

  select id into v_user from auth.users where lower(email) = v_email and email_confirmed_at is not null limit 1;
  if v_user is not null then
    insert into public.members (user_id, role, event_id, created_by) values (v_user, p_role, p_event, auth.uid())
      on conflict on constraint members_unique do nothing;
    update public.member_invites set accepted_at = now() where token = v_token;
    v_result := 'added';
  end if;

  insert into public.email_outbox (event_id, recipient_email, message_type, payload)
  values (p_event, v_email, 'judge_invitation', jsonb_build_object(
    'event_id', v_event.id, 'event_title', v_event.title, 'event_slug', v_event.slug,
    'event_starts_at', v_event.starts_at, 'event_venue', v_event.venue,
    'role', p_role::text, 'invite_token', v_token));
  return v_result;
end $$;

-- The judging tab's invite now goes through the same path, so judges also get the one-click link.
create or replace function public.invite_event_judge(p_event uuid, p_email text)
returns text language sql security definer set search_path = '' as $$
  select public.invite_event_member(p_event, p_email, 'judge');
$$;

-- Organisers: everyone invited to judge or view this event, with pending invitations.
create or replace function public.event_studio_people(p_event uuid)
returns table (id uuid, kind text, role public.member_role, user_id uuid, full_name text, email text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query
    select m.id, 'member'::text, m.role, m.user_id, p.full_name, p.email, m.created_at
      from public.members m join public.profiles p on p.id = m.user_id
      where m.role in ('judge', 'lecturer') and m.event_id = p_event
    union all
    select i.id, 'invite'::text, i.role, null::uuid, ''::text, i.email, i.created_at
      from public.member_invites i
      where i.role in ('judge', 'lecturer') and i.event_id = p_event and i.accepted_at is null
    order by 7 desc;
end $$;

create or replace function public.remove_event_member(p_event uuid, p_kind text, p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if p_kind = 'member' then
    delete from public.members where id = p_id and role in ('judge', 'lecturer') and event_id = p_event;
  elsif p_kind = 'invite' then
    delete from public.member_invites where id = p_id and role in ('judge', 'lecturer') and event_id = p_event and accepted_at is null;
  else
    raise exception 'Invalid record';
  end if;
  if not found then raise exception 'Not found'; end if;
end $$;

-- The one-click link. Works once, within 14 days, for the signed-in person who opens it.
create or replace function public.accept_member_invite(p_token uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_invite public.member_invites;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  select * into v_invite from public.member_invites where token = p_token for update;
  if not found or v_invite.role not in ('judge', 'lecturer') or v_invite.event_id is null then
    raise exception 'This invitation link isn''t valid. Ask the organiser to send a new one.';
  end if;
  if v_invite.accepted_at is not null then
    if exists (select 1 from public.members where user_id = auth.uid() and role = v_invite.role and event_id = v_invite.event_id) then
      return jsonb_build_object('role', v_invite.role, 'event_id', v_invite.event_id);
    end if;
    raise exception 'This invitation has already been used. Ask the organiser to send a new one.';
  end if;
  if v_invite.created_at < now() - interval '14 days' then
    raise exception 'This invitation has expired. Ask the organiser to send a new one.';
  end if;
  insert into public.members (user_id, role, event_id, created_by)
    values (auth.uid(), v_invite.role, v_invite.event_id, v_invite.created_by)
    on conflict on constraint members_unique do nothing;
  update public.member_invites set accepted_at = now() where id = v_invite.id;
  return jsonb_build_object('role', v_invite.role, 'event_id', v_invite.event_id);
end $$;

revoke execute on function public.invite_event_member(uuid, text, public.member_role) from public, anon;
revoke execute on function public.event_studio_people(uuid) from public, anon;
revoke execute on function public.remove_event_member(uuid, text, uuid) from public, anon;
revoke execute on function public.accept_member_invite(uuid) from public, anon;
grant execute on function public.invite_event_member(uuid, text, public.member_role) to authenticated;
grant execute on function public.event_studio_people(uuid) to authenticated;
grant execute on function public.remove_event_member(uuid, text, uuid) to authenticated;
grant execute on function public.accept_member_invite(uuid) to authenticated;

-- ---------- read-only access for lecturers ----------
-- The same functions as before (11, 28, 29, 32, 12, 39 and 02), with can_view_event in place of
-- can_manage_event. Nothing here returns email addresses.

create or replace function public.event_submissions(p_event uuid)
returns table (
  submission_id uuid, team_id uuid, team_name text, title text, tagline text, description text,
  repository_url text, demo_url text, technologies text[], status text, submitted_at timestamptz, updated_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_view_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query select s.id, s.team_id, t.name, s.title, s.tagline, s.description, s.repository_url,
    s.demo_url, s.technologies, s.status, s.submitted_at, s.updated_at
  from public.team_submissions s join public.teams t on t.id = s.team_id
  where s.event_id = p_event order by (s.status = 'submitted') desc, s.submitted_at desc nulls last, t.name;
end $$;

create or replace function public.event_checkpoint_submissions(p_event uuid)
returns table (checkpoint_id uuid, team_id uuid, team_name text, data jsonb, submitted_at timestamptz, late boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_view_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query select s.checkpoint_id, s.team_id, t.name, s.data, s.submitted_at, s.late
    from public.checkpoint_submissions s join public.teams t on t.id = s.team_id
    where s.event_id = p_event order by s.submitted_at;
end $$;

create or replace function public.judging_results_for_track(p_event uuid, p_track uuid default null)
returns table (submission_id uuid, team_id uuid, team_name text, title text, raw_score numeric, normalized_score numeric, judge_count integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_view_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query
    with eligible as (
      select s.id, s.team_id from public.team_submissions s
      where s.event_id = p_event and s.status = 'submitted'
        and (p_track is null or exists (select 1 from public.team_tracks tt where tt.team_id = s.team_id and tt.track_id = p_track))
    ), weighted as (
      select j.submission_id, j.judge_id,
        sum((j.scores->>c.id::text)::numeric * c.weight) / nullif(sum(c.weight), 0) as raw
      from public.submission_judge_scores j
      join eligible e on e.id = j.submission_id
      join public.judging_criteria c on c.event_id = j.event_id
        and c.track_id is not distinct from p_track and j.scores ? c.id::text
      group by j.submission_id, j.judge_id
    ), normalised as (
      select w.*, avg(w.raw) over (partition by w.judge_id) as judge_mean,
        stddev_pop(w.raw) over (partition by w.judge_id) as judge_sd
      from weighted w
    ), aggregates as (
      select n.submission_id, avg(n.raw)::numeric as raw,
        avg(case when coalesce(n.judge_sd, 0) = 0 then 0 else (n.raw - n.judge_mean) / n.judge_sd end)::numeric as norm,
        count(*)::int as judges
      from normalised n group by n.submission_id
    )
    select e.id, e.team_id, t.name, s.title, a.raw, a.norm, coalesce(a.judges, 0)
    from eligible e join public.team_submissions s on s.id = e.id join public.teams t on t.id = e.team_id
    left join aggregates a on a.submission_id = e.id
    order by a.norm desc nulls last, a.raw desc nulls last, t.name;
end $$;

create or replace function public.event_team_results(p_event uuid)
returns table (team_id uuid, track_id uuid, outcome text, placement integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_view_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query select r.team_id, r.track_id, r.outcome, r.placement from public.team_results r where r.event_id = p_event;
end $$;

create or replace function public.event_judge_comparisons(p_event uuid)
returns table (winner_id uuid, loser_id uuid, judge_id uuid)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_view_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query select c.winner_id, c.loser_id, c.judge_id from public.judge_comparisons c
    join public.team_submissions s on s.id = c.winner_id and s.status = 'submitted'
    join public.team_submissions l on l.id = c.loser_id and l.status = 'submitted'
    where c.event_id = p_event;
end $$;

create or replace function public.event_judge_feedback(p_event uuid)
returns table (submission_id uuid, judge_name text, scores jsonb, comment text, updated_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_view_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query select j.submission_id, coalesce(p.full_name, 'Judge'), j.scores, j.comment, j.updated_at
    from public.submission_judge_scores j join public.profiles p on p.id = j.judge_id
    where j.event_id = p_event order by j.submission_id, p.full_name;
end $$;

create or replace function public.event_teams(p_event uuid)
returns table (
  id uuid, event_id uuid, name text, idea text, looking_for text[], captain_id uuid,
  invite_code text, members jsonb, my_request_id uuid, my_request_status public.team_request_status,
  join_requests jsonb, logo_path text
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if coalesce(public.is_approved_event_attendee(p_event) or public.can_view_event(p_event), false) is not true then
    raise exception 'A confirmed place is needed to view teams' using errcode = '42501';
  end if;
  return query
    select t.id, t.event_id, t.name, t.idea, t.looking_for, t.captain_id,
      case when exists (select 1 from public.team_members mine where mine.team_id = t.id and mine.user_id = auth.uid())
        then (select i.code from public.team_invites i where i.team_id = t.id and i.revoked_at is null
          and (i.expires_at is null or i.expires_at > now()) and (i.max_uses is null or i.uses < i.max_uses)
          order by i.created_at desc limit 1)
        else null end,
      coalesce((select jsonb_agg(jsonb_build_object(
        'user_id', tm.user_id, 'full_name', p.full_name, 'university', p.university,
        'course', p.course, 'year_of_study', p.year_of_study, 'skills', p.skills,
        'is_captain', tm.user_id = t.captain_id, 'avatar_path', p.avatar_path
      ) order by tm.joined_at) from public.team_members tm join public.profiles p on p.id = tm.user_id where tm.team_id = t.id), '[]'::jsonb),
      (select r.id from public.team_join_requests r where r.event_id = p_event and r.user_id = auth.uid()),
      (select r.status from public.team_join_requests r where r.event_id = p_event and r.user_id = auth.uid()),
      case when t.captain_id = auth.uid() or public.can_manage_event(p_event) then
        coalesce((select jsonb_agg(jsonb_build_object(
          'id', r.id, 'user_id', r.user_id, 'full_name', p.full_name, 'message', r.message, 'created_at', r.created_at
        ) order by r.created_at) from public.team_join_requests r join public.profiles p on p.id = r.user_id
          where r.team_id = t.id and r.status = 'pending'), '[]'::jsonb)
        else '[]'::jsonb end,
      t.logo_path
    from public.teams t where t.event_id = p_event order by t.created_at, t.name;
end $$;

create or replace function public.managed_events()
returns table (
  id uuid, slug text, title text, type public.event_type, host_id uuid, host_name text,
  starts_at timestamptz, ends_at timestamptz, venue text, mode public.event_mode, capacity integer,
  status public.event_status, requires_approval boolean, banner_path text,
  approved integer, pending integer, waitlist integer, checked_in integer, can_manage boolean
)
language sql stable security definer set search_path = '' as $$
  select e.id, e.slug, e.title, e.type, e.host_id, h.name, e.starts_at, e.ends_at, e.venue, e.mode, e.capacity,
         e.status, e.requires_approval, e.banner_path,
         count(*) filter (where r.status = 'approved')::int,
         count(*) filter (where r.status = 'pending')::int,
         count(*) filter (where r.status = 'waitlist')::int,
         count(*) filter (where r.checked_in_at is not null)::int,
         public.can_manage_event(e.id)
  from public.events e
  join public.hosts h on h.id = e.host_id
  left join public.registrations r on r.event_id = e.id
  where public.can_checkin_event(e.id) or public.can_view_event(e.id)
  group by e.id, h.name;
$$;

-- ---------- judges see only their assigned teams ----------
-- The same functions as in 12, 32 and 38, with judge_assigned added. No assignments: every team.

create or replace function public.my_judging_events()
returns table (event_id uuid, title text, starts_at timestamptz, ends_at timestamptz, submissions integer, scored integer)
language sql stable security definer set search_path = '' as $$
  select e.id, e.title, e.starts_at, e.ends_at,
    (select count(*)::int from public.team_submissions s where s.event_id = e.id and s.status = 'submitted'
      and not exists (select 1 from public.submission_judge_conflicts c where c.event_id=e.id and c.team_id=s.team_id and c.judge_id=auth.uid())
      and public.judge_assigned(e.id, s.team_id)),
    (select count(*)::int from public.submission_judge_scores j join public.team_submissions s on s.id = j.submission_id
      where j.event_id = e.id and j.judge_id = auth.uid() and s.status = 'submitted' and public.judge_assigned(e.id, s.team_id))
  from public.events e join public.members m on m.event_id = e.id and m.role = 'judge' and m.user_id = auth.uid()
  where e.status = 'published'
  order by e.starts_at desc;
$$;

create or replace function public.judge_event_submissions(p_event uuid)
returns table (
  submission_id uuid, team_id uuid, team_name text, title text, tagline text, description text,
  repository_url text, demo_url text, technologies text[], scores jsonb, comment text, judged_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_judge_event(p_event) then raise exception 'You are not assigned to judge this event' using errcode = '42501'; end if;
  return query
    select s.id, s.team_id, t.name, s.title, s.tagline, s.description, s.repository_url, s.demo_url,
      s.technologies, j.scores, j.comment, j.updated_at
    from public.team_submissions s join public.teams t on t.id = s.team_id
    left join public.submission_judge_scores j on j.submission_id = s.id and j.judge_id = auth.uid()
    where s.event_id = p_event and s.status = 'submitted'
      and not exists (select 1 from public.submission_judge_conflicts c where c.event_id = p_event and c.team_id = s.team_id and c.judge_id = auth.uid())
      and public.judge_assigned(p_event, s.team_id)
    order by s.submitted_at, t.name;
end $$;

create or replace function public.judge_next_pair(p_event uuid, p_skip text[] default '{}')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_a uuid; v_b uuid; v_done integer; v_n integer;
begin
  if not public.can_judge_event(p_event) then raise exception 'You are not assigned to judge this event' using errcode = '42501'; end if;
  with eligible as (
    select s.id, (select count(*)::int from public.judge_comparisons c where c.winner_id = s.id or c.loser_id = s.id) as seen
    from public.team_submissions s
    where s.event_id = p_event and s.status = 'submitted'
      and not exists (select 1 from public.submission_judge_conflicts x where x.event_id = p_event and x.team_id = s.team_id and x.judge_id = auth.uid())
      and public.judge_assigned(p_event, s.team_id)
  )
  select
    (select count(*)::int from eligible),
    (select count(*)::int from public.judge_comparisons c where c.event_id = p_event and c.judge_id = auth.uid()
       and c.winner_id in (select id from eligible) and c.loser_id in (select id from eligible)),
    p.a, p.b
  into v_n, v_done, v_a, v_b
  from (select 1) one
  left join lateral (
    select a.id as a, b.id as b from eligible a join eligible b on a.id < b.id
    where not exists (select 1 from public.judge_comparisons c where c.judge_id = auth.uid()
        and least(c.winner_id, c.loser_id) = a.id and greatest(c.winner_id, c.loser_id) = b.id)
      and not (a.id::text || ':' || b.id::text = any (coalesce(p_skip, '{}')))
    order by a.seen + b.seen, random()
    limit 1
  ) p on true;
  return jsonb_build_object('a', v_a, 'b', v_b, 'done', v_done, 'possible', v_n * (v_n - 1) / 2);
end $$;

create or replace function public.submit_judge_score(p_submission uuid, p_scores jsonb, p_comment text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_submission public.team_submissions;
  v_pairwise boolean;
  v_max integer;
  v_criteria_count integer;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  select * into v_submission from public.team_submissions where id = p_submission for update;
  if not found or v_submission.status <> 'submitted' then raise exception 'This project is not open for judging'; end if;
  if not public.can_judge_event(v_submission.event_id) then raise exception 'You are not assigned to judge this event' using errcode = '42501'; end if;
  if exists (select 1 from public.submission_judge_conflicts c where c.event_id = v_submission.event_id and c.team_id = v_submission.team_id and c.judge_id = auth.uid()) then
    raise exception 'You declared a conflict for this team and cannot score it';
  end if;
  if not public.judge_assigned(v_submission.event_id, v_submission.team_id) then
    raise exception 'This project is not assigned to you' using errcode = '42501';
  end if;
  if char_length(coalesce(p_comment, '')) > 2000 then raise exception 'Comment must be 2,000 characters or fewer'; end if;
  select judging_method = 'pairwise', score_max into v_pairwise, v_max from public.events where id = v_submission.event_id;
  select count(*)::int into v_criteria_count from private.criteria_for_team(v_submission.event_id, v_submission.team_id) c
    where not (v_pairwise and c.track_id is null);
  if v_criteria_count = 0 and not v_pairwise then raise exception 'The organiser has not set judging criteria'; end if;
  if v_criteria_count = 0 and btrim(coalesce(p_comment, '')) = '' then raise exception 'Write some feedback for the team first'; end if;
  if p_scores is null or jsonb_typeof(p_scores) <> 'object'
     or (select count(*) from jsonb_object_keys(p_scores)) <> v_criteria_count then
    raise exception 'Score every judging criterion once';
  end if;
  if exists (
    select 1 from private.criteria_for_team(v_submission.event_id, v_submission.team_id) c
    where not (v_pairwise and c.track_id is null)
      and (not (p_scores ? c.id::text) or coalesce(p_scores->>c.id::text, '') !~ '^[0-9]{1,2}$'
           or (p_scores->>c.id::text)::int not between 1 and v_max)
  ) then raise exception 'Every score must be a whole number from 1 to %', v_max; end if;
  insert into public.submission_judge_scores (event_id, submission_id, judge_id, scores, comment)
    values (v_submission.event_id, p_submission, auth.uid(), p_scores, btrim(coalesce(p_comment, '')))
    on conflict (submission_id, judge_id) do update set scores = excluded.scores, comment = excluded.comment, updated_at = now();
end $$;

create or replace function public.submit_judge_comparison(p_winner uuid, p_loser uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_w public.team_submissions; v_l public.team_submissions;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  if p_winner = p_loser then raise exception 'Choose between two different projects'; end if;
  select * into v_w from public.team_submissions where id = p_winner;
  select * into v_l from public.team_submissions where id = p_loser;
  if v_w.id is null or v_l.id is null or v_w.event_id <> v_l.event_id or v_w.status <> 'submitted' or v_l.status <> 'submitted' then
    raise exception 'These projects are not open for judging';
  end if;
  if not public.can_judge_event(v_w.event_id) then raise exception 'You are not assigned to judge this event' using errcode = '42501'; end if;
  if not exists (select 1 from public.events where id = v_w.event_id and judging_method in ('pairwise','both')) then
    raise exception 'This event does not use head-to-head judging';
  end if;
  if exists (select 1 from public.submission_judge_conflicts c where c.event_id = v_w.event_id and c.judge_id = auth.uid()
      and c.team_id in (v_w.team_id, v_l.team_id)) then
    raise exception 'You declared a conflict with one of these teams';
  end if;
  if not (public.judge_assigned(v_w.event_id, v_w.team_id) and public.judge_assigned(v_w.event_id, v_l.team_id)) then
    raise exception 'These projects are not both assigned to you' using errcode = '42501';
  end if;
  insert into public.judge_comparisons (event_id, judge_id, winner_id, loser_id)
    values (v_w.event_id, auth.uid(), p_winner, p_loser)
    on conflict (judge_id, least(winner_id, loser_id), greatest(winner_id, loser_id))
    do update set winner_id = excluded.winner_id, loser_id = excluded.loser_id, created_at = now();
end $$;

