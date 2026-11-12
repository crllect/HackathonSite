import { For, Show, type Component } from "solid-js";
import { ELEVATION } from "~/lib/elevation";
import type { RiverModel } from "~/lib/river";
import { Shade, ShadowLayer } from "./Sprites";
import styles from "./River.module.scss";

const CAR_COLORS = ["var(--yellow)", "var(--cyan)", "var(--red)", "var(--purple)", "var(--green)", "#fff"];

const CARS_PER_ROAD = 5;

const Car: Component<{ path: string; seconds: number; offset: number; color: string; reverse: boolean }> = (props) => (
  <g>
    <animateMotion
      path={props.path}
      dur={`${props.seconds.toFixed(1)}s`}
      begin={`-${props.offset.toFixed(1)}s`}
      repeatCount="indefinite"
      rotate={props.reverse ? "auto-reverse" : "auto"}
      keyPoints={props.reverse ? "1;0" : "0;1"}
      keyTimes="0;1"
      calcMode="linear"
    />
    <g transform="translate(0 6)">
      <rect x="-10" y="-5.5" width="20" height="11" rx="4" fill={props.color} stroke="var(--ink)" stroke-width="1.6" />
      <rect x="2" y="-4" width="5" height="8" rx="2" fill="#dff3ff" />
    </g>
  </g>
);

const CrossStreet: Component<{ y: number; width: number }> = (props) => (
  <g transform={`translate(0 ${props.y.toFixed(1)})`}>
    <rect class={styles.sidewalkFill} x="-20" y="-18" width={props.width + 40} height="36" />
    <rect class={styles.roadEdgeFill} x="-20" y="-14" width={props.width + 40} height="28" />
    <rect class={styles.roadFill} x="-20" y="-12" width={props.width + 40} height="24" />
    <path class={styles.roadLine} d={`M-20 0H${props.width + 20}`} />
  </g>
);

const Traffic: Component<{ model: RiverModel }> = (props) => {
  const seconds = () => Math.max(40, props.model.height / 60);
  return (
    <For each={props.model.roads}>
      {(d, road) => (
        <For each={Array.from({ length: CARS_PER_ROAD }, (_, index) => index)}>
          {(index) => (
            <Car
              path={d}
              seconds={seconds()}
              offset={(seconds() / CARS_PER_ROAD) * (index + road() * 0.5)}
              color={CAR_COLORS[(index + road() * 2) % CAR_COLORS.length]}
              reverse={(index + road()) % 2 === 1}
            />
          )}
        </For>
      )}
    </For>
  );
};

export const Roads: Component<{ model: RiverModel; animate: boolean }> = (props) => (
  <g>
    <For each={props.model.roads}>{(d) => <path class={styles.sidewalk} d={d} />}</For>
    <For each={props.model.roads}>{(d) => <path class={styles.roadEdge} d={d} />}</For>
    <For each={props.model.roads}>{(d) => <path class={styles.road} d={d} />}</For>
    <For each={props.model.roads}>{(d) => <path class={styles.roadLine} d={d} />}</For>
    <For each={props.model.bridges}>{(bridge) => <CrossStreet y={bridge.y} width={props.model.width} />}</For>
    <Show when={props.animate}>
      <ShadowLayer>
        <Shade elevation={ELEVATION.afloat}>
          <Traffic model={props.model} />
        </Shade>
      </ShadowLayer>
      <Traffic model={props.model} />
    </Show>
  </g>
);
