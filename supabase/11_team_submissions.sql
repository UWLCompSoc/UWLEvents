-- UWL Events v2: team project drafts, deadline-aware submissions and a public showcase.
-- Run after 10_team_auto_match.sql. All writes go through validated RPCs.

create table if not exists public.team_submissions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  team_id uuid not null,
  title text not null default '' check (char_length(title) <= 100),
  tagline text not null default '' check (char_length(tagline) <= 180),
  description text not null default '' check (char_length(description) <= 3000),
  repository_url text not null default '' check (char_length(repository_url) <= 500),
  demo_url text not null default '' check (char_length(demo_url) <= 500),
  technologies text[] not null default '{}',
  status text not null default 'draft' check (status in ('draft','submitted')),
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint team_submissions_team_event_fk foreign key (team_id, event_id)
    references public.teams(id, event_id) on delete cascade,
  constraint team_submissions_one_per_team unique (team_id),
  constraint team_submissions_submitted_has_title check (status <> 'submitted' or (char_length(btrim(title)) >= 2 and char_length(btrim(tagline)) >= 5)),
  constraint team_submissions_timestamp_matches_status check ((status = 'submitted') = (submitted_at is not null))
);
create index if not exists team_submissions_event_status on public.team_submissions (event_id, status, submitted_at desc);
create trigger team_submissions_touch before update on public.team_submissions
  for each row execute function private.touch_updated_at();

alter table public.team_submissions enable row level security;
revoke all on public.team_submissions from anon, authenticated;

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
    'demo_url', s.demo_url, 'technologies', s.technologies, 'status', s.status,
    'submitted_at', s.submitted_at, 'updated_at', s.updated_at
  ) into v_result
  from public.team_members tm join public.team_submissions s on s.team_id = tm.team_id and s.event_id = tm.event_id
  where tm.event_id = p_event and tm.user_id = auth.uid();
  return v_result;
end $$;

create or replace function public.save_team_submission(
  p_event uuid, p_title text, p_tagline text, p_description text,
  p_repository_url text, p_demo_url text, p_technologies text[], p_submit boolean
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_event public.events;
  v_team uuid;
  v_id uuid;
  v_title text := btrim(coalesce(p_title, ''));
  v_tagline text := btrim(coalesce(p_tagline, ''));
  v_repo text := btrim(coalesce(p_repository_url, ''));
  v_demo text := btrim(coalesce(p_demo_url, ''));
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
  if p_submit and (char_length(v_title) < 2 or char_length(v_tagline) < 5) then
    raise exception 'Add a project title and a short pitch before submitting';
  end if;
  if cardinality(v_technologies) > 12 or exists (
    select 1 from unnest(v_technologies) t where char_length(btrim(t)) > 40
  ) then raise exception 'List up to 12 technologies, each no longer than 40 characters'; end if;
  if (v_repo <> '' and v_repo !~ '^https://[^[:space:]]+$') or (v_demo <> '' and v_demo !~ '^https://[^[:space:]]+$') then
    raise exception 'Project links must start with https://';
  end if;

  insert into public.team_submissions (
    event_id, team_id, title, tagline, description, repository_url, demo_url, technologies, status, submitted_at
  ) values (
    p_event, v_team, v_title, v_tagline, btrim(coalesce(p_description, '')), v_repo, v_demo,
    (select coalesce(array_agg(distinct btrim(t)), '{}'::text[]) from unnest(v_technologies) t where btrim(t) <> ''),
    case when p_submit then 'submitted' else 'draft' end,
    case when p_submit then now() else null end
  ) on conflict (team_id) do update set
    title = excluded.title, tagline = excluded.tagline, description = excluded.description,
    repository_url = excluded.repository_url, demo_url = excluded.demo_url, technologies = excluded.technologies,
    status = excluded.status,
    submitted_at = case when p_submit then coalesce(public.team_submissions.submitted_at, now()) else null end
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.event_submissions(p_event uuid)
returns table (
  submission_id uuid, team_id uuid, team_name text, title text, tagline text, description text,
  repository_url text, demo_url text, technologies text[], status text, submitted_at timestamptz, updated_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query select s.id, s.team_id, t.name, s.title, s.tagline, s.description, s.repository_url,
    s.demo_url, s.technologies, s.status, s.submitted_at, s.updated_at
  from public.team_submissions s join public.teams t on t.id = s.team_id
  where s.event_id = p_event order by (s.status = 'submitted') desc, s.submitted_at desc nulls last, t.name;
end $$;

create or replace function public.public_event_submissions(p_event uuid)
returns table (
  team_name text, title text, tagline text, description text, repository_url text,
  demo_url text, technologies text[], submitted_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select t.name, s.title, s.tagline, s.description, s.repository_url, s.demo_url, s.technologies, s.submitted_at
  from public.team_submissions s join public.teams t on t.id = s.team_id
  join public.events e on e.id = s.event_id
  where s.event_id = p_event and e.status = 'published' and s.status = 'submitted'
  order by s.submitted_at, t.name;
$$;

revoke execute on function public.my_team_submission(uuid) from public, anon;
revoke execute on function public.save_team_submission(uuid, text, text, text, text, text, text[], boolean) from public, anon;
revoke execute on function public.event_submissions(uuid) from public, anon;
revoke execute on function public.public_event_submissions(uuid) from public;
grant execute on function public.my_team_submission(uuid) to authenticated;
grant execute on function public.save_team_submission(uuid, text, text, text, text, text, text[], boolean) to authenticated;
grant execute on function public.event_submissions(uuid) to authenticated;
grant execute on function public.public_event_submissions(uuid) to anon, authenticated;
