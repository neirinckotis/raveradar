"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/cn";

const VIEW = 288; // preview size in CSS px
const OUT = 512; // exported image size

type Bg = "transparant" | "zwart" | "wit" | "lime";
const BG: Record<Bg, string | null> = { transparant: null, zwart: "#0b0b0f", wit: "#ffffff", lime: "#b7ff35" };

/**
 * Lets an admin place a logo inside the round pin: drag to move, slider (or
 * scroll) to zoom, pick a background. Starts with the whole logo visible.
 * Returns a square PNG; the round pin shows its inscribed circle.
 */
export function CircleCropper({ src, onCancel, onDone }: { src: string; onCancel: () => void; onDone: (png: Blob) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [bg, setBg] = useState<Bg>("zwart");
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  useEffect(() => {
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.onload = () => setImg(i);
    i.onerror = () => setFailed(true);
    i.src = src;
  }, [src]);

  /** Draws the logo at `size` px; the circle is the inscribed one. */
  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, size: number) => {
      if (!img) return;
      const k = size / VIEW;
      ctx.clearRect(0, 0, size, size);
      const fill = BG[bg];
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fillRect(0, 0, size, size);
      }
      // Base scale: the whole logo fits inside the circle (diagonal of the image ≤ diameter).
      const base = VIEW / Math.hypot(img.naturalWidth, img.naturalHeight);
      const s = base * zoom * k;
      const w = img.naturalWidth * s;
      const h = img.naturalHeight * s;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, size / 2 - w / 2 + offset.x * k, size / 2 - h / 2 + offset.y * k, w, h);
    },
    [img, zoom, offset, bg],
  );

  useEffect(() => {
    const c = canvas.current;
    if (!c || !img) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = VIEW * dpr;
    c.height = VIEW * dpr;
    const ctx = c.getContext("2d");
    if (ctx) draw(ctx, VIEW * dpr);
  }, [draw, img]);

  function save() {
    const out = document.createElement("canvas");
    out.width = OUT;
    out.height = OUT;
    const ctx = out.getContext("2d");
    if (!ctx) return;
    draw(ctx, OUT);
    out.toBlob((b) => b && onDone(b), "image/png");
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Logo bijsnijden" className="fixed inset-0 z-[1000] grid place-items-center bg-black/80 p-4">
      <div className="w-full max-w-sm rounded-lg border border-line-strong bg-midnight p-5">
        <h2 className="text-lg font-semibold">Logo in de cirkel plaatsen</h2>
        <p className="mt-1 text-sm text-silver">Sleep om te verschuiven, zoom met de schuifbalk. Wat in de cirkel staat, komt op de kaart.</p>

        {failed ? (
          <p className="mt-6 text-sm text-danger">Deze afbeelding kon niet geladen worden. Kies een andere.</p>
        ) : (
          <div
            className="relative mx-auto mt-5 cursor-grab touch-none select-none overflow-hidden rounded-md bg-[repeating-conic-gradient(#1f1f29_0_25%,#17171f_0_50%)] bg-[length:16px_16px] active:cursor-grabbing"
            style={{ width: VIEW, height: VIEW }}
            onPointerDown={(e) => {
              (e.target as HTMLElement).setPointerCapture(e.pointerId);
              drag.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (d) setOffset({ x: d.ox + e.clientX - d.x, y: d.oy + e.clientY - d.y });
            }}
            onPointerUp={() => (drag.current = null)}
            onWheel={(e) => setZoom((z) => Math.min(5, Math.max(0.3, z * (e.deltaY < 0 ? 1.08 : 1 / 1.08))))}
          >
            <canvas ref={canvas} style={{ width: VIEW, height: VIEW }} className="block" />
            {/* Everything outside the circle is dimmed: that part will not be visible. */}
            <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_999px_rgb(0_0_0/0.6)] ring-2 ring-lime" />
          </div>
        )}

        <label className="mt-5 flex items-center gap-3 text-sm">
          <span className="w-12 text-silver">Zoom</span>
          <input type="range" min={0.3} max={5} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="flex-1 accent-[#b7ff35]" />
        </label>
        <fieldset className="mt-3 flex items-center gap-2 text-sm">
          <legend className="sr-only">Achtergrond</legend>
          <span className="w-12 text-silver">Achter</span>
          {(Object.keys(BG) as Bg[]).map((b) => (
            <button
              key={b}
              type="button"
              aria-pressed={bg === b}
              onClick={() => setBg(b)}
              className={cn("h-8 rounded-full border px-3 text-xs capitalize", bg === b ? "border-lime text-lime" : "border-line-strong text-silver hover:border-silver")}
            >
              {b}
            </button>
          ))}
        </fieldset>

        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onCancel} className={buttonClasses({ variant: "ghost" })}>
            Annuleren
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setOffset({ x: 0, y: 0 });
            }}
            className={buttonClasses({ variant: "outline" })}
          >
            Herstel
          </button>
          <button type="button" disabled={!img} onClick={save} className={buttonClasses({})}>
            Opslaan
          </button>
        </div>
      </div>
    </div>
  );
}
