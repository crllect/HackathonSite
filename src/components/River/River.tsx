import { createMemo, For, onCleanup, onMount, Show, type Component } from "solid-js";
import { riverPhoto, stops } from "~/content";
import { buildRiver, type RiverModel, type StopLayout } from "~/lib/river";
import type { Box } from "~/lib/space";
import { ELEVATION } from "~/lib/elevation";
import { measureJourney, river, setJourney, setRiver } from "~/lib/riverState";
import { isCompact, prefersReducedMotion, ScrollTrigger } from "~/lib/motion";
import { RiverDefs } from "./RiverDefs";
import { BridgeArt } from "./BridgeArt";
import { waterSprites } from "./Floaters";
import { landSprites } from "./LandProps";
import { Roads } from "./Roads";
import { CURRENT } from "~/lib/waves";
import { isGrounded, isLifted, LiftedLayer, Shade, ShadowLayer, SpriteGroup, TierShadows, tiersOf } from "./Sprites";
import styles from "./River.module.scss";

const layoutOffset = (element: HTMLElement, container: HTMLElement) => {
  const offset = { top: 0, left: 0 };
  let node: HTMLElement | null = element;
  while (node && node !== container) {
    offset.top += node.offsetTop;
    offset.left += node.offsetLeft;
    node = node.offsetParent as HTMLElement | null;
  }
  return offset;
};

const measureStops = (container: HTMLElement): StopLayout[] =>
  stops.flatMap(({ id, side, landmark, bridge }) => {
    const section = document.getElementById(id);
    const card = section?.querySelector<HTMLElement>("[data-card]");
    if (!section || !card) return [];
    const cardOffset = layoutOffset(card, container);
    return [
      {
        id,
        side,
        landmark,
        bridge,
        top: layoutOffset(section, container).top,
        height: section.offsetHeight,
        cardTop: cardOffset.top,
        cardLeft: cardOffset.left,
        cardHeight: card.offsetHeight,
        cardWidth: card.offsetWidth,
      },
    ];
  });

const CLEARING_MARGIN = 24;

const measureClearings = (container: HTMLElement): Box[] =>
  [...container.querySelectorAll<HTMLElement>("[data-clearing]")].map((element) => {
    const { top, left } = layoutOffset(element, container);
    return {
      left: left - CLEARING_MARGIN,
      top: top - CLEARING_MARGIN,
      right: left + element.offsetWidth + CLEARING_MARGIN,
      bottom: top + element.offsetHeight + CLEARING_MARGIN,
    };
  });

const signatureOf = (width: number, height: number, layouts: StopLayout[], clearings: Box[]) =>
  [
    width,
    height,
    ...layouts.map((stop) => `${stop.top}:${stop.cardTop}:${stop.cardLeft}:${stop.cardHeight}`),
    ...clearings.map((box) => `${box.left}:${box.top}:${box.right}:${box.bottom}`),
  ].join("|");

const PATCH_TONES = ["#bde6a0", "#97d07f", "#cdeeb0"];

const sceneOf = (model: RiverModel, animate: boolean) => {
  const water = waterSprites(model.floaters, animate);
  const land = landSprites(model.props);
  return {
    waterGround: water.filter(isGrounded),
    landGround: land.filter(isGrounded),
    tiers: tiersOf([...water.filter(isLifted), ...land.filter(isLifted)]),
  };
};

type Scene = ReturnType<typeof sceneOf>;

const Ground: Component<{ model: RiverModel; scene: Scene; animate: boolean; ref: (svg: SVGSVGElement) => void }> = (props) => (
  <svg ref={props.ref} class={styles.svg} width={props.model.width} height={props.model.height} viewBox={`0 0 ${props.model.width} ${props.model.height}`}>
    <RiverDefs water={props.model.water} height={props.model.height} />
    <rect class={styles.land} width={props.model.width} height={props.model.height} />
    <For each={props.model.patches}>
      {(patch) => <ellipse class={styles.patch} cx={patch.x} cy={patch.y} rx={patch.rx} ry={patch.ry} fill={PATCH_TONES[patch.tone]} />}
    </For>
    <rect class={styles.grass} width={props.model.width} height={props.model.height} fill="url(#grass-pattern)" />
    <Roads model={props.model} animate={props.animate} />
    <For each={props.model.trails}>{(d) => <path class={styles.trail} d={d} />}</For>
    <path class={styles.shore} d={props.model.water} />
    <path class={styles.water} d={props.model.water} fill="url(#water-gradient)" />
    <path class={styles.shallow} d={props.model.water} clip-path="url(#water-clip)" />
    <g clip-path="url(#water-clip)">
      <SpriteGroup sprites={props.scene.waterGround} />
    </g>
    <For each={props.model.sketches}>{(d) => <path class={styles.sketch} d={d} />}</For>
    <For each={props.model.banks}>{(d) => <path class={styles.bank} d={d} />}</For>
    <SpriteGroup sprites={props.scene.landGround} />
    <ShadowLayer>
      <TierShadows tiers={props.scene.tiers} />
      <Shade elevation={ELEVATION.bridge}>
        <For each={props.model.bridges}>{(bridge) => <BridgeArt bridge={bridge} />}</For>
      </Shade>
    </ShadowLayer>
    <For each={props.model.bridges}>{(bridge) => <BridgeArt bridge={bridge} />}</For>
  </svg>
);

const Waves: Component<{ model: RiverModel }> = (props) => (
  <svg
    class={styles.waves}
    style={{ "--current-seconds": `${CURRENT.seconds}s`, "--current-travel": `${CURRENT.travel}px` }}
    width={props.model.width}
    height={props.model.height}
    viewBox={`0 0 ${props.model.width} ${props.model.height}`}
  >
    <For each={props.model.waves}>
      {(wave) => (
        <g transform={`translate(${wave.x.toFixed(1)} ${wave.y.toFixed(1)}) rotate(${wave.flow.toFixed(1)})`}>
          <g class={styles.wave} style={{ "animation-delay": `${wave.delay.toFixed(2)}s` }}>
            <use href="#wave" transform={`rotate(${wave.tilt.toFixed(1)}) scale(${wave.size.toFixed(2)})`} />
          </g>
        </g>
      )}
    </For>
  </svg>
);

export const River: Component = () => {
  let root!: HTMLDivElement;
  const animate = !prefersReducedMotion();

  onMount(() => {
    const container = root.parentElement;
    if (!container) return;
    setJourney(container);

    let frame = 0;
    let signature = "";

    const rebuild = () => {
      frame = 0;
      measureJourney();
      const layouts = measureStops(container);
      const clearings = measureClearings(container);
      const width = container.clientWidth;
      const height = container.offsetHeight;
      const next = signatureOf(width, height, layouts, clearings);
      if (next === signature) return;
      const heightChanged = height !== river()?.height;
      signature = next;
      const hero = document.getElementById("top");
      setRiver(buildRiver({ width, height, heroHeight: hero?.offsetHeight ?? window.innerHeight, compact: isCompact(), stops: layouts, clearings }));
      if (heightChanged) ScrollTrigger.refresh();
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(rebuild);
    };

    const observer = new ResizeObserver(schedule);
    observer.observe(container);
    container.querySelectorAll("[data-card]").forEach((card) => observer.observe(card));
    document.fonts?.ready.then(schedule);
    rebuild();

    onCleanup(() => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    });
  });

  return (
    <div ref={root} class={styles.river} classList={{ [styles.withPhoto]: Boolean(riverPhoto) }} aria-hidden="true">
      <Show when={riverPhoto}>{(src) => <img class={styles.photo} src={src()} alt="" />}</Show>
      <Show when={river()}>
        {(model) => {
          const scene = createMemo(() => sceneOf(model(), animate));
          let ground: SVGSVGElement | undefined;
          const clock = () => ground?.getCurrentTime() ?? 0;
          return (
            <>
              <Ground ref={(svg) => (ground = svg)} model={model()} scene={scene()} animate={animate} />
              <Waves model={model()} />
              <For each={scene().tiers}>
                {(tier) => <LiftedLayer tier={tier} width={model().width} height={model().height} clock={clock} />}
              </For>
            </>
          );
        }}
      </Show>
    </div>
  );
};
