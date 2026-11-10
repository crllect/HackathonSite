import type { Course } from "./course";
import { createRandom } from "./random";
import type { Box } from "./space";
import { swellAt } from "./waterField";

export type Wave = { x: number; y: number; size: number; angle: number; layer: number };

export const WAVE_LAYERS = 3;

const GRID = { x: 74, y: 50, jitter: 0.32, halfWidth: 13, margin: 10, bridge: 76 };

const FLOW_FOLLOW = 0.5;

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
      if (px - reach < course.bankAt(py, -1) || px + reach > course.bankAt(py, 1)) continue;
      if (px - reach < 0 || px + reach > width) continue;
      if (bridges.some((bridge) => Math.abs(bridge - py) < GRID.bridge)) continue;
      if (avoid({ left: px - reach, right: px + reach, top: py - reach / 2, bottom: py + reach / 2 })) continue;
      const flow = ((-Math.atan(course.slopeAt(py)) * 180) / Math.PI) * FLOW_FOLLOW;
      waves.push({ x: px, y: py, size: swell.size, angle: flow + swell.angle, layer: Math.floor(swell.phase * WAVE_LAYERS) % WAVE_LAYERS });
    }
  }
  return waves;
};
