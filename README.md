# Raves.be

_Repository and Vercel project are still called `raveradar`; the public brand is **Raves.be** (renamed 2026-12-16)._

**Find your next rave.** Discovery platform for electronic music events in Belgium.

Stack: Next.js 16 (App Router, Cache Components) · React 19 · TypeScript · Tailwind CSS 4. Supabase follows in phase 3.

## Development

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build + type check
npm run lint
```

Brand overview with all logo variants, colors, type and components: `/merk`.

The site is in Dutch (`lang="nl-BE"`, Dutch URLs). Layout: left sidebar on desktop, bottom tab bar on mobile, and a feed with a location header (city switcher), filter pills (time, genre, saved), search and a 1/2/3-column toggle. Feed filters live in the URL (`?stad=gent&tijd=weekend&genre=techno&bewaard=1&q=…`), so every view can be shared.

## Project structure

```
src/
  app/                 routes (/ feed, /ontdekken, /events/[slug], /kaart, /djs, /djs/[slug], /organisatoren, /favorieten, /inloggen, /account, /merk)
  components/
    brand/             Logo + LogoIcon (vector, generated paths)
    ui/                Button, Tag, Container, icons
    layout/            Sidebar (desktop), MobileTopBar + MobileTabBar, SearchForm
    artists/           ArtistDirectory, ArtistCard, ArtistAvatar, FollowButton
    feed/              Feed (location header, filters, grid toggle), PillSelect, SavedEvents
    events/            EventCard, EventCover, FavoriteButton, ShareButton
    sections/          SectionHeader, DemoNotice, ComingSoon
  lib/                 taxonomy, locations, events + artists (types, demo data, filters), id-store (favorites, following), format
public/brand/          logo SVGs + PNGs for external use
scripts/brand/         logo generator (SVG from Space Grotesk outlines) + PNG renderer
docs/PLAN.md           implementation plan for all phases
```

## Brand assets

The logo is a vector reconstruction of the reference: exactly four rounded lime bars plus the
wordmark "Raves.be" in Space Grotesk ("Raves" Bold, ".be" Regular), converted to outlines.

| File | Use |
| --- | --- |
| `public/brand/raves-logo.svg` | Main logo on dark backgrounds |
| `public/brand/raves-logo-white.svg` / `-black.svg` | One-color variants |
| `public/brand/raves-icon.svg` (+ `-white`, `-black`) | Four-bar icon only |
| `public/brand/raves-app-icon.svg` / `-rounded.svg` | App icon (square / rounded) |
| `public/brand/png/*` | PNG exports for social media and external platforms |

Regenerate after changing the logo geometry:

```bash
pip install fonttools uharfbuzz
curl -L -o /tmp/sg.ttf "https://raw.githubusercontent.com/google/fonts/main/ofl/spacegrotesk/SpaceGrotesk%5Bwght%5D.ttf"
python3 scripts/brand/generate_svgs.py /tmp/sg.ttf
node scripts/brand/render_pngs.mjs   # needs Playwright + Chromium
```

## Demo data

Until the database exists, the site shows fictional events from `src/lib/events/demo-events.ts`.
Each one has `isDemo: true`, is visibly labelled **Demo**, and demo detail pages are `noindex`.
