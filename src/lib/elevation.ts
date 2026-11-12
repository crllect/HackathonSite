import { toJourney } from "./riverState";
import { prefersReducedMotion } from "./motion";

export const ELEVATION = {
  ground: 0,
  afloat: 2,
  bench: 2,
  shrub: 6,
  bridge: 8,
  mast: 10,
  roof: 12,
  canopy: 15,
  tower: 24,
  sign: 28,
  falcon: 72,
} as const;

const LIFT_PER_UNIT = 0.0018;

let sun: { x: number; y: number } | undefined;

const readSun = () => {
  const style = getComputedStyle(document.documentElement);
  return { x: parseFloat(style.getPropertyValue("--sun-x")) || 0.5, y: parseFloat(style.getPropertyValue("--sun-y")) || 0.72 };
};

export const shadowOffset = (elevation: number) => {
  sun ??= readSun();
  return { x: sun.x * elevation, y: sun.y * elevation };
};

type LiftedLayer = { element: HTMLElement | SVGElement; scale: number };

const layers = new Set<LiftedLayer>();
let frame = 0;

const render = () => {
  frame = 0;
  const { x: cx, y: cy } = toJourney(window.innerWidth / 2, window.innerHeight / 2);
  layers.forEach(({ element, scale }) => {
    const shift = 1 - scale;
    element.style.transform = `translate3d(${(cx * shift).toFixed(2)}px, ${(cy * shift).toFixed(2)}px, 0) scale(${scale})`;
  });
};

const schedule = () => {
  if (!frame) frame = requestAnimationFrame(render);
};

const listen = () => {
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
};

const unlisten = () => {
  window.removeEventListener("scroll", schedule);
  window.removeEventListener("resize", schedule);
  cancelAnimationFrame(frame);
  frame = 0;
};

export const liftLayer = (element: HTMLElement | SVGElement, elevation: number) => {
  if (elevation <= 0 || prefersReducedMotion()) return () => {};
  const layer = { element, scale: 1 + elevation * LIFT_PER_UNIT };
  if (!layers.size) listen();
  layers.add(layer);
  schedule();
  return () => {
    layers.delete(layer);
    if (!layers.size) unlisten();
  };
};
