-- Tracks and partner challenges, per-checkpoint requirements and submissions, and team confirmation.
-- Run after 27_event_faqs.sql. Every new table has row-level security; writes go through checked functions.

-- ---------- tracks ----------
-- A track is either the main competition or a partner challenge with its own brief, prize and criteria.
-- partner_id is added in 30_contact_and_partners.sql, once the partners table exists.
create table if not exists public.event_tracks (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  kind text not null default 'main' check (kind in ('main','partner')),
  name text not null check (char_length(btrim(name)) between 2 and 80),
  brief text not null default '' check (char_length(brief) <= 2000),
  prize text not null default '' check (char_length(prize) <= 300),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  constraint event_tracks_id_event unique (id, event_id)
);
create index if not exists event_tracks_event on public.event_tracks (event_id, position);
alter table public.event_tracks enable row level security;

drop policy if exists "tracks visible with their event" on public.event_tracks;
create policy "tracks visible with their event" on public.event_tracks
  for select using (exists (select 1 from public.events e where e.id = event_id and e.status = 'published')
                    or public.can_manage_event(event_id));
drop policy if exists "organisers manage tracks" on public.event_tracks;
create policy "organisers manage tracks" on public.event_tracks
  for all to authenticated using (public.can_manage_event(event_id)) with check (public.can_manage_event(event_id));

-- Criteria with a track belong to that partner challenge. Criteria without one judge the main competition.
alter table public.judging_criteria add column if not exists track_id uuid references public.event_tracks(id) on delete cascade;

-- Which tracks each team has entered: at most one main track, any number of partner challenges.
create table if not exists public.team_tracks (
  team_id uuid not null,
  event_id uuid not null,
  track_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (team_id, track_id),
  constraint team_tracks_team_fk foreign key (team_id, event_id) references public.teams(id, event_id) on delete cascade,
  constraint team_tracks_track_fk foreign key (track_id, event_id) references public.event_tracks(id, event_id) on delete cascade
);
alter table public.team_tracks enable row level security;
revoke all on public.team_tracks from anon, authenticated;
drop policy if exists "team tracks visible to the team and organisers" on public.team_tracks;
create policy "team tracks visible to the team and organisers" on public.team_tracks
  for select to authenticated using (
    public.can_manage_event(event_id)
    or exists (select 1 from public.team_members m where m.team_id = team_tracks.team_id and m.user_id = auth.uid()));
grant select on public.team_tracks to authenticated;

-- ---------- team confirmation and team channels ----------
alter table public.team_members add column if not exists confirmed_at timestamptz;
-- Optional link to the team's own Discord channel, set by organisers (chat itself stays on Discord).
alter table public.teams add column if not exists channel_url text check (channel_url is null or (channel_url ~* '^https://[^\s]+$' and char_length(channel_url) <= 300));

-- ---------- checkpoint requirements ----------
-- requirements: [{ "key": "repo_url", "required": true }, ...]
alter table public.event_checkpoints add column if not exists requirements jsonb not null default '[]';
alter table public.event_checkpoints add column if not exists allow_late boolean not null default false;
alter table public.event_checkpoints drop constraint if exists event_checkpoints_requirements_shape;
alter table public.event_checkpoints add constraint event_checkpoints_requirements_shape check (
  jsonb_typeof(requirements) = 'array' and jsonb_array_length(requirements) <= 12);

create or replace function private.checkpoint_keys()
returns text[] language sql immutable as $$
  select array['description','repo_url','slides_url','video_url','live_demo_url','files',
               'tracks_selected','team_confirmed','social_post_url','pitch_opt_in'];
$$;

create table if not exists public.checkpoint_submissions (
  id uuid primary key default gen_random_uuid(),
  checkpoint_id uuid not null references public.event_checkpoints(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  team_id uuid not null,
  data jsonb not null default '{}' check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 12000),
  submitted_by uuid references public.profiles(id) on delete set null,
  submitted_at timestamptz not null default now(),
  late boolean not null default false,
  constraint checkpoint_submissions_team_fk foreign key (team_id, event_id) references public.teams(id, event_id) on delete cascade,
  constraint checkpoint_submissions_once unique (checkpoint_id, team_id)
);
create index if not exists checkpoint_submissions_event on public.checkpoint_submissions (event_id, checkpoint_id);
alter table public.checkpoint_submissions enable row level security;
revoke all on public.checkpoint_submissions from anon, authenticated;

-- ---------- functions ----------
-- The caller's team for an event, with member confirmation, entered tracks and checkpoint submissions.
create or replace function public.my_team_state(p_event uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_team uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  select team_id into v_team from public.team_members where event_id = p_event and user_id = auth.uid();
  if v_team is null then return null; end if;
  return jsonb_build_object(
    'team_id', v_team,
    'members', coalesce((select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'full_name', p.full_name,
        'confirmed', m.confirmed_at is not null) order by m.joined_at)
      from public.team_members m join public.profiles p on p.id = m.user_id where m.team_id = v_team), '[]'::jsonb),
    'tracks', coalesce((select jsonb_agg(t.track_id) from public.team_tracks t where t.team_id = v_team), '[]'::jsonb),
    'channel_url', (select channel_url from public.teams where id = v_team),
    'submissions', coalesce((select jsonb_agg(jsonb_build_object('checkpoint_id', s.checkpoint_id, 'data', s.data,
        'submitted_at', s.submitted_at, 'late', s.late))
      from public.checkpoint_submissions s where s.team_id = v_team), '[]'::jsonb)
  );
end $$;

create or replace function public.confirm_team_membership(p_event uuid, p_confirmed boolean default true)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  update public.team_members set confirmed_at = case when p_confirmed then now() else null end
    where event_id = p_event and user_id = auth.uid();
  if not found then raise exception 'Join a team first'; end if;
end $$;

-- The team captain chooses tracks: at most one main track and any partner challenges.
create or replace function public.set_team_tracks(p_team uuid, p_tracks uuid[])
returns void language plpgsql security definer set search_path = '' as $$
declare v_team public.teams; v_event public.events;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  select * into v_team from public.teams where id = p_team for update;
  if not found then raise exception 'Team not found'; end if;
  if v_team.captain_id <> auth.uid() then raise exception 'Only the team leader can choose tracks' using errcode = '42501'; end if;
  select * into v_event from public.events where id = v_team.event_id;
  if now() > coalesce(v_event.submission_deadline, v_event.ends_at) then raise exception 'Track entries have closed'; end if;
  if exists (select 1 from unnest(coalesce(p_tracks, '{}')) x where not exists (
      select 1 from public.event_tracks t where t.id = x and t.event_id = v_team.event_id)) then
    raise exception 'Choose tracks from this event';
  end if;
  if (select count(*) from public.event_tracks t where t.id = any(coalesce(p_tracks, '{}')) and t.kind = 'main') > 1 then
    raise exception 'Choose one main track. You can enter any number of partner challenges.';
  end if;
  delete from public.team_tracks where team_id = p_team;
  insert into public.team_tracks (team_id, event_id, track_id)
    select p_team, v_team.event_id, x from (select distinct unnest(coalesce(p_tracks, '{}')) x) d;
end $$;

-- Submit (or update) a checkpoint for the caller's team. Only that checkpoint's items are accepted.
create or replace function public.submit_checkpoint(p_checkpoint uuid, p_data jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_cp public.event_checkpoints;
  v_team uuid;
  v_keys text[];
  v_req record;
  v_value text;
  v_clean jsonb := '{}'::jsonb;
  v_labels jsonb := '{"description":"a description","repo_url":"a code repository link","slides_url":"a slides link",
    "video_url":"a video link","live_demo_url":"a live demo link","files":"a link to your files",
    "social_post_url":"a link to your social post","pitch_opt_in":"an answer about pitching"}'::jsonb;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  select * into v_cp from public.event_checkpoints where id = p_checkpoint;
  if not found then raise exception 'Checkpoint not found'; end if;
  if public.is_approved_event_attendee(v_cp.event_id) is not true then
    raise exception 'A confirmed place is needed to submit' using errcode = '42501';
  end if;
  select team_id into v_team from public.team_members where event_id = v_cp.event_id and user_id = auth.uid();
  if v_team is null then raise exception 'Join or form a team before submitting'; end if;
  if now() > v_cp.due_at and not v_cp.allow_late then raise exception 'This checkpoint has closed'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'Nothing to submit'; end if;

  select coalesce(array_agg(r->>'key'), '{}') into v_keys from jsonb_array_elements(v_cp.requirements) r;
  for v_req in select r->>'key' as key, coalesce((r->>'required')::boolean, false) as required
               from jsonb_array_elements(v_cp.requirements) r loop
    if v_req.key = 'tracks_selected' then
      if v_req.required and not exists (select 1 from public.team_tracks where team_id = v_team) then
        raise exception 'Your team leader needs to choose a track first';
      end if;
    elsif v_req.key = 'team_confirmed' then
      if v_req.required and exists (select 1 from public.team_members where team_id = v_team and confirmed_at is null) then
        raise exception 'Every team member needs to confirm they are in the team';
      end if;
    elsif v_req.key = 'pitch_opt_in' then
      if p_data ? 'pitch_opt_in' and jsonb_typeof(p_data->'pitch_opt_in') = 'boolean' then
        v_clean := v_clean || jsonb_build_object('pitch_opt_in', p_data->'pitch_opt_in');
      elsif v_req.required then raise exception 'Add %', v_labels->>v_req.key;
      end if;
    else
      v_value := btrim(coalesce(p_data->>v_req.key, ''));
      if v_value = '' then
        if v_req.required then raise exception 'Add %', v_labels->>v_req.key; end if;
      else
        if v_req.key = 'description' then
          if char_length(v_value) > 3000 then raise exception 'Keep the description to 3,000 characters or fewer'; end if;
        elsif v_value !~* '^https?://[^\s]+$' or char_length(v_value) > 500 then
          raise exception 'Use a full web address for % (starting with https://)', v_labels->>v_req.key;
        end if;
        v_clean := v_clean || jsonb_build_object(v_req.key, v_value);
      end if;
    end if;
  end loop;

  insert into public.checkpoint_submissions (checkpoint_id, event_id, team_id, data, submitted_by, late)
    values (p_checkpoint, v_cp.event_id, v_team, v_clean, auth.uid(), now() > v_cp.due_at)
    on conflict (checkpoint_id, team_id) do update
      set data = excluded.data, submitted_by = excluded.submitted_by, submitted_at = now(), late = excluded.late;
end $$;

-- Organisers: every team's checkpoint submissions.
create or replace function public.event_checkpoint_submissions(p_event uuid)
returns table (checkpoint_id uuid, team_id uuid, team_name text, data jsonb, submitted_at timestamptz, late boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query select s.checkpoint_id, s.team_id, t.name, s.data, s.submitted_at, s.late
    from public.checkpoint_submissions s join public.teams t on t.id = s.team_id
    where s.event_id = p_event order by s.submitted_at;
end $$;

-- Organisers: every team with its entered tracks (for results and partner judging).
create or replace function public.event_team_tracks(p_event uuid)
returns table (team_id uuid, track_id uuid)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.can_manage_event(p_event) or public.can_judge_event(p_event)) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query select t.team_id, t.track_id from public.team_tracks t where t.event_id = p_event;
end $$;

-- ---------- judging with partner challenges ----------
-- A judge scores the main criteria plus the criteria of each partner challenge the team entered.
create or replace function private.criteria_for_team(p_event uuid, p_team uuid)
returns setof public.judging_criteria language sql stable security definer set search_path = '' as $$
  select c.* from public.judging_criteria c
  where c.event_id = p_event
    and (c.track_id is null or c.track_id in (select track_id from public.team_tracks where team_id = p_team));
$$;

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
  select count(*)::int into v_criteria_count from private.criteria_for_team(v_submission.event_id, v_submission.team_id);
  if v_criteria_count = 0 then raise exception 'The organiser has not set judging criteria'; end if;
  if p_scores is null or jsonb_typeof(p_scores) <> 'object'
     or (select count(*) from jsonb_object_keys(p_scores)) <> v_criteria_count then
    raise exception 'Score every judging criterion once';
  end if;
  if exists (
    select 1 from private.criteria_for_team(v_submission.event_id, v_submission.team_id) c
    where not (p_scores ? c.id::text) or coalesce(p_scores->>c.id::text, '') !~ '^(10|[1-9])$'
  ) then raise exception 'Every score must be a whole number from 1 to 10'; end if;
  insert into public.submission_judge_scores (event_id, submission_id, judge_id, scores, comment)
    values (v_submission.event_id, p_submission, auth.uid(), p_scores, btrim(coalesce(p_comment, '')))
    on conflict (submission_id, judge_id) do update set scores = excluded.scores, comment = excluded.comment, updated_at = now();
end $$;

-- Results per track: null gives the main competition (main criteria only); a partner track ranks the
-- teams that entered it on that challenge's criteria.
create or replace function public.judging_results_for_track(p_event uuid, p_track uuid default null)
returns table (submission_id uuid, team_id uuid, team_name text, title text, raw_score numeric, normalized_score numeric, judge_count integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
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

-- Judges see which partner challenges each team entered, so they know which extra criteria apply.
create or replace function public.judge_submission_tracks(p_event uuid)
returns table (submission_id uuid, track_ids uuid[])
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_judge_event(p_event) then raise exception 'You are not assigned to judge this event' using errcode = '42501'; end if;
  return query select s.id, coalesce(array_agg(tt.track_id) filter (where tt.track_id is not null), '{}')
    from public.team_submissions s left join public.team_tracks tt on tt.team_id = s.team_id
    where s.event_id = p_event and s.status = 'submitted' group by s.id;
end $$;

revoke execute on function private.checkpoint_keys() from public, anon;
revoke execute on function private.criteria_for_team(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.my_team_state(uuid) from public, anon;
revoke execute on function public.confirm_team_membership(uuid, boolean) from public, anon;
revoke execute on function public.set_team_tracks(uuid, uuid[]) from public, anon;
revoke execute on function public.submit_checkpoint(uuid, jsonb) from public, anon;
revoke execute on function public.event_checkpoint_submissions(uuid) from public, anon;
revoke execute on function public.event_team_tracks(uuid) from public, anon;
revoke execute on function public.judging_results_for_track(uuid, uuid) from public, anon;
revoke execute on function public.judge_submission_tracks(uuid) from public, anon;
grant execute on function public.my_team_state(uuid) to authenticated;
grant execute on function public.confirm_team_membership(uuid, boolean) to authenticated;
grant execute on function public.set_team_tracks(uuid, uuid[]) to authenticated;
grant execute on function public.submit_checkpoint(uuid, jsonb) to authenticated;
grant execute on function public.event_checkpoint_submissions(uuid) to authenticated;
grant execute on function public.event_team_tracks(uuid) to authenticated;
grant execute on function public.judging_results_for_track(uuid, uuid) to authenticated;
grant execute on function public.judge_submission_tracks(uuid) to authenticated;
