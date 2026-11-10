# Campus maps (OpenStreetMap)

The Harvard and MIT campuses along the river are real building footprints from [OpenStreetMap](https://www.openstreetmap.org/). They are not hand-drawn guesses. Everything used to make them lives in this folder.

| File | What it is |
| --- | --- |
| `harvard.svg`, `mit.svg` | The campus footprints the site draws. **Edit these.** |
| `fetch.mjs` | Downloads the OSM data and writes the two SVGs. |
| `raw/*.json` | The raw Overpass API downloads (buildings, the Charles centerline, the bridges and the river's water area). They are cached so re-running the script doesn't hit the network. |

## How the SVGs work

Each SVG is a campus "straightened out" along the Charles, measured in meters:

- **y** is distance downstream along the river from the reference bridge. The reference bridge is Anderson Memorial Bridge for Harvard and Harvard Bridge (Mass Ave) for MIT. It is drawn as the dark line at `y = 0`; negative y is upstream.
- **x** is distance from the bank. The blue band in the middle stands in for the river. Its width is `data-river-gap` on the root `<svg>`. Cambridge is on the right (positive x), and Allston and Boston are on the left.

At build time, `build/campuses.ts` reads both SVGs and turns them into compact numbers for the site, so the SVG text itself is never shipped. On the site, that band becomes the drawn river plus its paths and roads. The empty strip between the water and each campus's first row of buildings (Memorial Drive and the riverfront paths) is removed, because the site already draws its own road there. Each building keeps its real shape and its real distance from the bank, and is scaled by `CAMPUS_SCALE` in `src/lib/campus.ts`. Harvard is anchored to the first bridge (Anderson) and MIT to the Harvard Bridge stop. Footprints are dropped if they land under a card, on a cross street, or off screen. Where two mapped buildings would touch or overlap after placement, the larger one is kept and the smaller one is cut. The campus name label is placed on open land beside the campus, never on water or on a building.

## Editing by hand

Open `harvard.svg` or `mit.svg` in any editor (Figma, Inkscape, Illustrator, or a text editor). While `npm run dev` is running, saving either file reloads the page with your change. Production builds pick them up automatically.

Rules the site expects:

- Buildings go inside `<g id="buildings">`. Anything outside it, like the `guides` group, is ignored.
- Each building is one `<path>` or `<polygon>`. Only the first ring (outline) of a path is used.
- **Don't apply transforms** (`transform="…"`) to buildings or the buildings group. Some editors add them when you move things; if yours does, flatten or apply the transform before saving.
- Optional attributes:
  - `data-levels="4"` sets how tall it reads: wall thickness, shadow length and scroll parallax.
  - `data-dome="true"` draws a dome on the roof.
  - `data-name` and `data-osm` are just for reference.
- To remove a building, delete its path. To add one, draw a closed shape inside the group.

## Re-downloading or changing the realism

```bash
npm run campuses
```

This regenerates both SVGs from the cached `raw/` data. **It overwrites hand edits**, so commit or copy your changes first.

```bash
npm run campuses -- --refresh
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
