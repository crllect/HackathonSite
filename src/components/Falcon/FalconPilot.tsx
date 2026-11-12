import { onCleanup, onMount, type Component } from "solid-js";
import { Falcon, FalconSilhouette } from "./Falcon";
import { flight } from "~/lib/intro";
import { FALCON_ANCHOR, journeyOrigin, river } from "~/lib/riverState";
import { gsap, prefersReducedMotion } from "~/lib/motion";
import { clamp, damp, headingOf, lerpAngle, mix } from "~/lib/math";
import { ELEVATION, shadowOffset } from "~/lib/elevation";
import styles from "./FalconPilot.module.scss";

type Spot = { x: number; y: number };

type Target = Spot & { perched: boolean; axis: number };

const PERCH_BAND = { top: 60, bottom: 0.75 };

const GLUE_DISTANCE = 1.5;

const measurePerches = (perches: HTMLElement[]): Spot[] =>
  perches.map((perch) => {
    const box = perch.getBoundingClientRect();
    return { x: box.left + box.width / 2 + window.scrollX, y: box.top + box.height / 2 + window.scrollY };
  });

const followTarget = (perches: Spot[], scrollY: number): Target => {
  const anchorY = window.innerHeight * FALCON_ANCHOR;
  const perch = perches
    .map(({ x, y }) => ({ x, y: y - scrollY }))
    .find(({ y }) => y > PERCH_BAND.top && y < window.innerHeight * PERCH_BAND.bottom);
  if (perch) return { ...perch, perched: true, axis: 0 };
  const model = river();
  if (!model) return { x: window.innerWidth / 2, y: anchorY, perched: false, axis: 180 };
  const origin = journeyOrigin();
  const localY = clamp(anchorY + scrollY - origin.top, 0, model.height);
  return {
    x: origin.left + model.course.centerAt(localY),
    y: anchorY,
    perched: false,
    axis: headingOf(model.course.slopeAt(localY), 1),
  };
};

const alongAxis = (axis: number, current: number) =>
  Math.abs(lerpAngle(current, axis, 1) - current) <= 90 ? axis : axis + 180;

const createFlap = (wings: Element[]) => {
  gsap.set(wings, { transformOrigin: "100% 30%" });
  return gsap
    .timeline({ repeat: -1, yoyo: true })
    .to(wings, { scaleX: 0.45, rotation: -6, duration: 0.2, ease: "sine.inOut" });
};

export const FalconPilot: Component = () => {
  let pilot!: HTMLDivElement;
  let shadow!: HTMLDivElement;

  onMount(() => {
    const reduce = prefersReducedMotion();
    const perchElements = [...document.querySelectorAll<HTMLElement>("[data-perch]")];
    const wings = [...pilot.querySelectorAll("[data-wing]"), ...shadow.querySelectorAll("[data-wing]")];
    const flap = createFlap(wings);
    const cast = shadowOffset(ELEVATION.falcon);
    if (reduce) flap.pause(0.1);

    let perches = measurePerches(perchElements);
    let remeasure = 0;
    const refresh = () => {
      if (!remeasure) remeasure = requestAnimationFrame(() => {
        remeasure = 0;
        perches = measurePerches(perchElements);
      });
    };
    const observer = new ResizeObserver(refresh);
    observer.observe(document.body);
    window.addEventListener("resize", refresh);
    document.fonts?.ready.then(refresh);

    const pose = { x: flight.x, y: flight.y, angle: 90 };
    const last = { x: pose.x, y: pose.y + window.scrollY, scroll: window.scrollY };
    let perched = false;
    let glued = false;
    let landed = false;
    let speed = 0;

    const setPerched = (next: boolean) => {
      if (next === perched) return;
      perched = next;
      if (perched) {
        flap.pause();
        gsap.to(wings, { scaleX: 0.38, rotation: -10, duration: 0.3, ease: "power2.out" });
      } else if (!reduce) {
        flap.play();
      }
    };

    const setGlued = (next: boolean) => {
      if (next === glued) return;
      glued = next;
      pilot.classList.toggle(styles.glued, glued);
      shadow.classList.toggle(styles.glued, glued);
    };

    const tick = (time: number, deltaMs: number) => {
      const seconds = Math.min(deltaMs, 64) / 1000 || 1 / 60;
      const scroll = window.scrollY;
      const scrolled = scroll - last.scroll;
      last.scroll = scroll;

      if (!landed && flight.handoff >= 1) {
        landed = true;
        perches = measurePerches(perchElements);
      }

      const target = followTarget(perches, scroll);
      const blend = flight.handoff;
      if (target.perched && blend >= 1) pose.y -= scrolled;

      const goalX = mix(flight.x, target.x, blend);
      const goalY = mix(flight.y, target.y, blend);
      const follow = damp(blend < 1 ? 16 : target.perched ? 9 : 6, seconds);
      pose.x += (goalX - pose.x) * follow;
      pose.y += (goalY - pose.y) * follow;

      const worldY = pose.y + scroll;
      const vx = (pose.x - last.x) / seconds;
      const vy = (worldY - last.y) / seconds;
      last.x = pose.x;
      last.y = worldY;
      speed = mix(speed, Math.hypot(vx, vy), damp(8, seconds));

      setPerched(blend >= 1 && target.perched);
      setGlued(perched && Math.hypot(goalX - pose.x, goalY - pose.y) < GLUE_DISTANCE);
      const heading = perched ? 0 : speed > 30 ? headingOf(vx, vy) : blend >= 1 ? alongAxis(target.axis, pose.angle) : pose.angle;
      pose.angle = lerpAngle(pose.angle, heading, damp(perched ? 10 : 5, seconds));

      if (!reduce && !perched) flap.timeScale(clamp(0.55 + speed / 700, 0.55, 2.4));

      const bob = reduce || perched ? 0 : Math.sin(time * 2.4) * 5;
      const offsetY = glued ? scroll : 0;
      const transform = (dx: number, dy: number, scale: number) =>
        `translate3d(${(pose.x + dx).toFixed(1)}px, ${(pose.y + offsetY + dy + bob).toFixed(1)}px, 0) rotate(${pose.angle.toFixed(1)}deg) scale(${scale})`;

      pilot.style.transform = transform(0, 0, perched ? 0.82 : 1);
      shadow.style.transform = transform(perched ? 6 : cast.x, perched ? 10 : cast.y - bob, perched ? 0.78 : 0.92);
    };

    gsap.ticker.add(tick);
    requestAnimationFrame(() => {
      pilot.classList.add(styles.ready);
      shadow.classList.add(styles.ready);
    });

    onCleanup(() => {
      gsap.ticker.remove(tick);
      flap.kill();
      observer.disconnect();
      window.removeEventListener("resize", refresh);
      cancelAnimationFrame(remeasure);
    });
  });

  return (
    <>
      <div ref={shadow} class={styles.shadow} aria-hidden="true">
        <FalconSilhouette class={styles.art} />
      </div>
      <div ref={pilot} class={styles.pilot} aria-hidden="true">
        <Falcon class={styles.art} />
      </div>
    </>
  );
};
