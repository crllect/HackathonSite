import { For, onCleanup, onMount, type Component, type JSX, type ParentComponent } from "solid-js";
import { liftLayer, shadowOffset } from "~/lib/elevation";
import styles from "./River.module.scss";

export type Sprite = {
  x: number;
  y: number;
  angle: number;
  scale: number;
  elevation: number;
  style?: JSX.CSSProperties;
  art: () => JSX.Element;
};

export type Part<Item> = { elevation: number; art: Component<{ item: Item }> };

export type Tier = { elevation: number; sprites: Sprite[] };

export const isGrounded = (sprite: Sprite) => sprite.elevation <= 0;

export const isLifted = (sprite: Sprite) => !isGrounded(sprite);

export const tiersOf = (sprites: Sprite[]): Tier[] => {
  const byElevation = new Map<number, Sprite[]>();
  sprites.forEach((sprite) => {
    const tier = byElevation.get(sprite.elevation);
    if (tier) tier.push(sprite);
    else byElevation.set(sprite.elevation, [sprite]);
  });
  return [...byElevation]
    .sort(([a], [b]) => a - b)
    .map(([elevation, members]) => ({ elevation, sprites: members }));
};

const placement = (sprite: Sprite) =>
  `translate(${sprite.x.toFixed(1)} ${sprite.y.toFixed(1)}) rotate(${sprite.angle.toFixed(1)}) scale(${sprite.scale.toFixed(2)})`;

export const SpriteGroup: Component<{ sprites: Sprite[] }> = (props) => (
  <For each={props.sprites}>
    {(sprite) => (
      <g transform={placement(sprite)} style={sprite.style}>
        {sprite.art()}
      </g>
    )}
  </For>
);

export const ShadowLayer: ParentComponent = (props) => <g class={styles.shadows}>{props.children}</g>;

export const Shade: ParentComponent<{ elevation: number }> = (props) => {
  const offset = () => shadowOffset(props.elevation);
  return (
    <g class={styles.shade} transform={`translate(${offset().x.toFixed(1)} ${offset().y.toFixed(1)})`}>
      {props.children}
    </g>
  );
};

export const TierShadows: Component<{ tiers: Tier[] }> = (props) => (
  <For each={props.tiers}>
    {(tier) => (
      <Shade elevation={tier.elevation}>
        <SpriteGroup sprites={tier.sprites} />
      </Shade>
    )}
  </For>
);

export const LiftedLayer: Component<{ tier: Tier; width: number; height: number; clock: () => number }> = (props) => {
  let svg!: SVGSVGElement;
  onMount(() => {
    svg.setCurrentTime(props.clock());
    onCleanup(liftLayer(svg, props.tier.elevation));
  });
  return (
    <svg ref={svg} class={styles.lifted} width={props.width} height={props.height} viewBox={`0 0 ${props.width} ${props.height}`}>
      <SpriteGroup sprites={props.tier.sprites} />
    </svg>
  );
};

export const spritesOf = <Item extends { x: number; y: number; angle: number }>(
  items: Item[],
  parts: (item: Item) => Part<Item>[],
  extra: (item: Item) => Partial<Sprite> = () => ({}),
): Sprite[] =>
  items.flatMap((item) =>
    parts(item).map((part) => ({
      x: item.x,
      y: item.y,
      angle: item.angle,
      scale: 1,
      elevation: part.elevation,
      art: () => <part.art item={item} />,
      ...extra(item),
    })),
  );

export const Tag: Component<{ text: string; angle?: number; below?: number }> = (props) => (
  <g transform={`rotate(${(-(props.angle ?? 0)).toFixed(1)})`} data-unlit>
    <text class={styles.tag} y={props.below ?? 0} text-anchor="middle" dominant-baseline={props.below ? "hanging" : "central"}>
      {props.text}
    </text>
  </g>
);

export const labelPart = <Item extends { angle: number }>(text: string, elevation: number, below: number): Part<Item> => ({
  elevation,
  art: (props) => <Tag text={text} angle={props.item.angle} below={below} />,
});
