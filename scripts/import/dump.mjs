import { USER_AGENT } from "./scrape.mjs";
const get = async (u) => (await fetch(u, { headers: { "user-agent": USER_AGENT, accept: "text/html" } })).text();
for (const site of ["https://www.afas-dome.be", "https://www.lotto-arena.be"]) {
  const sm = await get(`${site}/sitemap.xml`);
  const ev = [...sm.matchAll(/<loc>([^<]*\/evenement\/[^<]*)<\/loc>\s*<lastmod>([^<]*)/g)].map((m) => [m[1], m[2]]);
  console.log(`=== ${site}: ${ev.length} event-urls; voorbeeld ${ev.slice(0, 5).map((x) => x.join(" ")).join(" | ")}`);
  const codes = new Map();
  for (const [u] of ev.slice(0, 400)) {
    const t = await get(u);
    const c = [...new Set([...t.matchAll(/"(g-[a-z0-9-]+(?::[a-z0-9-]+)?)"/g)].map((m) => m[1]))];
    const start = t.match(/"startDate":"([^"]+)"/)?.[1];
    for (const x of c) codes.set(x, (codes.get(x) ?? 0) + 1);
    if (c.some((x) => x.startsWith("g-party"))) console.log(`PARTY ${start} ${u} ${c.join(",")}`);
    await new Promise((r) => setTimeout(r, 300));
  }
  console.log(`CODES ${site}: ${[...codes].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}=${n}`).join(" ")}`);
}
