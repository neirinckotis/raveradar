# Raves.be implementation plan

## Analysis (phase 1 start)
The repository was empty. No existing code, dependencies or configuration to preserve.
Chosen stack, as in the masterprompt: Next.js (App Router) + React + TypeScript + Tailwind CSS,
Supabase (Postgres, Auth, Storage) from phase 3, hosted on Vercel.

## Architecture
- **Frontend**: Next.js App Router with Server Components by default; client components only for
  interactivity (header menu, favorites, later filters and map).
- **Data access layer**: `src/lib/events/*` exposes typed functions/types (`EventSummary`). In phase 3
  the demo array is replaced by Supabase queries behind the same types, so UI components do not change.
- **Backend**: Supabase Postgres with RLS; server-side queries via the Supabase SSR client; server
  actions for mutations (favorites, submissions, admin actions).
- **Mobile apps later**: keep business logic in `lib/` and the database (RLS, RPCs), not in components,
  so a native app can reuse the same Supabase backend.

## Page structure
Dutch URLs. `/` feed (location header, filters, search, grid toggle) · `/ontdekken` per genre/stad ·
`/events/[slug]` detail · `/kaart` · `/organisatoren`, `/organisatoren/[slug]` · `/artiesten/[slug]` ·
`/favorieten` · `/inloggen`, `/account` · `/event-toevoegen` · `/dashboard` (organizer) · `/admin` ·
`/merk` (internal brand reference, noindex). Layout pattern requested by Otis: left sidebar navigation
on desktop, bottom tab bar on mobile, feed-first homepage.

## Database (phase 3)
profiles (role: user/organizer/admin) · organizers · events (status: draft/pending/published/rejected,
source, featured) · artists · genres · event_genres · event_artists · favorites · event_submissions ·
locations (city, province, country, lat/lng) · event_views. Foreign keys, indexes on date/status/
location, RLS per role, Supabase Storage bucket for covers and logos.

## Phases
1. **Branding & design system** (this PR): logo set, tokens, typography, buttons, navigation, event
   cards, responsive base.
2. **Frontend**: full homepage sections, Discover with combined filters (date presets, city, province,
   genre, type, sort), full event detail page, mobile navigation polish.
3. **Backend** (done, see `supabase/README.md`): Supabase schema + RLS + roles, auth (register, login,
   logout, password reset, profile with photo), events and DJ's read from the database (cached a few minutes,
   demo fallback when no database), favorites and DJ follows in the account (device storage when logged out,
   merged on login), Storage bucket `media`.
4. **Organizers & admin**: organizer profiles and account requests, submission form (pending status),
   approval flow, admin dashboard incl. duplicate detection.
5. **Extensions**: interactive map, artist profiles, statistics, SEO (JSON-LD Event, sitemap).

## Risks
- Event supply: the platform is only useful with enough real events. Submission flow and admin
  tooling should come early; external sources only via permitted APIs.
- Map provider choice (cost/licensing) to be decided in phase 5.
- Next.js 16 Cache Components is new: dynamic data must sit inside Suspense boundaries.

## Phase 2 (done)
- `/ontdekken`: live search (event, DJ, city, organizer) + combinable filters in the URL: `tijd` (aankomend,
  vandaag, morgen, weekend, volgend-weekend, maand, eigen + `van`/`tot`), `provincie`, `stad`, `genre`, `type`,
  `organisator`, `sorteer=populair`. Active filters shown as removable chips. Logic in `lib/events/filters.ts`.
- Past events are hidden everywhere in lists (client-side for now; a `starts_at >= now()` query in phase 3).
- `/events/[slug]`: full detail page (type, genres, long date, times, address, description, line-up with follow,
  Google Maps + route, organizer, price, ticket button, website/socials when known, minimum age, share, save),
  schema.org Event JSON-LD, sticky action bar on phones. Otis asked to leave out "Meer van organisator" and
  "Vergelijkbare events" on the event page.
- Data access goes through `lib/events/queries.ts` so phase 3 only swaps the implementation for Supabase.
- Demo events have no ticket/website/social links on purpose (no buttons to non-existing pages).

## Phase 4 (organizers & admin)
- `/event-toevoegen`: submission form, only for approved organizers (for their own organizer; enforced in RLS). Times entered in Belgian time; an end time before the
  start means the next morning. Cover upload to Storage only (no hotlinked images). Line-up one DJ per line.
- `/mijn-events`: own submissions with status/review note, withdraw while pending; organizer profile edit
  (logo once approved) and own events with "Wijziging doorgeven" (change request, reviewed like a submission).
- `/organisator-worden`: organizer request (pending until an admin approves; approval gives the organizer role).
- `/organisatoren` + `/organisatoren/[slug]`: public profiles with upcoming and past events.
- `/admin` (admins only, checked on the server and again in the database): overview + statistics, submissions
  (approve / reject with note, duplicate warning), events (filter, edit, new, online/offline/cancelled, feature,
  delete), duplicates, organizers (requests, edit, owner, delete), users (role), DJ's, genres.
- Genres in filters now come from the database (admin-managed), featured events show on top of the feed.
- Event page views are counted (`record_event_view`, once per browser session) for statistics.
