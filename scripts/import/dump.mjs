import { USER_AGENT } from "./scrape.mjs";
const get = async (u) => (await fetch(u, { headers: { "user-agent": USER_AGENT, accept: "text/html" } })).text();
for (const u of (process.env.DUMP_URLS ?? "").split(/\s+/).filter(Boolean)) {
  const t = await get(u);
  console.log(`=== ${u}`);
  for (const m of t.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/g)) console.log(`LD: ${m[1].slice(0, 2500)}`);
  for (const m of t.matchAll(/.{0,200}(?:[Dd]ance|[Pp]arty|[Gg]enre|[Cc]ategor|[Tt]echno|subGenre).{0,200}/g)) console.log(`HIT: ${m[0].replace(/\s+/g, " ")}`);
  const nd = t.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1];
  if (nd) { const d = JSON.parse(nd); console.log(`PAGEPROPS KEYS: ${Object.keys(d.props.pageProps).join(",")}`); console.log(`PP: ${JSON.stringify(d.props.pageProps).replace(/"footerData":\{.*?\}\}\]\}/, "").slice(0, 3000)}`); console.log(`BUILD: ${d.buildId} page ${d.page} query ${JSON.stringify(d.query)}`); }
}
