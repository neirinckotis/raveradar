// Set times ("timetable") for a line-up. Same rules as src/lib/events/set-times.ts.
// A set time is "23:00" or "23:00-01:00" (Belgian time).

const TIME = String.raw`(\d{1,2})(?:[:.hu](\d{2})|[hu](?![a-z]))`;
const SEP = String.raw`\s*(?:-|–|—|tot|to|till|until|>)\s*`;
const RANGE = `${TIME}(?:${SEP}${TIME})?`;
const TIME_FIRST = new RegExp(String.raw`^\s*${RANGE}\s*(?:[|:\-–—•·]\s*)?(.+?)\s*$`, "i");
const TIME_LAST = new RegExp(String.raw`^\s*(.+?)\s*(?:[|:\-–—•·(]\s*)?${RANGE}\s*\)?\s*$`, "i");

function hhmm(h, m) {
  if (h === undefined) return null;
  let hour = Number(h);
  if (hour === 24) hour = 0;
  const min = Number(m ?? "0");
  if (!Number.isInteger(hour) || hour < 0 || hour > 23 || min < 0 || min > 59) return null;
  return `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

function toSetTime(h1, m1, h2, m2) {
  const start = hhmm(h1, m1);
  if (!start) return null;
  const end = h2 !== undefined ? hhmm(h2, m2) : null;
  return end ? `${start}-${end}` : start;
}

/** "23:00 - 01:00 Charlotte de Witte" or "Charlotte de Witte (23u-01u)" -> { name, time: "23:00-01:00" }. */
export function parseSetLine(line) {
  const l = String(line ?? "").replace(/\s+/g, " ").trim();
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

function nightMinutes(time, startTime) {
  const [h, m] = time.split(":").map(Number);
  const [sh, sm] = startTime.split(":").map(Number);
  let t = h * 60 + m;
  if (t < sh * 60 + sm - 6 * 60) t += 24 * 60;
  return t;
}

/** Timed entries in playing order (01:00 after 23:00), untimed ones after them in their own order. */
export function sortBySetTime(items, eventStartTime = "18:00") {
  const timed = items.filter((i) => i.time);
  if (!timed.length) return items;
  const key = (i) => nightMinutes(i.time.slice(0, 5), eventStartTime);
  return [...timed].sort((a, b) => key(a) - key(b)).concat(items.filter((i) => !i.time));
}

/** "2027-01-16T22:00:00Z" -> "23:00" in Belgian time. */
export function belgianTime(iso) {
  if (!iso) return undefined;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return undefined;
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Brussels", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
}
