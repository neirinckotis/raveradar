"""Generate Raves.be logo SVGs from the Space Grotesk variable font.

The wordmark is converted to vector outlines so the logo renders identically
everywhere, without depending on the font being installed.

Usage (from repo root):
    pip install fonttools uharfbuzz
    python3 scripts/brand/generate_svgs.py path/to/SpaceGrotesk[wght].ttf
Then render PNGs with: node scripts/brand/render_pngs.mjs
"""
import json
import sys
from pathlib import Path

import uharfbuzz as hb
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "brand"
TS_OUT = ROOT / "src" / "components" / "brand" / "logo-paths.ts"

LIME = "#B7FF35"
WHITE = "#FFFFFF"
BLACK = "#0B0B0F"

# Five rounded bars (Otis's icon, 2026-12-17), measured from the supplied image
# and scaled so the tallest bar fills the 74-unit icon height. Bars are centered
# vertically. Heights keep the original's proportions (second bar slightly taller
# than the fourth). Rounded ends => rx = width / 2.
BAR_W = 13
BAR_PITCH = 22
BAR_HEIGHTS = [23, 48, 74, 42, 23]
ICON_H = 74
ICON_W = BAR_PITCH * (len(BAR_HEIGHTS) - 1) + BAR_W
BARS = [(i * BAR_PITCH, (ICON_H - h) / 2, h) for i, h in enumerate(BAR_HEIGHTS)]

CAP_HEIGHT = 40  # wordmark cap height relative to icon height 74
BASELINE = 55  # baseline y inside the icon box
GAP = 22  # space between icon and wordmark
WORDMARK = (("Raves", 700), (".be", 400))  # bold name + regular domain
TRACKING = 24  # extra letter spacing in font units (matches reference width)


def bars_path(dx=0.0, dy=0.0):
    r = BAR_W / 2
    parts = []
    for x, y, h in BARS:
        x += dx
        y += dy
        # vertical pill: top semicircle, right side, bottom semicircle, left side
        parts.append(
            f"M{x:g} {y + r:g}a{r:g} {r:g} 0 0 1 {BAR_W:g} 0v{h - BAR_W:g}"
            f"a{r:g} {r:g} 0 0 1 -{BAR_W:g} 0z"
        )
    return "".join(parts)


def shape(font_path, text, wght):
    blob = hb.Blob.from_file_path(font_path)
    face = hb.Face(blob)
    font = hb.Font(face)
    font.set_variations({"wght": wght})
    buf = hb.Buffer()
    buf.add_str(text)
    buf.guess_segment_properties()
    hb.shape(font, buf, {"kern": True, "liga": True})
    return buf.glyph_infos, buf.glyph_positions


def wordmark(font_path):
    """Return (bold_path, regular_path, width) in icon units, baseline at 0."""
    base = TTFont(font_path)
    upm = base["head"].unitsPerEm
    cap = base["OS/2"].sCapHeight
    scale = CAP_HEIGHT / cap
    order = base.getGlyphOrder()

    pen_x = 0.0
    paths = []
    for text, wght in WORDMARK:
        inst = instancer.instantiateVariableFont(TTFont(font_path), {"wght": wght})
        gs = inst.getGlyphSet()
        infos, positions = shape(font_path, text, wght)
        pen = SVGPathPen(gs, ntos=lambda v: f"{round(v, 2):g}")
        for info, pos in zip(infos, positions):
            name = order[info.codepoint]
            # flip y (font coords are y-up), scale to icon units
            t = TransformPen(pen, (scale, 0, 0, -scale, pen_x + pos.x_offset * scale, 0))
            gs[name].draw(t)
            pen_x += (pos.x_advance + TRACKING) * scale
        paths.append(pen.getCommands())
    pen_x -= TRACKING * scale  # no tracking after the last letter
    return paths[0], paths[1], pen_x, upm


def svg(view_w, view_h, body, title):
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {view_w:g} {view_h:g}" '
        f'width="{view_w:g}" height="{view_h:g}" role="img" aria-label="{title}">'
        f"<title>{title}</title>{body}</svg>\n"
    )


def main():
    font_path = sys.argv[1]
    OUT.mkdir(parents=True, exist_ok=True)
    bold, regular, text_w, _ = wordmark(font_path)

    # Advance width (minus trailing tracking) is used as the text width; the final
    # "r" has a tiny right side bearing, so this is visually tight.
    text_w = round(text_w, 2)
    logo_w = round(ICON_W + GAP + text_w, 2)
    word_tx = ICON_W + GAP

    def logo(icon_fill, text_fill):
        return (
            f'<path fill="{icon_fill}" d="{bars_path()}"/>'
            f'<g fill="{text_fill}" transform="translate({word_tx} {BASELINE})">'
            f'<path d="{bold}"/><path d="{regular}"/></g>'
        )

    files = {
        "raves-logo.svg": svg(logo_w, ICON_H, logo(LIME, WHITE), "Raves.be"),
        "raves-logo-white.svg": svg(logo_w, ICON_H, logo(WHITE, WHITE), "Raves.be"),
        "raves-logo-black.svg": svg(logo_w, ICON_H, logo(BLACK, BLACK), "Raves.be"),
        "raves-icon.svg": svg(ICON_W, ICON_H, f'<path fill="{LIME}" d="{bars_path()}"/>', "Raves.be"),
        "raves-icon-white.svg": svg(ICON_W, ICON_H, f'<path fill="{WHITE}" d="{bars_path()}"/>', "Raves.be"),
        "raves-icon-black.svg": svg(ICON_W, ICON_H, f'<path fill="{BLACK}" d="{bars_path()}"/>', "Raves.be"),
    }

    # App icon: square, Midnight Black background, bars centered (max 68% wide, 56% high).
    size = 1024
    icon_scale = min(size * 0.56 / ICON_H, size * 0.68 / ICON_W)
    ox = (size - ICON_W * icon_scale) / 2
    oy = (size - ICON_H * icon_scale) / 2
    app_body = (
        f'<rect width="{size}" height="{size}" fill="{BLACK}"/>'
        f'<g transform="translate({ox:.2f} {oy:.2f}) scale({icon_scale:.4f})">'
        f'<path fill="{LIME}" d="{bars_path()}"/></g>'
    )
    files["raves-app-icon.svg"] = svg(size, size, app_body, "Raves.be")
    # Maskable variant (Android adaptive icons): bars kept inside the 80% safe-zone circle.
    m_scale = min(size * 0.40 / ICON_H, size * 0.50 / ICON_W)
    mox = (size - ICON_W * m_scale) / 2
    moy = (size - ICON_H * m_scale) / 2
    maskable_body = (
        f'<rect width="{size}" height="{size}" fill="{BLACK}"/>'
        f'<g transform="translate({mox:.2f} {moy:.2f}) scale({m_scale:.4f})">'
        f'<path fill="{LIME}" d="{bars_path()}"/></g>'
    )
    files["raves-app-icon-maskable.svg"] = svg(size, size, maskable_body, "Raves.be")
    # Rounded variant for places that do not mask icons themselves (e.g. favicon).
    rounded = app_body.replace(f'<rect width="{size}" height="{size}"', f'<rect width="{size}" height="{size}" rx="224"', 1)
    files["raves-app-icon-rounded.svg"] = svg(size, size, rounded, "Raves.be")

    for name, content in files.items():
        (OUT / name).write_text(content)

    # Favicon used by Next.js (src/app/icon2.svg); no fixed size so it scales.
    (ROOT / "src" / "app" / "icon2.svg").write_text(
        files["raves-app-icon-rounded.svg"].replace(f' width="{size}" height="{size}"', "", 1)
    )

    TS_OUT.parent.mkdir(parents=True, exist_ok=True)
    TS_OUT.write_text(
        "// Generated by scripts/brand/generate_svgs.py. Do not edit by hand.\n"
        f"export const ICON_VIEWBOX = {json.dumps(f'0 0 {ICON_W} {ICON_H}')};\n"
        f"export const LOGO_VIEWBOX = {json.dumps(f'0 0 {logo_w:g} {ICON_H}')};\n"
        f"export const BARS_PATH = {json.dumps(bars_path())};\n"
        f"export const WORDMARK_TRANSFORM = {json.dumps(f'translate({word_tx} {BASELINE})')};\n"
        f"export const WORDMARK_BOLD_PATH = {json.dumps(bold)};\n"
        f"export const WORDMARK_REGULAR_PATH = {json.dumps(regular)};\n"
    )
    print("logo width", logo_w, "text width", text_w)


if __name__ == "__main__":
    main()
