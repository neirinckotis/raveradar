import { BARS_PATH, WORDMARK_BOLD_PATH, WORDMARK_REGULAR_PATH } from "@/components/brand/logo-paths";
import { orderLineup } from "./data";
import { QR_QUIET_ZONE, qrMatrix } from "./qr";
import type {
  Align,
  ImageElement,
  LineupElement,
  LogoElement,
  QrElement,
  RectElement,
  StackElement,
  TextElement,
  TextStyle,
  WallpaperData,
  WallpaperElement,
  WallpaperField,
  WallpaperSize,
  WallpaperTemplate,
} from "./types";

/**
 * Draws a wallpaper on a canvas. Everything is computed from the template (fractions) and the
 * size, so the same template gives a sharp result for 1290×2796, 1440×3200 or any other size.
 * Pure drawing: images must be loaded first with loadWallpaperAssets().
 */

type Ctx = CanvasRenderingContext2D;
export type WallpaperAssets = Map<string, HTMLImageElement>;

const TZ = "Europe/Brussels";
const longDate = new Intl.DateTimeFormat("nl-BE", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: TZ });
const shortDate = new Intl.DateTimeFormat("nl-BE", { weekday: "short", day: "numeric", month: "short", timeZone: TZ });
const time = new Intl.DateTimeFormat("nl-BE", { hour: "2-digit", minute: "2-digit", timeZone: TZ });

export const BRAND_FONT_FALLBACK = '"Space Grotesk", system-ui, sans-serif';

export function fieldValue(field: WallpaperField, d: WallpaperData): string {
  switch (field) {
    case "eventName":
      return d.eventName;
    case "date":
      return longDate.format(new Date(d.startsAt));
    case "dateShort":
      return shortDate.format(new Date(d.startsAt)).replace(/\./g, "");
    case "hours":
      return d.endsAt ? `${time.format(new Date(d.startsAt))} – ${time.format(new Date(d.endsAt))}` : time.format(new Date(d.startsAt));
    case "venue":
      return d.venue;
    case "venueCity":
      return [d.venue, d.city !== d.venue ? d.city : ""].filter(Boolean).join(" · ");
    case "city":
      return d.city;
    case "organizer":
      return d.organizer ? `Door ${d.organizer}` : "";
    case "userName":
      return d.userName ?? "";
    case "qrLabel":
      return d.qrLabel;
    case "qrTitle":
      return d.qrPersonal ? "Scan mijn rave-profiel" : "Scan voor dit event";
  }
}

function resolveText(item: { field?: WallpaperField; text?: string }, d: WallpaperData) {
  return item.field ? fieldValue(item.field, d) : (item.text ?? "");
}

// ---------------------------------------------------------------------------------------------
// Assets
// ---------------------------------------------------------------------------------------------

function loadImage(src: string, crossOrigin: boolean): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Loads the pictures a template needs. A picture that fails is skipped (the colour is used instead). */
export async function loadWallpaperAssets(template: WallpaperTemplate, data: WallpaperData): Promise<WallpaperAssets> {
  const wanted = new Set<string>();
  if (template.background.image) wanted.add(template.background.image);
  if (template.background.eventCover && data.coverUrl) wanted.add(data.coverUrl);
  for (const el of [...template.elements, ...(template.lineupOnly?.elements ?? [])]) if (el.type === "image") wanted.add(el.src);
  const assets: WallpaperAssets = new Map();
  await Promise.all(
    [...wanted].map(async (src) => {
      // crossOrigin keeps the canvas exportable for pictures from Supabase Storage.
      const img = await loadImage(src, /^https?:/.test(src));
      if (img) assets.set(src, img);
    }),
  );
  return assets;
}

// ---------------------------------------------------------------------------------------------
// Text helpers
// ---------------------------------------------------------------------------------------------

function setFont(ctx: Ctx, px: number, weight: number, family: string, letterSpacing = 0) {
  ctx.font = `${weight} ${px}px ${family}`;
  // Canvas letter spacing (Chrome, Safari 18+, Firefox 115+); older browsers simply skip it.
  if ("letterSpacing" in ctx) (ctx as Ctx & { letterSpacing: string }).letterSpacing = `${(letterSpacing * px).toFixed(2)}px`;
}

function measure(ctx: Ctx, text: string) {
  return ctx.measureText(text).width;
}

/** Cuts text to `max` width with "…". */
function ellipsize(ctx: Ctx, text: string, max: number) {
  if (measure(ctx, text) <= max) return text;
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (measure(ctx, text.slice(0, mid).trimEnd() + "…") <= max) lo = mid;
    else hi = mid - 1;
  }
  return text.slice(0, lo).trimEnd() + "…";
}

/** Wraps text into lines; `fits` is false when it needed an ellipsis. */
function wrap(ctx: Ctx, text: string, max: number, maxLines: number): { lines: string[]; fits: boolean } {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (let i = 0; i < words.length; i++) {
    const next = line ? `${line} ${words[i]}` : words[i];
    if (measure(ctx, next) <= max || !line) {
      line = next;
      continue;
    }
    lines.push(line);
    line = words[i];
    if (lines.length === maxLines) {
      const rest = [line, ...words.slice(i + 1)].join(" ");
      lines[maxLines - 1] = ellipsize(ctx, `${lines[maxLines - 1]} ${rest}`, max);
      return { lines, fits: false };
    }
  }
  if (line) lines.push(line);
  const fits = lines.every((l) => measure(ctx, l) <= max);
  return { lines: lines.map((l) => ellipsize(ctx, l, max)), fits };
}

type Fitted = { lines: string[]; px: number; lineHeight: number; height: number };

/** Largest size between style.size and style.minSize at which the text fits; else minSize with "…". */
function fitText(ctx: Ctx, text: string, style: TextStyle, W: number, maxWidth: number, family: string): Fitted {
  const value = style.uppercase ? text.toLocaleUpperCase("nl-BE") : text;
  const maxPx = style.size * W;
  const minPx = (style.minSize ?? style.size) * W;
  const maxLines = style.maxLines ?? 1;
  const lh = style.lineHeight ?? 1.1;
  let px = maxPx;
  let result = { lines: [] as string[], fits: true };
  for (;;) {
    setFont(ctx, px, style.weight ?? 400, style.font ?? family, style.letterSpacing);
    result = wrap(ctx, value, maxWidth, maxLines);
    if (result.fits || px <= minPx) break;
    px = Math.max(minPx, px * 0.95);
  }
  return { lines: result.lines, px, lineHeight: px * lh, height: result.lines.length ? (result.lines.length - 1) * px * lh + px : 0 };
}

function alignX(x: number, w: number, align: Align = "left") {
  return align === "center" ? x + w / 2 : align === "right" ? x + w : x;
}

/** Draws fitted lines with their top at `top`. */
function drawLines(ctx: Ctx, f: Fitted, style: TextStyle, family: string, x: number, w: number, top: number, align: Align = "left") {
  setFont(ctx, f.px, style.weight ?? 400, style.font ?? family, style.letterSpacing);
  ctx.fillStyle = style.color ?? "#FFFFFF";
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  const ax = alignX(x, w, align);
  // Cap-height based baseline: the visual top of capitals sits at `top`.
  f.lines.forEach((line, i) => ctx.fillText(line, ax, top + f.px * 0.76 + i * f.lineHeight));
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  if (r > 0 && "roundRect" in ctx) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

// ---------------------------------------------------------------------------------------------
// Elements
// ---------------------------------------------------------------------------------------------

type Env = { ctx: Ctx; W: number; H: number; data: WallpaperData; family: string; assets: WallpaperAssets };

function drawText(env: Env, el: TextElement) {
  const { ctx, W, H, data, family } = env;
  const text = resolveText(el, data);
  if (!text) return;
  const f = fitText(ctx, text, el, W, el.w * W, family);
  let top = el.y * H;
  if (el.anchor === "middle") top -= f.height / 2;
  if (el.anchor === "bottom") top -= f.height;
  drawLines(ctx, f, el, family, el.x * W, el.w * W, top, el.align);
}

function drawStack(env: Env, el: StackElement) {
  const { ctx, W, H, data, family } = env;
  let top = el.y * H;
  let first = true;
  for (const item of el.items) {
    const text = resolveText(item, data);
    if (!text) continue;
    if (!first) top += (item.gapBefore ?? el.gap) * H;
    const f = fitText(ctx, text, item, W, el.w * W, family);
    drawLines(ctx, f, item, family, el.x * W, el.w * W, top, el.align);
    top += f.height;
    first = false;
  }
}

function drawRect(env: Env, el: RectElement) {
  const { ctx, W, H } = env;
  roundRect(ctx, el.x * W, el.y * H, el.w * W, el.h * H, (el.radius ?? 0) * W);
  if (el.stroke) {
    ctx.lineWidth = el.stroke * W;
    ctx.strokeStyle = el.color;
    ctx.stroke();
  } else {
    ctx.fillStyle = el.color;
    ctx.fill();
  }
}

function drawCover(ctx: Ctx, img: HTMLImageElement, x: number, y: number, w: number, h: number, fit: "cover" | "contain" = "cover") {
  const scale = fit === "cover" ? Math.max(w / img.naturalWidth, h / img.naturalHeight) : Math.min(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function drawImage(env: Env, el: ImageElement) {
  const img = env.assets.get(el.src);
  if (!img) return;
  const { ctx, W, H } = env;
  ctx.save();
  ctx.globalAlpha = el.opacity ?? 1;
  drawCover(ctx, img, el.x * W, el.y * H, el.w * W, el.h * H, el.fit);
  ctx.restore();
}

function drawLogo(env: Env, el: LogoElement) {
  const { ctx, W, H } = env;
  const h = el.h * W;
  const s = h / 74;
  const width = (el.variant === "full" ? 378.66 : 101) * s;
  const x = el.align === "center" ? el.x * W - width / 2 : el.align === "right" ? el.x * W - width : el.x * W;
  ctx.save();
  ctx.translate(x, el.y * H);
  ctx.scale(s, s);
  ctx.fillStyle = el.barColor ?? "#B7FF35";
  ctx.fill(new Path2D(BARS_PATH));
  if (el.variant === "full") {
    ctx.translate(123, 55);
    ctx.fillStyle = el.textColor ?? "#FFFFFF";
    ctx.fill(new Path2D(WORDMARK_BOLD_PATH));
    ctx.fill(new Path2D(WORDMARK_REGULAR_PATH));
  }
  ctx.restore();
}

function drawQr(env: Env, el: QrElement) {
  const { ctx, W, H, data, family } = env;
  const m = qrMatrix(data.qrUrl);
  const total = m.size + QR_QUIET_ZONE * 2;
  // Whole pixels per module: no blurry or uneven modules, so the code stays scannable.
  const mod = Math.max(2, Math.floor((el.size * W) / total));
  const side = mod * total;
  const x0 = Math.round(el.cx * W - side / 2);
  const y0 = Math.round(el.y * H);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  roundRect(ctx, x0, y0, side, side, Math.min((el.radius ?? 0) * W, mod * 2));
  ctx.fillStyle = el.background ?? "#FFFFFF";
  ctx.fill();
  ctx.fillStyle = el.color ?? "#0B0B0F";
  const off = QR_QUIET_ZONE * mod;
  for (let r = 0; r < m.size; r++) {
    for (let c = 0; c < m.size; c++) {
      if (!m.isDark(r, c)) continue;
      // Merge horizontal runs into one rectangle (faster, no hairline gaps).
      let run = 1;
      while (c + run < m.size && m.isDark(r, c + run)) run++;
      ctx.fillRect(x0 + off + c * mod, y0 + off + r * mod, run * mod, mod);
      c += run - 1;
    }
  }
  ctx.restore();
  if (el.label) {
    const text = resolveText(el.label, data);
    if (text) {
      const w = Math.max(side, Math.min(W * 0.84, el.size * W * 3));
      const f = fitText(ctx, text, el.label, W, w, family);
      drawLines(ctx, f, el.label, family, el.cx * W - w / 2, w, y0 + side + el.label.gap * H, "center");
    }
  }
}

type LineupPlan = {
  px: number;
  cols: number;
  rows: { name: string; time: string }[];
  rowH: number;
  gap: number;
  timePx: number;
  headingH: number;
};

function timeText(a: { start?: string; end?: string }) {
  return a.start ? (a.end ? `${a.start} – ${a.end}` : a.start) : "";
}

/** Finds the biggest size / fewest columns at which the whole line-up fits its box. */
function planLineup(env: Env, el: LineupElement, heading: string): LineupPlan {
  const { ctx, W, H, data, family } = env;
  const boxW = el.w * W;
  const boxH = el.h * H;
  const showTimes = data.showTimes;
  const stacked = (el.timeLayout ?? "stacked") === "stacked";
  const all = orderLineup(data.artists).map((a) => ({
    name: el.uppercase ? a.name.toLocaleUpperCase("nl-BE") : a.name,
    time: showTimes ? timeText(a) : "",
  }));
  const headingH = el.heading && heading ? el.heading.size * W + el.heading.gap * H : 0;
  const maxCols = Math.max(1, el.maxColumns ?? 2);

  const sizeFor = (px: number) => {
    const timePx = px * (el.timeScale ?? 0.62);
    const rowH = showTimes && stacked ? timePx * 1.25 + px : px * 1.12;
    return { timePx, rowH, gap: px * (el.rowGap ?? 0.45) };
  };
  const fits = (n: number, cols: number, px: number) => {
    const { rowH, gap } = sizeFor(px);
    const perCol = Math.ceil(n / cols);
    return headingH + perCol * rowH + (perCol - 1) * gap <= boxH;
  };

  for (let cols = 1; cols <= maxCols; cols++) {
    // Only use more columns when the names still fit their (narrower) column reasonably.
    let px = el.size * W;
    const minPx = el.minSize * W;
    for (;;) {
      if (fits(all.length, cols, px)) {
        // In more columns, names must not be cut off much more than in one column.
        setFont(ctx, px, el.weight ?? 600, family, el.letterSpacing);
        const colW = (boxW - (cols - 1) * px) / cols;
        const tooWide = cols > 1 && all.some((r) => measure(ctx, r.name) > colW * 1.25);
        if (!tooWide) return { px, cols, rows: all, headingH, ...sizeFor(px) };
        break;
      }
      if (px <= minPx) break;
      px = Math.max(minPx, px * 0.95);
    }
  }
  // Still too many: smallest size, most columns, and "+ N meer" on the last row.
  const px = el.minSize * W;
  const { rowH, gap } = sizeFor(px);
  const perCol = Math.max(1, Math.floor((boxH - headingH + gap) / (rowH + gap)));
  const capacity = perCol * maxCols;
  const rows = all.length > capacity ? [...all.slice(0, capacity - 1), { name: `+ ${all.length - capacity + 1} meer`, time: "" }] : all;
  return { px, cols: maxCols, rows, headingH, ...sizeFor(px) };
}

function drawLineup(env: Env, el: LineupElement) {
  const { ctx, W, H, data, family } = env;
  if (!data.artists.length) return;
  const heading = el.heading ? (el.heading.text === "auto" ? (data.showTimes ? "Timetable" : "Line-up") : el.heading.text) : "";
  const plan = planLineup(env, el, heading);
  const boxX = el.x * W;
  const boxW = el.w * W;
  const align = el.align ?? "center";
  const stacked = (el.timeLayout ?? "stacked") === "stacked";
  const perCol = Math.ceil(plan.rows.length / plan.cols);
  const contentH = plan.headingH + perCol * plan.rowH + (perCol - 1) * plan.gap;
  let top = el.y * H + (el.center === false ? 0 : Math.max(0, (el.h * H - contentH) / 2));

  if (el.heading && heading) {
    const f = fitText(ctx, heading, el.heading, W, boxW, family);
    drawLines(ctx, f, el.heading, family, boxX, boxW, top, align);
    top += plan.headingH;
  }

  const colGap = plan.cols > 1 ? plan.px : 0;
  const colW = (boxW - colGap * (plan.cols - 1)) / plan.cols;
  // Inline times get a fixed-width column so all names line up.
  setFont(ctx, plan.timePx, el.timeWeight ?? 500, family);
  const timeColW = data.showTimes && !stacked ? Math.max(0, ...plan.rows.map((r) => measure(ctx, r.time))) + plan.px * 0.6 : 0;
  const nameStyle = { weight: el.weight ?? 600, color: el.color ?? "#FFFFFF", letterSpacing: el.letterSpacing };

  plan.rows.forEach((row, i) => {
    const col = Math.floor(i / perCol);
    const idx = i % perCol;
    const x = boxX + col * (colW + colGap);
    const y = top + idx * (plan.rowH + plan.gap);

    if (el.dividerColor && idx > 0) {
      ctx.fillStyle = el.dividerColor;
      ctx.fillRect(x, Math.round(y - plan.gap / 2), colW, Math.max(1, Math.round(W / 1000)));
    }

    let nameTop = y;
    let nameX = x;
    let nameW = colW;
    if (data.showTimes && row.time) {
      setFont(ctx, plan.timePx, el.timeWeight ?? 500, family, 0.04);
      ctx.fillStyle = el.timeColor ?? "#B7FF35";
      ctx.textBaseline = "alphabetic";
      if (stacked) {
        ctx.textAlign = align;
        ctx.fillText(row.time, alignX(x, colW, align), y + plan.timePx * 0.76);
        nameTop = y + plan.timePx * 1.25;
      } else {
        ctx.textAlign = "left";
        ctx.fillText(row.time, x, y + plan.px * 0.76 - (plan.px - plan.timePx) * 0.38);
      }
    }
    if (data.showTimes && !stacked) {
      nameX = x + timeColW;
      nameW = colW - timeColW;
    }

    // Long DJ names: shrink up to 28%, then "…".
    let px = plan.px;
    setFont(ctx, px, nameStyle.weight, family, nameStyle.letterSpacing);
    while (measure(ctx, row.name) > nameW && px > plan.px * 0.72) {
      px *= 0.96;
      setFont(ctx, px, nameStyle.weight, family, nameStyle.letterSpacing);
    }
    ctx.fillStyle = row.name.startsWith("+ ") && row.name.endsWith(" meer") ? (el.timeColor ?? "#A1A1AA") : nameStyle.color;
    ctx.textAlign = data.showTimes && !stacked ? "left" : align;
    ctx.fillText(ellipsize(ctx, row.name, nameW), data.showTimes && !stacked ? nameX : alignX(nameX, nameW, align), nameTop + plan.px * 0.76);
  });
}

// ---------------------------------------------------------------------------------------------
// Background + entry point
// ---------------------------------------------------------------------------------------------

/** Cheap blur that works in every browser (Safari has no canvas filter): shrink, then scale up. */
function drawBlurred(ctx: Ctx, img: HTMLImageElement, W: number, H: number, blur: number) {
  if (blur <= 0) return drawCover(ctx, img, 0, 0, W, H);
  const factor = Math.max(4, Math.round(blur * 400));
  const small = document.createElement("canvas");
  small.width = Math.max(1, Math.round(W / factor));
  small.height = Math.max(1, Math.round(H / factor));
  const sctx = small.getContext("2d")!;
  sctx.imageSmoothingQuality = "high";
  drawCover(sctx, img, 0, 0, small.width, small.height);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(small, 0, 0, W, H);
  ctx.restore();
}

function drawBackground(env: Env, template: WallpaperTemplate) {
  const { ctx, W, H, data, assets } = env;
  const bg = template.background;
  ctx.fillStyle = bg.color;
  ctx.fillRect(0, 0, W, H);
  const src = bg.eventCover && data.coverUrl && assets.has(data.coverUrl) ? data.coverUrl : bg.image;
  const img = src ? assets.get(src) : undefined;
  if (img) drawBlurred(ctx, img, W, H, bg.blur ?? 0);
  if (bg.overlay?.length) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    for (const [o, c] of bg.overlay) g.addColorStop(o, c);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
}

export type RenderOptions = { family?: string; assets?: WallpaperAssets };

export function renderWallpaper(canvas: HTMLCanvasElement, template: WallpaperTemplate, data: WallpaperData, size: WallpaperSize, opts: RenderOptions = {}) {
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("Canvas wordt niet ondersteund in deze browser.");
  const family = template.font && template.font !== "brand" ? template.font : (opts.family ?? BRAND_FONT_FALLBACK);
  const env: Env = { ctx, W: size.width, H: size.height, data, family, assets: opts.assets ?? new Map() };
  ctx.imageSmoothingQuality = "high";

  drawBackground(env, template);
  const elements: WallpaperElement[] = !data.showTimes && template.lineupOnly?.elements ? template.lineupOnly.elements : template.elements;
  for (const el of elements) {
    ctx.save();
    switch (el.type) {
      case "text":
        drawText(env, el);
        break;
      case "stack":
        drawStack(env, el);
        break;
      case "lineup":
        drawLineup(env, el);
        break;
      case "qr":
        drawQr(env, el);
        break;
      case "logo":
        drawLogo(env, el);
        break;
      case "rect":
        drawRect(env, el);
        break;
      case "image":
        drawImage(env, el);
        break;
    }
    ctx.restore();
  }
}
