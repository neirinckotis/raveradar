"use client";

import { useEffect, useState } from "react";

const timeFmt = new Intl.DateTimeFormat("nl-BE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Brussels" });
const dateFmt = new Intl.DateTimeFormat("nl-BE", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Brussels" });

/**
 * Rough sketch of a phone lock screen on top of the preview (Dynamic Island / camera hole, date,
 * clock, flashlight and camera buttons), so you can see what stays visible. Never part of the PNG.
 * Sizes use container units, so it scales with the preview.
 */
export function LockScreenOverlay({ android, safeArea }: { android: boolean; safeArea: { top: number; bottom: number } }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    // Only on the client: the server's clock would not match the visitor's.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 select-none text-white [container-type:size]">
      {android ? (
        <span className="absolute left-1/2 top-[1.6cqh] size-[4.5cqw] -translate-x-1/2 rounded-full bg-black" />
      ) : (
        <span className="absolute left-1/2 top-[1.5cqh] h-[3.6cqh] w-[31cqw] -translate-x-1/2 rounded-full bg-black" />
      )}
      {now && (
        <div className={android ? "absolute left-[8cqw] top-[9cqh] text-left" : "absolute inset-x-0 top-[8.5cqh] text-center"}>
          <p className="font-semibold opacity-90 first-letter:uppercase" style={{ fontSize: "4.6cqw" }}>
            {dateFmt.format(now)}
          </p>
          <p className="font-semibold leading-none tracking-tight opacity-95" style={{ fontSize: android ? "20cqw" : "24cqw" }}>
            {timeFmt.format(now)}
          </p>
        </div>
      )}
      {/* Edge of the zone the template keeps free for the clock. */}
      <span className="absolute inset-x-[6cqw] border-t border-dashed border-white/15" style={{ top: `${safeArea.top * 100}cqh` }} />
      {!android && (
        <>
          <span className="absolute bottom-[4.2cqh] left-[11cqw] grid size-[12cqw] place-items-center rounded-full bg-white/15 backdrop-blur-sm">
            <svg viewBox="0 0 24 24" className="size-[5.5cqw]" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M8 3h8v4l-2 3v11h-4V10L8 7z" />
            </svg>
          </span>
          <span className="absolute bottom-[4.2cqh] right-[11cqw] grid size-[12cqw] place-items-center rounded-full bg-white/15 backdrop-blur-sm">
            <svg viewBox="0 0 24 24" className="size-[5.5cqw]" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M4 8h3l2-2.5h6L17 8h3v11H4z" />
              <circle cx="12" cy="13" r="3.2" />
            </svg>
          </span>
        </>
      )}
      <span className="absolute bottom-[1.2cqh] left-1/2 h-[0.55cqh] w-[34cqw] -translate-x-1/2 rounded-full bg-white/80" />
    </div>
  );
}
