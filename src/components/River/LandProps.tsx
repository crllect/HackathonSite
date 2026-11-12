import { For, Show, type Component } from "solid-js";
import { ELEVATION } from "~/lib/elevation";
import { roofSpot, roundedOutline, wallsOf } from "~/lib/buildingArt";
import { elevationOfLevels, NAMEPLATE, nameplateWidth, wallDepth } from "~/lib/campusLayout";
import styles from "./River.module.scss";
import type { Point } from "~/lib/course";
import type { Prop, PropKind } from "~/lib/river";
import { labelPart, spritesOf, type Part } from "./Sprites";

type Art = Component<{ item: Prop }>;

const INK = { stroke: "var(--ink)", "stroke-width": 2.2, "stroke-linejoin": "round", "stroke-linecap": "round" } as const;

const ACCENTS = ["var(--red)", "var(--blue)", "var(--yellow)", "var(--green)"];

const TREE_TONES = [
  { leaf: "#5fbf5a", light: "#8ee07a" },
  { leaf: "#3f9e58", light: "#66c06e" },
  { leaf: "#79c94f", light: "#a9e276" },
  { leaf: "#f49ac1", light: "#ffc6dd" },
  { leaf: "#f29a4a", light: "#ffc27d" },
];

const CANOPY = "M-18 4A10 10 0 0 1-10-14A11 11 0 0 1 10-15A10 10 0 0 1 19 3A11 11 0 0 1 4 18A10 10 0 0 1-18 4Z";

const Canopy = (props: { variant: number; scale: number }) => {
  const tone = () => TREE_TONES[props.variant % TREE_TONES.length];
  return (
    <g transform={`scale(${props.scale.toFixed(2)})`}>
      <path d={CANOPY} fill={tone().leaf} stroke="var(--ink)" stroke-width="2.4" stroke-linejoin="round" />
      <ellipse cx="-5" cy="-6" rx="7" ry="5" fill={tone().light} opacity="0.85" />
      <circle cx="7" cy="5" r="2" fill={tone().light} opacity="0.8" />
    </g>
  );
};

const Tree: Art = (props) => <Canopy variant={props.item.variant} scale={props.item.scale} />;

const Bush: Art = (props) => <Canopy variant={props.item.variant % 3} scale={props.item.scale * 0.9} />;

const Block = (props: { w: number; h: number; roof: string; wall: string }) => {
  const depth = () => Math.min(11, props.h * 0.22);
  return (
    <>
      <rect x={-props.w / 2} y={props.h / 2 - depth() - 2} width={props.w} height={depth() + 2} rx="3" fill={props.wall} {...INK} />
      <rect x={-props.w / 2} y={-props.h / 2} width={props.w} height={props.h - depth()} rx="4" fill={props.roof} {...INK} />
    </>
  );
};

const Boathouse: Art = (props) => (
  <>
    <Block w={props.item.w} h={props.item.h} roof="#e0574a" wall="#f6efe2" />
    <path d={`M${-props.item.w / 2 + 4} ${-6}H${props.item.w / 2 - 4}`} {...INK} stroke-width="1.6" />
    <rect x={-props.item.w / 2 + 2} y={-props.item.h / 2 + 2} width={props.item.w - 4} height="16" rx="2" fill="#fff" opacity="0.2" />
    <path d={`M${props.item.w / 2 - 12} ${-props.item.h / 2}v-16l12 5-12 5`} fill="var(--red)" {...INK} stroke-width="1.6" />
  </>
);

const CAMPUS_TONES = [
  { roof: "#d0705a", wall: "#a24c3c", trim: "#f6d9c4" },
  { roof: "#e08a6b", wall: "#b0553f", trim: "#fbe3d3" },
  { roof: "#adbcd1", wall: "#7d8fa8", trim: "#eef2f8" },
  { roof: "#f3dfb3", wall: "#cfae78", trim: "#fff6df" },
  { roof: "#e7e1d1", wall: "#bcae8e", trim: "#fffaf0" },
  { roof: "#cfd6e2", wall: "#97a3b6", trim: "#f4f7fb" },
];

const RoofDetail = (props: { at: Point; kind: number }) => {
  const [x, y] = props.at;
  switch (props.kind) {
    case 1:
      return (
        <>
          <rect x={x - 7} y={y - 5} width="14" height="10" rx="2.5" fill="#e9e6f2" {...INK} stroke-width="1.4" />
          <circle cx={x} cy={y} r="2.6" fill="none" stroke="var(--ink)" stroke-width="1.2" />
        </>
      );
    case 2:
      return <rect x={x - 9} y={y - 4} width="18" height="8" rx="2" fill="#bfe6f7" {...INK} stroke-width="1.4" />;
    case 3:
      return (
        <>
          <rect x={x - 10} y={y - 7} width="20" height="14" rx="4" fill="#8fd17a" {...INK} stroke-width="1.4" />
          <circle cx={x - 4} cy={y - 1} r="2.4" fill="#f49ac1" />
          <circle cx={x + 4} cy={y + 2} r="2.4" fill="var(--yellow)" />
        </>
      );
    default:
      return null;
  }
};

const Dome = (props: { radius: number }) => (
  <>
    <circle r={props.radius} fill="#e4dccb" {...INK} />
    <path
      d={`M${(-props.radius * 0.62).toFixed(1)} ${(-props.radius * 0.38).toFixed(1)}A${(props.radius * 0.72).toFixed(1)} ${(props.radius * 0.72).toFixed(1)} 0 0 1 0 ${(-props.radius * 0.76).toFixed(1)}`}
      fill="none"
      stroke="#fff"
      stroke-width="3"
      stroke-linecap="round"
      opacity="0.7"
    />
    <circle r={props.radius * 0.26} fill="#cfc4ab" {...INK} stroke-width="1.4" />
  </>
);

const CampusBuilding: Art = (props) => {
  const shape = () => props.item.shape ?? [];
  const tone = () => CAMPUS_TONES[props.item.variant % CAMPUS_TONES.length];
  const depth = () => props.item.depth ?? wallDepth(props.item.levels ?? 3);
  const walls = () => wallsOf(shape(), depth());
  const spot = () => roofSpot(shape());
  return (
    <>
      <For each={walls()}>
        {(wall) => (
          <>
            <path d={`M${wall.quad.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`} fill={tone().wall} {...INK} stroke-width="1.8" />
            <For each={wall.windows}>
              {([x, y]) => <rect x={x - 1.8} y={y + 2.4} width="3.6" height={Math.max(2, depth() - 5)} rx="1" fill="#fff3c4" />}
            </For>
          </>
        )}
      </For>
      <path d={roundedOutline(shape())} fill={tone().roof} {...INK} stroke-width="2" />
      <path d={roundedOutline(shape())} fill="none" stroke={tone().trim} stroke-width="1.6" opacity="0.7" transform="translate(0.8 1.4) scale(0.985)" />
      <Show when={spot()}>{(at) => <RoofDetail at={at()} kind={props.item.detail} />}</Show>
      <Show when={props.item.dome}>
        <Dome radius={Math.min(props.item.w, props.item.h) * 0.3} />
      </Show>
    </>
  );
};

const CampusLabel: Art = (props) => {
  const text = () => props.item.label ?? "";
  const w = () => nameplateWidth(text());
  return (
    <g data-unlit transform="rotate(-2)">
      <rect x={-w() / 2} y={-NAMEPLATE.height / 2} width={w()} height={NAMEPLATE.height} rx={NAMEPLATE.radius} fill="var(--paper)" {...INK} stroke-width="1.8" />
      <text class={styles.nameplate} font-size={`${NAMEPLATE.fontSize}px`} text-anchor="middle" dominant-baseline="central">
        {text()}
      </text>
    </g>
  );
};

const Bench: Component = () => (
  <>
    <rect x="-4" y="-13" width="9" height="26" rx="2" fill="#b5793f" {...INK} stroke-width="1.6" />
    <path d="M-1-10v20M2-10v20" stroke="#8a5a2c" stroke-width="1.2" />
    <rect x="5" y="-13" width="3" height="26" rx="1.5" fill="#8a5a2c" {...INK} stroke-width="1.2" />
  </>
);

const Lamp: Component = () => (
  <>
    <circle r="9" fill="#ffe58a" opacity="0.4" data-unlit />
    <circle r="3.4" fill="#4b4766" {...INK} stroke-width="1.4" />
    <circle cx="-1" cy="-1" r="1.2" fill="#ffe58a" />
  </>
);

const Blanket: Art = (props) => {
  const accent = () => ACCENTS[props.item.variant % ACCENTS.length];
  return (
    <>
      <rect x="-11" y="-11" width="22" height="22" rx="2" fill="#fff" {...INK} stroke-width="1.6" />
      <rect x="-11" y="-11" width="11" height="11" fill={accent()} opacity="0.85" />
      <rect x="0" y="0" width="11" height="11" fill={accent()} opacity="0.85" />
      <rect x="-11" y="-11" width="22" height="22" rx="2" fill="none" {...INK} stroke-width="1.6" />
      <circle cx="5" cy="-5" r="3.6" fill="#c69255" {...INK} stroke-width="1.2" />
    </>
  );
};

const FLOWER_SPOTS = [
  [-5, -4],
  [4, -6],
  [6, 3],
  [-3, 5],
  [0, 0],
] as const;

const PETALS = ["#fff", "#ffc6dd", "var(--yellow)", "#c7b6ee"];

const Flowers: Art = (props) => (
  <>
    <ellipse rx="10" ry="8" fill="#7ccb68" opacity="0.7" />
    <For each={FLOWER_SPOTS}>
      {([x, y], index) => (
        <>
          <circle cx={x} cy={y} r="2.8" fill={PETALS[(props.item.variant + index()) % PETALS.length]} {...INK} stroke-width="0.8" />
          <circle cx={x} cy={y} r="0.9" fill="var(--orange)" />
        </>
      )}
    </For>
  </>
);

const PARTS: Record<Exclude<PropKind, "building">, Part<Prop>[]> = {
  tree: [{ elevation: ELEVATION.canopy, art: Tree }],
  bush: [{ elevation: ELEVATION.shrub, art: Bush }],
  flowers: [{ elevation: ELEVATION.ground, art: Flowers }],
  blanket: [{ elevation: ELEVATION.ground, art: Blanket }],
  bench: [{ elevation: ELEVATION.bench, art: Bench }],
  lamp: [{ elevation: ELEVATION.shrub, art: Lamp }],
  boathouse: [
    { elevation: ELEVATION.mast, art: Boathouse },
    labelPart("Boathouse", ELEVATION.mast, 36),
  ],
  label: [{ elevation: ELEVATION.sign, art: CampusLabel }],
};

const partsOf = (prop: Prop): Part<Prop>[] =>
  prop.kind === "building" ? [{ elevation: elevationOfLevels(prop.levels ?? 3), art: CampusBuilding }] : PARTS[prop.kind];

export const landSprites = (props: Prop[]) => spritesOf(props, partsOf);
