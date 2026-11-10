import type { BankSide, Course, Point } from "./course";
import { CAMPUS_SCALE, type Campus } from "./campus";
import type { Space } from "./space";

export type PlacedBuilding = {
  x: number;
  y: number;
  w: number;
  h: number;
  shape: Point[];
  levels: number;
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

const LABEL = { charWidth: 9.5, padding: 28, height: 26, edge: 10 };

export const wallDepth = (levels: number) => Math.min(11, 3 + levels * 0.9);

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
    cells.some(([column, row]) =>
      [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => taken.has(key(column + dx, row + dy))),
    );

  return {
    claim: (points: Point[], depth: number) => {
      const cells = cellsOf(points, depth);
      if (!cells.length || touches(cells)) return false;
      cells.forEach(([column, row]) => taken.add(key(column, row)));
      return true;
    },
  };
};

export { signedArea };

const boxOf = (points: Point[], depth = 0) => {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) + depth };
};

const placeLabel = ({ text, buildings, course, width, land, roadside }: { text: string; buildings: PlacedBuilding[] } & Pick<LayoutInput, "course" | "width" | "land" | "roadside">) => {
  const onScreen = buildings.filter((building) => building.x > 0 && building.x < width);
  if (!onScreen.length) return undefined;
  const sides = [-1, 1] as const;
  const side = sides.reduce((best, candidate) =>
    onScreen.filter((building) => building.side === candidate).length > onScreen.filter((building) => building.side === best).length ? candidate : best,
  );
  const cluster = onScreen.filter((building) => building.side === side).sort((a, b) => a.y - b.y);
  const middle = cluster[Math.floor(cluster.length / 2)]?.y ?? onScreen[0].y;
  const w = text.length * LABEL.charWidth + LABEL.padding;
  for (const shift of [0, 40, -40, 80, -80, 130, -130, 190, -190, 260, -260]) {
    const y = middle + shift;
    for (let gap = roadside; gap < width; gap += 18) {
      const x = course.bankAt(y, side) + side * (gap + w / 2);
      if (x - w / 2 < LABEL.edge || x + w / 2 > width - LABEL.edge) break;
      const box = { left: x - w / 2, right: x + w / 2, top: y - LABEL.height / 2, bottom: y + LABEL.height / 2 };
      const clear = [box.top, y, box.bottom].every((row) => side * (x - side * (w / 2) - course.bankAt(row, side)) >= roadside);
      if (clear && land.claim(box)) return { x, y, text };
    }
  }
  return undefined;
};

export const layoutCampus = ({ campus, origin, course, width, height, reserved, land, roadside, setback }: LayoutInput) => {
  const footprints = createFootprints();
  const candidates = campus.buildings
    .map((building) => {
      const centerY = origin + (building.points.reduce((sum, [, y]) => sum + y, 0) / building.points.length) * CAMPUS_SCALE;
      const bank = course.bankAt(centerY, building.side) + building.side * setback;
      const world = building.points.map(([x, y]): Point => [bank + (x - (building.side * campus.riverGap) / 2) * CAMPUS_SCALE, origin + y * CAMPUS_SCALE]);
      return { building, world, area: areaOf(world), depth: wallDepth(building.levels) };
    })
    .sort((a, b) => b.area - a.area);

  const buildings = candidates.flatMap(({ building, world, depth }): PlacedBuilding[] => {
    const box = boxOf(world, depth);
    if (box.right < 0 || box.left > width || box.bottom < 0 || box.top > height) return [];
    if (!reserved.fits(box)) return [];
    if (!world.every(([x, y]) => building.side * (x - course.bankAt(y, building.side)) >= roadside)) return [];
    if (!footprints.claim(world, depth)) return [];
    land.occupy(box);
    const center: Point = [(box.left + box.right) / 2, (box.top + box.bottom - depth) / 2];
    return [
      {
        x: center[0],
        y: center[1],
        w: box.right - box.left,
        h: box.bottom - box.top - depth,
        shape: world.map(([x, y]): Point => [x - center[0], y - center[1]]),
        levels: building.levels,
        dome: building.dome,
        side: building.side,
      },
    ];
  });

  return { buildings, label: placeLabel({ text: campus.name, buildings, course, width, land, roadside }) };
};
