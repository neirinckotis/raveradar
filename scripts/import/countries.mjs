// Which country an imported event is in. Belgian events go to the main feed, Dutch ones to
// /nederland and everything else to /wereld (Otis, 2026-12-18: organizers like Propaganda and
// Verknipt also play abroad). Unknown means Belgium, like before.

/** ISO code -> Dutch name (also used as "province" for events outside Belgium). */
export const COUNTRY_NAMES = {
  BE: "België", NL: "Nederland", DE: "Duitsland", FR: "Frankrijk", LU: "Luxemburg", GB: "Verenigd Koninkrijk",
  IE: "Ierland", ES: "Spanje", PT: "Portugal", IT: "Italië", AT: "Oostenrijk", CH: "Zwitserland", PL: "Polen",
  CZ: "Tsjechië", SK: "Slowakije", HU: "Hongarije", HR: "Kroatië", SI: "Slovenië", RS: "Servië", RO: "Roemenië",
  BG: "Bulgarije", GR: "Griekenland", DK: "Denemarken", SE: "Zweden", NO: "Noorwegen", FI: "Finland",
  EE: "Estland", LV: "Letland", LT: "Litouwen", MT: "Malta", CY: "Cyprus", TR: "Turkije", US: "Verenigde Staten",
  CA: "Canada", MX: "Mexico", BR: "Brazilië", AR: "Argentinië", AU: "Australië", JP: "Japan", TH: "Thailand",
  AE: "Verenigde Arabische Emiraten", ZA: "Zuid-Afrika", MA: "Marokko", IN: "India", CN: "China", KR: "Zuid-Korea",
};

// Other ways sites write a country (English, French, German, local, ISO-3).
const ALIASES = {
  BE: ["belgium", "belgie", "belgië", "belgique", "belgien", "bel"],
  NL: ["netherlands", "the netherlands", "nederland", "holland", "pays-bas", "niederlande", "nld"],
  DE: ["germany", "deutschland", "allemagne", "duitsland", "deu", "ger"],
  FR: ["france", "frankrijk", "frankreich", "fra"],
  LU: ["luxembourg", "luxemburg", "lux"],
  GB: ["united kingdom", "uk", "england", "scotland", "wales", "great britain", "engeland", "royaume-uni", "gbr"],
  ES: ["spain", "espana", "españa", "spanje", "espagne", "esp"],
  IT: ["italy", "italia", "italie", "italië", "ita"],
  PT: ["portugal", "prt"],
  AT: ["austria", "osterreich", "österreich", "oostenrijk", "aut"],
  CH: ["switzerland", "schweiz", "suisse", "zwitserland", "che"],
  PL: ["poland", "polska", "polen", "pol"],
  CZ: ["czech republic", "czechia", "tsjechie", "tsjechië", "cze"],
  DK: ["denmark", "danmark", "denemarken"],
  SE: ["sweden", "sverige", "zweden"],
  NO: ["norway", "norge", "noorwegen"],
  US: ["united states", "usa", "united states of america", "verenigde staten"],
  HR: ["croatia", "hrvatska", "kroatie", "kroatië"],
  HU: ["hungary", "hongarije", "magyarorszag"],
  GR: ["greece", "griekenland"],
  IE: ["ireland", "ierland"],
  TR: ["turkey", "turkiye", "türkiye", "turkije"],
};

const norm = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const BY_NAME = new Map();
for (const [code, names] of Object.entries(ALIASES)) for (const n of names) BY_NAME.set(norm(n), code);
for (const [code, name] of Object.entries(COUNTRY_NAMES)) BY_NAME.set(norm(name), code);

/** "Netherlands", "NL", "Pays-Bas" -> "NL". Null when it is not a country we know. */
export function countryCode(value) {
  const v = norm(value);
  if (!v) return null;
  if (/^[a-z]{2}$/.test(v)) {
    const code = v.toUpperCase();
    return code === "UK" ? "GB" : COUNTRY_NAMES[code] ? code : null;
  }
  return BY_NAME.get(v) ?? null;
}

/** Country named anywhere in a free-text address ("…, 1101 DS Amsterdam, Netherlands"). */
export function countryInText(text) {
  const t = ` ${norm(text).replace(/[,;|/()]/g, " ")} `;
  if (/ belgi| belgique /.test(t)) return "BE";
  // Not Luxembourg: that is also a Belgian province.
  for (const [name, code] of BY_NAME) if (code !== "LU" && name.length > 3 && t.includes(` ${name} `)) return code;
  // A Dutch postcode: 4 digits + 2 letters.
  if (/\b[1-9]\d{3} ?(?!sa|sd|ss)[a-z]{2}\b/i.test(text ?? "")) return "NL";
  return null;
}

// Cities that only exist abroad (for sites that give a city but no country).
const CITY_COUNTRY = {
  NL: ["amsterdam", "rotterdam", "den haag", "the hague", "'s-gravenhage", "utrecht", "eindhoven", "groningen", "tilburg",
    "breda", "nijmegen", "arnhem", "haarlem", "zwolle", "maastricht", "leiden", "delft", "zoetermeer", "almere", "amersfoort",
    "apeldoorn", "enschede", "den bosch", "'s-hertogenbosch", "best", "biddinghuizen", "hilvarenbeek", "landgraaf",
    "lichtenvoorde", "venlo", "roermond", "heerlen", "leeuwarden", "dordrecht", "zaandam", "hoofddorp", "spaarnwoude",
    "beekse bergen", "weert", "bergen op zoom", "middelburg", "vlissingen", "helmond", "oss", "deventer", "hengelo",
    "alkmaar", "hoorn", "rosmalen", "vught", "schiedam", "vlaardingen", "kerkrade", "lelystad", "assen", "emmen", "sittard", "geleen", "uden", "veghel", "oisterwijk", "goes"],
  DE: ["berlin", "berlijn", "hamburg", "munchen", "münchen", "munich", "koln", "köln", "keulen", "cologne", "frankfurt",
    "dusseldorf", "düsseldorf", "leipzig", "dortmund", "essen", "stuttgart", "bremen", "hannover", "dresden", "aachen",
    "akense", "mannheim", "nurnberg", "nürnberg", "oberhausen", "gelsenkirchen"],
  FR: ["paris", "parijs", "lyon", "marseille", "lille", "rijsel", "bordeaux", "toulouse", "nantes", "strasbourg", "nice"],
  GB: ["london", "londen", "manchester", "birmingham", "glasgow", "edinburgh", "bristol", "leeds", "liverpool"],
  ES: ["barcelona", "madrid", "ibiza", "valencia", "sevilla", "malaga"],
  IT: ["milano", "milan", "milaan", "rome", "roma", "turin", "torino", "napoli", "bologna"],
  PT: ["lisbon", "lisboa", "lissabon", "porto"],
  AT: ["wien", "vienna", "wenen", "salzburg", "graz"],
  CH: ["zurich", "zürich", "geneva", "genève", "geneve", "basel", "bern"],
  PL: ["warsaw", "warszawa", "warschau", "krakow", "kraków", "wroclaw", "gdansk"],
  CZ: ["prague", "praha", "praag", "brno"],
  DK: ["copenhagen", "kobenhavn", "københavn", "kopenhagen"],
  LU: ["luxembourg city", "esch-sur-alzette"],
  US: ["new york", "los angeles", "miami", "chicago", "las vegas", "detroit"],
};
const CITY_TO_COUNTRY = new Map();
for (const [code, cities] of Object.entries(CITY_COUNTRY)) for (const c of cities) CITY_TO_COUNTRY.set(norm(c), code);

/** Country of a city name that only exists abroad, else null (= Belgium or unknown). */
export function countryForCity(city) {
  return CITY_TO_COUNTRY.get(norm(city).replace(/^\d{4}\s*[a-z]{0,2}\s+/, "")) ?? null;
}

/** Dutch name for a country code: "NL" -> "Nederland". */
export const countryName = (code) => COUNTRY_NAMES[code] ?? code;

/** A foreign city named in a text ("… DURO XXL in Barcelona"): { city, country } or null. */
export function foreignCityInText(text) {
  const t = ` ${norm(text).replace(/[^a-z0-9' -]+/g, " ")} `;
  for (const [city, country] of CITY_TO_COUNTRY) {
    if (country !== "NL" && t.includes(` ${city} `)) return { city: city.replace(/(^|[ -])\p{L}/gu, (c) => c.toUpperCase()), country };
  }
  return null;
}
