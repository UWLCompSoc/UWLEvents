-- Security hardening. Run after 30_contact_and_partners.sql.
-- 1. Signed-out visitors can only call the functions that are meant to be public.
-- 2. Event media files stay viewable by their public link, but nobody can list the bucket.

-- ---------- 1. functions ----------
-- Supabase grants execute on new functions to anon by default. Every security-definer function in
-- public that is not on this list is for signed-in people only, so anon loses execute.
do $$
declare
  r record;
  v_public text[] := array[
    -- public pages and the live screen
    'public_event_recap','public_event_results','public_event_showcase','public_event_submissions',
    'public_live_announcements','public_live_poll','public_live_questions','public_past_partners',
    'public_platform_stats','public_skills_passport','season_leaderboard','event_going',
    'people_choice_tallies','career_booths_public','user_calendar_events','submit_partner_enquiry',
    -- helpers used inside row-level security policies that signed-out visitors also evaluate
    'is_admin','my_host_ids','can_publish_for','can_manage_event','can_checkin_event',
    'can_judge_event','is_approved_event_attendee','can_edit_partner','try_uuid'];
begin
  for r in
    select p.oid::regprocedure as sig, p.proname
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef and p.prokind = 'f'
  loop
    if not (r.proname = any (v_public)) then
      -- Signed-in access is unchanged: functions meant only for the email worker keep no authenticated grant.
      execute format('revoke execute on function %s from public, anon', r.sig);
    end if;
  end loop;
end $$;

-- New security-definer functions created later should not be callable by anon unless granted on purpose.
alter default privileges in schema public revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from anon;

-- ---------- 2. storage ----------
-- The bucket is public, so files are served by their link without this table's policies.
-- Without a broad select policy, the list API returns nothing to visitors.
drop policy if exists "event media is public" on storage.objects;

-- Organisers still need to see their own folders (Supabase checks select when replacing or removing a file).
drop policy if exists "organisers see their event media" on storage.objects;
create policy "organisers see their event media" on storage.objects for select to authenticated using (
  bucket_id = 'event-media' and (storage.foldername(name))[1] = 'events'
  and public.can_manage_event(public.try_uuid((storage.foldername(name))[2])));
drop policy if exists "partner owners see their logos" on storage.objects;
create policy "partner owners see their logos" on storage.objects for select to authenticated using (
  bucket_id = 'event-media' and (storage.foldername(name))[1] = 'partners'
  and public.can_edit_partner(public.try_uuid((storage.foldername(name))[2])));
