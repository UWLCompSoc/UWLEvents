-- 37: the badge replay card links to the event a badge came from.
-- my_achievements() now also returns the event's slug, only while the event is published,
-- so a card never links to a draft or cancelled page. Run after 36.

drop function if exists public.my_achievements();
create function public.my_achievements()
returns table (badge_key text, earned_at timestamptz, event_id uuid, event_title text, event_slug text, note text, seen boolean)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in to see your badges' using errcode = '42501'; end if;
  perform private.sync_achievements(auth.uid());
  return query select a.badge_key, a.earned_at, a.event_id, e.title,
      case when e.status = 'published' then e.slug end, a.note, a.seen_at is not null
    from public.user_achievements a left join public.events e on e.id = a.event_id
    where a.user_id = auth.uid()
    order by a.earned_at;
end $$;

revoke all on function public.my_achievements() from public, anon;
grant execute on function public.my_achievements() to authenticated;
