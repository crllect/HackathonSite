/// <reference types="vite/client" />

declare module "virtual:campuses" {
  type CampusBuildingData = { side: -1 | 1; levels: number; dome: boolean; points: number[] };
  const campuses: Record<"harvard" | "mit", { name: string; riverGap: number; reach: Record<-1 | 1, number>; buildings: CampusBuildingData[] }>;
  export default campuses;
}

declare module "virtual:water-field" {
  const field: { cell: number; columns: number; rows: number; size: number[]; angle: number[]; phase: number[] };
  export default field;
}
