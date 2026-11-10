import { createSignal } from "solid-js";
import type { RiverModel } from "./river";

export const FALCON_ANCHOR = 0.44;

export type Origin = { top: number; left: number };

const [river, setRiver] = createSignal<RiverModel>();
const [journey, setJourney] = createSignal<HTMLElement>();

export { river, setRiver, journey, setJourney };

let origin: Origin = { top: 0, left: 0 };

export const measureJourney = () => {
  const box = journey()?.getBoundingClientRect();
  if (box) origin = { top: box.top + window.scrollY, left: box.left + window.scrollX };
  return origin;
};

export const journeyOrigin = () => origin;

export const toJourney = (viewportX: number, viewportY: number) => ({
  x: viewportX + window.scrollX - origin.left,
  y: viewportY + window.scrollY - origin.top,
});

export const anchorInJourney = () => toJourney(0, window.innerHeight * FALCON_ANCHOR).y;
