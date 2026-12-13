-- Head-to-head judging. Organisers choose how the main competition is judged:
--   rubric   judges score each project against the criteria (as before)
--   pairwise judges are shown two projects at a time and pick the stronger one
--   both     judges do both; the app combines the two rankings
-- The app ranks head-to-head picks with the Bradley-Terry model. Partner challenges stay rubric-only.
-- Run after 31_security_hardening.sql.

alter table public.events add column if not exists judging_method text not null default 'rubric';
alter table public.events drop constraint if exists events_judging_method_check;
alter table public.events add constraint events_judging_method_check check (judging_method in ('rubric','pairwise','both'));

create table if not exists public.judge_comparisons (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  judge_id uuid not null references public.profiles(id) on delete cascade,
  winner_id uuid not null references public.team_submissions(id) on delete cascade,
  loser_id uuid not null references public.team_submissions(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint judge_comparisons_distinct check (winner_id <> loser_id)
);
-- One answer per judge per pair, whichever way round it was shown.
create unique index if not exists judge_comparisons_once
  on public.judge_comparisons (judge_id, least(winner_id, loser_id), greatest(winner_id, loser_id));
create index if not exists judge_comparisons_event on public.judge_comparisons (event_id);
alter table public.judge_comparisons enable row level security;
revoke all on public.judge_comparisons from anon, authenticated;

-- The next pair for the signed-in judge: the two least-compared projects this judge hasn't compared yet,
-- skipping teams they declared a conflict with. p_skip holds 'a:b' keys of pairs the judge skipped this session.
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
  insert into public.judge_comparisons (event_id, judge_id, winner_id, loser_id)
    values (v_w.event_id, auth.uid(), p_winner, p_loser)
    on conflict (judge_id, least(winner_id, loser_id), greatest(winner_id, loser_id))
    do update set winner_id = excluded.winner_id, loser_id = excluded.loser_id, created_at = now();
end $$;

-- Organisers: every pick, for the Bradley-Terry ranking and judge progress.
create or replace function public.event_judge_comparisons(p_event uuid)
returns table (winner_id uuid, loser_id uuid, judge_id uuid)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query select c.winner_id, c.loser_id, c.judge_id from public.judge_comparisons c
    join public.team_submissions s on s.id = c.winner_id and s.status = 'submitted'
    join public.team_submissions l on l.id = c.loser_id and l.status = 'submitted'
    where c.event_id = p_event;
end $$;

-- With head-to-head only, judges don't score the main criteria; partner challenge criteria still apply.
create or replace function public.submit_judge_score(p_submission uuid, p_scores jsonb, p_comment text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_submission public.team_submissions;
  v_pairwise boolean;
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
  select judging_method = 'pairwise' into v_pairwise from public.events where id = v_submission.event_id;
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
    where not (v_pairwise and c.track_id is null) and (not (p_scores ? c.id::text) or coalesce(p_scores->>c.id::text, '') !~ '^(10|[1-9])$')
  ) then raise exception 'Every score must be a whole number from 1 to 10'; end if;
  insert into public.submission_judge_scores (event_id, submission_id, judge_id, scores, comment)
    values (v_submission.event_id, p_submission, auth.uid(), p_scores, btrim(coalesce(p_comment, '')))
    on conflict (submission_id, judge_id) do update set scores = excluded.scores, comment = excluded.comment, updated_at = now();
end $$;

-- Judges need the method to show the right screen.
create or replace function public.judge_event_method(p_event uuid)
returns text language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_judge_event(p_event) then raise exception 'You are not assigned to judge this event' using errcode = '42501'; end if;
  return (select judging_method from public.events where id = p_event);
end $$;

revoke execute on function public.judge_next_pair(uuid, text[]) from public, anon;
revoke execute on function public.submit_judge_comparison(uuid, uuid) from public, anon;
revoke execute on function public.event_judge_comparisons(uuid) from public, anon;
revoke execute on function public.submit_judge_score(uuid, jsonb, text) from public, anon;
revoke execute on function public.judge_event_method(uuid) from public, anon;
grant execute on function public.judge_next_pair(uuid, text[]) to authenticated;
grant execute on function public.submit_judge_comparison(uuid, uuid) to authenticated;
grant execute on function public.event_judge_comparisons(uuid) to authenticated;
grant execute on function public.submit_judge_score(uuid, jsonb, text) to authenticated;
grant execute on function public.judge_event_method(uuid) to authenticated;
