// Scatter rules, run by the map compiler (tools/compile.ts): fill a region of a map with
// props at given densities. Seeded, so a map always compiles to the same props.
//
// A rule (maps/scatter.toml) lists items:
//   asset      landscape asset id
//   per_100m2  how many per 100 square metres
//   spacing    for solid props: the least distance to any other solid prop, metres
//   patch      clump into patches about this many metres across (leave out for even cover)
//   on_roads   true to allow it on roads; roads are left clear otherwise
//   water      [low, high]: grow only this far from the waterline, metres, negative in the
//              water (reeds at [-0.8, 0.6], lily pads at [-8, -1.5]). Without it an item
//              keeps to dry ground, clear of the water
//   depth_max  with water: grow only where the water is at most this deep, metres
//
// A rule with edge = true is an edge rule: it covers the banks of the water features that
// name it (a river's or lake's scatter), within EDGE_REACH of their water, on top of
// whatever rule covers that ground. Nothing grows on docks or bridges, nor inside the
// footprint of a structure (keepOut, which grows as structures such as mountains are
// scattered).

import type { Vec2 } from "./iso";
import { type Landscape, baseVariants } from "./landscape";
import { type GameMap, mulberry32, valueNoise } from "./map";
import { NO_ROAD, nearest } from "./mapdata";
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
 *  named place that is the downs or a pine wood with a plant of its own). */
export type ScatterRules = Record<string, { edge?: boolean; base?: string; items: ScatterItem[] }>;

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
    return (out[name] = { edge: r.edge ?? base.edge, items: [...base.items, ...r.items] });
  };
  for (const name of Object.keys(rules)) resolve(name, [name]);
  return { rules: out, errors };
}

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
  seed: number,
  keepClear: Vec2[],
  placed: Placed[],
  edgeRuleAt: (x: number, y: number) => string | null = () => null,
  keepOut: WorldBox[] = [],
): Placed[] {
  const out: Placed[] = [];
  const rng = mulberry32(seed);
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
  const isSolid = (a: (typeof landscape.assets)[string]) =>
    !!(a.meta.collision_radius || a.meta.collision_box || a.meta.structure);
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
  let itemIndex = 0;
  const nearDeck = (x: number, y: number, r: number) =>
    map.onDeck(x, y) || map.onDeck(x + r, y) || map.onDeck(x - r, y) || map.onDeck(x, y + r) || map.onDeck(x, y - r);
  for (const [name, rule] of Object.entries(rules)) {
    const at = rule.edge ? edgeRuleAt : ruleAt;
    for (const item of rule.items) {
      itemIndex++;
      const asset = landscape.assets[item.asset];
      if (!asset || item.per_100m2 <= 0) continue;
      const solid = isSolid(asset);
      // Placed in the default state only (a picked-over plant is the game's to show).
      const base = baseVariants(asset.meta);
      // Grid cells hold about half a prop or fewer on average, so placement stays random.
      const cell = Math.max(0.5, Math.min(4, Math.sqrt(50 / item.per_100m2)));
      const chance = (item.per_100m2 * cell * cell) / 100;
      for (let gy = 0; gy < map.size; gy += cell) {
        for (let gx = 0; gx < map.size; gx += cell) {
          const x = gx + rng() * cell;
          const y = gy + rng() * cell;
          const pick = rng();
          const variant = base[Math.floor(rng() * base.length)];
          let p = chance;
          if (item.patch) p *= 2.2 * valueNoise(x / item.patch, y / item.patch, seed + itemIndex * 17) ** 2;
          if (pick >= p || at(x, y) !== name) continue;
          const water = map.waterAt(x, y);
          if (item.water) {
            if (water < item.water[0] || water > item.water[1]) continue;
            if (item.depth_max !== undefined && map.depthAt(x, y) > item.depth_max) continue;
          } else if (water < (solid ? 1.6 : 0.9)) continue;
          if (nearDeck(x, y, asset.meta.decor ? 0.2 : 0.8)) continue;
          const foot = footprintBox(asset, asset.meta.variants[variant], { x, y });
          if (foot ? !keepOut.every((b) => foot.x1 < b.x0 || foot.x0 > b.x1 || foot.y1 < b.y0 || foot.y0 > b.y1) : !kept(x, y, 0.4)) continue;
          if (!item.on_roads && nearest(f.road, f.n, x, y) !== NO_ROAD) continue;
          // A structure (a mountain) keeps its whole footprint off the roads: a road through a
          // range is its pass.
          if (foot && !item.on_roads && onRoad(foot)) continue;
          if (solid) {
            if (keepClear.some((k) => Math.hypot(k.x - x, k.y - y) < 5)) continue;
            if (!roomy(x, y, item.spacing ?? 1.5)) continue;
            const along = spine(asset, variant, x, y);
            if (!along.every((q) => roomy(q.x, q.y, SPINE_GAP) && !keepClear.some((k) => Math.hypot(k.x - q.x, k.y - q.y) < 5))) continue;
            if (!along.every((q) => map.waterAt(q.x, q.y) >= 1.6 && nearest(f.road, f.n, q.x, q.y) === NO_ROAD && kept(q.x, q.y, 0.4))) continue;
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
