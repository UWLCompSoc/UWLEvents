-- Queue an email when a not-yet-registered judge is invited.
alter table public.email_outbox drop constraint if exists email_outbox_message_type_check;
alter table public.email_outbox add constraint email_outbox_message_type_check
  check (message_type in ('registration_status','event_announcement','judge_invitation'));

create or replace function public.invite_event_judge(p_event uuid, p_email text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(trim(p_email));
  v_user uuid;
  v_event public.events;
  v_result text;
begin
  if not public.can_manage_event(p_event) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or char_length(v_email) > 254 then
    raise exception 'Enter a valid email address';
  end if;

  select id into v_user from auth.users where lower(email) = v_email and email_confirmed_at is not null limit 1;
  if v_user is not null then
    insert into public.members (user_id, role, event_id, created_by) values (v_user, 'judge', p_event, auth.uid())
      on conflict on constraint members_unique do nothing;
    v_result := 'added';
  else
    insert into public.member_invites (email, role, event_id, created_by) values (v_email, 'judge', p_event, auth.uid())
      on conflict on constraint invites_unique do update set accepted_at = null;
    v_result := 'invited';
  end if;

  select * into v_event from public.events where id = p_event;
  insert into public.email_outbox (event_id, recipient_email, message_type, payload)
  values (p_event, v_email, 'judge_invitation', jsonb_build_object(
    'event_title', v_event.title,
    'event_slug', v_event.slug,
    'event_starts_at', v_event.starts_at,
    'event_venue', v_event.venue
  ));
  return v_result;
end $$;
