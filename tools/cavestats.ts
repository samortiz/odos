// Every cave (CAVES in src/data/caves.ts), level by level: its band, its foes (how many, their XP, what they carry),
// its chests (tier, how far in, what they are worth on average and what they really hold), how long the way
// through is, and warnings where a level breaks its band or a deeper one is easier or poorer than the one above.
// `npm run cavestats` prints it (tools/cavestats.mjs). Read from src/data/ and the compiled maps.

import { BANDS, CAVES } from "../src/data/caves";
import { CHEST_CONTENTS, CHEST_LOOT } from "../src/data/chests";
import { DEFS } from "../src/data/creatures";
import { PEOPLE } from "../src/people/index";
import { ITEMS } from "../src/rpg";
import type { Effect } from "../src/talk";
import { treasureOf } from "../src/treasure";
import { trades } from "./trades";

type Point = [number, number];

/** What the report needs of a compiled map (public/assets/maps/). */
interface CaveMap {
  id: string; name: string; interior?: boolean; size: number; start: Point;
  floor?: Point[]; holes?: Point[][];
  props: number[]; propAssets: string[];
  named: { prop: number; id: string; loot?: string }[];
  doors: { x: number; y: number; to: string }[];
  spawns: { kind: string; count?: number; at: Point }[];
}

export interface CaveInput {
  maps: CaveMap[];
  /** Kinds by tier, easiest tier first ([tiers] in maps/creatures.toml). */
  tiers: Record<string, string[]>;
  /** The ids of the props that are chests. */
  chests: string[];
}

export interface CaveOptions { only?: string; brief?: boolean }

const CELL = 0.5, CLEAR = 0.6;   // metres: the walking grid, and the room a walker needs from a wall

function wallDistance(x: number, y: number, [ax, ay]: Point, [bx, by]: Point): number {
  const dx = bx - ax, dy = by - ay, q = dx * dx + dy * dy;
  const t = q ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / q)) : 0;
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}

/** How far it is to walk from the map's start to a point (its nearest reachable cell within 2.5 m), props not counted. */
function walks(m: CaveMap): (p: Point) => number | null {
  const n = Math.round(m.size / CELL) + 1;
  const rings = [m.floor ?? [[0, 0], [m.size, 0], [m.size, m.size], [0, m.size]] as Point[], ...(m.holes ?? [])];
  const walls = rings.flatMap((r) => r.map((a, i): [Point, Point] => [a, r[(i + 1) % r.length]]));
  const open = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) {
    const y = j * CELL + 1e-6;
    const xs = walls.filter(([a, b]) => (a[1] > y) !== (b[1] > y)).map(([a, b]) => ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]).sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.ceil(xs[k] / CELL); i <= xs[k + 1] / CELL && i < n; i++) if (i >= 0) open[j * n + i] = 1;
  }
  for (const [a, b] of walls) {
    const from = (k: 0 | 1) => Math.max(0, Math.floor((Math.min(a[k], b[k]) - CLEAR) / CELL)), to = (k: 0 | 1) => Math.min(n - 1, Math.ceil((Math.max(a[k], b[k]) + CLEAR) / CELL));
    for (let j = from(1); j <= to(1); j++) for (let i = from(0); i <= to(0); i++) if (wallDistance(i * CELL, j * CELL, a, b) < CLEAR) open[j * n + i] = 0;
  }
  const far = new Float64Array(n * n).fill(Infinity);
  const around = ([x, y]: Point, want: (k: number) => boolean): number | null => {
    let best: number | null = null, least = 2.5;
    for (let j = Math.max(0, Math.floor((y - least) / CELL)); j < n && j * CELL <= y + 2.5; j++) {
      for (let i = Math.max(0, Math.floor((x - 2.5) / CELL)); i < n && i * CELL <= x + 2.5; i++) {
        const d = Math.hypot(i * CELL - x, j * CELL - y);
        if (d < least && want(j * n + i)) { least = d; best = j * n + i; }
      }
    }
    return best;
  };
  // Dijkstra by rings of a tenth of a metre.
  const start = around(m.start, (k) => !!open[k]);
  const rows: number[][] = [];
  const push = (k: number, d: number) => { far[k] = d; (rows[Math.round(d * 10)] ??= []).push(k); };
  if (start !== null) push(start, 0);
  for (let r = 0; r < rows.length; r++) {
    for (const k of rows[r] ?? []) {
      if (Math.round(far[k] * 10) !== r) continue;
      const i = k % n, j = (k - i) / n;
      for (let b = Math.max(0, j - 1); b <= Math.min(n - 1, j + 1); b++) for (let a = Math.max(0, i - 1); a <= Math.min(n - 1, i + 1); a++) {
        const d = far[k] + CELL * Math.hypot(a - i, b - j);
        if (open[b * n + a] && d < far[b * n + a] - 1e-9) push(b * n + a, d);
      }
    }
  }
  return (p) => { const k = around(p, (c) => far[c] < Infinity); return k === null ? null : far[k]; };
}

/** Where each written recipe can be had other than in a chest: from people, and from creatures. */
function recipeSources(): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  const add = (item: string | undefined, who: string) => {
    if (!item?.startsWith("recipe_")) return;
    if (!out.has(item)) out.set(item, new Set());
    out.get(item)!.add(who);
  };
  for (const p of Object.values(PEOPLE)) {
    const effect = (e: Effect | undefined) => {
      if (e?.recipe) add(`recipe_${e.recipe}`, p.name);
      if (e?.give) add(typeof e.give === "string" ? e.give : e.give[0], p.name);
    };
    for (const w of p.shop?.sells ?? []) add(w.item, p.name);
    for (const n of Object.values(p.talk.nodes)) {
      effect(n.do);
      for (const o of n.options ?? []) { effect(o.do); add(o.buy?.item, p.name); }
    }
  }
  for (const d of Object.values(DEFS)) for (const [id] of d.loot?.items ?? []) add(id, d.name);
  return out;
}

const coins = (n: number) => `${Math.round(n)}c`;
const mean = ([lo, hi]: readonly [number, number]) => (lo + hi) / 2;

export function caveStats(input: CaveInput, opt: CaveOptions = {}): string[] {
  const maps = new Map(input.maps.map((m) => [m.id, m]));
  const order = Object.keys(input.tiers);
  const tierOf = (kind: string) => order.findIndex((t) => input.tiers[t].includes(kind));
  const worth = (id: string) => ITEMS[id]?.value ?? 0;
  // What an item sells for: the best offer anyone makes a stranger.
  const buys = trades().buys;
  const sells = (id: string) => Math.max(0, ...(buys.get(id) ?? []).map((d) => d.unit));

  /** The mean of what `price` makes of a tier's coins and draws. The draws take different things, so their mean is
   *  worked out by drawing (always the same ones). */
  const drawn = new Map<string, [worth: number, sold: number]>();
  const tierMean = (tier: string): [number, number] => {
    if (!drawn.has(tier)) {
      const n = 4000, sum: [number, number] = [0, 0];
      for (let i = 0; i < n; i++) {
        const t = treasureOf(tier, `mean/${i}`);
        sum[0] += t.coins + t.items.reduce((s, [id, qty]) => s + worth(id) * qty, 0);
        sum[1] += t.coins + t.items.reduce((s, [id, qty]) => s + sells(id) * qty, 0);
      }
      drawn.set(tier, [sum[0] / n, sum[1] / n]);
    }
    return drawn.get(tier)!;
  };

  const out: string[] = [], warnings: string[] = [];
  const only = opt.only?.toLowerCase();
  const held = new Map<string, string[]>();   // recipes the chests really hold, and where
  const table: string[][] = [["level", "band", "foes", "XP", "hardest foe", "they carry", "chests", "worth", "sells for", "really", "way"]];

  for (const cave of CAVES) {
    let above: { name: string; xp: number; top: number; worth: number; prize: number } | undefined;
    for (const [depth, { map, band }] of cave.entries()) {
      const m = maps.get(map);
      if (!m) { warnings.push(`${map}: no such map (npm run maps)`); continue; }
      const warn = (text: string) => warnings.push(`${m.name} (${map}): ${text}`);
      const far = walks(m);

      // Foes.
      const kinds = new Map<string, number>();
      let xp = 0, carried = 0, foes = 0, prize = 0;
      const depths: [far: number, xp: number][] = [];
      for (const s of m.spawns) {
        const d = DEFS[s.kind as keyof typeof DEFS], n = s.count ?? 1;
        if (!d) continue;
        kinds.set(s.kind, (kinds.get(s.kind) ?? 0) + n);
        foes += n;
        xp += n * d.xp;
        const each = (d.loot?.coins ? mean(d.loot.coins) : 0) + (d.loot?.items ?? []).reduce((sum, [id, p]) => sum + p * worth(id), 0);
        carried += n * each;
        prize = Math.max(prize, each);
        depths.push([far(s.at) ?? 0, n * d.xp]);
      }
      const xpOf = (k: string) => DEFS[k as keyof typeof DEFS].xp;
      const top = [...kinds.keys()].sort((a, b) => xpOf(b) - xpOf(a))[0];
      const hardest = Math.max(-1, ...[...kinds.keys()].map(tierOf));
      const [least, most] = BANDS[band].foes.map((t) => order.indexOf(t));
      if (hardest < least) warn(`nothing in it is as hard as its band, ${band} (${order[least]})`);
      if (hardest > most) warn(`holds ${[...kinds.keys()].filter((k) => tierOf(k) > most).join(", ")}, too hard for its band, ${band}`);

      // The way through: to the next level, or to the furthest thing worth going to.
      const down = m.doors.find((d) => d.to === cave[depth + 1]?.map);
      const chests = m.named.filter((n) => input.chests.includes(m.propAssets[m.props[n.prop * 4]])).map((n) => {
        const at: Point = [m.props[n.prop * 4 + 2], m.props[n.prop * 4 + 3]];
        // CHEST_CONTENTS goes by place id alone, and so does the game.
        const fixed = CHEST_CONTENTS[n.id] ?? [], got = n.loot ? treasureOf(n.loot, `${map}/${n.id}`) : { coins: 0, items: [] };
        const [w, s] = n.loot && CHEST_LOOT[n.loot] ? tierMean(n.loot) : [0, 0];
        const own = (price: (id: string) => number) => fixed.reduce((sum, [id, qty]) => sum + price(id) * (qty ?? 1), 0);
        const holds: [string, number][] = [...fixed.map(([id, qty]): [string, number] => [id, qty ?? 1]), ...got.items];
        return { ...n, far: far(at), worth: w + own(worth), sold: s + own(sells), coins: got.coins, holds, really: got.coins + holds.reduce((sum, [id, qty]) => sum + worth(id) * qty, 0) };
      }).sort((a, b) => (a.far ?? 0) - (b.far ?? 0));
      const way = down ? far([down.x, down.y]) : Math.max(0, ...chests.map((c) => c.far ?? 0), ...depths.map(([d]) => d));
      if (down && way === null) warn("the way down cannot be reached");
      if (depth + 1 < cave.length && !down) warn(`no way down to ${cave[depth + 1].map}`);

      if (!chests.length) warn("no chest");
      for (const c of chests) {
        if (c.far === null) warn(`${c.id} cannot be reached`);
        if (!c.holds.length && !c.coins) warn(`${c.id} is empty`);
        else if (c.loot && !BANDS[band].loot.includes(c.loot)) warn(`${c.id} is of the ${c.loot} tier, not one of its band's, ${band}`);
        const same = c.loot && chests.find((o) => o !== c && o.far! > c.far! && JSON.stringify(o.holds) === JSON.stringify(c.holds));
        if (same) warn(`${c.id} and ${same.id} hold just the same: give one another id`);
        for (const [id] of c.holds) if (id.startsWith("recipe_")) held.set(id, [...(held.get(id) ?? []), `${m.name}, ${c.id}`]);
      }
      // The best at the back: no chest in the nearer half of the walk worth more than all the rest.
      const best = Math.max(...chests.map((c) => c.worth)), back = chests.filter((c) => (c.far ?? 0) * 2 >= (chests.at(-1)?.far ?? 0));
      if (chests.length > 1 && !back.some((c) => c.worth >= best * 0.95)) warn("its best chest is near the way in, not at the back");
      // One level with a band that grows harder toward the back.
      if (cave.length === 1 && band !== "early") {
        const reach = Math.max(...depths.map(([d]) => d));
        const near = depths.filter(([d]) => d * 2 < reach).reduce((s, [, x]) => s + x, 0);
        if (near * 2 > xp) warn(`the nearer half has the harder foes (${near} of ${xp} XP)`);
      }

      const total = chests.reduce((s, c) => s + c.worth, 0), sold = chests.reduce((s, c) => s + c.sold, 0), really = chests.reduce((s, c) => s + c.really, 0);
      prize = Math.max(prize, ...chests.map((c) => c.worth));
      if (above) {
        // A lone boss is harder than a crowd of lesser foes.
        if (xp < above.xp && (top ? xpOf(top) : 0) <= above.top) warn(`easier than ${above.name}, above it (${xp} XP against ${above.xp})`);
        const loot = total + carried;
        // Nor is a dragon and its one chest poorer than halls of lesser ones.
        if (loot < above.worth && prize <= above.prize) warn(`poorer than ${above.name}, above it (${coins(loot)} against ${coins(above.worth)}, chests and foes)`);
      }
      above = { name: m.name, xp, top: top ? xpOf(top) : 0, worth: total + carried, prize };

      if (only && ![m.id, m.name, band].some((s) => s.toLowerCase().includes(only))) continue;
      table.push([m.name, band, `${foes}`, `${xp}`, top ? DEFS[top as keyof typeof DEFS].name : "-", coins(carried), `${chests.length}`, coins(total), coins(sold), coins(really), `${Math.round(way ?? 0)} m`]);
      if (opt.brief) continue;
      out.push("", `====== ${m.name} (${map}): ${band}${cave.length > 1 ? `, level ${depth + 1} of ${cave.length}` : ""} ======`);
      out.push(`  way      ${Math.round(way ?? 0)} m to walk ${down ? "to the way down" : "to its far end"}`);
      out.push(`  foes     ${foes}, ${xp} XP in all; they carry about ${coins(carried)}`);
      out.push(`           ${[...kinds].sort((a, b) => xpOf(b[0]) - xpOf(a[0])).map(([k, n]) => `${n} ${DEFS[k as keyof typeof DEFS].name}`).join(", ")}`);
      for (const c of chests) {
        out.push(`  chest    ${c.id}: ${c.loot ?? "no tier"}, ${c.far === null ? "out of reach" : `${Math.round(c.far)} m in`}, worth about ${coins(c.worth)}, sells for ${coins(c.sold)}`);
        out.push(`           holds ${[c.coins ? coins(c.coins) : "", ...c.holds.map(([id, qty]) => `${qty > 1 ? `${qty} ` : ""}${ITEMS[id].name}`)].filter(Boolean).join(", ") || "nothing"} (${coins(c.really)})`);
      }
    }
  }

  // A cave left out of CAVES: rooms where something that fights lives.
  const known = new Set(CAVES.flat().map((l) => l.map));
  for (const m of input.maps) {
    if (m.interior && !known.has(m.id) && m.spawns.some((s) => tierOf(s.kind) > 0)) warnings.push(`${m.name} (${m.id}): has foes, but is not in CAVES (src/data/caves.ts)`);
  }

  if (!opt.brief) {
    out.push("", "====== Treasure by tier ======");
    for (const [tier, t] of Object.entries(CHEST_LOOT)) {
      const [w, s] = tierMean(tier);
      out.push(`  ${tier.padEnd(13)} ${`${t.coins[0]}-${t.coins[1]}c`.padEnd(10)} and ${t.draws} of ${new Set(t.items.map(([id]) => id)).size} things${t.supplies ? `, ${t.supplies.draws} of ${t.supplies.items.length} supplies` : ""}: worth about ${coins(w)}, sells for ${coins(s)}`);
    }
    out.push("", "====== Recipes the caves' chests hold ======");
    const elsewhere = recipeSources();
    for (const [id, where] of [...held].sort((a, b) => a[0].localeCompare(b[0]))) {
      out.push(`  ${ITEMS[id].name}: ${where.join("; ")}. ${elsewhere.has(id) ? `Also from ${[...elsewhere.get(id)!].join(", ")}` : "FOUND NOWHERE ELSE"}`);
    }
  }

  out.push("", "====== Levels ======");
  const wide = table[0].map((_, i) => Math.max(...table.map((r) => r[i].length)));
  const words = new Set([0, 1, 4]);
  for (const r of table) out.push(`  ${r.map((c, i) => (words.has(i) ? c.padEnd(wide[i]) : c.padStart(wide[i]))).join("  ")}`);
  out.push("  (worth, sells for: the chests on average, at full worth and at the best offer made to a stranger; really: what they hold, at full worth)");
  out.push("", ...(warnings.length ? warnings.map((w) => `WARNING ${w}`) : ["No warnings: every level keeps to its band, and none is easier or poorer than the one above."]));
  return out;
}
