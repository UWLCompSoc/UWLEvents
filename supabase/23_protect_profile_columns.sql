-- 23: users can only edit their own profile's editable fields.
--
-- Before this, 20_public_table_grants.sql gave signed-in users UPDATE on every profile column,
-- so a user could overwrite their own calendar_feed_token with a guessable value.
-- The protect_profile trigger already locks id, email and is_uwl; this locks everything else
-- that the system owns. Security-definer functions (my_calendar_feed_token,
-- reset_calendar_feed_token, set_leaderboard_opt_in and so on) run as the table owner,
-- so they keep working. Safe to run more than once.

revoke update on public.profiles from anon, authenticated;

grant update (
  full_name,
  university,
  course,
  year_of_study,
  skills,
  networking_opt_in,
  event_email_opt_in,
  leaderboard_opt_in,
  passport_public_opt_in
) on public.profiles to authenticated;
