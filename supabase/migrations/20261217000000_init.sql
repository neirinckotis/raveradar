-- Raves.be: initial schema (phase 3)
-- Tables, roles, Row Level Security and storage for the event platform.
-- Safe to run once on an empty Supabase project.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.user_role as enum ('user', 'organizer', 'admin');
create type public.event_status as enum ('draft', 'pending', 'published', 'rejected', 'cancelled');
create type public.approval_status as enum ('pending', 'approved', 'rejected');

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles: one row per auth user
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) between 1 and 60),
  avatar_url text,
  city text check (char_length(city) <= 60),
  role public.user_role not null default 'user',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Role checks used by policies. security definer so they can read profiles
-- without recursing into the profiles policies.
create or replace function public.current_role_is(wanted public.user_role)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = wanted
  );
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.current_role_is('admin');
$$;

-- Create a profile automatically when someone signs up.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    nullif(left(coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)), 60), '')
  );
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------------
create table public.genres (
  id smallint generated always as identity primary key,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null unique check (char_length(name) between 1 and 40),
  sort_order smallint not null default 0
);

-- Venues / places an event happens at.
create table public.locations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 120),
  street text,
  postal_code text check (postal_code ~ '^[0-9]{4}$'),
  city text not null,
  province text not null,
  country char(2) not null default 'BE',
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index locations_city_idx on public.locations (city);
create index locations_province_idx on public.locations (province);
create trigger locations_updated_at before update on public.locations
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Organizers (status = organizer approval)
-- ---------------------------------------------------------------------------
create table public.organizers (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 120),
  description text check (char_length(description) <= 5000),
  logo_url text,
  website_url text check (website_url ~* '^https?://'),
  instagram text check (instagram ~* '^https?://'),
  facebook text check (facebook ~* '^https?://'),
  other_links jsonb not null default '[]'::jsonb check (jsonb_typeof(other_links) = 'array'),
  owner_id uuid references public.profiles (id) on delete set null,
  status public.approval_status not null default 'pending',
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index organizers_owner_idx on public.organizers (owner_id);
create index organizers_status_idx on public.organizers (status);
create trigger organizers_updated_at before update on public.organizers
  for each row execute function public.set_updated_at();

create or replace function public.owns_organizer(org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organizers o
    where o.id = org and o.owner_id = (select auth.uid()) and o.status = 'approved'
  );
$$;

-- ---------------------------------------------------------------------------
-- Artists (DJ's)
-- ---------------------------------------------------------------------------
create table public.artists (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 120),
  bio text check (char_length(bio) <= 5000),
  photo_url text,
  city text,
  website_url text check (website_url ~* '^https?://'),
  instagram text check (instagram ~* '^https?://'),
  soundcloud text check (soundcloud ~* '^https?://'),
  other_links jsonb not null default '[]'::jsonb check (jsonb_typeof(other_links) = 'array'),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger artists_updated_at before update on public.artists
  for each row execute function public.set_updated_at();

create table public.artist_genres (
  artist_id uuid not null references public.artists (id) on delete cascade,
  genre_id smallint not null references public.genres (id) on delete cascade,
  primary key (artist_id, genre_id)
);
create index artist_genres_genre_idx on public.artist_genres (genre_id);

-- ---------------------------------------------------------------------------
-- Events
-- ---------------------------------------------------------------------------
create table public.events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 140),
  type text not null check (type in ('Clubnacht', 'Rave', 'Warehouse', 'Festival', 'Open air', 'Afterparty')),
  description text check (char_length(description) <= 10000),
  starts_at timestamptz not null,
  ends_at timestamptz,
  location_id uuid not null references public.locations (id) on delete restrict,
  organizer_id uuid not null references public.organizers (id) on delete restrict,
  price_from numeric(8, 2) check (price_from >= 0),
  ticket_url text check (ticket_url ~* '^https?://'),
  website_url text check (website_url ~* '^https?://'),
  instagram text check (instagram ~* '^https?://'),
  facebook text check (facebook ~* '^https?://'),
  min_age smallint check (min_age between 0 and 99),
  cover_url text,
  status public.event_status not null default 'draft',
  -- Where the event came from: 'manual', 'submission', or a permitted API.
  source text not null default 'manual',
  featured boolean not null default false,
  -- Views in the last 7 days, refreshed from event_views (see refresh_event_popularity).
  popularity integer not null default 0,
  is_demo boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);
create index events_status_starts_idx on public.events (status, starts_at);
create index events_location_idx on public.events (location_id);
create index events_organizer_idx on public.events (organizer_id);
create index events_featured_idx on public.events (featured) where featured;
create trigger events_updated_at before update on public.events
  for each row execute function public.set_updated_at();

create table public.event_genres (
  event_id uuid not null references public.events (id) on delete cascade,
  genre_id smallint not null references public.genres (id) on delete cascade,
  primary key (event_id, genre_id)
);
create index event_genres_genre_idx on public.event_genres (genre_id);

create table public.event_artists (
  event_id uuid not null references public.events (id) on delete cascade,
  artist_id uuid not null references public.artists (id) on delete cascade,
  position smallint not null default 0,
  primary key (event_id, artist_id)
);
create index event_artists_artist_idx on public.event_artists (artist_id);

-- Whether the current user may see an event (published, own organizer, or admin).
create or replace function public.can_view_event(ev uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.events e
    where e.id = ev
      and (e.status = 'published' or public.is_admin() or public.owns_organizer(e.organizer_id))
  );
$$;

create or replace function public.can_edit_event(ev uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.events e
    where e.id = ev
      and (public.is_admin() or (public.owns_organizer(e.organizer_id) and e.status in ('draft', 'pending')))
  );
$$;

-- ---------------------------------------------------------------------------
-- Personal lists
-- ---------------------------------------------------------------------------
create table public.favorites (
  user_id uuid not null references public.profiles (id) on delete cascade,
  event_id uuid not null references public.events (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, event_id)
);
create index favorites_event_idx on public.favorites (event_id);

create table public.artist_follows (
  user_id uuid not null references public.profiles (id) on delete cascade,
  artist_id uuid not null references public.artists (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, artist_id)
);
create index artist_follows_artist_idx on public.artist_follows (artist_id);

-- ---------------------------------------------------------------------------
-- Event submissions (reviewed by admins in phase 4)
-- ---------------------------------------------------------------------------
create table public.event_submissions (
  id uuid primary key default gen_random_uuid(),
  submitted_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  organizer_id uuid references public.organizers (id) on delete set null,
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  status public.approval_status not null default 'pending',
  event_id uuid references public.events (id) on delete set null,
  review_note text,
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index event_submissions_status_idx on public.event_submissions (status, created_at);
create index event_submissions_user_idx on public.event_submissions (submitted_by);
create trigger event_submissions_updated_at before update on public.event_submissions
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Event views (statistics, popularity)
-- ---------------------------------------------------------------------------
create table public.event_views (
  id bigint generated always as identity primary key,
  event_id uuid not null references public.events (id) on delete cascade,
  viewed_at timestamptz not null default now()
);
create index event_views_event_time_idx on public.event_views (event_id, viewed_at);

-- Anyone may record a view of a published event; nothing else can be read or written.
create or replace function public.record_event_view(event_slug text)
returns void language sql volatile security definer set search_path = '' as $$
  insert into public.event_views (event_id)
  select e.id from public.events e where e.slug = event_slug and e.status = 'published';
$$;

-- Recompute events.popularity from the last 7 days. Run from the SQL editor
-- or a scheduled job (execute is revoked from app users below).
create or replace function public.refresh_event_popularity()
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.events e
  set popularity = coalesce(v.n, 0)
  from (select e2.id, count(ev.id)::int as n
        from public.events e2
        left join public.event_views ev on ev.event_id = e2.id and ev.viewed_at > now() - interval '7 days'
        where not e2.is_demo
        group by e2.id) v
  where v.id = e.id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.genres enable row level security;
alter table public.locations enable row level security;
alter table public.organizers enable row level security;
alter table public.artists enable row level security;
alter table public.artist_genres enable row level security;
alter table public.events enable row level security;
alter table public.event_genres enable row level security;
alter table public.event_artists enable row level security;
alter table public.favorites enable row level security;
alter table public.artist_follows enable row level security;
alter table public.event_submissions enable row level security;
alter table public.event_views enable row level security;

-- profiles: you see and edit your own; admins see and edit all.
create policy "profiles: read own" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_admin());
create policy "profiles: update own" on public.profiles for update to authenticated
  using (id = (select auth.uid()) or public.is_admin())
  with check (id = (select auth.uid()) or public.is_admin());
-- Users may only change these columns; role changes need an admin (see below).
revoke update on public.profiles from authenticated;
grant update (display_name, avatar_url, city) on public.profiles to authenticated;

create or replace function public.set_user_role(target uuid, new_role public.user_role)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'only admins can change roles';
  end if;
  update public.profiles set role = new_role where id = target;
end;
$$;

-- Public catalogue: readable by everyone, written by admins.
create policy "genres: read" on public.genres for select to anon, authenticated using (true);
create policy "genres: admin" on public.genres for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "locations: read" on public.locations for select to anon, authenticated using (true);
create policy "locations: admin" on public.locations for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "locations: organizers add" on public.locations for insert to authenticated
  with check (public.current_role_is('organizer'));

create policy "artists: read" on public.artists for select to anon, authenticated using (true);
create policy "artists: admin" on public.artists for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "artist_genres: read" on public.artist_genres for select to anon, authenticated using (true);
create policy "artist_genres: admin" on public.artist_genres for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- organizers: approved ones are public; owners see their own request.
create policy "organizers: read" on public.organizers for select to anon, authenticated
  using (status = 'approved' or owner_id = (select auth.uid()) or public.is_admin());
create policy "organizers: request" on public.organizers for insert to authenticated
  with check (owner_id = (select auth.uid()) and status = 'pending' and reviewed_by is null);
create policy "organizers: owner edits" on public.organizers for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy "organizers: admin" on public.organizers for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
-- Owners can edit their profile text, not their approval.
revoke update on public.organizers from authenticated;
grant update (name, description, logo_url, website_url, instagram, facebook, other_links) on public.organizers to authenticated;
create or replace function public.admin_review_organizer(org uuid, decision public.approval_status)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'only admins can review organizers';
  end if;
  update public.organizers
  set status = decision, reviewed_by = (select auth.uid()), reviewed_at = now()
  where id = org;
  if decision = 'approved' then
    update public.profiles p set role = 'organizer'
    from public.organizers o
    where o.id = org and p.id = o.owner_id and p.role = 'user';
  end if;
end;
$$;

-- events: published are public; approved organizers manage their own drafts;
-- only admins publish.
create policy "events: read" on public.events for select to anon, authenticated
  using (status = 'published' or public.is_admin() or public.owns_organizer(organizer_id));
create policy "events: organizer insert" on public.events for insert to authenticated
  with check (public.owns_organizer(organizer_id) and status in ('draft', 'pending') and not featured);
create policy "events: organizer update" on public.events for update to authenticated
  using (public.owns_organizer(organizer_id) and status in ('draft', 'pending'))
  with check (public.owns_organizer(organizer_id) and status in ('draft', 'pending') and not featured);
create policy "events: organizer delete" on public.events for delete to authenticated
  using (public.owns_organizer(organizer_id) and status = 'draft');
create policy "events: admin" on public.events for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "event_genres: read" on public.event_genres for select to anon, authenticated
  using (public.can_view_event(event_id));
create policy "event_genres: write" on public.event_genres for all to authenticated
  using (public.can_edit_event(event_id)) with check (public.can_edit_event(event_id));

create policy "event_artists: read" on public.event_artists for select to anon, authenticated
  using (public.can_view_event(event_id));
create policy "event_artists: write" on public.event_artists for all to authenticated
  using (public.can_edit_event(event_id)) with check (public.can_edit_event(event_id));

-- Personal lists: strictly your own rows.
create policy "favorites: own" on public.favorites for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "artist_follows: own" on public.artist_follows for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Submissions: send your own, see your own; admins review.
create policy "event_submissions: create" on public.event_submissions for insert to authenticated
  with check (submitted_by = (select auth.uid()) and status = 'pending' and reviewed_by is null and event_id is null);
create policy "event_submissions: read own" on public.event_submissions for select to authenticated
  using (submitted_by = (select auth.uid()) or public.is_admin());
create policy "event_submissions: admin" on public.event_submissions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- event_views: no direct access (only through record_event_view); admins can read.
create policy "event_views: admin read" on public.event_views for select to authenticated
  using (public.is_admin());

-- Functions callable from the app.
revoke execute on function public.set_user_role(uuid, public.user_role) from public, anon;
revoke execute on function public.admin_review_organizer(uuid, public.approval_status) from public, anon;
revoke execute on function public.refresh_event_popularity() from public, anon, authenticated;
grant execute on function public.record_event_view(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Storage: one public "media" bucket for images
--   avatars/<user id>/...     profile photos (the user themself)
--   organizers/<org id>/...   logos (the approved organizer owner)
--   events/..., artists/...   covers and photos (admins; organizers in phase 4)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "media: own avatar read" on storage.objects for select to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = 'avatars'
         and (storage.foldername(name))[2] = (select auth.uid())::text);
create policy "media: own avatar insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = 'avatars'
              and (storage.foldername(name))[2] = (select auth.uid())::text);
create policy "media: own avatar update" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = 'avatars'
         and (storage.foldername(name))[2] = (select auth.uid())::text);
create policy "media: own avatar delete" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = 'avatars'
         and (storage.foldername(name))[2] = (select auth.uid())::text);
-- Folder name -> organizer check without failing on non-uuid folder names.
create or replace function public.owns_organizer_folder(folder text)
returns boolean language sql stable security definer set search_path = '' as $$
  select case
    when folder ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then public.owns_organizer(folder::uuid)
    else false
  end;
$$;
create policy "media: organizer logo" on storage.objects for all to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = 'organizers'
         and public.owns_organizer_folder((storage.foldername(name))[2]))
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = 'organizers'
              and public.owns_organizer_folder((storage.foldername(name))[2]));
create policy "media: admin" on storage.objects for all to authenticated
  using (bucket_id = 'media' and public.is_admin())
  with check (bucket_id = 'media' and public.is_admin());
