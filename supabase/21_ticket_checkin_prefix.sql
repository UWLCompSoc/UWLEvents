-- Accept new EVT ticket codes and legacy UWL codes for QR and typed check-in.
create or replace function public.check_in(p_event uuid, p_token text, p_scanned_at timestamptz default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_raw  text := upper(regexp_replace(coalesce(p_token, ''), '\s', '', 'g'));
  v_code text;
  v_sig  text;
  v_reg  public.registrations;
  v_name text;
  v_uni  text;
begin
  if not public.can_checkin_event(p_event) then
    raise exception 'You are not on the check-in team for this event' using errcode = '42501';
  end if;

  v_code := split_part(v_raw, '.', 1);
  v_sig  := nullif(split_part(v_raw, '.', 2), '');
  if v_code !~ '^(UWL|EVT)-' then
    v_code := 'EVT-' || v_code;
  end if;

  if v_sig is not null and v_sig <> private.ticket_signature(v_code, p_event) then
    return jsonb_build_object('ok', false, 'message', 'This QR code is not a valid ticket for this event');
  end if;

  select * into v_reg from public.registrations where event_id = p_event and ticket_code = v_code for update;
  if not found then
    return jsonb_build_object('ok', false, 'message', 'No ticket for this event with code ' || v_code);
  end if;
  select full_name, university into v_name, v_uni from public.profiles where id = v_reg.user_id;
  v_name := coalesce(nullif(v_name, ''), 'Guest');

  if v_reg.status <> 'approved' then
    return jsonb_build_object('ok', false, 'message', v_name || ' does not have a confirmed place', 'name', v_name);
  end if;
  if v_reg.checked_in_at is not null then
    return jsonb_build_object('ok', false, 'already', true, 'name', v_name,
      'message', v_name || ' is already checked in', 'checked_in_at', v_reg.checked_in_at);
  end if;

  update public.registrations
    set checked_in_at = least(coalesce(p_scanned_at, now()), now()), checked_in_by = auth.uid()
    where id = v_reg.id;
  return jsonb_build_object('ok', true, 'name', v_name, 'university', v_uni, 'code', v_code,
    'message', v_name || ' checked in');
end $$;
