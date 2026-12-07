-- UWL Events v2: moderated live Q&A, audience polls and public live-screen data.
-- Run after 13_people_choice.sql. All attendee writes are checked RPCs.

create table if not exists public.live_questions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  question text not null check (char_length(question) between 5 and 200),
  anonymous boolean not null default true,
  hidden boolean not null default false,
  answer text not null default '' check (char_length(answer) <= 1000),
  answered_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists live_questions_event on public.live_questions (event_id, hidden, created_at desc);

create table if not exists public.live_question_votes (
  question_id uuid not null references public.live_questions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (question_id, user_id)
);

create table if not exists public.live_polls (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  question text not null check (char_length(question) between 5 and 240),
  options text[] not null check (cardinality(options) between 2 and 6),
  status text not null default 'open' check (status in ('open','closed')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
create unique index if not exists live_polls_one_open_per_event on public.live_polls (event_id) where status = 'open';
create index if not exists live_polls_event on public.live_polls (event_id, created_at desc);

create table if not exists public.live_poll_votes (
  poll_id uuid not null references public.live_polls(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  option_index integer not null check (option_index between 0 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (poll_id, user_id)
);

alter table public.live_questions enable row level security;
alter table public.live_question_votes enable row level security;
alter table public.live_polls enable row level security;
alter table public.live_poll_votes enable row level security;
revoke all on public.live_questions, public.live_question_votes, public.live_polls, public.live_poll_votes from anon, authenticated;

create or replace function public.public_live_questions(p_event uuid)
returns table (
  id uuid, question text, asker_name text, answer text, vote_count integer, my_vote boolean, created_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select q.id, q.question, case when q.anonymous then 'Anonymous' else coalesce(nullif(p.full_name, ''), 'Attendee') end,
    q.answer,
    (select count(*)::int from public.live_question_votes v join public.registrations r
      on r.user_id = v.user_id and r.event_id = p_event and r.status = 'approved' where v.question_id = q.id),
    exists (select 1 from public.live_question_votes own_vote where own_vote.question_id = q.id and own_vote.user_id = auth.uid()),
    q.created_at
  from public.live_questions q join public.profiles p on p.id = q.user_id
  join public.events e on e.id = q.event_id
  where q.event_id = p_event and q.hidden = false and e.status = 'published'
  order by (q.answer <> '') desc,
    (select count(*)::int from public.live_question_votes v join public.registrations r
      on r.user_id = v.user_id and r.event_id = p_event and r.status = 'approved' where v.question_id = q.id) desc,
    q.created_at;
$$;

create or replace function public.ask_live_question(p_event uuid, p_question text, p_anonymous boolean default true)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_question text := btrim(coalesce(p_question, '')); v_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in with a confirmed event ticket to ask a question' using errcode = '28000'; end if;
  if not exists (select 1 from public.events e where e.id = p_event and e.status = 'published' and e.ends_at > now()) then
    raise exception 'Questions are closed for this event';
  end if;
  if public.is_approved_event_attendee(p_event) is not true then
    raise exception 'A confirmed event ticket is needed to ask a question' using errcode = '42501';
  end if;
  if char_length(v_question) < 5 or char_length(v_question) > 200 then
    raise exception 'Question must be between 5 and 200 characters';
  end if;
  insert into public.live_questions (event_id, user_id, question, anonymous)
    values (p_event, auth.uid(), v_question, coalesce(p_anonymous, true)) returning id into v_id;
  return v_id;
end $$;

create or replace function public.set_live_question_vote(p_question uuid, p_vote boolean)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_event uuid; v_hidden boolean; v_count integer;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  select q.event_id, q.hidden into v_event, v_hidden from public.live_questions q where q.id = p_question for update;
  if not found or v_hidden or not exists (select 1 from public.events e where e.id = v_event and e.status = 'published' and e.ends_at > now()) then
    raise exception 'This question is no longer open for votes';
  end if;
  if public.is_approved_event_attendee(v_event) is not true then
    raise exception 'A confirmed event ticket is needed to vote' using errcode = '42501';
  end if;
  if p_vote then
    insert into public.live_question_votes (question_id, user_id) values (p_question, auth.uid()) on conflict do nothing;
  else
    delete from public.live_question_votes where question_id = p_question and user_id = auth.uid();
  end if;
  select count(*)::int into v_count from public.live_question_votes v
    join public.registrations r on r.user_id = v.user_id and r.event_id = v_event and r.status = 'approved'
    where v.question_id = p_question;
  return v_count;
end $$;

create or replace function public.studio_live_questions(p_event uuid)
returns table (id uuid, question text, asker_name text, anonymous boolean, hidden boolean, answer text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query select q.id, q.question,
    case when q.anonymous then 'Anonymous' else coalesce(nullif(p.full_name, ''), 'Attendee') end,
    q.anonymous, q.hidden, q.answer, q.created_at
  from public.live_questions q join public.profiles p on p.id = q.user_id
  where q.event_id = p_event order by q.created_at desc;
end $$;

create or replace function public.moderate_live_question(p_question uuid, p_hidden boolean, p_answer text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare v_event uuid; v_answer text := btrim(coalesce(p_answer, ''));
begin
  select event_id into v_event from public.live_questions where id = p_question for update;
  if not found or not public.can_manage_event(v_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if char_length(v_answer) > 1000 then raise exception 'Answer must be 1,000 characters or fewer'; end if;
  update public.live_questions set hidden = coalesce(p_hidden, false), answer = v_answer,
    answered_by = case when v_answer = '' then null else auth.uid() end, updated_at = now()
    where id = p_question;
end $$;

create or replace function public.public_live_poll(p_event uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with current_poll as (
    select p.* from public.live_polls p join public.events e on e.id = p.event_id
    where p.event_id = p_event and e.status = 'published'
    order by (p.status = 'open') desc, p.created_at desc limit 1
  )
  select jsonb_build_object(
    'id', p.id, 'question', p.question, 'options', p.options, 'status', p.status,
    'results', (select jsonb_agg(counts.votes order by counts.option_index)
      from (select i as option_index, (select count(*)::int from public.live_poll_votes v
        join public.registrations r on r.user_id = v.user_id and r.event_id = p_event and r.status = 'approved'
        where v.poll_id = p.id and v.option_index = i) as votes
        from generate_series(0, cardinality(p.options) - 1) as series(i)) counts),
    'total_votes', (select count(*)::int from public.live_poll_votes v
      join public.registrations r on r.user_id = v.user_id and r.event_id = p_event and r.status = 'approved'
      where v.poll_id = p.id),
    'my_choice', (select v.option_index from public.live_poll_votes v where v.poll_id = p.id and v.user_id = auth.uid())
  ) from current_poll p;
$$;

create or replace function public.create_live_poll(p_event uuid, p_question text, p_options text[])
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_options text[]; v_question text := btrim(coalesce(p_question, '')); v_id uuid;
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  perform 1 from public.events e where e.id = p_event and e.status = 'published' and e.ends_at > now() for update;
  if not found then raise exception 'Polls can only be opened for a published event that has not ended'; end if;
  if char_length(v_question) < 5 or char_length(v_question) > 240 then raise exception 'Poll question must be between 5 and 240 characters'; end if;
  if p_options is null or cardinality(p_options) < 2 or cardinality(p_options) > 6 then raise exception 'Add between two and six answer options'; end if;
  select array_agg(btrim(o) order by n) into v_options from unnest(p_options) with ordinality as option_row(o,n);
  if exists (select 1 from unnest(v_options) o where char_length(o) < 1 or char_length(o) > 80)
     or (select count(distinct lower(o)) from unnest(v_options) o) <> cardinality(v_options) then
    raise exception 'Options must be unique and between 1 and 80 characters';
  end if;
  if exists (select 1 from public.live_polls p where p.event_id = p_event and p.status = 'open') then
    raise exception 'Close the current poll before opening another';
  end if;
  insert into public.live_polls (event_id, question, options, created_by)
    values (p_event, v_question, v_options, auth.uid()) returning id into v_id;
  return v_id;
end $$;

create or replace function public.close_live_poll(p_poll uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_event uuid;
begin
  select event_id into v_event from public.live_polls where id = p_poll for update;
  if not found or not public.can_manage_event(v_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  update public.live_polls set status = 'closed', closed_at = now() where id = p_poll and status = 'open';
end $$;

create or replace function public.cast_live_poll_vote(p_poll uuid, p_option integer)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_poll public.live_polls; v_event public.events; v_total integer;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  select * into v_poll from public.live_polls where id = p_poll for update;
  if not found or v_poll.status <> 'open' then raise exception 'This poll is closed'; end if;
  select * into v_event from public.events where id = v_poll.event_id;
  if v_event.status <> 'published' or v_event.ends_at <= now() then raise exception 'This poll is closed'; end if;
  if public.is_approved_event_attendee(v_poll.event_id) is not true then raise exception 'A confirmed event ticket is needed to vote' using errcode = '42501'; end if;
  if p_option < 0 or p_option >= cardinality(v_poll.options) then raise exception 'Choose one of the poll options'; end if;
  insert into public.live_poll_votes (poll_id, user_id, option_index) values (p_poll, auth.uid(), p_option)
    on conflict (poll_id, user_id) do update set option_index = excluded.option_index, updated_at = now();
  select count(*)::int into v_total from public.live_poll_votes v
    join public.registrations r on r.user_id = v.user_id and r.event_id = v_poll.event_id and r.status = 'approved'
    where v.poll_id = p_poll;
  return v_total;
end $$;

create or replace function public.public_live_announcements(p_event uuid)
returns table (body text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select a.body, a.created_at from public.announcements a join public.events e on e.id = a.event_id
  where a.event_id = p_event and a.audience = 'everyone' and e.status = 'published'
  order by a.created_at desc limit 5;
$$;

revoke execute on function public.public_live_questions(uuid) from public;
revoke execute on function public.ask_live_question(uuid, text, boolean) from public, anon;
revoke execute on function public.set_live_question_vote(uuid, boolean) from public, anon;
revoke execute on function public.studio_live_questions(uuid) from public, anon;
revoke execute on function public.moderate_live_question(uuid, boolean, text) from public, anon;
revoke execute on function public.public_live_poll(uuid) from public;
revoke execute on function public.create_live_poll(uuid, text, text[]) from public, anon;
revoke execute on function public.close_live_poll(uuid) from public, anon;
revoke execute on function public.cast_live_poll_vote(uuid, integer) from public, anon;
revoke execute on function public.public_live_announcements(uuid) from public;
grant execute on function public.public_live_questions(uuid) to anon, authenticated;
grant execute on function public.ask_live_question(uuid, text, boolean) to authenticated;
grant execute on function public.set_live_question_vote(uuid, boolean) to authenticated;
grant execute on function public.studio_live_questions(uuid) to authenticated;
grant execute on function public.moderate_live_question(uuid, boolean, text) to authenticated;
grant execute on function public.public_live_poll(uuid) to anon, authenticated;
grant execute on function public.create_live_poll(uuid, text, text[]) to authenticated;
grant execute on function public.close_live_poll(uuid) to authenticated;
grant execute on function public.cast_live_poll_vote(uuid, integer) to authenticated;
grant execute on function public.public_live_announcements(uuid) to anon, authenticated;
