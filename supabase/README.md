# Supabase (database, accounts, storage)

Project: `xnhpuxfkuzzedrbayqnj` (region West EU / Ireland).

## Files
- `migrations/*.sql`: schema, roles, Row Level Security, storage bucket. Source of truth.
- `seed.sql`: demo data (all `is_demo = true`, shown with a DEMO label). Generated.
- `setup.sql`: migrations + seed in one file, for pasting into the Supabase SQL Editor. Generated.

Regenerate after changing a migration or the demo arrays:

```sh
node --experimental-strip-types scripts/supabase/build-setup.mjs
```

New schema changes go in a new, dated migration file (never edit one that already ran).
Paste only the new migration into the SQL Editor (setup.sql is for a fresh project).

## Model
profiles (role: user / organizer / admin) · organizers (status = approval) · locations (venues) ·
events (status: draft / pending / published / rejected / cancelled; source; featured; popularity) ·
genres · event_genres · artists · artist_genres · event_artists · favorites · artist_follows ·
event_submissions · event_views.

## Access rules (RLS)
- Visitors read published events, approved organizers, artists, genres, locations.
- Users read/update their own profile (name, city, photo only; role changes go through `set_user_role`, admins only).
- Favorites and DJ follows: only your own rows.
- Approved organizers manage draft/pending events of their own organizer; only admins publish.
- Submissions: users create and see their own; admins review.
- `record_event_view(slug)` is the only way to write event views.
- Storage bucket `media` (public read, 5 MB, images only): `avatars/<user id>/` by that user,
  `organizers/<organizer id>/` by its approved owner, everything else by admins.

## Make someone admin
SQL Editor: `update public.profiles set role = 'admin' where id = (select id from auth.users where email = '...');`

## App configuration
The project URL and publishable key are public and have defaults in `src/lib/supabase/config.ts`
(override with `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`). Set
`NEXT_PUBLIC_SUPABASE_URL=""` to run on the built-in demo data without a database.
The secret / service_role key is not used by the app and must never be committed.

Auth > URL Configuration must list the site and preview URLs as redirect URLs, otherwise links in
confirmation and password e-mails fail. Supabase's built-in e-mail sender only delivers to project
team members and is heavily rate limited: set up custom SMTP before opening registration to the public.
