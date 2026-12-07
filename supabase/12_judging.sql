-- UWL Events v2: event-scoped judge invitations, private rubric scorecards and weighted results.
-- Run after 11_team_submissions.sql. Judges are existing event-scoped members.

create table if not exists public.submission_judge_scores (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  submission_id uuid not null references public.team_submissions(id) on delete cascade,
  judge_id uuid not null references public.profiles(id) on delete cascade,
  scores jsonb not null check (jsonb_typeof(scores) = 'object'),
  comment text not null default '' check (char_length(comment) <= 2000),
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint submission_judge_scores_once unique (submission_id, judge_id)
);
create index if not exists submission_judge_scores_event on public.submission_judge_scores (event_id, judge_id);

create table if not exists public.submission_judge_conflicts (
  event_id uuid not null references public.events(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  judge_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null default '' check (char_length(reason) <= 1000),
  declared_at timestamptz not null default now(),
  primary key (event_id, team_id, judge_id)
);

alter table public.submission_judge_scores enable row level security;
alter table public.submission_judge_conflicts enable row level security;
revoke all on public.submission_judge_scores, public.submission_judge_conflicts from anon, authenticated;

create or replace function public.can_judge_event(p_event uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (
    select 1 from public.members m where m.user_id = auth.uid() and m.role = 'judge' and m.event_id = p_event
  );
$$;

create or replace function public.invite_event_judge(p_event uuid, p_email text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(trim(p_email));
  v_user uuid;
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or char_length(v_email) > 254 then
    raise exception 'Enter a valid email address';
  end if;
  select id into v_user from auth.users where lower(email) = v_email and email_confirmed_at is not null limit 1;
  if v_user is not null then
    insert into public.members (user_id, role, event_id, created_by) values (v_user, 'judge', p_event, auth.uid())
      on conflict on constraint members_unique do nothing;
    return 'added';
  end if;
  insert into public.member_invites (email, role, event_id, created_by) values (v_email, 'judge', p_event, auth.uid())
    on conflict on constraint invites_unique do update set accepted_at = null;
  return 'invited';
end $$;

create or replace function public.event_judges(p_event uuid)
returns table (id uuid, kind text, full_name text, email text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query
    select m.id, 'member'::text, p.full_name, p.email, m.created_at
      from public.members m join public.profiles p on p.id = m.user_id
      where m.role = 'judge' and m.event_id = p_event
    union all
    select i.id, 'invite'::text, ''::text, i.email, i.created_at
      from public.member_invites i where i.role = 'judge' and i.event_id = p_event and i.accepted_at is null
    order by 5 desc;
end $$;

create or replace function public.remove_event_judge(p_event uuid, p_kind text, p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if p_kind = 'member' then
    delete from public.members where id = p_id and role = 'judge' and event_id = p_event;
  elsif p_kind = 'invite' then
    delete from public.member_invites where id = p_id and role = 'judge' and event_id = p_event and accepted_at is null;
  else
    raise exception 'Invalid judge record';
  end if;
  if not found then raise exception 'Judge assignment not found'; end if;
end $$;

create or replace function public.my_judging_events()
returns table (event_id uuid, title text, starts_at timestamptz, ends_at timestamptz, submissions integer, scored integer)
language sql stable security definer set search_path = '' as $$
  select e.id, e.title, e.starts_at, e.ends_at,
    (select count(*)::int from public.team_submissions s where s.event_id = e.id and s.status = 'submitted'
      and not exists (select 1 from public.submission_judge_conflicts c where c.event_id=e.id and c.team_id=s.team_id and c.judge_id=auth.uid())),
    (select count(*)::int from public.submission_judge_scores j join public.team_submissions s on s.id = j.submission_id
      where j.event_id = e.id and j.judge_id = auth.uid() and s.status = 'submitted')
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
    order by s.submitted_at, t.name;
end $$;

create or replace function public.submit_judge_score(p_submission uuid, p_scores jsonb, p_comment text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_submission public.team_submissions;
  v_criteria_count integer;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  select * into v_submission from public.team_submissions where id = p_submission for update;
  if not found or v_submission.status <> 'submitted' then raise exception 'This project is not open for judging'; end if;
  if not public.can_judge_event(v_submission.event_id) then raise exception 'You are not assigned to judge this event' using errcode = '42501'; end if;
  if exists (select 1 from public.submission_judge_conflicts c where c.event_id = v_submission.event_id and c.team_id = v_submission.team_id and c.judge_id = auth.uid()) then
    raise exception 'You declared a conflict for this team and cannot score it';
  end if;
  if char_length(coalesce(p_comment, '')) > 2000 then raise exception 'Comment must be 2,000 characters or fewer'; end if;
  select count(*)::int into v_criteria_count from public.judging_criteria where event_id = v_submission.event_id;
  if v_criteria_count = 0 then raise exception 'The organiser has not set judging criteria'; end if;
  if p_scores is null or jsonb_typeof(p_scores) <> 'object' then
    raise exception 'Score every judging criterion once';
  end if;
  if (select count(*) from jsonb_object_keys(p_scores)) <> v_criteria_count then
    raise exception 'Score every judging criterion once';
  end if;
  if exists (
    select 1 from public.judging_criteria c where c.event_id = v_submission.event_id
      and (not (p_scores ? c.id::text) or coalesce(p_scores->>c.id::text, '') !~ '^(10|[1-9])$')
  ) then raise exception 'Every score must be a whole number from 1 to 10'; end if;
  insert into public.submission_judge_scores (event_id, submission_id, judge_id, scores, comment)
    values (v_submission.event_id, p_submission, auth.uid(), p_scores, btrim(coalesce(p_comment, '')))
    on conflict (submission_id, judge_id) do update set scores = excluded.scores, comment = excluded.comment, updated_at = now();
end $$;

create or replace function public.declare_judge_conflict(p_submission uuid, p_reason text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare v_submission public.team_submissions;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  select * into v_submission from public.team_submissions where id = p_submission and status = 'submitted';
  if not found then raise exception 'Submitted project not found'; end if;
  if not public.can_judge_event(v_submission.event_id) then raise exception 'You are not assigned to judge this event' using errcode = '42501'; end if;
  if char_length(coalesce(p_reason, '')) > 1000 then raise exception 'Conflict note must be 1,000 characters or fewer'; end if;
  insert into public.submission_judge_conflicts (event_id, team_id, judge_id, reason)
    values (v_submission.event_id, v_submission.team_id, auth.uid(), btrim(coalesce(p_reason, '')))
    on conflict (event_id, team_id, judge_id) do nothing;
  delete from public.submission_judge_scores where submission_id = p_submission and judge_id = auth.uid();
end $$;

create or replace function public.judging_results(p_event uuid)
returns table (
  submission_id uuid, team_name text, title text, raw_score numeric, normalized_score numeric, judge_count integer
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query
    with weighted as (
      select j.submission_id, j.judge_id,
        sum((j.scores->>c.id::text)::numeric * c.weight) / nullif(sum(c.weight), 0) as raw_score
      from public.submission_judge_scores j
      join public.judging_criteria c on c.event_id = j.event_id
      cross join lateral jsonb_object_keys(j.scores) score_key(key)
      where j.event_id = p_event and c.id::text = score_key.key
      group by j.submission_id, j.judge_id
    ), normalised as (
      select w.*, avg(w.raw_score) over (partition by w.judge_id) as judge_mean,
        stddev_pop(w.raw_score) over (partition by w.judge_id) as judge_sd
      from weighted w
    ), aggregates as (
      select n.submission_id, avg(n.raw_score)::numeric as raw_score,
        avg(case when coalesce(n.judge_sd, 0) = 0 then 0 else (n.raw_score - n.judge_mean) / n.judge_sd end)::numeric as normalized_score,
        count(*)::int as judge_count
      from normalised n group by n.submission_id
    )
    select s.id, t.name, s.title, a.raw_score, a.normalized_score, coalesce(a.judge_count, 0)
    from public.team_submissions s join public.teams t on t.id = s.team_id
    left join aggregates a on a.submission_id = s.id
    where s.event_id = p_event and s.status = 'submitted'
    order by a.normalized_score desc nulls last, a.raw_score desc nulls last, t.name;
end $$;

create or replace function public.event_judge_feedback(p_event uuid)
returns table (submission_id uuid, judge_name text, scores jsonb, comment text, updated_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query select j.submission_id, coalesce(p.full_name, 'Judge'), j.scores, j.comment, j.updated_at
    from public.submission_judge_scores j join public.profiles p on p.id = j.judge_id
    where j.event_id = p_event order by j.submission_id, p.full_name;
end $$;

revoke execute on function public.can_judge_event(uuid) from public, anon;
revoke execute on function public.invite_event_judge(uuid, text) from public, anon;
revoke execute on function public.event_judges(uuid) from public, anon;
revoke execute on function public.remove_event_judge(uuid, text, uuid) from public, anon;
revoke execute on function public.my_judging_events() from public, anon;
revoke execute on function public.judge_event_submissions(uuid) from public, anon;
revoke execute on function public.submit_judge_score(uuid, jsonb, text) from public, anon;
revoke execute on function public.declare_judge_conflict(uuid, text) from public, anon;
revoke execute on function public.judging_results(uuid) from public, anon;
revoke execute on function public.event_judge_feedback(uuid) from public, anon;
grant execute on function public.can_judge_event(uuid) to authenticated;
grant execute on function public.invite_event_judge(uuid, text) to authenticated;
grant execute on function public.event_judges(uuid) to authenticated;
grant execute on function public.remove_event_judge(uuid, text, uuid) to authenticated;
grant execute on function public.my_judging_events() to authenticated;
grant execute on function public.judge_event_submissions(uuid) to authenticated;
grant execute on function public.submit_judge_score(uuid, jsonb, text) to authenticated;
grant execute on function public.declare_judge_conflict(uuid, text) to authenticated;
grant execute on function public.judging_results(uuid) to authenticated;
grant execute on function public.event_judge_feedback(uuid) to authenticated;
