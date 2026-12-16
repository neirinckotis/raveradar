import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Logo, LogoIcon } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Tag } from "@/components/ui/tag";
import { ArrowRightIcon, CalendarIcon, CloseIcon, HeartIcon, MapPinIcon, MenuIcon, SearchIcon, UserIcon } from "@/components/ui/icons";
import { EventCard } from "@/components/events/event-card";
import { SearchForm } from "@/components/layout/search-form";
import { DEMO_EVENTS } from "@/lib/events/demo-events";

export const metadata: Metadata = {
  title: "Brand & design system",
  robots: { index: false },
};

const COLORS = [
  { name: "Midnight Black", hex: "#0B0B0F", token: "midnight", use: "Main background" },
  { name: "Dark Grey", hex: "#17171F", token: "surface", use: "Secondary surfaces" },
  { name: "Neon Lime", hex: "#B7FF35", token: "lime", use: "Accent, primary actions" },
  { name: "White", hex: "#FFFFFF", token: "white", use: "Main text" },
  { name: "Silver Grey", hex: "#A1A1AA", token: "silver", use: "Secondary text" },
];

const DERIVED = [
  { token: "surface-raised", hex: "#1F1F29" },
  { token: "line", hex: "#2A2A35" },
  { token: "line-strong", hex: "#3A3A47" },
  { token: "lime-hover", hex: "#C8FF66" },
  { token: "lime-pressed", hex: "#A3E62E" },
];

const DOWNLOADS = [
  ["Logo (SVG)", "/brand/raveradar-logo.svg"],
  ["Logo white (SVG)", "/brand/raveradar-logo-white.svg"],
  ["Logo black (SVG)", "/brand/raveradar-logo-black.svg"],
  ["Icon (SVG)", "/brand/raveradar-icon.svg"],
  ["App icon (SVG)", "/brand/raveradar-app-icon.svg"],
  ["Logo (PNG)", "/brand/png/raveradar-logo.png"],
  ["Logo on black (PNG)", "/brand/png/raveradar-logo-on-black.png"],
  ["Icon (PNG 512)", "/brand/png/raveradar-icon-512.png"],
  ["App icon (PNG 1024)", "/brand/png/raveradar-app-icon-1024.png"],
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line py-12">
      <h2 className="mb-8 text-2xl font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

export default function DesignSystemPage() {
  return (
    <Container className="py-12">
      <p className="text-sm font-medium uppercase tracking-[0.18em] text-lime">Phase 1</p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">Brand & design system</h1>
      <p className="mt-3 max-w-2xl text-silver">The building blocks of RaveRadar: logo, colors, type and core components.</p>

      <Section title="Logo">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="grid place-items-center rounded-lg border border-line bg-midnight p-10">
            <Logo className="h-14 w-auto" />
          </div>
          <div className="grid place-items-center rounded-lg border border-line bg-surface p-10">
            <Logo tone="white" className="h-14 w-auto" />
          </div>
          <div className="grid place-items-center rounded-lg bg-white p-10">
            <Logo tone="black" className="h-14 w-auto" />
          </div>
          <div className="flex items-center justify-center gap-8 rounded-lg border border-line bg-midnight p-10">
            <LogoIcon className="h-16 w-auto" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/raveradar-app-icon-rounded.svg" alt="RaveRadar app icon" className="size-20" />
            <LogoIcon className="h-8 w-auto" />
          </div>
        </div>
        <ul className="mt-6 flex flex-wrap gap-2">
          {DOWNLOADS.map(([label, href]) => (
            <li key={href}>
              <a href={href} download className="inline-flex h-9 items-center rounded-md border border-line px-3 text-sm text-silver hover:border-silver hover:text-white">
                {label}
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-4 max-w-2xl text-sm text-silver">
          Always exactly four bars with rounded ends. Keep clear space of at least one bar width around the logo. No radar
          illustrations or extra symbols.
        </p>
      </Section>

      <Section title="Colors">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {COLORS.map((c) => (
            <div key={c.hex} className="overflow-hidden rounded-lg border border-line">
              <div className="h-24" style={{ backgroundColor: c.hex }} />
              <div className="p-3 text-sm">
                <p className="font-medium">{c.name}</p>
                <p className="text-silver">{c.hex}</p>
                <p className="mt-1 text-xs text-silver">
                  <code>{c.token}</code> · {c.use}
                </p>
              </div>
            </div>
          ))}
        </div>
        <p className="mb-3 mt-8 text-sm text-silver">Derived tokens</p>
        <div className="flex flex-wrap gap-3">
          {DERIVED.map((c) => (
            <div key={c.token} className="flex items-center gap-2 rounded-md border border-line px-3 py-2 text-xs">
              <span className="size-4 rounded-sm" style={{ backgroundColor: c.hex }} />
              <code>{c.token}</code>
              <span className="text-silver">{c.hex}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Typography · Space Grotesk">
        <div className="flex flex-col gap-6">
          <p className="text-6xl font-bold tracking-tight">Find your next rave.</p>
          <p className="text-3xl font-semibold tracking-tight">Section title · Semibold</p>
          <p className="text-lg font-medium">Navigation and buttons · Medium</p>
          <p className="max-w-2xl text-silver">
            Body text · Regular. Discover the best electronic music events across Belgium, from underground techno to
            hardstyle festivals.
          </p>
        </div>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button disabled>Disabled</Button>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button size="sm">Small</Button>
          <Button size="md">Medium</Button>
          <Button size="lg">
            Large <ArrowRightIcon />
          </Button>
          <Button size="icon" variant="secondary" aria-label="Favorite">
            <HeartIcon />
          </Button>
        </div>
      </Section>

      <Section title="Tags & search">
        <div className="flex flex-wrap gap-2">
          <Tag>Techno</Tag>
          <Tag>Hard Techno</Tag>
          <Tag tone="accent">Featured</Tag>
          <Tag tone="demo">Demo</Tag>
        </div>
        <SearchForm size="lg" className="mt-6 max-w-2xl" />
        <div className="mt-6 flex gap-4 text-silver">
          {[SearchIcon, HeartIcon, MapPinIcon, CalendarIcon, UserIcon, MenuIcon, CloseIcon, ArrowRightIcon].map((I, i) => (
            <I key={i} className="size-6" />
          ))}
        </div>
      </Section>

      <Section title="Event card">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {DEMO_EVENTS.slice(0, 3).map((e) => (
            <EventCard key={e.id} event={e} />
          ))}
        </div>
      </Section>
    </Container>
  );
}
