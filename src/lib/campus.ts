import data from "virtual:campuses";
import type { BankSide, Point } from "./course";

export const CAMPUS_SCALE = 1.08;

export type CampusId = keyof typeof data;

export type CampusBuilding = { points: Point[]; side: BankSide; levels: number; dome: boolean; cluster: number };

export type CampusLabelSpot = { x: number; y: number; side: BankSide };

export type Campus = {
  id: CampusId;
  name: string;
  riverGap: number;
  reach: Record<BankSide, number>;
  label?: CampusLabelSpot;
  buildings: CampusBuilding[];
};

const pairs = (flat: number[]) => Array.from({ length: flat.length / 2 }, (_, index): Point => [flat[index * 2], flat[index * 2 + 1]]);

export const CAMPUSES = Object.fromEntries(
  (Object.keys(data) as CampusId[]).map((id) => [
    id,
    { id, name: data[id].name, riverGap: data[id].riverGap, reach: data[id].reach, label: data[id].label, buildings: data[id].buildings.map((building) => ({ ...building, points: pairs(building.points) })) },
  ]),
) as Record<CampusId, Campus>;
