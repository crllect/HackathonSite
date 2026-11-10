import type { Course, Point } from "./course";
import { clamp, headingOf } from "./math";

export type Route = { d: string; seconds: number; offset: number };

export type Pose = { x: number; y: number; angle: number };

export type Fleet = "shell" | "sail";

export type Reach = { top: number; bottom: number; fleet: Fleet };

export const FLEETS: Record<Fleet, { spacing: number; speed: number; corridor: number; maxBoats: number }> = {
  shell: { spacing: 620, speed: 44, corridor: 72, maxBoats: 3 },
  sail: { spacing: 440, speed: 24, corridor: 56, maxBoats: 4 },
};

const LANES = { share: 0.32, min: 72, max: 220 };

const TURN_STEPS = 14;

const STEP = 14;

const lanesAt = (course: Course, y: number) => {
  const left = course.bankAt(y, -1);
  const right = course.bankAt(y, 1);
  const half = clamp((right - left) * LANES.share, LANES.min, LANES.max) / 2;
  const center = (left + right) / 2;
  return { left: center - half, right: center + half, center, radius: half };
};

const turn = (course: Course, y: number, from: number, to: number): Point[] => {
  const { center, radius } = lanesAt(course, y);
  return Array.from({ length: TURN_STEPS + 1 }, (_, index) => {
    const angle = from + ((to - from) * index) / TURN_STEPS;
    return [center + radius * Math.cos(angle), y + radius * Math.sin(angle)];
  });
};

export const racetrack = (course: Course, top: number, bottom: number): Point[] | undefined => {
  const start = top + lanesAt(course, top).radius;
  const end = bottom - lanesAt(course, bottom).radius;
  if (end - start < 180) return undefined;
  const rows = Array.from({ length: Math.floor((end - start) / STEP) + 1 }, (_, index) => start + index * STEP);
  const down = rows.map((y): Point => [lanesAt(course, y).right, y]);
  const up = [...rows].reverse().map((y): Point => [lanesAt(course, y).left, y]);
  return [...down, ...turn(course, end, 0, Math.PI).slice(1, -1), ...up, ...turn(course, start, Math.PI, Math.PI * 2).slice(1, -1)];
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

const closedPath = (points: Point[]) => `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`;

export const routeOf = (points: Point[], speed: number, fraction: number): Route => {
  const seconds = loopLength(points) / speed;
  return { d: closedPath(points), seconds, offset: seconds * fraction };
};
