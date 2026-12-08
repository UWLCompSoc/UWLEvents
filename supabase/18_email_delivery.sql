-- Transactional mail queue for Microsoft Graph delivery. Addresses and message content
-- are only available to the server-side mail Worker.

alter table public.profiles add column event_email_opt_in boolean not null default false;

create table public.email_outbox (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references public.events(id) on delete set null,
  recipient_email text not null check (position('@' in recipient_email) > 1),
  message_type text not null check (message_type in ('registration_status','event_announcement')),
  payload jsonb not null check (jsonb_typeof(payload)='object'),
  status text not null default 'queued' check (status in ('queued','sending','sent','failed','cancelled')),
  attempts integer not null default 0 check (attempts >= 0),
  claimed_at timestamptz,
  next_attempt_at timestamptz not null default now(),
  last_error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index email_outbox_ready_idx on public.email_outbox(next_attempt_at,created_at) where status='queued';
create index email_outbox_event_idx on public.email_outbox(event_id,created_at desc);
alter table public.email_outbox enable row level security;
revoke all on public.email_outbox from anon,authenticated;
revoke all on public.email_outbox from service_role;

create or replace function private.enqueue_registration_email()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_email text;
  v_name text;
  v_event public.events;
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then return new; end if;
  if new.status not in ('pending','approved','waitlist','declined','cancelled') then return new; end if;
  select p.email,p.full_name into v_email,v_name from public.profiles p where p.id=new.user_id;
  select * into v_event from public.events where id=new.event_id;
  if coalesce(v_email,'') = '' or v_event.id is null then return new; end if;

  insert into public.email_outbox(event_id,recipient_email,message_type,payload)
  values (new.event_id,v_email,'registration_status',jsonb_build_object(
    'event_title',v_event.title,'event_slug',v_event.slug,'event_starts_at',v_event.starts_at,
    'event_venue',v_event.venue,'event_mode',v_event.mode,'recipient_name',v_name,
    'status',new.status::text
  ));
  return new;
end $$;
create trigger registrations_email_outbox
  after insert or update of status on public.registrations
  for each row execute function private.enqueue_registration_email();

create or replace function private.enqueue_announcement_email()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_event public.events;
begin
  select * into v_event from public.events where id=new.event_id;
  if v_event.id is null then return new; end if;

  insert into public.email_outbox(event_id,recipient_email,message_type,payload)
  select new.event_id,p.email,'event_announcement',jsonb_build_object(
    'event_title',v_event.title,'event_slug',v_event.slug,'recipient_name',p.full_name,'body',new.body
  )
  from public.registrations r
  join public.profiles p on p.id=r.user_id
  where r.event_id=new.event_id and p.email is not null and p.email <> ''
    and p.event_email_opt_in
    and case new.audience
      when 'confirmed' then r.status='approved'
      when 'waitlist' then r.status='waitlist'
      else r.status in ('pending','approved','waitlist')
    end;
  return new;
end $$;
create trigger announcements_email_outbox
  after insert on public.announcements
  for each row execute function private.enqueue_announcement_email();

create or replace function private.cancel_opted_out_announcement_email()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.event_email_opt_in and not new.event_email_opt_in then
    update public.email_outbox set status='cancelled',last_error='Recipient opted out',claimed_at=null
      where recipient_email=old.email and message_type='event_announcement' and status='queued';
  end if;
  return new;
end $$;
create trigger profiles_cancel_announcement_mail
  after update of event_email_opt_in on public.profiles
  for each row execute function private.cancel_opted_out_announcement_email();

create or replace function public.claim_email_batch(p_limit integer default 10,p_daily_limit integer default 1000)
returns table(id uuid,recipient_email text,message_type text,payload jsonb,attempts integer)
language plpgsql security definer set search_path = '' as $$
declare
  v_remaining integer;
begin
  if coalesce(auth.role(),'') <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(18062417);
  update public.email_outbox set status='queued',claimed_at=null
    where status='sending' and claimed_at < now()-interval '15 minutes';
  select greatest(0,least(least(coalesce(p_limit,10),10),least(coalesce(p_daily_limit,1000),1000)
    - (select count(*)::integer from public.email_outbox where
      (status='sent' and sent_at >= date_trunc('day',now())) or
      (status='sending' and claimed_at >= date_trunc('day',now())))))
    into v_remaining;
  return query
    with ready as (
      select q.id from public.email_outbox q
      where q.status='queued' and q.next_attempt_at <= now()
      order by q.created_at for update skip locked limit v_remaining
    ), claimed as (
      update public.email_outbox q set status='sending',claimed_at=now(),attempts=q.attempts+1,last_error=null
      from ready where q.id=ready.id
      returning q.id,q.recipient_email,q.message_type,q.payload,q.attempts
    ) select * from claimed;
end $$;

create or replace function public.complete_email(p_id uuid,p_success boolean,p_error text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(auth.role(),'') <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  update public.email_outbox set
    status=case when p_success then 'sent' when attempts >= 5 then 'failed' else 'queued' end,
    claimed_at=null,
    sent_at=case when p_success then now() else sent_at end,
    next_attempt_at=case when p_success then next_attempt_at else now() + make_interval(mins => least(60,power(2,greatest(attempts,1))::integer)) end,
    last_error=case when p_success then null else left(coalesce(p_error,'Delivery failed'),500) end
  where id=p_id and status='sending';
end $$;

create or replace function public.event_email_usage(p_event uuid)
returns table(sent_today integer,queued integer,failed integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'You cannot manage this event'; end if;
  return query select
    count(*) filter(where q.status='sent' and q.sent_at >= date_trunc('day',now()))::integer,
    count(*) filter(where q.status in ('queued','sending'))::integer,
    count(*) filter(where q.status='failed')::integer
  from public.email_outbox q where q.event_id=p_event;
end $$;

revoke all on function public.claim_email_batch(integer,integer),public.complete_email(uuid,boolean,text),public.event_email_usage(uuid) from public,anon,authenticated;
grant execute on function public.claim_email_batch(integer,integer),public.complete_email(uuid,boolean,text) to service_role;
grant execute on function public.event_email_usage(uuid) to authenticated;
