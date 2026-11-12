import { createCourse, sampleLine, toPath, type BankSide, type Course, type Waypoint } from "./course";
import { createRandom, createWave } from "./random";
import { clamp } from "./math";
import { scatter, ZONES, type Anchor, type CampusPlan, type Floater, type Patch, type Prop } from "./scatter";
import type { Wave } from "./waves";
import { CAMPUSES, type CampusId } from "./campus";
import type { Reach } from "./routes";
import type { Box } from "./space";
import type { BridgeKind, Side, StopMeta } from "~/content";

export type { Floater, FloaterKind, Patch, Prop, PropKind } from "./scatter";
export type { Wave } from "./waves";

export type StopLayout = Pick<StopMeta, "id" | "side" | "landmark" | "bridge"> & {
  top: number;
  height: number;
  cardTop: number;
  cardHeight: number;
  cardLeft: number;
  cardWidth: number;
};

export type Bridge = { id: string; kind: BridgeKind; label: string; y: number; x1: number; x2: number; cx: number };

export type Landmark = { y: number; label: string };

export type RiverModel = {
  width: number;
  height: number;
  compact: boolean;
  course: Course;
  water: string;
  banks: string[];
  sketches: string[];
  trails: string[];
  roads: string[];
  bridges: Bridge[];
  landmarks: Landmark[];
  patches: Patch[];
  props: Prop[];
  floaters: Floater[];
  waves: Wave[];
};

export type RiverInput = {
  width: number;
  height: number;
  heroHeight: number;
  compact: boolean;
  stops: StopLayout[];
  clearings: Box[];
  seed?: number;
};

const SAMPLE_STEP = 8;

const BRIDGE_CLEARANCE = { street: 24, above: 44, below: 64 };

const cardInset = (stop: StopLayout) => Math.min(110, stop.cardHeight * 0.18);

const channelX = (side: Side, width: number, compact: boolean) => {
  if (compact || side === "center") return width * 0.5;
  return side === "left" ? width * 0.7 : width * 0.3;
};

const openBank = (side: Side): BankSide => (side === "left" ? 1 : -1);

const planWaypoints = ({ width, heroHeight, compact, stops }: RiverInput, baseHalf: number) =>
  stops.reduce<Waypoint[]>(
    (points, stop, index) => {
      const x = channelX(stop.side, width, compact);
      if (stop.side === "center") {
        return [
          ...points,
          { y: stop.top, x, half: baseHalf * 1.7 },
          { y: stop.cardTop + stop.cardHeight * 0.4, x, half: width },
        ];
      }
      const half = baseHalf * (1 + index * 0.14);
      return [
        ...points,
        { y: stop.cardTop + cardInset(stop), x, half },
        { y: stop.cardTop + stop.cardHeight - cardInset(stop), x, half },
      ];
    },
    [
      { y: -40, x: width * 0.5, half: baseHalf },
      { y: heroHeight * 0.75, x: width * 0.5, half: baseHalf },
    ],
  );

const bridgeY = (stop: StopLayout, compact: boolean) => (compact ? stop.top + 70 : stop.cardTop + cardInset(stop));

const placeBridge = (stop: StopLayout, course: Course, width: number, compact: boolean): Bridge[] => {
  if (!stop.bridge) return [];
  const y = bridgeY(stop, compact);
  const reach = 34;
  return [
    {
      id: stop.id,
      kind: stop.bridge,
      label: stop.landmark,
      y,
      x1: clamp(course.bankAt(y, -1) - reach, -12, width + 12),
      x2: clamp(course.bankAt(y, 1) + reach, -12, width + 12),
      cx: course.centerAt(y),
    },
  ];
};

const anchorsFor = (stops: StopLayout[], bridges: Bridge[]): Anchor[] =>
  stops.flatMap((stop): Anchor[] => {
    const side = openBank(stop.side);
    const bridge = bridges.find((candidate) => candidate.id === stop.id);
    if (stop.side === "center") return [{ kind: "lighthouse", y: stop.top + stop.height * 0.35, side: -1 }];
    if (!bridge) return [];
    switch (bridge.kind) {
      case "brick":
        return [{ kind: "boathouse", y: bridge.y + 190, side }];
      case "longfellow":
        return [{ kind: "marina", y: bridge.y + 190, side }];
      default:
        return [];
    }
  });

const CAMPUS_BRIDGES: Record<CampusId, { bridge: BridgeKind; tone: number }> = {
  harvard: { bridge: "brick", tone: 0 },
  mit: { bridge: "smoot", tone: 3 },
};

const campusPlans = (bridges: Bridge[], compact: boolean): CampusPlan[] =>
  compact
    ? []
    : (Object.keys(CAMPUS_BRIDGES) as CampusId[]).flatMap((id) => {
        const bridge = bridges.find((candidate) => candidate.kind === CAMPUS_BRIDGES[id].bridge);
        return bridge ? [{ campus: CAMPUSES[id], y: bridge.y, tone: CAMPUS_BRIDGES[id].tone }] : [];
      });

const REACH_CLEARANCE = { above: BRIDGE_CLEARANCE.above + 70, below: BRIDGE_CLEARANCE.below + 70 };

const SAILING_FROM: BridgeKind = "smoot";

const reachesOf = (bridges: Bridge[], height: number): Reach[] => {
  const ordered = [...bridges].sort((a, b) => a.y - b.y);
  const sailingFrom = ordered.findIndex((bridge) => bridge.kind === SAILING_FROM);
  const edges = [{ y: -Infinity }, ...ordered, { y: Infinity }];
  return edges.slice(0, -1).map((upper, index) => ({
    top: Number.isFinite(upper.y) ? upper.y + REACH_CLEARANCE.below : 60,
    bottom: Number.isFinite(edges[index + 1].y) ? edges[index + 1].y - REACH_CLEARANCE.above : height - 80,
    fleet: sailingFrom >= 0 && index > sailingFrom ? "sail" : "shell",
  }));
};

const blockedAreas = (stops: StopLayout[], bridges: Bridge[], clearings: Box[], width: number): Box[] => [
  ...clearings,
  ...stops.map((stop) => ({
    left: stop.cardLeft - 8,
    top: stop.cardTop - 8,
    right: stop.cardLeft + stop.cardWidth + 8,
    bottom: stop.cardTop + stop.cardHeight + 8,
  })),
  ...bridges.flatMap((bridge) => [
    { left: -200, top: bridge.y - BRIDGE_CLEARANCE.street, right: width + 200, bottom: bridge.y + BRIDGE_CLEARANCE.street },
    {
      left: bridge.x1 - 24,
      top: bridge.y - BRIDGE_CLEARANCE.above,
      right: bridge.x2 + 24,
      bottom: bridge.y + BRIDGE_CLEARANCE.below,
    },
  ]),
];

export const buildRiver = (input: RiverInput): RiverModel => {
  const { width, height, compact, stops, seed = 7 } = input;
  const random = createRandom(seed);
  const baseHalf = compact ? width * 0.3 : clamp(width * 0.085, 72, 150);
  const meander = createWave(random, [
    [width * 0.02, 260],
    [width * 0.008, 110],
  ]);
  const course = createCourse(planWaypoints(input, baseHalf), meander);
  const jitter = (amplitude = 1) =>
    createWave(random, [
      [2.6 * amplitude, 31],
      [1.2 * amplitude, 9],
    ]);
  const edge = (side: BankSide, wobble: (y: number) => number, offset = 0) =>
    sampleLine(-40, height + 40, SAMPLE_STEP, (y) => course.bankAt(y, side) + side * offset + wobble(y));
  const offsetLine = (offset: number, period: number) =>
    ([-1, 1] as const).map((side) => toPath(edge(side, createWave(random, [[ZONES.wobble, period]]), offset)));

  const left = edge(-1, jitter());
  const right = edge(1, jitter());
  const bridges = stops.flatMap((stop) => placeBridge(stop, course, width, compact));

  return {
    width,
    height,
    compact,
    course,
    water: toPath([...left, ...[...right].reverse()], true),
    banks: [toPath(left), toPath(right)],
    sketches: [toPath(edge(-1, jitter(1.6), -3)), toPath(edge(1, jitter(1.6), -3))],
    trails: offsetLine(ZONES.trail, 150),
    roads: offsetLine(ZONES.road, 220),
    bridges,
    landmarks: [
      { y: 0, label: "Leaving Cambridge" },
      ...stops.map((stop) => ({ y: stop.bridge ? bridgeY(stop, compact) - 80 : stop.top, label: stop.landmark })),
    ],
    ...scatter({
      course,
      width,
      height,
      random,
      blocked: blockedAreas(stops, bridges, input.clearings, width),
      anchors: anchorsFor(stops, bridges),
      campuses: campusPlans(bridges, compact),
      reaches: reachesOf(bridges, height),
      bridges: bridges.map((bridge) => bridge.y),
    }),
  };
};
