/**
 * Rave Wallpaper: the shapes a template is made of.
 *
 * A template only describes the LOOK (background, positions, sizes, colours, fonts). The data
 * (event, line-up, timetable, QR link) is filled in by the renderer, so a new design never needs
 * new code: add a file in src/lib/wallpaper/templates/ and register it in templates/index.ts.
 * See docs/wallpaper-templates.md.
 *
 * Units, so one template works on every screen size:
 * - x, w (and every size: fonts, gaps, QR size) are fractions of the image WIDTH (0.05 = 5%).
 * - y, h are fractions of the image HEIGHT (0.5 = middle of the screen).
 */

/** Data fields a text element can show. */
export type WallpaperField =
  | "eventName"
  /** "zaterdag 16 januari 2027" */
  | "date"
  /** "za 16 jan" */
  | "dateShort"
  /** "23:00 – 07:00" */
  | "hours"
  /** "Fuse" */
  | "venue"
  /** "Fuse · Brussel" */
  | "venueCity"
  | "city"
  /** "Door <organisator>"; empty when unknown. */
  | "organizer"
  /** Display name of the logged-in user; empty for guests. */
  | "userName"
  /** "raves.be/profiel/naam" (or the event link for guests). */
  | "qrLabel"
  /** "Scan mijn rave-profiel", or "Scan voor dit event" when the QR goes to the event. */
  | "qrTitle";

export type TextStyle = {
  /** Font size as a fraction of the width. */
  size: number;
  /** Smallest size the text may shrink to before it wraps or gets "…". Default = size. */
  minSize?: number;
  weight?: 400 | 500 | 600 | 700;
  color?: string;
  uppercase?: boolean;
  /** Extra space between letters, in em (0.1 = 10% of the font size). */
  letterSpacing?: number;
  /** Line height as a multiple of the font size. Default 1.1. */
  lineHeight?: number;
  /** Max number of lines; longer text ends with "…". Default 1. */
  maxLines?: number;
  /** CSS font family. Default: the template's font. */
  font?: string;
};

export type Align = "left" | "center" | "right";

export type TextElement = TextStyle & {
  type: "text";
  /** A data field, or fixed text with `text`. */
  field?: WallpaperField;
  text?: string;
  x: number;
  y: number;
  /** Width of the text box (fraction of width). */
  w: number;
  align?: Align;
  /** Where `y` sits: top of the text (default), its middle or its bottom. */
  anchor?: "top" | "middle" | "bottom";
};

/** Texts stacked below each other; the next one starts where the previous ended. */
export type StackElement = {
  type: "stack";
  x: number;
  y: number;
  w: number;
  align?: Align;
  /** Space between items (fraction of HEIGHT). */
  gap: number;
  items: (TextStyle & { field?: WallpaperField; text?: string; gapBefore?: number })[];
};

/** The line-up, with set times when the event has a timetable. Shrinks to fit its box. */
export type LineupElement = {
  type: "lineup";
  x: number;
  y: number;
  w: number;
  h: number;
  align?: Align;
  /** Start font size for DJ names (fraction of width); shrinks down to minSize for big line-ups. */
  size: number;
  minSize: number;
  weight?: 400 | 500 | 600 | 700;
  color?: string;
  uppercase?: boolean;
  letterSpacing?: number;
  /** Set times. */
  timeColor?: string;
  timeWeight?: 400 | 500 | 600 | 700;
  /** Time size relative to the name size. Default 0.62. */
  timeScale?: number;
  /** "stacked": time above the name. "inline": time left of the name, in a column. */
  timeLayout?: "stacked" | "inline";
  /** Space between rows, relative to the name size. Default 0.45. */
  rowGap?: number;
  /** Thin line between rows. */
  dividerColor?: string;
  /** Up to how many columns may be used when everything does not fit. Default 2. */
  maxColumns?: number;
  /** Vertically center the rows in the box (default true). */
  center?: boolean;
  /** Heading above the list, e.g. "TIMETABLE" or "LINE-UP" (chosen automatically when "auto"). */
  heading?: (TextStyle & { text: "auto" | string; gap: number }) | null;
};

/** The QR code. Always drawn with square modules on whole pixels, so it stays scannable. */
export type QrElement = {
  type: "qr";
  /** Center of the QR code. */
  cx: number;
  y: number;
  /** Outer size including the quiet zone (fraction of width). */
  size: number;
  /** Module colour (dark). Keep high contrast with `background`. */
  color?: string;
  /** Background behind the code, including the quiet zone. */
  background?: string;
  /** Rounded corners of the background (fraction of width). */
  radius?: number;
  /** Text under the code (e.g. qrLabel). */
  label?: (TextStyle & { field?: WallpaperField; text?: string; gap: number }) | null;
};

/** Raves.be logo (five bars + wordmark) or only the bars. */
export type LogoElement = {
  type: "logo";
  variant: "full" | "icon";
  x: number;
  y: number;
  /** How the logo sits on x: left edge (default), center or right edge. */
  align?: Align;
  /** Height (fraction of WIDTH, like all sizes). */
  h: number;
  barColor?: string;
  textColor?: string;
};

export type RectElement = {
  type: "rect";
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  radius?: number;
  /** Outline instead of a fill (line width as fraction of width). */
  stroke?: number;
};

/** A picture that belongs to the template (e.g. a sticker or texture), from /public. */
export type ImageElement = {
  type: "image";
  src: string;
  x: number;
  y: number;
  w: number;
  h: number;
  fit?: "cover" | "contain";
  opacity?: number;
};

export type WallpaperElement = TextElement | StackElement | LineupElement | QrElement | LogoElement | RectElement | ImageElement;

export type GradientStop = [offset: number, color: string];

export type WallpaperTemplate = {
  id: string;
  name: string;
  description: string;
  /** Main font (CSS family). "brand" = Space Grotesk, as on the site. */
  font?: "brand" | string;
  background: {
    color: string;
    /** Full-screen picture from /public (e.g. /wallpapers/mijn-ontwerp/achtergrond.png), drawn as cover. */
    image?: string;
    /** Use the event poster as background (falls back to `color` when there is none). */
    eventCover?: boolean;
    /** Blur for the poster/picture (fraction of width). */
    blur?: number;
    /** Vertical gradient drawn over the background. */
    overlay?: GradientStop[];
  };
  /**
   * Zones kept free for the phone's own lock screen (fraction of height): the clock and date at the
   * top, the flashlight/camera buttons at the bottom. The editor shows them in the preview.
   */
  safeArea: { top: number; bottom: number };
  /** Elements drawn in this order (later = on top). */
  elements: WallpaperElement[];
  /** Optional different layout for events without a timetable (only the line-up is known). */
  lineupOnly?: Partial<Pick<WallpaperTemplate, "elements">>;
};

export type WallpaperArtist = { name: string; start?: string; end?: string };

/** Everything the renderer fills in. Built from the real event data, never invented. */
export type WallpaperData = {
  eventName: string;
  startsAt: string;
  endsAt?: string;
  venue: string;
  city: string;
  organizer?: string;
  coverUrl?: string;
  artists: WallpaperArtist[];
  /** Show set times (only when the event has them). */
  showTimes: boolean;
  /** Link inside the QR code. */
  qrUrl: string;
  /** Short readable version of qrUrl. */
  qrLabel: string;
  /** True when the QR goes to the user's own public profile. */
  qrPersonal: boolean;
  userName?: string;
};

export type WallpaperSize = { width: number; height: number };
