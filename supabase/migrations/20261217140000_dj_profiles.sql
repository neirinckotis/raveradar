-- Raves.be: complete DJ profiles. Adds the fields a full artist profile needs (country, all
-- platforms, photo credit, artist type), and keeps track of how reliable the information is:
-- one overall status per DJ plus, per field, where it came from and when it was checked.
-- The completeness score is NOT stored: the site works it out from the filled fields every time.
-- Safe to run more than once.

alter table public.artists
  add column if not exists real_name text check (char_length(real_name) <= 120),
  add column if not exists country text check (country ~ '^[A-Z]{2}$'),
  add column if not exists origin text check (char_length(origin) <= 120),
  add column if not exists artist_types text[] not null default '{}'
    check (artist_types <@ array['dj', 'producer', 'live']::text[]),
  add column if not exists primary_genre_id smallint references public.genres (id) on delete set null,
  add column if not exists spotify_url text check (spotify_url ~* '^https://open\.spotify\.com/artist/[A-Za-z0-9]+$'),
  add column if not exists youtube_url text check (youtube_url ~* '^https://(www\.)?youtube\.com/(@|channel/|c/|user/)[^\s]+$'),
  add column if not exists facebook_url text check (facebook_url ~* '^https://(www\.|m\.)?facebook\.com/[^\s]+$'),
  add column if not exists tiktok_url text check (tiktok_url ~* '^https://(www\.)?tiktok\.com/@[^\s/]+/?$'),
  add column if not exists bandcamp_url text check (bandcamp_url ~* '^https://[a-z0-9-]+\.bandcamp\.com/?$'),
  add column if not exists resident_advisor_url text check (resident_advisor_url ~* '^https://(www\.)?ra\.co/dj/[a-z0-9-]+/?$'),
  add column if not exists photo_source_url text check (photo_source_url ~* '^https?://'),
  add column if not exists photo_credit text check (char_length(photo_credit) <= 300),
  add column if not exists verification_status text not null default 'unknown'
    check (verification_status in ('verified', 'likely', 'unknown')),
  add column if not exists last_verified_at timestamptz,
  -- Per field: {"instagram": {"url": "https://…", "level": "verified", "checked": "2026-12-17"}, …}
  add column if not exists sources jsonb not null default '{}'::jsonb check (jsonb_typeof(sources) = 'object');

-- Genres can be added at any time (Beheer > Genres); this lets the admin see which ones are new.
-- Existing genres keep an empty date; everything added from now on gets the date it was made.
alter table public.genres add column if not exists created_at timestamptz;
alter table public.genres alter column created_at set default now();

-- Category from Otis's own list for the free tekno scene (Tekno, Hardtek and new underground styles),
-- placed just before "Overige elektronische stijlen".
insert into public.genre_groups (name, sort_order)
values ('Free Tek / Underground', coalesce((select sort_order from public.genre_groups where name = 'Overige elektronische stijlen'), 100))
on conflict (name) do nothing;
update public.genre_groups set sort_order = sort_order + 1
where name = 'Overige elektronische stijlen'
  and sort_order <= (select sort_order from public.genre_groups where name = 'Free Tek / Underground');
