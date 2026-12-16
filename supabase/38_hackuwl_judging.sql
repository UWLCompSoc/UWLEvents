-- HackUWL judging: a per-event score scale (HackUWL scores 1–5).
-- Run after 37_achievement_event_link.sql. The HackUWL event's own scale, criteria and tracks are set by
-- 43_hackuwl_event_setup.sql, which is the file to run again once the event exists.

alter table public.events add column if not exists score_max smallint not null default 10;
alter table public.events drop constraint if exists events_score_max_check;
alter table public.events add constraint events_score_max_check check (score_max in (5, 10));

-- Same as 32_head_to_head_judging.sql, except every score must be a whole number from 1 to the event's score_max.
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
revoke execute on function public.submit_judge_score(uuid, jsonb, text) from public, anon;
grant execute on function public.submit_judge_score(uuid, jsonb, text) to authenticated;
