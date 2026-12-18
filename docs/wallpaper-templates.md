# Rave Wallpaper: eigen ontwerpen toevoegen

De Rave Wallpaper (`/events/<event>/wallpaper`) tekent een smartphone-achtergrond in de browser.
Het **ontwerp** (template) staat los van de **techniek** (gegevens ophalen, QR-code, export).
Een nieuw ontwerp is dus enkel een nieuw template-bestand, zonder andere code aan te passen.

## Waar staat wat

| Wat | Bestand |
| --- | --- |
| Templates (ontwerpen) | `src/lib/wallpaper/templates/*.ts` |
| Lijst van templates (volgorde in de editor) | `src/lib/wallpaper/templates/index.ts` |
| Alle opties van een template | `src/lib/wallpaper/types.ts` |
| Tekenen op het canvas | `src/lib/wallpaper/render.ts` |
| QR-code (echte QR, uit de URL) | `src/lib/wallpaper/qr.ts` |
| Formaten (iPhone, Android, eigen) | `src/lib/wallpaper/formats.ts` |
| Editor + preview | `src/components/wallpaper/` |
| Achtergrondafbeeldingen van templates | `public/wallpapers/<template-id>/` |

## Nieuw ontwerp in 4 stappen

1. Ontwerp je achtergrond op **1290 × 2796** (iPhone). Laat de plekken voor tekst, line-up en QR leeg.
   Exporteer als PNG of JPG en zet hem in `public/wallpapers/<naam>/achtergrond.png`.
2. Kopieer `templates/classic.ts` naar `templates/<naam>.ts` en geef een eigen `id`, `name` en `description`.
3. Zet `background.image` op `/wallpapers/<naam>/achtergrond.png` en zet de elementen op de juiste plek.
4. Voeg het template toe aan de lijst in `templates/index.ts`. Het verschijnt meteen in de editor.

## Maten en posities

Alles is relatief, zodat één ontwerp op elk schermformaat werkt:

- `x`, `w` en alle **groottes** (lettergrootte, QR-grootte, logo) = deel van de **breedte** (0.05 = 5%).
- `y`, `h` = deel van de **hoogte** (0.5 = midden van het scherm).

Voorbeeld: op 1290 × 2796 is `x: 0.08` = 103 px van links en `y: 0.47` = 1314 px van boven.
Reken je posities uit je ontwerp om met: `x = pixels / 1290`, `y = pixels / 2796`.

**Vrije zones:** `safeArea.top` (standaard 0.31) houdt de bovenkant vrij voor klok en datum van het
vergrendelscherm, `safeArea.bottom` (0.09) de onderkant voor de zaklamp- en cameraknop. De preview
toont een stippellijn op de rand van de bovenste zone.

## Elementen

| Type | Waarvoor |
| --- | --- |
| `text` | Eén tekst: een gegeven (`field`) of vaste tekst (`text`). Krimpt tot `minSize` en breekt af met "…". |
| `stack` | Teksten onder elkaar (bv. datum, eventnaam, locatie); een lange eventnaam duwt de rest omlaag. |
| `lineup` | De line-up in een kader. Met timetable: speeluren erbij (`timeLayout`: `inline` of `stacked`). Wordt kleiner of gaat in 2 kolommen bij grote line-ups; past het nog niet, dan "+ N meer". |
| `qr` | De QR-code. Altijd met witte (of eigen) rustige achtergrond en 4 modules marge, op hele pixels. |
| `logo` | Raves.be-logo (`full`) of enkel de vijf balken (`icon`). |
| `rect` | Vlak of lijn (decoratie). |
| `image` | Extra afbeelding uit `public/` (sticker, textuur). |

Gegevens (`field`): `eventName`, `date`, `dateShort`, `hours`, `venue`, `venueCity`, `city`,
`organizer`, `userName`, `qrLabel`, `qrTitle`.

Wil je een andere opmaak voor events **zonder** timetable? Zet die elementen in `lineupOnly.elements`.

## Regels

- Alle gegevens komen uit de database (event, line-up, speeluren). Zet nooit DJ-namen of uren in een achtergrond.
- De QR-code wordt altijd programmatisch gemaakt. Teken nooit een QR-code in je achtergrond.
- Houd de QR-code minstens `size: 0.18` en met hoog contrast (donker op licht), anders scant ze slecht.
- Gebruik de huisstijl: donker, lime `#B7FF35` als accent, wit en grijs `#A1A1AA`, Space Grotesk.
