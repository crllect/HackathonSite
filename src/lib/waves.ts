import type { Course } from "./course";
import { createRandom } from "./random";
import type { Box } from "./space";
import { swellAt } from "./waterField";

export type Wave = { x: number; y: number; size: number; flow: number; tilt: number; delay: number };

export const CURRENT = { seconds: 4.8, travel: 30, variety: 0.35 };

const GRID = { x: 74, y: 50, jitter: 0.32, halfWidth: 13, margin: 10, bridge: 76 };

const FLOW_FOLLOW = 0.5;

const degrees = (radians: number) => (radians * 180) / Math.PI;

type WaveInput = { course: Course; width: number; height: number; bridges: number[]; avoid: (box: Box) => boolean; seed: number };

export const scatterWaves = ({ course, width, height, bridges, avoid, seed }: WaveInput): Wave[] => {
  const random = createRandom(seed);
  const waves: Wave[] = [];
  for (let row = 0, y = GRID.y / 2; y < height; row += 1, y += GRID.y) {
    const left = Math.max(course.bankAt(y, -1), 0);
    const right = Math.min(course.bankAt(y, 1), width);
    for (let x = left + (row % 2 ? GRID.x / 2 : 0); x < right; x += GRID.x) {
      const px = x + random.range(-1, 1) * GRID.x * GRID.jitter;
      const py = y + random.range(-1, 1) * GRID.y * GRID.jitter;
      const swell = swellAt(px, py);
      const reach = GRID.halfWidth * swell.size + GRID.margin;
      const slope = course.slopeAt(py);
      const drift = CURRENT.travel / 2 / Math.hypot(1, slope);
      const ends = [-1, 1].map((sign) => [px + sign * drift * slope, py + sign * drift] as const);
      if (ends.some(([ex, ey]) => ex - reach < course.bankAt(ey, -1) || ex + reach > course.bankAt(ey, 1))) continue;
      if (ends.some(([ex]) => ex - reach < 0 || ex + reach > width)) continue;
      if (bridges.some((bridge) => Math.abs(bridge - py) < GRID.bridge + CURRENT.travel / 2)) continue;
      if (avoid({ left: px - reach, right: px + reach, top: py - reach / 2 - drift, bottom: py + reach / 2 + drift })) continue;
      const flow = degrees(-Math.atan(slope));
      const speed = CURRENT.travel / CURRENT.seconds;
      const cycle = (py / speed + swell.phase * CURRENT.seconds * CURRENT.variety) % CURRENT.seconds;
      waves.push({ x: px, y: py, size: swell.size, flow, tilt: swell.angle - flow * (1 - FLOW_FOLLOW), delay: -cycle });
    }
  }
  return waves;
};
