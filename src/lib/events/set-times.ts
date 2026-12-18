/**
 * Set times (timetable) for a line-up. A set time is "23:00" or "23:00-01:00"
 * (Belgian time). The same rules live in scripts/import/timetable.mjs.
 */

const TIME = String.raw`(\d{1,2})(?:[:.hu](\d{2})|[hu](?![a-z]))`;
const SEP = String.raw`\s*(?:-|–|—|tot|to|till|until|>)\s*`;
const RANGE = `${TIME}(?:${SEP}${TIME})?`;
const TIME_FIRST = new RegExp(String.raw`^\s*${RANGE}\s*(?:[|:\-–—•·]\s*)?(.+?)\s*$`, "i");
const TIME_LAST = new RegExp(String.raw`^\s*(.+?)\s*(?:[|:\-–—•·(]\s*)?${RANGE}\s*\)?\s*$`, "i");

function hhmm(h?: string, m?: string) {
  if (h === undefined) return null;
  let hour = Number(h);
  if (hour === 24) hour = 0;
  const min = Number(m ?? "0");
  if (!Number.isInteger(hour) || hour < 0 || hour > 23 || min < 0 || min > 59) return null;
  return `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

function toSetTime(h1?: string, m1?: string, h2?: string, m2?: string) {
  const start = hhmm(h1, m1);
  if (!start) return null;
  const end = h2 !== undefined ? hhmm(h2, m2) : null;
  return end ? `${start}-${end}` : start;
}

/** "23:00 - 01:00 Charlotte de Witte" or "Charlotte de Witte (23u-01u)" -> name + "23:00-01:00". */
export function parseSetLine(line: string): { name: string; time: string | null } {
  const l = line.replace(/\s+/g, " ").trim();
  let m = l.match(TIME_FIRST);
  if (m) {
    const time = toSetTime(m[1], m[2], m[3], m[4]);
    if (time && /\p{L}/u.test(m[5])) return { name: m[5].trim(), time };
  }
  m = l.match(TIME_LAST);
  if (m) {
    const time = toSetTime(m[2], m[3], m[4], m[5]);
    if (time && /\p{L}/u.test(m[1])) return { name: m[1].replace(/[\s|:\-–—•·(]+$/, "").trim(), time };
  }
  return { name: l, time: null };
}

/** "23:00-01:00" -> { start: "23:00", end: "01:00" }. */
export function splitSetTime(time: string | null | undefined) {
  if (!time || !/^\d{2}:\d{2}(-\d{2}:\d{2})?$/.test(time)) return null;
  const [start, end] = time.split("-");
  return { start, end: end ?? null };
}

/** Minutes after the start of the night, so 01:00 comes after 23:00. */
function nightMinutes(time: string, startTime: string) {
  const [h, m] = time.split(":").map(Number);
  const [sh, sm] = startTime.split(":").map(Number);
  let t = h * 60 + m;
  if (t < sh * 60 + sm - 6 * 60) t += 24 * 60;
  return t;
}

/** Puts DJ's with a set time in playing order; DJ's without one keep their order, after them. */
export function sortBySetTime<T extends { time: string | null }>(items: T[], eventStartTime = "18:00"): T[] {
  const timed = items.filter((i) => splitSetTime(i.time));
  if (!timed.length) return items;
  const key = (i: T) => nightMinutes(splitSetTime(i.time)!.start, eventStartTime);
  return [...timed].sort((a, b) => key(a) - key(b)).concat(items.filter((i) => !splitSetTime(i.time)));
}

/** "23:00-01:00" -> "23:00 – 01:00". */
export function formatSetTime(time: string | null | undefined) {
  const t = splitSetTime(time);
  if (!t) return null;
  return t.end ? `${t.start} – ${t.end}` : t.start;
}
