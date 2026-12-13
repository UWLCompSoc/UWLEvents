-- Hackathon side quests and a mentor help queue.
-- Quests: organisers set small optional challenges with points. A team claims one (with an optional link
-- as proof) and organisers approve or reject it. Approved points make a quest leaderboard.
-- Mentors: confirmed attendees ask for help; organisers see a queue, assign someone and mark it resolved.
-- All access goes through the functions below; the tables themselves are closed.
-- Run after 33_email_quota.sql.

create table if not exists public.event_quests (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 2 and 120),
  description text not null default '' check (char_length(description) <= 600),
  points integer not null default 10 check (points between 1 and 100),
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists event_quests_event on public.event_quests (event_id, position);

create table if not exists public.quest_claims (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  quest_id uuid not null references public.event_quests(id) on delete cascade,
  team_id uuid not null,
  claimed_by uuid not null references public.profiles(id) on delete cascade,
  proof_url text not null default '' check (char_length(proof_url) <= 500 and (proof_url = '' or proof_url ~* '^https?://')),
  note text not null default '' check (char_length(note) <= 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint quest_claims_team_fk foreign key (team_id, event_id) references public.teams(id, event_id) on delete cascade,
  constraint quest_claims_once unique (quest_id, team_id)
);
create index if not exists quest_claims_event on public.quest_claims (event_id, status);

create table if not exists public.mentor_requests (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  requested_by uuid not null references public.profiles(id) on delete cascade,
  team_id uuid,
  topic text not null check (char_length(btrim(topic)) between 2 and 120),
  details text not null default '' check (char_length(details) <= 1000),
  location text not null default '' check (char_length(location) <= 120),
  status text not null default 'open' check (status in ('open', 'claimed', 'resolved', 'cancelled')),
  mentor_name text not null default '' check (char_length(mentor_name) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists mentor_requests_event on public.mentor_requests (event_id, status, created_at);
-- One open request per person per event.
create unique index if not exists mentor_requests_one_open on public.mentor_requests (event_id, requested_by)
  where status in ('open', 'claimed');

alter table public.event_quests enable row level security;
alter table public.quest_claims enable row level security;
alter table public.mentor_requests enable row level security;
revoke all on public.event_quests, public.quest_claims, public.mentor_requests from anon, authenticated;

-- ---------- quests ----------

-- Quests with the signed-in person's team claim, for confirmed attendees and organisers.
create or replace function public.event_quests_for_me(p_event uuid)
returns table (id uuid, title text, description text, points integer, claim_status text, proof_url text)
language plpgsql stable security definer set search_path = '' as $$
declare v_team uuid;
begin
  if not (public.is_approved_event_attendee(p_event) or public.can_manage_event(p_event)) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select tm.team_id into v_team from public.team_members tm where tm.event_id = p_event and tm.user_id = auth.uid();
  return query select q.id, q.title, q.description, q.points, c.status, c.proof_url
    from public.event_quests q left join public.quest_claims c on c.quest_id = q.id and c.team_id = v_team
    where q.event_id = p_event order by q.position, q.created_at;
end $$;

create or replace function public.save_event_quest(p_event uuid, p_id uuid, p_title text, p_description text, p_points integer, p_position integer)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if p_id is null then
    insert into public.event_quests (event_id, title, description, points, position)
      values (p_event, btrim(p_title), btrim(coalesce(p_description, '')), coalesce(p_points, 10), coalesce(p_position, 0))
      returning id into v_id;
  else
    update public.event_quests set title = btrim(p_title), description = btrim(coalesce(p_description, '')),
      points = coalesce(p_points, 10), position = coalesce(p_position, 0)
      where id = p_id and event_id = p_event returning id into v_id;
    if v_id is null then raise exception 'Quest not found'; end if;
  end if;
  return v_id;
end $$;

create or replace function public.delete_event_quest(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_event uuid;
begin
  select event_id into v_event from public.event_quests where id = p_id;
  if v_event is null or not public.can_manage_event(v_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  delete from public.event_quests where id = p_id;
end $$;

-- Any member of a team claims a quest for the team. Claiming again after a rejection sends it back for review.
create or replace function public.claim_quest(p_quest uuid, p_proof text default '', p_note text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare v_quest public.event_quests; v_team uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  select * into v_quest from public.event_quests where id = p_quest;
  if v_quest.id is null then raise exception 'Quest not found'; end if;
  if not public.is_approved_event_attendee(v_quest.event_id) then raise exception 'Only confirmed attendees can claim quests' using errcode = '42501'; end if;
  select team_id into v_team from public.team_members where event_id = v_quest.event_id and user_id = auth.uid();
  if v_team is null then raise exception 'Join a team first: quests are claimed by teams'; end if;
  if exists (select 1 from public.events where id = v_quest.event_id and ends_at < now()) then raise exception 'This event has ended'; end if;
  insert into public.quest_claims (event_id, quest_id, team_id, claimed_by, proof_url, note)
    values (v_quest.event_id, p_quest, v_team, auth.uid(), btrim(coalesce(p_proof, '')), btrim(coalesce(p_note, '')))
    on conflict (quest_id, team_id) do update
      set proof_url = excluded.proof_url, note = excluded.note, claimed_by = excluded.claimed_by,
          status = 'pending', reviewed_at = null, created_at = now()
      where public.quest_claims.status <> 'approved';
end $$;

create or replace function public.event_quest_claims(p_event uuid)
returns table (id uuid, quest_id uuid, quest_title text, points integer, team_id uuid, team_name text, claimed_by_name text,
  proof_url text, note text, status text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query select c.id, c.quest_id, q.title, q.points, c.team_id, t.name, p.full_name, c.proof_url, c.note, c.status, c.created_at
    from public.quest_claims c join public.event_quests q on q.id = c.quest_id
    join public.teams t on t.id = c.team_id left join public.profiles p on p.id = c.claimed_by
    where c.event_id = p_event
    order by (c.status = 'pending') desc, c.created_at desc;
end $$;

create or replace function public.review_quest_claim(p_claim uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_event uuid;
begin
  select event_id into v_event from public.quest_claims where id = p_claim;
  if v_event is null or not public.can_manage_event(v_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  update public.quest_claims set status = case when p_approve then 'approved' else 'rejected' end, reviewed_at = now() where id = p_claim;
end $$;

-- Teams ranked by approved quest points.
create or replace function public.quest_leaderboard(p_event uuid)
returns table (team_id uuid, team_name text, points integer, quests integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.is_approved_event_attendee(p_event) or public.can_manage_event(p_event)) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query select t.id, t.name, sum(q.points)::int, count(*)::int
    from public.quest_claims c join public.event_quests q on q.id = c.quest_id join public.teams t on t.id = c.team_id
    where c.event_id = p_event and c.status = 'approved'
    group by t.id, t.name order by 3 desc, 4 desc, t.name limit 10;
end $$;

-- ---------- mentors ----------

create or replace function public.request_mentor(p_event uuid, p_topic text, p_details text default '', p_location text default '')
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_team uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  if not public.is_approved_event_attendee(p_event) then raise exception 'Only confirmed attendees can ask for a mentor' using errcode = '42501'; end if;
  if exists (select 1 from public.mentor_requests where event_id = p_event and requested_by = auth.uid() and status in ('open', 'claimed')) then
    raise exception 'You already have a request in the queue';
  end if;
  select team_id into v_team from public.team_members where event_id = p_event and user_id = auth.uid();
  insert into public.mentor_requests (event_id, requested_by, team_id, topic, details, location)
    values (p_event, auth.uid(), v_team, btrim(p_topic), btrim(coalesce(p_details, '')), btrim(coalesce(p_location, '')))
    returning id into v_id;
  return v_id;
end $$;

-- The signed-in person's requests, with their place in the queue while open.
create or replace function public.my_mentor_requests(p_event uuid)
returns table (id uuid, topic text, details text, location text, status text, mentor_name text, created_at timestamptz, queue_position integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  return query select r.id, r.topic, r.details, r.location, r.status, r.mentor_name, r.created_at,
      case when r.status = 'open' then (select count(*)::int from public.mentor_requests o
        where o.event_id = r.event_id and o.status = 'open' and o.created_at <= r.created_at) end
    from public.mentor_requests r where r.event_id = p_event and r.requested_by = auth.uid()
    order by r.created_at desc limit 5;
end $$;

create or replace function public.cancel_mentor_request(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.mentor_requests set status = 'cancelled', updated_at = now()
    where id = p_id and requested_by = auth.uid() and status in ('open', 'claimed');
  if not found then raise exception 'Request not found'; end if;
end $$;

create or replace function public.event_mentor_requests(p_event uuid)
returns table (id uuid, requester_name text, team_name text, topic text, details text, location text, status text,
  mentor_name text, created_at timestamptz, updated_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query select r.id, p.full_name, t.name, r.topic, r.details, r.location, r.status, r.mentor_name, r.created_at, r.updated_at
    from public.mentor_requests r left join public.profiles p on p.id = r.requested_by left join public.teams t on t.id = r.team_id
    where r.event_id = p_event and (r.status in ('open', 'claimed') or r.updated_at > now() - interval '1 day')
    order by (r.status = 'open') desc, (r.status = 'claimed') desc, r.created_at;
end $$;

create or replace function public.update_mentor_request(p_id uuid, p_status text, p_mentor text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare v_event uuid;
begin
  select event_id into v_event from public.mentor_requests where id = p_id;
  if v_event is null or not public.can_manage_event(v_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if p_status not in ('open', 'claimed', 'resolved') then raise exception 'Choose open, claimed or resolved'; end if;
  if char_length(coalesce(p_mentor, '')) > 120 then raise exception 'Mentor name must be 120 characters or fewer'; end if;
  update public.mentor_requests set status = p_status, mentor_name = btrim(coalesce(p_mentor, '')), updated_at = now() where id = p_id;
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'event_quests_for_me(uuid)', 'save_event_quest(uuid, uuid, text, text, integer, integer)', 'delete_event_quest(uuid)',
    'claim_quest(uuid, text, text)', 'event_quest_claims(uuid)', 'review_quest_claim(uuid, boolean)', 'quest_leaderboard(uuid)',
    'request_mentor(uuid, text, text, text)', 'my_mentor_requests(uuid)', 'cancel_mentor_request(uuid)',
    'event_mentor_requests(uuid)', 'update_mentor_request(uuid, text, text)']
  loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
