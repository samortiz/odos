// The sewers' floors, tested and reported (npm run sewers): the game's own generator (src/sewers.ts), each
// floor walked with the game's own map (GameMap, placeProps), so what is checked is what is played.

import { DEFS } from "../src/data/creatures";
import { DEPTH, THEMES } from "../src/data/sewers";
import { CHEST_LOOT } from "../src/data/chests";
import type { CharacterDef } from "../src/defs";
import type { Landscape, LandscapeAssetMeta } from "../src/landscape";
import { GameMap } from "../src/map";
import { type CompiledMap, type Pt, buildFields } from "../src/mapdata";
import { placeProps } from "../src/props";
import { ITEMS } from "../src/rpg";
import { generate, isBossLevel, sewerKit, strength, themeOf } from "../src/sewers";
import { treasureOf } from "../src/treasure";

const defs = DEFS as Record<string, CharacterDef>;

/** What a floor is, in numbers, and what is wrong with it. */
export interface FloorReport {
  seed: number;
  level: number;
  errors: string[];
  themes: string[];
  spaces: string;
  passages: string;
  size: number;
  toDown: number;
  toWell: number;
  foes: number;
  kinds: string[];
  /** All the foes' HP, and the damage they would do in a second between them. */
  hp: number;
  dps: number;
  xp: number;
  chests: number;
  /** What the chests hold, in copper, and how many healing potions and meals are in them. */
  worth: number;
  supplies: number;
  tries: number;
  plain: boolean;
  ms: number;
  plan?: Uint8Array;
}

export type Metas = Record<string, LandscapeAssetMeta>;

/** Food, and potions of any kind. */
const isSupply = (id: string) => !!ITEMS[id]?.heal || /potion|antidote|bandage/.test(id) && !id.startsWith("recipe_");

export function testFloor(seed: number, level: number, metas: Metas, opts: { draw?: number; quick?: boolean } = {}): FloorReport {
  const landscape = { assets: Object.fromEntries(Object.entries(metas).map(([id, meta]) => [id, { id, meta }])), ground: null, shadowOpacity: 0 } as unknown as Landscape;
  const kit = sewerKit(landscape.assets);
  const t0 = performance.now();
  const data = generate(seed, level, kit);
  const ms = performance.now() - t0;
  const errors: string[] = [];
  if (JSON.stringify(data) !== JSON.stringify(generate(seed, level, kit))) errors.push("made twice, it differs");
  // Painted props by their plain ids: the paint is the browser's to do.
  const plainData = { ...data, propAssets: data.propAssets.map((a) => a.split("?")[0]) };
  const map = new GameMap(data, buildFields(data));
  const ground = { map, origin: { x: 0, y: 0 } };
  const props = placeProps(ground, landscape, plainData);
  const f = data.sewer!;
  errors.push(...rules(data, map, props.map((p) => ({ id: p.id, name: p.asset.meta.name, blockers: p.blockers ?? [] }))));

  // ---- what is on it
  const k = strength(level);
  let [foes, hp, dps, xp] = [0, 0, 0, 0];
  for (const s of data.spawns) {
    const d = defs[s.kind];
    if (!d) {
      errors.push(`no creature ${s.kind}`);
      continue;
    }
    foes += s.count;
    hp += s.count * d.maxHp * k.hp;
    dps += (s.count * ((d.attack.damage[0] + d.attack.damage[1]) / 2) * k.damage) / (d.attack.cooldown + 0.6);
    xp += s.count * d.xp * k.xp;
  }
  let [worth, supplies, chests] = [0, 0, 0];
  for (const n of data.named) {
    if (!n.loot) continue;
    chests++;
    if (!CHEST_LOOT[n.loot]) {
      errors.push(`no tier of treasure ${n.loot}`);
      continue;
    }
    const t = treasureOf(n.loot, `${data.id}/${n.id}`);
    worth += t.coins + t.items.reduce((sum, [id, q]) => sum + (ITEMS[id]?.value ?? 0) * (q ?? 1), 0);
    supplies += t.items.reduce((sum, [id, q]) => sum + (isSupply(id) ? (q ?? 1) : 0), 0);
  }
  return {
    seed, level, errors, themes: f.themes, spaces: f.spaces, passages: f.passages, size: data.size, toDown: f.toDown, toWell: f.toWell, foes,
    kinds: [...new Set(data.spawns.map((s) => s.kind))], hp, dps, xp, chests, worth, supplies, tries: f.tries, plain: f.plain, ms,
    ...(opts.draw ? { plan: drawPlan(data, map, opts.draw) } : {}),
  };
}

/** The rules every floor keeps (docs/architecture.md, Sewers), asked of the game's own map. */
function rules(data: CompiledMap, map: GameMap, props: { id?: string; name: string; blockers: ReturnType<GameMap["addBox"]>[] }[]): string[] {
  const errors: string[] = [];
  const f = data.sewer!;
  // Doors open, as a player opens them: their blockers go.
  const doors = props.filter((p) => p.id?.startsWith("sewer_door"));
  for (const d of doors) for (const b of d.blockers) map.removeBlocker(b);
  const start = { x: data.start[0], y: data.start[1] };
  if (!map.isClear(start.x, start.y, 0.4)) errors.push("the arrival is not clear");
  // Everywhere a body can get to on a lattice of half metres, narrow (as the player) and as wide as the narrowest way.
  // Stops as soon as everywhere asked about is reached; gives the names of those that never were.
  const flood = (r: number, to: [string, Pt, number][], bar?: (x: number, y: number) => boolean): string[] => {
    const m = data.size * 2 + 1;
    const seen = new Uint8Array(m * m);
    // Each target's lattice points, and who waits on each.
    const waiting = new Map<number, number[]>();
    to.forEach(([, p, reach], q) => {
      const c = Math.ceil(reach * 2);
      for (let j = Math.round(p[1] * 2) - c; j <= Math.round(p[1] * 2) + c; j++) {
        for (let i = Math.round(p[0] * 2) - c; i <= Math.round(p[0] * 2) + c; i++) {
          if (Math.hypot(i / 2 - p[0], j / 2 - p[1]) <= reach) waiting.set(j * m + i, [...(waiting.get(j * m + i) ?? []), q]);
        }
      }
    });
    const left = new Set(to.map((_, q) => q));
    const ok = (i: number, j: number) => i >= 0 && j >= 0 && i < m && j < m && !(bar && bar(i / 2, j / 2)) && map.isClear(i / 2, j / 2, r);
    const queue = [Math.round(start.y * 2) * m + Math.round(start.x * 2)];
    seen[queue[0]] = 1;
    for (let at = 0; at < queue.length && left.size; at++) {
      const k = queue[at];
      for (const q of waiting.get(k) ?? []) left.delete(q);
      const [i, j] = [k % m, Math.floor(k / m)];
      for (const [u, v] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) if (!seen[v * m + u] && ok(u, v)) seen[v * m + u] = 1, queue.push(v * m + u);
    }
    return [...left].map((q) => to[q][0]);
  };
  // 0.79: the walls stand a hair over the edge of the floor.
  const targets: [string, Pt, number][] = [["way down", f.down, 1.9], ["well", f.well, 1.9]];
  for (const n of data.named) if (n.loot || n.sign) targets.push([n.id, data.spots[n.id], 1.9]);
  for (const name of flood(0.79, targets)) errors.push(`${name} can't be reached by a way 1.6 m wide`);
  // The last step on to a way off, and the path a player walks to it.
  const ways: [string, Pt, number][] = [["way down", f.down, 0.7], ["well", f.well, 0.7]];
  for (const name of flood(0.4, ways)) errors.push(`${name}'s door point can't be stood on`);
  for (const [name, p] of ways) if (!map.findPath(start, map.nearestClear({ x: p[0], y: p[1] }, 0.3), 0.3)) errors.push(`no path to the ${name}`);
  // Nobody within twelve metres of the arrival, wherever in its spread it is put; and everyone stands on the floor.
  for (const s of data.spawns) {
    if (Math.hypot(s.at[0] - start.x, s.at[1] - start.y) - s.spread < DEPTH.clear) errors.push(`${s.kind} within ${DEPTH.clear} m of the arrival`);
    const at = map.nearestClear({ x: s.at[0], y: s.at[1] }, 0.4);
    if (Math.hypot(at.x - s.at[0], at.y - s.at[1]) > 6) errors.push(`${s.kind} has nowhere to stand`);
  }
  // Swarms: set off well away from the arrival, where one can walk, and a short way from where they come out.
  for (const s of data.swarms ?? []) {
    for (const p of [s.at, ...s.from]) if (Math.hypot(p[0] - start.x, p[1] - start.y) < DEPTH.clear) errors.push(`swarm ${s.id} within ${DEPTH.clear} m of the arrival`);
    if (!s.foes.length || !s.from.length) errors.push(`swarm ${s.id} is empty`);
    const at = map.nearestClear({ x: s.at[0], y: s.at[1] }, 0.4);
    if (Math.hypot(at.x - s.at[0], at.y - s.at[1]) > s.r || !map.findPath(start, at, 0.3)) errors.push(`swarm ${s.id} can't be set off`);
    for (const { kind } of s.foes) {
      const d = defs[kind];
      if (!d) errors.push(`swarm ${s.id}: no creature ${kind}`);
      else for (const [x, y] of s.from) if (!map.findPath(map.nearestClear({ x, y }, d.radius), map.nearestClear(at, d.radius), d.radius)) errors.push(`swarm ${s.id}: ${kind} can't walk to where it is set off`);
    }
  }
  // Doorways clear, both sides.
  for (const d of doors) {
    const [x, y] = data.spots[d.id!];
    if (!map.isClear(x, y, 0.5)) errors.push(`${d.id} is blocked`);
  }
  if (isBossLevel(f.level)) {
    if (!f.boss || !data.doors.some((d) => d.slain === f.boss)) errors.push("a boss's level with no boss at the way down");
    // The well without going near it: past the boss's own sight.
    const b = data.spawns[0];
    const sight = defs[b.kind]?.aggroRadius ?? 6;
    if (flood(0.4, [["well", f.well, 1.2]], (x, y) => Math.hypot(x - b.at[0], y - b.at[1]) < sight).length) errors.push("the well can't be reached without waking the boss");
  }
  const [least, most] = DEPTH.chests;
  const chests = data.named.filter((n) => n.loot).length;
  if (chests < least || chests > most) errors.push(`${chests} chests`);
  // (Measured to its door point, with everything standing about the floor: a few metres more than it was chosen by.)
  if (!f.plain && f.toWell > DEPTH.well[1] + 4) errors.push(`the well is ${f.toWell.toFixed(0)} m from the arrival`);
  if (Math.hypot(f.down[0] - f.well[0], f.down[1] - f.well[1]) < 8) errors.push("the well is by the way down");
  return errors;
}

/** Themes never run more than two levels, over a run. */
export function themeRuns(seed: number, to: number): string[] {
  const errors: string[] = [];
  const seen = Array.from({ length: to }, (_, i) => themeOf(seed, i + 1));
  for (let i = 2; i < seen.length; i++) if (seen[i] === seen[i - 1] && seen[i] === seen[i - 2]) errors.push(`seed ${seed}: ${seen[i]} on levels ${i - 1} to ${i + 1}`);
  return errors;
}

// ------------------------------------------------------------------- drawing

const TINT: Record<string, [number, number, number]> = Object.fromEntries(Object.keys(THEMES).map((t, i) => [t,
  ([[96, 128, 84], [150, 84, 66], [70, 128, 120], [84, 104, 140], [134, 84, 130], [120, 94, 66], [128, 118, 84], [104, 106, 132]] as [number, number, number][])[i % 8]]));

/** A plan as RGB, `s` pixels a metre: floor in its theme's colour, water blue, the arrival white, the way down red,
 *  the well sky blue, chests gold, foes orange. */
function drawPlan(data: CompiledMap, map: GameMap, s: number): Uint8Array {
  const n = data.size * s;
  const out = new Uint8Array(n * n * 3);
  const light = data.light!;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const [x, y] = [(i + 0.5) / s, (j + 0.5) / s];
      const o = (j * n + i) * 3;
      if (map.inRock(x, y)) {
        out.set([18, 17, 20], o);
        continue;
      }
      let at = 0;
      if (light.length > 1) light.forEach((l, q) => { if (Math.hypot(l.at[0] - x, l.at[1] - y) < Math.hypot(light[at].at[0] - x, light[at].at[1] - y)) at = q; });
      const c = TINT[data.sewer!.themes[at]];
      const d = map.depthAt(x, y);
      if (d > 0.5) out.set([26, 48, 92], o);
      else if (d > 0.05) out.set([60, 100, 150], o);
      else out.set(map.isWalkable(x, y) ? c : c.map((v) => v * 0.55), o);
    }
  }
  const dot = (p: Pt, r: number, c: [number, number, number]) => {
    for (let j = Math.floor((p[1] - r) * s); j <= (p[1] + r) * s; j++) {
      for (let i = Math.floor((p[0] - r) * s); i <= (p[0] + r) * s; i++) if (i >= 0 && j >= 0 && i < n && j < n && Math.hypot((i + 0.5) / s - p[0], (j + 0.5) / s - p[1]) <= r) out.set(c, (j * n + i) * 3);
    }
  };
  data.spawns.forEach((q, i) => dot(q.at, data.sewer!.boss && i === 0 ? 2.4 : 0.6 + 0.2 * q.count, [240, 130, 40]));
  for (const s of data.swarms ?? []) {
    dot(s.at, 0.8, [220, 70, 200]);
    for (const p of s.from) dot(p, 0.5, [150, 40, 220]);
  }
  for (const q of data.named) {
    if (q.loot) dot(data.spots[q.id], 1.1, [255, 214, 70]);
    else if (q.sign) dot(data.spots[q.id], 1.1, [230, 230, 230]);
    else if (q.id.startsWith("sewer_door")) dot(data.spots[q.id], 0.7, [90, 56, 30]);
  }
  dot(data.start, 1.6, [255, 255, 255]);
  dot(data.sewer!.down, 1.8, [230, 40, 40]);
  dot(data.sewer!.well, 1.8, [110, 210, 255]);
  return out;
}
