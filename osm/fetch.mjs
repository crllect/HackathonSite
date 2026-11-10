import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const RAW = resolve(HERE, "raw");

const TUNING = {
  simplifyMeters: 3,
  minAreaSquareMeters: 120,
  maxBankDistanceMeters: 1400,
  riverGapMeters: 80,
};

const CAMPUSES = [
  { id: "harvard", name: "Harvard", relation: 2415825, bridge: "Anderson Memorial Bridge" },
  { id: "mit", name: "MIT", relation: 65066, bridge: "Harvard Bridge" },
];

const RIVER_BOX = "42.345,-71.145,42.378,-71.06";

const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];

const QUERIES = {
  river: `[out:json][timeout:120];
(
  way["waterway"="river"]["name"="Charles River"](${RIVER_BOX});
  way["name"~"^(${CAMPUSES.map((campus) => campus.bridge).join("|")})$"](${RIVER_BOX});
  way["natural"="water"]["name"~"Charles"](${RIVER_BOX});
  rel["natural"="water"]["name"~"Charles"](${RIVER_BOX});
  way["natural"="water"]["water"="river"](${RIVER_BOX});
  rel["natural"="water"]["water"="river"](${RIVER_BOX});
  way["waterway"="riverbank"](${RIVER_BOX});
  rel["waterway"="riverbank"](${RIVER_BOX});
);
out body geom(${RIVER_BOX});`,
  ...Object.fromEntries(
    CAMPUSES.map((campus) => [
      campus.id,
      `[out:json][timeout:180];
rel(${campus.relation});map_to_area->.campus;
(way(area.campus)["building"];rel(area.campus)["building"];);
out body geom;`,
    ]),
  ),
};

const pause = (ms) => new Promise((done) => setTimeout(done, ms));

const overpass = async (query, attempt = 0) => {
  const endpoint = ENDPOINTS[attempt % ENDPOINTS.length];
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": "rindgehacks-campus-builder" },
    body: new URLSearchParams({ data: query }),
  }).catch(() => undefined);
  if (response?.ok) return response.json();
  if (attempt >= 8) throw new Error(`Overpass failed: ${response?.status ?? "network error"}`);
  await pause(2000 * 2 ** Math.min(attempt, 4));
  return overpass(query, attempt + 1);
};

const cached = async (name, refresh) => {
  const file = resolve(RAW, `${name}.json`);
  if (!refresh) {
    const hit = await readFile(file, "utf8").catch(() => undefined);
    if (hit) return JSON.parse(hit);
  }
  console.log(`fetching ${name}…`);
  const data = await overpass(QUERIES[name]);
  await mkdir(RAW, { recursive: true });
  await writeFile(file, JSON.stringify(data));
  return data;
};

const ORIGIN = { lat: 42.36, lon: -71.1 };
const METERS_PER_LAT = 110540;
const METERS_PER_LON = 111320 * Math.cos((ORIGIN.lat * Math.PI) / 180);

const project = ({ lat, lon }) => [(lon - ORIGIN.lon) * METERS_PER_LON, (ORIGIN.lat - lat) * METERS_PER_LAT];

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const length = (a) => Math.hypot(a[0], a[1]);
const leftOf = ([x, y]) => [y, -x];

const closestOnSegment = (point, a, b) => {
  const span = sub(b, a);
  const t = Math.max(0, Math.min(1, dot(sub(point, a), span) / (dot(span, span) || 1)));
  const at = [a[0] + span[0] * t, a[1] + span[1] * t];
  return { at, t, distance: length(sub(point, at)) };
};

const simplify = (points, tolerance) => {
  if (points.length < 3) return points;
  const [first, last] = [points[0], points[points.length - 1]];
  const { index, distance } = points.slice(1, -1).reduce(
    (best, point, offset) => {
      const gap = closestOnSegment(point, first, last).distance;
      return gap > best.distance ? { index: offset + 1, distance: gap } : best;
    },
    { index: 0, distance: 0 },
  );
  if (distance <= tolerance) return [first, last];
  return [...simplify(points.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(points.slice(index), tolerance)];
};

const simplifyRing = (ring, tolerance) => {
  const open = ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1] ? ring.slice(0, -1) : ring;
  if (open.length < 4) return open;
  const far = open.reduce((best, point, index) => (length(sub(point, open[0])) > length(sub(open[best], open[0])) ? index : best), 0);
  const halves = [simplify([...open.slice(0, far + 1)], tolerance), simplify([...open.slice(far), open[0]], tolerance)];
  return [...halves[0].slice(0, -1), ...halves[1].slice(0, -1)];
};

const areaOf = (ring) =>
  Math.abs(ring.reduce((sum, point, index) => {
    const next = ring[(index + 1) % ring.length];
    return sum + point[0] * next[1] - next[0] * point[1];
  }, 0)) / 2;

const centroidOf = (ring) => {
  const total = ring.reduce((sum, point) => [sum[0] + point[0], sum[1] + point[1]], [0, 0]);
  return [total[0] / ring.length, total[1] / ring.length];
};

const stitch = (ways) => {
  const pieces = ways.map((way) => [...way]);
  const chains = [];
  while (pieces.length) {
    let chain = pieces.shift();
    let grew = true;
    while (grew) {
      grew = false;
      for (let index = 0; index < pieces.length; index += 1) {
        const piece = pieces[index];
        const same = (a, b) => a[0] === b[0] && a[1] === b[1];
        if (same(chain.at(-1), piece[0])) chain = [...chain, ...piece.slice(1)];
        else if (same(piece.at(-1), chain[0])) chain = [...piece, ...chain.slice(1)];
        else continue;
        pieces.splice(index, 1);
        grew = true;
        break;
      }
    }
    chains.push(chain);
  }
  return chains;
};

const geometryOf = (element) => (element.geometry ?? []).filter(Boolean).map(project);

const outerRings = (element) => {
  if (element.type === "way") return [geometryOf(element)];
  const outers = (element.members ?? []).filter((member) => member.role === "outer" && member.geometry).map(geometryOf);
  return stitch(outers).filter((ring) => ring.length > 3);
};

const levelsOf = (tags) => {
  const levels = parseFloat(tags["building:levels"]);
  if (Number.isFinite(levels)) return levels;
  const height = parseFloat(tags.height);
  return Number.isFinite(height) ? height / 3.4 : 3;
};

const buildRiver = (data) => {
  const elements = data.elements;
  const flow = stitch(elements.filter((element) => element.tags?.waterway === "river").map(geometryOf)).sort((a, b) => b.length - a.length)[0];
  const banks = elements
    .filter((element) => element.tags?.natural === "water" || element.tags?.waterway === "riverbank")
    .flatMap((element) => (element.type === "way" ? [geometryOf(element)] : (element.members ?? []).filter((member) => member.geometry).map(geometryOf)));
  const distances = flow.reduce((list, point, index) => [...list, index ? list[index - 1] + length(sub(point, flow[index - 1])) : 0], []);

  const along = (point) =>
    flow.slice(0, -1).reduce(
      (best, a, index) => {
        const hit = closestOnSegment(point, a, flow[index + 1]);
        if (hit.distance >= best.distance) return best;
        const direction = sub(flow[index + 1], a);
        const unit = [direction[0] / length(direction), direction[1] / length(direction)];
        return { distance: hit.distance, s: distances[index] + length(sub(hit.at, a)), at: hit.at, unit };
      },
      { distance: Infinity, s: 0, at: [0, 0], unit: [1, 0] },
    );

  const toBank = (point) =>
    banks.reduce(
      (best, line) =>
        line.slice(0, -1).reduce((nearest, a, index) => Math.min(nearest, closestOnSegment(point, a, line[index + 1]).distance), best),
      Infinity,
    );

  return { along, toBank };
};

const bridgeAnchor = (data, name) => {
  const points = data.elements.filter((element) => element.tags?.name === name).flatMap(geometryOf);
  if (!points.length) throw new Error(`No geometry for ${name}`);
  return centroidOf(points);
};

const round = (value) => Math.round(value * 10) / 10;

const layoutCampus = (campus, data, river, anchor) => {
  const origin = river.along(anchor).s;
  return data.elements
    .filter((element) => element.tags?.building && element.tags.building !== "no")
    .flatMap((element) =>
      outerRings(element).map((ring) => ({ ring: simplifyRing(ring, TUNING.simplifyMeters), element })),
    )
    .filter(({ ring }) => ring.length >= 3 && areaOf(ring) >= TUNING.minAreaSquareMeters)
    .flatMap(({ ring, element }) => {
      const tags = element.tags;
      const centroid = centroidOf(ring);
      const spot = river.along(centroid);
      const left = leftOf(spot.unit);
      const side = dot(sub(centroid, spot.at), left) >= 0 ? 1 : -1;
      const local = ring.map((point) => {
        const offset = sub(point, centroid);
        return [dot(offset, spot.unit), dot(offset, left)];
      });
      const innerLateral = side > 0 ? Math.min(...local.map(([, lateral]) => lateral)) : Math.max(...local.map(([, lateral]) => lateral));
      const innermost = local.find(([, lateral]) => lateral === innerLateral);
      const bank = river.toBank([0, 1].map((axis) => centroid[axis] + innermost[0] * spot.unit[axis] + innermost[1] * left[axis]));
      if (bank > TUNING.maxBankDistanceMeters) return [];
      return [
        {
          s: spot.s - origin,
          levels: round(levelsOf(tags)),
          dome: tags["roof:shape"] === "dome",
          osm: `${element.type}/${element.id}`,
          label: tags.name ?? tags["addr:housename"] ?? "",
          ring: local.map(([alongRiver, lateral]) => [
            round(side * (TUNING.riverGapMeters / 2 + bank) + lateral - innerLateral),
            round(spot.s - origin + alongRiver),
          ]),
        },
      ];
    })
    .sort((a, b) => a.s - b.s);
};

const escape = (text) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

const svgOf = (campus, buildings) => {
  const points = buildings.flatMap((building) => building.ring);
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const [minX, maxX] = [Math.min(...xs, -TUNING.riverGapMeters), Math.max(...xs, TUNING.riverGapMeters)];
  const [minY, maxY] = [Math.min(...ys), Math.max(...ys)];
  const pad = 60;
  const box = [minX - pad, minY - pad, maxX - minX + pad * 2, maxY - minY + pad * 2].map(round);
  const half = TUNING.riverGapMeters / 2;
  const paths = buildings.map((building) => {
    const d = `M${building.ring.map(([x, y]) => `${x} ${y}`).join("L")}Z`;
    const attributes = [
      `d="${d}"`,
      `data-levels="${building.levels}"`,
      building.dome ? `data-dome="true"` : "",
      `data-osm="${building.osm}"`,
      building.label ? `data-name="${escape(building.label)}"` : "",
    ].filter(Boolean);
    return `    <path ${attributes.join(" ")} />`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(" ")}" data-campus="${campus.id}" data-name="${campus.name}" data-river-gap="${TUNING.riverGapMeters}">
  <title>${campus.name} campus, straightened along the Charles (meters). Map data © OpenStreetMap contributors, ODbL.</title>
  <g id="guides" fill="none" stroke="#5fb4e6" stroke-width="2">
    <rect x="${-half}" y="${box[1]}" width="${TUNING.riverGapMeters}" height="${box[3]}" fill="#bfe6f7" stroke="none" />
    <path d="M${-half} ${box[1]}V${box[1] + box[3]}M${half} ${box[1]}V${box[1] + box[3]}" />
    <path d="M${-half - 20} 0H${half + 20}" stroke="#2b2745" stroke-width="6" />
    <text x="${half + 30}" y="8" font-size="28" fill="#2b2745" stroke="none">${escape(campus.bridge)}</text>
  </g>
  <g id="buildings" fill="#efe3c6" stroke="#2b2745" stroke-width="1.5" stroke-linejoin="round">
${paths.join("\n")}
  </g>
</svg>
`;
};

const main = async () => {
  const refresh = process.argv.includes("--refresh");
  const riverData = await cached("river", refresh);
  const river = buildRiver(riverData);
  for (const campus of CAMPUSES) {
    const data = await cached(campus.id, refresh);
    const buildings = layoutCampus(campus, data, river, bridgeAnchor(riverData, campus.bridge));
    const file = resolve(HERE, `${campus.id}.svg`);
    await writeFile(file, svgOf(campus, buildings));
    console.log(`${campus.name}: ${buildings.length} buildings -> ${file}`);
  }
};

main();
