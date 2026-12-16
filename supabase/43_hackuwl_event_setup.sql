-- 43: HackUWL's scoring setup: scores 1–5, the six weighted criteria and the three tracks from lib/hackathon.ts.
-- Data only, for the event with slug 'hackuwl-b4335'. If the event doesn't exist yet, this does nothing:
-- create the event, then run this file again. Criteria are only replaced while nobody has scored, so
-- running it after judging starts changes nothing. Safe to run more than once.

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
