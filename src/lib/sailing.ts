import { clamp } from "./math";

export const WIND_FROM = 315;

const BOOM = { tightest: 8, widest: 82 };

const FULLNESS = { flat: 0.55, full: 0.45 };

export type Trim = { boom: number; fullness: number };

const relativeWind = (heading: number) => ((((WIND_FROM - heading) % 360) + 540) % 360) - 180;

export const trimFor = (heading: number): Trim => {
  const wind = relativeWind(heading);
  const boom = (wind >= 0 ? 1 : -1) * clamp(Math.abs(wind) / 2, BOOM.tightest, BOOM.widest);
  const open = (Math.abs(boom) - BOOM.tightest) / (BOOM.widest - BOOM.tightest);
  return { boom, fullness: Math.sign(boom) * (FULLNESS.flat + FULLNESS.full * open) };
};

export const trimTrack = (headings: number[]) => {
  const trims = [...headings, headings[0]].map(trimFor);
  return {
    keyTimes: trims.map((_, index) => (index / (trims.length - 1)).toFixed(4)).join(";"),
    boom: trims.map(({ boom }) => boom.toFixed(1)).join(";"),
    fullness: trims.map(({ fullness }) => `${fullness.toFixed(2)} 1`).join(";"),
  };
};
