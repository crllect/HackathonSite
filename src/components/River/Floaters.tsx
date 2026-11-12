import { For, type Component } from "solid-js";
import { ELEVATION } from "~/lib/elevation";
import type { Floater, FloaterKind } from "~/lib/river";
import type { Route } from "~/lib/routes";
import { trimFor, trimTrack } from "~/lib/sailing";
import { prefersReducedMotion } from "~/lib/motion";
import { labelPart, type Part, type Sprite } from "./Sprites";
import styles from "./River.module.scss";

type Art = Component<{ item: Floater }>;

const animated = () => !prefersReducedMotion();

const INK = { stroke: "var(--ink)", "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" } as const;

const Wake = () => (
  <path d="M-6 8l-10 20M6 8l10 20" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity="0.6" data-unlit />
);

const Duck = (props: { scale?: number; tone?: string }) => (
  <g transform={`scale(${props.scale ?? 1})`}>
    <Wake />
    <ellipse cx="0" cy="2" rx="7.5" ry="10.5" fill={props.tone ?? "#c8935f"} {...INK} />
    <path d="M-4 4q4 4 8 0" fill="none" stroke="var(--ink)" stroke-width="1.4" opacity="0.5" />
    <circle cx="0" cy="-9" r="5.6" fill={props.tone ? props.tone : "#2f8a5b"} {...INK} />
    <ellipse cx="0" cy="-15.5" rx="2.6" ry="2.4" fill="var(--orange)" {...INK} stroke-width="1.4" />
  </g>
);

const MamaDuck: Component = () => (
  <g class={styles.paddle}>
    <Duck />
  </g>
);

const Ducklings: Component = () => (
  <g class={styles.paddle}>
    <Duck />
    <For each={[0, 1, 2]}>
      {(index) => (
        <g transform={`translate(${index % 2 ? 6 : -6} ${26 + index * 16})`}>
          <Duck scale={0.55} tone="#ffd84d" />
        </g>
      )}
    </For>
  </g>
);

const ROWER_COLORS = ["var(--red)", "var(--blue)", "var(--red)", "var(--yellow)", "var(--red)", "var(--blue)", "var(--red)", "var(--green)"];

const Shell: Component = () => (
  <g>
    <path d="M0-62C5-40 5 40 0 62C-5 40-5-40 0-62Z" fill="#f4f0e6" {...INK} />
    <For each={ROWER_COLORS}>
      {(color, index) => {
        const y = -42 + index() * 11;
        const side = index() % 2 ? 1 : -1;
        return (
          <g transform={`translate(0 ${y})`}>
            <g
              class={styles.oar}
              style={{ "animation-delay": `${index() * 0.04}s`, "transform-origin": side > 0 ? "0% 0%" : "100% 0%" }}
            >
              <path d={`M0 0L${side * 30} 4`} stroke="var(--ink)" stroke-width="1.6" stroke-linecap="round" />
              <ellipse cx={side * 31} cy="4.4" rx="3.4" ry="1.8" fill="var(--paper)" {...INK} stroke-width="1.2" />
            </g>
            <circle r="3.4" fill={color} {...INK} stroke-width="1.4" />
          </g>
        );
      }}
    </For>
    <circle cy="50" r="3" fill="var(--yellow)" {...INK} stroke-width="1.4" />
  </g>
);

const MAST: readonly [number, number] = [0, -9];

const Canvas = () => (
  <>
    <path d="M0 0Q-13 13 0 27Z" fill="var(--paper)" {...INK} />
    <path d="M-4 7Q-8 13-4 19" fill="none" stroke="var(--red)" stroke-width="2.4" stroke-linecap="round" />
    <path d="M0 0V27" stroke="var(--ink)" stroke-width="2.4" stroke-linecap="round" />
  </>
);

const TrimmedSail = (props: { route?: Route; heading: number }) => {
  const route = props.route;
  if (!route) {
    const trim = trimFor(props.heading);
    return (
      <g transform={`rotate(${trim.boom.toFixed(1)}) scale(${trim.fullness.toFixed(2)} 1)`}>
        <Canvas />
      </g>
    );
  }
  const track = trimTrack(route.headings);
  const timing = { dur: `${route.seconds.toFixed(2)}s`, begin: `-${route.offset.toFixed(2)}s`, repeatCount: "indefinite", keyTimes: track.keyTimes } as const;
  return (
    <g>
      <animateTransform attributeName="transform" type="rotate" values={track.boom} {...timing} />
      <animateTransform attributeName="transform" type="scale" values={track.fullness} additive="sum" {...timing} />
      <Canvas />
    </g>
  );
};

const Sail: Art = (props) => (
  <g class={styles.sway}>
    <path d="M0-20C9-10 9 12 0 20C-9 12-9-10 0-20Z" fill="var(--paper)" {...INK} />
    <g transform={`translate(${MAST[0]} ${MAST[1]})`}>
      <TrimmedSail route={animated() ? props.item.route : undefined} heading={props.item.angle} />
    </g>
    <circle cx={MAST[0]} cy={MAST[1]} r="2.4" fill="var(--ink)" />
  </g>
);

const Buoy: Art = (props) => (
  <g>
    <circle r="11" fill="#fff" opacity="0.35" data-unlit />
    <circle r="7" fill={props.item.variant % 2 ? "var(--green)" : "var(--red)"} {...INK} />
    <circle r="3" fill="#fff" {...INK} stroke-width="1.2" />
  </g>
);

const Rock: Component = () => (
  <>
    <path d="M-7 2C-8-4-3-7 1-6C6-6 8-2 7 2C6 6-4 7-7 2Z" fill="#a9a5b8" {...INK} stroke-width="1.6" />
    <path d="M-3-3q3-2 5 0" fill="none" stroke="#fff" stroke-width="1.6" opacity="0.7" />
  </>
);

const Planks = (props: { length: number }) => (
  <>
    <rect x={-props.length / 2} y="-7" width={props.length} height="14" rx="2" fill="#c99a66" {...INK} />
    <For each={Array.from({ length: Math.floor(props.length / 8) - 1 }, (_, index) => -props.length / 2 + 8 + index * 8)}>
      {(x) => <path d={`M${x} -6v12`} stroke="#9c6f42" stroke-width="1.2" />}
    </For>
    <circle cx={props.length / 2 - 3} cy="-8" r="2.6" fill="#8a5a2c" {...INK} stroke-width="1.2" />
    <circle cx={props.length / 2 - 3} cy="8" r="2.6" fill="#8a5a2c" {...INK} stroke-width="1.2" />
  </>
);

const Dock: Component = () => <Planks length={48} />;

const Moored = (props: { x: number; y: number; tone: string }) => (
  <g transform={`translate(${props.x} ${props.y}) rotate(${props.y > 0 ? 180 : 0}) scale(0.62)`}>
    <path d="M0-20C9-10 9 12 0 20C-9 12-9-10 0-20Z" fill="var(--paper)" {...INK} stroke-width="3" />
    <path d="M0-12L12 8L0 8Z" fill={props.tone} {...INK} stroke-width="3" />
  </g>
);

const Marina: Component = () => (
  <>
    <Planks length={74} />
    <path d="M-14 -7v-8M14 -7v-8M-14 7v8M14 7v8" stroke="#9c6f42" stroke-width="4" stroke-linecap="round" />
    <Moored x={-24} y={-18} tone="var(--red)" />
    <Moored x={4} y={-18} tone="var(--yellow)" />
    <Moored x={-10} y={18} tone="var(--blue)" />
    <Moored x={18} y={18} tone="var(--green)" />
  </>
);

const Island: Component = () => (
  <>
    <path d="M-48 6C-50-22-24-44 4-42C34-40 50-18 46 8C42 34 14 46-10 42C-34 38-46 28-48 6Z" fill="var(--sand)" {...INK} />
    <path d="M-36 4C-36-16-18-32 4-30C26-28 36-12 34 6C32 24 12 32-8 30C-26 28-36 20-36 4Z" fill="#8fd17a" {...INK} stroke-width="1.6" />
    <circle cx="-26" cy="20" r="5" fill="#a9a5b8" {...INK} stroke-width="1.4" />
    <circle cx="28" cy="-22" r="4" fill="#a9a5b8" {...INK} stroke-width="1.4" />
  </>
);

const Lighthouse: Component = () => (
  <>
    <g class={styles.beam} data-unlit>
      <path d="M0 0L90-22L90 22Z" fill="#fff3a8" opacity="0.35" />
    </g>
    <circle r="17" fill="#fff" {...INK} />
    <circle r="12" fill="var(--red)" {...INK} stroke-width="1.6" />
    <circle r="7.5" fill="#fff" {...INK} stroke-width="1.6" />
    <circle r="4" fill="var(--yellow)" class={styles.glow} data-unlit />
  </>
);

const PARTS: Record<FloaterKind, Part<Floater>[]> = {
  rock: [{ elevation: ELEVATION.ground, art: Rock }],
  island: [{ elevation: ELEVATION.ground, art: Island }],
  duck: [{ elevation: ELEVATION.afloat, art: MamaDuck }],
  ducklings: [{ elevation: ELEVATION.afloat, art: Ducklings }],
  shell: [{ elevation: ELEVATION.afloat, art: Shell }],
  sail: [{ elevation: ELEVATION.mast, art: Sail }],
  buoy: [{ elevation: ELEVATION.afloat, art: Buoy }],
  dock: [{ elevation: ELEVATION.afloat, art: Dock }],
  marina: [{ elevation: ELEVATION.afloat, art: Marina }],
  lighthouse: [{ elevation: ELEVATION.tower, art: Lighthouse }, labelPart("Boston Light", ELEVATION.tower, 52)],
};

const Voyage = (props: { floater: Floater; part: Part<Floater> }) => {
  const route = props.floater.route!;
  return (
    <>
      <animateMotion
        path={route.d}
        dur={`${route.seconds.toFixed(2)}s`}
        begin={`-${route.offset.toFixed(2)}s`}
        repeatCount="indefinite"
        rotate="auto"
        calcMode="paced"
      />
      <g transform={`rotate(90) scale(${props.floater.scale.toFixed(2)})`}>
        <props.part.art item={props.floater} />
      </g>
    </>
  );
};

export const waterSprites = (floaters: Floater[], animate: boolean): Sprite[] =>
  floaters.flatMap((floater) =>
    PARTS[floater.kind].map((part): Sprite => {
      const style = { "--delay": `${(-floater.delay).toFixed(2)}s` };
      if (animate && floater.route) {
        return { x: 0, y: 0, angle: 0, scale: 1, elevation: part.elevation, style, art: () => <Voyage floater={floater} part={part} /> };
      }
      return { x: floater.x, y: floater.y, angle: floater.angle, scale: floater.scale, elevation: part.elevation, style, art: () => <part.art item={floater} /> };
    }),
  );
