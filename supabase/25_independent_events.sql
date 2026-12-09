-- Let any signed-in participant submit an event that is not run by a listed host.
-- These events remain subject to the existing student-event approval workflow.

insert into public.hosts (name, kind)
values ('Independent', 'service')
on conflict (name) do update set kind = excluded.kind;

drop policy if exists "organisers create events for their hosts" on public.events;
create policy "users create events for their hosts or independently" on public.events
  for insert to authenticated
  with check (
    public.is_admin()
    or host_id in (select public.my_host_ids())
    or (
      host_id = (select id from public.hosts where name = 'Independent' and kind = 'service')
      and created_by = auth.uid()
    )
  );

create or replace function private.assign_independent_event_creator()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.created_by is not null
     and not public.is_admin()
     and new.host_id = (select id from public.hosts where name = 'Independent' and kind = 'service') then
    insert into public.members (user_id, role, event_id, created_by)
    values (new.created_by, 'student_organiser', new.id, new.created_by)
    on conflict on constraint members_unique do nothing;
  end if;
  return new;
end $$;

revoke all on function private.assign_independent_event_creator() from public, anon, authenticated;
drop trigger if exists assign_independent_event_creator on public.events;
create trigger assign_independent_event_creator
  after insert on public.events
  for each row execute function private.assign_independent_event_creator();
