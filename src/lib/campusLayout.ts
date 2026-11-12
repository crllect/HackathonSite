import type { BankSide, Course, Point } from "./course";
import { CAMPUS_SCALE, type Campus, type CampusBuilding } from "./campus";
import { clamp } from "./math";
import { overlaps, type Space } from "./space";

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

const CELL = 5;

const LABEL = { charWidth: 9.5, padding: 28, height: 26 };

const FIT = { minScale: 0.62, margin: 44 };

const NUDGE = { step: 10, tries: 4, maxPush: 90 };

const MIN_AREA = 90;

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
  const taken = new Map<number, number>();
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

  const touches = (cells: [number, number][], cluster: number) =>
    cells.some(([column, row]) =>
      [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const owner = taken.get(key(column + dx, row + dy));
        return owner !== undefined && owner !== cluster;
      }),
    );

  const fits = (points: Point[], depth: number, cluster: number) => {
    const cells = cellsOf(points, depth);
    return cells.length > 0 && !touches(cells, cluster);
  };

  return {
    fits,
    claim: (points: Point[], depth: number, cluster: number) => {
      cellsOf(points, depth).forEach(([column, row]) => taken.set(key(column, row), cluster));
    },
  };
};

export { signedArea };

const boxOf = (points: Point[], depth = 0) => {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) + depth };
};

type Candidate = { building: CampusBuilding; world: Point[]; depth: number };

const shifted = (points: Point[], dx: number): Point[] => points.map(([x, y]) => [x + dx, y]);

const mainSide = (campus: Campus): BankSide =>
  campus.buildings.filter((building) => building.side > 0).length >= campus.buildings.length / 2 ? 1 : -1;

const scaleFor = ({ campus, origin, course, width, setback }: Pick<LayoutInput, "campus" | "origin" | "course" | "width" | "setback">) => {
  const side = mainSide(campus);
  const front = course.bankAt(origin, side) + side * setback;
  const available = (side > 0 ? width - front : front) - FIT.margin;
  return clamp(available / Math.max(1, campus.reach[side]), FIT.minScale, CAMPUS_SCALE);
};

const placeLabel = ({ campus, origin, course, setback, land, scale }: Pick<LayoutInput, "campus" | "origin" | "course" | "setback" | "land"> & { scale: number }) => {
  const spot = campus.label;
  if (!spot) return undefined;
  const y = origin + spot.y * scale;
  const x = course.bankAt(y, spot.side) + spot.side * setback + (spot.x - (spot.side * campus.riverGap) / 2) * scale;
  const w = campus.name.length * LABEL.charWidth + LABEL.padding;
  const box = { left: x - w / 2, right: x + w / 2, top: y - LABEL.height / 2, bottom: y + LABEL.height / 2 };
  land.occupy(box);
  return { label: { x, y, text: campus.name } satisfies CampusLabel, box };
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
  const named = placeLabel({ campus, origin, course, setback, land, scale });

  const toWorld = (building: CampusBuilding): Candidate => ({
    building,
    world: building.points.map(([x, y]): Point => [base(building.side) + (x - (building.side * campus.riverGap) / 2) * scale, origin + y * scale]),
    depth: wallDepth(building.levels, scale),
  });

  const usable = ({ world, depth }: Candidate) => {
    const box = boxOf(world, depth);
    const onScreen = box.left >= FIT.margin && box.right <= width - FIT.margin && box.top >= 0 && box.bottom <= height;
    const clearOfName = !named || !overlaps(box, named.box);
    return onScreen && clearOfName && areaOf(world) >= MIN_AREA && reserved.fits(box);
  };

  const pushNeeded = ({ building, world }: Candidate) =>
    Math.max(0, ...world.map(([x, y]) => roadside - building.side * (x - course.bankAt(y, building.side))));

  const placeGroup = (group: Candidate[], cluster: number) => {
    const side = group[0].building.side;
    const push = Math.max(...group.map(pushNeeded));
    if (push > NUDGE.maxPush) return false;
    for (let attempt = 0; attempt <= NUDGE.tries; attempt += 1) {
      const dx = side * (push + attempt * NUDGE.step);
      const moved = group.map((candidate) => ({ ...candidate, world: shifted(candidate.world, dx) }));
      if (!moved.every((candidate) => usable(candidate))) return false;
      if (!moved.every((candidate) => footprints.fits(candidate.world, candidate.depth, cluster))) continue;
      moved.forEach((candidate) => footprints.claim(candidate.world, candidate.depth, cluster));
      placed.push(...moved);
      return true;
    }
    return false;
  };

  const placed: Candidate[] = [];
  const clusters = new Map<number, Candidate[]>();
  campus.buildings.map(toWorld).filter(usable).forEach((candidate) => {
    const group = clusters.get(candidate.building.cluster);
    if (group) group.push(candidate);
    else clusters.set(candidate.building.cluster, [candidate]);
  });

  let loose = 0;
  const innerness = (group: Candidate[]) => Math.min(...group.flatMap(({ building }) => building.points.map(([x]) => Math.abs(x))));
  [...clusters]
    .sort(([, a], [, b]) => innerness(a) - innerness(b))
    .forEach(([cluster, group]) => {
      if (placeGroup(group, cluster)) return;
      [...group].sort((a, b) => areaOf(b.world) - areaOf(a.world)).forEach((candidate) => placeGroup([candidate], (loose -= 1)));
    });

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

  return { buildings, label: named?.label };
};
