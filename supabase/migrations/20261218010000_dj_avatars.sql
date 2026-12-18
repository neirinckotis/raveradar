-- Raves.be: DJ Avatar Studio. One illustrated avatar per DJ, built in Beheer > Avatar Studio.
-- `config` holds the chosen components (skin_tone, face_shape, hairstyle, …) so the avatar can be
-- reopened and edited; `image_url` is the finished square picture in the media bucket
-- (artists/<dj id>/avatar-….webp), so nothing is drawn again when a page loads.
-- An avatar never replaces artists.photo_url: the site shows a real photo first, the avatar otherwise.
-- kind = 'default' (made automatically for DJs without photo) or 'custom' (made by hand in the studio).
-- Safe to run more than once.
create table if not exists public.dj_avatars (
  artist_id uuid primary key references public.artists (id) on delete cascade,
  config jsonb not null check (jsonb_typeof(config) = 'object'),
  style_version smallint not null default 1,
  image_url text not null check (image_url ~* '^https?://'),
  kind text not null default 'custom' check (kind in ('default', 'custom')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid() references auth.users (id) on delete set null
);
drop trigger if exists dj_avatars_updated_at on public.dj_avatars;
create trigger dj_avatars_updated_at before update on public.dj_avatars
  for each row execute function public.set_updated_at();

alter table public.dj_avatars enable row level security;
drop policy if exists "dj_avatars: read" on public.dj_avatars;
create policy "dj_avatars: read" on public.dj_avatars for select to anon, authenticated using (true);
drop policy if exists "dj_avatars: admin" on public.dj_avatars;
create policy "dj_avatars: admin" on public.dj_avatars for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant select on public.dj_avatars to anon, authenticated;
grant insert, update, delete on public.dj_avatars to authenticated;
grant all on public.dj_avatars to service_role;
