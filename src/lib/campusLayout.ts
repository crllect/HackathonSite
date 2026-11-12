import type { BankSide, Course, Point } from "./course";
import { CAMPUS_SCALE, type Campus, type CampusBuilding } from "./campus";
import { clamp } from "./math";
import { ELEVATION } from "./elevation";
import type { Box, Space } from "./space";

export type PlacedBuilding = {
  x: number;
  y: number;
  w: number;
  h: number;
  shape: Point[];
  levels: number;
  depth: number;
  dome: boolean;
  side: BankSide;
};

export type CampusLabel = { x: number; y: number; text: string };

type LayoutInput = {
  campus: Campus;
  origin: number;
  course: Course;
  width: number;
  height: number;
  reserved: Space;
  land: Space;
  roadside: number;
  setback: number;
};

const CELL = 3;

const GAP_CELLS = 2;

export const NAMEPLATE = { fontSize: 14, charWidth: 7.4, padding: 14, height: 20, radius: 6 };

const DENSITY = { cell: 36, reach: 2, riverPull: 160 };

export const nameplateWidth = (text: string) => text.length * NAMEPLATE.charWidth + NAMEPLATE.padding;

const FIT = { minScale: 0.62, margin: 44 };

const NUDGE = { step: 6, vertical: 42, outward: 18, maxPush: 90 };

const NUDGES = (() => {
  const offsets: Point[] = [];
  for (let dy = -NUDGE.vertical; dy <= NUDGE.vertical; dy += NUDGE.step) {
    for (let dx = 0; dx <= NUDGE.outward; dx += NUDGE.step) offsets.push([dx, dy]);
  }
  return offsets.sort((a, b) => Math.abs(a[1]) + a[0] * 1.5 - (Math.abs(b[1]) + b[0] * 1.5));
})();

const MIN_AREA = 90;

const LEAN_PER_ELEVATION = 0.35;

const SHRINK_STEPS = [1, 0.86, 0.74];

export const elevationOfLevels = (levels: number) =>
  levels >= 9 ? ELEVATION.tower : levels >= 5 ? ELEVATION.canopy : ELEVATION.roof;

export const wallDepth = (levels: number, scale = CAMPUS_SCALE) =>
  Math.min(11, 3 + levels * 0.9) * clamp(scale / CAMPUS_SCALE, 0.45, 1);

const signedArea = (points: Point[]) =>
  points.reduce((sum, [x, y], index) => {
    const [nx, ny] = points[(index + 1) % points.length];
    return sum + x * ny - nx * y;
  }, 0) / 2;

export const areaOf = (points: Point[]) => Math.abs(signedArea(points));

export const contains = (points: Point[], x: number, y: number) => {
  let inside = false;
  for (let index = 0, previous = points.length - 1; index < points.length; previous = index, index += 1) {
    const [xi, yi] = points[index];
    const [xj, yj] = points[previous];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

const createFootprints = () => {
  const taken = new Set<number>();
  const key = (column: number, row: number) => row * 100000 + column;

  const cellsOf = (points: Point[], depth: number) => {
    const xs = points.map(([x]) => x);
    const ys = points.map(([, y]) => y);
    const cells: [number, number][] = [];
    for (let row = Math.floor(Math.min(...ys) / CELL); row <= Math.ceil((Math.max(...ys) + depth) / CELL); row += 1) {
      for (let column = Math.floor(Math.min(...xs) / CELL); column <= Math.ceil(Math.max(...xs) / CELL); column += 1) {
        const [cx, cy] = [(column + 0.5) * CELL, (row + 0.5) * CELL];
        if (contains(points, cx, cy) || contains(points, cx, cy - depth / 2) || contains(points, cx, cy - depth)) cells.push([column, row]);
      }
    }
    return cells;
  };

  const touches = (cells: [number, number][]) =>
    cells.some(([column, row]) => {
      for (let dx = -GAP_CELLS; dx <= GAP_CELLS; dx += 1) {
        for (let dy = -GAP_CELLS; dy <= GAP_CELLS; dy += 1) if (taken.has(key(column + dx, row + dy))) return true;
      }
      return false;
    });

  return {
    fits: (points: Point[], depth: number) => {
      const cells = cellsOf(points, depth);
      return cells.length > 0 && !touches(cells);
    },
    claim: (points: Point[], depth: number) => cellsOf(points, depth).forEach(([column, row]) => taken.add(key(column, row))),
  };
};

export { signedArea };

const boxOf = (points: Point[], depth = 0) => {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) + depth };
};

type Candidate = { building: CampusBuilding; world: Point[]; depth: number };

const mainSide = (campus: Campus): BankSide =>
  campus.buildings.filter((building) => building.side > 0).length >= campus.buildings.length / 2 ? 1 : -1;

const scaleFor = ({ campus, origin, course, width, setback }: Pick<LayoutInput, "campus" | "origin" | "course" | "width" | "setback">) => {
  const side = mainSide(campus);
  const front = course.bankAt(origin, side) + side * setback;
  const available = (side > 0 ? width - front : front) - FIT.margin;
  return clamp(available / Math.max(1, campus.reach[side]), FIT.minScale, CAMPUS_SCALE);
};

type LabelInput = Pick<LayoutInput, "campus" | "course" | "width" | "reserved" | "land" | "roadside"> & { buildings: PlacedBuilding[] };

const onLandBeyondRoad = (box: Box, course: Course, roadside: number) =>
  [box.top, (box.top + box.bottom) / 2, box.bottom].every(
    (row) => box.left - course.bankAt(row, 1) >= roadside || course.bankAt(row, -1) - box.right >= roadside,
  );

const densityRanking = (buildings: PlacedBuilding[]) => {
  const cells = new Map<string, { column: number; row: number; area: number }>();
  buildings.forEach((building) => {
    const [column, row] = [Math.floor(building.x / DENSITY.cell), Math.floor(building.y / DENSITY.cell)];
    const cell = cells.get(`${column}:${row}`) ?? { column, row, area: 0 };
    cell.area += building.w * building.h;
    cells.set(`${column}:${row}`, cell);
  });
  const around = ({ column, row }: { column: number; row: number }) => {
    let total = 0;
    for (let dx = -DENSITY.reach; dx <= DENSITY.reach; dx += 1) {
      for (let dy = -DENSITY.reach; dy <= DENSITY.reach; dy += 1) total += cells.get(`${column + dx}:${row + dy}`)?.area ?? 0;
    }
    return total;
  };
  return [...cells.values()]
    .map((cell) => ({ x: (cell.column + 0.5) * DENSITY.cell, y: (cell.row + 0.5) * DENSITY.cell, score: around(cell) }))
    .sort((a, b) => b.score - a.score);
};

const placeLabel = ({ campus, buildings, course, width, reserved, land, roadside }: LabelInput): CampusLabel | undefined => {
  const w = nameplateWidth(campus.name);
  const boxAt = (x: number, y: number) => ({ left: x - w / 2, right: x + w / 2, top: y - NAMEPLATE.height / 2, bottom: y + NAMEPLATE.height / 2 });
  const fits = (box: Box) =>
    box.left >= FIT.margin && box.right <= width - FIT.margin && reserved.fits(box) && onLandBeyondRoad(box, course, roadside);
  const side = mainSide(campus);
  const inland = (x: number, y: number) => Math.max(0, side * (x - course.bankAt(y, side)) - roadside);
  const spot = densityRanking(buildings.filter((building) => building.side === side))
    .map((cell) => ({ ...cell, score: cell.score / (1 + inland(cell.x, cell.y) / DENSITY.riverPull) }))
    .sort((a, b) => b.score - a.score)
    .find(({ x, y }) => fits(boxAt(x, y)));
  if (!spot) return undefined;
  land.occupy(boxAt(spot.x, spot.y));
  return { x: spot.x, y: spot.y, text: campus.name };
};

const SLIDE = { range: 720, step: 40, stayNearBridge: 0.15 };

type Extent = { side: BankSide; left: number; right: number; top: number; bottom: number; area: number };

const extentsOf = (campus: Campus): Extent[] =>
  campus.buildings.map(({ side, points }) => {
    const xs = points.map(([x]) => x);
    const ys = points.map(([, y]) => y);
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    return { side, left, right, top, bottom, area: (right - left) * (bottom - top) };
  });

const visibleArea = (extents: Extent[], input: LayoutInput, origin: number) => {
  const { campus, course, width, height, reserved, roadside, setback } = input;
  const scale = scaleFor({ campus, origin, course, width, setback });
  return extents.reduce((sum, extent) => {
    const base = course.bankAt(origin, extent.side) + extent.side * setback;
    const toX = (x: number) => base + (x - (extent.side * campus.riverGap) / 2) * scale;
    const box = {
      left: Math.min(toX(extent.left), toX(extent.right)),
      right: Math.max(toX(extent.left), toX(extent.right)),
      top: origin + extent.top * scale,
      bottom: origin + extent.bottom * scale,
    };
    const onScreen = box.left >= FIT.margin && box.right <= width - FIT.margin && box.top >= 0 && box.bottom <= height;
    const inner = extent.side > 0 ? box.left : box.right;
    const clearOfRoad = extent.side * (inner - course.bankAt((box.top + box.bottom) / 2, extent.side)) >= roadside - NUDGE.maxPush;
    return onScreen && clearOfRoad && reserved.fits(box) ? sum + extent.area * scale * scale : sum;
  }, 0);
};

const bestOrigin = (input: LayoutInput) => {
  const extents = extentsOf(input.campus);
  const offsets = Array.from({ length: (SLIDE.range * 2) / SLIDE.step + 1 }, (_, index) => index * SLIDE.step - SLIDE.range);
  const scored = offsets.map((offset) => {
    const area = visibleArea(extents, input, input.origin + offset);
    return { offset, score: area * (1 - (SLIDE.stayNearBridge * Math.abs(offset)) / SLIDE.range) };
  });
  return input.origin + scored.reduce((best, candidate) => (candidate.score > best.score ? candidate : best)).offset;
};

export const layoutCampus = (input: LayoutInput) => layoutAt({ ...input, origin: bestOrigin(input) });

const layoutAt = ({ campus, origin, course, width, height, reserved, land, roadside, setback }: LayoutInput) => {
  const footprints = createFootprints();
  const scale = scaleFor({ campus, origin, course, width, setback });
  const base = (side: BankSide) => course.bankAt(origin, side) + side * setback;

  const toWorld = (building: CampusBuilding): Candidate => ({
    building,
    world: building.points.map(([x, y]): Point => [base(building.side) + (x - (building.side * campus.riverGap) / 2) * scale, origin + y * scale]),
    depth: wallDepth(building.levels, scale),
  });

  const usable = ({ world, depth }: Candidate) => {
    const box = boxOf(world, depth);
    const onScreen = box.left >= FIT.margin && box.right <= width - FIT.margin && box.top >= 0 && box.bottom <= height;
    return onScreen && areaOf(world) >= MIN_AREA && reserved.fits(box);
  };

  const pushNeeded = ({ building, world, depth }: Candidate) => {
    const clearance = roadside + elevationOfLevels(building.levels) * LEAN_PER_ELEVATION;
    const walls = world.map(([x, y]): Point => [x, y + depth]);
    return Math.max(0, ...[...world, ...walls].map(([x, y]) => clearance - building.side * (x - course.bankAt(y, building.side))));
  };

  const shrunk = (candidate: Candidate, factor: number): Candidate => {
    if (factor === 1) return candidate;
    const [cx, cy] = [
      candidate.world.reduce((sum, [x]) => sum + x, 0) / candidate.world.length,
      candidate.world.reduce((sum, [, y]) => sum + y, 0) / candidate.world.length,
    ];
    return { ...candidate, world: candidate.world.map(([x, y]): Point => [cx + (x - cx) * factor, cy + (y - cy) * factor]), depth: candidate.depth * factor };
  };

  const moved = (candidate: Candidate, dx: number, dy: number): Candidate => ({
    ...candidate,
    world: candidate.world.map(([x, y]): Point => [x + dx, y + dy]),
  });

  const placed: Candidate[] = [];

  const place = (candidate: Candidate) =>
    NUDGES.some(([outward, dy]) => {
      const lifted = moved(candidate, 0, dy);
      const push = pushNeeded(lifted);
      if (push > NUDGE.maxPush) return false;
      const settled = moved(lifted, candidate.building.side * (push + outward), 0);
      if (!usable(settled) || !footprints.fits(settled.world, settled.depth)) return false;
      footprints.claim(settled.world, settled.depth);
      placed.push(settled);
      return true;
    });

  campus.buildings
    .map(toWorld)
    .filter(usable)
    .sort((a, b) => areaOf(b.world) - areaOf(a.world))
    .forEach((candidate) => SHRINK_STEPS.some((factor) => place(shrunk(candidate, factor))));

  const buildings = placed.map(({ building, world, depth }): PlacedBuilding => {
    const box = boxOf(world, depth);
    land.occupy(box);
    const center: Point = [(box.left + box.right) / 2, (box.top + box.bottom - depth) / 2];
    return {
      x: center[0],
      y: center[1],
      w: box.right - box.left,
      h: box.bottom - box.top - depth,
      shape: world.map(([x, y]): Point => [x - center[0], y - center[1]]),
      levels: building.levels,
      depth,
      dome: building.dome,
      side: building.side,
    };
  });

  return { buildings, label: placeLabel({ campus, buildings, course, width, reserved, land, roadside }) };
};
