-- CrewPSR — Marius mode sync, schema 2 (v1.25.0). Run after marius-sync.sql.
-- The account copy now also holds crew, salaryHistory and scheduleBuilder.
-- New clients use msync_get2 / msync_put2. The old functions stay for a device
-- still running an older version: they hide the new keys from it and keep them
-- when it writes, so it can never delete what it does not know about.

create or replace function public.msync_get2(p_version int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.msync_data;
begin
  if not exists (select 1 from public.msync_owner where user_id = auth.uid()) then raise exception 'not owner'; end if;
  select * into r from public.msync_data where user_id = auth.uid();
  if not found then return jsonb_build_object('version', 0); end if;
  return jsonb_build_object('version', r.version, 'updated_at', r.updated_at, 'device', r.device)
    || case when r.version = p_version then '{}'::jsonb else jsonb_build_object('data', r.data) end;
end $$;

create or replace function public.msync_put2(p_version int, p_data jsonb, p_device text)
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

create or replace function public.msync_get(p_version int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare j jsonb := public.msync_get2(p_version);
begin
  if j ? 'data' then
    j := jsonb_set(j, '{data}', (j->'data') - array['crew', 'salaryHistory', 'scheduleBuilder']);
  end if;
  return j;
end $$;

create or replace function public.msync_put(p_version int, p_data jsonb, p_device text)
returns int language plpgsql security definer set search_path = '' as $$
declare keep jsonb;
begin
  select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) into keep
    from public.msync_data d, jsonb_each(d.data) e
    where d.user_id = auth.uid() and e.key in ('crew', 'salaryHistory', 'scheduleBuilder');
  return public.msync_put2(p_version, p_data || keep, p_device);
end $$;

revoke all on function public.msync_get2(int) from public, anon;
revoke all on function public.msync_put2(int, jsonb, text) from public, anon;
grant execute on function public.msync_get2(int) to authenticated;
grant execute on function public.msync_put2(int, jsonb, text) to authenticated;
