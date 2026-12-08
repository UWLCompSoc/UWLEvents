-- UWL Events v1: permission helpers, triggers and the functions the app calls (RPCs).
-- Security-definer functions run with the owner's rights, so each one checks who is calling first.

-- =====================================================================
-- Permission helpers (used by policies and RPCs)
-- =====================================================================

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members where user_id = auth.uid() and role = 'admin');
$$;

-- Hosts the caller organises for (staff or student organiser).
create or replace function public.my_host_ids()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select host_id from public.members
  where user_id = auth.uid() and role in ('organiser','student_organiser') and host_id is not null;
$$;

-- Staff can publish for a host. Student organisers cannot: their events go to the events team for approval.
create or replace function public.can_publish_for(p_host uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin() or exists (
    select 1 from public.members
    where user_id = auth.uid() and role = 'organiser' and host_id = p_host
  );
$$;

create or replace function public.can_manage_event(p_event uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (
    public.is_admin() or exists (
      select 1 from public.events e
      where e.id = p_event and (
        e.created_by = auth.uid()
        or exists (
          select 1 from public.members m
          where m.user_id = auth.uid()
            and m.role in ('organiser','student_organiser')
            and (m.host_id in (e.host_id, e.cohost_id) or m.event_id = e.id)
        )
      )
    )
  );
$$;

create or replace function public.can_checkin_event(p_event uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.can_manage_event(p_event) or exists (
    select 1 from public.members
    where user_id = auth.uid() and role = 'checkin' and event_id = p_event
  );
$$;

-- Used by storage policies, where a bad folder name must not raise an error.
create or replace function public.try_uuid(p text)
returns uuid language plpgsql immutable set search_path = '' as $$
begin
  return p::uuid;
exception when others then
  return null;
end $$;

-- =====================================================================
-- New users: create a profile, mark verified UWL addresses, apply invites
-- =====================================================================

create or replace function private.handle_auth_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_email    text := lower(new.email);
  v_verified boolean := new.email_confirmed_at is not null;
  v_uwl      boolean := v_verified and v_email ~ '@([a-z0-9-]+\.)*uwl\.ac\.uk$';
begin
  insert into public.profiles (id, email, full_name, is_uwl, university)
  values (
    new.id,
    v_email,
    left(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''), 100),
    v_uwl,
    case when v_uwl then 'University of West London' else '' end
  )
  on conflict (id) do update
    set email  = excluded.email,
        is_uwl = excluded.is_uwl,
        university = case when public.profiles.university = '' then excluded.university else public.profiles.university end;

  -- Invites only count once the address is verified, so nobody can claim a role by typing someone else's email.
  if v_verified then
    insert into public.members (user_id, role, host_id, event_id, created_by)
    select new.id, i.role, i.host_id, i.event_id, i.created_by
    from public.member_invites i
    where i.email = v_email and i.accepted_at is null
    on conflict on constraint members_unique do nothing;

    update public.member_invites set accepted_at = now()
    where email = v_email and accepted_at is null;
  end if;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_auth_user();

create trigger on_auth_user_verified
  after update of email, email_confirmed_at on auth.users
  for each row execute function private.handle_auth_user();

-- People can edit their own profile, but not the fields the system sets.
create or replace function private.protect_profile()
returns trigger language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.id     := old.id;
    new.email  := old.email;
    new.is_uwl := old.is_uwl;
  end if;
  return new;
end $$;

create trigger profiles_protect before update on public.profiles
  for each row execute function private.protect_profile();

-- =====================================================================
-- Events: slugs and the approval rules for publishing
-- =====================================================================

create or replace function private.slugify(p text)
returns text language sql immutable set search_path = '' as $$
  select trim(both '-' from regexp_replace(lower(coalesce(p, '')), '[^a-z0-9]+', '-', 'g'));
$$;

create or replace function private.events_before_write()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
begin
  if tg_op = 'INSERT' then
    if new.slug is null or new.slug = '' then
      new.slug := left(private.slugify(new.title), 60) || '-' || substr(md5(gen_random_uuid()::text), 1, 5);
    end if;
    if v_uid is not null then
      new.created_by := v_uid;
      if new.status = 'published' and not public.can_publish_for(new.host_id) then
        new.status := 'pending_review';   -- student events wait for the events team
      end if;
    end if;
    return new;
  end if;

  -- UPDATE
  if v_uid is null then
    return new;   -- SQL editor / service role
  end if;

  new.id         := old.id;
  new.created_by := old.created_by;
  new.created_at := old.created_at;

  if new.host_id is distinct from old.host_id
     and not (public.is_admin() or new.host_id in (select public.my_host_ids())) then
    raise exception 'You can only host events for your own school or society' using errcode = '42501';
  end if;

  if new.status is distinct from old.status then
    if new.status = 'published' and not public.can_publish_for(new.host_id) then
      raise exception 'Only staff can publish. Submit the event for approval instead.' using errcode = '42501';
    end if;
    if new.status = 'pending_review' then
      new.review_note := null;
    end if;
  end if;
  return new;
end $$;

create trigger events_before_insert before insert on public.events
  for each row execute function private.events_before_write();
create trigger events_before_update before update on public.events
  for each row execute function private.events_before_write();

-- =====================================================================
-- Tickets: signing, registration, cancellation, waitlist
-- =====================================================================

-- The QR code holds "<ticket code>.<signature>". Only the database knows the key, so a QR code cannot be forged.
create or replace function private.ticket_signature(p_code text, p_event uuid)
returns text language sql stable security definer set search_path = '' as $$
  select upper(substr(encode(extensions.hmac(
    p_code || ':' || p_event::text,
    (select value from private.app_secrets where name = 'ticket_signing_key'),
    'sha256'), 'hex'), 1, 12));
$$;

-- Fill free places from the waitlist, oldest first.
create or replace function private.promote_waitlist(p_event uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_cap   integer;
  v_taken integer;
  v_done  integer := 0;
  v_next  uuid;
begin
  select capacity into v_cap from public.events where id = p_event for update;
  loop
    select count(*) into v_taken from public.registrations where event_id = p_event and status = 'approved';
    exit when v_taken >= v_cap;
    select id into v_next from public.registrations
      where event_id = p_event and status = 'waitlist'
      order by created_at limit 1 for update skip locked;
    exit when v_next is null;
    update public.registrations set status = 'approved' where id = v_next;
    v_done := v_done + 1;
  end loop;
  return v_done;
end $$;

create or replace function public.register_for_event(
  p_event uuid,
  p_needs text default '',
  p_partner_consent boolean default false,
  p_networking boolean default null
)
returns public.registrations language plpgsql security definer set search_path = '' as $$
declare
  v_uid     uuid := auth.uid();
  v_event   public.events;
  v_profile public.profiles;
  v_reg     public.registrations;
  v_existed boolean;
  v_taken   integer;
  v_status  public.reg_status;
begin
  if v_uid is null then
    raise exception 'Sign in to get a ticket' using errcode = '28000';
  end if;

  select * into v_event from public.events where id = p_event for update;   -- serialises sign-ups per event
  if not found or v_event.status <> 'published' then
    raise exception 'This event is not open for registration';
  end if;
  if v_event.ends_at < now() then
    raise exception 'This event has ended';
  end if;

  select * into v_reg from public.registrations where event_id = p_event and user_id = v_uid;
  v_existed := found;
  if v_existed and v_reg.status in ('pending','approved','waitlist','declined') then
    return v_reg;   -- already has a place, or was declined by the organiser
  end if;

  select * into v_profile from public.profiles where id = v_uid;
  select count(*) into v_taken from public.registrations where event_id = p_event and status = 'approved';

  if v_taken >= v_event.capacity then
    v_status := 'waitlist';
  elsif v_event.requires_approval and not (v_event.auto_approve_uwl and coalesce(v_profile.is_uwl, false)) then
    v_status := 'pending';
  else
    v_status := 'approved';
  end if;

  if v_existed then
    update public.registrations
      set status = v_status, needs = left(coalesce(p_needs, ''), 300), partner_consent = coalesce(p_partner_consent, false),
          checked_in_at = null, checked_in_by = null, created_at = now()
      where id = v_reg.id
      returning * into v_reg;
  else
    insert into public.registrations (event_id, user_id, status, needs, partner_consent)
      values (p_event, v_uid, v_status, left(coalesce(p_needs, ''), 300), coalesce(p_partner_consent, false))
      returning * into v_reg;
  end if;

  if p_networking is not null then
    update public.profiles set networking_opt_in = p_networking where id = v_uid;
  end if;
  return v_reg;
end $$;

create or replace function public.cancel_registration(p_event uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_old public.reg_status;
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = '28000';
  end if;
  select status into v_old from public.registrations
    where event_id = p_event and user_id = auth.uid() and status in ('pending','approved','waitlist')
    for update;
  if not found then
    return;
  end if;
  update public.registrations set status = 'cancelled', checked_in_at = null, checked_in_by = null
    where event_id = p_event and user_id = auth.uid();
  if v_old = 'approved' then
    perform private.promote_waitlist(p_event);
  end if;
end $$;

-- The signed QR payload for one of the caller's tickets.
create or replace function public.my_ticket(p_event uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_reg public.registrations;
begin
  select * into v_reg from public.registrations where event_id = p_event and user_id = auth.uid();
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'code', v_reg.ticket_code,
    'status', v_reg.status,
    'checked_in_at', v_reg.checked_in_at,
    'token', case when v_reg.status = 'approved'
                  then v_reg.ticket_code || '.' || private.ticket_signature(v_reg.ticket_code, v_reg.event_id) end
  );
end $$;

-- Organisers confirm, waitlist or decline requests.
create or replace function public.set_registration_status(p_registration uuid, p_status public.reg_status)
returns public.registrations language plpgsql security definer set search_path = '' as $$
declare
  v_reg public.registrations;
  v_old public.reg_status;
begin
  select * into v_reg from public.registrations where id = p_registration for update;
  if not found or not public.can_manage_event(v_reg.event_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_status not in ('approved','waitlist','declined','pending') then
    raise exception 'Use cancel for cancellations';
  end if;
  v_old := v_reg.status;
  update public.registrations set status = p_status,
    checked_in_at = case when p_status = 'approved' then checked_in_at end
    where id = p_registration returning * into v_reg;
  if v_old = 'approved' and p_status <> 'approved' then
    perform private.promote_waitlist(v_reg.event_id);
  end if;
  return v_reg;
end $$;

-- Check a ticket in. Accepts a scanned QR payload ("CODE.SIGNATURE") or a typed code.
-- p_scanned_at lets the offline queue record when the person actually arrived.
create or replace function public.check_in(p_event uuid, p_token text, p_scanned_at timestamptz default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_raw  text := upper(regexp_replace(coalesce(p_token, ''), '\s', '', 'g'));
  v_code text;
  v_sig  text;
  v_reg  public.registrations;
  v_name text;
  v_uni  text;
begin
  if not public.can_checkin_event(p_event) then
    raise exception 'You are not on the check-in team for this event' using errcode = '42501';
  end if;

  v_code := split_part(v_raw, '.', 1);
  v_sig  := nullif(split_part(v_raw, '.', 2), '');
  if v_code !~ '^(UWL|EVT)-' then
    v_code := 'EVT-' || v_code;
  end if;

  if v_sig is not null and v_sig <> private.ticket_signature(v_code, p_event) then
    return jsonb_build_object('ok', false, 'message', 'This QR code is not a valid ticket for this event');
  end if;

  select * into v_reg from public.registrations where event_id = p_event and ticket_code = v_code for update;
  if not found then
    return jsonb_build_object('ok', false, 'message', 'No ticket for this event with code ' || v_code);
  end if;
  select full_name, university into v_name, v_uni from public.profiles where id = v_reg.user_id;
  v_name := coalesce(nullif(v_name, ''), 'Guest');

  if v_reg.status <> 'approved' then
    return jsonb_build_object('ok', false, 'message', v_name || ' does not have a confirmed place', 'name', v_name);
  end if;
  if v_reg.checked_in_at is not null then
    return jsonb_build_object('ok', false, 'already', true, 'name', v_name,
      'message', v_name || ' is already checked in', 'checked_in_at', v_reg.checked_in_at);
  end if;

  update public.registrations
    set checked_in_at = least(coalesce(p_scanned_at, now()), now()), checked_in_by = auth.uid()
    where id = v_reg.id;
  return jsonb_build_object('ok', true, 'name', v_name, 'university', v_uni, 'code', v_code,
    'message', v_name || ' checked in');
end $$;

-- Ticket list a check-in phone can keep for working offline.
create or replace function public.checkin_roster(p_event uuid)
returns table (ticket_code text, full_name text, university text, status public.reg_status, checked_in_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_checkin_event(p_event) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
    select r.ticket_code, p.full_name, p.university, r.status, r.checked_in_at
    from public.registrations r join public.profiles p on p.id = r.user_id
    where r.event_id = p_event and r.status = 'approved';
end $$;

-- =====================================================================
-- Read functions for the app
-- =====================================================================

-- Places taken for published events (the public cannot read registrations themselves).
create or replace function public.event_going(p_events uuid[])
returns table (event_id uuid, going integer)
language sql stable security definer set search_path = '' as $$
  select e.id, (select count(*)::int from public.registrations r where r.event_id = e.id and r.status = 'approved')
  from public.events e
  where e.id = any(p_events) and (e.status = 'published' or public.can_manage_event(e.id));
$$;

-- Events the caller can run or check people in for, with counts.
create or replace function public.managed_events()
returns table (
  id uuid, slug text, title text, type public.event_type, host_id uuid, host_name text,
  starts_at timestamptz, ends_at timestamptz, venue text, mode public.event_mode, capacity integer,
  status public.event_status, requires_approval boolean, banner_path text,
  approved integer, pending integer, waitlist integer, checked_in integer, can_manage boolean
)
language sql stable security definer set search_path = '' as $$
  select e.id, e.slug, e.title, e.type, e.host_id, h.name, e.starts_at, e.ends_at, e.venue, e.mode, e.capacity,
         e.status, e.requires_approval, e.banner_path,
         count(*) filter (where r.status = 'approved')::int,
         count(*) filter (where r.status = 'pending')::int,
         count(*) filter (where r.status = 'waitlist')::int,
         count(*) filter (where r.checked_in_at is not null)::int,
         public.can_manage_event(e.id)
  from public.events e
  join public.hosts h on h.id = e.host_id
  left join public.registrations r on r.event_id = e.id
  where public.can_checkin_event(e.id)
  group by e.id, h.name;
$$;

-- Registrations for one event, with the attendee details organisers need.
create or replace function public.event_registrations(p_event uuid)
returns table (
  id uuid, user_id uuid, status public.reg_status, ticket_code text, needs text, partner_consent boolean,
  source text, checked_in_at timestamptz, created_at timestamptz,
  full_name text, email text, university text, course text, skills text[], is_uwl boolean
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
    select r.id, r.user_id, r.status, r.ticket_code, r.needs, r.partner_consent, r.source, r.checked_in_at, r.created_at,
           p.full_name, p.email, p.university, p.course, p.skills, p.is_uwl
    from public.registrations r join public.profiles p on p.id = r.user_id
    where r.event_id = p_event and r.status <> 'cancelled'
    order by r.created_at;
end $$;

-- =====================================================================
-- Team management (admins)
-- =====================================================================

create or replace function public.team_list()
returns table (
  kind text, id uuid, user_id uuid, email text, full_name text, role public.member_role,
  host_id uuid, host_name text, event_id uuid, event_title text, created_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can see the team' using errcode = '42501';
  end if;
  return query
    select 'member', m.id, m.user_id, p.email, p.full_name, m.role, m.host_id, h.name, m.event_id, e.title, m.created_at
    from public.members m
    join public.profiles p on p.id = m.user_id
    left join public.hosts h on h.id = m.host_id
    left join public.events e on e.id = m.event_id
    union all
    select 'invite', i.id, null, i.email, '', i.role, i.host_id, h.name, i.event_id, e.title, i.created_at
    from public.member_invites i
    left join public.hosts h on h.id = i.host_id
    left join public.events e on e.id = i.event_id
    where i.accepted_at is null
    order by 11 desc;
end $$;

-- Add someone to the team. If they have already signed in with that (verified) address they get the role now,
-- otherwise it waits as an invite until they do.
create or replace function public.invite_member(
  p_email text, p_role public.member_role, p_host uuid default null, p_event uuid default null
)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(trim(p_email));
  v_user  uuid;
begin
  if not (public.is_admin()
          or (p_role = 'checkin' and p_event is not null and public.can_manage_event(p_event))) then
    raise exception 'Only admins can add people to the team' using errcode = '42501';
  end if;
  if p_role = 'admin' then
    p_host := null; p_event := null;
  end if;

  select u.id into v_user from auth.users u
    where lower(u.email) = v_email and u.email_confirmed_at is not null limit 1;

  if v_user is not null then
    insert into public.members (user_id, role, host_id, event_id, created_by)
      values (v_user, p_role, p_host, p_event, auth.uid())
      on conflict on constraint members_unique do nothing;
    return 'added';
  end if;

  insert into public.member_invites (email, role, host_id, event_id, created_by)
    values (v_email, p_role, p_host, p_event, auth.uid())
    on conflict on constraint invites_unique do update set accepted_at = null;
  return 'invited';
end $$;

create or replace function public.remove_member(p_kind text, p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can change the team' using errcode = '42501';
  end if;
  if p_kind = 'invite' then
    delete from public.member_invites where id = p_id;
  else
    if (select user_id from public.members where id = p_id) = auth.uid()
       and (select role from public.members where id = p_id) = 'admin'
       and (select count(*) from public.members where role = 'admin') <= 1 then
      raise exception 'You are the last admin. Add another admin first.';
    end if;
    delete from public.members where id = p_id;
  end if;
end $$;

-- Run this yourself in the SQL editor to make the first admin (see README).
create or replace function private.make_admin(p_email text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(trim(p_email));
  v_user  uuid;
begin
  select id into v_user from auth.users where lower(email) = v_email limit 1;
  if v_user is null then
    insert into public.member_invites (email, role) values (v_email, 'admin')
      on conflict on constraint invites_unique do update set accepted_at = null;
    return 'No account yet: ' || v_email || ' becomes admin the first time they sign in';
  end if;
  insert into public.profiles (id, email) values (v_user, v_email) on conflict (id) do nothing;
  insert into public.members (user_id, role) values (v_user, 'admin')
    on conflict on constraint members_unique do nothing;
  return v_email || ' is now an admin';
end $$;

-- =====================================================================
-- Who can call what
-- =====================================================================
revoke execute on all functions in schema private from public, anon, authenticated;

revoke execute on function public.register_for_event(uuid, text, boolean, boolean) from public, anon;
revoke execute on function public.cancel_registration(uuid) from public, anon;
revoke execute on function public.my_ticket(uuid) from public, anon;
revoke execute on function public.set_registration_status(uuid, public.reg_status) from public, anon;
revoke execute on function public.check_in(uuid, text, timestamptz) from public, anon;
revoke execute on function public.checkin_roster(uuid) from public, anon;
revoke execute on function public.managed_events() from public, anon;
revoke execute on function public.event_registrations(uuid) from public, anon;
revoke execute on function public.team_list() from public, anon;
revoke execute on function public.invite_member(text, public.member_role, uuid, uuid) from public, anon;
revoke execute on function public.remove_member(text, uuid) from public, anon;

grant execute on function public.register_for_event(uuid, text, boolean, boolean) to authenticated;
grant execute on function public.cancel_registration(uuid) to authenticated;
grant execute on function public.my_ticket(uuid) to authenticated;
grant execute on function public.set_registration_status(uuid, public.reg_status) to authenticated;
grant execute on function public.check_in(uuid, text, timestamptz) to authenticated;
grant execute on function public.checkin_roster(uuid) to authenticated;
grant execute on function public.managed_events() to authenticated;
grant execute on function public.event_registrations(uuid) to authenticated;
grant execute on function public.team_list() to authenticated;
grant execute on function public.invite_member(text, public.member_role, uuid, uuid) to authenticated;
grant execute on function public.remove_member(text, uuid) to authenticated;
