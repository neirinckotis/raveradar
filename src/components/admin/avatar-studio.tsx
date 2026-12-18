"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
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

type Section = {
  title: string;
  options: Option[];
  /** Colour swatches instead of drawn thumbnails. */
  swatch?: boolean;
  /** Several can be on at once (piercings, tattoos). */
  multi?: boolean;
  /** Part of the 512x512 canvas shown in each thumbnail. */
  view?: string;
  note?: string;
  get: (c: AvatarConfig) => string | string[];
  set: (c: AvatarConfig, id: string) => void;
};

const acc = (key: keyof AvatarConfig["accessories"]) => ({
  get: (c: AvatarConfig) => c.accessories[key],
  set: (c: AvatarConfig, id: string) => {
    if (key === "piercings") {
      const list = c.accessories.piercings;
      c.accessories.piercings = list.includes(id) ? list.filter((p) => p !== id) : [...list, id];
    } else c.accessories[key] = id;
  },
});
const field = <K extends keyof AvatarConfig>(key: K) => ({
  get: (c: AvatarConfig) => c[key] as string,
  set: (c: AvatarConfig, id: string) => {
    (c[key] as string) = id;
  },
});

const TABS: { id: Category; label: string; sections: Section[] }[] = [
  {
    id: "personage",
    label: "Personage",
    sections: [
      { title: "Presentatie", options: PRESENTATIONS, view: "0 0 512 512", ...field("presentation") },
      { title: "Lichaamsbouw", options: BODY_SHAPES, view: "0 0 512 512", ...field("body_shape") },
    ],
  },
  {
    id: "huid-gezicht",
    label: "Huid & gezicht",
    sections: [
      { title: "Huidskleur", options: SKIN_TONES, swatch: true, ...field("skin_tone") },
      { title: "Gezichtsvorm", options: FACE_SHAPES, view: "106 60 300 300", ...field("face_shape") },
      { title: "Neus", options: NOSES, view: "196 196 120 120", ...field("nose") },
      { title: "Mond", options: MOUTHS, view: "196 246 120 120", ...field("mouth") },
    ],
  },
  {
    id: "ogen",
    label: "Ogen",
    sections: [
      { title: "Oogvorm", options: EYE_STYLES, view: "176 156 160 120", ...field("eye_style") },
      { title: "Oogkleur", options: EYE_COLOURS, swatch: true, ...field("eye_colour") },
      { title: "Wenkbrauwen", options: EYEBROW_STYLES, view: "176 146 160 120", ...field("eyebrow_style") },
    ],
  },
  {
    id: "haar",
    label: "Haar",
    sections: [
      { title: "Kapsel", options: HAIRSTYLES, view: "46 20 420 420", ...field("hairstyle") },
      { title: "Haarkleur", options: HAIR_COLOURS, swatch: true, ...field("hair_colour") },
    ],
  },
  {
    id: "gezichtshaar",
    label: "Gezichtshaar",
    sections: [{ title: "Baard en snor", options: FACIAL_HAIR, view: "136 200 240 180", ...field("facial_hair") }],
  },
  {
    id: "kleding",
    label: "Kleding",
    sections: [
      { title: "Kledingstuk", options: CLOTHING, view: "36 280 440 232", ...field("clothing") },
      { title: "Kleur", options: CLOTHING_COLOURS, swatch: true, note: "Geldt ook voor petten en mutsen.", ...field("clothing_colour") },
    ],
  },
  {
    id: "accessoires",
    label: "Accessoires",
    sections: [
      { title: "Bril", options: GLASSES, view: "150 140 212 160", ...acc("glasses") },
      { title: "Hoofddeksel", options: HEADWEAR, view: "76 20 360 330", ...acc("headwear") },
      { title: "Koptelefoon", options: HEADPHONES, view: "36 20 440 440", ...acc("headphones") },
      { title: "Oorbellen", options: EARRINGS, view: "116 186 280 120", ...acc("earrings") },
      { title: "Piercings", options: PIERCINGS, multi: true, view: "186 150 160 190", note: "Je kan er meerdere kiezen.", ...acc("piercings") },
      { title: "Ketting", options: NECKLACES, view: "136 300 240 180", ...acc("necklace") },
    ],
  },
  {
    id: "tattoos",
    label: "Tattoos",
    sections: [
      {
        title: "Nek",
        options: TATTOOS.filter((t) => t.zone === "nek"),
        multi: true,
        view: "176 290 160 130",
        get: (c) => c.tattoos,
        set: (c, id) => {
          c.tattoos = c.tattoos.includes(id) ? c.tattoos.filter((t) => t !== id) : [...c.tattoos, id];
        },
      },
      {
        title: "Gezicht",
        options: TATTOOS.filter((t) => t.zone === "gezicht"),
        multi: true,
        view: "176 150 180 140",
        get: (c) => c.tattoos,
        set: (c, id) => {
          c.tattoos = c.tattoos.includes(id) ? c.tattoos.filter((t) => t !== id) : [...c.tattoos, id];
        },
      },
      {
        title: "Armen",
        options: TATTOOS.filter((t) => t.zone === "armen"),
        multi: true,
        view: "0 360 512 152",
        note: "Zichtbaar bij een topje, net-shirt of harnas.",
        get: (c) => c.tattoos,
        set: (c, id) => {
          c.tattoos = c.tattoos.includes(id) ? c.tattoos.filter((t) => t !== id) : [...c.tattoos, id];
        },
      },
    ],
  },
  {
    id: "achtergrond",
    label: "Achtergrond",
    sections: [{ title: "Achtergrond", options: BACKGROUNDS, view: "0 0 512 512", ...field("background") }],
  },
];

/** For thumbnails of things on the arms: show them on an outfit where the arms are bare. */
function thumbConfig(base: AvatarConfig, section: Section, id: string) {
  const c = structuredClone(base);
  if (section.multi) {
    // Show each option on its own, switched on.
    if (section.title === "Piercings") c.accessories.piercings = [id];
    else c.tattoos = [id];
  } else section.set(c, id);
  if (section.title === "Armen" && !CLOTHING.find((x) => x.id === c.clothing)?.arms) c.clothing = "topje";
  return c;
}

function Thumb({ config, view, uid }: { config: AvatarConfig; view: string; uid: string }) {
  const svg = useMemo(() => renderAvatarSvg(config, { uid, viewBox: view }), [config, view, uid]);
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
  const [tab, setTab] = useState<Category>("personage");
  const [zoom, setZoom] = useState(1);
  const [saved, setSaved] = useState(artist.avatar ?? null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok?: string; error?: string } | null>(null);
  const viewport = useRef<HTMLDivElement>(null);

  const svg = useMemo(() => renderAvatarSvg(config, { uid: "preview" }), [config]);
  const changed = !saved || JSON.stringify(saved.config) !== JSON.stringify(config);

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
    setHistory((h) => {
      if (!h.length) return h;
      setConfig(h[h.length - 1]);
      return h.slice(0, -1);
    });
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z" && !(e.target instanceof HTMLInputElement)) {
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
        setMessage({ ok: "Voorbeeld: in deze demo wordt niets echt opgeslagen." });
        return;
      }
      const blob = await avatarToBlob(config);
      const imageUrl = await uploadAvatar(artist.id, blob);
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

  const current = TABS.find((t) => t.id === tab)!;
  const tabLabel = current.label.toLowerCase();

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start">
      {/* LEFT: live preview */}
      <section className="flex flex-col gap-4 lg:sticky lg:top-4" aria-label="Voorbeeld">
        <div className="relative overflow-hidden rounded-lg border border-line bg-midnight">
          <div ref={viewport} className={cn("aspect-square", zoom > 1 ? "cursor-grab overflow-auto" : "overflow-hidden")}>
            <div style={{ width: `${zoom * 100}%` }} className="[&>svg]:block [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
          </div>
          <div className="absolute right-3 top-3 flex gap-1 rounded-md bg-midnight/80 p-1 backdrop-blur">
            {[1, 2, 3].map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => setZoom(z)}
                aria-pressed={zoom === z}
                className={cn("h-8 rounded px-2.5 text-sm font-medium", zoom === z ? "bg-lime text-midnight" : "text-silver hover:text-white")}
              >
                {z === 1 ? "Volledig" : `${z}×`}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-end gap-5 rounded-lg border border-line bg-surface p-4">
          {[
            { size: "size-24", label: "DJ-pagina" },
            { size: "size-12", label: "Line-up" },
            { size: "size-8", label: "Klein" },
          ].map((p) => (
            <figure key={p.label} className="flex flex-col items-center gap-2">
              <span className={cn("block overflow-hidden rounded-full border border-line-strong [&>svg]:size-full", p.size)} dangerouslySetInnerHTML={{ __html: svg }} />
              <figcaption className="text-xs text-silver">{p.label}</figcaption>
            </figure>
          ))}
          <p className="ml-auto max-w-44 text-right text-xs text-silver">Zo ziet de avatar eruit als ronde profielfoto.</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" className={buttonClasses({ variant: "secondary", size: "sm" })} onClick={() => apply(randomConfig())}>
            Willekeurig personage
          </button>
          <button type="button" className={buttonClasses({ variant: "secondary", size: "sm" })} onClick={() => apply(randomizeCategory(config, tab))}>
            Willekeurig: {tabLabel}
          </button>
          <button type="button" className={buttonClasses({ variant: "outline", size: "sm" })} onClick={undo} disabled={!history.length}>
            Ongedaan maken
          </button>
          <button type="button" className={buttonClasses({ variant: "outline", size: "sm" })} onClick={() => apply(structuredClone(saved?.config ?? DEFAULT_CONFIG))}>
            Reset
          </button>
        </div>

        <div className="rounded-lg border border-line bg-surface p-4">
          {artist.photoUrl && (
            <p className="mb-3 text-sm text-silver">
              {artist.name} heeft een foto. Die blijft altijd staan: de avatar wordt bewaard, maar de site toont de foto zolang die er is.
            </p>
          )}
          {confirming ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm">De huidige avatar van {artist.name} vervangen?</span>
              <button type="button" className={buttonClasses({ size: "sm" })} onClick={save}>
                Ja, vervangen
              </button>
              <button type="button" className={buttonClasses({ variant: "ghost", size: "sm" })} onClick={() => setConfirming(false)}>
                Annuleren
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className={buttonClasses({ size: "md" })} onClick={save} disabled={busy || (!changed && saved?.kind === "custom")}>
                {busy ? "Bezig met opslaan…" : saved ? "Avatar vervangen" : "Avatar opslaan"}
              </button>
              <span className="text-sm text-silver">
                {saved ? (changed ? "Niet-opgeslagen wijzigingen" : saved.kind === "default" ? "Standaard-avatar" : "Opgeslagen") : "Nog geen avatar"}
              </span>
            </div>
          )}
          {message && <p className={cn("mt-3 text-sm", message.error ? "text-danger" : "text-lime")}>{message.error ?? message.ok}</p>}
        </div>
      </section>

      {/* RIGHT: customisation tabs */}
      <section aria-label="Aanpassen" className="min-w-0">
        <div role="tablist" aria-label="Categorieën" className="mb-4 flex flex-wrap gap-1.5">
          {TABS.map((t, i) => (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={t.id === tab}
              onClick={() => setTab(t.id)}
              className={cn(
                "flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors",
                t.id === tab ? "border-lime bg-lime text-midnight" : "border-line-strong text-silver hover:border-silver hover:text-white",
              )}
            >
              <span className={cn("text-xs", t.id === tab ? "text-midnight/60" : "text-silver/60")}>{i + 1}</span>
              {t.label}
            </button>
          ))}
        </div>

        <div role="tabpanel" className="flex flex-col gap-6 rounded-lg border border-line bg-surface p-4 sm:p-5">
          {current.sections.map((s) => {
            const value = s.get(config);
            const isOn = (id: string) => (Array.isArray(value) ? value.includes(id) : value === id);
            return (
              <div key={s.title}>
                <div className="mb-2.5 flex items-baseline justify-between gap-3">
                  <h3 className="font-semibold">{s.title}</h3>
                  {s.note && <span className="text-xs text-silver">{s.note}</span>}
                </div>
                {s.swatch ? (
                  <div className="flex flex-wrap gap-2.5">
                    {(s.options as ColorOption[]).map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        title={o.label}
                        aria-label={o.label}
                        aria-pressed={isOn(o.id)}
                        onClick={() => update((c) => s.set(c, o.id))}
                        className={cn(
                          "size-10 rounded-full border-2 transition-transform hover:scale-110",
                          isOn(o.id) ? "border-lime ring-2 ring-lime ring-offset-2 ring-offset-surface" : "border-line-strong",
                        )}
                        style={{ background: `linear-gradient(135deg, ${o.color} 55%, ${o.shade} 55%)` }}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 xl:grid-cols-5">
                    {s.options.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        aria-pressed={isOn(o.id)}
                        onClick={() => update((c) => s.set(c, o.id))}
                        className={cn(
                          "group flex flex-col overflow-hidden rounded-md border-2 bg-midnight text-left transition-colors",
                          isOn(o.id) ? "border-lime" : "border-line hover:border-silver",
                        )}
                      >
                        <span className="aspect-square w-full bg-midnight">
                          <Thumb config={thumbConfig(config, s, o.id)} view={s.view ?? "0 0 512 512"} uid={`t-${s.title}-${o.id}`.replace(/\W/g, "")} />
                        </span>
                        <span className={cn("truncate px-2 py-1.5 text-xs", isOn(o.id) ? "bg-lime font-semibold text-midnight" : "text-silver group-hover:text-white")}>{o.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {!demo && (
          <p className="mt-4 text-sm text-silver">
            <Link href={`/djs/${artist.slug}`} className="text-lime hover:underline">
              Bekijk de pagina van {artist.name}
            </Link>{" "}
            · <Link href="/admin/avatars" className="text-lime hover:underline">Terug naar alle DJ&apos;s</Link>
          </p>
        )}
      </section>
    </div>
  );
}
