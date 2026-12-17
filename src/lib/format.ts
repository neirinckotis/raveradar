const TIME_ZONE = "Europe/Brussels";
const LOCALE = "nl-BE";

const dayFmt = new Intl.DateTimeFormat(LOCALE, { weekday: "short", day: "numeric", month: "short", timeZone: TIME_ZONE });
const timeFmt = new Intl.DateTimeFormat(LOCALE, { hour: "2-digit", minute: "2-digit", timeZone: TIME_ZONE });
const priceFmt = new Intl.NumberFormat(LOCALE, { style: "currency", currency: "EUR" });

/** "za 16 jan." in Belgian time. */
export function formatDay(iso: string) {
  return dayFmt.format(new Date(iso));
}

/** "23:00" or "23:00 tot 07:00". */
export function formatTimeRange(startIso: string, endIso?: string) {
  const start = timeFmt.format(new Date(startIso));
  return endIso ? `${start} tot ${timeFmt.format(new Date(endIso))}` : start;
}

/** "za 16 jan. · 23:00" */
export function formatEventDate(iso: string) {
  return `${formatDay(iso)} · ${formatTimeRange(iso)}`;
}

export function formatPrice(eur: number) {
  return priceFmt.format(eur);
}

const longDayFmt = new Intl.DateTimeFormat(LOCALE, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: TIME_ZONE });
const monthFmt = new Intl.DateTimeFormat(LOCALE, { month: "short", timeZone: TIME_ZONE });
const dayNumFmt = new Intl.DateTimeFormat(LOCALE, { day: "numeric", timeZone: TIME_ZONE });

/** "zaterdag 16 januari 2027" in Belgian time. */
export function formatLongDay(iso: string) {
  return longDayFmt.format(new Date(iso));
}

/** { day: "16", month: "jan." } for a calendar badge. */
export function formatBadge(iso: string) {
  const d = new Date(iso);
  return { day: dayNumFmt.format(d), month: monthFmt.format(d).replace(".", "") };
}

const dateTimeFmt = new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: TIME_ZONE });

/** "16 jan. 2027, 23:00" in Belgian time. */
export function formatDateTime(iso: string) {
  return dateTimeFmt.format(new Date(iso));
}
