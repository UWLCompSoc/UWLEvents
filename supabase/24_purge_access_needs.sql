-- 24: delete access needs and dietary requirements 30 days after an event ends,
-- as promised in the privacy notice (/privacy). Safe to run more than once.
--
-- The clean-up runs daily via pg_cron, which is free on Supabase. If pg_cron isn't
-- enabled, this file still succeeds and prints a notice: enable it under
-- Database → Extensions → pg_cron, then run this file again.
-- You can also run the clean-up by hand at any time:  select private.purge_old_needs();

create or replace function private.purge_old_needs()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  update public.registrations r
     set needs = ''
    from public.events e
   where e.id = r.event_id
     and r.needs <> ''
     and e.ends_at < now() - interval '30 days';
  get diagnostics v_count = row_count;
  return v_count;
end $$;
revoke all on function private.purge_old_needs() from public, anon, authenticated;

do $$
begin
  create extension if not exists pg_cron;
  perform cron.unschedule(jobid) from cron.job where jobname = 'purge-old-access-needs';
  perform cron.schedule('purge-old-access-needs', '15 3 * * *', 'select private.purge_old_needs()');
exception when others then
  raise notice 'pg_cron is not available (%). Enable it in Database → Extensions, then run this file again.', sqlerrm;
end $$;
