// Scatter rules, run by the map compiler (tools/compile.ts) when it is asked to grow something (what
// grew before is pinned in maps/plants/, and only checked: inTheWay). They fill a region of a map with
// props at given densities. Each item is placed on a grid of cells laid over the whole world,
// each cell's draws hashed from its world position, so a map always compiles to the same props
// and neighbours share one pattern: a cell is filled by the map its point falls in (half-open,
// [0, size)), so no strip along a seam is filled twice or left empty.
//
// A rule (maps/scatter.toml) lists items:
//   asset      landscape asset id
//   per_100m2  how many per 100 square metres
//   spacing    for solid props: the least distance to any other solid prop, metres
//   patch      clump into patches about this many metres across (leave out for even cover)
//   on_roads   true to allow it on roads; roads are left clear otherwise: by ROAD_CLEAR past
//              a solid prop's trunk or stone (its collision radius, a log's half-width), or
//              by SPREAD_CLEAR of a standing tree's or bush's spread if that is more (a young
//              pine's foliage reaches the ground); by PLANT_CLEAR for anything else. So
//              nothing stands on a narrow path
//   water      [low, high]: grow only this far from the waterline, metres, negative in the
//              water (reeds at [-0.8, 0.6], lily pads at [-8, -1.5]). Without it an item
//              keeps to dry ground, clear of the water
//   depth_max  with water: grow only where the water is at most this deep, metres
//
// A rule with edge = true is an edge rule: it covers the banks of the water features that
// name it (a river's or lake's scatter), within EDGE_REACH of their water, on top of
// whatever rule covers that ground. A rule with overlay = true grows only where overlayAt
// names it (round a rockfall), on top of whatever rule covers that ground too, each item's
// density scaled by how thick the overlay lies there (0 to 1). Nothing grows on docks or bridges, nor inside the
// footprint of a structure (keepOut, which grows as structures such as mountains are
// scattered).

import { PIXELS_PER_METER, type Vec2 } from "./iso";
import { type Landscape, baseVariants } from "./landscape";
import { type GameMap, valueNoise } from "./map";
import { NO_ROAD, type Pt, WORLD_SEED, nearest } from "./mapdata";
import { hash2 } from "./noise";
import { type WorldBox, footprintBox, yawOffset } from "./props";

export interface ScatterItem {
  asset: string;
  per_100m2: number;
  spacing?: number;
  patch?: number;
  on_roads?: boolean;
  water?: [number, number];
  depth_max?: number;
}

/** A rule may name a `base` rule: it grows everything the base does, then its own items (a
 *  named place that is the downs or a pine wood with a plant of its own). `seed` names the rule
 *  whose places its items fall in (its own if left out): a rule with its base's seed grows the
 *  base's things exactly where the base would, so ground laid out already doesn't change. */
export type ScatterRules = Record<string, { edge?: boolean; overlay?: boolean; base?: string; seed?: string; items: ScatterItem[] }>;

/** The rules with every `base` folded in: base items first, then the rule's own. */
export function resolveRules(rules: ScatterRules): { rules: ScatterRules; errors: string[] } {
  const out: ScatterRules = {};
  const errors: string[] = [];
  const resolve = (name: string, seen: string[]): ScatterRules[string] => {
    if (out[name]) return out[name];
    const r = rules[name];
    if (!r.base) return (out[name] = r);
    if (!rules[r.base] || seen.includes(r.base)) {
      errors.push(`scatter rule ${name}: ${rules[r.base] ? "base loops back" : "unknown base"} ${JSON.stringify(r.base)}`);
      return (out[name] = { ...r, base: undefined });
    }
    const base = resolve(r.base, [...seen, name]);
    return (out[name] = { edge: r.edge ?? base.edge, overlay: r.overlay ?? base.overlay, seed: r.seed, items: [...base.items, ...r.items] });
  };
  for (const name of Object.keys(rules)) resolve(name, [name]);
  return { rules: out, errors };
}

/** How far past its collision a solid prop (a tree, a boulder, a log) keeps from a road's
 *  edge, and how far anything else does from it, metres. */
const ROAD_CLEAR = 0.8;
const PLANT_CLEAR = 0.3;
const SPREAD_CLEAR = 1;

/** How far other solid props keep from each point down a fallen tree's length, metres. */
const SPINE_GAP = 1.4;

/** How far from its water an edge rule reaches, metres. */
export const EDGE_REACH = 6;

export interface Placed {
  asset: string;
  variant: number;
  x: number;
  y: number;
}

const isSolid = (a: Landscape["assets"][string]) => !!(a.meta.collision_radius || a.meta.collision_box || a.meta.structure);

/** What a map has near a point that nothing should grow on. */
function siting(map: GameMap) {
  const f = map.fields;
  // Is there road within r of (x, y)? The centre and a ring of points at r and r / 2.
  const nearRoad = (x: number, y: number, r: number) => {
    if (nearest(f.road, f.n, x, y) !== NO_ROAD) return true;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      for (const d of [r, r / 2]) if (nearest(f.road, f.n, x + Math.cos(a) * d, y + Math.sin(a) * d) !== NO_ROAD) return true;
    }
    return false;
  };
  const nearDeck = (x: number, y: number, r: number) =>
    map.onDeck(x, y) || map.onDeck(x + r, y) || map.onDeck(x - r, y) || map.onDeck(x, y + r) || map.onDeck(x, y - r);
  return { nearRoad, nearDeck };
}

/** Why a pinned plant can't stay where it is, now that the map round it has changed, or null: on a
 *  road, a deck or a building, or in water (or out of it) where none of its rules would grow it.
 *  Looser than the rules' own clearances, so one moved a little by hand is left in peace. */
export function inTheWay(map: GameMap, landscape: Landscape, rules: ScatterRules, keepOut: WorldBox[]): (p: Placed) => string | null {
  const { nearRoad, nearDeck } = siting(map);
  const items = new Map<string, ScatterItem[]>();
  for (const r of Object.values(rules)) for (const i of r.items) items.set(i.asset, [...(items.get(i.asset) ?? []), i]);
  return (p) => {
    const asset = landscape.assets[p.asset];
    const its = items.get(p.asset) ?? [];
    const foot = footprintBox(asset, asset.meta.variants[p.variant], p) ?? { x0: p.x, y0: p.y, x1: p.x, y1: p.y };
    if (keepOut.some((b) => foot.x1 > b.x0 && foot.x0 < b.x1 && foot.y1 > b.y0 && foot.y0 < b.y1)) return "in a building";
    if (nearDeck(p.x, p.y, 0)) return "on a deck";
    if (!its.some((i) => i.on_roads) && nearRoad(p.x, p.y, asset.meta.collision_radius ?? 0)) return "on a road";
    const water = map.waterAt(p.x, p.y);
    const wet = its.flatMap((i) => (i.water ? [i.water] : []));
    const dry = wet.length < its.length || !its.length;
    if (water < 0 && !wet.some((w) => water >= w[0] - 0.5)) return "in water";
    if (!dry && !wet.some((w) => water <= w[1] + 0.5)) return "out of the water";
    return null;
  };
}

/**
 * Runs every rule over the part of the map where ruleAt names it (edgeRuleAt for edge
 * rules). Solid props keep clear of each other (spacing), of props already placed by hand,
 * and of the `keepClear` points (start, spawns, exits).
 */
export function scatter(
  map: GameMap,
  landscape: Landscape,
  rules: ScatterRules,
  ruleAt: (x: number, y: number) => string | null,
  origin: Pt,
  keepClear: Vec2[],
  placed: Placed[],
  edgeRuleAt: (x: number, y: number) => string | null = () => null,
  keepOut: WorldBox[] = [],
  overlayAt: (x: number, y: number) => { rule: string; k: number } | null = () => null,
  /** Another draw of the same rules (0: the world's own). */
  draw = 0,
): Placed[] {
  const out: Placed[] = [];
  const [ox, oy] = origin;
  const f = map.fields;
  // Solid props by 4 m cell, for spacing checks.
  const solids = new Map<number, Vec2[]>();
  const cellKey = (x: number, y: number) => Math.floor(y / 4) * 4096 + Math.floor(x / 4);
  const addSolid = (x: number, y: number) => {
    const key = cellKey(x, y);
    if (!solids.has(key)) solids.set(key, []);
    solids.get(key)!.push({ x, y });
  };
  const roomy = (x: number, y: number, gap: number) => {
    const reach = Math.ceil(gap / 4);
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        for (const s of solids.get(cellKey(x + dx * 4, y + dy * 4)) ?? []) {
          if (Math.hypot(s.x - x, s.y - y) < gap) return false;
        }
      }
    }
    return true;
  };
  // A long solid prop (a fallen tree) keeps clear along its whole length, not just at its
  // centre: points a metre apart down its box's long axis, each SPINE_GAP from other solids.
  const spine = (a: (typeof landscape.assets)[string], variant: number, x: number, y: number): Vec2[] => {
    const box = a.meta.collision_box;
    if (!box || box[0] <= 2.5) return [];
    const yaw = a.meta.variants[variant].yaw;
    const out: Vec2[] = [];
    const steps = Math.floor(box[0] / 2);
    for (let k = -steps; k <= steps; k++) {
      if (k === 0) continue;
      const o = yawOffset(k, 0, yaw);
      out.push({ x: x + o.x, y: y + o.y });
    }
    return out;
  };
  for (const p of placed) {
    const a = landscape.assets[p.asset];
    if (a && isSolid(a)) addSolid(p.x, p.y);
  }
  const kept = (x: number, y: number, pad: number) =>
    !keepOut.some((b) => x > b.x0 - pad && x < b.x1 + pad && y > b.y0 - pad && y < b.y1 + pad);

  const onRoad = (b: WorldBox) => {
    for (let y = b.y0; y <= b.y1; y += 1) {
      for (let x = b.x0; x <= b.x1; x += 1) if (nearest(f.road, f.n, x, y) !== NO_ROAD) return true;
    }
    return false;
  };
  const { nearRoad, nearDeck } = siting(map);
  for (const [name, rule] of Object.entries(rules)) {
    const at = rule.overlay ? (x: number, y: number) => overlayAt(x, y)?.rule ?? null : rule.edge ? edgeRuleAt : ruleAt;
    for (const item of rule.items) {
      const key = itemKey(`${rule.seed ?? name}/${item.asset}${draw ? `#${draw}` : ""}`);
      const asset = landscape.assets[item.asset];
      if (!asset || item.per_100m2 <= 0) continue;
      const solid = isSolid(asset);
      // How far it keeps from roads (see ROAD_CLEAR): a log by its half-width down its length.
      const box = asset.meta.collision_box;
      const roadGap = item.on_roads ? 0
        : solid ? (asset.meta.collision_radius ?? (box ? box[1] / 2 : 0.3)) + ROAD_CLEAR : PLANT_CLEAR;
      // Placed in the default state only (a picked-over plant is the game's to show).
      const base = baseVariants(asset.meta);
      // Grid cells hold about half a prop or fewer on average, so placement stays random.
      const cell = Math.max(0.5, Math.min(4, Math.sqrt(50 / item.per_100m2)));
      const chance = (item.per_100m2 * cell * cell) / 100;
      // The world's cells over this map, a cell's point in it if it falls in [0, size).
      for (let cy = Math.floor(oy / cell); cy * cell < oy + map.size; cy++) {
        for (let cx = Math.floor(ox / cell); cx * cell < ox + map.size; cx++) {
          const x = (cx + hash2(cx, cy, key)) * cell - ox;
          const y = (cy + hash2(cx, cy, key + 1)) * cell - oy;
          if (x < 0 || y < 0 || x >= map.size || y >= map.size) continue;
          const pick = hash2(cx, cy, key + 2);
          const variant = base[Math.floor(hash2(cx, cy, key + 3) * base.length)];
          let p = chance;
          if (item.patch) p *= 2.2 * valueNoise((x + ox) / item.patch, (y + oy) / item.patch, key + 4) ** 2;
          if (rule.overlay) p *= overlayAt(x, y)?.k ?? 0;
          if (pick >= p || at(x, y) !== name) continue;
          const water = map.waterAt(x, y);
          if (item.water) {
            if (water < item.water[0] || water > item.water[1]) continue;
            if (item.depth_max !== undefined && map.depthAt(x, y) > item.depth_max) continue;
          } else if (water < (solid ? 1.6 : 0.9)) continue;
          if (nearDeck(x, y, asset.meta.decor ? 0.2 : 0.8)) continue;
          const foot = footprintBox(asset, asset.meta.variants[variant], { x, y });
          if (foot ? !keepOut.every((b) => foot.x1 < b.x0 || foot.x0 > b.x1 || foot.y1 < b.y0 || foot.y0 > b.y1) : !kept(x, y, 0.4)) continue;
          // A standing tree or bush: its spread too (half its picture's width, in metres).
          const spread = solid && !box && !asset.meta.structure ? (SPREAD_CLEAR * asset.meta.variants[variant].w) / 2 / PIXELS_PER_METER : 0;
          if (!item.on_roads && nearRoad(x, y, Math.max(roadGap, spread))) continue;
          // A structure (a mountain) keeps its whole footprint off the roads: a road through a
          // range is its pass.
          if (foot && !item.on_roads && onRoad(foot)) continue;
          if (solid) {
            // Its collision stays inside this map, so nothing it blocks reaches over a seam.
            const r = asset.meta.collision_radius ?? 0;
            if (foot ? foot.x0 < 0 || foot.y0 < 0 || foot.x1 > map.size || foot.y1 > map.size
              : x < r || y < r || x > map.size - r || y > map.size - r) continue;
            // A log: its turned box's corners.
            if (box && !foot) {
              const yaw = asset.meta.variants[variant].yaw;
              const out = [[1, 1], [1, -1], [-1, 1], [-1, -1]].some(([u, v]) => {
                const o = yawOffset((u * box[0]) / 2, (v * box[1]) / 2, yaw);
                return x + o.x < 0 || y + o.y < 0 || x + o.x > map.size || y + o.y > map.size;
              });
              if (out) continue;
            }
            if (keepClear.some((k) => Math.hypot(k.x - x, k.y - y) < 5)) continue;
            if (!roomy(x, y, item.spacing ?? 1.5)) continue;
            const along = spine(asset, variant, x, y);
            if (!along.every((q) => roomy(q.x, q.y, SPINE_GAP) && !keepClear.some((k) => Math.hypot(k.x - q.x, k.y - q.y) < 5))) continue;
            if (!along.every((q) => q.x >= 0.5 && q.y >= 0.5 && q.x <= map.size - 0.5 && q.y <= map.size - 0.5)) continue;
            if (!along.every((q) => map.waterAt(q.x, q.y) >= 1.6 && (item.on_roads || !nearRoad(q.x, q.y, roadGap)) && kept(q.x, q.y, 0.4))) continue;
            addSolid(x, y);
            for (const q of along) addSolid(q.x, q.y);
          }
          if (foot) keepOut.push(foot);
          out.push({ asset: item.asset, variant, x, y });
        }
      }
    }
  }
  return out;
}

/** A whole-number seed for one scatter item, from its rule and asset (so it is the same in
 *  every map), mixed with the world seed. */
function itemKey(name: string): number {
  let h = 2166136261 ^ WORLD_SEED;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  return h & 0x3fffffff;
}
