// Fills in missing map coordinates (locations.lat/lng) with OpenStreetMap's free
// Nominatim geocoder. Runs after the nightly import; at most 1 request per second,
// as Nominatim's usage policy asks. Locations it cannot find are retried next night.
//
//   SUPABASE_SECRET_KEY=… node scripts/import/geocode.mjs
const SUPABASE_URL = process.env.SUPABASE_URL || "https://xnhpuxfkuzzedrbayqnj.supabase.co";
const KEY = process.env.SUPABASE_SECRET_KEY || "";
const UA = "Raves.be event importer (https://github.com/neirinckotis/raves.be)";

async function db(path, init = {}) {
  const headers = { apikey: KEY, "content-type": "application/json", ...(init.headers ?? {}) };
  if (KEY.startsWith("eyJ")) headers.authorization = `Bearer ${KEY}`;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers });
  const body = await res.text();
  if (!res.ok) throw new Error(`database ${res.status}: ${body.slice(0, 300)}`);
  return body ? JSON.parse(body) : null;
}

// Clubs whose imported location has no street: their public address, so the geocoder lands on the right building.
const KNOWN_ADDRESSES = {
  "fuse|brussel": { street: "Blaesstraat 208", postal_code: "1000" },
  "kompass klub|gent": { street: "Nieuwevaart 51", postal_code: "9000" },
  "club vaag|antwerpen": { street: "Rijnkaai 4", postal_code: "2000" },
  "central station antwerp|antwerpen": { street: "Koningin Astridplein 27", postal_code: "2018" },
  "ampere|antwerpen": { street: "Simonsstraat 21", postal_code: "2018" },
  "mirano|brussel": { street: "Leuvensesteenweg 38", postal_code: "1210" },
  "garage klub|antwerpen": { street: "Noorderlaan 72", postal_code: "2030" },
  "chinastraat|gent": { street: "Chinastraat 1", postal_code: "9000" },
  "umi|brussel": { street: "Kaasmarkt 10", postal_code: "1000" },
  "decadance|gent": { street: "Overpoortstraat 76", postal_code: "9000" },
  "club wintercircus|gent": { street: "Lammerstraat 13", postal_code: "9000" },
  "wintercircus|gent": { street: "Lammerstraat 13", postal_code: "9000" },
};
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let last = 0;

async function search(q, country = "BE") {
  const wait = last + 1100 - Date.now();
  if (wait > 0) await sleep(wait);
  last = Date.now();
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=1${/^[A-Z]{2}$/.test(country) && country !== "ZZ" ? `&countrycodes=${country.toLowerCase()}` : ""}&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { headers: { "user-agent": UA, "accept-language": "nl" } });
  if (!res.ok) throw new Error(`nominatim ${res.status}`);
  const [hit] = await res.json();
  // A whole street (no house number in OpenStreetMap) is too vague to find the building: try the next query.
  if (!hit || hit.category === "highway" || hit.category === "boundary" || hit.category === "place") return null;
  const a = hit.address ?? {};
  const street = [a.road ?? a.pedestrian ?? a.square, a.house_number].filter(Boolean).join(" ");
  return { lat: Number(hit.lat), lng: Number(hit.lon), name: hit.display_name, street: street || null, postcode: a.postcode ?? null };
}

if (!KEY) {
  console.log("SUPABASE_SECRET_KEY ontbreekt, geocoderen overgeslagen.");
  process.exit(0);
}

// GEOCODE_AGAIN="Kompass Klub,Fuse": look these up again even if they already have coordinates.
const again = (process.env.GEOCODE_AGAIN ?? "").split(",").map((n) => n.trim()).filter(Boolean);
const rows = await db("locations?select=id,name,street,postal_code,city,country&lat=is.null&limit=60");
if (again.length) {
  const more = await db(`locations?select=id,name,street,postal_code,city,country&name=in.(${again.map((n) => `"${n.replace(/"/g, "")}"`).join(",")})`);
  for (const r of more) if (!rows.some((x) => x.id === r.id)) rows.push(r);
}
console.log(`${rows.length} locaties zonder coördinaten.`);
let found = 0;
for (const l of rows) {
  // Imported streets sometimes carry the city on a second line.
  const known = KNOWN_ADDRESSES[`${norm(l.name)}|${norm(l.city)}`];
  const stored = (l.street ?? "").split("\n")[0].trim();
  // A known address with a house number beats a stored street without one.
  const street = (/\d/.test(stored) ? stored : known?.street) || stored || "";
  const postal = l.postal_code || known?.postal_code || "";
  const place = [postal, l.city].filter(Boolean).join(" ");
  const tries = [street && `${street}, ${place}`, `${l.name}, ${place}`, `${l.name}, ${l.city}`].filter(Boolean);
  let hit = null;
  for (const q of tries) {
    try {
      hit = await search(q, l.country ?? "BE");
    } catch (e) {
      console.log(`  ${l.name}: ${e.message}`);
      break;
    }
    if (hit) break;
  }
  if (!hit) {
    console.log(`  ${l.name} (${l.city}): niet gevonden`);
    continue;
  }
  await db(`locations?id=eq.${l.id}`, { method: "PATCH", headers: { prefer: "return=minimal" }, body: JSON.stringify({
    lat: hit.lat,
    lng: hit.lng,
    // Fill in (or tidy) the address too, from what OpenStreetMap says is at that spot.
    ...(hit.street && /\d/.test(hit.street) ? { street: hit.street } : street && street !== l.street ? { street } : {}),
    ...((l.country ?? "BE") !== "BE" ? {} : /^\d{4}$/.test(hit.postcode ?? "") ? { postal_code: hit.postcode } : !l.postal_code && /^\d{4}$/.test(postal) ? { postal_code: postal } : {}),
  }) });
  found++;
  console.log(`  ${l.name}: ${hit.lat.toFixed(5)}, ${hit.lng.toFixed(5)} (${hit.name.slice(0, 80)})`);
}
console.log(`${found} locaties op de kaart gezet.`);
