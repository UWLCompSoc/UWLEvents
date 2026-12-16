-- 39: profile pictures and team pictures.
--
-- Two public buckets, one per type:
--   avatars/<user id>/<file>      written only by that user
--   team-logos/<team id>/<file>   written only by that team's captain
-- jpg, png or webp only, at most 2 MB. The app crops each picture to a centred square before upload.
-- Organisers of an event (and admins) can remove the pictures of people and teams in it.
-- The database keeps the path of the current picture: profiles.avatar_path and teams.logo_path.
-- These columns are set only through the functions below, never by a direct update.
-- Safe to run more than once.

alter table public.profiles add column if not exists avatar_path text
  check (avatar_path is null or char_length(avatar_path) <= 200);
alter table public.teams add column if not exists logo_path text
  check (logo_path is null or char_length(logo_path) <= 200);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg','image/png','image/webp']),
       ('team-logos', 'team-logos', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- ---------- who may moderate ----------

-- True when the caller runs an event this person has a place at (or is an admin).
create or replace function public.can_moderate_person(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_user is not null and (public.is_admin() or exists (
    select 1 from public.registrations r
    where r.user_id = p_user and public.can_manage_event(r.event_id)));
$$;

create or replace function public.is_team_captain(p_team uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_team is not null and exists (select 1 from public.teams t where t.id = p_team and t.captain_id = auth.uid());
$$;

create or replace function public.can_moderate_team(p_team uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_team is not null and exists (select 1 from public.teams t where t.id = p_team and public.can_manage_event(t.event_id));
$$;

revoke execute on function public.can_moderate_person(uuid) from public, anon;
revoke execute on function public.is_team_captain(uuid) from public, anon;
revoke execute on function public.can_moderate_team(uuid) from public, anon;
grant execute on function public.can_moderate_person(uuid) to authenticated;
grant execute on function public.is_team_captain(uuid) to authenticated;
grant execute on function public.can_moderate_team(uuid) to authenticated;

-- ---------- storage policies ----------

drop policy if exists "avatars are public" on storage.objects;
drop policy if exists "people upload their own avatar" on storage.objects;
drop policy if exists "people replace their own avatar" on storage.objects;
drop policy if exists "people and organisers delete avatars" on storage.objects;
drop policy if exists "team pictures are public" on storage.objects;
drop policy if exists "captains upload the team picture" on storage.objects;
drop policy if exists "captains replace the team picture" on storage.objects;
drop policy if exists "captains and organisers delete team pictures" on storage.objects;

create policy "avatars are public" on storage.objects
  for select using (bucket_id = 'avatars');
create policy "people upload their own avatar" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text
    and array_length(storage.foldername(name), 1) = 1);
create policy "people replace their own avatar" on storage.objects
  for update to authenticated using (
    bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "people and organisers delete avatars" on storage.objects
  for delete to authenticated using (
    bucket_id = 'avatars' and ((storage.foldername(name))[1] = auth.uid()::text
      or public.can_moderate_person(public.try_uuid((storage.foldername(name))[1]))));

create policy "team pictures are public" on storage.objects
  for select using (bucket_id = 'team-logos');
create policy "captains upload the team picture" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'team-logos' and array_length(storage.foldername(name), 1) = 1
    and public.is_team_captain(public.try_uuid((storage.foldername(name))[1])));
create policy "captains replace the team picture" on storage.objects
  for update to authenticated using (
    bucket_id = 'team-logos' and public.is_team_captain(public.try_uuid((storage.foldername(name))[1])));
create policy "captains and organisers delete team pictures" on storage.objects
  for delete to authenticated using (
    bucket_id = 'team-logos' and (public.is_team_captain(public.try_uuid((storage.foldername(name))[1]))
      or public.can_moderate_team(public.try_uuid((storage.foldername(name))[1]))));

-- ---------- setting and clearing the pictures ----------

-- Set (or clear, with null) your own profile picture. Returns the old path so the app can delete the file.
create or replace function public.set_my_avatar(p_path text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_old text;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  if p_path is not null and p_path !~ ('^' || auth.uid()::text || '/[A-Za-z0-9_-]{1,80}\.(jpg|jpeg|png|webp)$') then
    raise exception 'That picture path is not yours' using errcode = '42501';
  end if;
  select avatar_path into v_old from public.profiles where id = auth.uid();
  update public.profiles set avatar_path = p_path where id = auth.uid();
  return v_old;
end $$;

-- Set (or clear) a team's picture. The captain can set it; the captain or an organiser can clear it.
create or replace function public.set_team_logo(p_team uuid, p_path text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_old text;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  if p_path is null then
    if not (public.is_team_captain(p_team) or public.can_moderate_team(p_team)) then
      raise exception 'Only the team leader or an organiser can remove the team picture' using errcode = '42501';
    end if;
  else
    if not public.is_team_captain(p_team) then
      raise exception 'Only the team leader can change the team picture' using errcode = '42501';
    end if;
    if p_path !~ ('^' || p_team::text || '/[A-Za-z0-9_-]{1,80}\.(jpg|jpeg|png|webp)$') then
      raise exception 'That picture path is not this team''s' using errcode = '42501';
    end if;
  end if;
  select logo_path into v_old from public.teams where id = p_team;
  update public.teams set logo_path = p_path where id = p_team;
  return v_old;
end $$;

-- An organiser removes someone's profile picture (for example, one that breaks the code of conduct).
create or replace function public.remove_person_avatar(p_user uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare v_old text;
begin
  if not public.can_moderate_person(p_user) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select avatar_path into v_old from public.profiles where id = p_user;
  update public.profiles set avatar_path = null where id = p_user;
  return v_old;
end $$;

revoke execute on function public.set_my_avatar(text) from public, anon;
revoke execute on function public.set_team_logo(uuid, text) from public, anon;
revoke execute on function public.remove_person_avatar(uuid) from public, anon;
grant execute on function public.set_my_avatar(text) to authenticated;
grant execute on function public.set_team_logo(uuid, text) to authenticated;
grant execute on function public.remove_person_avatar(uuid) to authenticated;

-- ---------- show the pictures where people and teams are listed ----------

drop function if exists public.event_registrations(uuid);
create function public.event_registrations(p_event uuid)
returns table (
  id uuid, user_id uuid, status public.reg_status, ticket_code text, needs text, partner_consent boolean,
  source text, checked_in_at timestamptz, created_at timestamptz,
  full_name text, email text, university text, course text, skills text[], is_uwl boolean, avatar_path text
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
    select r.id, r.user_id, r.status, r.ticket_code, r.needs, r.partner_consent, r.source, r.checked_in_at, r.created_at,
           p.full_name, p.email, p.university, p.course, p.skills, p.is_uwl, p.avatar_path
    from public.registrations r join public.profiles p on p.id = r.user_id
    where r.event_id = p_event and r.status <> 'cancelled'
    order by r.created_at;
end $$;
revoke execute on function public.event_registrations(uuid) from public, anon;
grant execute on function public.event_registrations(uuid) to authenticated;

drop function if exists public.event_teams(uuid);
create function public.event_teams(p_event uuid)
returns table (
  id uuid, event_id uuid, name text, idea text, looking_for text[], captain_id uuid,
  invite_code text, members jsonb, my_request_id uuid, my_request_status public.team_request_status,
  join_requests jsonb, logo_path text
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if coalesce(public.is_approved_event_attendee(p_event) or public.can_manage_event(p_event), false) is not true then
    raise exception 'A confirmed place is needed to view teams' using errcode = '42501';
  end if;
  return query
    select t.id, t.event_id, t.name, t.idea, t.looking_for, t.captain_id,
      case when exists (select 1 from public.team_members mine where mine.team_id = t.id and mine.user_id = auth.uid())
        then (select i.code from public.team_invites i where i.team_id = t.id and i.revoked_at is null
          and (i.expires_at is null or i.expires_at > now()) and (i.max_uses is null or i.uses < i.max_uses)
          order by i.created_at desc limit 1)
        else null end,
      coalesce((select jsonb_agg(jsonb_build_object(
        'user_id', tm.user_id, 'full_name', p.full_name, 'university', p.university,
        'course', p.course, 'year_of_study', p.year_of_study, 'skills', p.skills,
        'is_captain', tm.user_id = t.captain_id, 'avatar_path', p.avatar_path
      ) order by tm.joined_at) from public.team_members tm join public.profiles p on p.id = tm.user_id where tm.team_id = t.id), '[]'::jsonb),
      (select r.id from public.team_join_requests r where r.event_id = p_event and r.user_id = auth.uid()),
      (select r.status from public.team_join_requests r where r.event_id = p_event and r.user_id = auth.uid()),
      case when t.captain_id = auth.uid() or public.can_manage_event(p_event) then
        coalesce((select jsonb_agg(jsonb_build_object(
          'id', r.id, 'user_id', r.user_id, 'full_name', p.full_name, 'message', r.message, 'created_at', r.created_at
        ) order by r.created_at) from public.team_join_requests r join public.profiles p on p.id = r.user_id
          where r.team_id = t.id and r.status = 'pending'), '[]'::jsonb)
        else '[]'::jsonb end,
      t.logo_path
    from public.teams t where t.event_id = p_event order by t.created_at, t.name;
end $$;
revoke execute on function public.event_teams(uuid) from public, anon;
grant execute on function public.event_teams(uuid) to authenticated;
