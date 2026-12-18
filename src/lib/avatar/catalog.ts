/**
 * DJ Avatar Studio: the component library.
 *
 * Every option here is drawn by render.ts in one fixed style (see STYLE_GUIDE.md
 * next to this file). An avatar is nothing more than a choice per category,
 * stored as JSON (AvatarConfig) so it can be reopened and edited later.
 *
 * Adding an option = add it to the list here + draw it in render.ts.
 * Never rename an existing id: saved avatars refer to them.
 */

export const AVATAR_STYLE_VERSION = 1;

export type Option = { id: string; label: string };
export type ColorOption = Option & { color: string; shade: string };

export const SKIN_TONES: ColorOption[] = [
  { id: "porselein", label: "Porselein", color: "#F7DCCB", shade: "#E3B8A2" },
  { id: "licht", label: "Licht", color: "#F2C9A1", shade: "#DDA77E" },
  { id: "beige", label: "Beige", color: "#E6B184", shade: "#CC9166" },
  { id: "getint", label: "Getint", color: "#CF9A6B", shade: "#B47E52" },
  { id: "olijf", label: "Olijf", color: "#B98656", shade: "#9C6C40" },
  { id: "bruin", label: "Bruin", color: "#986343", shade: "#7C4C30" },
  { id: "donkerbruin", label: "Donkerbruin", color: "#704630", shade: "#58341F" },
  { id: "diep", label: "Diep donker", color: "#4E2F20", shade: "#3A2116" },
];

export const PRESENTATIONS: Option[] = [
  { id: "mannelijk", label: "Mannelijk" },
  { id: "vrouwelijk", label: "Vrouwelijk" },
  { id: "neutraal", label: "Neutraal" },
];

export const BODY_SHAPES: Option[] = [
  { id: "smal", label: "Smal" },
  { id: "normaal", label: "Normaal" },
  { id: "breed", label: "Breed" },
];

export const FACE_SHAPES: Option[] = [
  { id: "ovaal", label: "Ovaal" },
  { id: "rond", label: "Rond" },
  { id: "hoekig", label: "Hoekig" },
  { id: "lang", label: "Lang" },
  { id: "hart", label: "Hartvorm" },
];

export const EYE_STYLES: Option[] = [
  { id: "amandel", label: "Amandel" },
  { id: "rond", label: "Rond" },
  { id: "smal", label: "Smal" },
  { id: "slaperig", label: "Slaperig" },
  { id: "wimpers", label: "Met wimpers" },
  { id: "lachend", label: "Lachend" },
];

export const EYE_COLOURS: ColorOption[] = [
  { id: "donkerbruin", label: "Donkerbruin", color: "#2E1D14", shade: "#140C08" },
  { id: "bruin", label: "Bruin", color: "#6B4226", shade: "#3E2413" },
  { id: "hazel", label: "Hazel", color: "#8C6B2E", shade: "#5A421A" },
  { id: "groen", label: "Groen", color: "#4F7F3B", shade: "#2F5222" },
  { id: "blauw", label: "Blauw", color: "#3C78B5", shade: "#244C78" },
  { id: "grijs", label: "Grijs", color: "#7C8A98", shade: "#4F5A66" },
];

export const EYEBROW_STYLES: Option[] = [
  { id: "streng", label: "Streng" },
  { id: "recht", label: "Recht" },
  { id: "gebogen", label: "Gebogen" },
  { id: "dun", label: "Dun" },
  { id: "borstelig", label: "Borstelig" },
  { id: "snede", label: "Met snede" },
];

export const NOSES: Option[] = [
  { id: "realistisch", label: "Recht" },
  { id: "hoek", label: "Hoekig" },
  { id: "knop", label: "Knopneus" },
  { id: "lang", label: "Lang" },
  { id: "breed", label: "Breed" },
  { id: "haak", label: "Haakneus" },
];

export const MOUTHS: Option[] = [
  { id: "neutraal", label: "Neutraal" },
  { id: "glimlach", label: "Glimlach" },
  { id: "grijns", label: "Grijns" },
  { id: "scheef", label: "Scheve lach" },
  { id: "streng", label: "Streng" },
  { id: "open", label: "Open (roepend)" },
];

export const HAIRSTYLES: Option[] = [
  { id: "warrig", label: "Warrig" },
  { id: "mullet", label: "Mullet" },
  { id: "kort", label: "Kort" },
  { id: "buzzcut", label: "Buzzcut" },
  { id: "fade", label: "Fade" },
  { id: "krullen", label: "Krullen" },
  { id: "steil", label: "Steil, halflang" },
  { id: "lang", label: "Lang" },
  { id: "paardenstaart", label: "Paardenstaart" },
  { id: "pony", label: "Pony" },
  { id: "achterover", label: "Achterover" },
  { id: "kaal", label: "Kaal" },
];

export const HAIR_COLOURS: ColorOption[] = [
  { id: "zwart", label: "Zwart", color: "#1B1B21", shade: "#3C3C48" },
  { id: "donkerbruin", label: "Donkerbruin", color: "#3A281D", shade: "#5C4232" },
  { id: "bruin", label: "Bruin", color: "#6E4730", shade: "#94664A" },
  { id: "rood", label: "Rood", color: "#A5462A", shade: "#C9694A" },
  { id: "blond", label: "Blond", color: "#E0BB70", shade: "#F3D99D" },
  { id: "platina", label: "Platina", color: "#EDE6D3", shade: "#FFFFFF" },
  { id: "grijs", label: "Grijs", color: "#9A9AA3", shade: "#C4C4CB" },
  { id: "lime", label: "Lime", color: "#B7FF35", shade: "#DDFF9C" },
  { id: "roze", label: "Roze", color: "#FF6FAE", shade: "#FFA3CB" },
  { id: "blauw", label: "Blauw", color: "#3F6DF0", shade: "#7896FF" },
];

export const FACIAL_HAIR: Option[] = [
  { id: "geen", label: "Gladgeschoren" },
  { id: "stoppels", label: "Stoppels" },
  { id: "kort", label: "Korte baard" },
  { id: "vol", label: "Volle baard" },
  { id: "snor", label: "Snor" },
  { id: "krulsnor", label: "Krulsnor" },
  { id: "sik", label: "Sik" },
];

export const CLOTHING: (Option & { arms: boolean; group: string })[] = [
  { id: "topje", label: "Topje", arms: true, group: "Basis" },
  { id: "tshirt", label: "T-shirt", arms: false, group: "Basis" },
  { id: "print", label: "T-shirt met print", arms: false, group: "Streetwear" },
  { id: "hoodie", label: "Hoodie", arms: false, group: "Streetwear" },
  { id: "trainingsvest", label: "Trainingsvest", arms: false, group: "Streetwear" },
  { id: "bomber", label: "Bomberjack", arms: false, group: "Jassen" },
  { id: "col", label: "Col (techno)", arms: false, group: "Techno" },
  { id: "net", label: "Net-shirt (techno)", arms: true, group: "Techno" },
  { id: "harnas", label: "Harnas (hardtechno)", arms: true, group: "Hardtechno" },
  { id: "futuristisch", label: "Futuristische jas", arms: false, group: "Futuristisch" },
];

export const CLOTHING_COLOURS: ColorOption[] = [
  { id: "zwart", label: "Zwart", color: "#1C1C23", shade: "#3A3A46" },
  { id: "antraciet", label: "Antraciet", color: "#3D3D49", shade: "#5A5A68" },
  { id: "wit", label: "Wit", color: "#F2F2EE", shade: "#D2D2CC" },
  { id: "lime", label: "Lime", color: "#B7FF35", shade: "#8FCC1F" },
  { id: "rood", label: "Rood", color: "#E2403B", shade: "#B42C28" },
  { id: "navy", label: "Navy", color: "#26335C", shade: "#3C4C80" },
  { id: "kaki", label: "Kaki", color: "#666A3E", shade: "#4D5030" },
  { id: "zand", label: "Zand", color: "#D0BC94", shade: "#B09C74" },
  { id: "paars", label: "Paars", color: "#6D4BD1", shade: "#5236A8" },
  { id: "oranje", label: "Oranje", color: "#F2853A", shade: "#CC6A24" },
];

export const GLASSES: Option[] = [
  { id: "geen", label: "Geen" },
  { id: "rond", label: "Ronde bril" },
  { id: "vierkant", label: "Vierkante bril" },
  { id: "zonnebril", label: "Zonnebril" },
  { id: "vizier", label: "Vizier-zonnebril" },
];

export const HEADWEAR: Option[] = [
  { id: "geen", label: "Geen" },
  { id: "muts", label: "Muts" },
  { id: "pet", label: "Pet" },
  { id: "pet-achterstevoren", label: "Pet achterstevoren" },
  { id: "vissershoed", label: "Vissershoedje" },
];

export const HEADPHONES: Option[] = [
  { id: "geen", label: "Geen" },
  { id: "nek", label: "Om de nek" },
  { id: "hoofd", label: "Op het hoofd" },
];

export const EARRINGS: Option[] = [
  { id: "geen", label: "Geen" },
  { id: "ring", label: "Ringetje (1 oor)" },
  { id: "ringen", label: "Ringetjes (2 oren)" },
  { id: "knopje", label: "Knopjes" },
  { id: "plugs", label: "Zwarte plugs" },
  { id: "kruisje", label: "Kruisje" },
];

export const PIERCINGS: Option[] = [
  { id: "neus", label: "Neusring" },
  { id: "septum", label: "Septum" },
  { id: "wenkbrauw", label: "Wenkbrauw" },
  { id: "lip", label: "Lip" },
];

export const NECKLACES: Option[] = [
  { id: "geen", label: "Geen" },
  { id: "schakel", label: "Schakelketting" },
  { id: "dun", label: "Dunne ketting" },
  { id: "hanger", label: "Ketting met hanger" },
  { id: "choker", label: "Choker" },
];

export const TATTOOS: (Option & { zone: "nek" | "gezicht" | "armen" })[] = [
  { id: "nek-tak", label: "Takje", zone: "nek" },
  { id: "nek-ster", label: "Ster", zone: "nek" },
  { id: "nek-pijl", label: "Pijl", zone: "nek" },
  { id: "gezicht-traan", label: "Traan", zone: "gezicht" },
  { id: "gezicht-kruis", label: "Kruisje", zone: "gezicht" },
  { id: "gezicht-sterren", label: "Sterretjes", zone: "gezicht" },
  { id: "armen-bloem", label: "Bloem", zone: "armen" },
  { id: "armen-pijl", label: "Pijl en bliksem", zone: "armen" },
  { id: "armen-sleeve", label: "Sleeve", zone: "armen" },
];

export const BACKGROUNDS: Option[] = [
  { id: "strepen", label: "Lime strepen" },
  { id: "lime-cirkel", label: "Lime cirkel" },
  { id: "lime", label: "Volledig lime" },
  { id: "donker", label: "Donker" },
  { id: "equalizer", label: "Equalizer" },
  { id: "radar", label: "Radar" },
  { id: "lime-ring", label: "Lime ring" },
];

/** What is stored per DJ (column dj_avatars.config). Keys follow the brief. */
export type AvatarConfig = {
  presentation: string;
  body_shape: string;
  skin_tone: string;
  face_shape: string;
  eye_style: string;
  eye_colour: string;
  eyebrow_style: string;
  nose: string;
  mouth: string;
  hairstyle: string;
  hair_colour: string;
  facial_hair: string;
  clothing: string;
  clothing_colour: string;
  accessories: { glasses: string; headwear: string; headphones: string; earrings: string; piercings: string[]; necklace: string };
  tattoos: string[];
  background: string;
};

/** Matches Otis's studio mockup (2026-12-18): messy brown hair, stubble, sunglasses, black hoodie. */
export const DEFAULT_CONFIG: AvatarConfig = {
  presentation: "mannelijk",
  body_shape: "breed",
  skin_tone: "beige",
  face_shape: "lang",
  eye_style: "amandel",
  eye_colour: "bruin",
  eyebrow_style: "streng",
  nose: "realistisch",
  mouth: "neutraal",
  hairstyle: "warrig",
  hair_colour: "bruin",
  facial_hair: "stoppels",
  clothing: "hoodie",
  clothing_colour: "zwart",
  accessories: { glasses: "zonnebril", headwear: "geen", headphones: "geen", earrings: "plugs", piercings: [], necklace: "geen" },
  tattoos: [],
  background: "strepen",
};

const preset = (label: string, changes: Partial<AvatarConfig>): { label: string; config: AvatarConfig } => ({
  label,
  config: {
    ...DEFAULT_CONFIG,
    accessories: { ...DEFAULT_CONFIG.accessories, glasses: "geen", earrings: "geen" },
    ...changes,
  },
});

/** Ready-made characters to start from (tab Personage). */
export const PRESETS = [
  preset("Warrig", { facial_hair: "geen" }),
  preset("Paardenstaart", {
    presentation: "vrouwelijk",
    body_shape: "smal",
    skin_tone: "getint",
    face_shape: "ovaal",
    hairstyle: "paardenstaart",
    hair_colour: "donkerbruin",
    facial_hair: "geen",
    clothing: "topje",
    eye_style: "wimpers",
    eyebrow_style: "gebogen",
    nose: "knop",
  }),
  preset("Kaal", { hairstyle: "kaal", skin_tone: "bruin", facial_hair: "stoppels", clothing: "tshirt", face_shape: "rond" }),
  preset("Pet en lang haar", {
    hairstyle: "lang",
    hair_colour: "donkerbruin",
    skin_tone: "licht",
    facial_hair: "geen",
    clothing: "tshirt",
    face_shape: "ovaal",
    accessories: { ...DEFAULT_CONFIG.accessories, glasses: "geen", earrings: "geen", headwear: "pet-achterstevoren" },
  }),
  preset("Blond", { presentation: "neutraal", hairstyle: "kort", hair_colour: "blond", skin_tone: "licht", facial_hair: "geen", clothing: "tshirt", face_shape: "ovaal", nose: "knop" }),
  preset("Rave-referentie", {
    body_shape: "normaal",
    skin_tone: "licht",
    face_shape: "ovaal",
    eye_colour: "donkerbruin",
    nose: "hoek",
    hairstyle: "mullet",
    hair_colour: "zwart",
    facial_hair: "geen",
    clothing: "topje",
    accessories: { glasses: "geen", headwear: "geen", headphones: "geen", earrings: "ring", piercings: [], necklace: "schakel" },
    tattoos: ["nek-tak", "armen-bloem", "armen-pijl"],
    background: "lime-cirkel",
  }),
];

const ids = (list: Option[]) => list.map((o) => o.id);
const pickValid = (value: unknown, list: Option[], fallback: string) => (typeof value === "string" && ids(list).includes(value) ? value : fallback);
const pickMany = (value: unknown, list: Option[]) =>
  Array.isArray(value) ? [...new Set(value.filter((v): v is string => typeof v === "string" && ids(list).includes(v)))] : [];

/** Turns anything (old saved JSON, form input) into a valid config. Unknown values fall back to the default. */
export function sanitizeConfig(input: unknown): AvatarConfig {
  const c = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const a = (c.accessories && typeof c.accessories === "object" ? c.accessories : {}) as Record<string, unknown>;
  const d = DEFAULT_CONFIG;
  return {
    presentation: pickValid(c.presentation, PRESENTATIONS, d.presentation),
    body_shape: pickValid(c.body_shape, BODY_SHAPES, d.body_shape),
    skin_tone: pickValid(c.skin_tone, SKIN_TONES, d.skin_tone),
    face_shape: pickValid(c.face_shape, FACE_SHAPES, d.face_shape),
    eye_style: pickValid(c.eye_style, EYE_STYLES, d.eye_style),
    eye_colour: pickValid(c.eye_colour, EYE_COLOURS, d.eye_colour),
    eyebrow_style: pickValid(c.eyebrow_style, EYEBROW_STYLES, d.eyebrow_style),
    nose: pickValid(c.nose, NOSES, d.nose),
    mouth: pickValid(c.mouth, MOUTHS, d.mouth),
    hairstyle: pickValid(c.hairstyle, HAIRSTYLES, d.hairstyle),
    hair_colour: pickValid(c.hair_colour, HAIR_COLOURS, d.hair_colour),
    facial_hair: pickValid(c.facial_hair, FACIAL_HAIR, d.facial_hair),
    clothing: pickValid(c.clothing, CLOTHING, d.clothing),
    clothing_colour: pickValid(c.clothing_colour, CLOTHING_COLOURS, d.clothing_colour),
    accessories: {
      glasses: pickValid(a.glasses, GLASSES, "geen"),
      headwear: pickValid(a.headwear, HEADWEAR, "geen"),
      headphones: pickValid(a.headphones, HEADPHONES, "geen"),
      earrings: pickValid(a.earrings, EARRINGS, "geen"),
      piercings: pickMany(a.piercings, PIERCINGS),
      necklace: pickValid(a.necklace, NECKLACES, "geen"),
    },
    tattoos: pickMany(c.tattoos, TATTOOS),
    background: pickValid(c.background, BACKGROUNDS, d.background),
  };
}

// ---------- randomising ----------

/** Small seeded random generator, so a DJ's default avatar is always the same. */
export function seededRandom(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rand = () => number;
const one = <T,>(r: Rand, list: T[]): T => list[Math.floor(r() * list.length)];
/** Pick with weights: "geen" options get `none` times the weight of the others. */
const maybe = (r: Rand, list: Option[], none = 3) => {
  const pool = list.flatMap((o) => (o.id === "geen" ? Array<Option>(none).fill(o) : [o]));
  return one(r, pool).id;
};

export type Category =
  | "personage"
  | "huid-gezicht"
  | "ogen"
  | "haar"
  | "gezichtshaar"
  | "kleding"
  | "accessoires"
  | "tattoos"
  | "achtergrond";

/** Random values for one category, merged into the current config. */
export function randomizeCategory(config: AvatarConfig, category: Category, r: Rand = Math.random): AvatarConfig {
  const c = structuredClone(config);
  switch (category) {
    case "personage":
      c.presentation = one(r, PRESENTATIONS).id;
      c.body_shape = one(r, BODY_SHAPES).id;
      break;
    case "huid-gezicht":
      c.skin_tone = one(r, SKIN_TONES).id;
      c.face_shape = one(r, FACE_SHAPES).id;
      c.nose = one(r, NOSES).id;
      c.mouth = one(r, MOUTHS.filter((m) => m.id !== "open")).id;
      break;
    case "ogen":
      c.eye_style = one(r, EYE_STYLES).id;
      c.eye_colour = one(r, EYE_COLOURS).id;
      c.eyebrow_style = one(r, EYEBROW_STYLES).id;
      break;
    case "haar": {
      c.hairstyle = one(r, HAIRSTYLES).id;
      // Natural colours most of the time, a rave colour now and then.
      const natural = HAIR_COLOURS.slice(0, 7);
      c.hair_colour = (r() < 0.85 ? one(r, natural) : one(r, HAIR_COLOURS)).id;
      break;
    }
    case "gezichtshaar":
      c.facial_hair = c.presentation === "vrouwelijk" ? "geen" : maybe(r, FACIAL_HAIR, 4);
      break;
    case "kleding":
      c.clothing = one(r, CLOTHING).id;
      c.clothing_colour = (r() < 0.5 ? CLOTHING_COLOURS[0] : one(r, CLOTHING_COLOURS)).id;
      break;
    case "accessoires":
      c.accessories = {
        glasses: maybe(r, GLASSES, 6),
        headwear: maybe(r, HEADWEAR, 6),
        headphones: maybe(r, HEADPHONES, 6),
        earrings: maybe(r, EARRINGS, 3),
        piercings: PIERCINGS.filter(() => r() < 0.1).map((p) => p.id),
        necklace: maybe(r, NECKLACES, 3),
      };
      break;
    case "tattoos":
      c.tattoos = TATTOOS.filter(() => r() < 0.15).map((t) => t.id);
      break;
    case "achtergrond":
      c.background = r() < 0.6 ? "strepen" : one(r, BACKGROUNDS).id;
      break;
  }
  return c;
}

export const CATEGORIES: Category[] = ["personage", "huid-gezicht", "ogen", "haar", "gezichtshaar", "kleding", "accessoires", "tattoos", "achtergrond"];

export function randomConfig(r: Rand = Math.random): AvatarConfig {
  let c = structuredClone(DEFAULT_CONFIG);
  for (const cat of CATEGORIES) c = randomizeCategory(c, cat, r);
  return c;
}

/** The automatic avatar for a DJ without photo: calm, always the same for the same DJ, lime circle like the reference. */
export function defaultConfigFor(seed: string): AvatarConfig {
  const r = seededRandom(seed);
  const c = randomConfig(r);
  c.background = "strepen";
  c.mouth = "neutraal";
  c.tattoos = [];
  c.accessories.headphones = "geen";
  c.accessories.piercings = [];
  return c;
}
