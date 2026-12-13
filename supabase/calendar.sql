-- CrewPSR — subscribed calendar feed (webcal) for iPhone Calendar / Apple Watch
-- The feed token is an unguessable secret generated on the device (like a
-- private iCal URL). Table has RLS on and NO policies: anon can only go
-- through the SECURITY DEFINER functions below, keyed by token.

create table if not exists public.calendar_feeds (
  token       text primary key check (length(token) between 24 and 64),
  events      jsonb not null default '[]'::jsonb,
  updated_at  timestamptz not null default now(),
  fetched_at  timestamptz
);
alter table public.calendar_feeds enable row level security;

-- Called by the app whenever the roster changes.
create or replace function public.cal_publish(p_token text, p_events jsonb)
returns int language plpgsql security definer set search_path = public as $$
begin
  if p_token is null or length(p_token) < 24 or length(p_token) > 64 then raise exception 'bad token'; end if;
  if jsonb_typeof(p_events) <> 'array' or jsonb_array_length(p_events) > 600 then raise exception 'bad events'; end if;
  insert into calendar_feeds (token, events, updated_at) values (p_token, p_events, now())
  on conflict (token) do update set events = excluded.events, updated_at = now();
  return jsonb_array_length(p_events);
end $$;

-- Called by api/calendar.js (Vercel) when the iPhone refreshes the subscription.
create or replace function public.cal_get(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  update calendar_feeds set fetched_at = now() where token = p_token
  returning jsonb_build_object('events', events, 'updated_at', updated_at) into v;
  return v;
end $$;

create or replace function public.cal_delete(p_token text)
returns void language sql security definer set search_path = public as $$
  delete from calendar_feeds where token = p_token;
$$;

revoke all on function public.cal_publish(text, jsonb) from public;
revoke all on function public.cal_get(text) from public;
revoke all on function public.cal_delete(text) from public;
grant execute on function public.cal_publish(text, jsonb) to anon, authenticated;
grant execute on function public.cal_get(text) to anon, authenticated;
grant execute on function public.cal_delete(text) to anon, authenticated;
