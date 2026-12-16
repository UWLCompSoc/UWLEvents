-- HackUWL judging: a per-event score scale (HackUWL scores 1–5), its six weighted criteria, and its three tracks.
-- Run after 37_achievement_event_link.sql.
--
-- The criteria and tracks are only added if the event with slug 'hackuwl-b4335' exists. Criteria are only
-- replaced while nobody has scored yet, so running this again after judging starts changes nothing.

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

do $$
declare v_event uuid;
begin
  select id into v_event from public.events where slug = 'hackuwl-b4335';
  if v_event is null then
    raise notice 'No event with slug hackuwl-b4335 yet: create it, then run this file again.';
    return;
  end if;

  update public.events set score_max = 5, judging_method = 'rubric' where id = v_event;

  if exists (select 1 from public.submission_judge_scores where event_id = v_event) then
    raise notice 'Judging has started for HackUWL, so its criteria were left as they are.';
  else
    delete from public.judging_criteria where event_id = v_event and track_id is null;
    insert into public.judging_criteria (event_id, name, description, weight, position) values
      (v_event, 'Idea and impact', 'Is it a real problem, for real people? How much would it help?', 20, 0),
      (v_event, 'Technical execution', 'Does it work? How well is it built for two days?', 20, 1),
      (v_event, 'Secure by design', 'Does it protect people''s data and resist misuse? Were security choices made on purpose?', 25, 2),
      (v_event, 'Design and usability', 'Is it clear, accessible and pleasant to use?', 15, 3),
      (v_event, 'Presentation', 'Did the team explain the problem, the solution and the demo clearly?', 10, 4),
      (v_event, 'Learning and growth', 'What did the team learn or try for the first time?', 10, 5);
  end if;

  -- Track names match lib/hackathon.ts, which the site uses for their descriptions.
  insert into public.event_tracks (event_id, kind, name, brief, position)
  select v_event, 'main', t.name, t.brief, t.position
  from (values
    ('Build for West London', 'Real problems from the people and businesses around campus.', 0),
    ('Hardware & IoT', 'Sensors, boards and connected devices.', 1),
    ('Games & digital play', 'Games, toys and playful experiments. With whimsi.fun.', 2)
  ) as t(name, brief, position)
  where not exists (select 1 from public.event_tracks x where x.event_id = v_event and x.kind = 'main' and lower(x.name) = lower(t.name));
end $$;
