-- 44: leaderboard phases, stricter project submissions and the judges' card view.
--
-- 1. Tracks can make the live link optional (HackUWL's Hardware & IoT track is set here).
-- 2. Project submissions gain a track, a live link and a stored "repo may be private" warning. A trigger
--    enforces the required fields whenever a project is submitted; drafts can stay incomplete.
-- 3. A progress-only live leaderboard for the public (checkpoints, project submitted, quests). It never
--    reads judges' scores.
-- 4. The final leaderboard returns position, team, track and awards to everyone, and scores only to
--    people who can see draft results (organisers and lecturers).
-- 5. Judges' and organisers' submission lists gain the track, live link, logo, members and warning;
--    judges also see the teams they declared a conflict for, marked as such.
-- Run after 43_hackuwl_event_setup.sql. Safe to run more than once.

-- ---------- 1. tracks: live link optional ----------
alter table public.event_tracks add column if not exists live_url_optional boolean not null default false;
update public.event_tracks t set live_url_optional = true
  from public.events e
  where e.id = t.event_id and e.slug = 'hackuwl-b4335' and t.kind = 'main'
    and lower(t.name) = 'hardware & iot' and not t.live_url_optional;

-- ---------- 2. submissions ----------
alter table public.team_submissions add column if not exists track_id uuid references public.event_tracks(id) on delete set null;
alter table public.team_submissions add column if not exists live_url text not null default '';
alter table public.team_submissions add column if not exists repo_unreachable boolean not null default false;
alter table public.team_submissions drop constraint if exists team_submissions_live_url_length;
alter table public.team_submissions add constraint team_submissions_live_url_length check (char_length(live_url) <= 500);

-- Every write: links are https and the track is one of the event's main tracks.
-- Submitting: every required field is present. The message lists everything that is missing.
create or replace function private.check_team_submission()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_track public.event_tracks;
  v_missing text[] := '{}';
  v_n integer;
begin
  if new.track_id is not null then
    select * into v_track from public.event_tracks where id = new.track_id;
    if not found or v_track.event_id <> new.event_id or v_track.kind <> 'main' then
      raise exception 'Choose one of this event''s tracks';
    end if;
  end if;
  if (new.repository_url <> '' and new.repository_url !~ '^https://[^[:space:]]+$')
     or (new.demo_url <> '' and new.demo_url !~ '^https://[^[:space:]]+$')
     or (new.live_url <> '' and new.live_url !~ '^https://[^[:space:]]+$') then
    raise exception 'Project links must start with https://';
  end if;
  if new.status <> 'submitted' then return new; end if;

  if new.track_id is null and exists (select 1 from public.event_tracks where event_id = new.event_id and kind = 'main') then
    v_missing := v_missing || 'a track'::text;
  end if;
  if char_length(btrim(new.title)) < 2 then v_missing := v_missing || 'a project title'::text; end if;
  if char_length(btrim(new.tagline)) < 5 then v_missing := v_missing || 'a one-line pitch'::text; end if;
  if char_length(btrim(new.description)) < 100 then v_missing := v_missing || 'a description of at least 100 characters'::text; end if;
  if new.repository_url !~* '^https://(www\.)?(github\.com|gitlab\.com)/[^/[:space:]]+/[^[:space:]]+$' then
    v_missing := v_missing || 'a public GitHub or GitLab repository link'::text;
  end if;
  if new.demo_url = '' then v_missing := v_missing || 'a demo video link'::text; end if;
  if new.live_url = '' and not coalesce(v_track.live_url_optional, false) then v_missing := v_missing || 'a live link'::text; end if;

  v_n := coalesce(array_length(v_missing, 1), 0);
  if v_n > 0 then
    raise exception 'Add % before submitting', case when v_n = 1 then v_missing[1]
      else array_to_string(v_missing[1:v_n - 1], ', ') || ' and ' || v_missing[v_n] end
      using errcode = '23514';
  end if;
  if char_length(btrim(new.tagline)) > 120 then
    raise exception 'Keep the one-line pitch to 120 characters or fewer' using errcode = '23514';
  end if;
  return new;
end $$;
revoke execute on function private.check_team_submission() from public, anon, authenticated;

drop trigger if exists team_submissions_check on public.team_submissions;
create trigger team_submissions_check
  before insert or update of status, title, tagline, description, repository_url, demo_url, live_url, track_id
  on public.team_submissions for each row execute function private.check_team_submission();

-- The team's main track: the submission's own, or the one the team leader chose.
create or replace function private.team_main_track(p_team uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select s.track_id from public.team_submissions s where s.team_id = p_team),
    (select tt.track_id from public.team_tracks tt join public.event_tracks t on t.id = tt.track_id
      where tt.team_id = p_team and t.kind = 'main' limit 1));
$$;
revoke execute on function private.team_main_track(uuid) from public, anon, authenticated;

create or replace function public.my_team_submission(p_event uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_result jsonb;
begin
  if auth.uid() is null or public.is_approved_event_attendee(p_event) is not true then
    raise exception 'A confirmed place is needed to view a project' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'id', s.id, 'event_id', s.event_id, 'team_id', s.team_id, 'title', s.title,
    'tagline', s.tagline, 'description', s.description, 'repository_url', s.repository_url,
    'demo_url', s.demo_url, 'live_url', s.live_url, 'track_id', s.track_id, 'repo_unreachable', s.repo_unreachable,
    'technologies', s.technologies, 'status', s.status, 'submitted_at', s.submitted_at, 'updated_at', s.updated_at
  ) into v_result
  from public.team_members tm join public.team_submissions s on s.team_id = tm.team_id and s.event_id = tm.event_id
  where tm.event_id = p_event and tm.user_id = auth.uid();
  return v_result;
end $$;

drop function if exists public.save_team_submission(uuid, text, text, text, text, text, text[], boolean);
create or replace function public.save_team_submission(
  p_event uuid, p_title text, p_tagline text, p_description text,
  p_repository_url text, p_demo_url text, p_technologies text[], p_submit boolean,
  p_track uuid default null, p_live_url text default '', p_repo_unreachable boolean default false
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_event public.events;
  v_team uuid;
  v_id uuid;
  v_track uuid := p_track;
  v_technologies text[] := coalesce(p_technologies, '{}'::text[]);
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  select * into v_event from public.events where id = p_event for update;
  if not found or v_event.status <> 'published' or v_event.max_team_size is null then
    raise exception 'This event is not accepting project submissions';
  end if;
  if now() > coalesce(v_event.submission_deadline, v_event.ends_at) then
    raise exception 'The project submission deadline has passed';
  end if;
  if public.is_approved_event_attendee(p_event) is not true then
    raise exception 'A confirmed place is needed to submit a project' using errcode = '42501';
  end if;
  select tm.team_id into v_team from public.team_members tm
    where tm.event_id = p_event and tm.user_id = auth.uid() for update;
  if v_team is null then raise exception 'Join or create a team before submitting a project'; end if;
  if cardinality(v_technologies) > 12 or exists (
    select 1 from unnest(v_technologies) t where char_length(btrim(t)) > 40
  ) then raise exception 'List up to 12 technologies, each no longer than 40 characters'; end if;
  -- No track given: the one the team leader chose, if any.
  v_track := coalesce(v_track, private.team_main_track(v_team));

  insert into public.team_submissions (
    event_id, team_id, title, tagline, description, repository_url, demo_url, live_url, track_id,
    repo_unreachable, technologies, status, submitted_at
  ) values (
    p_event, v_team, btrim(coalesce(p_title, '')), btrim(coalesce(p_tagline, '')), btrim(coalesce(p_description, '')),
    btrim(coalesce(p_repository_url, '')), btrim(coalesce(p_demo_url, '')), btrim(coalesce(p_live_url, '')), v_track,
    coalesce(p_repo_unreachable, false),
    (select coalesce(array_agg(distinct btrim(t)), '{}'::text[]) from unnest(v_technologies) t where btrim(t) <> ''),
    case when p_submit then 'submitted' else 'draft' end,
    case when p_submit then now() else null end
  ) on conflict (team_id) do update set
    title = excluded.title, tagline = excluded.tagline, description = excluded.description,
    repository_url = excluded.repository_url, demo_url = excluded.demo_url, live_url = excluded.live_url,
    track_id = excluded.track_id, repo_unreachable = excluded.repo_unreachable, technologies = excluded.technologies,
    status = excluded.status,
    submitted_at = case when p_submit then coalesce(public.team_submissions.submitted_at, now()) else null end
  returning id into v_id;

  -- The submission's track becomes the team's main track; partner challenges stay as they are.
  if v_track is not null then
    delete from public.team_tracks tt using public.event_tracks t
      where tt.team_id = v_team and t.id = tt.track_id and t.kind = 'main' and tt.track_id <> v_track;
    insert into public.team_tracks (team_id, event_id, track_id) values (v_team, p_event, v_track)
      on conflict (team_id, track_id) do nothing;
  end if;
  return v_id;
end $$;
revoke execute on function public.save_team_submission(uuid, text, text, text, text, text, text[], boolean, uuid, text, boolean) from public, anon;
grant execute on function public.save_team_submission(uuid, text, text, text, text, text, text[], boolean, uuid, text, boolean) to authenticated;

-- ---------- 3. the live leaderboard: progress only ----------
-- Public once the event has started. Ranked by checkpoints submitted, then a submitted project, then
-- approved quests. Nothing here reads judges' scores.
create or replace function public.event_live_leaderboard(p_event uuid)
returns table (
  rank integer, team_id uuid, team_name text, logo_path text, track_name text,
  checkpoints jsonb, project_submitted boolean, quests integer, is_mine boolean
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.events e where e.id = p_event and e.status = 'published' and e.starts_at <= now()) then
    return;
  end if;
  return query
  with teams as (
    select t.id, t.name, t.logo_path from public.teams t
    where t.event_id = p_event and exists (select 1 from public.team_members m where m.team_id = t.id)
  ), cps as (
    select s.team_id, jsonb_agg(c.title order by c.due_at, c.position) as list, count(*)::integer as n
    from public.checkpoint_submissions s join public.event_checkpoints c on c.id = s.checkpoint_id
    where s.event_id = p_event group by s.team_id
  ), qs as (
    select q.team_id, count(*)::integer as n from public.quest_claims q
    where q.event_id = p_event and q.status = 'approved' group by q.team_id
  ), subs as (
    select s.team_id from public.team_submissions s where s.event_id = p_event and s.status = 'submitted'
  )
  select (rank() over (order by coalesce(cps.n, 0) desc, (subs.team_id is not null) desc, coalesce(qs.n, 0) desc))::integer,
    t.id, t.name, t.logo_path, tr.name,
    coalesce(cps.list, '[]'::jsonb), subs.team_id is not null, coalesce(qs.n, 0),
    exists (select 1 from public.team_members m where m.team_id = t.id and m.user_id = auth.uid())
  from teams t
  left join cps on cps.team_id = t.id
  left join qs on qs.team_id = t.id
  left join subs on subs.team_id = t.id
  left join public.event_tracks tr on tr.id = private.team_main_track(t.id)
  order by 1, t.name;
end $$;
revoke execute on function public.event_live_leaderboard(uuid) from public;
grant execute on function public.event_live_leaderboard(uuid) to anon, authenticated;

-- ---------- 4. the final leaderboard ----------
-- Same ranking as 40, now with each team's track and awards. Scores, the Secure by design average,
-- judge counts and breakdowns are returned only to people who can see draft results.
drop function if exists public.event_leaderboard(uuid);
create or replace function public.event_leaderboard(p_event uuid)
returns table (
  rank integer, team_id uuid, team_name text, logo_path text, submission_id uuid, title text, tagline text,
  track_name text, awards jsonb,
  score numeric, secure_score numeric, judge_count integer, is_mine boolean, draft boolean, breakdown jsonb
)
language plpgsql stable security definer set search_path = '' as $$
declare v_published timestamptz; v_status text; v_draft_ok boolean;
begin
  select e.results_published_at, e.status::text into v_published, v_status from public.events e where e.id = p_event;
  if not found then return; end if;
  v_draft_ok := auth.uid() is not null and public.can_see_draft_results(p_event);
  if not v_draft_ok and (v_published is null or v_status <> 'published') then return; end if;

  return query
  with crit as (
    select c.id, c.name, c.weight, c.position from public.judging_criteria c
    where c.event_id = p_event and c.track_id is null
  ),
  subs as (
    select s.id, s.team_id, s.title, s.tagline from public.team_submissions s
    where s.event_id = p_event and s.status = 'submitted'
  ),
  per_crit as (
    select j.submission_id, c.id as criterion_id, avg((j.scores ->> c.id::text)::numeric) as avg_score
    from public.submission_judge_scores j
    join subs s on s.id = j.submission_id
    join crit c on j.scores ? c.id::text
    group by j.submission_id, c.id
  ),
  totals as (
    select s.id as submission_id,
      round(sum(pc.avg_score * c.weight) / nullif(sum(c.weight) filter (where pc.avg_score is not null), 0), 3) as score,
      round(max(pc.avg_score) filter (where lower(c.name) = 'secure by design'), 3) as secure_score,
      (select count(*)::integer from public.submission_judge_scores j where j.submission_id = s.id) as judge_count,
      coalesce(jsonb_agg(jsonb_build_object('criterion', c.name, 'weight', c.weight, 'average', round(pc.avg_score, 2))
        order by c.position) filter (where c.id is not null), '[]'::jsonb) as breakdown
    from subs s
    left join per_crit pc on pc.submission_id = s.id
    left join crit c on c.id = pc.criterion_id
    group by s.id
  ),
  ranked as (
    select s.*, t.name as team_name, t.logo_path, tot.score, tot.secure_score, tot.judge_count, tot.breakdown,
      exists (select 1 from public.team_members m where m.team_id = s.team_id and m.user_id = auth.uid()) as mine,
      row_number() over (order by tot.score desc nulls last, tot.secure_score desc nulls last, t.name) as rn
    from subs s join public.teams t on t.id = s.team_id join totals tot on tot.submission_id = s.id
  )
  select case when r.score is null then null else r.rn::integer end, r.team_id, r.team_name, r.logo_path,
    r.id, r.title, r.tagline,
    (select tr.name from public.event_tracks tr where tr.id = private.team_main_track(r.team_id)),
    coalesce((select jsonb_agg(jsonb_build_object('track', coalesce(tr.name, 'Overall'), 'placement', x.placement)
        order by x.track_id nulls first, x.placement nulls last)
      from public.team_results x left join public.event_tracks tr on tr.id = x.track_id
      where x.team_id = r.team_id and x.outcome = 'winner'), '[]'::jsonb),
    case when v_draft_ok then r.score end,
    case when v_draft_ok then r.secure_score end,
    case when v_draft_ok then r.judge_count end,
    r.mine, v_published is null,
    case when v_draft_ok then r.breakdown end
  from ranked r order by r.rn;
end $$;
revoke execute on function public.event_leaderboard(uuid) from public;
grant execute on function public.event_leaderboard(uuid) to anon, authenticated;

-- ---------- 5. submission lists for judges and organisers ----------
drop function if exists public.judge_event_submissions(uuid);
create or replace function public.judge_event_submissions(p_event uuid)
returns table (
  submission_id uuid, team_id uuid, team_name text, logo_path text, members text[], track_id uuid,
  title text, tagline text, description text, repository_url text, demo_url text, live_url text,
  repo_unreachable boolean, technologies text[], conflict boolean, scores jsonb, comment text, judged_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_judge_event(p_event) then raise exception 'You are not assigned to judge this event' using errcode = '42501'; end if;
  return query
    select s.id, s.team_id, t.name, t.logo_path,
      coalesce((select array_agg(p.full_name order by m.joined_at) from public.team_members m
        join public.profiles p on p.id = m.user_id where m.team_id = s.team_id), '{}'::text[]),
      private.team_main_track(s.team_id),
      s.title, s.tagline, s.description, s.repository_url, s.demo_url, s.live_url, s.repo_unreachable, s.technologies,
      c.judge_id is not null,
      case when c.judge_id is null then j.scores end, case when c.judge_id is null then j.comment end,
      case when c.judge_id is null then j.updated_at end
    from public.team_submissions s join public.teams t on t.id = s.team_id
    left join public.submission_judge_scores j on j.submission_id = s.id and j.judge_id = auth.uid()
    left join public.submission_judge_conflicts c on c.event_id = p_event and c.team_id = s.team_id and c.judge_id = auth.uid()
    where s.event_id = p_event and s.status = 'submitted' and public.judge_assigned(p_event, s.team_id)
    order by s.submitted_at, t.name;
end $$;
revoke execute on function public.judge_event_submissions(uuid) from public, anon;
grant execute on function public.judge_event_submissions(uuid) to authenticated;

drop function if exists public.event_submissions(uuid);
create or replace function public.event_submissions(p_event uuid)
returns table (
  submission_id uuid, team_id uuid, team_name text, title text, tagline text, description text,
  repository_url text, demo_url text, technologies text[], status text, submitted_at timestamptz, updated_at timestamptz,
  logo_path text, members text[], track_id uuid, live_url text, repo_unreachable boolean
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_view_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query select s.id, s.team_id, t.name, s.title, s.tagline, s.description, s.repository_url,
    s.demo_url, s.technologies, s.status, s.submitted_at, s.updated_at,
    t.logo_path,
    coalesce((select array_agg(p.full_name order by m.joined_at) from public.team_members m
      join public.profiles p on p.id = m.user_id where m.team_id = s.team_id), '{}'::text[]),
    private.team_main_track(s.team_id), s.live_url, s.repo_unreachable
  from public.team_submissions s join public.teams t on t.id = s.team_id
  where s.event_id = p_event order by (s.status = 'submitted') desc, s.submitted_at desc nulls last, t.name;
end $$;
revoke execute on function public.event_submissions(uuid) from public, anon;
grant execute on function public.event_submissions(uuid) to authenticated;
