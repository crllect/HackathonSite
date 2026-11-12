import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { virtualModule } from "./virtual.ts";

type Point = [x: number, y: number];

type Side = -1 | 1;

type Building = { side: Side; levels: number; dome: boolean; cluster: number; points: number[] };

const TOUCHING_METERS = 2.5;

const PARAMETERS: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7 };

const TOKEN = /[MmLlHhVvCcSsQqTtAaZz]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g;

const sideOf = (x: number): Side => (x >= 0 ? 1 : -1);

const attribute = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];

const ringOfPath = (d: string): Point[] => {
  const tokens = d.match(TOKEN) ?? [];
  const points: Point[] = [];
  let command = "M";
  let cursor: Point = [0, 0];
  let index = 0;
  while (index < tokens.length) {
    const token = tokens[index];
    if (/^[a-z]$/i.test(token)) {
      if (/^z$/i.test(token)) break;
      command = token;
      index += 1;
      continue;
    }
    const upper = command.toUpperCase();
    const relative = command !== upper;
    const values = tokens.slice(index, index + PARAMETERS[upper]).map(Number);
    index += PARAMETERS[upper];
    if (upper === "H") cursor = [relative ? cursor[0] + values[0] : values[0], cursor[1]];
    else if (upper === "V") cursor = [cursor[0], relative ? cursor[1] + values[0] : values[0]];
    else {
      const [x, y] = values.slice(-2);
      cursor = relative ? [cursor[0] + x, cursor[1] + y] : [x, y];
    }
    if (upper === "M") command = relative ? "l" : "L";
    points.push(cursor);
  }
  return points;
};

const ringOfPolygon = (list: string): Point[] => {
  const values = list.trim().split(/[\s,]+/).map(Number);
  return Array.from({ length: Math.floor(values.length / 2) }, (_, index): Point => [values[index * 2], values[index * 2 + 1]]);
};

const buildingsSection = (svg: string) => {
  const start = svg.search(/<g[^>]*id="buildings"/);
  return start < 0 ? "" : svg.slice(start, svg.indexOf("</svg>", start));
};

const parseBuildings = (svg: string) =>
  (buildingsSection(svg).match(/<(path|polygon)\b[^>]*>/g) ?? []).flatMap((tag) => {
    const d = attribute(tag, "d");
    const list = attribute(tag, "points");
    const points = d ? ringOfPath(d) : list ? ringOfPolygon(list) : [];
    if (points.length < 3) return [];
    const meanX = points.reduce((sum, [x]) => sum + x, 0) / points.length;
    return [
      {
        ring: points,
        side: sideOf(meanX),
        levels: Number(attribute(tag, "data-levels") ?? 3),
        dome: attribute(tag, "data-dome") === "true",
      },
    ];
  });

const FRONT_PERCENTILE = 0.1;

const REACH_PERCENTILE = 0.8;

const setbacksOf = (buildings: ReturnType<typeof parseBuildings>, riverGap: number): Record<Side, number> => {
  const front = (side: Side) => {
    const inner = buildings
      .filter((building) => building.side === side)
      .map(({ ring }) => Math.min(...ring.map(([x]) => Math.abs(x))) - riverGap / 2)
      .sort((a, b) => a - b);
    return inner.length ? inner[Math.floor(inner.length * FRONT_PERCENTILE)] : 0;
  };
  return { [-1]: front(-1), [1]: front(1) };
};

const parseLabel = (svg: string, setback: Record<Side, number>) => {
  const tag = svg.match(/<text\b[^>]*\bid="label"[^>]*>/)?.[0];
  if (!tag) return undefined;
  const [x, y] = [Number(attribute(tag, "x")), Number(attribute(tag, "y"))];
  if (!Number.isFinite(x) || !Number.isFinite(y)) return undefined;
  const side = sideOf(x);
  return { x: Math.round(x - side * setback[side]), y: Math.round(y), side };
};

const bounds = (ring: Point[]) => {
  const xs = ring.map(([x]) => x);
  const ys = ring.map(([, y]) => y);
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
};

const contains = (ring: Point[], [x, y]: Point) => {
  let inside = false;
  for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index, index += 1) {
    const [xi, yi] = ring[index];
    const [xj, yj] = ring[previous];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

const gapToEdges = (point: Point, ring: Point[]) =>
  Math.min(
    ...ring.map((a, index) => {
      const b = ring[(index + 1) % ring.length];
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const t = Math.max(0, Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(point[0] - (a[0] + dx * t), point[1] - (a[1] + dy * t));
    }),
  );

const touching = (a: Point[], b: Point[]) => {
  const [boxA, boxB] = [bounds(a), bounds(b)];
  const apart =
    boxA.left > boxB.right + TOUCHING_METERS ||
    boxB.left > boxA.right + TOUCHING_METERS ||
    boxA.top > boxB.bottom + TOUCHING_METERS ||
    boxB.top > boxA.bottom + TOUCHING_METERS;
  if (apart) return false;
  return (
    a.some((point) => contains(b, point) || gapToEdges(point, b) <= TOUCHING_METERS) ||
    b.some((point) => contains(a, point) || gapToEdges(point, a) <= TOUCHING_METERS)
  );
};

const clustersOf = (buildings: { ring: Point[]; side: Side }[]) => {
  const parent = buildings.map((_, index) => index);
  const root = (index: number): number => (parent[index] === index ? index : (parent[index] = root(parent[index])));
  buildings.forEach((a, i) =>
    buildings.slice(i + 1).forEach((b, offset) => {
      if (a.side === b.side && touching(a.ring, b.ring)) parent[root(i + 1 + offset)] = root(i);
    }),
  );
  return buildings.map((_, index) => root(index));
};

const campusOf = (file: string) => {
  const svg = readFileSync(file, "utf8");
  const riverGap = Number(attribute(svg, "data-river-gap") ?? 0);
  const parsed = parseBuildings(svg);
  const setback = setbacksOf(parsed, riverGap);
  const clusters = clustersOf(parsed);
  const reach = (side: Side) => {
    const outer = parsed
      .filter((building) => building.side === side)
      .map(({ ring }) => Math.max(...ring.map(([x]) => Math.abs(x))) - riverGap / 2 - setback[side])
      .sort((a, b) => a - b);
    return outer.length ? Math.round(outer[Math.floor((outer.length - 1) * REACH_PERCENTILE)]) : 0;
  };
  return {
    name: attribute(svg, "data-name") ?? "",
    riverGap,
    reach: { [-1]: reach(-1), [1]: reach(1) },
    label: parseLabel(svg, setback),
    buildings: parsed.map(({ ring, side, levels, dome }, index): Building => ({
      side,
      levels: Math.round(levels),
      dome,
      cluster: clusters[index],
      points: ring.flatMap(([x, y]) => [Math.round(x - side * setback[side]), Math.round(y)]),
    })),
  };
};

export const campuses = (folder: string, ids: string[]) => {
  const files = Object.fromEntries(ids.map((id) => [id, resolve(folder, `${id}.svg`)]));
  return virtualModule({
    id: "virtual:campuses",
    watch: Object.values(files),
    build: () => Object.fromEntries(Object.entries(files).map(([id, file]) => [id, campusOf(file)])),
  });
};
