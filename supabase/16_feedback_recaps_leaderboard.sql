-- Event follow-up, published recaps and opt-in public skills sharing.

alter table public.profiles
  add column leaderboard_opt_in boolean not null default false,
  add column passport_public_opt_in boolean not null default false;

create table public.event_feedback (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text not null default '' check (char_length(comment) <= 1500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(event_id,user_id)
);
create index event_feedback_event_idx on public.event_feedback(event_id,created_at desc);
create trigger event_feedback_touch before update on public.event_feedback
  for each row execute function private.touch_updated_at();
alter table public.event_feedback enable row level security;
revoke all on public.event_feedback from anon,authenticated;

create table public.event_recaps (
  event_id uuid primary key references public.events(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 5000),
  published boolean not null default false,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  published_at timestamptz
);
alter table public.event_recaps enable row level security;
revoke all on public.event_recaps from anon,authenticated;

create table public.passport_shares (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.passport_shares enable row level security;
revoke all on public.passport_shares from anon,authenticated;

create or replace function public.submit_event_feedback(p_event uuid,p_rating integer,p_comment text default '')
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in to leave feedback'; end if;
  if p_rating not between 1 and 5 or char_length(coalesce(p_comment,''))>1500 then raise exception 'Check your rating and comment'; end if;
  if not exists(select 1 from public.events e join public.registrations r on r.event_id=e.id
    where e.id=p_event and e.ends_at<now() and r.user_id=auth.uid() and r.status='approved' and r.checked_in_at is not null) then
    raise exception 'Feedback is available after you attend an event';
  end if;
  insert into public.event_feedback(event_id,user_id,rating,comment) values(p_event,auth.uid(),p_rating,btrim(coalesce(p_comment,'')))
    on conflict(event_id,user_id) do update set rating=excluded.rating,comment=excluded.comment,updated_at=now();
end $$;

create or replace function public.my_event_feedback(p_event uuid)
returns table(rating integer,comment text)
language sql stable security definer set search_path = '' as $$
  select f.rating,f.comment from public.event_feedback f where f.event_id=p_event and f.user_id=auth.uid()
$$;

create or replace function public.event_feedback_manage(p_event uuid)
returns table(rating integer,comment text,created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'You cannot manage this event'; end if;
  return query select f.rating,f.comment,f.created_at from public.event_feedback f where f.event_id=p_event order by f.created_at desc;
end $$;

create or replace function public.save_event_recap(p_event uuid,p_body text,p_published boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'You cannot manage this event'; end if;
  if char_length(coalesce(p_body,''))>5000 then raise exception 'Keep the recap under 5,000 characters'; end if;
  if exists(select 1 from public.events where id=p_event and ends_at>now()) then raise exception 'A recap can be published after the event ends'; end if;
  insert into public.event_recaps(event_id,body,published,updated_by,published_at)
    values(p_event,btrim(coalesce(p_body,'')),p_published,auth.uid(),case when p_published then now() else null end)
  on conflict(event_id) do update set body=excluded.body,published=excluded.published,updated_by=auth.uid(),updated_at=now(),
    published_at=case when excluded.published then coalesce(public.event_recaps.published_at,now()) else null end;
end $$;

create or replace function public.event_recap_manage(p_event uuid)
returns table(body text,published boolean,published_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_event(p_event) then raise exception 'You cannot manage this event'; end if;
  return query select r.body,r.published,r.published_at from public.event_recaps r where r.event_id=p_event;
end $$;

create or replace function public.public_event_recap(p_slug text)
returns table(event_id uuid,slug text,title text,summary text,body text,starts_at timestamptz,ends_at timestamptz,venue text,mode public.event_mode,skills text[],checked_in integer,feedback_count integer,average_rating numeric,published_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select e.id,e.slug,e.title,e.summary,
    case when r.published then coalesce(nullif(r.body,''),nullif(e.summary,''),'Thanks to everyone who took part in this event.')
      else coalesce(nullif(e.summary,''),'Thanks to everyone who took part in this event.') end,
    e.starts_at,e.ends_at,e.venue,e.mode,e.skills,
    (select count(*)::int from public.registrations x where x.event_id=e.id and x.checked_in_at is not null),
    (select count(*)::int from public.event_feedback f where f.event_id=e.id),
    (select round(avg(f.rating)::numeric,1) from public.event_feedback f where f.event_id=e.id),coalesce(case when r.published then r.published_at end,e.ends_at)
  from public.events e left join public.event_recaps r on r.event_id=e.id
  where e.slug=p_slug and e.status='published' and e.ends_at<now()
$$;

create or replace function public.season_leaderboard(p_start date,p_end date)
returns table(rank integer,full_name text,university text,events_attended integer,skills_practised integer,points integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_start is null or p_end is null or p_end<=p_start or p_end-p_start>370 then raise exception 'Choose a season of up to 370 days'; end if;
  return query with attended as (
    select r.user_id,count(distinct r.event_id)::int event_count,array_agg(distinct event_skills.skill) filter (where event_skills.skill is not null) skills
    from public.registrations r join public.events e on e.id=r.event_id
    left join lateral unnest(e.skills) as event_skills(skill) on true
    where r.status='approved' and r.checked_in_at is not null and e.status='published'
      and (e.starts_at at time zone 'Europe/London') >= p_start::timestamp
      and (e.starts_at at time zone 'Europe/London') < (p_end+1)::timestamp
    group by r.user_id
  ), scored as (
    select p.full_name,p.university,a.event_count,coalesce(cardinality(a.skills),0)::int skill_count,
      (a.event_count*10+coalesce(cardinality(a.skills),0))::int score
    from attended a join public.profiles p on p.id=a.user_id
    where p.leaderboard_opt_in and p.full_name<>''
  )
  select dense_rank() over(order by s.score desc)::int,s.full_name,s.university,s.event_count,s.skill_count,s.score
  from scored s order by s.score desc,s.full_name limit 100;
end $$;

create or replace function public.set_leaderboard_opt_in(p_enabled boolean)
returns void language sql security definer set search_path = '' as $$
  update public.profiles set leaderboard_opt_in=p_enabled where id=auth.uid()
$$;

create or replace function public.set_public_passport(p_enabled boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_token uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  update public.profiles set passport_public_opt_in=p_enabled where id=auth.uid();
  if not found then raise exception 'Profile not found'; end if;
  if p_enabled then
    insert into public.passport_shares(user_id,enabled) values(auth.uid(),true)
      on conflict(user_id) do update set token=gen_random_uuid(),enabled=true,updated_at=now();
  else
    update public.passport_shares set enabled=false,updated_at=now() where user_id=auth.uid();
  end if;
  select token into v_token from public.passport_shares where user_id=auth.uid() and enabled;
  return v_token;
end $$;

create or replace function public.my_public_passport()
returns uuid language sql stable security definer set search_path = '' as $$
  select s.token from public.passport_shares s where s.user_id=auth.uid() and s.enabled
$$;

create or replace function public.public_skills_passport(p_token uuid)
returns table(full_name text,university text,course text,event_records jsonb,skills text[])
language sql stable security definer set search_path = '' as $$
  select p.full_name,p.university,p.course,
    coalesce((select jsonb_agg(jsonb_build_object('title',e.title,'slug',e.slug,'type',e.type,'starts_at',e.starts_at,
        'checked_in_at',(r.checked_in_at at time zone 'Europe/London')::date,'skills',e.skills) order by r.checked_in_at desc)
      from public.registrations r join public.events e on e.id=r.event_id
      where r.user_id=p.id and r.status='approved' and r.checked_in_at is not null and e.status='published'), '[]'::jsonb),
    coalesce((select array_agg(distinct event_skills.skill order by event_skills.skill) from public.registrations r join public.events e on e.id=r.event_id
      cross join lateral unnest(e.skills) as event_skills(skill) where r.user_id=p.id and r.status='approved' and r.checked_in_at is not null and e.status='published'),'{}'::text[])
  from public.passport_shares s join public.profiles p on p.id=s.user_id
  where s.token=p_token and s.enabled and p.passport_public_opt_in
$$;

revoke all on function public.submit_event_feedback(uuid,integer,text),public.my_event_feedback(uuid),public.event_feedback_manage(uuid),
 public.save_event_recap(uuid,text,boolean),public.event_recap_manage(uuid),public.public_event_recap(text),public.season_leaderboard(date,date),
 public.set_leaderboard_opt_in(boolean),public.set_public_passport(boolean),public.my_public_passport(),
 public.public_skills_passport(uuid) from public;
grant execute on function public.submit_event_feedback(uuid,integer,text),public.my_event_feedback(uuid),public.event_feedback_manage(uuid),
 public.save_event_recap(uuid,text,boolean),public.event_recap_manage(uuid),public.set_leaderboard_opt_in(boolean),
 public.set_public_passport(boolean),public.my_public_passport() to authenticated;
grant execute on function public.public_event_recap(text),public.public_skills_passport(uuid),public.season_leaderboard(date,date) to anon,authenticated;
