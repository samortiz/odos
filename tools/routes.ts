// The trade routes, for prices that differ from place to place (src/market.ts): written by the map
// compiler (tools/compile.ts) into src/data/trade_routes.ts.
//
// Every trading place (each town, and each shop-keeper out in the country) is found in the world, and
// the cost of the way between each two, and from each to every outdoor map, is measured on a grid over
// the island: metres along the roads, ROUTE.offRoad times that off them, and each stretch dearer for
// the hostile creatures spawned near it (data/market.ts, ROUTE). It also counts, for every item the
// ground gives, how much of it each outdoor map gives: plants by their parts, trees by their wood,
// waters by their fish, creatures by their meat, hides and loot.

import { DEFS } from "../src/data/creatures";
import { FISH } from "../src/data/fish";
import { ROUTE } from "../src/data/market";
import { PLANTS, WOOD } from "../src/data/plants";
import { TOWNS } from "../src/data/towns";
import { COUNTRYFOLK } from "../src/people";
import { ITEMS, type Waters } from "../src/rpg";
import { stopsOf } from "../src/schedule";

type Pt = [number, number];
const SIZE = 160;

/** What the routes need of a compiled outdoor map. */
export interface RouteMap {
  id: string;
  origin: Pt;
  roads: { points: Pt[] }[];
  spawns: { kind: string; count?: number; at: Pt }[];
  spots: Record<string, Pt>;
  doors: { x: number; y: number; to: string }[];
  rivers: { fish?: Waters }[];
  lakes: { fish?: Waters }[];
  swamps: { fish?: Waters }[];
  edges: Record<string, { border?: string }>;
  /** How many of each prop (by its landscape name) the map places. */
  props: Map<string, number>;
  /** Can one walk at this point of the map (its own metres)? Left out: anywhere. */
  walk?: (x: number, y: number) => boolean;
}

/** How dangerous a creature makes the way near it: its XP, if it attacks travellers. */
function threat(kind: string): number {
  const d = DEFS[kind as keyof typeof DEFS] as { xp?: number; animal?: unknown; strikes?: number; aggroRadius?: number } | undefined;
  if (!d?.xp) return 0;
  return d.aggroRadius || d.strikes ? d.xp : 0;
}

/** The trading places and where each is: the towns at their names on the map, the country's
 *  shop-keepers at the first stop of their day out of doors. */
function places(maps: Map<string, RouteMap>, labels: { name: string; at: Pt }[], warnings: string[]): Map<string, Pt> {
  const out = new Map<string, Pt>();
  for (const [id, t] of Object.entries(TOWNS)) {
    const l = labels.find((x) => x.name === t.name);
    const m = maps.get(t.map);
    if (l) out.set(id, l.at);
    else if (m) out.set(id, [m.origin[0] + SIZE / 2, m.origin[1] + SIZE / 2]);
    else warnings.push(`trade routes: town ${id} has no label and no map`);
  }
  for (const [id, p] of Object.entries(COUNTRYFOLK)) {
    if (!p.shop) continue;
    let at: Pt | undefined;
    for (const s of stopsOf(p)) {
      const [map, spot] = s.at.split("/");
      const m = maps.get(map);
      const pos = m?.spots[spot];
      if (m && pos) { at = [m.origin[0] + pos[0], m.origin[1] + pos[1]]; break; }
    }
    // Indoors all day: at the door out of doors into the house.
    for (const s of stopsOf(p)) {
      if (at) break;
      const inside = s.at.split("/")[0];
      for (const m of maps.values()) {
        const d = m.doors.find((x) => x.to === inside);
        if (d) { at = [m.origin[0] + d.x, m.origin[1] + d.y]; break; }
      }
    }
    if (at) out.set(id, at);
    else warnings.push(`trade routes: ${id} keeps a shop but is never out of doors`);
  }
  return out;
}

/** src/data/trade_routes.ts. */
export function tradeRoutesFile(list: RouteMap[], labels: { name: string; at: Pt }[], warnings: string[]): string {
  const maps = new Map(list.map((m) => [m.id, m]));
  const cell = ROUTE.cell;
  const x0 = Math.min(...list.map((m) => m.origin[0])), y0 = Math.min(...list.map((m) => m.origin[1]));
  const W = Math.ceil((Math.max(...list.map((m) => m.origin[0])) + SIZE - x0) / cell);
  const H = Math.ceil((Math.max(...list.map((m) => m.origin[1])) + SIZE - y0) / cell);
  const idx = (cx: number, cy: number) => cy * W + cx;
  const cellOf = (p: Pt): [number, number] => [Math.floor((p[0] - x0) / cell), Math.floor((p[1] - y0) / cell)];
  const inside = new Uint8Array(W * H);
  const road = new Uint8Array(W * H);
  const danger = new Float32Array(W * H);

  /** Calls `f` for every cell whose middle is within `r` of segment a-b. */
  const near = (a: Pt, b: Pt, r: number, f: (i: number) => void) => {
    const [ax, ay] = cellOf([Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r]);
    const [bx, by] = cellOf([Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r]);
    const dx = b[0] - a[0], dy = b[1] - a[1], len2 = dx * dx + dy * dy;
    for (let cy = Math.max(0, ay); cy <= Math.min(H - 1, by); cy++) {
      for (let cx = Math.max(0, ax); cx <= Math.min(W - 1, bx); cx++) {
        const px = x0 + (cx + 0.5) * cell, py = y0 + (cy + 0.5) * cell;
        const t = len2 ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / len2)) : 0;
        const ex = a[0] + t * dx - px, ey = a[1] + t * dy - py;
        if (ex * ex + ey * ey <= r * r) f(idx(cx, cy));
      }
    }
  };

  // A cell is open if any of a few points in it can be walked (water, mountains and the bands of
  // woods and rock between maps can't), or a road runs through it.
  for (const m of list) {
    const [ax, ay] = cellOf(m.origin);
    for (let cy = ay; cy < ay + SIZE / cell && cy < H; cy++) for (let cx = ax; cx < ax + SIZE / cell && cx < W; cx++) {
      let open = !m.walk;
      for (let k = 0; !open && k < 9; k++) {
        const x = x0 + (cx + (0.5 + (k % 3)) / 3) * cell - m.origin[0], y = y0 + (cy + (0.5 + Math.floor(k / 3)) / 3) * cell - m.origin[1];
        open = m.walk!(x, y);
      }
      if (open) inside[idx(cx, cy)] = 1;
    }
  }
  for (const m of list) {
    const w = (p: Pt): Pt => [m.origin[0] + p[0], m.origin[1] + p[1]];
    for (const r of m.roads) for (let i = 1; i < r.points.length; i++) near(w(r.points[i - 1]), w(r.points[i]), ROUTE.road, (j) => (road[j] = inside[j] = 1));
    for (const s of m.spawns) {
      const t = threat(s.kind) * (s.count ?? 1);
      if (t > 0) near(w(s.at), w(s.at), ROUTE.near, (j) => (danger[j] += t));
    }
  }
  const step = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    step[i] = inside[i] ? cell * (road[i] ? 1 : ROUTE.offRoad) * (1 + Math.min(ROUTE.most, danger[i] / ROUTE.threat)) : Infinity;
  }

  /** The cost from a point to every cell (Dijkstra over the grid, eight ways). */
  const costsFrom = (p: Pt): Float64Array => {
    const dist = new Float64Array(W * H).fill(Infinity);
    let [sx, sy] = cellOf(p);
    sx = Math.max(0, Math.min(W - 1, sx)); sy = Math.max(0, Math.min(H - 1, sy));
    const heap: [number, number][] = [];
    const push = (d: number, i: number) => {
      heap.push([d, i]);
      for (let k = heap.length - 1; k > 0;) {
        const up = (k - 1) >> 1;
        if (heap[up][0] <= heap[k][0]) break;
        [heap[up], heap[k]] = [heap[k], heap[up]];
        k = up;
      }
    };
    const pop = (): [number, number] => {
      const top = heap[0], last = heap.pop()!;
      if (heap.length) {
        heap[0] = last;
        for (let k = 0; ;) {
          const l = 2 * k + 1, r = l + 1;
          let s = k;
          if (l < heap.length && heap[l][0] < heap[s][0]) s = l;
          if (r < heap.length && heap[r][0] < heap[s][0]) s = r;
          if (s === k) break;
          [heap[s], heap[k]] = [heap[k], heap[s]];
          k = s;
        }
      }
      return top;
    };
    const start = idx(sx, sy);
    dist[start] = 0;
    push(0, start);
    while (heap.length) {
      const [d, i] = pop();
      if (d > dist[i]) continue;
      const cx = i % W, cy = (i - cx) / W;
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        if (!ox && !oy) continue;
        const nx = cx + ox, ny = cy + oy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const j = idx(nx, ny);
        if (step[j] === Infinity) continue;
        const nd = d + ((step[i] === Infinity ? step[j] : step[i]) + step[j]) / 2 * (ox && oy ? Math.SQRT2 : 1);
        if (nd < dist[j]) { dist[j] = nd; push(nd, j); }
      }
    }
    return dist;
  };

  const at = places(maps, labels, warnings);
  const ids = [...at.keys()];
  const costs = new Map(ids.map((id) => [id, costsFrom(at.get(id)!)]));
  const round = (n: number) => (Number.isFinite(n) ? Math.round(n) : 99999);
  const routes: Record<string, Record<string, number>> = {};
  const toMaps: Record<string, Record<string, number>> = {};
  for (const a of ids) {
    const c = costs.get(a)!;
    routes[a] = Object.fromEntries(ids.map((b) => { const [bx, by] = cellOf(at.get(b)!); return [b, round(c[idx(bx, by)])]; }));
    toMaps[a] = Object.fromEntries(list.map((m) => {
      // The cheapest way into the map's middle half: near enough to where its goods are.
      const [ax, ay] = cellOf([m.origin[0] + SIZE / 4, m.origin[1] + SIZE / 4]);
      let best = Infinity;
      for (let cy = ay; cy < ay + SIZE / 2 / cell; cy++) for (let cx = ax; cx < ax + SIZE / 2 / cell; cx++) {
        if (cx >= 0 && cy >= 0 && cx < W && cy < H) best = Math.min(best, c[idx(cx, cy)]);
      }
      return [m.id, round(best)];
    }));
  }

  // What the ground gives, by map.
  const wild = new Map<string, Map<string, number>>();
  const give = (item: string, map: string, n: number) => {
    if (!(item in ITEMS) || n <= 0) return;
    const byMap = wild.get(item) ?? new Map<string, number>();
    wild.set(item, byMap);
    byMap.set(map, (byMap.get(map) ?? 0) + n);
  };
  for (const m of list) {
    for (const [name, n] of m.props) {
      const p = PLANTS[name];
      if (p) {
        const total = p.parts.reduce((s, q) => s + q.w, 0);
        for (const q of p.parts) give(q.item, m.id, (n * q.w) / total);
      }
      const w = WOOD[name];
      if (w) {
        give("firewood", m.id, n);
        if (w.timber) give("sound_timber", m.id, n);
        if (w.yew) give("yew_stave", m.id, n);
      }
    }
    const waters = new Map<Waters, number>();
    for (const w of [...m.rivers, ...m.lakes, ...m.swamps]) if (w.fish) waters.set(w.fish, (waters.get(w.fish) ?? 0) + 1);
    for (const e of Object.values(m.edges)) if (e.border === "sea") waters.set("sea", (waters.get("sea") ?? 0) + 1);
    for (const f of FISH) {
      let n = 0;
      for (const [k, c] of waters) n += (f.where[k] ?? 0) * c;
      give(f.id, m.id, n);
    }
    for (const s of m.spawns) {
      const d = DEFS[s.kind as keyof typeof DEFS];
      if (!d) continue;
      const n = s.count ?? 1;
      if (d.carcass?.meat) give(d.carcass.meat[0], m.id, n * d.carcass.meat[1]);
      if (d.carcass?.hide) give(d.carcass.hide, m.id, n);
      for (const [id, chance] of d.loot?.items ?? []) give(id, m.id, n * chance);
    }
  }
  const shares: Record<string, Record<string, number>> = {};
  for (const item of [...wild.keys()].sort()) {
    const byMap = wild.get(item)!;
    const total = [...byMap.values()].reduce((a, b) => a + b, 0);
    const kept = [...byMap].map(([m, n]) => [m, Math.round((1000 * n) / total) / 1000] as const).filter(([, s]) => s >= 0.002);
    if (kept.length) shares[item] = Object.fromEntries(kept.sort((a, b) => (a[0] < b[0] ? -1 : 1)));
  }

  const json = (o: unknown) => JSON.stringify(o);
  const rows = (o: Record<string, unknown>) => Object.entries(o).map(([k, v]) => `  ${json(k)}: ${json(v)},\n`).join("");
  return `// Written by the map compiler (npm run maps, tools/routes.ts): the trade routes, for prices that differ
// from place to place (market.ts; how they are measured: ROUTE in data/market.ts). Don't edit by hand.

/** The cost of the way between each two trading places (towns, and shop-keepers in the country), in
 *  danger-weighted metres of road. */
export const ROUTES: Record<string, Record<string, number>> = {
${rows(routes)}};

/** The cost of the way from each trading place into each outdoor map. */
export const TO_MAPS: Record<string, Record<string, number>> = {
${rows(toMaps)}};

/** For each item the ground gives (plants, trees, waters, creatures), the share of it each outdoor map
 *  gives. */
export const WILD: Record<string, Record<string, number>> = {
${rows(shares)}};
`;
}
