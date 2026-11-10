import field from "virtual:water-field";
import { clamp } from "./math";

export type Swell = { size: number; angle: number; phase: number };

const at = (column: number, row: number) => {
  const index = clamp(row, 0, field.rows - 1) * field.columns + clamp(column, 0, field.columns - 1);
  return { size: field.size[index] / 100, angle: field.angle[index], phase: field.phase[index] / 100 };
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const swellAt = (x: number, y: number): Swell => {
  const u = clamp(x, 0, (field.columns - 1) * field.cell) / field.cell;
  const v = clamp(y, 0, (field.rows - 1) * field.cell) / field.cell;
  const [column, row] = [Math.floor(u), Math.floor(v)];
  const [tx, ty] = [u - column, v - row];
  const corners = [at(column, row), at(column + 1, row), at(column, row + 1), at(column + 1, row + 1)];
  const mixed = (pick: (swell: Swell) => number) => lerp(lerp(pick(corners[0]), pick(corners[1]), tx), lerp(pick(corners[2]), pick(corners[3]), tx), ty);
  return { size: mixed((swell) => swell.size), angle: mixed((swell) => swell.angle), phase: corners[0].phase };
};
