-- UWL Events v1: storage for event banners and logos.
-- Files live at events/<event id>/<file>. Anyone can view them; only people who run the event can change them.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('event-media', 'event-media', true, 5242880,
        array['image/jpeg','image/png','image/webp','image/svg+xml'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "event media is public" on storage.objects
  for select using (bucket_id = 'event-media');

create policy "organisers upload event media" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'event-media'
    and (storage.foldername(name))[1] = 'events'
    and public.can_manage_event(public.try_uuid((storage.foldername(name))[2])));

create policy "organisers replace event media" on storage.objects
  for update to authenticated using (
    bucket_id = 'event-media'
    and (storage.foldername(name))[1] = 'events'
    and public.can_manage_event(public.try_uuid((storage.foldername(name))[2])));

create policy "organisers delete event media" on storage.objects
  for delete to authenticated using (
    bucket_id = 'event-media'
    and (storage.foldername(name))[1] = 'events'
    and public.can_manage_event(public.try_uuid((storage.foldername(name))[2])));
