/**
 * DJ Avatar Studio: draws an avatar from its config as one SVG string.
 *
 * Pure function, no browser APIs: the same code draws the live preview, the
 * option thumbnails and the final picture that gets saved. All shapes are
 * flat vector layers in the style of the Gemini reference (see STYLE_GUIDE.md):
 * thick near-black outlines, flat colour, one shade tone, no gradients.
 *
 * Canvas: 512 x 512. Head centred on x = 256.
 */
import {
  CLOTHING,
  CLOTHING_COLOURS,
  EYE_COLOURS,
  HAIR_COLOURS,
  SKIN_TONES,
  type AvatarConfig,
  type ColorOption,
} from "./catalog";

// ---------- style constants (keep in sync with STYLE_GUIDE.md) ----------
export const INK = "#0B0B0F"; // all outlines
export const LIME = "#B7FF35";
export const BG = "#0B0B0F";
const LINE = 6; // main outline
const DETAIL = 4; // inner details: ear, folds, nose
const SILVER = "#D9D9E0";
const SILVER_DARK = "#7C7C88";
const TATTOO = "#24303F";
const CX = 256;

type P = [number, number];

const f = (n: number) => Math.round(n * 10) / 10;
const pt = ([x, y]: P) => `${f(x)} ${f(y)}`;
const mx = ([x, y]: P): P => [2 * CX - x, y];
const find = (list: ColorOption[], id: string) => list.find((o) => o.id === id) ?? list[0];

/** Smooth closed path through the points (Catmull-Rom turned into cubic Béziers). */
function smoothClosed(points: P[]) {
  const n = points.length;
  let d = `M${pt(points[0])}`;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    const c1: P = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: P = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${pt(c1)} ${pt(c2)} ${pt(p2)}`;
  }
  return d + "Z";
}

/** Points of the right half (top to chin) mirrored into a full, closed outline. */
function symmetric(right: P[]) {
  // right[0] and right[last] lie on the centre line.
  const left = right.slice(1, -1).reverse().map(mx);
  return smoothClosed([...right, ...left]);
}

/** Hair strands: a zig-zag of tips and roots joined with gently bent curves. */
function strands(points: P[], bend = 6) {
  let d = "";
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const len = Math.hypot(x1 - x0, y1 - y0) || 1;
    const c: P = [(x0 + x1) / 2 + ((y1 - y0) / len) * bend, (y0 + y1) / 2 - ((x1 - x0) / len) * bend];
    d += `Q${pt(c)} ${pt(points[i])}`;
  }
  return d;
}

/** Scalloped edge (curls): small outward arcs between consecutive points. */
function scallop(points: P[], sweep = 1) {
  let d = "";
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const r = Math.hypot(x1 - x0, y1 - y0) * 0.58;
    d += `A${f(r)} ${f(r)} 0 0 ${sweep} ${f(x1)} ${f(y1)}`;
  }
  return d;
}

function mix(a: string, b: string, t: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return "#" + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, "0")).join("");
}
const isDark = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b < 110;
};

const path = (d: string, fill: string, extra = "") => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${LINE}" stroke-linejoin="round" stroke-linecap="round"${extra}/>`;
const line = (d: string, color = INK, width = DETAIL, extra = "") =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;
const circle = (x: number, y: number, r: number, fill: string, width = DETAIL) =>
  `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}" stroke="${INK}" stroke-width="${width}"/>`;
const both = (fn: (side: 1 | -1) => string) => fn(1) + fn(-1);
/** Mirrors a drawing made for the right half onto the left half. */
const mirrored = (svg: string) => svg + `<g transform="translate(${2 * CX} 0) scale(-1 1)">${svg}</g>`;

// ---------- geometry ----------
type Face = { T: number; wt: number; wc: number; wj: number; cw: number; C: number };

const FACES: Record<string, Face> = {
  ovaal: { T: 96, wt: 96, wc: 104, wj: 92, cw: 42, C: 342 },
  rond: { T: 98, wt: 100, wc: 110, wj: 102, cw: 54, C: 334 },
  hoekig: { T: 96, wt: 98, wc: 106, wj: 104, cw: 62, C: 340 },
  lang: { T: 90, wt: 92, wc: 98, wj: 88, cw: 40, C: 352 },
  hart: { T: 96, wt: 104, wc: 106, wj: 82, cw: 30, C: 344 },
};

function faceOf(c: AvatarConfig): Face {
  const face = { ...(FACES[c.face_shape] ?? FACES.ovaal) };
  if (c.presentation === "vrouwelijk") {
    face.wj *= 0.93;
    face.cw *= 0.82;
  }
  return face;
}

const facePath = (fc: Face) =>
  symmetric([
    [CX, fc.T],
    [CX + fc.wt, fc.T + 62],
    [CX + fc.wc, 226],
    [CX + fc.wj, 292],
    [CX + fc.cw, fc.C - 12],
    [CX, fc.C],
  ]);

type Body = { nw: number; S: number };
function bodyOf(c: AvatarConfig): Body {
  const nw = c.presentation === "vrouwelijk" ? 36 : c.presentation === "neutraal" ? 42 : 46;
  const S = ({ smal: 150, normaal: 170, breed: 190 }[c.body_shape] ?? 170) - (c.presentation === "vrouwelijk" ? 12 : 0);
  return { nw, S };
}

/** Right shoulder line from the top of the trapezius to the bottom edge. */
const shoulderR = ({ nw, S }: Body) =>
  `C${CX + nw + 2} 386 ${CX + nw + 24} 394 ${CX + nw + 56} 398` +
  `C${CX + S - 30} 404 ${CX + S + 14} 412 ${CX + S + 30} 448` +
  `C${CX + S + 38} 468 ${CX + S + 42} 490 ${CX + S + 44} 520`;
/** Same line, left side, walked from the bottom edge back up to the neck. */
const shoulderL = ({ nw, S }: Body) =>
  `L${CX - S - 44} 520` +
  `C${CX - S - 42} 490 ${CX - S - 38} 468 ${CX - S - 30} 448` +
  `C${CX - S + 14} 412 ${CX - S - 30 + 0} 404 ${CX - nw - 56} 398` +
  `C${CX - nw - 24} 394 ${CX - nw - 2} 386 ${CX - nw} 368`;

const bodyPath = (b: Body) => `M${CX + b.nw} 280L${CX + b.nw} 368${shoulderR(b)}${shoulderL(b)}Z`;

/** Upper body of shirts and jackets, with a round collar at height `collar`. */
const shirtPath = (b: Body, collar = 420) =>
  `M${CX - b.nw - 4} 384C${CX - b.nw + 2} ${collar - 6} ${CX - 22} ${collar} ${CX} ${collar}` +
  `C${CX + 22} ${collar} ${CX + b.nw - 2} ${collar - 6} ${CX + b.nw + 4} 384` +
  `C${CX + b.nw + 18} 393 ${CX + b.nw + 38} 397 ${CX + b.nw + 56} 398` +
  `C${CX + b.S - 30} 404 ${CX + b.S + 14} 412 ${CX + b.S + 30} 448` +
  `C${CX + b.S + 38} 468 ${CX + b.S + 42} 490 ${CX + b.S + 44} 520` +
  `L${CX - b.S - 44} 520` +
  `C${CX - b.S - 42} 490 ${CX - b.S - 38} 468 ${CX - b.S - 30} 448` +
  `C${CX - b.S + 14} 412 ${CX - b.S - 30} 404 ${CX - b.nw - 56} 398` +
  `C${CX - b.nw - 38} 397 ${CX - b.nw - 18} 393 ${CX - b.nw - 4} 384Z`;

// ---------- layers ----------

function background(id: string) {
  const dark = `<rect width="512" height="512" fill="${BG}"/>`;
  switch (id) {
    case "strepen": {
      // Diagonal lime bands in the corners, like Otis's studio mockup.
      const band = (a: number, w: number) => `<path d="M${a} 0L${a + w} 0L0 ${a + w}L0 ${a}Z" fill="${LIME}"/>`;
      const corner = band(36, 44) + band(118, 26);
      return (
        `<rect width="512" height="512" fill="#1B1B23"/>` +
        corner +
        `<g transform="rotate(180 256 256)">${corner}</g>` +
        `<path d="M0 300L22 278L22 372L0 394Z" fill="${LIME}"/>`
      );
    }
    case "lime":
      return `<rect width="512" height="512" fill="${LIME}"/>`;
    case "donker":
      return `<rect width="512" height="512" fill="#17171F"/><circle cx="256" cy="250" r="206" fill="#1F1F29" stroke="#2A2A35" stroke-width="6"/>`;
    case "equalizer": {
      const heights = [190, 300, 400, 280, 170];
      return (
        dark +
        heights
          .map((h, i) => `<rect x="${f(CX - 220 + i * 88 - 30)}" y="${f(250 - h / 2)}" width="60" height="${h}" rx="30" fill="${LIME}"/>`)
          .join("")
      );
    }
    case "radar":
      return (
        dark +
        `<path d="M256 250L256 30A220 220 0 0 1 446 140Z" fill="${LIME}" opacity="0.22"/>` +
        [70, 130, 190, 250].map((r, i) => `<circle cx="256" cy="250" r="${r}" fill="none" stroke="${LIME}" stroke-width="5" opacity="${1 - i * 0.2}"/>`).join("")
      );
    case "lime-ring":
      return dark + `<circle cx="256" cy="250" r="198" fill="none" stroke="${LIME}" stroke-width="20"/>`;
    default:
      return dark + `<circle cx="256" cy="250" r="204" fill="${LIME}"/>`;
  }
}

// --- hair ---
type Hair = { back?: string; front?: string; shine?: string; top: number };

function hairShapes(style: string, color: ColorOption, skin: ColorOption): Hair {
  const c = color.color;
  const hl = (d: string) => line(d, color.shade, 4);
  const buzz = mix(c, skin.color, 0.45);
  switch (style) {
    case "mullet":
      return {
        top: 56,
        back: path(
          `M256 60C336 58 384 104 384 170C384 226 378 262 396 316` +
            strands([[396, 316], [366, 300], [370, 342], [342, 312], [326, 334], [306, 300], [256, 300], [206, 300], [186, 334], [170, 312], [142, 342], [146, 300], [116, 316]], 4) +
            `C134 262 128 226 128 170C128 104 176 58 256 60Z`,
          c,
        ),
        front: path(
          `M154 222C142 186 140 140 160 106C182 70 224 54 262 56C312 58 352 82 366 126C374 152 370 196 358 222` +
            `L354 178C352 150 344 132 330 122C336 140 334 160 320 176C320 150 308 128 290 120C296 136 292 150 278 160` +
            `C278 140 268 122 250 116C252 128 246 138 232 144C232 130 224 120 212 116C210 136 200 154 180 172` +
            `C184 154 182 142 176 134C172 150 166 166 162 184Z`,
          c,
        ),
        shine: hl("M206 80Q226 72 246 76") + hl("M284 74Q300 76 312 86L302 96") + hl("M180 116Q184 104 194 96"),
      };
    case "warrig": {
      const dark = mix(c, INK, 0.4);
      const dk = (d: string) => line(d, dark, 3.5);
      return {
        top: 34,
        front:
          path(
            `M158 214C150 172 154 134 170 112L178 158C170 176 168 196 166 214Z` +
              `M354 214C362 172 358 134 342 112L334 158C342 176 344 196 346 214Z`,
            buzz,
            ` stroke-width="5"`,
          ) +
          path(
            `M178 160` +
              strands(
                [[178, 160], [152, 118], [180, 108], [158, 70], [198, 80], [196, 40], [228, 64], [246, 26], [264, 58], [300, 30], [304, 64], [344, 50], [334, 88], [374, 86], [350, 114], [370, 140], [342, 142], [336, 168], [318, 140], [300, 166], [286, 134], [264, 160], [252, 130], [230, 158], [222, 130], [200, 164], [194, 136], [178, 160]],
                4,
              ) +
              `Z`,
            c,
          ),
        shine:
          dk("M206 96Q222 84 236 88M262 80Q280 68 294 72M314 96Q326 100 336 112M188 124Q196 116 210 116M280 112Q292 106 304 112M232 118Q244 110 256 112") +
          hl("M214 70Q226 60 238 62") +
          hl("M282 52Q296 50 306 56") +
          hl("M320 76Q332 76 340 82"),
      };
    }
    case "kort":
      return {
        top: 60,
        front: path(
          `M156 214C146 170 150 120 172 92C196 64 228 58 256 60C288 58 322 66 344 92C364 118 368 168 356 214L350 176` +
            strands([[350, 176], [338, 130], [326, 148], [306, 118], [290, 136], [268, 114], [250, 132], [230, 114], [214, 136], [196, 120], [184, 150], [170, 136], [162, 178]], 4) +
            `Z`,
          c,
        ),
        shine: hl("M216 82Q236 74 256 76") + hl("M290 80Q306 84 318 96"),
      };
    case "buzzcut":
      return {
        top: 86,
        front: path(
          `M158 214C150 170 154 124 178 104C200 88 228 86 256 86C284 86 312 88 334 104C358 124 362 170 354 214` +
            `L346 214C346 186 344 160 334 146C306 132 282 128 256 128C230 128 206 132 178 146C168 160 166 186 166 214Z`,
          buzz,
          ` stroke-width="5"`,
        ),
        shine: line("M214 100Q236 94 252 96", mix(buzz, "#FFFFFF", 0.25), 4),
      };
    case "fade":
      return {
        top: 66,
        front:
          path(
            `M158 214C150 170 154 128 176 108L184 150C172 166 168 190 166 214Z` +
              `M354 214C362 170 358 128 336 108L328 150C340 166 344 190 346 214Z`,
            buzz,
            ` stroke-width="5"`,
          ) +
          path(
            `M170 150C164 108 196 68 256 66C316 68 348 108 342 150` +
              strands([[342, 150], [322, 136], [300, 148], [280, 128], [256, 142], [232, 128], [212, 148], [190, 136], [170, 150]], 4) +
              `Z`,
            c,
          ),
        shine: hl("M222 86Q240 80 258 82") + hl("M292 86Q306 92 314 104"),
      };
    case "krullen": {
      const ring: P[] = [[150, 252], [128, 216], [124, 174], [132, 132], [154, 96], [186, 66], [226, 48], [270, 46], [312, 58], [348, 84], [374, 120], [388, 164], [388, 210], [364, 252]];
      const fringe: P[] = [[362, 200], [356, 158], [334, 134], [306, 144], [282, 124], [256, 140], [230, 124], [206, 144], [178, 134], [156, 160], [150, 200]];
      return {
        top: 44,
        back: path(`M150 252${scallop(ring)}L364 300L150 300Z`, c),
        front: path(`M150 200L150 252${scallop(ring)}L362 200${scallop(fringe, 0)}Z`, c),
        shine: hl("M200 72Q214 66 226 70") + hl("M300 70Q314 74 322 84") + hl("M150 150Q150 140 158 132"),
      };
    }
    case "steil":
      return {
        top: 66,
        back: path(`M256 68C330 68 378 110 378 180L384 336L128 336L134 180C134 110 182 68 256 68Z`, c),
        front: path(
          `M256 68C200 70 150 104 146 170L138 334L164 330C160 260 162 180 200 140C222 118 240 108 256 108` +
            `C272 108 290 118 312 140C350 180 352 260 348 330L374 334L366 170C362 104 312 70 256 68Z`,
          c,
        ),
        shine: hl("M190 108Q206 92 226 86") + hl("M300 92Q318 100 330 116") + hl("M160 220L158 290"),
      };
    case "lang":
      return {
        top: 66,
        back: path(`M256 68C330 68 380 110 380 180L392 480L120 480L132 180C132 110 182 68 256 68Z`, c),
        front: path(
          `M256 68C200 70 150 104 146 170L130 470L170 452C160 360 160 186 200 140C222 118 240 108 256 108` +
            `C272 108 290 118 312 140C352 186 352 360 342 452L382 470L366 170C362 104 312 70 256 68Z`,
          c,
        ),
        shine: hl("M190 108Q206 92 226 86") + hl("M300 92Q318 100 330 116") + hl("M156 250L150 380") + hl("M358 260L362 360"),
      };
    case "paardenstaart":
      return {
        top: 72,
        back:
          path(`M330 110C392 120 414 210 396 290C386 340 372 380 384 420C350 396 344 340 352 290C362 230 354 160 318 130Z`, c) +
          `<rect x="318" y="104" width="26" height="20" rx="8" transform="rotate(28 331 114)" fill="${LIME}" stroke="${INK}" stroke-width="${DETAIL}"/>`,
        front: path(
          `M158 212C148 168 152 122 176 98C200 78 228 72 256 72C284 72 312 78 336 98C360 122 364 168 354 212` +
            `L346 176C344 152 334 138 318 132C298 124 278 128 256 132C234 128 214 124 194 132C178 138 168 152 166 176Z`,
          c,
        ),
        shine: hl("M206 92Q232 84 256 86Q280 84 300 90") + hl("M216 108Q240 102 256 104"),
      };
    case "pony":
      return {
        top: 62,
        back: path(`M256 64C330 64 376 108 378 180L384 312L128 312L134 180C136 108 182 64 256 64Z`, c),
        front: path(
          `M146 300C138 240 138 170 152 128C170 82 210 62 256 62C302 62 342 82 360 128C374 170 374 240 366 300L346 296` +
            `C350 250 350 210 350 182` +
            strands([[350, 182], [326, 174], [304, 182], [280, 174], [256, 182], [232, 174], [208, 182], [186, 174], [162, 182]], 3) +
            `C162 210 162 250 166 296Z`,
          c,
        ),
        shine: hl("M196 96Q220 82 246 80") + hl("M300 84Q320 92 334 108") + hl("M206 150L202 168M256 150L256 170M306 150L310 168"),
      };
    case "achterover":
      return {
        top: 54,
        front: path(
          `M158 214C146 160 152 110 180 82C204 58 232 52 258 54C292 54 326 64 346 88C366 116 366 166 354 214` +
            `L346 180C344 152 334 134 316 126C296 118 276 118 256 120C234 118 214 120 196 128C178 136 168 152 166 180Z`,
          c,
        ),
        shine: hl("M196 100Q226 72 262 70") + hl("M226 110Q254 92 292 94") + hl("M296 76Q320 82 336 100"),
      };
    case "kaal":
      return { top: 96 };
    default:
      return { top: 96 };
  }
}

// --- face features (drawn for the right eye/brow, mirrored for the left) ---
function eyes(style: string, colour: ColorOption, presentation: string) {
  const iris = `<circle cx="301" cy="221" r="9.5" fill="${colour.color}"/><circle cx="301" cy="221" r="5" fill="${INK}"/><circle cx="304.5" cy="217.5" r="2.6" fill="#FFFFFF"/>`;
  const lashes = presentation === "vrouwelijk" || style === "wimpers" ? line("M322 214L330 206M318 210L323 202", INK, 4) : "";
  let one: string;
  switch (style) {
    case "rond":
      one =
        `<circle cx="300" cy="222" r="15" fill="#FFFFFF" stroke="${INK}" stroke-width="${DETAIL}"/>` +
        `<circle cx="301" cy="223" r="9" fill="${colour.color}"/><circle cx="301" cy="223" r="4.6" fill="${INK}"/><circle cx="304.5" cy="219.5" r="2.5" fill="#FFFFFF"/>` +
        line("M282 212Q300 198 320 210", INK, 6);
      break;
    case "smal":
      one = path("M280 224Q300 214 322 218Q304 228 280 224Z", colour.shade, ` stroke-width="3"`) + line("M276 222Q298 210 326 216", INK, 6);
      break;
    case "slaperig":
      one =
        `<g><clipPath id="__eye"><path d="M278 224Q298 208 322 216Q304 234 278 224Z"/></clipPath><path d="M278 224Q298 208 322 216Q304 234 278 224Z" fill="#FFFFFF"/>` +
        `<g clip-path="url(#__eye)">${iris}<rect x="270" y="200" width="60" height="21" fill="var(--skin)"/></g></g>` +
        line("M278 224Q304 234 322 216", INK, 3) +
        line("M276 221Q300 216 324 215", INK, 6);
      break;
    case "lachend":
      one = line("M280 226Q300 206 322 222", INK, 6);
      break;
    default: // amandel + wimpers
      one =
        `<clipPath id="__eye"><path d="M278 224Q298 208 322 216Q304 234 278 224Z"/></clipPath>` +
        `<path d="M278 224Q298 208 322 216Q304 234 278 224Z" fill="#FFFFFF"/><g clip-path="url(#__eye)">${iris}</g>` +
        line("M278 224Q304 234 322 216", INK, 3) +
        line("M275 224Q296 206 326 214", INK, 6.5);
  }
  return one + lashes;
}

function brows(style: string, color: string) {
  const fill = (d: string) => `<path d="${d}" fill="${color}" stroke="${color}" stroke-width="3" stroke-linejoin="round"/>`;
  switch (style) {
    case "recht":
      return fill("M276 190L332 186L332 196L276 199Z");
    case "gebogen":
      return fill("M276 196Q300 176 334 190L332 196Q302 186 278 202Z");
    case "dun":
      return line("M278 194Q302 182 332 188", color, 4.5);
    case "borstelig":
      return fill("M274 186L284 182L290 186L300 178L308 182L318 176L326 180L336 182L334 194L278 204Z");
    case "snede":
      return fill("M274 194L330 178Q338 180 333 188L280 205Q272 202 274 194Z") + line("M316 178L322 196", "var(--skin)", 4);
    default: // streng: low at the inside, like the reference
      return fill("M274 194L330 178Q338 180 333 188L280 205Q272 202 274 194Z");
  }
}

function nose(style: string) {
  switch (style) {
    case "realistisch":
      return (
        `<path d="M246 214Q244 244 236 266Q244 270 250 262Q250 238 252 216Z" fill="var(--shade)"/>` +
        line("M238 264Q234 274 246 276") +
        line("M274 264Q278 274 266 276") +
        line("M248 278Q256 282 264 278", INK, 3.5) +
        line("M262 222Q266 244 270 258", "var(--shade)", 3)
      );
    case "knop":
      return line("M248 260Q238 272 252 275") + line("M264 260Q274 272 260 275") + line("M252 275Q256 278 260 275");
    case "lang":
      return line("M262 216L248 274Q258 282 270 275");
    case "breed":
      return line("M244 252Q232 272 248 276Q256 280 264 276Q280 272 268 252");
    case "haak":
      return line("M258 226Q274 250 264 272Q256 280 244 273");
    default: // hoek: the reference L-shape
      return line("M258 232Q256 254 246 268Q256 274 268 269");
  }
}

function mouth(style: string, skin: ColorOption, presentation: string) {
  const lip = presentation === "vrouwelijk" ? mix(skin.shade, "#C0506A", 0.45) : skin.shade;
  const lower = `<path d="M244 312Q256 322 268 312Q256 316 244 312Z" fill="${lip}" stroke="${lip}" stroke-width="3" stroke-linejoin="round"/>`;
  switch (style) {
    case "glimlach":
      return lower + line("M232 298Q256 318 282 298", INK, 5);
    case "grijns":
      return path("M230 296Q256 336 284 296Q256 304 230 296Z", "#5A1E22", ` stroke-width="5"`) + `<path d="M236 299Q256 306 278 299L276 306Q256 312 238 306Z" fill="#FFFFFF"/>`;
    case "scheef":
      return lower + line("M236 305Q260 307 282 292", INK, 5);
    case "streng":
      return lower + line("M238 307Q256 298 274 307", INK, 5);
    case "open":
      return path("M256 292C270 292 274 306 272 316C270 326 242 326 240 316C238 306 242 292 256 292Z", "#5A1E22", ` stroke-width="5"`) + `<path d="M246 318Q256 310 266 318Q256 324 246 318Z" fill="#E36A75"/>`;
    default: // neutraal
      return lower + line("M238 302Q256 300 274 302", INK, 5);
  }
}

function facialHair(style: string, hair: ColorOption, fc: Face, uid: string) {
  const color = hair.color;
  const beardZone = `M40 236L148 240C176 258 196 282 226 284Q256 278 286 284C316 282 336 258 364 240L472 236L472 480L40 480Z`;
  const mouthHole = `M226 303C226 286 286 286 286 303C286 322 226 322 226 303Z`;
  switch (style) {
    case "stoppels":
      return (
        `<defs><pattern id="${uid}stub" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(25)"><circle cx="1.5" cy="1.5" r="1.15" fill="${color}"/><circle cx="4.5" cy="4.5" r="0.9" fill="${color}"/></pattern></defs>` +
        `<g clip-path="url(#${uid}face)"><path d="${beardZone}" fill="${color}" opacity="0.14"/><path d="${beardZone}" fill="url(#${uid}stub)" opacity="0.75"/></g>`
      );
    case "kort":
      return `<g clip-path="url(#${uid}face)"><path d="${beardZone}${mouthHole}" fill="${color}" fill-rule="evenodd"/></g>` + line(mouthHole, INK, 3, ' opacity="0.6"');
    case "vol": {
      const chin = symmetric([
        [CX, 280],
        [CX + 32, 284],
        [CX + fc.wc - 4, 244],
        [CX + fc.wj + 8, 300],
        [CX + fc.cw + 16, fc.C + 18],
        [CX, fc.C + 34],
      ]);
      return path(chin + mouthHole, color, ' fill-rule="evenodd"') + line("M236 334Q240 346 246 352M276 334Q272 346 266 352", hair.shade, 4);
    }
    case "snor":
      return path("M226 300Q236 282 256 288Q276 282 286 300Q270 294 256 296Q242 294 226 300Z", color, ` stroke-width="4"`);
    case "krulsnor":
      return path("M214 290Q220 304 234 296Q244 284 256 290Q268 284 278 296Q292 304 298 290Q298 306 280 304Q268 300 256 298Q244 300 232 304Q214 306 214 290Z", color, ` stroke-width="4"`);
    case "sik":
      return (
        path("M232 298Q240 284 256 290Q272 284 280 298Q268 294 256 295Q244 294 232 298Z", color, ` stroke-width="4"`) +
        path(`M240 322Q256 316 272 322L270 ${fc.C - 4}Q256 ${fc.C + 8} 242 ${fc.C - 4}Z`, color, ` stroke-width="4"`)
      );
    default:
      return "";
  }
}

// --- clothing ---
function clothing(style: string, colour: ColorOption, b: Body, uid: string) {
  const c = colour.color;
  const det = isDark(c) ? colour.shade : mix(c, INK, 0.35);
  const accent = colour.id === "lime" ? INK : LIME;
  const seams = both((s) => line(`M${CX + s * (b.S - 8)} 412C${CX + s * (b.S - 16)} 440 ${CX + s * (b.S - 14)} 480 ${CX + s * (b.S - 8)} 520`, det, DETAIL));
  const collar = (y = 420) => line(`M${CX - b.nw + 4} 388C${CX - b.nw + 10} ${y - 12} ${CX - 18} ${y - 6} ${CX} ${y - 6}C${CX + 18} ${y - 6} ${CX + b.nw - 10} ${y - 12} ${CX + b.nw - 4} 388`, det, DETAIL);
  const shirt = (collarY = 420) => path(shirtPath(b, collarY), c);
  switch (style) {
    case "tshirt":
      return shirt() + collar() + seams;
    case "print": {
      const heights = [14, 28, 42, 26, 14];
      const bars = heights.map((h, i) => `<rect x="${CX - 44 + i * 18 - 5}" y="${470 - h / 2}" width="10" height="${h}" rx="5" fill="${isDark(c) ? LIME : INK}"/>`).join("");
      return shirt() + collar() + seams + bars;
    }
    case "hoodie":
      return (
        shirt(430) +
        seams +
        path(
          `M${CX - b.nw - 4} 356C${CX - b.nw - 2} 396 ${CX - 22} 420 ${CX} 424C${CX + 22} 420 ${CX + b.nw + 2} 396 ${CX + b.nw + 4} 356` +
            `C${CX + b.nw + 30} 360 ${CX + b.nw + 64} 384 ${CX + b.nw + 66} 404C${CX + b.nw + 40} 432 ${CX + 30} 458 ${CX} 460` +
            `C${CX - 30} 458 ${CX - b.nw - 40} 432 ${CX - b.nw - 66} 404C${CX - b.nw - 64} 384 ${CX - b.nw - 30} 360 ${CX - b.nw - 4} 356Z`,
          colour.shade,
        ) +
        both((s) => line(`M${CX + s * 16} 440L${CX + s * 20} 498`, INK, 7) + line(`M${CX + s * 16} 440L${CX + s * 20} 498`, isDark(c) ? "#F2F2EE" : c, 3))
      );
    case "trainingsvest":
      return (
        shirt(404) +
        both((s) =>
          [8, 22].map((o) => line(`M${CX + s * (b.S - o + 6)} 414C${CX + s * (b.S - o + 22)} 446 ${CX + s * (b.S - o + 26)} 480 ${CX + s * (b.S - o + 30)} 520`, isDark(c) ? "#F2F2EE" : INK, 7)).join(""),
        ) +
        path(`M${CX - b.nw - 6} 366L${CX - b.nw - 6} 398Q${CX} 414 ${CX + b.nw + 6} 398L${CX + b.nw + 6} 366Q${CX} 380 ${CX - b.nw - 6} 366Z`, c, ` stroke-width="5"`) +
        line(`M${CX} 380L${CX} 520`, INK, 5) +
        `<rect x="${CX - 5}" y="402" width="10" height="20" rx="3" fill="${SILVER}" stroke="${INK}" stroke-width="3"/>`
      );
    case "bomber": {
      const inner = isDark(c) ? "#F2F2EE" : "#1C1C23";
      return (
        shirt(404) +
        seams +
        path(`M${CX - b.nw + 4} 392L${CX - 26} 520L${CX + 26} 520L${CX + b.nw - 4} 392Q${CX} 420 ${CX - b.nw + 4} 392Z`, inner, ` stroke-width="5"`) +
        line(`M${CX - b.nw + 2} 386Q${CX} 412 ${CX + b.nw - 2} 386`, colour.shade, 10) +
        line(`M${CX - b.nw + 4} 392L${CX - 26} 520M${CX + b.nw - 4} 392L${CX + 26} 520`, INK, 5) +
        `<circle cx="${CX + b.S - 58}" cy="452" r="15" fill="${accent}" stroke="${INK}" stroke-width="4"/>` +
        [6, 11, 16, 10, 6].map((h, i) => `<rect x="${CX + b.S - 69 + i * 5}" y="${452 - h / 2}" width="3" height="${h}" rx="1.5" fill="${accent === LIME ? INK : LIME}"/>`).join("")
      );
    }
    case "col":
      return (
        shirt(400) +
        seams +
        path(`M${CX - b.nw - 8} 334L${CX - b.nw - 12} 396Q${CX} 414 ${CX + b.nw + 12} 396L${CX + b.nw + 8} 334Q${CX} 346 ${CX - b.nw - 8} 334Z`, c) +
        line(`M${CX - b.nw - 8} 356Q${CX} 368 ${CX + b.nw + 8} 356M${CX - b.nw - 10} 376Q${CX} 390 ${CX + b.nw + 10} 376`, det, DETAIL)
      );
    case "net": {
      const pat = `<pattern id="${uid}mesh" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0L0 18M0 0L18 0" stroke="${c === "#F2F2EE" ? "#D2D2CC" : c}" stroke-width="3.5"/></pattern>`;
      return `<defs>${pat}</defs>` + path(shirtPath(b, 430), `url(#${uid}mesh)`) + collar(430).replace(det, c);
    }
    case "harnas": {
      const strap = (d: string) => line(d, INK, 15) + line(d, c === "#1C1C23" ? "#2B2B33" : c, 9);
      return (
        line(`M${CX - 46} 430Q${CX - 30} 440 ${CX - 8} 436M${CX + 46} 430Q${CX + 30} 440 ${CX + 8} 436`, "var(--shade)", 4) +
        strap(`M${CX - b.nw - 28} 396L${CX} 478L${CX + b.nw + 28} 396`) +
        strap(`M${CX - b.S + 14} 490L${CX + b.S - 14} 490`) +
        strap(`M${CX} 478L${CX} 520`) +
        `<circle cx="${CX}" cy="482" r="13" fill="none" stroke="${INK}" stroke-width="10"/><circle cx="${CX}" cy="482" r="13" fill="none" stroke="${SILVER}" stroke-width="5"/>`
      );
    }
    case "futuristisch":
      return (
        shirt(404) +
        seams +
        line(`M${CX - b.S + 6} 470L${CX + b.S - 6} 470`, INK, 16) +
        line(`M${CX - b.S + 6} 470L${CX + b.S - 6} 470`, accent, 9) +
        path(`M${CX - b.nw - 12} 402L${CX - b.nw - 16} 326Q${CX - b.nw + 10} 318 ${CX - 2} 330L${CX - 2} 408Z`, colour.shade) +
        path(`M${CX + b.nw + 12} 402L${CX + b.nw + 16} 320Q${CX + b.nw - 10} 312 ${CX - 6} 326L${CX + 10} 410Z`, c) +
        line(`M${CX + 10} 410Q${CX + 50} 450 ${CX + 74} 520`, INK, 5) +
        line(`M${CX + b.nw + 12} 330L${CX + b.nw + 12} 396`, accent, 4)
      );
    default: {
      // topje (tank top, like the reference)
      const t = (x: number) => CX + x;
      return path(
        `M${t(-b.nw - 8)} 389C${t(-b.nw - 4)} 440 ${t(-34)} 462 ${t(0)} 462C${t(34)} 462 ${t(b.nw + 4)} 440 ${t(b.nw + 8)} 389` +
          `L${t(b.nw + 50)} 398C${t(b.nw + 52)} 440 ${t(b.S - 36)} 452 ${t(b.S - 26)} 520L${t(-b.S + 26)} 520` +
          `C${t(-b.S + 36)} 452 ${t(-b.nw - 52)} 440 ${t(-b.nw - 50)} 398Z`,
        c,
      ) + line(`M${t(-b.nw + 2)} 400C${t(-b.nw + 4)} 432 ${t(-26)} 450 ${t(0)} 450C${t(26)} 450 ${t(b.nw - 4)} 432 ${t(b.nw - 2)} 400`, det, 3.5);
    }
  }
}

function necklace(style: string, b: Body) {
  const curve = `M${CX - b.nw - 2} 384C${CX - b.nw + 4} 420 ${CX - 24} 436 ${CX} 436C${CX + 24} 436 ${CX + b.nw - 4} 420 ${CX + b.nw + 2} 384`;
  switch (style) {
    case "schakel":
      return line(curve, INK, 14) + line(curve, SILVER, 8) + line(curve, SILVER_DARK, 8, ' stroke-dasharray="3 6" stroke-linecap="butt"');
    case "dun":
      return line(curve, INK, 6) + line(curve, SILVER, 3);
    case "hanger":
      return (
        line(curve, INK, 6) +
        line(curve, SILVER, 3) +
        `<rect x="${CX - 9}" y="434" width="18" height="24" rx="5" fill="${LIME}" stroke="${INK}" stroke-width="4"/>` +
        line(`M${CX - 3} 442L${CX - 3} 450M${CX + 3} 440L${CX + 3} 452`, INK, 2.5)
      );
    case "choker":
      return line(`M${CX - b.nw - 1} 344Q${CX} 362 ${CX + b.nw + 1} 344`, INK, 13) + line(`M${CX - b.nw - 1} 344Q${CX} 362 ${CX + b.nw + 1} 344`, "#26262E", 7) + `<circle cx="${CX}" cy="360" r="6" fill="none" stroke="${SILVER}" stroke-width="3"/>`;
    default:
      return "";
  }
}

function tattoos(list: string[], b: Body, fc: Face, clothingId: string) {
  const ink = (d: string, w = 3) => line(d, TATTOO, w, ' opacity="0.9"');
  const star = (x: number, y: number, r: number) => {
    const pts = Array.from({ length: 10 }, (_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.45 : r;
      return `${f(x + Math.cos(a) * rr)} ${f(y + Math.sin(a) * rr)}`;
    });
    return ink(`M${pts.join("L")}Z`, 2.6);
  };
  const armsVisible = CLOTHING.find((c) => c.id === clothingId)?.arms ?? false;
  let out = "";
  const nx = CX + b.nw - 18; // right side of the neck
  if (list.includes("nek-tak")) out += ink(`M${nx - 6} 388Q${nx} 360 ${nx + 4} 332`) + ink(`M${nx - 2} 368Q${nx + 12} 362 ${nx + 14} 350M${nx + 1} 352Q${nx - 10} 344 ${nx - 10} 334M${nx - 4} 380Q${nx - 16} 376 ${nx - 18} 366`);
  if (list.includes("nek-ster")) out += star(nx, 360, 13);
  if (list.includes("nek-pijl")) out += ink(`M${CX - b.nw + 18} 392L${CX - b.nw + 18} 336M${CX - b.nw + 10} 346L${CX - b.nw + 18} 334L${CX - b.nw + 26} 346M${CX - b.nw + 12} 392L${CX - b.nw + 18} 382L${CX - b.nw + 24} 392`);
  if (list.includes("gezicht-traan")) out += `<path d="M211 244Q205 254 211 258Q217 254 211 244Z" fill="${TATTOO}"/>`;
  if (list.includes("gezicht-kruis")) out += ink(`M${CX + fc.wt - 14} 176L${CX + fc.wt - 14} 194M${CX + fc.wt - 20} 182L${CX + fc.wt - 8} 182`, 3);
  if (list.includes("gezicht-sterren")) out += star(334, 240, 6) + star(322, 256, 4);
  if (armsVisible) {
    const ax = (s: 1 | -1) => CX + s * (b.S + 12);
    if (list.includes("armen-bloem")) {
      const x = ax(1);
      out += [0, 72, 144, 216, 288].map((a) => `<circle cx="${f(x + Math.cos((a * Math.PI) / 180) * 9)}" cy="${f(492 + Math.sin((a * Math.PI) / 180) * 9)}" r="6.5" fill="none" stroke="${TATTOO}" stroke-width="3" opacity="0.9"/>`).join("") + `<circle cx="${f(x)}" cy="492" r="4" fill="${TATTOO}"/>`;
      out += ink(`M${x - 2} 452Q${x + 10} 444 ${x + 4} 432M${x + 4} 452Q${x - 8} 444 ${x - 2} 434`);
    }
    if (list.includes("armen-pijl")) {
      const x = ax(-1);
      out += ink(`M${x + 4} 500L${x - 6} 446M${x - 14} 456L${x - 6} 444L${x + 2} 454`) + ink(`M${x - 14} 516L${x - 4} 498L${x - 12} 498L${x - 2} 482`);
    }
    if (list.includes("armen-sleeve")) {
      out += both((s) => {
        const x = ax(s);
        return ink(`M${x - 18} 458Q${x} 450 ${x + 20} 462M${x - 20} 478Q${x} 470 ${x + 22} 482M${x - 22} 498Q${x} 490 ${x + 24} 502`, 4) + ink(`M${x - 8} 462L${x - 4} 476M${x + 8} 466L${x + 4} 478M${x - 10} 484L${x - 6} 496M${x + 10} 488L${x + 6} 500`, 3);
      });
    }
  }
  return out;
}

function earrings(style: string, fc: Face) {
  const ex = (s: 1 | -1) => CX + s * (fc.wc + 12);
  const ring = (s: 1 | -1) => `<circle cx="${ex(s)}" cy="268" r="8" fill="none" stroke="${INK}" stroke-width="8"/><circle cx="${ex(s)}" cy="268" r="8" fill="none" stroke="${SILVER}" stroke-width="4"/>`;
  switch (style) {
    case "ring":
      return ring(1);
    case "ringen":
      return both(ring);
    case "knopje":
      return both((s) => circle(ex(s), 260, 5, SILVER, 3));
    case "plugs":
      return both((s) => circle(ex(s), 258, 7.5, "#141418", 3) + `<circle cx="${ex(s)}" cy="258" r="3.5" fill="#3A3A44"/>`);
    case "kruisje":
      return both((s) => line(`M${ex(s)} 262L${ex(s)} 290M${ex(s) - 7} 272L${ex(s) + 7} 272`, INK, 7) + line(`M${ex(s)} 262L${ex(s)} 290M${ex(s) - 7} 272L${ex(s) + 7} 272`, SILVER, 3.5));
    default:
      return "";
  }
}

function piercings(list: string[]) {
  let out = "";
  const ringArc = (d: string) => line(d, INK, 6) + line(d, SILVER, 3);
  if (list.includes("neus")) out += ringArc("M266 266A6 6 0 1 1 262 276");
  if (list.includes("septum")) out += ringArc("M250 276Q256 288 262 276");
  if (list.includes("wenkbrauw")) out += circle(334, 176, 3.6, SILVER, 2.5) + circle(338, 196, 3.6, SILVER, 2.5);
  if (list.includes("lip")) out += ringArc("M268 310A6 6 0 1 1 262 322");
  return out;
}

function glasses(style: string) {
  const arms = both((s) => line(`M${CX + s * 72} 214L${CX + s * 104} 208`, INK, 5));
  switch (style) {
    case "rond":
      return both((s) => `<circle cx="${CX + s * 44}" cy="222" r="27" fill="#FFFFFF" fill-opacity="0.12" stroke="${INK}" stroke-width="6"/>`) + line("M238 216Q256 206 274 216", INK, 5) + arms;
    case "vierkant":
      return both((s) => `<rect x="${CX + s * 44 - 30}" y="200" width="60" height="44" rx="10" fill="#FFFFFF" fill-opacity="0.12" stroke="${INK}" stroke-width="6"/>`) + line("M240 214Q256 206 272 214", INK, 5) + arms;
    case "zonnebril":
      return both((s) => `<path d="M${CX + s * 12} 203L${CX + s * 78} 200L${CX + s * 74} 234Q${CX + s * 72} 242 ${CX + s * 62} 242L${CX + s * 26} 242Q${CX + s * 16} 242 ${CX + s * 15} 234Z" fill="#15151B" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>`) + both((s) => line(`M${CX + s * 58} 214L${CX + s * 66} 222`, s > 0 ? LIME : "#FFFFFF", 3, ' opacity="0.8"')) + line("M240 207L272 207", INK, 7) + arms;
    case "vizier":
      return path("M176 206Q256 192 336 206Q340 232 318 242Q290 246 268 236Q256 230 244 236Q222 246 194 242Q172 232 176 206Z", "#15151B") + line("M196 214Q256 204 318 214", LIME, 4, ' opacity="0.85"') + arms;
    default:
      return "";
  }
}

function headwear(style: string, colour: ColorOption) {
  const c = colour.color;
  const det = isDark(c) ? colour.shade : mix(c, INK, 0.3);
  switch (style) {
    case "muts":
      return (
        path("M152 160C146 82 196 42 256 42C316 42 366 82 360 160Z", c) +
        `<rect x="144" y="138" width="224" height="38" rx="14" fill="${c}" stroke="${INK}" stroke-width="${LINE}"/>` +
        line([170, 194, 218, 242, 266, 290, 314, 338].map((x) => `M${x} 146L${x} 168`).join(""), det, 3) +
        line("M200 76Q226 62 256 62", det, 4)
      );
    case "pet":
      return (
        path("M156 150C152 82 200 50 256 50C312 50 360 82 356 150Z", c) +
        line("M256 52L256 148M206 62Q196 100 200 146M306 62Q316 100 312 146", det, 3.5) +
        circle(256, 52, 6, c, 4) +
        path("M150 146Q256 126 362 146Q372 170 350 174Q256 160 162 174Q140 170 150 146Z", colour.shade)
      );
    case "pet-achterstevoren":
      return (
        path("M154 150C150 82 200 50 256 50C312 50 362 82 358 150L290 150Q290 124 256 124Q222 124 222 150Z", c) +
        line("M206 62Q196 100 200 146M306 62Q316 100 312 146", det, 3.5) +
        circle(256, 52, 6, c, 4) +
        line("M228 138L284 138", det, 5)
      );
    case "vissershoed":
      return (
        path("M172 156C172 80 210 60 256 60C302 60 340 80 340 156Z", c) +
        path("M130 176C160 138 352 138 382 176C360 192 152 192 130 176Z", colour.shade) +
        line("M176 140Q256 128 336 140", det, 4)
      );
    default:
      return "";
  }
}

const HAT_BRIM: Record<string, number> = { muts: 156, pet: 146, "pet-achterstevoren": 146, vissershoed: 160 };
const HAT_TOP: Record<string, number> = { muts: 42, pet: 46, "pet-achterstevoren": 46, vissershoed: 58 };

function headphonesOnHead(top: number) {
  const band = `M140 226C132 ${top + 40} 196 ${top - 8} 256 ${top - 8}C316 ${top - 8} 380 ${top + 40} 372 226`;
  const cup = (s: 1 | -1) => `<rect x="${CX + s * 116 - 22}" y="190" width="44" height="76" rx="18" fill="#1C1C23" stroke="${INK}" stroke-width="${LINE}"/>` + line(`M${CX + s * 116 + s * 10} 202L${CX + s * 116 + s * 10} 254`, LIME, 4);
  return line(band, INK, 18) + line(band, "#2B2B33", 10) + both(cup);
}

function headphonesNeck(b: Body) {
  const cup = (s: 1 | -1) => `<ellipse cx="${CX + s * (b.nw + 30)}" cy="398" rx="24" ry="30" transform="rotate(${s * -28} ${CX + s * (b.nw + 30)} 398)" fill="#1C1C23" stroke="${INK}" stroke-width="${LINE}"/>` + `<ellipse cx="${CX + s * (b.nw + 30)}" cy="398" rx="13" ry="18" transform="rotate(${s * -28} ${CX + s * (b.nw + 30)} 398)" fill="none" stroke="${LIME}" stroke-width="4"/>`;
  return both(cup);
}

const ears = (fc: Face, skin: ColorOption) =>
  mirrored(path(`M${CX + fc.wc - 14} 202C${CX + fc.wc + 22} 186 ${CX + fc.wc + 32} 250 ${CX + fc.wc - 6} 264`, skin.color) + line(`M${CX + fc.wc + 1} 212C${CX + fc.wc + 16} 214 ${CX + fc.wc + 16} 240 ${CX + fc.wc + 1} 248`, skin.shade, DETAIL) + line(`M${CX + fc.wc + 1} 212C${CX + fc.wc + 16} 214 ${CX + fc.wc + 16} 240 ${CX + fc.wc + 1} 248`, INK, 3));

// ---------- the whole avatar ----------

export type RenderOptions = {
  /** Unique prefix for the ids inside the SVG (needed when several avatars are on one page). */
  uid?: string;
  /** Part of the canvas to show, for thumbnails: "x y w h". */
  viewBox?: string;
  size?: number;
  /** Leave out the background (thumbnails on a card). */
  transparent?: boolean;
  /** Face without eyes, nose, mouth and glasses: thumbnails for hair and beards. */
  blank?: boolean;
};

export function renderAvatarSvg(config: AvatarConfig, opts: RenderOptions = {}) {
  const uid = (opts.uid ?? "av") + "-";
  const skin = find(SKIN_TONES, config.skin_tone);
  const hairC = find(HAIR_COLOURS, config.hair_colour);
  const eyeC = find(EYE_COLOURS, config.eye_colour);
  const clothC = find(CLOTHING_COLOURS, config.clothing_colour);
  const fc = faceOf(config);
  const b = bodyOf(config);
  const acc = config.accessories;
  const hair = hairShapes(config.hairstyle, hairC, skin);
  const browColor = config.hairstyle === "kaal" || isDark(hairC.color) ? mix(hairC.color, INK, 0.25) : mix(hairC.color, INK, 0.35);

  // Hair is scaled to the head width; under a hat it is cut off at the brim.
  const fx = fc.wt / 96;
  const hairT = `translate(${CX} ${fc.T - 96}) scale(${f(fx)} 1) translate(${-CX} 0)`;
  const brim = HAT_BRIM[acc.headwear];
  const hairClip = brim ? ` clip-path="url(#${uid}hat)"` : "";
  const face = facePath(fc);
  const body = bodyPath(b);

  const defs =
    `<defs><clipPath id="${uid}face"><path d="${face}"/></clipPath><clipPath id="${uid}body"><path d="${body}"/></clipPath>` +
    (brim ? `<clipPath id="${uid}hat"><rect x="0" y="${brim}" width="512" height="512"/></clipPath>` : "") +
    `</defs>`;

  const featureSkin = "";
  const eyesSvg = mirrored(eyes(config.eye_style, eyeC, config.presentation)).replaceAll("__eye", `${uid}eye`);

  const parts = [
    opts.transparent ? "" : background(config.background),
    hair.back ? `<g${hairClip}><g transform="${hairT}">${hair.back}</g></g>` : "",
    acc.headphones === "nek" ? line(`M${CX - b.nw - 34} 380Q${CX - b.nw} 320 ${CX} 318Q${CX + b.nw} 320 ${CX + b.nw + 34} 380`, INK, 16) + line(`M${CX - b.nw - 34} 380Q${CX - b.nw} 320 ${CX} 318Q${CX + b.nw} 320 ${CX + b.nw + 34} 380`, "#2B2B33", 9) : "",
    config.clothing === "hoodie" ? path(`M${CX - b.nw - 70} 410C${CX - b.nw - 60} 350 ${CX - b.nw - 10} 326 ${CX} 326C${CX + b.nw + 10} 326 ${CX + b.nw + 60} 350 ${CX + b.nw + 70} 410Z`, clothC.shade) : "",
    // body, neck and arms
    path(body, skin.color),
    `<g clip-path="url(#${uid}body)"><path d="${face}" transform="translate(0 24)" fill="${skin.shade}"/></g>`,
    both((s) => line(`M${CX + s * (b.S - 22)} 520C${CX + s * (b.S - 20)} 496 ${CX + s * (b.S - 22)} 476 ${CX + s * (b.S - 14)} 456`, skin.shade, DETAIL)),
    `<g ${featureSkin}>${tattoos(config.tattoos.filter((t) => !t.startsWith("gezicht")), b, fc, config.clothing)}</g>`,
    `<g ${featureSkin}>${clothing(config.clothing, clothC, b, uid)}</g>`,
    necklace(acc.necklace, b),
    acc.headphones === "nek" ? headphonesNeck(b) : "",
    // head
    ears(fc, skin),
    earrings(acc.earrings, fc),
    // Face with flat cel shading: a crescent of shade on the left, cheekbone hints.
    path(face, skin.shade),
    `<g clip-path="url(#${uid}face)"><path d="${face}" transform="translate(13 -4)" fill="${skin.color}"/></g>`,
    both((s) => line(`M${CX + s * (fc.wc - 20)} 250Q${CX + s * (fc.wc - 26)} 260 ${CX + s * (fc.wc - 36)} 266`, skin.shade, 3.5, ' opacity="0.7"')),
    `<path d="${face}" fill="none" stroke="${INK}" stroke-width="${LINE}" stroke-linejoin="round"/>`,
    config.hairstyle === "kaal" ? line(`M206 ${fc.T + 22}Q228 ${fc.T + 10} 252 ${fc.T + 12}`, "#FFFFFF", 5, ' opacity="0.45"') : "",
    opts.blank ? "" : tattoos(config.tattoos.filter((t) => t.startsWith("gezicht")), b, fc, config.clothing),
    opts.blank ? "" : `<g ${featureSkin}>${mouth(config.mouth, skin, config.presentation)}</g>`,
    facialHair(config.facial_hair, hairC, fc, uid),
    opts.blank ? "" : nose(config.nose),
    opts.blank ? "" : `<g ${featureSkin}>${eyesSvg}</g>`,
    opts.blank ? "" : `<g ${featureSkin}>${mirrored(brows(config.eyebrow_style, browColor))}</g>`,
    opts.blank ? "" : piercings(acc.piercings),
    hair.front ? `<g${hairClip}><g transform="${hairT}">${hair.front}${hair.shine ?? ""}</g></g>` : "",
    opts.blank ? "" : glasses(acc.glasses),
    headwear(acc.headwear, clothC),
    acc.headphones === "hoofd" ? headphonesOnHead(Math.min(fc.T - 96 + hair.top, HAT_TOP[acc.headwear] ?? 999)) : "",
  ];

  const size = opts.size ? ` width="${opts.size}" height="${opts.size}"` : "";
  const body_ = parts.join("").replaceAll("var(--skin)", skin.color).replaceAll("var(--shade)", skin.shade);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${opts.viewBox ?? "0 0 512 512"}"${size}>${defs}${body_}</svg>`;
}
