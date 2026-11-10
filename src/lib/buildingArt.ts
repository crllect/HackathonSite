import type { Point } from "./course";
import { areaOf, contains, signedArea } from "./campusLayout";

export type Wall = { quad: Point[]; windows: Point[] };

const CORNER = 3;

const WINDOW = { spacing: 11, inset: 6, minEdge: 16, minDepth: 7 };

const DETAIL = { minArea: 1600, size: [11, 8] as const };

export const roundedOutline = (points: Point[]) => {
  const count = points.length;
  const corners = points.map((point, index) => {
    const previous = points[(index - 1 + count) % count];
    const next = points[(index + 1) % count];
    const toward = (target: Point) => {
      const span = Math.hypot(target[0] - point[0], target[1] - point[1]);
      const cut = Math.min(CORNER, span / 2) / (span || 1);
      return [point[0] + (target[0] - point[0]) * cut, point[1] + (target[1] - point[1]) * cut] as const;
    };
    return { point, from: toward(previous), to: toward(next) };
  });
  const format = ([x, y]: readonly [number, number]) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  return `M${format(corners[0].to)}${corners
    .slice(1)
    .concat(corners[0])
    .map(({ point, from, to }) => `L${format(from)}Q${format(point)} ${format(to)}`)
    .join("")}Z`;
};

export const wallsOf = (points: Point[], depth: number): Wall[] => {
  const outward = signedArea(points) > 0 ? 1 : -1;
  return points.flatMap((a, index) => {
    const b = points[(index + 1) % points.length];
    const [ex, ey] = [b[0] - a[0], b[1] - a[1]];
    if (outward * -ex <= 0) return [];
    const [left, right] = a[0] <= b[0] ? [a, b] : [b, a];
    const length = Math.hypot(ex, ey);
    const count = depth >= WINDOW.minDepth && length >= WINDOW.minEdge ? Math.floor((length - WINDOW.inset * 2) / WINDOW.spacing) + 1 : 0;
    const windows = Array.from({ length: Math.max(0, count) }, (_, step): Point => {
      const t = count > 1 ? (WINDOW.inset + ((length - WINDOW.inset * 2) * step) / (count - 1)) / length : 0.5;
      return [left[0] + (right[0] - left[0]) * t, left[1] + (right[1] - left[1]) * t];
    });
    return [{ quad: [left, right, [right[0], right[1] + depth], [left[0], left[1] + depth]], windows }];
  });
};

export const roofSpot = (points: Point[]): Point | undefined => {
  if (areaOf(points) < DETAIL.minArea) return undefined;
  const center: Point = [points.reduce((sum, [x]) => sum + x, 0) / points.length, points.reduce((sum, [, y]) => sum + y, 0) / points.length];
  const [w, h] = DETAIL.size;
  const corners: Point[] = [
    [center[0] - w, center[1] - h],
    [center[0] + w, center[1] - h],
    [center[0] - w, center[1] + h],
    [center[0] + w, center[1] + h],
  ];
  return corners.every(([x, y]) => contains(points, x, y)) ? center : undefined;
};
