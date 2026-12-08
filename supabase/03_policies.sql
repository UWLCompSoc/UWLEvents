-- UWL Events v1: row-level security on every table.
-- Students see their own data, organisers see the events they run, admins see everything.
-- Registrations have no insert/update policies on purpose: they only change through the functions in 02.

-- Postgres table privileges allow the API roles to reach RLS; the policies below still decide
-- which rows each role can actually read or change. Default privileges cover later migrations.
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon, authenticated;
grant insert, update, delete on all tables in schema public to authenticated;
alter default privileges in schema public
  grant select on tables to anon, authenticated;
alter default privileges in schema public
  grant insert, update, delete on tables to authenticated;

alter table public.hosts             enable row level security;
alter table public.profiles          enable row level security;
alter table public.events            enable row level security;
alter table public.event_checkpoints enable row level security;
alter table public.judging_criteria  enable row level security;
alter table public.registrations     enable row level security;
alter table public.announcements     enable row level security;
alter table public.members           enable row level security;
alter table public.member_invites    enable row level security;
alter table public.follows           enable row level security;

-- ---------- hosts ----------
create policy "hosts are public" on public.hosts
  for select using (true);
create policy "admins manage hosts" on public.hosts
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- profiles ----------
create policy "read own profile" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "update own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
-- Profiles are created by the sign-up trigger, so there is no insert policy.

-- ---------- events ----------
create policy "published events are public" on public.events
  for select using (status = 'published');
-- Checks the row's own columns first: during INSERT ... RETURNING the new row can't be looked up by id yet.
create policy "organisers see events they run" on public.events
  for select to authenticated using (
    created_by = auth.uid()
    or public.is_admin()
    or host_id in (select public.my_host_ids())
    or cohost_id in (select public.my_host_ids())
    or public.can_checkin_event(id)
  );
create policy "organisers create events for their hosts" on public.events
  for insert to authenticated
  with check (public.is_admin() or host_id in (select public.my_host_ids()));
create policy "organisers edit events they run" on public.events
  for update to authenticated
  using (public.can_manage_event(id)) with check (public.can_manage_event(id));
create policy "drafts can be deleted by their creator or an admin" on public.events
  for delete to authenticated
  using (public.is_admin() or (created_by = auth.uid() and status in ('draft','pending_review')));

-- ---------- checkpoints and judging criteria ----------
create policy "checkpoints visible with their event" on public.event_checkpoints
  for select using (exists (select 1 from public.events e where e.id = event_id and e.status = 'published')
                    or public.can_checkin_event(event_id));
create policy "organisers manage checkpoints" on public.event_checkpoints
  for all to authenticated using (public.can_manage_event(event_id)) with check (public.can_manage_event(event_id));

create policy "criteria visible with their event" on public.judging_criteria
  for select using (exists (select 1 from public.events e where e.id = event_id and e.status = 'published')
                    or public.can_checkin_event(event_id));
create policy "organisers manage criteria" on public.judging_criteria
  for all to authenticated using (public.can_manage_event(event_id)) with check (public.can_manage_event(event_id));

-- ---------- registrations ----------
create policy "read own registrations" on public.registrations
  for select to authenticated using (user_id = auth.uid());
create policy "event staff read registrations" on public.registrations
  for select to authenticated using (public.can_checkin_event(event_id));

-- ---------- announcements ----------
create policy "announcements for everyone are public" on public.announcements
  for select using (
    audience = 'everyone' and exists (select 1 from public.events e where e.id = event_id and e.status = 'published'));
create policy "attendees read announcements for them" on public.announcements
  for select to authenticated using (exists (
    select 1 from public.registrations r
    where r.event_id = announcements.event_id and r.user_id = auth.uid()
      and ((announcements.audience = 'confirmed' and r.status = 'approved')
        or (announcements.audience = 'waitlist' and r.status = 'waitlist'))));
create policy "organisers read announcements" on public.announcements
  for select to authenticated using (public.can_checkin_event(event_id));
create policy "organisers post announcements" on public.announcements
  for insert to authenticated with check (public.can_manage_event(event_id) and created_by = auth.uid());
create policy "organisers delete announcements" on public.announcements
  for delete to authenticated using (public.can_manage_event(event_id));

-- ---------- members and invites ----------
create policy "read own roles" on public.members
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
-- Changes go through invite_member / remove_member.

create policy "admins read invites" on public.member_invites
  for select to authenticated using (public.is_admin());

-- ---------- follows ----------
create policy "manage own follows" on public.follows
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
