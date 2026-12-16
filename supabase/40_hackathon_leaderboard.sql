-- 40: the hackathon leaderboard.
--
-- Every team with a submitted project, ranked by its final judging score: for each main criterion,
-- the average of the judges' scores, then the weighted average of those (weights from judging_criteria).
-- Ties are broken by the "Secure by design" average, then by team name.
-- Hidden until an organiser publishes results (29_results.sql: publish_results). Before that only the
-- people who can see draft results (organisers; lecturers once 41 runs) get rows, marked as a draft.
-- Once published anyone can see the ranking; the per-criterion breakdown is shown only to members of
-- that team and to organisers. Individual judges' scores are never returned.
-- Run after 38_hackuwl_judging.sql. Safe to run more than once.

-- Who can see the ranking before it is published. 41_studio_roles.sql widens this to lecturers.
create or replace function public.can_see_draft_results(p_event uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(public.can_manage_event(p_event), false);
$$;
revoke execute on function public.can_see_draft_results(uuid) from public, anon;
grant execute on function public.can_see_draft_results(uuid) to authenticated;

create or replace function public.event_leaderboard(p_event uuid)
returns table (
  rank integer, team_id uuid, team_name text, logo_path text, submission_id uuid, title text, tagline text,
  score numeric, secure_score numeric, judge_count integer, is_mine boolean, draft boolean, breakdown jsonb
)
language plpgsql stable security definer set search_path = '' as $$
declare v_published timestamptz; v_status text; v_draft_ok boolean; v_manager boolean;
begin
  select e.results_published_at, e.status::text into v_published, v_status from public.events e where e.id = p_event;
  if not found then return; end if;
  v_draft_ok := auth.uid() is not null and public.can_see_draft_results(p_event);
  v_manager := auth.uid() is not null and coalesce(public.can_manage_event(p_event), false);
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
    r.id, r.title, r.tagline, r.score, r.secure_score, r.judge_count, r.mine, v_published is null,
    case when r.mine or v_manager then r.breakdown else null end
  from ranked r order by r.rn;
end $$;
revoke execute on function public.event_leaderboard(uuid) from public;
grant execute on function public.event_leaderboard(uuid) to anon, authenticated;
