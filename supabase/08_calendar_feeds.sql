-- Calendar feeds. Run after 01–07 on existing projects.

alter table public.profiles
  add column if not exists calendar_feed_token text unique;

-- Users may edit profile details through the app, but feed credentials change only through RPCs.
revoke update on public.profiles from public, anon, authenticated;
grant update (full_name, university, course, year_of_study, skills, networking_opt_in)
  on public.profiles to authenticated;

create or replace function private.new_calendar_feed_token()
returns text language sql volatile set search_path = '' as $$
  select encode(extensions.gen_random_bytes(32), 'hex');
$$;
revoke all on function private.new_calendar_feed_token() from public, anon, authenticated;

create or replace function public.my_calendar_feed_token()
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_token text;
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = '28000';
  end if;
  select calendar_feed_token into v_token
    from public.profiles where id = auth.uid() for update;
  if not found then raise exception 'Profile not found'; end if;
  if v_token is null then
    update public.profiles
      set calendar_feed_token = private.new_calendar_feed_token()
      where id = auth.uid()
      returning calendar_feed_token into v_token;
  end if;
  return v_token;
end $$;

create or replace function public.reset_calendar_feed_token()
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_token text;
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = '28000';
  end if;
  update public.profiles
    set calendar_feed_token = private.new_calendar_feed_token()
    where id = auth.uid()
    returning calendar_feed_token into v_token;
  if v_token is null then raise exception 'Profile not found'; end if;
  return v_token;
end $$;

-- A feed token is a bearer credential: callers with the 256-bit token can read only that
-- account's approved tickets for events that are still published.
create or replace function public.user_calendar_events(p_token text)
returns table (
  id uuid, slug text, title text, summary text, starts_at timestamptz, ends_at timestamptz,
  venue text, mode public.event_mode, host_name text
)
language sql stable security definer set search_path = '' as $$
  select e.id, e.slug, e.title, e.summary, e.starts_at, e.ends_at, e.venue, e.mode, h.name
  from public.profiles p
  join public.registrations r on r.user_id = p.id and r.status = 'approved'
  join public.events e on e.id = r.event_id and e.status = 'published'
  join public.hosts h on h.id = e.host_id
  where p.calendar_feed_token = p_token
    and p_token ~ '^[a-f0-9]{64}$'
  order by e.starts_at;
$$;

revoke execute on function public.my_calendar_feed_token() from public, anon;
revoke execute on function public.reset_calendar_feed_token() from public, anon;
revoke execute on function public.user_calendar_events(text) from public;
grant execute on function public.my_calendar_feed_token() to authenticated;
grant execute on function public.reset_calendar_feed_token() to authenticated;
grant execute on function public.user_calendar_events(text) to anon, authenticated;
