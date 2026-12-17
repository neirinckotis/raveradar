"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { LogoLoader } from "@/components/ui/logo-loader";
import { ICON_VIEWBOX, LOGO_VIEWBOX, WORDMARK_BOLD_PATH, WORDMARK_REGULAR_PATH, WORDMARK_TRANSFORM } from "./logo-paths";

const num = (s: string, i: number) => Number(s.match(/-?[\d.]+/g)?.[i]);
const LOGO_W = num(LOGO_VIEWBOX, 2);
const ICON_W = num(ICON_VIEWBOX, 2);
const ICON_H = num(ICON_VIEWBOX, 3);
const TEXT_X = num(WORDMARK_TRANSFORM, 0);
const BASELINE = num(WORDMARK_TRANSFORM, 1);
const TEXT_W = LOGO_W - TEXT_X;
const PLAY_MS = 3200;

/**
 * Logo for the navigation. Clicking (or tapping) it only makes the five bars
 * bounce like an equalizer for a few seconds (the loader animation); it does
 * not navigate (Otis, 2026-12-17).
 * `height` is the logo height in pixels.
 */
export function AnimatedLogo({ height, className }: { height: number; className?: string }) {
  const [playing, setPlaying] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const unit = height / ICON_H;

  return (
    <button
      type="button"
      aria-label="Raves.be"
      className={cn("flex cursor-pointer items-center", className)}
      style={{ height, gap: unit * (TEXT_X - ICON_W) }}
      onClick={() => {
        setPlaying(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setPlaying(false), PLAY_MS);
      }}
    >
      <LogoLoader size={height} label="" playing={playing} />
      <svg viewBox={`0 0 ${TEXT_W} ${ICON_H}`} style={{ height, width: unit * TEXT_W }} aria-hidden="true">
        <g fill="var(--color-white)" transform={`translate(0 ${BASELINE})`}>
          <path d={WORDMARK_BOLD_PATH} />
          <path d={WORDMARK_REGULAR_PATH} />
        </g>
      </svg>
    </button>
  );
}
