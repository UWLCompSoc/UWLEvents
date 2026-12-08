-- Open Badges 3.0 attendance credentials. The signing key is held by the server-side Worker.

create table public.badge_credentials (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  credential jsonb not null check (jsonb_typeof(credential)='object'),
  issued_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_by uuid references public.profiles(id) on delete set null,
  unique(event_id,user_id),
  check (credential->>'id' is not null)
);
create index badge_credentials_event_idx on public.badge_credentials(event_id,issued_at desc);
alter table public.badge_credentials enable row level security;
revoke all on public.badge_credentials from anon,authenticated;

create or replace function public.my_open_badges()
returns table(id uuid,event_id uuid,event_title text,issued_at timestamptz,revoked_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select b.id,b.event_id,e.title,b.issued_at,b.revoked_at
  from public.badge_credentials b join public.events e on e.id=b.event_id
  where b.user_id=auth.uid() order by b.issued_at desc
$$;

create or replace function public.event_badges_manage(p_event uuid)
returns table(id uuid,recipient_name text,issued_at timestamptz,revoked_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'You cannot manage this event'; end if;
  return query select b.id,p.full_name,b.issued_at,b.revoked_at
    from public.badge_credentials b join public.profiles p on p.id=b.user_id
    where b.event_id=p_event order by b.issued_at desc;
end $$;

create or replace function public.revoke_event_badge(p_badge uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_event uuid;
begin
  select event_id into v_event from public.badge_credentials where id=p_badge;
  if v_event is null or not public.can_manage_event(v_event) then raise exception 'You cannot manage this credential'; end if;
  update public.badge_credentials set revoked_at=coalesce(revoked_at,now()),revoked_by=auth.uid() where id=p_badge;
end $$;

create or replace function public.revoke_my_open_badge(p_badge uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.badge_credentials set revoked_at=coalesce(revoked_at,now()),revoked_by=auth.uid()
    where id=p_badge and user_id=auth.uid();
  if not found then raise exception 'Credential not found'; end if;
end $$;

revoke all on function public.my_open_badges(),public.event_badges_manage(uuid),public.revoke_event_badge(uuid),public.revoke_my_open_badge(uuid) from public;
grant execute on function public.my_open_badges(),public.revoke_my_open_badge(uuid) to authenticated;
grant execute on function public.event_badges_manage(uuid),public.revoke_event_badge(uuid) to authenticated;
