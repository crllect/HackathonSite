import type { BankSide, Course, Point } from "./course";
import type { Campus } from "./campus";
import { layoutCampus } from "./campusLayout";
import type { Random } from "./random";
import { boxAround, createSpace, type Box } from "./space";
import { ellipseLoop, FLEETS, loopLength, poseAlong, racetrack, routeOf, type Reach, type Route } from "./routes";
import { scatterWaves, type Wave } from "./waves";

export const ZONES = { trail: 40, road: 98, roadWidth: 26, sidewalk: 38, wobble: 5, city: 132 } as const;

const ROAD_GAP = 4;

export const TREE_VARIANTS = 5;

export type PropKind = "tree" | "bush" | "flowers" | "bench" | "lamp" | "blanket" | "boathouse" | "building" | "label";

export type Prop = {
  kind: PropKind;
  x: number;
  y: number;
  w: number;
  h: number;
  angle: number;
  variant: number;
  detail: number;
  scale: number;
  shape?: Point[];
  levels?: number;
  depth?: number;
  dome?: boolean;
  label?: string;
};

export type FloaterKind = "duck" | "ducklings" | "shell" | "sail" | "buoy" | "rock" | "dock" | "marina" | "island" | "lighthouse";

export type Floater = { kind: FloaterKind; x: number; y: number; angle: number; scale: number; variant: number; delay: number; route?: Route };

export type Patch = { x: number; y: number; rx: number; ry: number; tone: number };

export type AnchorKind = "boathouse" | "marina" | "lighthouse";

export type CampusPlan = { campus: Campus; y: number; tone: number };

export type Anchor = { kind: AnchorKind; y: number; side: BankSide };

export type ScatterInput = {
  course: Course;
  width: number;
  height: number;
  random: Random;
  blocked: Box[];
  anchors: Anchor[];
  campuses: CampusPlan[];
  reaches: Reach[];
  bridges: number[];
};

type Size = readonly [width: number, height: number];

const FLOATER_SIZE: Record<FloaterKind, Size> = {
  duck: [28, 36],
  ducklings: [44, 140],
  shell: [80, 130],
  sail: [46, 46],
  buoy: [22, 22],
  rock: [16, 16],
  dock: [48, 16],
  marina: [78, 56],
  island: [110, 110],
  lighthouse: [40, 40],
};

const DUCKS = { every: [420, 760], rx: [28, 40], ry: [16, 24], gap: [18, 34], seconds: [22, 34] } as const;

const SIDES = [-1, 1] as const;

const LANDMARK_PAD = 56;

export const scatter = ({ course, width, height, random, blocked, anchors, campuses, reaches, bridges }: ScatterInput) => {
  const land = createSpace(blocked);
  const water = createSpace(blocked);
  const statics = createSpace();
  const props: Prop[] = [];
  const floaters: Floater[] = [];

  const distance = (x: number, y: number, side: BankSide) => side * (x - course.bankAt(y, side));
  const nearestBank = (y: number, h: number, side: BankSide) => {
    const rows = [y - h / 2, y, y + h / 2].map((row) => course.bankAt(row, side));
    return side > 0 ? Math.max(...rows) : Math.min(...rows);
  };
  const landX = (y: number, side: BankSide, gap: number, w: number, h = w) => nearestBank(y, h, side) + side * (gap + w / 2);
  const slopeAngle = (y: number) => (-Math.atan(course.slopeAt(y)) * 180) / Math.PI;

  const clearOfWater = (x: number, y: number, w: number, h: number, side: BankSide, min: number, max: number) =>
    [y - h / 2, y, y + h / 2].every(
      (row) => distance(x - (side * w) / 2, row, side) >= min && distance(x + (side * w) / 2, row, side) <= max,
    );

  const visible = (prop: Prop) => prop.x - prop.w / 2 >= 4 && prop.x + prop.w / 2 <= width - 4;

  const onLand = (prop: Prop, side: BankSide, min: number, max = Infinity, pad = 6) => {
    if (prop.x < -prop.w / 2 || prop.x > width + prop.w / 2) return false;
    if (!clearOfWater(prop.x, prop.y, prop.w, prop.h, side, min, max)) return false;
    if (!land.claim(boxAround(prop.x, prop.y, prop.w + pad, prop.h + pad))) return false;
    props.push(prop);
    return true;
  };

  const inWater = (x: number, y: number, w: number, h: number) =>
    x - w / 2 >= 0 &&
    x + w / 2 <= width &&
    [y - h / 2, y, y + h / 2].every((row) => x - w / 2 >= course.bankAt(row, -1) + 6 && x + w / 2 <= course.bankAt(row, 1) - 6);

  const afloat = (floater: Floater, onShore = false) => {
    const [w, h] = FLOATER_SIZE[floater.kind];
    const box = boxAround(floater.x, floater.y, w, h);
    if (!onShore && !inWater(floater.x, floater.y, w, h)) return false;
    if (!water.claim(box)) return false;
    statics.occupy(box);
    floaters.push(floater);
    return true;
  };

  const prop = (kind: PropKind, x: number, y: number, w: number, h: number, extra: Partial<Prop> = {}): Prop => ({
    kind,
    x,
    y,
    w,
    h,
    angle: 0,
    variant: 0,
    detail: 0,
    scale: 1,
    ...extra,
  });

  const floater = (kind: FloaterKind, x: number, y: number, extra: Partial<Floater> = {}): Floater => ({
    kind,
    x,
    y,
    angle: 0,
    scale: 1,
    variant: random.int(4),
    delay: random.range(0, 8),
    ...extra,
  });

  const attempt = (tries: number, run: () => boolean) => {
    for (let index = 0; index < tries; index += 1) if (run()) return true;
    return false;
  };

  const every = (from: number, to: number, min: number, max: number, run: (y: number) => void) => {
    for (let y = from; y < to; y += random.range(min, max)) run(y);
  };

  const channelX = (y: number, w: number) => {
    const left = Math.max(course.bankAt(y, -1), 0) + w / 2 + 8;
    const right = Math.min(course.bankAt(y, 1), width) - w / 2 - 8;
    return right > left ? random.range(left, right) : course.centerAt(y);
  };

  const pier = (kind: "dock" | "marina", y: number, side: BankSide) => {
    const [w] = FLOATER_SIZE[kind];
    return afloat(floater(kind, course.bankAt(y, side) - (side * w) / 2 + side * 4, y, { angle: side > 0 ? 180 : 0 }), true);
  };

  const nearby = (anchor: Anchor, spread: number, run: (y: number, side: BankSide) => boolean) =>
    [anchor.side, -anchor.side as BankSide].some((side) => attempt(8, () => run(anchor.y + random.range(-spread, spread), side)));

  const landmark = (kind: PropKind, w: number, h: number, gap: number, min: number, extra: (side: BankSide) => Partial<Prop> = () => ({})) =>
    (y: number, side: BankSide) => {
      const candidate = prop(kind, landX(y, side, gap, w, h), y, w, h, extra(side));
      return visible(candidate) && onLand(candidate, side, min, Infinity, LANDMARK_PAD);
    };

  const LANDMARKS: Record<AnchorKind, (anchor: Anchor) => void> = {
    boathouse: (anchor) =>
      nearby(anchor, 120, (y, side) => {
        if (!landmark("boathouse", 80, 56, 0, -6)(y, side)) return false;
        pier("dock", y + 4, side);
        return true;
      }),
    marina: (anchor) => nearby(anchor, 140, (y, side) => pier("marina", y, side)),
    lighthouse: ({ y, side }) =>
      attempt(10, () => {
        const x = side < 0 ? width * random.range(0.08, 0.16) : width * random.range(0.84, 0.92);
        const at = y + random.range(-120, 120);
        if (!afloat(floater("island", x, at))) return false;
        floaters.push(floater("lighthouse", x, at));
        return true;
      }),
  };

  const reserved = createSpace(blocked);
  const roadside = ZONES.road + ZONES.sidewalk / 2 + ZONES.wobble + ROAD_GAP;

  const placeCampus = ({ campus, y: origin, tone }: CampusPlan) => {
    const { buildings, label } = layoutCampus({ campus, origin, course, width, height, reserved, land, roadside, setback: ZONES.city });
    buildings.forEach((building) =>
      props.push(prop("building", building.x, building.y, building.w, building.h, { ...building, variant: tone + random.int(3), detail: random.int(4) })),
    );
    if (label) props.push(prop("label", label.x, label.y, 0, 0, { label: label.text }));
  };

  const sailRoutes = (reach: Reach) => {
    const fleet = FLEETS[reach.fleet];
    const loop = racetrack(course, reach.top, reach.bottom, fleet.corridor);
    if (!loop) return;
    loop.forEach((point, index) => {
      if (index % 2 === 0) water.occupy(boxAround(point[0], point[1], fleet.corridor));
    });
    const count = Math.max(1, Math.min(fleet.maxBoats, Math.floor(loopLength(loop) / fleet.spacing)));
    const start = random.next();
    for (let index = 0; index < count; index += 1) {
      const fraction = (start + index / count) % 1;
      const pose = poseAlong(loop, loopLength(loop) * fraction);
      const scale = reach.fleet === "sail" ? random.range(0.9, 1.15) : 1;
      floaters.push(floater(reach.fleet, pose.x, pose.y, { angle: pose.angle, scale, route: routeOf(loop, fleet.speed, 1 - fraction) }));
    }
  };

  const paddleAround = (y: number) =>
    attempt(6, () => {
      const side: BankSide = random.chance(0.5) ? -1 : 1;
      const kind = random.chance(0.45) ? "ducklings" : "duck";
      const rx = random.range(...DUCKS.rx) * (kind === "ducklings" ? 1.3 : 1);
      const ry = random.range(...DUCKS.ry) * (kind === "ducklings" ? 1.3 : 1);
      const reach = Math.max(rx, ry) + (kind === "ducklings" ? 60 : 20);
      const x = course.bankAt(y, side) - side * (random.range(...DUCKS.gap) + reach);
      if (!inWater(x, y, reach * 2, reach * 2)) return false;
      const box = boxAround(x, y, reach * 2);
      if (!water.claim(box)) return false;
      const flow = Math.PI / 2 - Math.atan(course.slopeAt(y));
      const loop = ellipseLoop([x, y], rx, ry, flow, random.chance(0.5));
      const fraction = random.next();
      const pose = poseAlong(loop, loopLength(loop) * fraction);
      floaters.push(floater(kind, pose.x, pose.y, { angle: pose.angle, route: routeOf(loop, loopLength(loop) / random.range(...DUCKS.seconds), 1 - fraction) }));
      return true;
    });

  campuses.forEach(placeCampus);
  reaches.forEach(sailRoutes);
  anchors.forEach((anchor) => LANDMARKS[anchor.kind](anchor));

  every(16, height, 26, 54, (y) =>
    SIDES.forEach((side) => {
      if (!random.chance(0.55)) return;
      const scale = random.range(0.7, 1.15);
      const size = 40 * scale;
      onLand(prop("tree", landX(y, side, random.range(-10, 6), size), y, size, size, { scale, variant: random.int(TREE_VARIANTS) }), side, -16, ZONES.trail - 2, 0);
    }),
  );

  every(40, height, 70, 150, (y) =>
    SIDES.forEach((side) => {
      if (random.chance(0.5)) {
        onLand(prop("lamp", landX(y, side, ZONES.trail - 18, 12), y, 12, 12), side, ZONES.trail - 22, ZONES.trail - 4);
      } else {
        onLand(prop("bench", landX(y, side, ZONES.trail + 7, 12, 26), y, 12, 26, { angle: slopeAngle(y) }), side, ZONES.trail + 4, ZONES.road - 18);
      }
    }),
  );

  const parkEdge = ZONES.road - ZONES.roadWidth / 2 - 4;
  every(30, height, 30, 64, (y) =>
    SIDES.forEach((side) => {
      if (!random.chance(0.55)) return;
      const roll = random.next();
      const [kind, size]: [PropKind, number] = roll < 0.35 ? ["blanket", 22] : roll < 0.7 ? ["flowers", 18] : ["bush", 24];
      const gap = random.range(ZONES.trail + 10, parkEdge - size);
      onLand(
        prop(kind, landX(y, side, gap, size), y, size, size, { angle: random.range(-25, 25), variant: random.int(4), scale: size / 40 }),
        side,
        ZONES.trail + 8,
        parkEdge,
      );
    }),
  );

  const sideOf = (x: number, y: number): BankSide | undefined =>
    x < course.bankAt(y, -1) ? -1 : x > course.bankAt(y, 1) ? 1 : undefined;

  every(20, height, 34, 64, (y) => {
    for (let tries = 0; tries < 3; tries += 1) {
      const x = random.range(0, width);
      const side = sideOf(x, y);
      if (!side) continue;
      const scale = random.range(0.7, 1.2);
      const size = 40 * scale;
      onLand(prop("tree", x, y, size, size, { scale, variant: random.int(TREE_VARIANTS) }), side, ZONES.city - 6);
    }
  });

  every(160, height - 120, DUCKS.every[0], DUCKS.every[1], paddleAround);

  every(height * 0.6, height - 60, 90, 160, (y) => {
    if (course.halfAt(y) < width * 0.3) return;
    attempt(4, () => afloat(floater("buoy", channelX(y, 22), y, { variant: random.int(2) })));
  });

  every(30, height, 40, 110, (y) =>
    SIDES.forEach((side) => {
      if (!random.chance(0.35)) return;
      afloat(floater("rock", course.bankAt(y, side) - side * random.range(4, 10), y, { scale: random.range(0.6, 1.1), angle: random.range(0, 360) }), true);
    }),
  );

  const waves: Wave[] = scatterWaves({ course, width, height, bridges, avoid: (box) => !statics.fits(box), seed: 29 });

  const patches: Patch[] = [];
  every(0, height, 80, 150, (y) => {
    for (let count = 0; count < 2; count += 1) {
      patches.push({ x: random.range(0, width), y: y + random.range(-30, 30), rx: random.range(50, 130), ry: random.range(24, 60), tone: random.int(3) });
    }
  });

  return { props: props.sort((a, b) => a.y + a.h / 2 - (b.y + b.h / 2)), floaters, patches, waves };
};
