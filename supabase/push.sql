-- CrewPSR Web Push — schema (run once in the Supabase SQL Editor, after creating the Vault secrets)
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


-- ── Sender side ─────────────────────────────────────────────
-- VAPID keys + cron secret live in Supabase Vault (names below), never in the repo.
-- api/send-push.js (Vercel) is called every minute by pg_cron with the secret,
-- and passes it back here. Nothing is returned without the right secret.

create or replace function public._push_secret(p_name text)
returns text language sql security definer set search_path = public, vault as $$
  select decrypted_secret from vault.decrypted_secrets where name = p_name limit 1;
$$;
revoke all on function public._push_secret(text) from public, anon, authenticated;

create or replace function public.push_claim_due(p_secret text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_items jsonb;
begin
  if p_secret is null or p_secret is distinct from _push_secret('crewpsr_cron_secret') then
    raise exception 'forbidden';
  end if;

  -- too late (>15 min): drop
  update push_queue set sent_at = now(), error = 'expired'
  where sent_at is null and send_at < now() - interval '15 minutes';

  with due as (
    select q.id from push_queue q
    where q.sent_at is null and q.send_at <= now() + interval '15 seconds'
    order by q.send_at limit 200
    for update skip locked
  ), upd as (
    update push_queue q set sent_at = now() from due where q.id = due.id
    returning q.id, q.subscription_id, q.title, q.body, q.tag
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', u.id, 'title', u.title, 'body', u.body, 'tag', u.tag,
    'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)), '[]'::jsonb)
  into v_items
  from upd u join push_subscriptions s on s.id = u.subscription_id;

  return jsonb_build_object(
    'items', v_items,
    'vapid', jsonb_build_object(
      'public',  _push_secret('crewpsr_vapid_public'),
      'private', _push_secret('crewpsr_vapid_private'),
      'subject', coalesce(_push_secret('crewpsr_vapid_subject'), 'https://crew-psr-wyvq.vercel.app')));
end $$;

create or replace function public.push_report(p_secret text, p_results jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_secret is null or p_secret is distinct from _push_secret('crewpsr_cron_secret') then
    raise exception 'forbidden';
  end if;
  update push_queue q set error = left(r->>'error', 300)
  from jsonb_array_elements(p_results) r where q.id = (r->>'id')::bigint;
  delete from push_subscriptions s using push_queue q, jsonb_array_elements(p_results) r
  where q.id = (r->>'id')::bigint and (r->>'gone')::boolean and s.id = q.subscription_id;
end $$;

revoke all on function public.push_claim_due(text) from public;
revoke all on function public.push_report(text, jsonb) from public;
grant execute on function public.push_claim_due(text) to anon;
grant execute on function public.push_report(text, jsonb) to anon;

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Every minute: call the Vercel sender with the secret read from Vault at run time.
select cron.unschedule(jobid) from cron.job where jobname = 'crewpsr-send-push';
select cron.schedule('crewpsr-send-push', '* * * * *', $cron$
  select net.http_post(
    url := 'https://crew-psr-wyvq.vercel.app/api/send-push',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'crewpsr_cron_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000);
$cron$);
