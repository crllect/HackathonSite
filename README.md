# RindgeHacks

A Hack Club hackathon site built with Solid.js, Vite, SCSS, GSAP and a dream. You fly down the Charles River from Cambridge to Boston Harbor as you scroll because someone at CS club thought that would be cool (I agree)

```bash
bun install
bun run dev
```

Bun is what the project uses, but nothing enforces it: npm, pnpm or yarn work the same with their own `install` and `run dev`. Lock files are gitignored, so whichever you use won't show up in diffs.

## Where things are

- `src/content.ts`: every piece of copy, including the event details, schedule, FAQ, sponsors, venue, and the river stops (their order, landmark bridges, and which bank each card sits on).
- `src/lib/river.ts`: builds the river from where the cards land on the page. It produces the banks, bridges, trees, boats, and landmarks.
- `src/components/Falcon/FalconPilot.tsx`: the falcon. It follows the river while you scroll and lands on any element marked `data-perch`.
- `src/lib/intro.ts`: the opening flight that reveals the title.
- `osm/`: all of the open street maps stuff. Do not touch this unless you know what you are doing pls, its a pain to fix if broken. This is how I got toony looking buildings that are from real maps data
