-- CrewPSR — Marius mode: private sync of the owner's roster between devices.
-- Login = Supabase Auth (email + password). The tables have RLS on and NO
-- policies: the only way in is through the functions below, which work on
-- auth.uid() and only for the account registered in msync_owner.
-- anon (all the other users of the app) cannot execute them.

create table if not exists public.msync_owner (
  one         boolean primary key default true check (one),   -- a single row
  user_id     uuid not null references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now()
);
create table if not exists public.msync_data (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  version     int not null default 1,
  data        jsonb not null,
  device      text,
  updated_at  timestamptz not null default now()
);
-- First state of each day that was replaced, kept 30 days as a safety net.
create table if not exists public.msync_history (
  user_id     uuid not null references auth.users(id) on delete cascade,
  day         date not null default current_date,
  version     int not null,
  data        jsonb not null,
  primary key (user_id, day)
);
alter table public.msync_owner   enable row level security;
alter table public.msync_data    enable row level security;
alter table public.msync_history enable row level security;
revoke all on public.msync_owner, public.msync_data, public.msync_history from public, anon, authenticated;

-- True if the caller is the owner. The first account to log in becomes the
-- owner; after that nobody else can.
create or replace function public.msync_claim()
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return false; end if;
  insert into public.msync_owner (user_id) values (auth.uid()) on conflict do nothing;
  return exists (select 1 from public.msync_owner where user_id = auth.uid());
end $$;

-- Data is returned only when the caller's version is not the current one.
create or replace function public.msync_get(p_version int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.msync_data;
begin
  if not exists (select 1 from public.msync_owner where user_id = auth.uid()) then raise exception 'not owner'; end if;
  select * into r from public.msync_data where user_id = auth.uid();
  if not found then return jsonb_build_object('version', 0); end if;
  return jsonb_build_object('version', r.version, 'updated_at', r.updated_at, 'device', r.device)
    || case when r.version = p_version then '{}'::jsonb else jsonb_build_object('data', r.data) end;
end $$;

-- Writes only on top of the version the caller has seen (0 = nothing yet).
-- Returns the new version, or -1 if another device wrote in the meantime.
create or replace function public.msync_put(p_version int, p_data jsonb, p_device text)
returns int language plpgsql security definer set search_path = '' as $$
declare r public.msync_data; v int;
begin
  if not exists (select 1 from public.msync_owner where user_id = auth.uid()) then raise exception 'not owner'; end if;
  if jsonb_typeof(p_data) is distinct from 'object' or p_data->>'roster' is null or p_data->>'refDate' is null
     or length(p_data::text) > 3000000 then raise exception 'bad data'; end if;
  select * into r from public.msync_data where user_id = auth.uid() for update;
  if not found then
    if p_version <> 0 then return -1; end if;
    insert into public.msync_data (user_id, data, device) values (auth.uid(), p_data, left(p_device, 40))
      on conflict do nothing returning version into v;
    return coalesce(v, -1);
  end if;
  if r.version <> p_version then return -1; end if;
  insert into public.msync_history (user_id, version, data) values (r.user_id, r.version, r.data) on conflict do nothing;
  delete from public.msync_history where user_id = r.user_id and day < current_date - 30;
  update public.msync_data set data = p_data, device = left(p_device, 40), version = r.version + 1, updated_at = now()
    where user_id = r.user_id;
  return r.version + 1;
end $$;

revoke all on function public.msync_claim() from public, anon;
revoke all on function public.msync_get(int) from public, anon;
revoke all on function public.msync_put(int, jsonb, text) from public, anon;
grant execute on function public.msync_claim() to authenticated;
grant execute on function public.msync_get(int) to authenticated;
grant execute on function public.msync_put(int, jsonb, text) to authenticated;
