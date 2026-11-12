import { clamp } from "./math";
import { prefersReducedMotion } from "./motion";
import { journeyOrigin, river } from "./riverState";

const CURRENT = 1.65;

const SWAY = { degrees: 4, wavelength: 70 };

const MAX_TILT = 18;

const SAMPLES = 48;

type Home = { y: number; height: number };

type Pose = { transform: string; gone: boolean };

type ScrollTimelineConstructor = new (options: { source: Element; axis: "block" }) => AnimationTimeline;

const ScrollTimelineApi = (window as unknown as { ScrollTimeline?: ScrollTimelineConstructor }).ScrollTimeline;

const homeOf = (element: HTMLElement): Home => {
  const previous = element.style.transform;
  element.style.transform = "none";
  const box = element.getBoundingClientRect();
  element.style.transform = previous;
  return { y: box.top + box.height / 2 + window.scrollY - journeyOrigin().top, height: box.height };
};

const leaveAt = (home: Home) => Math.max(0, (window.innerHeight + home.height - (home.y + journeyOrigin().top)) / (CURRENT - 1));

const poseAt = (home: Home, scroll: number): Pose | undefined => {
  const model = river();
  if (!model) return undefined;
  const exit = leaveAt(home);
  const travel = Math.min(scroll, exit) * CURRENT;
  const start = clamp(home.y, 0, model.height);
  const y = clamp(home.y + travel, 0, model.height);
  const angle = (at: number) => (-Math.atan(model.course.slopeAt(at)) * 180) / Math.PI;
  const dx = model.course.centerAt(y) - model.course.centerAt(start);
  const tilt = clamp(angle(y) - angle(start), -MAX_TILT, MAX_TILT) + Math.sin(travel / SWAY.wavelength) * SWAY.degrees;
  return { transform: `translate3d(${dx.toFixed(1)}px, ${travel.toFixed(1)}px, 0) rotate(${tilt.toFixed(2)}deg)`, gone: scroll >= exit };
};

const scrollLinked = (element: HTMLElement, Timeline: ScrollTimelineConstructor) => {
  let home = homeOf(element);
  let animation: Animation | undefined;

  const rebuild = () => {
    animation?.cancel();
    home = homeOf(element);
    const range = document.documentElement.scrollHeight - window.innerHeight;
    const exit = leaveAt(home);
    if (range <= 0 || !river()) return;
    type Frame = { offset: number; transform: string; visibility: string };
    const frames = Array.from({ length: SAMPLES + 1 }, (_, index): Frame[] => {
      const scroll = (Math.min(exit, range) * index) / SAMPLES;
      const pose = poseAt(home, scroll);
      return pose ? [{ offset: scroll / range, transform: pose.transform, visibility: "visible" }] : [];
    }).flat();
    const last = frames.at(-1);
    if (!last) return;
    const hidden = { ...last, visibility: "hidden" };
    const ending = last.offset < 1 ? [{ ...hidden, offset: Math.min(1, last.offset + 0.0001) }, { ...hidden, offset: 1 }] : [];
    animation = element.animate([...frames, ...ending], { timeline: new Timeline({ source: document.documentElement, axis: "block" }), fill: "both", easing: "linear" });
  };

  const observer = new ResizeObserver(() => rebuild());
  observer.observe(document.body);
  rebuild();

  return {
    refresh: rebuild,
    stop: () => {
      observer.disconnect();
      animation?.cancel();
    },
  };
};

const frameDriven = (element: HTMLElement) => {
  let home = homeOf(element);
  let frame = 0;

  const render = () => {
    frame = 0;
    const pose = poseAt(home, window.scrollY);
    if (!pose) return;
    element.style.transform = pose.transform;
    element.style.visibility = pose.gone ? "hidden" : "";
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

const idle = { refresh: () => undefined, stop: () => undefined };

export const floatDownstream = (element: HTMLElement) => {
  if (prefersReducedMotion()) return idle;
  return ScrollTimelineApi ? scrollLinked(element, ScrollTimelineApi) : frameDriven(element);
};
