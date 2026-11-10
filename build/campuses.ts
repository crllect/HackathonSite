import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { virtualModule } from "./virtual";

type Point = [x: number, y: number];

type Side = -1 | 1;

type Building = { side: Side; levels: number; dome: boolean; points: number[] };

const PARAMETERS: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7 };

const TOKEN = /[MmLlHhVvCcSsQqTtAaZz]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g;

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
        side: (meanX >= 0 ? 1 : -1) as Side,
        levels: Number(attribute(tag, "data-levels") ?? 3),
        dome: attribute(tag, "data-dome") === "true",
      },
    ];
  });

const withoutSetback = (buildings: ReturnType<typeof parseBuildings>, riverGap: number): Building[] => {
  const nearest = (side: Side) =>
    Math.min(...buildings.filter((building) => building.side === side).flatMap(({ ring }) => ring.map(([x]) => Math.abs(x) - riverGap / 2)));
  const setback: Record<Side, number> = { [-1]: nearest(-1), [1]: nearest(1) };
  return buildings.map(({ ring, side, levels, dome }) => ({
    side,
    levels: Math.round(levels),
    dome,
    points: ring.flatMap(([x, y]) => [Math.round(x - side * setback[side]), Math.round(y)]),
  }));
};

const campusOf = (file: string) => {
  const svg = readFileSync(file, "utf8");
  const riverGap = Number(attribute(svg, "data-river-gap") ?? 0);
  return { name: attribute(svg, "data-name") ?? "", riverGap, buildings: withoutSetback(parseBuildings(svg), riverGap) };
};

export const campuses = (folder: string, ids: string[]) => {
  const files = Object.fromEntries(ids.map((id) => [id, resolve(folder, `${id}.svg`)]));
  return virtualModule({
    id: "virtual:campuses",
    watch: Object.values(files),
    build: () => Object.fromEntries(Object.entries(files).map(([id, file]) => [id, campusOf(file)])),
  });
};
