-- A named organiser contact and a private questions inbox, Discord links, perks, partners with tiers,
-- partner enquiries from the /partners page, and headline platform numbers.
-- Run after 29_results.sql.

-- ---------- organiser contact, Discord and perks (edited by organisers with the rest of the event) ----------
alter table public.events
  add column if not exists contact_name text check (contact_name is null or char_length(contact_name) <= 80),
  add column if not exists contact_email text check (contact_email is null or (char_length(contact_email) <= 200 and contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  add column if not exists discord_handle text check (discord_handle is null or char_length(discord_handle) <= 60),
  add column if not exists discord_invite text check (discord_invite is null or (char_length(discord_invite) <= 200 and discord_invite ~* '^https://(www\.)?(discord\.gg|discord\.com)/[^\s]+$')),
  add column if not exists perks jsonb not null default '[]';
alter table public.events drop constraint if exists events_perks_shape;
alter table public.events add constraint events_perks_shape
  check (jsonb_typeof(perks) = 'array' and jsonb_array_length(perks) <= 12 and pg_column_size(perks) <= 8000);

-- ---------- questions to the organiser ----------
create table if not exists public.event_questions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  question text not null check (char_length(question) between 5 and 1000),
  answer text check (answer is null or char_length(answer) <= 2000),
  answered_by uuid references public.profiles(id) on delete set null,
  answered_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists event_questions_event on public.event_questions (event_id, created_at desc);
create index if not exists event_questions_user on public.event_questions (user_id, created_at desc);
alter table public.event_questions enable row level security;
revoke all on public.event_questions from anon, authenticated;
grant select on public.event_questions to authenticated;
drop policy if exists "people see their own questions and organisers see all" on public.event_questions;
create policy "people see their own questions and organisers see all" on public.event_questions
  for select to authenticated using (user_id = auth.uid() or public.can_manage_event(event_id));

create or replace function public.ask_event_question(p_event uuid, p_question text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_text text := btrim(coalesce(p_question, ''));
begin
  if auth.uid() is null then raise exception 'Sign in to ask the organiser a question' using errcode = '28000'; end if;
  if not exists (select 1 from public.events where id = p_event and status = 'published') then raise exception 'Event not found'; end if;
  if char_length(v_text) < 5 then raise exception 'Write a little more so the organiser can help'; end if;
  if char_length(v_text) > 1000 then raise exception 'Keep your question under 1,000 characters'; end if;
  if (select count(*) from public.event_questions where user_id = auth.uid() and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'You have sent a lot of questions. Try again in an hour.';
  end if;
  if (select count(*) from public.event_questions where user_id = auth.uid() and event_id = p_event and answered_at is null) >= 10 then
    raise exception 'Wait for the organiser to answer your earlier questions first';
  end if;
  insert into public.event_questions (event_id, user_id, question) values (p_event, auth.uid(), v_text) returning id into v_id;
  return v_id;
end $$;

-- Organisers: the inbox, with who asked.
create or replace function public.event_question_inbox(p_event uuid)
returns table (id uuid, user_id uuid, full_name text, email text, question text, answer text, answered_at timestamptz, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query select q.id, q.user_id, p.full_name, p.email, q.question, q.answer, q.answered_at, q.created_at
    from public.event_questions q join public.profiles p on p.id = q.user_id
    where q.event_id = p_event order by (q.answered_at is null) desc, q.created_at desc;
end $$;

-- Answer (or edit an answer). The person who asked is emailed the first time it is answered.
create or replace function public.answer_event_question(p_question uuid, p_answer text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_q public.event_questions; v_text text := btrim(coalesce(p_answer, '')); v_event public.events; v_to public.profiles;
begin
  select * into v_q from public.event_questions where id = p_question for update;
  if v_q.id is null or not public.can_manage_event(v_q.event_id) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if char_length(v_text) < 1 then raise exception 'Write an answer first'; end if;
  if char_length(v_text) > 2000 then raise exception 'Keep the answer under 2,000 characters'; end if;
  update public.event_questions set answer = v_text, answered_by = auth.uid(), answered_at = coalesce(answered_at, now()) where id = p_question;
  if v_q.answered_at is null then
    select * into v_event from public.events where id = v_q.event_id;
    select * into v_to from public.profiles where id = v_q.user_id;
    if coalesce(v_to.email, '') <> '' then
      insert into public.email_outbox (event_id, recipient_email, message_type, payload)
      values (v_event.id, v_to.email, 'question_answered', jsonb_build_object(
        'event_title', v_event.title, 'event_slug', v_event.slug, 'recipient_name', v_to.full_name,
        'question', left(v_q.question, 1000), 'answer', v_text,
        'contact_name', coalesce(nullif(v_event.contact_name, ''), 'The organiser')));
    end if;
  end if;
end $$;

-- Organisers link a team to its own Discord (or other https) channel.
create or replace function public.set_team_channel(p_team uuid, p_url text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_event uuid; v_url text := nullif(btrim(coalesce(p_url, '')), '');
begin
  select event_id into v_event from public.teams where id = p_team;
  if v_event is null or not public.can_manage_event(v_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if v_url is not null and (v_url !~* '^https://[^\s]+$' or char_length(v_url) > 300) then raise exception 'Use a full https:// link'; end if;
  update public.teams set channel_url = v_url where id = p_team;
end $$;

-- Organisers: channel links for every team (the teams list does not include them).
create or replace function public.event_team_channels(p_event uuid)
returns table (team_id uuid, channel_url text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query select t.id, t.channel_url from public.teams t where t.event_id = p_event;
end $$;

-- ---------- partners ----------
create table if not exists public.partners (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  website text check (website is null or (website ~* '^https://[^\s]+$' and char_length(website) <= 300)),
  about text not null default '' check (char_length(about) <= 400),
  logo_path text check (logo_path is null or char_length(logo_path) <= 300),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.partners enable row level security;
revoke all on public.partners from anon, authenticated;
grant select on public.partners to anon, authenticated;
grant insert, update, delete on public.partners to authenticated;

-- Anyone who organises events (for a host, or their own independent event) can add partners;
-- only the person who added one, or an admin, can change it.
create or replace function public.can_add_partners()
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (public.is_admin()
    or exists (select 1 from public.members where user_id = auth.uid() and role in ('organiser','student_organiser'))
    or exists (select 1 from public.events where created_by = auth.uid()));
$$;
create or replace function public.can_edit_partner(p_partner uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (public.is_admin() or exists (
    select 1 from public.partners where id = p_partner and created_by = auth.uid()));
$$;

drop policy if exists "partners are public" on public.partners;
create policy "partners are public" on public.partners for select using (true);
drop policy if exists "organisers add partners" on public.partners;
create policy "organisers add partners" on public.partners for insert to authenticated
  with check (public.can_add_partners() and created_by = auth.uid());
drop policy if exists "owners edit partners" on public.partners;
create policy "owners edit partners" on public.partners for update to authenticated
  using (public.can_edit_partner(id)) with check (public.can_edit_partner(id));
drop policy if exists "owners delete partners" on public.partners;
create policy "owners delete partners" on public.partners for delete to authenticated using (public.can_edit_partner(id));

create table if not exists public.event_partners (
  event_id uuid not null references public.events(id) on delete cascade,
  partner_id uuid not null references public.partners(id) on delete cascade,
  tier text not null default 'community' check (tier in ('headline','gold','silver','community','guest')),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  primary key (event_id, partner_id)
);
create index if not exists event_partners_partner on public.event_partners (partner_id);
alter table public.event_partners enable row level security;
revoke all on public.event_partners from anon, authenticated;
grant select on public.event_partners to anon, authenticated;
grant insert, update, delete on public.event_partners to authenticated;
drop policy if exists "event partners follow the event" on public.event_partners;
create policy "event partners follow the event" on public.event_partners for select
  using (exists (select 1 from public.events e where e.id = event_id and e.status = 'published') or public.can_manage_event(event_id));
drop policy if exists "organisers manage event partners" on public.event_partners;
create policy "organisers manage event partners" on public.event_partners for all to authenticated
  using (public.can_manage_event(event_id)) with check (public.can_manage_event(event_id));

alter table public.event_tracks add column if not exists partner_id uuid references public.partners(id) on delete set null;

-- Partner logos live at partners/<partner id>/<file> in the event-media bucket.
drop policy if exists "partner owners upload logos" on storage.objects;
create policy "partner owners upload logos" on storage.objects for insert to authenticated with check (
  bucket_id = 'event-media' and (storage.foldername(name))[1] = 'partners'
  and public.can_edit_partner(public.try_uuid((storage.foldername(name))[2])));
drop policy if exists "partner owners replace logos" on storage.objects;
create policy "partner owners replace logos" on storage.objects for update to authenticated using (
  bucket_id = 'event-media' and (storage.foldername(name))[1] = 'partners'
  and public.can_edit_partner(public.try_uuid((storage.foldername(name))[2])));
drop policy if exists "partner owners delete logos" on storage.objects;
create policy "partner owners delete logos" on storage.objects for delete to authenticated using (
  bucket_id = 'event-media' and (storage.foldername(name))[1] = 'partners'
  and public.can_edit_partner(public.try_uuid((storage.foldername(name))[2])));

-- Public: partners who have backed at least one published event, for the /partners page.
create or replace function public.public_past_partners()
returns table (id uuid, name text, website text, logo_path text, event_count bigint)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.website, p.logo_path, count(distinct ep.event_id)
  from public.partners p
  join public.event_partners ep on ep.partner_id = p.id
  join public.events e on e.id = ep.event_id and e.status = 'published'
  group by p.id order by count(distinct ep.event_id) desc, p.name;
$$;

-- ---------- partner enquiries (from the public /partners page) ----------
create table if not exists public.partner_enquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 100),
  email text not null check (char_length(email) <= 200 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  organisation text not null check (char_length(organisation) between 2 and 120),
  interest text not null check (interest in ('sponsor','workshop','challenge','hiring','other')),
  message text not null check (char_length(message) between 10 and 2000),
  handled_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists partner_enquiries_created on public.partner_enquiries (created_at desc);
alter table public.partner_enquiries enable row level security;
revoke all on public.partner_enquiries from anon, authenticated;

create or replace function public.submit_partner_enquiry(p_name text, p_email text, p_organisation text, p_interest text, p_message text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_name text := btrim(coalesce(p_name, '')); v_email text := lower(btrim(coalesce(p_email, '')));
  v_org text := btrim(coalesce(p_organisation, '')); v_msg text := btrim(coalesce(p_message, ''));
  v_to text;
begin
  if char_length(v_name) < 2 or char_length(v_name) > 100 then raise exception 'Enter your name'; end if;
  if v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_email) > 200 then raise exception 'Enter a valid email address'; end if;
  if char_length(v_org) < 2 or char_length(v_org) > 120 then raise exception 'Enter your organisation'; end if;
  if p_interest not in ('sponsor','workshop','challenge','hiring','other') then raise exception 'Choose what you are interested in'; end if;
  if char_length(v_msg) < 10 or char_length(v_msg) > 2000 then raise exception 'Write a short message (10 to 2,000 characters)'; end if;
  if (select count(*) from public.partner_enquiries where email = v_email and created_at > now() - interval '1 day') >= 3
     or (select count(*) from public.partner_enquiries where created_at > now() - interval '1 hour') >= 30 then
    raise exception 'We have received a lot of enquiries. Please try again later or email us directly.';
  end if;
  insert into public.partner_enquiries (name, email, organisation, interest, message) values (v_name, v_email, v_org, p_interest, v_msg);
  select value into v_to from private.app_secrets where name = 'partner_enquiry_email';
  if coalesce(v_to, '') <> '' then
    insert into public.email_outbox (recipient_email, message_type, payload)
    values (v_to, 'partner_enquiry', jsonb_build_object('name', v_name, 'email', v_email, 'organisation', v_org,
      'interest', p_interest, 'message', v_msg));
  end if;
end $$;

create or replace function public.partner_enquiry_list()
returns setof public.partner_enquiries language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query select * from public.partner_enquiries order by (handled_at is null) desc, created_at desc limit 500;
end $$;

create or replace function public.mark_partner_enquiry(p_id uuid, p_handled boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  update public.partner_enquiries set handled_at = case when p_handled then now() end where id = p_id;
end $$;

-- ---------- headline numbers for the /partners page ----------
create or replace function public.public_platform_stats()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'events', (select count(*) from public.events where status = 'published'),
    'hackathons', (select count(*) from public.events where status = 'published' and type::text in ('hackathon','competition')),
    'tickets', (select count(*) from public.registrations r join public.events e on e.id = r.event_id
                where e.status = 'published' and r.status = 'approved'),
    'attended', (select count(*) from public.registrations where checked_in_at is not null),
    'projects', (select count(*) from public.team_submissions where status = 'submitted'),
    'partners', (select count(distinct partner_id) from public.event_partners ep join public.events e on e.id = ep.event_id and e.status = 'published')
  );
$$;

revoke execute on function public.ask_event_question(uuid, text) from public, anon;
revoke execute on function public.event_question_inbox(uuid) from public, anon;
revoke execute on function public.answer_event_question(uuid, text) from public, anon;
revoke execute on function public.set_team_channel(uuid, text) from public, anon;
revoke execute on function public.event_team_channels(uuid) from public, anon;
revoke execute on function public.partner_enquiry_list() from public, anon;
revoke execute on function public.mark_partner_enquiry(uuid, boolean) from public, anon;
revoke execute on function public.can_add_partners() from public, anon;
grant execute on function public.ask_event_question(uuid, text) to authenticated;
grant execute on function public.event_question_inbox(uuid) to authenticated;
grant execute on function public.answer_event_question(uuid, text) to authenticated;
grant execute on function public.set_team_channel(uuid, text) to authenticated;
grant execute on function public.event_team_channels(uuid) to authenticated;
grant execute on function public.partner_enquiry_list() to authenticated;
grant execute on function public.mark_partner_enquiry(uuid, boolean) to authenticated;
grant execute on function public.can_add_partners() to authenticated;
-- can_edit_partner is used inside policies that anonymous visitors evaluate, so it stays callable by everyone.
grant execute on function public.can_edit_partner(uuid) to anon, authenticated;
grant execute on function public.submit_partner_enquiry(text, text, text, text, text) to anon, authenticated;
grant execute on function public.public_past_partners() to anon, authenticated;
grant execute on function public.public_platform_stats() to anon, authenticated;
