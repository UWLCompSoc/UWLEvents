-- 45: profiles everyone fills in, judges on show, and judges seeing who is in each team.
--
-- 1. Profiles gain "what you do" (headline) and links (LinkedIn, GitHub, website, X or Instagram), each
--    checked for https and the right domain. Judges (and lecturers who judge) add a title, organisation,
--    a short bio and "Show me as a judge on the HackUWL site" (on by default).
-- 2. New sign-ins with GitHub get their GitHub link filled in; existing GitHub accounts are backfilled.
-- 3. members.hidden_from_site lets an organiser hide a judge or lecturer from the public list.
-- 4. public_event_judges: the public "Meet the judges" list. Name, title, organisation, bio, photo and
--    links only, never email addresses.
-- 5. Teammates (my_team_state) and judges (judge_event_submissions, and organisers' event_submissions)
--    see each member's name, photo, "what you do" and links.
-- 6. event_studio_people says whether each judge or lecturer is shown on the site.
-- Run after 44_leaderboard_phases_and_submissions.sql. Safe to run more than once. No tables are dropped.

-- ---------- 1. profile fields ----------
alter table public.profiles add column if not exists headline text not null default '';
alter table public.profiles add column if not exists linkedin_url text not null default '';
alter table public.profiles add column if not exists github_url text not null default '';
alter table public.profiles add column if not exists website_url text not null default '';
alter table public.profiles add column if not exists social_url text not null default '';
alter table public.profiles add column if not exists job_title text not null default '';
alter table public.profiles add column if not exists organisation text not null default '';
alter table public.profiles add column if not exists bio text not null default '';
alter table public.profiles add column if not exists show_as_judge boolean not null default true;

alter table public.profiles drop constraint if exists profiles_headline_check;
alter table public.profiles add constraint profiles_headline_check check (char_length(headline) <= 80);
alter table public.profiles drop constraint if exists profiles_linkedin_check;
alter table public.profiles add constraint profiles_linkedin_check check (
  linkedin_url = '' or (char_length(linkedin_url) <= 200 and linkedin_url ~* '^https://([a-z0-9-]+\.)?linkedin\.com/[^[:space:]]+$'));
alter table public.profiles drop constraint if exists profiles_github_check;
alter table public.profiles add constraint profiles_github_check check (
  github_url = '' or (char_length(github_url) <= 200 and github_url ~* '^https://(www\.)?github\.com/[a-z0-9_.-]+/?$'));
alter table public.profiles drop constraint if exists profiles_website_check;
alter table public.profiles add constraint profiles_website_check check (
  website_url = '' or (char_length(website_url) <= 200 and website_url ~* '^https://[^[:space:]/]+\.[^[:space:]]+$'));
alter table public.profiles drop constraint if exists profiles_social_check;
alter table public.profiles add constraint profiles_social_check check (
  social_url = '' or (char_length(social_url) <= 200 and social_url ~* '^https://(www\.)?(x|twitter|instagram)\.com/[a-z0-9_.]+/?$'));
alter table public.profiles drop constraint if exists profiles_judge_fields_check;
alter table public.profiles add constraint profiles_judge_fields_check check (
  char_length(job_title) <= 80 and char_length(organisation) <= 100 and char_length(bio) <= 200);

grant update (headline, linkedin_url, github_url, website_url, social_url, job_title, organisation, bio, show_as_judge)
  on public.profiles to authenticated;

-- ---------- 2. GitHub sign-ins fill in the GitHub link ----------
create or replace function private.github_url_from(p_app jsonb, p_user jsonb)
returns text language sql immutable set search_path = '' as $$
  select case
    when coalesce(p_app->>'provider', '') = 'github'
      and coalesce(p_user->>'user_name', p_user->>'preferred_username', '') ~ '^[A-Za-z0-9-]{1,39}$'
    then 'https://github.com/' || coalesce(p_user->>'user_name', p_user->>'preferred_username')
    else '' end;
$$;
revoke execute on function private.github_url_from(jsonb, jsonb) from public, anon, authenticated;

-- Same as 02, plus the GitHub link.
create or replace function private.handle_auth_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_email    text := lower(new.email);
  v_verified boolean := new.email_confirmed_at is not null;
  v_uwl      boolean := v_verified and v_email ~ '@([a-z0-9-]+\.)*uwl\.ac\.uk$';
  v_github   text := private.github_url_from(new.raw_app_meta_data, new.raw_user_meta_data);
begin
  insert into public.profiles (id, email, full_name, is_uwl, university, github_url)
  values (
    new.id,
    v_email,
    left(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''), 100),
    v_uwl,
    case when v_uwl then 'University of West London' else '' end,
    v_github
  )
  on conflict (id) do update
    set email  = excluded.email,
        is_uwl = excluded.is_uwl,
        university = case when public.profiles.university = '' then excluded.university else public.profiles.university end,
        github_url = case when public.profiles.github_url = '' then excluded.github_url else public.profiles.github_url end;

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

update public.profiles p set github_url = private.github_url_from(u.raw_app_meta_data, u.raw_user_meta_data)
  from auth.users u
  where u.id = p.id and p.github_url = '' and private.github_url_from(u.raw_app_meta_data, u.raw_user_meta_data) <> '';

-- ---------- 3. organisers can hide a judge from the site ----------
alter table public.members add column if not exists hidden_from_site boolean not null default false;

create or replace function public.set_member_on_site(p_event uuid, p_member uuid, p_shown boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  update public.members set hidden_from_site = not coalesce(p_shown, true)
    where id = p_member and event_id = p_event and role in ('judge', 'lecturer');
  if not found then raise exception 'Not found'; end if;
end $$;
revoke execute on function public.set_member_on_site(uuid, uuid, boolean) from public, anon;
grant execute on function public.set_member_on_site(uuid, uuid, boolean) to authenticated;

-- ---------- 4. the public judges list ----------
-- A judge appears when they ticked "Show me", gave a name, title and organisation, and no organiser hid them.
-- role is 'lecturer' for a lecturer who also judges (the site then says "Judges and mentors"); lecturers who
-- don't judge are not listed.
create or replace function public.public_event_judges(p_event uuid)
returns table (
  full_name text, job_title text, organisation text, bio text, avatar_path text,
  linkedin_url text, github_url text, website_url text, social_url text, role text
)
language sql stable security definer set search_path = '' as $$
  select p.full_name, p.job_title, p.organisation, p.bio, p.avatar_path,
    p.linkedin_url, p.github_url, p.website_url, p.social_url,
    case when bool_or(m.role = 'lecturer') then 'lecturer' else 'judge' end
  from public.members m
  join public.profiles p on p.id = m.user_id
  join public.events e on e.id = m.event_id and e.status = 'published'
  where m.event_id = p_event and m.role in ('judge', 'lecturer')
    and p.show_as_judge and btrim(p.full_name) <> '' and btrim(p.job_title) <> '' and btrim(p.organisation) <> ''
  group by p.id
  having bool_or(m.role = 'judge') and not bool_or(m.hidden_from_site)
  order by case when bool_or(m.role = 'lecturer') then 1 else 0 end, p.full_name;
$$;
revoke execute on function public.public_event_judges(uuid) from public;
grant execute on function public.public_event_judges(uuid) to anon, authenticated;

-- ---------- 5. who is in a team ----------
-- One member as teammates and judges see them: no email address.
create or replace function private.member_card(p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('user_id', p.id, 'full_name', p.full_name, 'headline', p.headline, 'avatar_path', p.avatar_path,
    'linkedin_url', p.linkedin_url, 'github_url', p.github_url, 'website_url', p.website_url, 'social_url', p.social_url)
  from public.profiles p where p.id = p_user;
$$;
revoke execute on function private.member_card(uuid) from public, anon, authenticated;

create or replace function private.team_cards(p_team uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(private.member_card(m.user_id) order by m.joined_at), '[]'::jsonb)
  from public.team_members m where m.team_id = p_team;
$$;
revoke execute on function private.team_cards(uuid) from public, anon, authenticated;

-- Same as 28, with each member's photo, "what you do" and links.
create or replace function public.my_team_state(p_event uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_team uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  select team_id into v_team from public.team_members where event_id = p_event and user_id = auth.uid();
  if v_team is null then return null; end if;
  return jsonb_build_object(
    'team_id', v_team,
    'members', coalesce((select jsonb_agg(private.member_card(m.user_id) || jsonb_build_object('confirmed', m.confirmed_at is not null) order by m.joined_at)
      from public.team_members m where m.team_id = v_team), '[]'::jsonb),
    'tracks', coalesce((select jsonb_agg(t.track_id) from public.team_tracks t where t.team_id = v_team), '[]'::jsonb),
    'channel_url', (select channel_url from public.teams where id = v_team),
    'submissions', coalesce((select jsonb_agg(jsonb_build_object('checkpoint_id', s.checkpoint_id, 'data', s.data,
        'submitted_at', s.submitted_at, 'late', s.late))
      from public.checkpoint_submissions s where s.team_id = v_team), '[]'::jsonb)
  );
end $$;

-- Same as 44, with members as cards (jsonb) instead of names.
drop function if exists public.judge_event_submissions(uuid);
create or replace function public.judge_event_submissions(p_event uuid)
returns table (
  submission_id uuid, team_id uuid, team_name text, logo_path text, members jsonb, track_id uuid,
  title text, tagline text, description text, repository_url text, demo_url text, live_url text,
  repo_unreachable boolean, technologies text[], conflict boolean, scores jsonb, comment text, judged_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_judge_event(p_event) then raise exception 'You are not assigned to judge this event' using errcode = '42501'; end if;
  return query
    select s.id, s.team_id, t.name, t.logo_path, private.team_cards(s.team_id),
      private.team_main_track(s.team_id),
      s.title, s.tagline, s.description, s.repository_url, s.demo_url, s.live_url, s.repo_unreachable, s.technologies,
      c.judge_id is not null,
      case when c.judge_id is null then j.scores end, case when c.judge_id is null then j.comment end,
      case when c.judge_id is null then j.updated_at end
    from public.team_submissions s join public.teams t on t.id = s.team_id
    left join public.submission_judge_scores j on j.submission_id = s.id and j.judge_id = auth.uid()
    left join public.submission_judge_conflicts c on c.event_id = p_event and c.team_id = s.team_id and c.judge_id = auth.uid()
    where s.event_id = p_event and s.status = 'submitted' and public.judge_assigned(p_event, s.team_id)
    order by s.submitted_at, t.name;
end $$;
revoke execute on function public.judge_event_submissions(uuid) from public, anon;
grant execute on function public.judge_event_submissions(uuid) to authenticated;

drop function if exists public.event_submissions(uuid);
create or replace function public.event_submissions(p_event uuid)
returns table (
  submission_id uuid, team_id uuid, team_name text, title text, tagline text, description text,
  repository_url text, demo_url text, technologies text[], status text, submitted_at timestamptz, updated_at timestamptz,
  logo_path text, members jsonb, track_id uuid, live_url text, repo_unreachable boolean
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_view_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query select s.id, s.team_id, t.name, s.title, s.tagline, s.description, s.repository_url,
    s.demo_url, s.technologies, s.status, s.submitted_at, s.updated_at,
    t.logo_path, private.team_cards(s.team_id),
    private.team_main_track(s.team_id), s.live_url, s.repo_unreachable
  from public.team_submissions s join public.teams t on t.id = s.team_id
  where s.event_id = p_event order by (s.status = 'submitted') desc, s.submitted_at desc nulls last, t.name;
end $$;
revoke execute on function public.event_submissions(uuid) from public, anon;
grant execute on function public.event_submissions(uuid) to authenticated;

-- ---------- 6. organisers see who is shown on the site ----------
drop function if exists public.event_studio_people(uuid);
create or replace function public.event_studio_people(p_event uuid)
returns table (
  id uuid, kind text, role public.member_role, user_id uuid, full_name text, email text, created_at timestamptz,
  hidden_from_site boolean, opted_in boolean, profile_done boolean
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query
    select m.id, 'member'::text, m.role, m.user_id, p.full_name, p.email, m.created_at,
      m.hidden_from_site, p.show_as_judge,
      btrim(p.full_name) <> '' and btrim(p.job_title) <> '' and btrim(p.organisation) <> ''
      from public.members m join public.profiles p on p.id = m.user_id
      where m.role in ('judge', 'lecturer') and m.event_id = p_event
    union all
    select i.id, 'invite'::text, i.role, null::uuid, ''::text, i.email, i.created_at, false, false, false
      from public.member_invites i
      where i.role in ('judge', 'lecturer') and i.event_id = p_event and i.accepted_at is null
    order by 7 desc;
end $$;
revoke execute on function public.event_studio_people(uuid) from public, anon;
grant execute on function public.event_studio_people(uuid) to authenticated;
