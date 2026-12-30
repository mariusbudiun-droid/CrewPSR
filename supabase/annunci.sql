-- CrewPSR — announcements (v1.26.0). Run after marius-sync.sql.
-- Recordings played in Marius mode. Private: RLS on, no policies, readable
-- only through these functions by the account registered in msync_owner.
-- The MP3s are never committed to this (public) repo.

create table if not exists public.ann_audio (
  lang        text primary key check (lang ~ '^[a-z]{2}$'),
  mp3         bytea not null,
  updated_at  timestamptz not null default now()
);
alter table public.ann_audio enable row level security;
revoke all on public.ann_audio from public, anon, authenticated;

create or replace function public.ann_list()
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.msync_owner where user_id = auth.uid()) then raise exception 'not owner'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('lang', lang, 'hash', md5(mp3)) order by lang), '[]'::jsonb)
          from public.ann_audio);
end $$;

create or replace function public.ann_get(p_lang text)
returns text language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.msync_owner where user_id = auth.uid()) then raise exception 'not owner'; end if;
  return (select encode(mp3, 'base64') from public.ann_audio where lang = p_lang);
end $$;

revoke all on function public.ann_list() from public, anon;
revoke all on function public.ann_get(text) from public, anon;
grant execute on function public.ann_list() to authenticated;
grant execute on function public.ann_get(text) to authenticated;
