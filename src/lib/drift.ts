import { clamp } from "./math";
import { prefersReducedMotion } from "./motion";
import { journeyOrigin, river } from "./riverState";

const CURRENT = 1.65;

const SWAY = { degrees: 4, wavelength: 70 };

const MAX_TILT = 18;

const homeOf = (element: HTMLElement) => {
  const previous = element.style.transform;
  element.style.transform = "none";
  const box = element.getBoundingClientRect();
  element.style.transform = previous;
  const origin = journeyOrigin();
  return { y: box.top + box.height / 2 + window.scrollY - origin.top, height: box.height };
};

const idle = { refresh: () => undefined, stop: () => undefined };

export const floatDownstream = (element: HTMLElement) => {
  if (prefersReducedMotion()) return idle;
  let home = homeOf(element);
  let frame = 0;

  const render = () => {
    frame = 0;
    const model = river();
    if (!model) return;
    const leaveAt = Math.max(0, (window.innerHeight + home.height - (home.y + journeyOrigin().top)) / (CURRENT - 1));
    const gone = window.scrollY >= leaveAt;
    const travel = Math.min(window.scrollY, leaveAt) * CURRENT;
    const start = clamp(home.y, 0, model.height);
    const y = clamp(home.y + travel, 0, model.height);
    const angle = (at: number) => (-Math.atan(model.course.slopeAt(at)) * 180) / Math.PI;
    const dx = model.course.centerAt(y) - model.course.centerAt(start);
    const tilt = clamp(angle(y) - angle(start), -MAX_TILT, MAX_TILT) + Math.sin(travel / SWAY.wavelength) * SWAY.degrees;
    element.style.transform = `translate3d(${dx.toFixed(1)}px, ${travel.toFixed(1)}px, 0) rotate(${tilt.toFixed(2)}deg)`;
    element.style.visibility = gone ? "hidden" : "";
  };

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(render);
  };

  const resize = () => {
    home = homeOf(element);
    schedule();
  };

  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", resize);
  schedule();

  return {
    refresh: schedule,
    stop: () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(frame);
    },
  };
};
