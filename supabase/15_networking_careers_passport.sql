-- Event networking, careers-fair meeting requests and attendance-backed skills passport.

create table public.career_booths (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  company_name text not null check (char_length(company_name) between 1 and 120),
  contact_name text not null default '' check (char_length(contact_name) <= 100),
  description text not null default '' check (char_length(description) <= 1000),
  meeting_slots timestamptz[] not null default '{}',
  capacity_per_slot integer not null default 1 check (capacity_per_slot between 1 and 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index career_booths_event_idx on public.career_booths(event_id);
create trigger career_booths_touch before update on public.career_booths
  for each row execute function private.touch_updated_at();

create table public.career_meetings (
  id uuid primary key default gen_random_uuid(),
  booth_id uuid not null references public.career_booths(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  starts_at timestamptz not null,
  note text not null default '' check (char_length(note) <= 400),
  status text not null default 'pending' check (status in ('pending','accepted','declined','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index career_meetings_active_user_slot on public.career_meetings(user_id, starts_at)
  where status in ('pending','accepted');
create index career_meetings_booth_slot_idx on public.career_meetings(booth_id, starts_at)
  where status in ('pending','accepted');
create trigger career_meetings_touch before update on public.career_meetings
  for each row execute function private.touch_updated_at();
alter table public.career_booths enable row level security;
alter table public.career_meetings enable row level security;
revoke all on public.career_booths, public.career_meetings from anon, authenticated;

create or replace function public.event_networking_directory(p_event uuid)
returns table(full_name text, university text, course text, year_of_study text, skills text[])
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.events e join public.registrations r on r.event_id=e.id
    where e.id=p_event and e.status='published' and r.user_id=auth.uid() and r.status='approved'
  ) then raise exception 'A confirmed place is required to view this directory'; end if;
  return query
    select p.full_name, p.university, p.course, p.year_of_study, p.skills
    from public.registrations r join public.profiles p on p.id=r.user_id
    where r.event_id=p_event and r.status='approved' and p.networking_opt_in
    order by p.full_name;
end $$;

create or replace function public.career_booths_public(p_event uuid)
returns table(id uuid, company_name text, contact_name text, description text, meeting_slots timestamptz[], capacity_per_slot integer)
language sql stable security definer set search_path = '' as $$
  select b.id,b.company_name,b.contact_name,b.description,
    array(select s from unnest(b.meeting_slots) as s where s > now()),b.capacity_per_slot
  from public.career_booths b join public.events e on e.id=b.event_id
  where b.event_id=p_event and e.status='published' and e.type='careers'
  order by b.company_name
$$;

create or replace function public.career_booths_manage(p_event uuid)
returns table(id uuid, company_name text, contact_name text, description text, meeting_slots timestamptz[], capacity_per_slot integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'You cannot manage this event'; end if;
  return query select b.id,b.company_name,b.contact_name,b.description,b.meeting_slots,b.capacity_per_slot
    from public.career_booths b where b.event_id=p_event order by b.company_name;
end $$;

create or replace function public.save_career_booth(
  p_event uuid,p_id uuid,p_company text,p_contact text,p_description text,p_slots timestamptz[],p_capacity integer
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_event public.events;
begin
  if not public.can_manage_event(p_event) then raise exception 'You cannot manage this event'; end if;
  select * into v_event from public.events where id=p_event;
  if v_event.type <> 'careers' or v_event.status='cancelled' then raise exception 'Booths need an active careers event'; end if;
  if coalesce(array_length(p_slots,1),0)>80 or p_capacity not between 1 and 20 then raise exception 'Check meeting slots and capacity'; end if;
  if exists(select 1 from unnest(coalesce(p_slots,'{}'::timestamptz[])) s where s <= now() or s < v_event.starts_at or s >= v_event.ends_at) then
    raise exception 'Meeting slots must be in the future and within the event'; end if;
  if p_id is null then
    insert into public.career_booths(event_id,company_name,contact_name,description,meeting_slots,capacity_per_slot)
    values(p_event,btrim(p_company),btrim(coalesce(p_contact,'')),btrim(coalesce(p_description,'')),coalesce(p_slots,'{}'),p_capacity) returning id into v_id;
  else
    if exists(select 1 from public.career_meetings m where m.booth_id=p_id and m.status in ('pending','accepted')) then
      raise exception 'Cancel active meeting requests before editing this booth'; end if;
    update public.career_booths set company_name=btrim(p_company),contact_name=btrim(coalesce(p_contact,'')),description=btrim(coalesce(p_description,'')),
      meeting_slots=coalesce(p_slots,'{}'),capacity_per_slot=p_capacity
      where id=p_id and event_id=p_event returning id into v_id;
    if v_id is null then raise exception 'Booth not found'; end if;
  end if;
  return v_id;
end $$;

create or replace function public.delete_career_booth(p_booth uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_event uuid;
begin
  select event_id into v_event from public.career_booths where id=p_booth;
  if v_event is null or not public.can_manage_event(v_event) then raise exception 'You cannot manage this booth'; end if;
  if exists(select 1 from public.career_meetings where booth_id=p_booth and status in ('pending','accepted')) then
    raise exception 'Cancel active meeting requests before deleting this booth'; end if;
  delete from public.career_booths where id=p_booth;
end $$;

create or replace function public.my_career_meetings(p_event uuid)
returns table(id uuid, booth_id uuid, company_name text, starts_at timestamptz, note text, status text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  return query select m.id,b.id,b.company_name,m.starts_at,m.note,m.status
    from public.career_meetings m join public.career_booths b on b.id=m.booth_id
    where b.event_id=p_event and m.user_id=auth.uid() order by m.starts_at;
end $$;

create or replace function public.book_career_meeting(p_booth uuid,p_slot timestamptz,p_note text default '')
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_event uuid; v_capacity integer; v_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select b.event_id,b.capacity_per_slot into v_event,v_capacity from public.career_booths b
    join public.events e on e.id=b.event_id where b.id=p_booth and e.status='published' and e.type='careers'
      and p_slot=any(b.meeting_slots) and p_slot>now();
  if v_event is null then raise exception 'That meeting slot is no longer available'; end if;
  if not exists(select 1 from public.registrations r where r.event_id=v_event and r.user_id=auth.uid() and r.status='approved') then
    raise exception 'A confirmed event place is required'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_booth::text||p_slot::text,0));
  if (select count(*) from public.career_meetings m where m.booth_id=p_booth and m.starts_at=p_slot and m.status in ('pending','accepted')) >= v_capacity then
    raise exception 'That slot is full'; end if;
  insert into public.career_meetings(booth_id,user_id,starts_at,note) values(p_booth,auth.uid(),p_slot,btrim(coalesce(p_note,''))) returning id into v_id;
  return v_id;
exception when unique_violation then raise exception 'You already have a meeting at that time';
end $$;

create or replace function public.cancel_career_meeting(p_meeting uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.career_meetings set status='cancelled' where id=p_meeting and user_id=auth.uid() and status in ('pending','accepted');
  if not found then raise exception 'Meeting not found or already closed'; end if;
end $$;

create or replace function public.set_career_meeting_status(p_meeting uuid,p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_event uuid;
begin
  if p_status not in ('accepted','declined') then raise exception 'Choose accepted or declined'; end if;
  select b.event_id into v_event from public.career_meetings m join public.career_booths b on b.id=m.booth_id where m.id=p_meeting;
  if v_event is null or not public.can_manage_event(v_event) then raise exception 'You cannot manage this meeting'; end if;
  update public.career_meetings set status=p_status where id=p_meeting and status='pending';
  if not found then raise exception 'This request is no longer pending'; end if;
end $$;

create or replace function public.career_meetings_manage(p_event uuid)
returns table(id uuid, booth_id uuid, company_name text, starts_at timestamptz, note text, status text, attendee_name text, attendee_university text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'You cannot manage this event'; end if;
  return query select m.id,b.id,b.company_name,m.starts_at,m.note,m.status,p.full_name,p.university
    from public.career_meetings m join public.career_booths b on b.id=m.booth_id join public.profiles p on p.id=m.user_id
    where b.event_id=p_event order by m.starts_at;
end $$;

create or replace function public.my_skills_passport()
returns table(event_id uuid,event_title text,event_type public.event_type,starts_at timestamptz,checked_in_at timestamptz,skills text[])
language sql stable security definer set search_path = '' as $$
  select e.id,e.title,e.type,e.starts_at,r.checked_in_at,e.skills
  from public.registrations r join public.events e on e.id=r.event_id
  where r.user_id=auth.uid() and r.status='approved' and r.checked_in_at is not null
  order by r.checked_in_at desc
$$;

revoke all on function public.event_networking_directory(uuid), public.career_booths_public(uuid), public.career_booths_manage(uuid),
 public.save_career_booth(uuid,uuid,text,text,text,timestamptz[],integer), public.delete_career_booth(uuid), public.my_career_meetings(uuid),
 public.book_career_meeting(uuid,timestamptz,text), public.cancel_career_meeting(uuid), public.set_career_meeting_status(uuid,text),
 public.career_meetings_manage(uuid), public.my_skills_passport() from public;
grant execute on function public.event_networking_directory(uuid), public.career_booths_manage(uuid),
 public.save_career_booth(uuid,uuid,text,text,text,timestamptz[],integer), public.delete_career_booth(uuid), public.my_career_meetings(uuid),
 public.book_career_meeting(uuid,timestamptz,text), public.cancel_career_meeting(uuid), public.set_career_meeting_status(uuid,text),
 public.career_meetings_manage(uuid), public.my_skills_passport() to authenticated;
grant execute on function public.career_booths_public(uuid) to anon,authenticated;
