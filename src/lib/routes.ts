import type { Course, Point } from "./course";
import { clamp, headingOf, mix, smoothstep } from "./math";

export type Route = { d: string; seconds: number; offset: number; headings: number[] };

export type Pose = { x: number; y: number; angle: number };

export type Fleet = "shell" | "sail";

export type Reach = { top: number; bottom: number; fleet: Fleet };

export const FLEETS: Record<Fleet, { spacing: number; speed: number; corridor: number; maxBoats: number }> = {
  shell: { spacing: 620, speed: 44, corridor: 72, maxBoats: 3 },
  sail: { spacing: 440, speed: 24, corridor: 56, maxBoats: 4 },
};

const LANES = { share: 0.32, min: 72, max: 220 };

const TURN_STEPS = 24;

const FLARE = 220;

const STEP = 14;

const lanesAt = (course: Course, y: number, margin: number, flare = 0) => {
  const left = course.bankAt(y, -1);
  const right = course.bankAt(y, 1);
  const cruise = clamp((right - left) * LANES.share, LANES.min, LANES.max) / 2;
  const widest = Math.max(cruise, Math.min(LANES.max, (right - left) / 2 - margin));
  const half = mix(cruise, widest, flare);
  const center = (left + right) / 2;
  return { left: center - half, right: center + half, center, radius: half };
};

const turn = (course: Course, y: number, margin: number, from: number, to: number): Point[] => {
  const { center, radius } = lanesAt(course, y, margin, 1);
  const slope = course.slopeAt(y);
  const flow = [slope / Math.hypot(1, slope), 1 / Math.hypot(1, slope)];
  return Array.from({ length: TURN_STEPS + 1 }, (_, index) => {
    const angle = from + ((to - from) * index) / TURN_STEPS;
    const [across, along] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
    return [center + across + along * flow[0], y + along * flow[1]];
  });
};

export const racetrack = (course: Course, top: number, bottom: number, corridor: number): Point[] | undefined => {
  const margin = corridor / 2 + 8;
  const start = top + lanesAt(course, top, margin, 1).radius;
  const end = bottom - lanesAt(course, bottom, margin, 1).radius;
  if (end - start < FLARE * 2) return undefined;
  const flare = (y: number) => smoothstep(clamp(1 - (y - start) / FLARE, 0, 1)) + smoothstep(clamp(1 - (end - y) / FLARE, 0, 1));
  const rows = Array.from({ length: Math.floor((end - start) / STEP) + 1 }, (_, index) => start + index * STEP);
  const down = rows.map((y): Point => [lanesAt(course, y, margin, flare(y)).right, y]);
  const up = [...rows].reverse().map((y): Point => [lanesAt(course, y, margin, flare(y)).left, y]);
  return [...down, ...turn(course, end, margin, 0, Math.PI).slice(1, -1), ...up, ...turn(course, start, margin, Math.PI, Math.PI * 2).slice(1, -1)];
};

export const ellipseLoop = (center: Point, rx: number, ry: number, tilt: number, clockwise: boolean): Point[] => {
  const steps = 24;
  const [cos, sin] = [Math.cos(tilt), Math.sin(tilt)];
  return Array.from({ length: steps }, (_, index) => {
    const angle = ((clockwise ? 1 : -1) * index * Math.PI * 2) / steps;
    const [x, y] = [rx * Math.cos(angle), ry * Math.sin(angle)];
    return [center[0] + x * cos - y * sin, center[1] + x * sin + y * cos];
  });
};

export const loopLength = (points: Point[]) =>
  points.reduce((sum, point, index) => {
    const next = points[(index + 1) % points.length];
    return sum + Math.hypot(next[0] - point[0], next[1] - point[1]);
  }, 0);

export const poseAlong = (points: Point[], distance: number): Pose => {
  const total = loopLength(points);
  let remaining = ((distance % total) + total) % total;
  for (let index = 0; index < points.length; index += 1) {
    const [a, b] = [points[index], points[(index + 1) % points.length]];
    const span = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (remaining <= span || index === points.length - 1) {
      const t = span ? remaining / span : 0;
      return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, angle: headingOf(b[0] - a[0], b[1] - a[1]) };
    }
    remaining -= span;
  }
  return { x: points[0][0], y: points[0][1], angle: 0 };
};

const format = ([x, y]: Point) => `${x.toFixed(1)} ${y.toFixed(1)}`;

const smoothClosedPath = (points: Point[]) => {
  const at = (index: number) => points[(index + points.length) % points.length];
  const curves = points.map((_, index) => {
    const [before, from, to, after] = [at(index - 1), at(index), at(index + 1), at(index + 2)];
    const first: Point = [from[0] + (to[0] - before[0]) / 6, from[1] + (to[1] - before[1]) / 6];
    const second: Point = [to[0] - (after[0] - from[0]) / 6, to[1] - (after[1] - from[1]) / 6];
    return `C${format(first)} ${format(second)} ${format(to)}`;
  });
  return `M${format(points[0])}${curves.join("")}Z`;
};

const RESAMPLE = 10;

const SMOOTHING = { reach: 3, passes: 1 };

const relax = (points: Point[]) =>
  points.map((_, index): Point => {
    const window = Array.from({ length: SMOOTHING.reach * 2 + 1 }, (_, offset) => points[(index + offset - SMOOTHING.reach + points.length) % points.length]);
    return [window.reduce((sum, [x]) => sum + x, 0) / window.length, window.reduce((sum, [, y]) => sum + y, 0) / window.length];
  });

const smoothLoop = (points: Point[]) =>
  Array.from({ length: SMOOTHING.passes }).reduce<Point[]>((current) => relax(current), points);

const resample = (points: Point[]) => {
  const total = loopLength(points);
  const count = Math.max(8, Math.round(total / RESAMPLE));
  return Array.from({ length: count }, (_, index): Point => {
    const { x, y } = poseAlong(points, (total * index) / count);
    return [x, y];
  });
};

const HEADING_SAMPLES = 72;

const headingsAlong = (points: Point[]) => {
  const total = loopLength(points);
  return Array.from({ length: HEADING_SAMPLES }, (_, index) => Math.round(poseAlong(points, (total * index) / HEADING_SAMPLES).angle));
};

export const routeOf = (points: Point[], speed: number, fraction: number): Route => {
  const seconds = loopLength(points) / speed;
  const smooth = smoothLoop(resample(points));
  return { d: smoothClosedPath(smooth), seconds, offset: seconds * fraction, headings: headingsAlong(smooth) };
};
