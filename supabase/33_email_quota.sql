-- Email quota meter. The email Worker sends at most EMAIL_DAILY_RECIPIENT_LIMIT emails a day across the
-- whole platform, so organisers see today's total use (every event, counts only) and how many people
-- each announcement audience would email, before they post.
-- Run after 32_head_to_head_judging.sql.

create or replace function public.email_quota_today(p_event uuid)
returns table (sent_today integer, queued integer, to_everyone integer, to_confirmed integer, to_waitlist integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query select
    (select count(*)::int from public.email_outbox q where q.status = 'sent' and q.sent_at >= date_trunc('day', now())),
    (select count(*)::int from public.email_outbox q where q.status in ('queued', 'sending')),
    count(*) filter (where r.status in ('pending', 'approved', 'waitlist'))::int,
    count(*) filter (where r.status = 'approved')::int,
    count(*) filter (where r.status = 'waitlist')::int
  from public.registrations r join public.profiles p on p.id = r.user_id
  where r.event_id = p_event and coalesce(p.email, '') <> '' and p.event_email_opt_in;
end $$;

revoke execute on function public.email_quota_today(uuid) from public, anon;
grant execute on function public.email_quota_today(uuid) to authenticated;
