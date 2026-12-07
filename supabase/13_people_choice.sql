-- UWL Events v2: public people's-choice tallies with attendee-only quadratic voting.
-- Run after 12_judging.sql. Each eligible attendee has a 25-credit budget per event.

create table if not exists public.people_choice_votes (
  event_id uuid not null references public.events(id) on delete cascade,
  submission_id uuid not null references public.team_submissions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  votes integer not null check (votes between 1 and 25),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (submission_id, user_id)
);
create index if not exists people_choice_votes_event on public.people_choice_votes (event_id, submission_id);
alter table public.people_choice_votes enable row level security;
revoke all on public.people_choice_votes from anon, authenticated;

create or replace function public.people_choice_tallies(p_event uuid)
returns table (submission_id uuid, vote_count integer, my_votes integer, credits_remaining integer, voting_open boolean)
language sql stable security definer set search_path = '' as $$
  with event_info as (
    select e.id, e.status, e.starts_at, e.ends_at, e.submission_deadline,
      e.status = 'published'
        and now() >= coalesce(e.submission_deadline, e.starts_at)
        and now() < e.ends_at as is_open
    from public.events e where e.id = p_event and e.type in ('hackathon','competition')
  ), eligible_votes as (
    select v.* from public.people_choice_votes v
    join public.registrations r on r.event_id = v.event_id and r.user_id = v.user_id and r.status = 'approved'
    where v.event_id = p_event
  ), totals as (
    select v.submission_id, sum(v.votes)::int as vote_count
    from eligible_votes v group by v.submission_id
  ), mine as (
    select v.submission_id, v.votes from eligible_votes v
    where auth.uid() is not null and v.user_id = auth.uid()
  ), spent as (
    select coalesce(sum(v.votes::numeric * v.votes), 0)::int as credits
    from public.people_choice_votes v where v.event_id = p_event and v.user_id = auth.uid()
  )
  select s.id, coalesce(t.vote_count, 0), coalesce(m.votes, 0),
    case when public.is_approved_event_attendee(p_event) then 25 - (select credits from spent) else null end,
    coalesce(e.is_open, false)
  from public.team_submissions s
  join event_info e on e.id = s.event_id
  left join totals t on t.submission_id = s.id
  left join mine m on m.submission_id = s.id
  where s.status = 'submitted'
  order by coalesce(t.vote_count, 0) desc, s.submitted_at, s.id;
$$;

create or replace function public.set_people_choice_votes(p_submission uuid, p_votes integer)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_submission public.team_submissions;
  v_event public.events;
  v_spent integer;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  if p_votes < 0 or p_votes > 25 then raise exception 'Choose between zero and 25 votes'; end if;
  select event_id into v_submission.event_id from public.team_submissions where id = p_submission;
  if not found then raise exception 'Submitted project not found'; end if;
  select * into v_event from public.events where id = v_submission.event_id for update;
  select * into v_submission from public.team_submissions where id = p_submission;
  if v_event.status <> 'published' or v_event.type not in ('hackathon','competition')
     or now() < coalesce(v_event.submission_deadline, v_event.starts_at) or now() >= v_event.ends_at
     or v_submission.status <> 'submitted' then
    raise exception 'People’s choice voting is closed';
  end if;
  if public.is_approved_event_attendee(v_event.id) is not true then
    raise exception 'A confirmed event ticket is needed to vote' using errcode = '42501';
  end if;
  select coalesce(sum(v.votes::numeric * v.votes), 0)::int into v_spent
  from public.people_choice_votes v where v.event_id = v_event.id and v.user_id = auth.uid()
    and v.submission_id <> p_submission;
  if v_spent + p_votes::numeric * p_votes > 25 then
    raise exception 'That exceeds your 25 people’s-choice credits';
  end if;
  if p_votes = 0 then
    delete from public.people_choice_votes where event_id = v_event.id and submission_id = p_submission and user_id = auth.uid();
  else
    insert into public.people_choice_votes (event_id, submission_id, user_id, votes)
      values (v_event.id, p_submission, auth.uid(), p_votes)
      on conflict (submission_id, user_id) do update set votes = excluded.votes, updated_at = now();
  end if;
  return 25 - v_spent - p_votes * p_votes;
end $$;

revoke execute on function public.people_choice_tallies(uuid) from public;
revoke execute on function public.set_people_choice_votes(uuid, integer) from public, anon;
create or replace function public.public_event_showcase(p_event uuid)
returns table (
  submission_id uuid, team_name text, title text, tagline text, description text,
  repository_url text, demo_url text, technologies text[], submitted_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select s.id, t.name, s.title, s.tagline, s.description, s.repository_url, s.demo_url, s.technologies, s.submitted_at
  from public.team_submissions s join public.teams t on t.id = s.team_id
  join public.events e on e.id = s.event_id
  where s.event_id = p_event and e.status = 'published' and s.status = 'submitted'
  order by s.submitted_at, t.name;
$$;
revoke execute on function public.public_event_showcase(uuid) from public;
grant execute on function public.people_choice_tallies(uuid) to anon, authenticated;
grant execute on function public.set_people_choice_votes(uuid, integer) to authenticated;
grant execute on function public.public_event_showcase(uuid) to anon, authenticated;
