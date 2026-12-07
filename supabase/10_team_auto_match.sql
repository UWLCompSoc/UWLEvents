-- UWL Events v2: opt-in, skill-balanced team matching with organiser review.
-- Run after 09_teams.sql. Matching never assigns attendees without their opt-in.

create table if not exists public.team_match_optins (
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
create index if not exists team_match_optins_event on public.team_match_optins (event_id, created_at);

create table if not exists public.team_match_previews (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  plan jsonb not null default '[]' check (jsonb_typeof(plan) = 'array'),
  created_at timestamptz not null default now(),
  confirmed_at timestamptz
);
create index if not exists team_match_previews_event on public.team_match_previews (event_id, created_at desc);

alter table public.team_match_optins enable row level security;
alter table public.team_match_previews enable row level security;
revoke all on public.team_match_optins, public.team_match_previews from anon, authenticated;
grant select on public.team_match_optins, public.team_match_previews to authenticated;

drop policy if exists "attendees and event staff read team match opt-ins" on public.team_match_optins;
create policy "attendees and event staff read team match opt-ins" on public.team_match_optins
  for select to authenticated using (user_id = auth.uid() or public.can_manage_event(event_id));

drop policy if exists "event staff read team match previews" on public.team_match_previews;
create policy "event staff read team match previews" on public.team_match_previews
  for select to authenticated using (public.can_manage_event(event_id));

create or replace function private.clear_team_match_optin_after_join()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.team_match_optins where event_id = new.event_id and user_id = new.user_id;
  return new;
end $$;
drop trigger if exists team_members_clear_match_optin on public.team_members;
create trigger team_members_clear_match_optin
  after insert on public.team_members for each row execute function private.clear_team_match_optin_after_join();
revoke execute on function private.clear_team_match_optin_after_join() from public, anon, authenticated;

create or replace function public.my_team_match_opt_in(p_event uuid)
returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  if public.is_approved_event_attendee(p_event) is not true then
    raise exception 'A confirmed place is needed to use team matching' using errcode = '42501';
  end if;
  return exists (select 1 from public.team_match_optins o where o.event_id = p_event and o.user_id = auth.uid());
end $$;

create or replace function public.set_team_match_opt_in(p_event uuid, p_opt_in boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_event public.events;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  select * into v_event from public.events where id = p_event for update;
  if not found or v_event.status <> 'published' or v_event.ends_at <= now()
     or v_event.type not in ('hackathon','competition') or v_event.max_team_size is null then
    raise exception 'This event is not open for team matching';
  end if;
  if public.is_approved_event_attendee(p_event) is not true then
    raise exception 'A confirmed place is needed to use team matching' using errcode = '42501';
  end if;
  if p_opt_in then
    if exists (select 1 from public.team_members where event_id = p_event and user_id = auth.uid()) then
      raise exception 'You are already in a team for this event';
    end if;
    insert into public.team_match_optins (event_id, user_id) values (p_event, auth.uid())
      on conflict (event_id, user_id) do nothing;
  else
    delete from public.team_match_optins where event_id = p_event and user_id = auth.uid();
  end if;
  return p_opt_in;
end $$;

create or replace function public.team_match_optin_count(p_event uuid)
returns integer language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return (select count(*)::int from public.team_match_optins o
    join public.registrations r on r.event_id = o.event_id and r.user_id = o.user_id and r.status = 'approved'
    where o.event_id = p_event and not exists (
      select 1 from public.team_members tm where tm.event_id = o.event_id and tm.user_id = o.user_id
    ));
end $$;

create or replace function public.preview_team_matches(p_event uuid)
returns table (preview_id uuid, plan jsonb)
language plpgsql security definer set search_path = '' as $$
declare
  v_event public.events;
  v_count integer;
  v_group_count integer;
  v_group_number integer;
  v_preview uuid;
  v_plan jsonb := '[]'::jsonb;
  v_person record;
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  select * into v_event from public.events where id = p_event for update;
  if not found or v_event.status <> 'published' or v_event.ends_at <= now()
     or v_event.type not in ('hackathon','competition') or v_event.max_team_size is null then
    raise exception 'This event is not open for team matching';
  end if;

  select count(*)::int into v_count
  from public.team_match_optins o
  join public.registrations r on r.event_id = o.event_id and r.user_id = o.user_id and r.status = 'approved'
  where o.event_id = p_event and not exists (
    select 1 from public.team_members tm where tm.event_id = o.event_id and tm.user_id = o.user_id
  );

  if v_count > 1 then
    v_group_count := ceil(v_count::numeric / v_event.max_team_size)::int;
    v_plan := (select jsonb_agg(jsonb_build_object('members', '[]'::jsonb) order by n)
      from generate_series(1, v_group_count) n);

    for v_person in
      with eligible as (
      select o.user_id, p.full_name, coalesce(p.skills, '{}'::text[]) as skills
      from public.team_match_optins o
      join public.registrations r on r.event_id = o.event_id and r.user_id = o.user_id and r.status = 'approved'
      join public.profiles p on p.id = o.user_id
      where o.event_id = p_event and not exists (
        select 1 from public.team_members tm where tm.event_id = o.event_id and tm.user_id = o.user_id
      )
    ), skill_frequency as (
      select lower(s.skill) as skill, count(distinct e.user_id)::numeric as people
      from eligible e cross join lateral unnest(e.skills) as s(skill)
      where btrim(s.skill) <> ''
      group by lower(s.skill)
    ), ranked as (
      select e.user_id, e.full_name, e.skills,
        coalesce(sum(1.0 / nullif(f.people, 0)), 0) as rarity,
        row_number() over (order by coalesce(sum(1.0 / nullif(f.people, 0)), 0) desc,
          cardinality(e.skills) desc, e.user_id) as position
      from eligible e
      left join lateral unnest(e.skills) as s(skill) on true
      left join skill_frequency f on f.skill = lower(s.skill)
      group by e.user_id, e.full_name, e.skills
    )
    select * from ranked order by rarity desc, cardinality(skills) desc, user_id
    loop
      select g as group_number into v_group_number
      from generate_series(1, v_group_count) g
      order by
        (select count(distinct lower(skill_value))
          from jsonb_array_elements(v_plan->(g - 1)->'members') as existing_member(value)
          cross join lateral jsonb_array_elements_text(existing_member.value->'skills') existing_skill(skill_value)
          where exists (select 1 from unnest(v_person.skills) new_skill(skill_value)
            where lower(new_skill.skill_value) = lower(existing_skill.skill_value))),
        jsonb_array_length(v_plan->(g - 1)->'members'), g
      limit 1;

      v_plan := jsonb_set(v_plan, array[(v_group_number - 1)::text, 'members'],
        (v_plan->(v_group_number - 1)->'members') || jsonb_build_array(jsonb_build_object(
          'user_id', v_person.user_id, 'full_name', v_person.full_name, 'skills', v_person.skills
        )));
    end loop;
  end if;

  insert into public.team_match_previews (event_id, created_by, plan)
    values (p_event, auth.uid(), v_plan) returning id into v_preview;
  return query select v_preview, v_plan;
end $$;

create or replace function public.confirm_team_match(p_preview uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_event_id uuid;
  v_event public.events;
  v_preview public.team_match_previews;
  v_total integer;
  v_unique integer;
  v_invalid integer;
  v_group jsonb;
  v_member jsonb;
  v_team_id uuid;
  v_team_count integer := 0;
  v_group_number integer := 0;
  v_member_count integer;
  v_captain uuid;
begin
  select event_id into v_event_id from public.team_match_previews where id = p_preview;
  if not found then raise exception 'Preview not found'; end if;
  select * into v_event from public.events where id = v_event_id for update;
  select * into v_preview from public.team_match_previews where id = p_preview for update;
  if not public.can_manage_event(v_event_id) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if v_preview.confirmed_at is not null then raise exception 'This preview has already been confirmed'; end if;
  if v_event.status <> 'published' or v_event.ends_at <= now() or v_event.max_team_size is null then
    raise exception 'This event is not open for team matching';
  end if;

  select count(*)::int, count(distinct (member.value->>'user_id'))::int,
    count(*) filter (where o.user_id is null or r.user_id is null or tm.user_id is not null)::int
  into v_total, v_unique, v_invalid
  from jsonb_array_elements(v_preview.plan) groups(group_row)
  cross join lateral jsonb_array_elements(groups.group_row->'members') member(value)
  left join public.team_match_optins o on o.event_id = v_event_id and o.user_id = (member.value->>'user_id')::uuid
  left join public.registrations r on r.event_id = v_event_id and r.user_id = (member.value->>'user_id')::uuid and r.status = 'approved'
  left join public.team_members tm on tm.event_id = v_event_id and tm.user_id = (member.value->>'user_id')::uuid;

  if v_total <> v_unique or v_invalid > 0 then
    raise exception 'This preview is out of date. Generate a new preview before confirming.';
  end if;
  if v_total = 0 then raise exception 'At least two opted-in attendees are needed to create a team'; end if;

  for v_group in select value from jsonb_array_elements(v_preview.plan) loop
    v_group_number := v_group_number + 1;
    select count(*)::int into v_member_count from jsonb_array_elements(v_group->'members');
    select (value->>'user_id')::uuid into v_captain
      from jsonb_array_elements(v_group->'members') with ordinality as entry(value, ordinal)
      order by ordinal limit 1;
    if v_member_count < 1 or v_member_count > v_event.max_team_size then
      raise exception 'A preview team is outside the event team-size limit';
    end if;
    insert into public.teams (event_id, name, captain_id)
      values (v_event_id, 'Matched team ' || v_group_number, v_captain) returning id into v_team_id;
    for v_member in select value from jsonb_array_elements(v_group->'members') loop
      insert into public.team_members (team_id, event_id, user_id)
        values (v_team_id, v_event_id, (v_member->>'user_id')::uuid);
    end loop;
    v_team_count := v_team_count + 1;
  end loop;

  update public.team_match_previews set confirmed_at = now() where id = p_preview;
  return v_team_count;
end $$;

revoke execute on function private.clear_team_match_optin_after_join() from public, anon, authenticated;
revoke execute on function public.my_team_match_opt_in(uuid) from public, anon;
revoke execute on function public.set_team_match_opt_in(uuid, boolean) from public, anon;
revoke execute on function public.team_match_optin_count(uuid) from public, anon;
revoke execute on function public.preview_team_matches(uuid) from public, anon;
revoke execute on function public.confirm_team_match(uuid) from public, anon;
grant execute on function public.my_team_match_opt_in(uuid) to authenticated;
grant execute on function public.set_team_match_opt_in(uuid, boolean) to authenticated;
grant execute on function public.team_match_optin_count(uuid) to authenticated;
grant execute on function public.preview_team_matches(uuid) to authenticated;
grant execute on function public.confirm_team_match(uuid) to authenticated;
