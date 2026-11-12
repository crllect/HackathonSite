import { virtualModule } from "./virtual.ts";

const FIELD = {
  seed: 11,
  cell: 160,
  width: 2880,
  height: 19200,
  controls: 44,
  power: 2.2,
  size: [0.55, 1.6],
  angle: [-38, 38],
} as const;

const createRandom = (seed: number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

type Control = { x: number; y: number; size: number; angle: number; phase: number };

const between = (random: () => number, [min, max]: readonly [number, number]) => min + random() * (max - min);

const controlsOf = (random: () => number): Control[] =>
  Array.from({ length: FIELD.controls }, () => ({
    x: random() * FIELD.width,
    y: random() * FIELD.height,
    size: between(random, FIELD.size),
    angle: between(random, FIELD.angle),
    phase: random() * Math.PI * 2,
  }));

const blend = (controls: Control[], x: number, y: number) => {
  const weights = controls.map((control) => 1 / Math.max(1, Math.hypot(control.x - x, control.y - y)) ** FIELD.power);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const mean = (pick: (control: Control) => number) =>
    controls.reduce((sum, control, index) => sum + pick(control) * weights[index], 0) / total;
  return {
    size: mean((control) => control.size),
    angle: mean((control) => control.angle),
    phase: Math.atan2(mean((control) => Math.sin(control.phase)), mean((control) => Math.cos(control.phase))),
  };
};

const buildField = () => {
  const controls = controlsOf(createRandom(FIELD.seed));
  const columns = Math.ceil(FIELD.width / FIELD.cell) + 1;
  const rows = Math.ceil(FIELD.height / FIELD.cell) + 1;
  const cells = Array.from({ length: rows * columns }, (_, index) =>
    blend(controls, (index % columns) * FIELD.cell, Math.floor(index / columns) * FIELD.cell),
  );
  return {
    cell: FIELD.cell,
    columns,
    rows,
    size: cells.map(({ size }) => Math.round(size * 100)),
    angle: cells.map(({ angle }) => Math.round(angle)),
    phase: cells.map(({ phase }) => Math.round((((phase / (Math.PI * 2)) % 1) + 1) % 1 * 100)),
  };
};

export const waterField = () => virtualModule({ id: "virtual:water-field", build: buildField });
