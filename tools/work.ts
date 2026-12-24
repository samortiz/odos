// The map compiler's work data (src/workdata.ts): each outdoor map's plants, trees, fishing places,
// spawns and ground, for the company's people to work by when the map is not loaded. Only what can
// be walked to from the map's ways out is written, so they never pick what the player couldn't.

import { WOOD, PLANTS } from "../src/data/plants";
import { type GameMap, Tile } from "../src/map";
import type { CompiledMap, Pt } from "../src/mapdata";
import { personFor } from "../src/people";
import type { Prop } from "../src/props";
import { type Haunt, type Waters, castReach } from "../src/rpg";
import type { SheetMeta } from "../src/assets";
import { DEFS, SHEETS } from "../src/data/creatures";
import type { SheetKey } from "../src/defs";
import { CHOP_REACH, FISH_DEPTH, FORAGE_REACH } from "../src/work";
import { type Cell, WALKER, type Pace, type WorkData, WorkMap, packGround } from "../src/workdata";

/** A fishing place every this many metres, at the closest. */
const CAST_GAP = 6;
/** Every beginner's line reaches, with this much to spare. */
const CAST_SPARE = 0.5;
/** How far from where someone stands the open cell they step off into may be, metres. */
const NEAR_CELL = 1.6;

const tenths = (v: number) => Math.round(v * 10);

/** A map's creatures of the wild, by their group number (not people, nor an ambush's foes). */
function wildOf(data: CompiledMap) {
  return data.spawns.map((s, group) => ({ s, group })).filter(({ s, group }) => !personFor(s.kind as SheetKey, `${data.id}/${group}.0`, s.person));
}

const paces = new Map<string, Pace>();

/** Reads how fast every kind of creature moves and strikes from its sheet (before workData). */
export async function loadPaces(): Promise<void> {
  await Promise.all(Object.entries(DEFS).map(async ([kind, def]) => {
    const meta = (await (await fetch(`/assets/characters/${SHEETS[def.sheet]}.json`)).json()) as SheetMeta;
    const rate = (state: string) => def.animSpeed[state] ?? 1;
    const speeds = meta.move_speed_world_units_per_s;
    const gait = def.flyer && speeds.fly ? "fly" : speeds.run ? "run" : "walk";
    const run = (speeds[gait] ?? 1) * rate(gait) * (def.paces?.land ?? 1);
    const clips = Object.fromEntries([def.attack, def.alt, ...(def.alts ?? []), def.flyer?.swoop, ...(def.spells?.length ? [{ state: "cast" }] : [])].flatMap((a) => {
      const anim = a && meta.animations[`${a.state}_s`];
      return anim ? [[a.state, Math.round((anim.frames.length / (anim.fps * rate(a.state))) * 100) / 100]] : [];
    }));
    paces.set(kind, { run: Math.round(run * 100) / 100, clips });
  }));
}

/** Does a map want work data: every outdoor one, and indoors where there are creatures to hunt. */
export function worksOn(data: CompiledMap): boolean {
  return !data.interior || wildOf(data).length > 0;
}

/** The parts of a map's ground that can be walked about in without leaving it (a river, a range or
 *  a wall may cut it in several): each cell's, 1 the largest, 0 where nobody walks. As the path
 *  search sees it: open cells, no corner cut. */
export function partsOf(map: GameMap): Uint16Array {
  const n = map.size;
  const open = (tx: number, ty: number) => tx >= 0 && ty >= 0 && tx < n && ty < n && (map.tileAt(tx, ty) === Tile.Grass || map.tileAt(tx, ty) === Tile.Wade);
  const part = new Uint16Array(n * n);
  const sizes: { part: number; size: number }[] = [];
  for (let from = 0; from < n * n; from++) {
    if (part[from] || !open(from % n, Math.floor(from / n))) continue;
    const me = sizes.length + 1;
    const todo = [from];
    part[from] = me;
    let size = 0;
    while (todo.length) {
      const k = todo.pop()!;
      size++;
      const tx = k % n;
      const ty = Math.floor(k / n);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const to = (ty + dy) * n + tx + dx;
          if (!open(tx + dx, ty + dy) || part[to] || (dx && dy && !(open(tx + dx, ty) && open(tx, ty + dy)))) continue;
          part[to] = me;
          todo.push(to);
        }
      }
    }
    sizes.push({ part: me, size });
  }
  const rank = new Map(sizes.sort((a, b) => b.size - a.size).map((p, i) => [p.part, i + 1]));
  return part.map((p) => rank.get(p) ?? 0);
}

/** The part of a map (partsOf) a point someone can stand at is on: its cell's, or, as by a wall or a
 *  trunk the cell may be closed for all that, the nearest open cell's within NEAR_CELL of it. */
export function partAt(map: GameMap, parts: Uint16Array, at: Pt): number {
  const n = map.size;
  const p = map.nearestClear({ x: at[0], y: at[1] }, WALKER);
  const here = parts[Math.floor(p.y) * n + Math.floor(p.x)];
  if (here) return here;
  let part = 0;
  let best = NEAR_CELL;
  for (let ty = Math.max(0, Math.floor(p.y - NEAR_CELL)); ty < n && ty <= p.y + NEAR_CELL; ty++) {
    for (let tx = Math.max(0, Math.floor(p.x - NEAR_CELL)); tx < n && tx <= p.x + NEAR_CELL; tx++) {
      const d = Math.hypot(tx + 0.5 - p.x, ty + 0.5 - p.y);
      if (!parts[ty * n + tx] || d >= best) continue;
      best = d;
      part = parts[ty * n + tx];
    }
  }
  return part;
}

export function workData(map: GameMap, data: CompiledMap, props: Prop[], links: { to: string; at: Pt }[], parts: Uint16Array): WorkData {
  const n = map.size;
  const entered = new Set(links.map((l) => partAt(map, parts, l.at)).filter((p) => p));
  const reached = parts.map((p) => (p && entered.has(p) ? 1 : 0));
  const cells: Cell[] = Array.from(reached, (on, k): Cell => {
    if (!on) return null;
    const x = (k % n) + 0.5;
    const y = Math.floor(k / n) + 0.5;
    return { speed: map.speedAt(x, y), room: map.isClear(x, y, WALKER) };
  });
  const speeds = [...new Set(cells.flatMap((c) => (c ? [c.speed] : [])))].sort((a, b) => a - b);

  // Plants and trees that someone can stand by, as the player must to work them (trades.ts).
  const plants: WorkData["plants"] = {};
  for (const p of props) {
    const name = p.asset.meta.name;
    const near = Math.max(PLANTS[name] ? FORAGE_REACH : 0, WOOD[name] ? CHOP_REACH : 0);
    if (!near) continue;
    const stand = map.nearestClear(p.pos, WALKER);
    if (!entered.has(partAt(map, parts, [stand.x, stand.y])) || Math.hypot(stand.x - p.pos.x, stand.y - p.pos.y) > near + (p.asset.meta.collision_radius ?? 0)) continue;
    (plants[name] ??= []).push(p.index!, tenths(p.pos.x), tenths(p.pos.y));
  }

  // Places to fish: water deep enough, in reach of clear ground, the best of it first (where waters
  // meet, shade, deep or fast water, then the furthest out), and each a little way from the rest.
  const far = castReach(1) - CAST_SPARE;
  const casts: { stand: Pt; at: Pt; spot: NonNullable<ReturnType<GameMap["fishingSpot"]>>; worth: number }[] = [];
  for (let ty = 0; ty < n; ty++) {
    for (let tx = 0; tx < n; tx++) {
      const x = tx + 0.5;
      const y = ty + 0.5;
      if (map.depthAt(x, y) < FISH_DEPTH || map.onDeck(x, y)) continue;
      let stand: Pt | null = null;
      let best = far;
      for (let sy = Math.floor(y - far); sy <= y + far; sy++) {
        for (let sx = Math.floor(x - far); sx <= x + far; sx++) {
          if (sx < 0 || sy < 0 || sx >= n || sy >= n || !cells[sy * n + sx]?.room) continue;
          const d = Math.hypot(sx + 0.5 - x, sy + 0.5 - y);
          // (On dry land, or a deck: nobody fishes standing in the water if they needn't.)
          if (d <= best && (map.onDeck(sx + 0.5, sy + 0.5) || map.depthAt(sx + 0.5, sy + 0.5) <= 0.05)) {
            best = d;
            stand = [sx + 0.5, sy + 0.5];
          }
        }
      }
      const spot = stand && map.fishingSpot(x, y);
      if (!spot) continue;
      const of = (h: Haunt) => (spot.haunts.includes(h) ? 1 : 0);
      casts.push({ stand: stand!, at: [x, y], spot, worth: 40 * of("meeting") + 30 * of("cover") + 20 * of("deep") + 10 * of("fast") + spot.offshore });
    }
  }
  casts.sort((a, b) => b.worth - a.worth);
  const waters: [Waters, string][] = [];
  const water = (kind: Waters, name: string) => {
    const i = waters.findIndex(([k, m]) => k === kind && m === name);
    return i >= 0 ? i : waters.push([kind, name]) - 1;
  };
  const fishing: WorkData["fishing"] = [];
  const kept: Pt[] = [];
  for (const { stand, at, spot } of casts) {
    if (kept.some(([x, y]) => Math.hypot(x - at[0], y - at[1]) < CAST_GAP)) continue;
    kept.push(at);
    fishing.push([tenths(stand[0]), tenths(stand[1]), tenths(at[0]), tenths(at[1]), tenths(spot.depth), tenths(spot.offshore),
      spot.waters.map((k, i) => water(k, spot.names[i])), spot.haunts]);
  }

  const spawns: WorkData["spawns"] = wildOf(data).map(({ s, group }) => {
    const at = map.nearestClear({ x: s.at[0], y: s.at[1] }, 0.5);
    const { kind, count, spread, wander, active, vanishes, after, until, pack, den } = s;
    return { group, kind, count, at: [Math.round(at.x * 10) / 10, Math.round(at.y * 10) / 10], spread, wander, active, vanishes, after, until, pack, den };
  });

  const kinds = [...new Set(spawns.map((s) => s.kind))].sort();
  return { id: data.id, size: n, speeds, ground: packGround(cells, speeds), plants, waters, fishing, spawns, paces: Object.fromEntries(kinds.map((k) => [k, paces.get(k)!])) };
}

/** The file as the game will read it, checked against the map: every plant is the prop of that
 *  number (what People.foraged keys it by), and every place people go (`spots`) can be walked to
 *  from a way out. */
export function checkWork(json: string, data: CompiledMap, props: Prop[], links: { to: string; at: Pt }[], spots: Record<string, Pt>): { errors: string[]; warnings: string[] } {
  const where = `map ${data.id}: work data`;
  const errors: string[] = [];
  const warnings: string[] = [];
  const work = new WorkMap(JSON.parse(json) as WorkData);
  const byIndex = new Map(props.map((p) => [p.index!, p]));
  const seen = new Set<number>();
  for (const { name, index, at } of work.plants) {
    // The prop's number both ways it is come by: from the placed prop, and from the map's list.
    const p = byIndex.get(index);
    const [x, y] = [data.props[index * 4 + 2], data.props[index * 4 + 3]];
    if (!p || p.asset.meta.name !== name || Math.hypot(p.pos.x - at.x, p.pos.y - at.y) > 0.1 || Math.hypot(x - at.x, y - at.y) > 0.1 || seen.has(index)) {
      errors.push(`${where}: prop ${index} is not the ${name} at [${at.x}, ${at.y}]`);
    }
    seen.add(index);
  }
  for (const s of work.spawns) if (!work.data.paces[s.kind]) errors.push(`${where}: no pace for the ${s.kind}`);
  for (const s of work.spawns) if (data.spawns[s.group]?.kind !== s.kind) errors.push(`${where}: spawn group ${s.group} is not the ${s.kind}`);
  for (const [name, at] of Object.entries(spots)) {
    const there = links.some((l) => {
      // (A room's way out is in the map's very edge: from the clear ground before it.)
      const [x, y] = work.nearest(l.at);
      const end = work.way({ x, y }, { x: at[0], y: at[1] })?.points.at(-1);
      return end && Math.hypot(end.x - at[0], end.y - at[1]) < 2.5;
    });
    if (!there) warnings.push(`${where}: no way from any way out to ${name} at [${at}]`);
  }
  return { errors, warnings };
}
