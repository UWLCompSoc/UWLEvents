-- "Propose an event": any signed-in person suggests an event idea, optionally to a school or society.
-- Admins see every proposal; organisers of the chosen host see the ones sent to them. A reviewer can
-- accept (then start a draft event from it in Studio) or decline with a note. The proposer sees the outcome.
-- Run after 34_quests_and_mentors.sql.

create table if not exists public.event_proposals (
  id uuid primary key default gen_random_uuid(),
  proposed_by uuid not null references public.profiles(id) on delete cascade,
  host_id uuid references public.hosts(id) on delete set null,
  title text not null check (char_length(btrim(title)) between 3 and 120),
  type public.event_type not null,
  summary text not null check (char_length(btrim(summary)) between 10 and 1500),
  preferred_when text not null default '' check (char_length(preferred_when) <= 120),
  will_help boolean not null default false,
  status text not null default 'new' check (status in ('new', 'accepted', 'declined')),
  reviewer_note text not null default '' check (char_length(reviewer_note) <= 1000),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  event_id uuid references public.events(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists event_proposals_status on public.event_proposals (status, created_at desc);
create index if not exists event_proposals_mine on public.event_proposals (proposed_by, created_at desc);
alter table public.event_proposals enable row level security;
revoke all on public.event_proposals from anon, authenticated;

create or replace function private.can_review_proposal(p_host uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin() or (p_host is not null and p_host in (select public.my_host_ids()));
$$;

create or replace function public.submit_event_proposal(p_title text, p_type public.event_type, p_summary text,
  p_host uuid default null, p_when text default '', p_will_help boolean default false)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  -- A light limit so the inbox can't be flooded.
  if (select count(*) from public.event_proposals where proposed_by = auth.uid() and created_at > now() - interval '1 day') >= 3 then
    raise exception 'You can send up to three ideas a day. Try again tomorrow.';
  end if;
  if p_host is not null and not exists (select 1 from public.hosts where id = p_host) then raise exception 'Choose a school or society from the list'; end if;
  insert into public.event_proposals (proposed_by, host_id, title, type, summary, preferred_when, will_help)
    values (auth.uid(), p_host, btrim(p_title), p_type, btrim(p_summary), btrim(coalesce(p_when, '')), coalesce(p_will_help, false))
    returning id into v_id;
  return v_id;
end $$;

create or replace function public.my_event_proposals()
returns table (id uuid, title text, type public.event_type, host_name text, status text, reviewer_note text, event_id uuid, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id, p.title, p.type, h.name, p.status, p.reviewer_note, p.event_id, p.created_at
  from public.event_proposals p left join public.hosts h on h.id = p.host_id
  where p.proposed_by = auth.uid() order by p.created_at desc limit 20;
$$;

-- Reviewers see the proposer's name and email so they can follow up.
create or replace function public.review_event_proposals()
returns table (id uuid, title text, type public.event_type, summary text, preferred_when text, will_help boolean,
  host_id uuid, host_name text, proposer_name text, proposer_email text, status text, reviewer_note text,
  event_id uuid, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  return query select p.id, p.title, p.type, p.summary, p.preferred_when, p.will_help, p.host_id, h.name,
      u.full_name, u.email, p.status, p.reviewer_note, p.event_id, p.created_at
    from public.event_proposals p left join public.hosts h on h.id = p.host_id left join public.profiles u on u.id = p.proposed_by
    where private.can_review_proposal(p.host_id)
    order by (p.status = 'new') desc, p.created_at desc limit 200;
end $$;

-- Accept or decline. p_event links the draft event made from an accepted idea.
create or replace function public.decide_event_proposal(p_id uuid, p_status text, p_note text default '', p_event uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_host uuid;
begin
  select host_id into v_host from public.event_proposals where id = p_id;
  if not found or not private.can_review_proposal(v_host) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if p_status not in ('new', 'accepted', 'declined') then raise exception 'Choose accept or decline'; end if;
  if char_length(coalesce(p_note, '')) > 1000 then raise exception 'Note must be 1,000 characters or fewer'; end if;
  if p_event is not null and not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  update public.event_proposals set status = p_status, reviewer_note = btrim(coalesce(p_note, '')),
    reviewed_by = auth.uid(), reviewed_at = now(), event_id = coalesce(p_event, event_id)
    where id = p_id;
end $$;

revoke execute on function private.can_review_proposal(uuid) from public, anon, authenticated;
do $$
declare f text;
begin
  foreach f in array array[
    'submit_event_proposal(text, public.event_type, text, uuid, text, boolean)', 'my_event_proposals()',
    'review_event_proposals()', 'decide_event_proposal(uuid, text, text, uuid)']
  loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
