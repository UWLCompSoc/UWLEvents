-- UWL Events v2: approved attendees can form and manage per-event teams.
-- Run after 08_calendar_feeds.sql. Team changes are RPC-only and event-scoped.

do $$ begin
  create type public.team_request_status as enum ('pending','accepted','declined','withdrawn','cancelled');
exception when duplicate_object then null;
end $$;

create or replace function private.new_team_invite_code()
returns text language sql volatile set search_path = '' as $$
  select 'JOIN-' || upper(encode(extensions.gen_random_bytes(8), 'hex'));
$$;

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 60),
  idea text not null default '' check (char_length(idea) <= 500),
  looking_for text[] not null default '{}',
  captain_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint teams_id_event_unique unique (id, event_id)
);
create index if not exists teams_event on public.teams (event_id, created_at);

create table if not exists public.team_members (
  team_id uuid not null,
  event_id uuid not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  constraint team_members_team_event_fk foreign key (team_id, event_id)
    references public.teams(id, event_id) on delete cascade,
  constraint team_members_once_per_event unique (event_id, user_id),
  constraint team_members_team_user_event_unique unique (team_id, user_id, event_id)
);
create index if not exists team_members_team on public.team_members (team_id, joined_at);

-- The deferred reference ensures the captain is always a member, including during team creation
-- and captain transfer transactions.
do $$ begin
  alter table public.teams add constraint teams_captain_is_member_fk
    foreign key (id, captain_id, event_id)
    references public.team_members(team_id, user_id, event_id)
    deferrable initially deferred;
exception when duplicate_object then null;
end $$;

create table if not exists public.team_invites (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null,
  event_id uuid not null,
  code text not null unique default private.new_team_invite_code(),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  uses integer not null default 0 check (uses >= 0),
  max_uses integer check (max_uses is null or max_uses > 0),
  constraint team_invites_team_event_fk foreign key (team_id, event_id)
    references public.teams(id, event_id) on delete cascade
);
create index if not exists team_invites_active on public.team_invites (team_id, created_at desc)
  where revoked_at is null;

create table if not exists public.team_join_requests (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null,
  event_id uuid not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  message text not null default '' check (char_length(message) <= 300),
  status public.team_request_status not null default 'pending',
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  constraint team_join_requests_team_event_fk foreign key (team_id, event_id)
    references public.teams(id, event_id) on delete cascade,
  constraint team_join_requests_one_per_event unique (event_id, user_id)
);
create index if not exists team_join_requests_team on public.team_join_requests (team_id, status, created_at);

create or replace function public.is_approved_event_attendee(p_event uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (
    select 1 from public.registrations r
    where r.event_id = p_event and r.user_id = auth.uid() and r.status = 'approved'
  );
$$;

alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.team_invites enable row level security;
alter table public.team_join_requests enable row level security;

revoke all on public.teams, public.team_members, public.team_invites, public.team_join_requests from anon, authenticated;
grant select on public.teams, public.team_members, public.team_invites, public.team_join_requests to authenticated;

drop policy if exists "approved attendees and event staff read teams" on public.teams;
create policy "approved attendees and event staff read teams" on public.teams
  for select to authenticated using (public.is_approved_event_attendee(event_id) or public.can_manage_event(event_id));

drop policy if exists "approved attendees and event staff read team members" on public.team_members;
create policy "approved attendees and event staff read team members" on public.team_members
  for select to authenticated using (public.is_approved_event_attendee(event_id) or public.can_manage_event(event_id));

drop policy if exists "team members and event staff read invites" on public.team_invites;
create policy "team members and event staff read invites" on public.team_invites
  for select to authenticated using (
    public.can_manage_event(event_id) or (public.is_approved_event_attendee(event_id) and exists (
      select 1 from public.team_members tm where tm.team_id = team_invites.team_id and tm.user_id = auth.uid()
    ))
  );

drop policy if exists "requesters captains and event staff read join requests" on public.team_join_requests;
create policy "requesters captains and event staff read join requests" on public.team_join_requests
  for select to authenticated using (
    user_id = auth.uid() or public.can_manage_event(event_id) or exists (
      select 1 from public.teams t where t.id = team_join_requests.team_id and t.captain_id = auth.uid()
    )
  );

create or replace function public.event_teams(p_event uuid)
returns table (
  id uuid, event_id uuid, name text, idea text, looking_for text[], captain_id uuid,
  invite_code text, members jsonb, my_request_id uuid, my_request_status public.team_request_status,
  join_requests jsonb
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if coalesce(public.is_approved_event_attendee(p_event) or public.can_manage_event(p_event), false) is not true then
    raise exception 'A confirmed place is needed to view teams' using errcode = '42501';
  end if;
  return query
    select t.id, t.event_id, t.name, t.idea, t.looking_for, t.captain_id,
      case when exists (select 1 from public.team_members mine where mine.team_id = t.id and mine.user_id = auth.uid())
        then (select i.code from public.team_invites i where i.team_id = t.id and i.revoked_at is null
          and (i.expires_at is null or i.expires_at > now()) and (i.max_uses is null or i.uses < i.max_uses)
          order by i.created_at desc limit 1)
        else null end,
      coalesce((select jsonb_agg(jsonb_build_object(
        'user_id', tm.user_id, 'full_name', p.full_name, 'university', p.university,
        'course', p.course, 'year_of_study', p.year_of_study, 'skills', p.skills,
        'is_captain', tm.user_id = t.captain_id
      ) order by tm.joined_at) from public.team_members tm join public.profiles p on p.id = tm.user_id where tm.team_id = t.id), '[]'::jsonb),
      (select r.id from public.team_join_requests r where r.event_id = p_event and r.user_id = auth.uid()),
      (select r.status from public.team_join_requests r where r.event_id = p_event and r.user_id = auth.uid()),
      case when t.captain_id = auth.uid() or public.can_manage_event(p_event) then
        coalesce((select jsonb_agg(jsonb_build_object(
          'id', r.id, 'user_id', r.user_id, 'full_name', p.full_name, 'message', r.message, 'created_at', r.created_at
        ) order by r.created_at) from public.team_join_requests r join public.profiles p on p.id = r.user_id
          where r.team_id = t.id and r.status = 'pending'), '[]'::jsonb)
        else '[]'::jsonb end
    from public.teams t where t.event_id = p_event order by t.created_at, t.name;
end $$;

create or replace function public.create_team(p_event uuid, p_name text, p_idea text default '', p_looking_for text[] default '{}')
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_event public.events; v_team uuid; v_name text := btrim(coalesce(p_name, ''));
begin
  if auth.uid() is null then raise exception 'Sign in to create a team' using errcode = '28000'; end if;
  select * into v_event from public.events where id = p_event for update;
  if not found or v_event.status <> 'published' or v_event.ends_at <= now()
     or v_event.type not in ('hackathon','competition') or v_event.max_team_size is null then
    raise exception 'This event is not open for teams';
  end if;
  if public.is_approved_event_attendee(p_event) is not true then
    raise exception 'A confirmed place is needed to create a team' using errcode = '42501';
  end if;
  if exists (select 1 from public.team_members where event_id = p_event and user_id = auth.uid()) then
    raise exception 'You are already in a team for this event';
  end if;
  if char_length(v_name) < 2 or char_length(v_name) > 60 then raise exception 'Team name must be 2 to 60 characters'; end if;
  insert into public.teams (event_id, name, idea, looking_for, captain_id)
    values (p_event, v_name, left(btrim(coalesce(p_idea, '')), 500),
      array(select distinct left(btrim(s), 60) from unnest(coalesce(p_looking_for, '{}'::text[])) s
        where btrim(s) <> '' limit 12), auth.uid()) returning id into v_team;
  insert into public.team_members (team_id, event_id, user_id) values (v_team, p_event, auth.uid());
  insert into public.team_invites (team_id, event_id, created_by) values (v_team, p_event, auth.uid());
  return v_team;
end $$;

create or replace function public.update_team(p_team uuid, p_name text, p_idea text, p_looking_for text[])
returns void language plpgsql security definer set search_path = '' as $$
declare v_event uuid; v_name text := btrim(coalesce(p_name, ''));
begin
  select event_id into v_event from public.teams where id = p_team;
  if not found then raise exception 'Team not found'; end if;
  perform 1 from public.events where id = v_event for update;
  if not exists (select 1 from public.teams where id = p_team and captain_id = auth.uid()) then
    raise exception 'Only the team captain can edit team details' using errcode = '42501';
  end if;
  if char_length(v_name) < 2 or char_length(v_name) > 60 then raise exception 'Team name must be 2 to 60 characters'; end if;
  update public.teams set name = v_name, idea = left(btrim(coalesce(p_idea, '')), 500),
    looking_for = array(select distinct left(btrim(s), 60) from unnest(coalesce(p_looking_for, '{}'::text[])) s
      where btrim(s) <> '' limit 12)
    where id = p_team;
end $$;

create or replace function public.rotate_team_invite(p_team uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare v_event uuid; v_code text;
begin
  select event_id into v_event from public.teams where id = p_team;
  if not found then raise exception 'Team not found'; end if;
  perform 1 from public.events where id = v_event for update;
  if not exists (select 1 from public.teams where id = p_team and captain_id = auth.uid()) then
    raise exception 'Only the team captain can create an invite code' using errcode = '42501';
  end if;
  update public.team_invites set revoked_at = now() where team_id = p_team and revoked_at is null;
  insert into public.team_invites (team_id, event_id, created_by) values (p_team, v_event, auth.uid()) returning code into v_code;
  return v_code;
end $$;

create or replace function public.join_team_by_code(p_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_inv public.team_invites; v_event public.events; v_team public.teams;
begin
  if auth.uid() is null then raise exception 'Sign in to join a team' using errcode = '28000'; end if;
  select * into v_inv from public.team_invites where code = upper(btrim(coalesce(p_code, '')))
    and revoked_at is null and (expires_at is null or expires_at > now())
    and (max_uses is null or uses < max_uses);
  if not found then raise exception 'That invite code has expired or is not valid'; end if;
  select * into v_event from public.events where id = v_inv.event_id for update;
  select * into v_inv from public.team_invites where id = v_inv.id for update;
  select * into v_team from public.teams where id = v_inv.team_id for update;
  if v_event.status <> 'published' or v_event.ends_at <= now() or v_event.max_team_size is null then
    raise exception 'This event is not open for teams';
  end if;
  if public.is_approved_event_attendee(v_event.id) is not true then
    raise exception 'A confirmed place is needed to join a team' using errcode = '42501';
  end if;
  if v_inv.revoked_at is not null or (v_inv.expires_at is not null and v_inv.expires_at <= now())
     or (v_inv.max_uses is not null and v_inv.uses >= v_inv.max_uses) then
    raise exception 'That invite code has expired or is not valid';
  end if;
  if exists (select 1 from public.team_members where event_id = v_event.id and user_id = auth.uid()) then
    raise exception 'You are already in a team for this event';
  end if;
  if (select count(*) from public.team_members where team_id = v_team.id) >= v_event.max_team_size then
    raise exception 'This team is full';
  end if;
  insert into public.team_members (team_id, event_id, user_id) values (v_team.id, v_event.id, auth.uid());
  update public.team_invites set uses = uses + 1 where id = v_inv.id;
  update public.team_join_requests set status = case when team_id = v_team.id then 'accepted'::public.team_request_status else 'cancelled'::public.team_request_status end,
    responded_at = now() where event_id = v_event.id and user_id = auth.uid() and status = 'pending';
  return v_team.id;
end $$;

create or replace function public.request_team_join(p_team uuid, p_message text default '')
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_event uuid; v_size integer; v_max integer; v_request uuid;
begin
  if auth.uid() is null then raise exception 'Sign in to request a team place' using errcode = '28000'; end if;
  select event_id into v_event from public.teams where id = p_team;
  if not found then raise exception 'Team not found'; end if;
  select max_team_size into v_max from public.events where id = v_event and status = 'published' and ends_at > now() for update;
  if not found or v_max is null then raise exception 'This event is not open for teams'; end if;
  if public.is_approved_event_attendee(v_event) is not true then raise exception 'A confirmed place is needed to request a team place' using errcode = '42501'; end if;
  if exists (select 1 from public.team_members where event_id = v_event and user_id = auth.uid()) then
    raise exception 'You are already in a team for this event';
  end if;
  perform 1 from public.teams where id = p_team for update;
  select count(*) into v_size from public.team_members where team_id = p_team;
  if v_size >= v_max then raise exception 'This team is full'; end if;
  insert into public.team_join_requests (team_id, event_id, user_id, message)
    values (p_team, v_event, auth.uid(), left(btrim(coalesce(p_message, '')), 300))
    on conflict (event_id, user_id) do update set team_id = excluded.team_id, message = excluded.message,
      status = 'pending', created_at = now(), responded_at = null
    returning id into v_request;
  return v_request;
end $$;

create or replace function public.decide_team_join_request(p_request uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_req public.team_join_requests; v_event public.events; v_team public.teams;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  select * into v_req from public.team_join_requests where id = p_request;
  if not found then raise exception 'Request not found'; end if;
  select * into v_event from public.events where id = v_req.event_id for update;
  select * into v_req from public.team_join_requests where id = p_request for update;
  select * into v_team from public.teams where id = v_req.team_id for update;
  if v_team.captain_id <> auth.uid() and not public.can_manage_event(v_req.event_id) then
    raise exception 'Only the captain or event organiser can decide this request' using errcode = '42501';
  end if;
  if v_req.status <> 'pending' then raise exception 'This request has already been decided'; end if;
  if p_approve then
    if v_event.status <> 'published' or v_event.ends_at <= now() or v_event.max_team_size is null then raise exception 'This event is not open for teams'; end if;
    if not exists (select 1 from public.registrations where event_id = v_req.event_id and user_id = v_req.user_id and status = 'approved') then
      raise exception 'The attendee no longer has a confirmed place';
    end if;
    if exists (select 1 from public.team_members where event_id = v_req.event_id and user_id = v_req.user_id) then
      raise exception 'The attendee has already joined a team';
    end if;
    if (select count(*) from public.team_members where team_id = v_team.id) >= v_event.max_team_size then raise exception 'This team is full'; end if;
    insert into public.team_members (team_id, event_id, user_id) values (v_team.id, v_req.event_id, v_req.user_id);
    update public.team_join_requests set status = 'accepted', responded_at = now() where id = p_request;
    update public.team_join_requests set status = 'cancelled', responded_at = now()
      where event_id = v_req.event_id and user_id = v_req.user_id and id <> p_request and status = 'pending';
  else
    update public.team_join_requests set status = 'declined', responded_at = now() where id = p_request;
  end if;
end $$;

create or replace function public.withdraw_team_join_request(p_request uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.team_join_requests set status = 'withdrawn', responded_at = now()
    where id = p_request and user_id = auth.uid() and status = 'pending';
  if not found then raise exception 'Pending request not found' using errcode = '42501'; end if;
end $$;

create or replace function public.transfer_team_captain(p_team uuid, p_new_captain uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_event uuid;
begin
  select event_id into v_event from public.teams where id = p_team;
  if not found then raise exception 'Team not found'; end if;
  perform 1 from public.events where id = v_event for update;
  perform 1 from public.teams where id = p_team for update;
  if not exists (select 1 from public.teams where id = p_team and captain_id = auth.uid()) then
    raise exception 'Only the current captain can transfer captaincy' using errcode = '42501';
  end if;
  if not exists (select 1 from public.team_members where team_id = p_team and user_id = p_new_captain) then
    raise exception 'The new captain must already be a team member';
  end if;
  update public.teams set captain_id = p_new_captain where id = p_team;
end $$;

create or replace function public.leave_team(p_team uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_event uuid; v_captain uuid; v_count integer;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  select event_id into v_event from public.teams where id = p_team;
  if not found then raise exception 'Team not found'; end if;
  perform 1 from public.events where id = v_event for update;
  select captain_id into v_captain from public.teams where id = p_team for update;
  if not exists (select 1 from public.team_members where team_id = p_team and user_id = auth.uid()) then
    raise exception 'You are not in this team' using errcode = '42501';
  end if;
  select count(*) into v_count from public.team_members where team_id = p_team;
  if auth.uid() = v_captain and v_count > 1 then raise exception 'Transfer captaincy before leaving the team'; end if;
  if auth.uid() = v_captain then
    delete from public.teams where id = p_team;
  else
    delete from public.team_members where team_id = p_team and user_id = auth.uid();
    update public.team_join_requests set status = 'withdrawn', responded_at = now()
      where event_id = v_event and user_id = auth.uid() and status = 'pending';
  end if;
end $$;

revoke execute on function public.is_approved_event_attendee(uuid) from public, anon;
revoke execute on function private.new_team_invite_code() from public, anon, authenticated;
revoke execute on function public.event_teams(uuid) from public, anon;
revoke execute on function public.create_team(uuid, text, text, text[]) from public, anon;
revoke execute on function public.update_team(uuid, text, text, text[]) from public, anon;
revoke execute on function public.rotate_team_invite(uuid) from public, anon;
revoke execute on function public.join_team_by_code(text) from public, anon;
revoke execute on function public.request_team_join(uuid, text) from public, anon;
revoke execute on function public.decide_team_join_request(uuid, boolean) from public, anon;
revoke execute on function public.withdraw_team_join_request(uuid) from public, anon;
revoke execute on function public.transfer_team_captain(uuid, uuid) from public, anon;
revoke execute on function public.leave_team(uuid) from public, anon;
grant execute on function public.is_approved_event_attendee(uuid) to authenticated;
grant execute on function public.event_teams(uuid) to authenticated;
grant execute on function public.create_team(uuid, text, text, text[]) to authenticated;
grant execute on function public.update_team(uuid, text, text, text[]) to authenticated;
grant execute on function public.rotate_team_invite(uuid) to authenticated;
grant execute on function public.join_team_by_code(text) to authenticated;
grant execute on function public.request_team_join(uuid, text) to authenticated;
grant execute on function public.decide_team_join_request(uuid, boolean) to authenticated;
grant execute on function public.withdraw_team_join_request(uuid) to authenticated;
grant execute on function public.transfer_team_captain(uuid, uuid) to authenticated;
grant execute on function public.leave_team(uuid) to authenticated;
