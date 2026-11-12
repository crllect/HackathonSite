# Campus maps (OpenStreetMap)

The Harvard and MIT campuses along the river are real building footprints from [OpenStreetMap](https://www.openstreetmap.org/). They are not hand-drawn guesses. Everything used to make them lives in this folder.

| File | What it is |
| --- | --- |
| `harvard.svg`, `mit.svg` | The campus footprints the site draws. **Edit these.** |
| `fetch.mjs` | Downloads the OSM data and writes the two SVGs. |
| `raw/*.json` | The raw Overpass API downloads (buildings, the Charles centerline, the bridges and the river's water area). They are cached so re-running the script doesn't hit the network. |

## How the SVGs work

Each SVG is the real campus map in meters, turned so the Charles at the reference bridge flows straight down the page:

- **y** is distance downstream from the reference bridge, which is drawn as the dark line at `y = 0` (negative y is upstream). Anderson Memorial Bridge is Harvard's reference; Harvard Bridge (Mass Ave) is MIT's.
- **x** is distance across the river. Cambridge is on the right (positive x); Allston and Boston are on the left. The real Charles bends, so the map is slid sideways row by row to straighten it, and the blue band stands in for the river (its width is `data-river-gap`). Sliding keeps every building's real spacing along the river, so buildings never bunch up into a line.

At build time, `build/campuses.ts` reads both SVGs and turns them into compact numbers for the site, so the SVG text itself is never shipped. Buildings that touch in the real map (like the wings of one Harvard house) are grouped into one complex.

On the site:

- The campus is placed as one map near its bridge, so it keeps its real layout. Before placing it, the site tries sliding it up or down the river (up to 720px either way, `SLIDE` in `src/lib/campusLayout.ts`) and uses the spot where the most building area lands fully on screen, clear of cards and streets. That's usually beside the hero or a crossing between cards, where the land is widest. In the SVGs each joined complex was slid sideways as a single piece to straighten the river, so building shapes are never skewed. The front row starts at the site's road (the empty riverside strip, Memorial Drive, is dropped); the front is measured from the 10% closest buildings, so a single boathouse on the water can't push everything back.
- Its size adapts to the land on screen: it aims to fit most of the campus (how far inland 80% of its buildings reach) beside the road, but never smaller than `FIT.minScale` (0.62 px/m, in `src/lib/campusLayout.ts`) so buildings stay readable, nor larger than `CAMPUS_SCALE` (1.08 px/m, in `src/lib/campus.ts`). Wall height shrinks along with the scale. Only buildings fully on screen are drawn, so the screen edge never slices through one; wider screens show more of the campus.
- Where the drawn river bends into the campus, a complex is nudged outward a little; complexes that still collide, and buildings under cards, on cross streets, off screen or too small to see, are cut. Pieces of the same complex always stay joined.
- The campus name sits wherever its `<text id="label">` is placed in the SVG, and buildings are kept out of its box.
- Phones have no land beside the river (it fills the screen), so campuses only appear on wider layouts.

## Editing by hand

Open `harvard.svg` or `mit.svg` in any editor (Figma, Inkscape, Illustrator, or a text editor). While `bun run dev` is running, saving either file reloads the page with your change. Production builds pick them up automatically.

Rules the site expects:

- Buildings go inside `<g id="buildings">`. Anything outside it, like the `guides` group, is ignored.
- Each building is one `<path>` or `<polygon>`. Only the first ring (outline) of a path is used.
- **Don't apply transforms** (`transform="…"`) to buildings or the buildings group. Some editors add them when you move things; if yours does, flatten or apply the transform before saving.
- Optional attributes:
  - `data-levels="4"` sets how tall it reads: wall thickness, shadow length and scroll parallax.
  - `data-dome="true"` draws a dome on the roof.
  - `data-name` and `data-osm` are just for reference.
- To remove a building, delete its path. To add one, draw a closed shape inside the group.
- The campus name ("Harvard", "MIT") is the `<text id="label">` in the `labels` group. Move it to wherever the name should sit; its `x`/`y` use the same meters as the buildings, and the site places it exactly there. Delete it to hide the name. Re-running `bun run campuses` keeps your label position; the starting spots for brand-new SVGs are the `label` values in `fetch.mjs`.

## Re-downloading or changing the realism

```bash
bun run campuses
```

This regenerates both SVGs from the cached `raw/` data. **It overwrites hand edits**, so commit or copy your changes first.

```bash
bun run campuses --refresh
```

This re-downloads from OpenStreetMap first. The public Overpass servers are often busy; the script retries with backoff across a few mirrors.

Realism knobs:

| Where | Setting | Effect |
| --- | --- | --- |
| `fetch.mjs` → `TUNING.simplifyMeters` | `3` | How much outlines are simplified. Higher means blockier, chibi-er shapes. |
| `fetch.mjs` → `TUNING.minAreaSquareMeters` | `120` | Smaller buildings (sheds, kiosks) are skipped. |
| `fetch.mjs` → `TUNING.maxBankDistanceMeters` | `1400` | How far inland from the river buildings are kept. |
| `fetch.mjs` → `TUNING.riverGapMeters` | `80` | Width of the stand-in river band in the SVGs (cosmetic). |
| `src/lib/campus.ts` → `CAMPUS_SCALE` | `1.08` | Pixels per meter on the site. Higher means bigger campuses that spread further off-screen. |

Building colors are in `CAMPUS_TONES` in `src/components/River/LandProps.tsx`. Wall height comes from `data-levels` (`wallDepth` in `src/lib/campusLayout.ts`), and the rounded roofs, windows and rooftop details come from `src/lib/buildingArt.ts`.

## License

Map data © OpenStreetMap contributors, available under the [Open Database License](https://www.openstreetmap.org/copyright). The site footer carries the required attribution; keep it if these maps stay on the site.
