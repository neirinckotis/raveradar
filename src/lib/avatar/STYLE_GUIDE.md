# DJ Avatar Studio: style guide

**Update 2026-12-18:** Otis's studio mockup is now the main reference (messy brown hair with faded
sides, stubble, black sunglasses, black hoodie, dark background with diagonal lime stripes). On top of
the rules below that means: flat cel shading on the face (a shade crescent on the left side, soft
cheekbone hints), stubble as a dot texture, a "realistic" nose with a shaded side, and the "strepen"
background as default. The first reference (mullet, lime circle) stays available as preset.

Source of truth: the Gemini reference image Otis supplied (2026-12-18): a young DJ with a black
mullet, black tank top, curb chain, neck and arm tattoos, on a lime circle against black.
Every component in `render.ts` follows the rules below. Don't mix in other styles.

## Technique
- Flat 2D vector, "modern webcomic / sticker" look. No gradients, no textures, no photo elements,
  no emoji or icon-font characters.
- One fill colour per area + at most one **shade** tone of the same hue (neck under the chin, inner
  ear, hair highlights, lip). Shading is a flat shape, never a blur.
- Highlights on hair are short, round-capped strokes in a lighter tone of the hair colour.

## Lines
- All outlines: near-black `#0B0B0F` (INK), round caps and joins.
- Main outline (head, hair, clothes, ears): **6 px** on the 512 canvas.
- Inner details (ear fold, nose, clothing seams, collar): **4 px**; very fine details 3 px.
- Upper eyelid is the heaviest face line (6.5 px), with a small flick at the outer corner.
- Nose and mouth are single open strokes, never closed shapes (except open mouth / grin).

## Proportions (canvas 512 × 512, centre x = 256)
- Bust portrait: head + neck + shoulders, arms cut off by the bottom/side edges.
- Head is large: skull top ≈ y 96, chin ≈ y 342 (≈ 48% of the height). Face width ≈ 208.
- Eyes on y 222 (just under the middle of the head), 88 px apart; brows at y ≈ 190.
- Nose tip y ≈ 268, mouth y ≈ 302. Ears between y 200 and 264.
- Neck short and solid, shoulders start ≈ y 398.

## Face
- Eyes: almond shape, mostly iris (big dark iris + black pupil + one small white highlight dot).
  The default dark-brown eye reads as black, like the reference.
- Brows: thick, filled shapes; the default ("streng") is low on the inside, high on the outside.
- Minimal mouth: one line + a small shade shape for the lower lip. Neutral, slightly serious mood.

## Colour
- Brand: lime `#B7FF35`, black `#0B0B0F`, surface `#17171F`, white. Lime is the default background
  circle (radius ≈ 204 behind the head) and the accent on clothing details and headphones.
- Skin: 8 tones, each with its own shade tone (catalog.ts `SKIN_TONES`).
- Hair: 7 natural colours + 3 rave colours (lime, pink, blue).
- Metal (chains, rings, piercings): silver `#D9D9E0` with a 3–4 px black outline.
- Tattoos: dark blue-grey ink `#24303F`, 3 px lines, line-art only.

## Layer order (bottom to top)
1. Background
2. Back hair (behind head and neck), hood of a hoodie, headphone band behind the neck
3. Body + neck + arms (skin), neck shadow
4. Neck and arm tattoos
5. Clothing
6. Necklace, headphones around the neck
7. Ears + earrings
8. Face, face tattoos
9. Mouth, facial hair, nose, eyes, brows, piercings
10. Front hair (cut off under a hat at the brim)
11. Glasses, hat/cap, headphones on the head

## Adding components
1. Add the option to the list in `catalog.ts` (never rename existing ids: saved avatars use them).
2. Draw it in `render.ts` on the same grid, with the line widths above.
3. Check it on several face shapes, skin tones and with hats/glasses before shipping.
