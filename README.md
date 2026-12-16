# RaveRadar

**Find your next rave.** Discovery platform for electronic music events in Belgium.

Stack: Next.js 16 (App Router, Cache Components) · React 19 · TypeScript · Tailwind CSS 4. Supabase follows in phase 3.

## Development

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build + type check
npm run lint
```

Brand overview with all logo variants, colors, type and components: `/design-system`.

## Project structure

```
src/
  app/                 routes (/, /discover, /events/[slug], /map, /organizers, /login, /account, /design-system)
  components/
    brand/             Logo + LogoIcon (vector, generated paths)
    ui/                Button, Tag, Container, icons
    layout/            SiteHeader (desktop + mobile menu), SiteFooter, SearchForm
    events/            EventCard, EventCover, FavoriteButton
    sections/          SectionHeader, DemoNotice, ComingSoon
  lib/                 taxonomy (genres, provinces), events (types, demo data, search), favorites, format
public/brand/          logo SVGs + PNGs for external use
scripts/brand/         logo generator (SVG from Space Grotesk outlines) + PNG renderer
docs/PLAN.md           implementation plan for all phases
```

## Brand assets

The logo is a vector reconstruction of the reference: exactly four rounded lime bars plus the
"RaveRadar" wordmark in Space Grotesk ("Rave" Bold, "Radar" Regular), converted to outlines.

| File | Use |
| --- | --- |
| `public/brand/raveradar-logo.svg` | Main logo on dark backgrounds |
| `public/brand/raveradar-logo-white.svg` / `-black.svg` | One-color variants |
| `public/brand/raveradar-icon.svg` (+ `-white`, `-black`) | Four-bar icon only |
| `public/brand/raveradar-app-icon.svg` / `-rounded.svg` | App icon (square / rounded) |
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
