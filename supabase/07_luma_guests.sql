-- Luma guest imports. Run after 01–06 on existing projects.

create table if not exists public.pending_guests (
  id         uuid primary key default gen_random_uuid(),
  event_id   uuid not null references public.events(id) on delete cascade,
  email      text not null check (email = lower(email) and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  full_name  text not null check (char_length(full_name) between 1 and 100),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (event_id, email)
);

alter table public.pending_guests enable row level security;
drop policy if exists "event managers read pending guests" on public.pending_guests;
create policy "event managers read pending guests" on public.pending_guests
  for select to authenticated using (public.can_manage_event(event_id));
revoke all on public.pending_guests from public, anon, authenticated;
grant select on public.pending_guests to authenticated;

-- Apply queued guests only after Supabase confirms that the account owns the email address.
create or replace function private.apply_pending_guests(p_user uuid, p_email text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_guest record;
  v_guest_id uuid;
begin
  -- Imports take the same lock before checking/inserting a matching address.
  perform pg_advisory_xact_lock(hashtextextended(lower(p_email), 0));
  for v_guest in
    select id, event_id, email, full_name
    from public.pending_guests
    where email = lower(p_email)
    order by event_id, created_at, id
  loop
    -- Use the same address-first lock order as import_guests to avoid sign-in races.
    v_guest_id := v_guest.id;
    perform 1 from public.events where id = v_guest.event_id for update;
    if not found then continue; end if;
    select id, event_id, email, full_name into v_guest
      from public.pending_guests where id = v_guest_id for update;
    if not found then continue; end if;

    update public.profiles
      set full_name = v_guest.full_name
      where id = p_user and full_name = '';

    -- A pre-existing registration wins; importing never revives or overwrites it.
    insert into public.registrations (event_id, user_id, status, source)
      values (v_guest.event_id, p_user, 'approved', 'luma')
      on conflict (event_id, user_id) do nothing;

    delete from public.pending_guests where id = v_guest.id;
  end loop;
end $$;

revoke all on function private.apply_pending_guests(uuid, text) from public, anon, authenticated;

create or replace function private.match_pending_guests_after_verification()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.email_confirmed_at is not null and new.email is not null then
    perform private.apply_pending_guests(new.id, lower(new.email));
  end if;
  return new;
end $$;

revoke all on function private.match_pending_guests_after_verification() from public, anon, authenticated;
drop trigger if exists on_auth_user_pending_guests_created on auth.users;
create trigger on_auth_user_pending_guests_created
  after insert on auth.users
  for each row execute function private.match_pending_guests_after_verification();
drop trigger if exists on_auth_user_pending_guests_updated on auth.users;
create trigger on_auth_user_pending_guests_updated
  after update of email, email_confirmed_at on auth.users
  for each row execute function private.match_pending_guests_after_verification();

create or replace function public.import_guests(p_event uuid, p_rows jsonb)
returns table (added integer, matched integer, skipped integer)
language plpgsql security definer set search_path = '' as $$
declare
  v_event public.events;
  v_row jsonb;
  v_email text;
  v_name text;
  v_user uuid;
  v_emails text[] := '{}';
  v_names text[] := '{}';
  v_i integer;
  v_seen text[] := '{}';
  v_added integer := 0;
  v_matched integer := 0;
  v_skipped integer := 0;
begin
  if not public.can_manage_event(p_event) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_rows is null or jsonb_typeof(p_rows) is distinct from 'array' then
    raise exception 'Import must contain a list of no more than 500 guests';
  end if;
  if jsonb_array_length(p_rows) > 500 then
    raise exception 'Import must contain a list of no more than 500 guests';
  end if;

  select * into v_event from public.events where id = p_event;
  if not found then raise exception 'Event not found'; end if;

  -- Parse and validate first, then lock distinct addresses in a stable order before
  -- taking the event lock. This serialises account verification without lock cycles.
  for v_row in select value from jsonb_array_elements(p_rows)
  loop
    v_email := lower(trim(coalesce(v_row->>'email', '')));
    v_name := left(trim(coalesce(v_row->>'name', '')), 100);
    if v_name = '' or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
      v_skipped := v_skipped + 1;
      continue;
    end if;
    if v_email = any(v_seen) then
      v_skipped := v_skipped + 1;
      continue;
    end if;
    v_seen := array_append(v_seen, v_email);
    v_emails := array_append(v_emails, v_email);
    v_names := array_append(v_names, v_name);
  end loop;

  for v_email in select email from unnest(v_emails) as guests(email) order by email
  loop
    perform pg_advisory_xact_lock(hashtextextended(v_email, 0));
  end loop;

  select * into v_event from public.events where id = p_event for update;
  if not found then raise exception 'Event not found'; end if;

  if coalesce(array_length(v_emails, 1), 0) > 0 then
    for v_i in 1..array_length(v_emails, 1)
    loop
      v_email := v_emails[v_i];
      v_name := v_names[v_i];

      select u.id into v_user
        from auth.users u
        where lower(u.email) = v_email and u.email_confirmed_at is not null
        limit 1;

      if v_user is not null then
        insert into public.registrations (event_id, user_id, status, source)
          values (p_event, v_user, 'approved', 'luma')
          on conflict (event_id, user_id) do nothing;
        if found then v_added := v_added + 1;
        else v_skipped := v_skipped + 1;
        end if;
      else
        insert into public.pending_guests (event_id, email, full_name, created_by)
          values (p_event, v_email, v_name, auth.uid())
          on conflict (event_id, email) do nothing;
        if found then v_matched := v_matched + 1;
        else v_skipped := v_skipped + 1;
        end if;
      end if;
  end loop;
  end if;

  return query select v_added, v_matched, v_skipped;
end $$;

revoke execute on function public.import_guests(uuid, jsonb) from public, anon;
grant execute on function public.import_guests(uuid, jsonb) to authenticated;
