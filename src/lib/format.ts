const TIME_ZONE = "Europe/Brussels";

const dayFmt = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: TIME_ZONE,
});
const timeFmt = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: TIME_ZONE,
});
const priceFmt = new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" });

/** "Sat 16 Jan · 23:00" in Belgian time. */
export function formatEventDate(iso: string) {
  const d = new Date(iso);
  return `${dayFmt.format(d)} · ${timeFmt.format(d)}`;
}

export function formatPrice(eur: number) {
  return priceFmt.format(eur);
}
