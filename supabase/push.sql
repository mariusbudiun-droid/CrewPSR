-- CrewPSR Web Push — schema (applied as migration "push_notifications")
-- Security model: the push endpoint URL is an unguessable secret owned by the
-- device. Tables have RLS on and NO policies, so anon can't read them; the app
-- only talks through the SECURITY DEFINER functions below, keyed by endpoint.

create table if not exists public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  profile_id  uuid,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.push_queue (
  id               bigint generated always as identity primary key,
  subscription_id  uuid not null references public.push_subscriptions(id) on delete cascade,
  send_at          timestamptz not null,
  title            text not null,
  body             text,
  tag              text,
  sent_at          timestamptz,
  error            text
);
create index if not exists push_queue_due_idx on public.push_queue (send_at) where sent_at is null;

alter table public.push_subscriptions enable row level security;
alter table public.push_queue enable row level security;

create or replace function public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_profile_id uuid default null)
returns void language sql security definer set search_path = public as $$
  insert into push_subscriptions (endpoint, p256dh, auth, profile_id)
  values (p_endpoint, p_p256dh, p_auth, p_profile_id)
  on conflict (endpoint) do update
    set p256dh = excluded.p256dh, auth = excluded.auth,
        profile_id = coalesce(excluded.profile_id, push_subscriptions.profile_id),
        updated_at = now();
$$;

create or replace function public.push_unsubscribe(p_endpoint text)
returns void language sql security definer set search_path = public as $$
  delete from push_subscriptions where endpoint = p_endpoint;
$$;

-- Replace all future unsent reminders of this device with the new list.
create or replace function public.push_replace_queue(p_endpoint text, p_items jsonb)
returns int language plpgsql security definer set search_path = public as $$
declare v_sub uuid; v_n int;
begin
  select id into v_sub from push_subscriptions where endpoint = p_endpoint;
  if v_sub is null then raise exception 'unknown subscription'; end if;
  if jsonb_array_length(p_items) > 300 then raise exception 'too many items'; end if;

  delete from push_queue where subscription_id = v_sub and sent_at is null and tag is distinct from 'test';
  insert into push_queue (subscription_id, send_at, title, body, tag)
  select v_sub, (i->>'send_at')::timestamptz, left(i->>'title', 120), left(i->>'body', 300), left(i->>'tag', 64)
  from jsonb_array_elements(p_items) i
  where (i->>'send_at')::timestamptz between now() - interval '1 minute' and now() + interval '20 days';
  get diagnostics v_n = row_count;
  update push_subscriptions set updated_at = now() where id = v_sub;
  -- housekeeping
  delete from push_queue where sent_at < now() - interval '7 days';
  return v_n;
end $$;

create or replace function public.push_add_test(p_endpoint text, p_send_at timestamptz)
returns void language plpgsql security definer set search_path = public as $$
declare v_sub uuid;
begin
  select id into v_sub from push_subscriptions where endpoint = p_endpoint;
  if v_sub is null then raise exception 'unknown subscription'; end if;
  insert into push_queue (subscription_id, send_at, title, body, tag)
  values (v_sub, least(greatest(p_send_at, now()), now() + interval '5 minutes'),
          'CrewPSR test ✈️', 'Notifications are working.', 'test');
end $$;

revoke all on function public.push_subscribe(text, text, text, uuid) from public;
revoke all on function public.push_unsubscribe(text) from public;
revoke all on function public.push_replace_queue(text, jsonb) from public;
revoke all on function public.push_add_test(text, timestamptz) from public;
grant execute on function public.push_subscribe(text, text, text, uuid) to anon, authenticated;
grant execute on function public.push_unsubscribe(text) to anon, authenticated;
grant execute on function public.push_replace_queue(text, jsonb) to anon, authenticated;
grant execute on function public.push_add_test(text, timestamptz) to anon, authenticated;

-- Cron (applied separately, the secret is NOT stored in the repo):
--   select cron.schedule('crewpsr-send-push', '* * * * *', $$
--     select net.http_post(
--       url := 'https://wudxxjidvajrfutgvnoa.supabase.co/functions/v1/send-push',
--       headers := jsonb_build_object('Content-Type','application/json','x-cron-secret','<CRON_SECRET>'),
--       body := '{}'::jsonb, timeout_milliseconds := 25000);
--   $$);
