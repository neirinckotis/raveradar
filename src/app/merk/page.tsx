import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Logo, LogoIcon } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Tag } from "@/components/ui/tag";
import { ArrowRightIcon, CalendarIcon, CloseIcon, HeartIcon, MapPinIcon, MenuIcon, SearchIcon, UserIcon } from "@/components/ui/icons";
import { EventCard } from "@/components/events/event-card";
import { LogoLoader } from "@/components/ui/logo-loader";
import { SearchForm } from "@/components/layout/search-form";
import { getEvents } from "@/lib/events/queries";

export const metadata: Metadata = {
  title: "Merk & huisstijl",
  robots: { index: false },
};

const COLORS = [
  { name: "Midnight Black", hex: "#0B0B0F", token: "midnight", use: "Hoofdachtergrond" },
  { name: "Dark Grey", hex: "#17171F", token: "surface", use: "Secundaire vlakken" },
  { name: "Neon Lime", hex: "#B7FF35", token: "lime", use: "Accent, primaire acties" },
  { name: "White", hex: "#FFFFFF", token: "white", use: "Hoofdtekst" },
  { name: "Silver Grey", hex: "#A1A1AA", token: "silver", use: "Secundaire tekst" },
];

const DERIVED = [
  { token: "surface-raised", hex: "#1F1F29" },
  { token: "line", hex: "#2A2A35" },
  { token: "line-strong", hex: "#3A3A47" },
  { token: "lime-hover", hex: "#C8FF66" },
  { token: "lime-pressed", hex: "#A3E62E" },
];

const DOWNLOADS = [
  ["Logo (SVG)", "/brand/raves-logo.svg"],
  ["Logo wit (SVG)", "/brand/raves-logo-white.svg"],
  ["Logo zwart (SVG)", "/brand/raves-logo-black.svg"],
  ["Icoon (SVG)", "/brand/raves-icon.svg"],
  ["App-icoon (SVG)", "/brand/raves-app-icon.svg"],
  ["Logo (PNG)", "/brand/png/raves-logo.png"],
  ["Logo op zwart (PNG)", "/brand/png/raves-logo-on-black.png"],
  ["Icoon (PNG 512)", "/brand/png/raves-icon-512.png"],
  ["App-icoon (PNG 1024)", "/brand/png/raves-app-icon-1024.png"],
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line py-12">
      <h2 className="mb-8 text-2xl font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

export default async function DesignSystemPage() {
  return (
    <Container className="py-12">
      <p className="text-sm font-medium uppercase tracking-[0.18em] text-lime">Fase 1</p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">Merk & huisstijl</h1>
      <p className="mt-3 max-w-2xl text-silver">De bouwstenen van Raves.be: logo, kleuren, typografie en de belangrijkste componenten.</p>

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
            <img src="/brand/raves-app-icon-rounded.svg" alt="Raves.be app-icoon" className="size-20" />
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
          Altijd vijf balkjes met afgeronde uiteinden, de hoogste in het midden. Laat rond het logo minstens één balkbreedte vrije ruimte. Geen
          radarillustraties of extra symbolen.
        </p>
      </Section>

      <Section title="Kleuren">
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
        <p className="mb-3 mt-8 text-sm text-silver">Afgeleide tokens</p>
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

      <Section title="Typografie · Space Grotesk">
        <div className="flex flex-col gap-6">
          <p className="text-6xl font-bold tracking-tight">Find your next rave.</p>
          <p className="text-3xl font-semibold tracking-tight">Sectietitel · Semibold</p>
          <p className="text-lg font-medium">Navigatie en knoppen · Medium</p>
          <p className="max-w-2xl text-silver">
            Lopende tekst · Regular. Ontdek de beste elektronische muziekevenementen in België, van underground techno tot
            hardstylefestivals.
          </p>
        </div>
      </Section>

      <Section title="Knoppen">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Primair</Button>
          <Button variant="secondary">Secundair</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button disabled>Uitgeschakeld</Button>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button size="sm">Klein</Button>
          <Button size="md">Middel</Button>
          <Button size="lg">
            Groot <ArrowRightIcon />
          </Button>
          <Button size="icon" variant="secondary" aria-label="Bewaar">
            <HeartIcon />
          </Button>
        </div>
      </Section>

      <Section title="Labels & zoeken">
        <div className="flex flex-wrap gap-2">
          <Tag>Techno</Tag>
          <Tag>Hard Techno</Tag>
          <Tag tone="accent">Uitgelicht</Tag>
          <Tag tone="demo">DEMO</Tag>
        </div>
        <SearchForm size="lg" className="mt-6 max-w-2xl" />
        <div className="mt-6 flex gap-4 text-silver">
          {[SearchIcon, HeartIcon, MapPinIcon, CalendarIcon, UserIcon, MenuIcon, CloseIcon, ArrowRightIcon].map((I, i) => (
            <I key={i} className="size-6" />
          ))}
        </div>
      </Section>

      <Section title="Laadicoon">
        <div className="flex items-center gap-10 rounded-lg border border-line bg-surface p-8">
          <LogoLoader size={56} />
          <LogoLoader size={24} />
          <p className="max-w-sm text-sm text-silver">De vijf balkjes bewegen als een equalizer terwijl iets laadt. Wie minder beweging wil (systeeminstelling), ziet het stilstaande logo.</p>
        </div>
      </Section>

      <Section title="Eventkaart">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(await getEvents()).slice(0, 3).map((e) => (
            <EventCard key={e.id} event={e} />
          ))}
        </div>
      </Section>
    </Container>
  );
}
