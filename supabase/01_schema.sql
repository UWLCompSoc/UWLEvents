-- UWL Events v1: tables
-- Run the files in this folder in order (01, 02, 03 ...) in the Supabase SQL editor, on a fresh project.

create extension if not exists pgcrypto with schema extensions;

-- Things the API must never expose (the ticket signing secret, internal helpers).
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------- types ----------
create type public.event_type   as enum ('hackathon','workshop','bootcamp','talk','careers','competition','social');
create type public.event_mode   as enum ('in_person','online','hybrid');
create type public.event_status as enum ('draft','pending_review','published','cancelled');
create type public.reg_status   as enum ('pending','approved','waitlist','declined','cancelled');
create type public.member_role  as enum ('admin','organiser','student_organiser','checkin','judge');
create type public.host_kind    as enum ('school','society','service');
create type public.ann_audience as enum ('everyone','confirmed','waitlist');

-- ---------- secrets ----------
create table private.app_secrets (
  name  text primary key,
  value text not null
);
insert into private.app_secrets (name, value)
values ('ticket_signing_key', encode(extensions.gen_random_bytes(32), 'hex'));

-- Ticket codes are made on the server only: EVT- plus 8 characters from an alphabet with no look-alikes (0/O, 1/I).
create or replace function private.new_ticket_code()
returns text language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  b bytea := extensions.gen_random_bytes(8);
  out text := 'EVT-';
begin
  for i in 0..7 loop
    out := out || substr(alphabet, (get_byte(b, i) % 32) + 1, 1);
  end loop;
  return out;
end $$;

create or replace function private.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

-- ---------- hosts: schools, societies and services that run events ----------
create table public.hosts (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  kind       public.host_kind not null,
  created_at timestamptz not null default now()
);

-- ---------- profiles: one per signed-in person ----------
create table public.profiles (
  id                uuid primary key references auth.users(id) on delete cascade,
  email             text,
  full_name         text not null default '' check (char_length(full_name) <= 100),
  university        text not null default '' check (char_length(university) <= 120),
  course            text not null default '' check (char_length(course) <= 120),
  year_of_study     text not null default '' check (char_length(year_of_study) <= 40),
  skills            text[] not null default '{}',
  is_uwl            boolean not null default false,   -- set from a verified @uwl.ac.uk address, never by the user
  networking_opt_in boolean not null default false,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();

-- ---------- events ----------
-- There is deliberately no price column: every UWL event is free.
create table public.events (
  id                  uuid primary key default gen_random_uuid(),
  slug                text not null unique,
  title               text not null check (char_length(title) between 3 and 120),
  summary             text not null default '' check (char_length(summary) <= 200),
  about               text not null default '' check (char_length(about) <= 8000),
  type                public.event_type not null,
  host_id             uuid not null references public.hosts(id),
  cohost_id           uuid references public.hosts(id),
  starts_at           timestamptz not null,
  ends_at             timestamptz not null,
  venue               text not null default '' check (char_length(venue) <= 200),
  mode                public.event_mode not null default 'in_person',
  capacity            integer not null check (capacity between 1 and 20000),
  requires_approval   boolean not null default false,
  auto_approve_uwl    boolean not null default false,  -- UWL students skip the approval queue
  status              public.event_status not null default 'draft',
  review_note         text,                             -- note from the events team when they ask for changes
  banner_path         text,
  logo_path           text,
  agenda              jsonb not null default '[]',      -- [{ "time": "10:00", "title": "Opening talk" }]
  speakers            jsonb not null default '[]',      -- [{ "name": "...", "role": "..." }]
  skills              text[] not null default '{}',
  -- Competition settings, set by the organiser of each hackathon or competition.
  max_team_size       integer check (max_team_size between 1 and 20),
  submission_deadline timestamptz,
  created_by          uuid references public.profiles(id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint events_time_order check (ends_at > starts_at),
  constraint events_deadline_in_event check (submission_deadline is null or submission_deadline <= ends_at),
  constraint events_agenda_array check (jsonb_typeof(agenda) = 'array'),
  constraint events_speakers_array check (jsonb_typeof(speakers) = 'array')
);
create index events_status_start on public.events (status, starts_at);
create index events_host on public.events (host_id);
create trigger events_touch before update on public.events
  for each row execute function private.touch_updated_at();

-- Checkpoints and judging criteria are defined per event by its organiser.
create table public.event_checkpoints (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references public.events(id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 80),
  description text not null default '' check (char_length(description) <= 400),
  due_at      timestamptz not null,
  position    integer not null default 0,
  created_at  timestamptz not null default now()
);
create index event_checkpoints_event on public.event_checkpoints (event_id, position);

create table public.judging_criteria (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references public.events(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 60),
  description text not null default '' check (char_length(description) <= 300),
  weight      numeric(5,2) not null check (weight > 0 and weight <= 100),
  position    integer not null default 0,
  created_at  timestamptz not null default now()
);
create index judging_criteria_event on public.judging_criteria (event_id, position);

-- ---------- registrations (tickets) ----------
-- Rows are only written through the functions in 02_functions.sql, which enforce capacity and the waitlist.
create table public.registrations (
  id              uuid primary key default gen_random_uuid(),
  event_id        uuid not null references public.events(id) on delete cascade,
  user_id         uuid not null references public.profiles(id) on delete cascade,
  status          public.reg_status not null,
  ticket_code     text not null unique default private.new_ticket_code(),
  needs           text not null default '' check (char_length(needs) <= 300),
  partner_consent boolean not null default false,
  source          text not null default 'uwl' check (source in ('uwl','luma')),
  checked_in_at   timestamptz,
  checked_in_by   uuid references public.profiles(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (event_id, user_id)
);
create index registrations_event_status on public.registrations (event_id, status, created_at);
create index registrations_user on public.registrations (user_id);
create trigger registrations_touch before update on public.registrations
  for each row execute function private.touch_updated_at();

-- ---------- announcements ----------
create table public.announcements (
  id         uuid primary key default gen_random_uuid(),
  event_id   uuid not null references public.events(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 2000),
  audience   public.ann_audience not null default 'everyone',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index announcements_event on public.announcements (event_id, created_at desc);

-- ---------- people who run things ----------
-- Roles come from this table, never from email patterns.
-- admin: everything. organiser: staff, scoped to a host (or one event). student_organiser: society
-- committee, scoped to a host, cannot publish without approval. checkin / judge: scoped to one event.
create table public.members (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  role       public.member_role not null,
  host_id    uuid references public.hosts(id) on delete cascade,
  event_id   uuid references public.events(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint members_scope check (
    (role = 'admin' and host_id is null and event_id is null) or
    (role in ('organiser','student_organiser') and (host_id is not null or event_id is not null)) or
    (role in ('checkin','judge') and event_id is not null)
  ),
  constraint members_unique unique nulls not distinct (user_id, role, host_id, event_id)
);
create index members_user on public.members (user_id);

-- Invitations for people who have not signed in yet. They become members on their first verified sign-in.
create table public.member_invites (
  id          uuid primary key default gen_random_uuid(),
  email       text not null check (email = lower(email) and position('@' in email) > 1),
  role        public.member_role not null,
  host_id     uuid references public.hosts(id) on delete cascade,
  event_id    uuid references public.events(id) on delete cascade,
  created_by  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  accepted_at timestamptz,
  constraint invites_unique unique nulls not distinct (email, role, host_id, event_id)
);

-- ---------- follows ----------
create table public.follows (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  host_id    uuid not null references public.hosts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, host_id)
);
