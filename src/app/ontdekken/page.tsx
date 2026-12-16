import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/ui/container";
import { SearchForm } from "@/components/layout/search-form";
import { SectionHeader } from "@/components/sections/section-header";
import { GENRES, PROVINCES, slugify } from "@/lib/taxonomy";
import { CITIES } from "@/lib/locations";

export const metadata: Metadata = {
  title: "Ontdekken",
  description: "Ontdek elektronische muziekevenementen per genre en per stad in België.",
};

export default function DiscoverPage() {
  return (
    <Container className="py-10 sm:py-14">
      <p className="text-sm font-semibold uppercase tracking-[0.3em] text-lime">Find your next rave.</p>
      <h1 className="mt-2 text-5xl font-bold tracking-tight sm:text-6xl">Ontdekken</h1>
      <p className="mt-3 max-w-xl text-lg text-silver">De beste elektronische muziekevenementen in België, per genre of per stad.</p>
      <SearchForm size="lg" className="mt-8 max-w-2xl" />

      <section className="mt-14">
        <SectionHeader title="Per genre" />
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {GENRES.map((genre) => (
            <li key={genre}>
              <Link
                href={`/?genre=${slugify(genre)}`}
                className="flex h-24 items-end rounded-md border border-line bg-surface p-4 text-lg font-semibold tracking-tight transition-colors hover:border-lime hover:text-lime"
              >
                {genre}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-14">
        <SectionHeader title="Per stad" />
        <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
          {PROVINCES.map((p) => {
            const cities = CITIES.filter((c) => c.province === p);
            if (!cities.length) return null;
            return (
              <div key={p}>
                <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-silver">{p}</h3>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {cities.map((c) => (
                    <li key={c.name}>
                      <Link
                        href={`/?stad=${slugify(c.name)}`}
                        className="inline-flex h-10 items-center rounded-full border border-line-strong px-4 text-sm font-medium hover:border-lime hover:text-lime"
                      >
                        {c.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mt-14 flex flex-col items-start justify-between gap-6 rounded-lg border border-line bg-surface p-8 sm:p-10 md:flex-row md:items-center">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Organiseer je een event?</h2>
          <p className="mt-2 max-w-lg text-silver">Zet je event op RaveRadar en bereik ravers in heel België.</p>
        </div>
        <Link
          href="/organisatoren"
          className="inline-flex h-13 items-center rounded-md bg-lime px-7 font-medium text-midnight hover:bg-lime-hover"
        >
          Event toevoegen
        </Link>
      </section>
    </Container>
  );
}
