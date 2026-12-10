-- Results for every team. When organisers publish, each submitted team gets a final outcome
-- (winner, shortlisted or not placed), judges' written feedback is released to that team, and
-- every member is emailed once. Winners appear publicly on the event page.
-- Run after 28_tracks_and_checkpoints.sql.

alter table public.events add column if not exists results_published_at timestamptz;

create table if not exists public.team_results (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  team_id uuid not null,
  track_id uuid references public.event_tracks(id) on delete cascade,  -- null: the main competition
  outcome text not null check (outcome in ('winner','shortlisted','not_placed')),
  placement integer check (placement is null or placement between 1 and 20),
  created_at timestamptz not null default now(),
  constraint team_results_team_fk foreign key (team_id, event_id) references public.teams(id, event_id) on delete cascade,
  constraint team_results_once unique nulls not distinct (team_id, track_id),
  constraint team_results_partner_wins check (track_id is null or outcome in ('winner','shortlisted'))
);
create index if not exists team_results_event on public.team_results (event_id);
alter table public.team_results enable row level security;
revoke all on public.team_results from anon, authenticated;

alter table public.email_outbox drop constraint if exists email_outbox_message_type_check;
alter table public.email_outbox add constraint email_outbox_message_type_check
  check (message_type in ('registration_status','event_announcement','judge_invitation','results_published',
                          'question_answered','partner_enquiry'));

-- The original overall ranking now uses the main criteria only, so partner challenge scores don't mix in.
create or replace function public.judging_results(p_event uuid)
returns table (submission_id uuid, team_name text, title text, raw_score numeric, normalized_score numeric, judge_count integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  return query select r.submission_id, r.team_name, r.title, r.raw_score, r.normalized_score, r.judge_count
    from public.judging_results_for_track(p_event, null) r;
end $$;

-- Organisers set (or clear, with a null outcome) one team's outcome in a track.
create or replace function public.set_team_result(p_event uuid, p_team uuid, p_track uuid, p_outcome text, p_placement integer default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if not exists (select 1 from public.teams where id = p_team and event_id = p_event) then raise exception 'Team not found'; end if;
  if p_track is not null and not exists (select 1 from public.event_tracks where id = p_track and event_id = p_event) then
    raise exception 'Track not found';
  end if;
  if p_outcome is null or p_outcome = '' then
    delete from public.team_results where team_id = p_team and track_id is not distinct from p_track;
    return;
  end if;
  if p_outcome not in ('winner','shortlisted','not_placed') then raise exception 'Choose winner, shortlisted or not placed'; end if;
  insert into public.team_results (event_id, team_id, track_id, outcome, placement)
    values (p_event, p_team, p_track, p_outcome, case when p_outcome = 'winner' then p_placement end)
    on conflict (team_id, track_id) do update set outcome = excluded.outcome, placement = excluded.placement;
end $$;

-- Organisers: current outcomes, published or not.
create or replace function public.event_team_results(p_event uuid)
returns table (team_id uuid, track_id uuid, outcome text, placement integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query select r.team_id, r.track_id, r.outcome, r.placement from public.team_results r where r.event_id = p_event;
end $$;

-- Publish: every submitted team without a main outcome becomes "not placed", feedback is released,
-- and each member is emailed. Unpublishing hides results again (emails already sent stay sent).
create or replace function public.publish_results(p_event uuid, p_publish boolean default true)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_event public.events; v_count integer := 0;
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  select * into v_event from public.events where id = p_event for update;
  if not p_publish then
    update public.events set results_published_at = null where id = p_event;
    return 0;
  end if;
  if not exists (select 1 from public.team_submissions where event_id = p_event and status = 'submitted') then
    raise exception 'No submitted projects to publish results for';
  end if;
  insert into public.team_results (event_id, team_id, track_id, outcome)
    select p_event, s.team_id, null, 'not_placed' from public.team_submissions s
    where s.event_id = p_event and s.status = 'submitted'
      and not exists (select 1 from public.team_results r where r.team_id = s.team_id and r.track_id is null);
  if v_event.results_published_at is null then
    insert into public.email_outbox (event_id, recipient_email, message_type, payload)
      select p_event, p.email, 'results_published', jsonb_build_object(
        'event_title', v_event.title, 'event_slug', v_event.slug, 'recipient_name', p.full_name,
        'team_name', t.name, 'outcome', r.outcome, 'placement', r.placement)
      from public.team_results r
      join public.teams t on t.id = r.team_id
      join public.team_members m on m.team_id = r.team_id
      join public.profiles p on p.id = m.user_id
      where r.event_id = p_event and r.track_id is null and coalesce(p.email, '') <> '';
    get diagnostics v_count = row_count;
  end if;
  update public.events set results_published_at = now() where id = p_event;
  return v_count;
end $$;

-- A team member's outcome and, once published, the judges' written comments (judges stay anonymous).
create or replace function public.my_team_result(p_event uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_team uuid; v_published timestamptz;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  select results_published_at into v_published from public.events where id = p_event;
  select team_id into v_team from public.team_members where event_id = p_event and user_id = auth.uid();
  if v_team is null or v_published is null then return null; end if;
  return jsonb_build_object(
    'published_at', v_published,
    'outcomes', coalesce((select jsonb_agg(jsonb_build_object('track_id', r.track_id, 'track_name', tr.name,
        'outcome', r.outcome, 'placement', r.placement) order by r.track_id nulls first)
      from public.team_results r left join public.event_tracks tr on tr.id = r.track_id where r.team_id = v_team), '[]'::jsonb),
    'feedback', coalesce((select jsonb_agg(j.comment order by j.updated_at)
      from public.submission_judge_scores j join public.team_submissions s on s.id = j.submission_id
      where s.team_id = v_team and btrim(j.comment) <> ''), '[]'::jsonb)
  );
end $$;

-- Public: winners and shortlisted teams by track, once results are published.
create or replace function public.public_event_results(p_event uuid)
returns table (track_id uuid, track_name text, track_kind text, team_name text, title text, tagline text,
               outcome text, placement integer, submission_id uuid)
language sql stable security definer set search_path = '' as $$
  select r.track_id, coalesce(tr.name, 'Overall'), coalesce(tr.kind, 'main'), t.name, s.title, s.tagline,
         r.outcome, r.placement, s.id
  from public.team_results r
  join public.events e on e.id = r.event_id and e.status = 'published' and e.results_published_at is not null
  join public.teams t on t.id = r.team_id
  left join public.team_submissions s on s.team_id = r.team_id and s.status = 'submitted'
  left join public.event_tracks tr on tr.id = r.track_id
  where r.event_id = p_event and r.outcome in ('winner','shortlisted')
  order by r.track_id nulls first, (r.outcome = 'winner') desc, r.placement nulls last, t.name;
$$;

revoke execute on function public.set_team_result(uuid, uuid, uuid, text, integer) from public, anon;
revoke execute on function public.event_team_results(uuid) from public, anon;
revoke execute on function public.publish_results(uuid, boolean) from public, anon;
revoke execute on function public.my_team_result(uuid) from public, anon;
grant execute on function public.set_team_result(uuid, uuid, uuid, text, integer) to authenticated;
grant execute on function public.event_team_results(uuid) to authenticated;
grant execute on function public.publish_results(uuid, boolean) to authenticated;
grant execute on function public.my_team_result(uuid) to authenticated;
grant execute on function public.public_event_results(uuid) to anon, authenticated;
