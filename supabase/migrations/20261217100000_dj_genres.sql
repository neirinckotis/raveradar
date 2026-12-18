-- Raves.be: genres of imported events follow the DJ's in the line-up. The nightly import looks
-- DJ's up on MusicBrainz and remembers the result here (only the import can read or write it).
-- Safe to run more than once.
create table if not exists public.dj_genre_lookups (
  slug text primary key,
  name text not null,
  genres text[] not null default '{}',
  source text,
  checked_at timestamptz not null default now()
);
alter table public.dj_genre_lookups enable row level security;
revoke all on public.dj_genre_lookups from anon, authenticated;
grant select, insert, update, delete on public.dj_genre_lookups to service_role;

-- When the import last set an event's genres; an admin edit after that is never overwritten.
alter table public.events add column if not exists auto_genres_at timestamptz;
