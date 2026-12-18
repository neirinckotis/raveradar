"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import {
  BACKGROUNDS,
  BODY_SHAPES,
  CLOTHING,
  CLOTHING_COLOURS,
  DEFAULT_CONFIG,
  EARRINGS,
  EYEBROW_STYLES,
  EYE_COLOURS,
  EYE_STYLES,
  FACE_SHAPES,
  FACIAL_HAIR,
  GLASSES,
  HAIRSTYLES,
  HAIR_COLOURS,
  HEADPHONES,
  HEADWEAR,
  MOUTHS,
  NECKLACES,
  NOSES,
  PIERCINGS,
  PRESENTATIONS,
  PRESETS,
  SKIN_TONES,
  TATTOOS,
  randomConfig,
  randomizeCategory,
  type AvatarConfig,
  type Category,
  type ColorOption,
  type Option,
} from "@/lib/avatar/catalog";
import { renderAvatarSvg } from "@/lib/avatar/render";
import { avatarToBlob, uploadAvatar } from "@/lib/avatar/export";
import { saveAvatar } from "@/lib/actions/avatar";

// ---------- icons (simple line icons, lime when active) ----------
const Icon = ({ children, className }: { children: ReactNode; className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn("size-6", className)}>
    {children}
  </svg>
);
const ICONS = {
  personage: (
    <Icon>
      <circle cx="12" cy="8" r="4" fill="currentColor" stroke="none" />
      <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7Z" fill="currentColor" stroke="none" />
    </Icon>
  ),
  huid: (
    <Icon>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 3.5a8.5 8.5 0 0 0 0 17c-3-2-4.5-5-4.5-8.5S9 5.5 12 3.5Z" fill="currentColor" stroke="none" />
    </Icon>
  ),
  haar: (
    <Icon>
      <path d="M5 15c-1-6 2.5-11 7-11s8 5 7 11" />
      <path d="M5 15c1-3 3-5 5-5.5M19 15c-.6-3-2.4-5.6-6-6.6-1.6 1.6-3.6 2.4-5 2.6" />
      <path d="M8 15c0 3 1.8 5 4 5s4-2 4-5" />
    </Icon>
  ),
  gezichtshaar: (
    <Icon>
      <path d="M5 6c0 8 2.5 13 7 13s7-5 7-13" />
      <path d="M9 13.5c1-1 2-1.2 3-.5 1-.7 2-.5 3 .5" />
      <path d="M8.5 16c1.2 1.3 2.3 1.8 3.5 1.8s2.3-.5 3.5-1.8" />
    </Icon>
  ),
  kleding: (
    <Icon>
      <path d="M8 3.5 4 6l-2 5 3.5 1.5V20.5h13v-8L22 11l-2-5-4-2.5c-.6 1.6-2.2 2.6-4 2.6s-3.4-1-4-2.6Z" fill="currentColor" stroke="none" />
    </Icon>
  ),
  accessoires: (
    <Icon>
      <path d="M3.5 15.5c0-5.5 3.6-9 8.5-9s8.5 3.5 8.5 9Z" fill="currentColor" stroke="none" />
      <path d="M2 16h20" strokeWidth="2.4" />
    </Icon>
  ),
};
const Dice = () => (
  <Icon className="size-5">
    <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
    {[
      [8.5, 8.5],
      [15.5, 8.5],
      [12, 12],
      [8.5, 15.5],
      [15.5, 15.5],
    ].map(([x, y]) => (
      <circle key={`${x}-${y}`} cx={x} cy={y} r="1.3" fill="currentColor" stroke="none" />
    ))}
  </Icon>
);
const ResetIcon = () => (
  <Icon className="size-5">
    <path d="M20 12a8 8 0 1 1-2.4-5.7" />
    <path d="M20 4v5h-5" />
  </Icon>
);
const SaveIcon = () => (
  <Icon className="size-5">
    <path d="M5 3.5h11l3.5 3.5v13.5h-15Z" fill="currentColor" stroke="none" />
    <rect x="8" y="5" width="7" height="4.5" rx="0.6" fill="#B7FF35" stroke="none" />
    <circle cx="12" cy="15" r="2.6" fill="#B7FF35" stroke="none" />
  </Icon>
);

// ---------- what each tab shows ----------
type Section = {
  title: string;
  options: Option[];
  swatch?: boolean;
  multi?: boolean;
  /** Part of the 512x512 canvas in each thumbnail. */
  view?: string;
  /** Thumbnail without eyes, nose and mouth (hair and beards read better that way). */
  blank?: boolean;
  /** Show small labels under the thumbnails (when the picture alone is not clear). */
  labels?: boolean;
  note?: string;
  get: (c: AvatarConfig) => string | string[];
  set: (c: AvatarConfig, id: string) => void;
};

const field = <K extends keyof AvatarConfig>(key: K) => ({
  get: (c: AvatarConfig) => c[key] as string,
  set: (c: AvatarConfig, id: string) => {
    (c[key] as string) = id;
  },
});
const acc = (key: keyof AvatarConfig["accessories"]) => ({
  get: (c: AvatarConfig) => c.accessories[key],
  set: (c: AvatarConfig, id: string) => {
    if (key === "piercings") {
      const list = c.accessories.piercings;
      c.accessories.piercings = list.includes(id) ? list.filter((p) => p !== id) : [...list, id];
    } else c.accessories[key] = id;
  },
});
const tattoo = {
  get: (c: AvatarConfig) => c.tattoos,
  set: (c: AvatarConfig, id: string) => {
    c.tattoos = c.tattoos.includes(id) ? c.tattoos.filter((t) => t !== id) : [...c.tattoos, id];
  },
};

const HEAD = "86 12 340 340";
const FACE = "136 120 240 240";
const skin = { title: "Huidskleur", options: SKIN_TONES, swatch: true, ...field("skin_tone") } satisfies Section;
const hair = { title: "Kapsel", options: HAIRSTYLES, view: HEAD, blank: true, ...field("hairstyle") } satisfies Section;
const beard = { title: "Gezichtshaar", options: FACIAL_HAIR, view: FACE, blank: true, ...field("facial_hair") } satisfies Section;

type TabId = "personage" | "huid" | "haar" | "gezichtshaar" | "kleding" | "accessoires";
const TABS: { id: TabId; label: string; random: Category[]; sections: Section[] }[] = [
  {
    id: "personage",
    label: "Personage",
    random: ["personage", "achtergrond"],
    sections: [
      skin,
      hair,
      beard,
      { title: "Presentatie", options: PRESENTATIONS, view: HEAD, labels: true, ...field("presentation") },
      { title: "Lichaamsbouw", options: BODY_SHAPES, view: "0 0 512 512", labels: true, ...field("body_shape") },
      { title: "Achtergrond", options: BACKGROUNDS, view: "0 0 512 512", labels: true, ...field("background") },
    ],
  },
  {
    id: "huid",
    label: "Huid",
    random: ["huid-gezicht", "ogen"],
    sections: [
      skin,
      { title: "Gezichtsvorm", options: FACE_SHAPES, view: HEAD, blank: true, labels: true, ...field("face_shape") },
      { title: "Ogen", options: EYE_STYLES, view: "176 166 160 110", labels: true, ...field("eye_style") },
      { title: "Oogkleur", options: EYE_COLOURS, swatch: true, ...field("eye_colour") },
      { title: "Wenkbrauwen", options: EYEBROW_STYLES, view: "176 150 160 110", labels: true, ...field("eyebrow_style") },
      { title: "Neus", options: NOSES, view: "196 200 120 110", labels: true, ...field("nose") },
      { title: "Mond", options: MOUTHS, view: "196 252 120 100", labels: true, ...field("mouth") },
    ],
  },
  {
    id: "haar",
    label: "Haar",
    random: ["haar"],
    sections: [hair, { title: "Haarkleur", options: HAIR_COLOURS, swatch: true, ...field("hair_colour") }],
  },
  { id: "gezichtshaar", label: "Gezichtshaar", random: ["gezichtshaar"], sections: [{ ...beard, title: "Baard en snor", labels: true }] },
  {
    id: "kleding",
    label: "Kleding",
    random: ["kleding"],
    sections: [
      { title: "Kledingstuk", options: CLOTHING, view: "16 260 480 252", labels: true, ...field("clothing") },
      { title: "Kleur", options: CLOTHING_COLOURS, swatch: true, note: "Geldt ook voor petten en mutsen.", ...field("clothing_colour") },
    ],
  },
  {
    id: "accessoires",
    label: "Accessoires",
    random: ["accessoires", "tattoos"],
    sections: [
      { title: "Bril", options: GLASSES, view: "150 140 212 160", labels: true, ...acc("glasses") },
      { title: "Hoofddeksel", options: HEADWEAR, view: HEAD, labels: true, ...acc("headwear") },
      { title: "Oorbellen", options: EARRINGS, view: "116 176 280 130", labels: true, ...acc("earrings") },
      { title: "Koptelefoon", options: HEADPHONES, view: "36 12 440 440", labels: true, ...acc("headphones") },
      { title: "Ketting", options: NECKLACES, view: "136 300 240 180", labels: true, ...acc("necklace") },
      { title: "Piercings", options: PIERCINGS, multi: true, view: "186 150 160 190", labels: true, note: "Meerdere mogelijk.", ...acc("piercings") },
      { title: "Tattoos", options: TATTOOS, multi: true, view: "0 140 512 372", labels: true, note: "Armen zie je bij een topje, net-shirt of harnas.", ...tattoo },
    ],
  },
];

function thumbConfig(base: AvatarConfig, section: Section, id: string) {
  const c = structuredClone(base);
  if (section.multi) {
    if (section.title === "Piercings") c.accessories.piercings = [id];
    else c.tattoos = [id];
  } else section.set(c, id);
  // Hair and beard thumbnails: no glasses or hat in the way.
  if (section.blank) c.accessories = { ...c.accessories, glasses: "geen", headwear: "geen", headphones: "geen" };
  if (["Ogen", "Wenkbrauwen", "Neus", "Mond", "Piercings", "Tattoos"].includes(section.title)) c.accessories = { ...c.accessories, glasses: "geen" };
  if (section.title === "Tattoos" && TATTOOS.find((t) => t.id === id)?.zone === "armen" && !CLOTHING.find((x) => x.id === c.clothing)?.arms) c.clothing = "topje";
  return c;
}

function Thumb({ config, view, uid, blank, transparent = true }: { config: AvatarConfig; view: string; uid: string; blank?: boolean; transparent?: boolean }) {
  const svg = useMemo(() => renderAvatarSvg(config, { uid, viewBox: view, blank, transparent }), [config, view, uid, blank, transparent]);
  return <span className="block size-full [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />;
}

export type StudioArtist = {
  id: string;
  name: string;
  slug: string;
  photoUrl?: string;
  avatar?: { config: AvatarConfig; imageUrl: string; kind: "default" | "custom" };
};

export function AvatarStudio({ artist, demo = false }: { artist: StudioArtist; demo?: boolean }) {
  const start = artist.avatar?.config ?? DEFAULT_CONFIG;
  const [config, setConfig] = useState<AvatarConfig>(start);
  const [history, setHistory] = useState<AvatarConfig[]>([]);
  const [tab, setTab] = useState<TabId>("personage");
  const [zoom, setZoom] = useState(1);
  const [saved, setSaved] = useState(artist.avatar ?? null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok?: string; error?: string } | null>(null);
  const viewport = useRef<HTMLDivElement>(null);

  const svg = useMemo(() => renderAvatarSvg(config, { uid: "preview" }), [config]);
  const changed = !saved || JSON.stringify(saved.config) !== JSON.stringify(config);
  const current = TABS.find((t) => t.id === tab)!;

  function apply(next: AvatarConfig) {
    setHistory((h) => [...h.slice(-49), config]);
    setConfig(next);
    setMessage(null);
    setConfirming(false);
  }
  function update(fn: (c: AvatarConfig) => void) {
    const next = structuredClone(config);
    fn(next);
    apply(next);
  }
  function undo() {
    if (!history.length) return;
    setConfig(history[history.length - 1]);
    setHistory((h) => h.slice(0, -1));
  }
  function randomTab() {
    let next = config;
    for (const cat of current.random) next = randomizeCategory(next, cat);
    apply(next);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        undo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Zooming keeps the face in the middle.
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
    el.scrollTop = (el.scrollHeight * 220) / 512 - el.clientHeight / 2;
  }, [zoom]);

  async function save() {
    if (saved && !confirming) return setConfirming(true);
    setConfirming(false);
    setBusy(true);
    setMessage(null);
    try {
      if (demo) {
        await new Promise((r) => setTimeout(r, 400));
        setSaved({ config, imageUrl: "", kind: "custom" });
        setMessage({ ok: "Demo: er wordt niets echt opgeslagen." });
        return;
      }
      const imageUrl = await uploadAvatar(artist.id, await avatarToBlob(config));
      const result = await saveAvatar({ artistId: artist.id, config, imageUrl });
      if (result.error) return setMessage(result);
      setSaved({ config, imageUrl, kind: "custom" });
      setMessage(result);
    } catch (e) {
      setMessage({ error: e instanceof Error ? e.message : "Opslaan lukte niet." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {/* Header with the angled lime line from the mockup */}
      <header className="relative mb-6 overflow-hidden pb-5">
        <svg aria-hidden="true" viewBox="0 0 1000 120" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 hidden size-full sm:block">
          <path d="M0 116H620L700 14H1000" fill="none" stroke="#B7FF35" strokeWidth="2" vectorEffect="non-scaling-stroke" opacity="0.9" />
          <path d="M880 0H1000V14H866Z" fill="#B7FF35" opacity="0.25" />
        </svg>
        <h1 className="relative text-3xl font-bold tracking-tight sm:text-5xl">DJ Avatar Studio</h1>
        <p className="relative mt-1 text-silver">
          Maak een unieke avatar voor <span className="font-semibold text-white">{artist.name}</span>
          {demo && " (demo, er wordt niets opgeslagen)"}
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
        {/* LEFT: live preview + main actions */}
        <section className="flex flex-col gap-4 lg:sticky lg:top-4" aria-label="Voorbeeld">
          <div className="relative overflow-hidden rounded-xl border border-line-strong bg-midnight">
            <div ref={viewport} className={cn("aspect-square", zoom > 1 ? "overflow-auto" : "overflow-hidden")}>
              <div style={{ width: `${zoom * 100}%` }} className="[&>svg]:block [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
            </div>
            <div className="absolute bottom-3 right-3 flex gap-1 rounded-md bg-midnight/85 p-1 backdrop-blur">
              {[1, 2, 3].map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => setZoom(z)}
                  aria-pressed={zoom === z}
                  title={z === 1 ? "Volledig" : `Inzoomen ${z}×`}
                  className={cn("h-7 min-w-8 rounded px-2 text-xs font-semibold", zoom === z ? "bg-lime text-midnight" : "text-silver hover:text-white")}
                >
                  {z}×
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => apply(randomConfig())}
            className="flex h-13 items-center justify-center gap-2.5 rounded-lg border-2 border-lime/80 font-semibold text-lime transition-colors hover:bg-lime/10"
          >
            <Dice /> Willekeurig
          </button>
          <div className="grid grid-cols-[2fr_3fr] gap-3">
            <button
              type="button"
              onClick={() => apply(structuredClone(saved?.config ?? DEFAULT_CONFIG))}
              className="flex h-13 items-center justify-center gap-2 rounded-lg border border-line-strong font-semibold text-white transition-colors hover:border-silver"
            >
              <ResetIcon /> Reset
            </button>
            <button
              type="button"
              onClick={save}
              disabled={busy || (!changed && saved?.kind === "custom")}
              className="flex h-13 items-center justify-center gap-2 rounded-lg bg-lime font-semibold text-midnight transition-colors hover:bg-lime-hover disabled:opacity-50"
            >
              <SaveIcon /> {busy ? "Bezig…" : saved ? "Avatar vervangen" : "Avatar opslaan"}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
            <span className="flex gap-3">
              <button type="button" onClick={undo} disabled={!history.length} className="text-silver hover:text-white disabled:opacity-40">
                Ongedaan maken
              </button>
              <button type="button" onClick={randomTab} className="text-silver hover:text-white">
                Willekeurig: {current.label.toLowerCase()}
              </button>
            </span>
            <span className="text-silver">{saved ? (changed ? "Niet opgeslagen" : saved.kind === "default" ? "Standaard-avatar" : "Opgeslagen") : "Nog geen avatar"}</span>
          </div>

          {confirming && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-surface p-3 text-sm">
              <span>De huidige avatar van {artist.name} vervangen?</span>
              <button type="button" className="rounded-md bg-lime px-3 py-1.5 font-semibold text-midnight" onClick={save}>
                Ja, vervangen
              </button>
              <button type="button" className="px-2 py-1.5 text-silver hover:text-white" onClick={() => setConfirming(false)}>
                Annuleren
              </button>
            </div>
          )}
          {message && <p className={cn("text-sm", message.error ? "text-danger" : "text-lime")}>{message.error ?? message.ok}</p>}
          {artist.photoUrl && <p className="text-sm text-silver">{artist.name} heeft een foto. Die blijft staan: de site toont de foto zolang die er is.</p>}

          <div className="flex items-center gap-4 rounded-lg border border-line bg-surface px-4 py-3">
            {["size-14", "size-10", "size-7"].map((s) => (
              <span key={s} className={cn("block overflow-hidden rounded-full border border-line-strong [&>svg]:size-full", s)} dangerouslySetInnerHTML={{ __html: svg }} />
            ))}
            <span className="text-xs text-silver">Zo komt de avatar als ronde foto op de DJ-pagina en in line-ups.</span>
          </div>
        </section>

        {/* RIGHT: tabs with visual options */}
        <section aria-label="Aanpassen" className="min-w-0 overflow-hidden rounded-xl border border-line bg-surface">
          <div role="tablist" aria-label="Categorieën" className="grid grid-cols-3 border-b border-line sm:grid-cols-6">
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={t.id === tab}
                onClick={() => setTab(t.id)}
                className={cn(
                  "relative flex flex-col items-center gap-1.5 border-line px-2 pb-3 pt-4 text-[13px] font-medium transition-colors sm:border-r sm:last:border-r-0",
                  t.id === tab ? "bg-surface-raised text-lime" : "text-white/85 hover:bg-surface-raised/60",
                )}
              >
                <span className={t.id === tab ? "text-lime" : "text-silver"}>{ICONS[t.id]}</span>
                {t.label}
                {t.id === tab && <span className="absolute inset-x-3 bottom-0 h-[3px] rounded-full bg-lime" />}
              </button>
            ))}
          </div>

          <div role="tabpanel" className="flex flex-col gap-7 p-4 sm:p-5">
            {tab === "personage" && (
              <div className="flex flex-wrap gap-3">
                {PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    title={p.label}
                    aria-label={`Voorbeeld: ${p.label}`}
                    onClick={() => apply(structuredClone(p.config))}
                    className={cn(
                      "size-[5.6rem] overflow-hidden rounded-xl border-2 bg-[#2A2A33] transition-colors sm:size-28",
                      JSON.stringify(p.config) === JSON.stringify(config) ? "border-lime" : "border-transparent hover:border-silver",
                    )}
                  >
                    <Thumb config={p.config} view="56 0 400 400" uid={`p-${p.label}`.replace(/\W/g, "")} />
                  </button>
                ))}
              </div>
            )}
            {current.sections.map((s) => {
              const value = s.get(config);
              const isOn = (id: string) => (Array.isArray(value) ? value.includes(id) : value === id);
              return (
                <div key={s.title}>
                  <div className="mb-3 flex items-baseline justify-between gap-3">
                    <h3 className="text-lg font-semibold">{s.title}</h3>
                    {s.note && <span className="text-xs text-silver">{s.note}</span>}
                  </div>
                  {s.swatch ? (
                    <div className="flex flex-wrap gap-3">
                      {(s.options as ColorOption[]).map((o) => (
                        <button
                          key={o.id}
                          type="button"
                          title={o.label}
                          aria-label={o.label}
                          aria-pressed={isOn(o.id)}
                          onClick={() => update((c) => s.set(c, o.id))}
                          className={cn("size-12 rounded-full transition-transform hover:scale-105", isOn(o.id) && "ring-[3px] ring-lime ring-offset-[3px] ring-offset-surface")}
                          style={{ background: o.color }}
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 xl:grid-cols-6">
                      {s.options.map((o) => (
                        <button
                          key={o.id}
                          type="button"
                          title={o.label}
                          aria-label={o.label}
                          aria-pressed={isOn(o.id)}
                          onClick={() => update((c) => s.set(c, o.id))}
                          className={cn(
                            "group flex flex-col overflow-hidden rounded-xl border-2 bg-[#2A2A33] transition-colors",
                            isOn(o.id) ? "border-lime" : "border-transparent hover:border-silver",
                          )}
                        >
                          <span className="aspect-square w-full">
                            <Thumb
                              config={thumbConfig(config, s, o.id)}
                              view={s.view ?? "0 0 512 512"}
                              blank={s.blank}
                              transparent={s.title !== "Achtergrond"}
                              uid={`t-${s.title}-${o.id}`.replace(/\W/g, "")}
                            />
                          </span>
                          {s.labels && (
                            <span className={cn("truncate px-2 pb-1.5 text-center text-[11px]", isOn(o.id) ? "font-semibold text-lime" : "text-silver group-hover:text-white")}>{o.label}</span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {!demo && (
        <p className="mt-6 text-sm text-silver">
          <Link href={`/djs/${artist.slug}`} className="text-lime hover:underline">
            Pagina van {artist.name}
          </Link>{" "}
          · <Link href="/admin/avatars" className="text-lime hover:underline">Alle DJ&apos;s</Link>
        </p>
      )}
    </div>
  );
}
