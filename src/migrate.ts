// Save migrations: brings saves from an earlier release up to this one (docs/architecture.md,
// Releases and save migrations). Run on every save as the page opens (storage.ts, openStorage),
// before anything reads one. Each step takes a save from one release's SAVE_VERSION straight to
// the next release's; they run in order, so a save from any release since 1.0.1 still loads.
// A save of a version with no step (an unreleased build's) is left alone, and the game discards
// it as before.
//
// A step converts each part of a save on its own: the character (Hero.toJSON, and each
// companion's kit in People.kits), the chests (Chests.toJSON), what people remember
// (People.toJSON) and where the player was (game.ts, Where). A save slot (game.ts, Snapshot)
// holds the first three; its note in the menu (SlotNote) has only the version.

import { SAVE_VERSION } from "./rpg";
import { AUTOSAVE } from "./storage";

type Json = Record<string, any>;

interface Step {
  /** The SAVE_VERSION this step brings a save up to. */
  to: number;
  hero?(h: Json): void;
  chests?(c: Json): void;
  people?(p: Json): void;
}

/** Each step, by the SAVE_VERSION it starts from. */
const STEPS: Record<number, Step> = {
  // 1.0.1 → 1.0.2: the beaver went (the creature, its tail and pelt, prime or not, and the
  // braised tail with its recipe); spawn groups were added and taken away in eight maps, so
  // the wild's slots there are renumbered; and the props of many maps moved, so what was
  // foraged there is forgotten (it is back a little sooner).
  21: {
    to: 22,
    hero: (h) => scrub(h, GONE_22),
    chests: (c) => scrub(c, GONE_22),
    people: (p) => {
      scrub(p, GONE_22);
      for (const [map, shift] of Object.entries(SPAWNS_22)) {
        if (p.wild?.[map]) p.wild[map] = renumber(p.wild[map], shift);
        if (p.horses) {
          const prefix = `${map}/`;
          const ours = Object.fromEntries(Object.entries(p.horses).filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k.slice(prefix.length), v]));
          for (const k of Object.keys(ours)) delete p.horses[`${prefix}${k}`];
          for (const [k, v] of Object.entries(renumber(ours, shift))) p.horses[`${prefix}${k}`] = v;
        }
      }
      for (const map of PROPS_MOVED_22) delete p.foraged?.[map];
    },
  },
};

/** Ids gone in 1.0.2: items, and the creature (its kills, its almanac entry, what people told
 *  of it as "beaver:<harm>"). */
const GONE_22 = new Set([
  "beaver", "beaver_tail", "prime_beaver_tail", "beaver_pelt", "prime_beaver_pelt",
  "braised_beaver_tail", "prime_braised_beaver_tail", "recipe_braised_beaver_tail",
]);

/** How spawn groups were renumbered in 1.0.2, by map: `drop`, a group taken away (its slots are
 *  forgotten); from group `from` on, each is `by` further on. */
interface Shift {
  drop?: number;
  from?: number;
  by?: number;
}
const SPAWNS_22: Record<string, Shift> = {
  greyspine_north: { from: 9, by: 6 },
  gullhaven_downs_north: { drop: 28, from: 29, by: -1 },
  rushmere_fen_east: { from: 26, by: 2 },
  rushmere_fen_west: { from: 26, by: 1 },
  sallows: { drop: 18, from: 19, by: -1 },
  vale_01: { drop: 26 },
  wend_lake: { drop: 11 },
  wend_valley: { drop: 26, from: 27, by: -1 },
};

/** Maps whose props were put in another order in 1.0.2 (People.foraged keys plants by their
 *  place in the list). */
const PROPS_MOVED_22 = [
  "aldermouth_fields_east", "crowns", "crowns_east", "grey_lake", "greyfells", "greyfells_east", "greyspine",
  "greyspine_north", "gullhaven", "gullhaven_downs_east", "gullhaven_downs_south", "rushmere_fen_east",
  "rushmere_fen_west", "saltwood_east", "vale_01", "wealds", "wend_valley",
];

/** Slots ("<group>.<index>") renumbered by `shift`; others (an ambush's) as they were. */
function renumber<T>(slots: Record<string, T>, shift: Shift): Record<string, T> {
  const out: Record<string, T> = {};
  for (const [k, v] of Object.entries(slots)) {
    const m = /^(\d+)\.(\d+)$/.exec(k);
    if (!m) {
      out[k] = v;
      continue;
    }
    const g = +m[1];
    if (g === shift.drop) continue;
    out[`${shift.from !== undefined && g >= shift.from ? g + (shift.by ?? 0) : g}.${m[2]}`] = v;
  }
  return out;
}

/** Squares that keep their places when emptied (an emptied one is null): a bag, a chest. */
const SLOTTED = new Set(["bag", "ready", "arrows", "hotbar"]);

/**
 * Takes out every mention of `gone` ids, anywhere in a save: a key that is one (or "<id>:...")
 * is deleted; in a list, an id is taken out, and so is a thing with that id or item (a stack,
 * a pile, a meal, a wish), its square left empty in a bag or a chest; any other thing with that
 * id is deleted. The company's packed pages keep their words (lines point at them by place):
 * only the goods that name a gone id are taken from their lines.
 */
function scrub(v: unknown, gone: Set<string>, key = "", slotted = false): void {
  const isGone = (s: unknown) => typeof s === "string" && (gone.has(s) || gone.has(s.split(":")[0]));
  const named = (o: unknown) => !!o && typeof o === "object" && (isGone((o as Json).id) || isGone((o as Json).item));
  if (Array.isArray(v)) {
    const keepPlaces = slotted || SLOTTED.has(key) || v.includes(null);
    for (let i = v.length - 1; i >= 0; i--) {
      if (isGone(v[i]) || named(v[i])) {
        if (keepPlaces && typeof v[i] === "object") v[i] = null;
        else v.splice(i, 1);
      } else scrub(v[i], gone);
    }
    return;
  }
  if (!v || typeof v !== "object") return;
  const o = v as Json;
  for (const k of Object.keys(o)) {
    if (isGone(k) || named(o[k])) delete o[k];
    else if (k === "pages" && o[k]?.words) scrubPages(o[k], gone);
    else scrub(o[k], gone, k, key === "chests");
  }
}

/** The company's packed reports (company/pack.ts): goods naming a gone id are taken from each
 *  line. A line is from, how long, its text, then marks (WHO, 4, and up: who did it comes
 *  next), then its goods as pairs (word, how many). */
function scrubPages(pages: Json, gone: Set<string>): void {
  const words: string[] = pages.words;
  for (const r of pages.reports ?? []) {
    for (const line of r[3] ?? []) {
      if (line.length <= 4) continue;
      const at = 4 + (line[3] >= 4 ? 1 : 0);
      const goods = line.slice(at);
      const kept: number[] = [];
      for (let i = 0; i + 1 < goods.length; i += 2) if (!gone.has(words[goods[i]])) kept.push(goods[i], goods[i + 1]);
      line.splice(at, line.length - at, ...kept);
    }
  }
}

/** Runs the steps from `from` to SAVE_VERSION on a save's parts; null if a step is missing. */
function stepsFrom(from: number): Step[] | null {
  const steps: Step[] = [];
  for (let v = from; v !== SAVE_VERSION; ) {
    const s = STEPS[v];
    if (!s) return null;
    steps.push(s);
    v = s.to;
  }
  return steps;
}

function hero(h: Json, steps: Step[]): void {
  for (const s of steps) s.hero?.(h);
  h.version = SAVE_VERSION;
}

function chests(c: Json, steps: Step[]): void {
  for (const s of steps) s.chests?.(c);
  c.version = SAVE_VERSION;
}

function people(p: Json, steps: Step[]): void {
  for (const s of steps) s.people?.(p);
  // Each companion's kit is a character of its own, versioned as the player's.
  for (const k of Object.values<Json>(p.kits ?? {})) {
    if (k?.version === p.version) hero(k, steps);
  }
  p.version = SAVE_VERSION;
}

/**
 * A saved record (storage.ts) brought up to this version: the same object, changed, or
 * undefined if it is up to date already, from an unreleased build, or not a save.
 */
export function upgradeSave(key: string, value: unknown): unknown {
  const v = value as Json | null;
  if (!v || typeof v !== "object" || typeof v.version !== "number" || v.version === SAVE_VERSION) return undefined;
  const steps = stepsFrom(v.version);
  if (!steps) return undefined;
  if (key === AUTOSAVE.hero) hero(v, steps);
  else if (key === AUTOSAVE.chests) chests(v, steps);
  else if (key === AUTOSAVE.people) people(v, steps);
  else if (/^odos\.save\.\d+$/.test(key)) {
    // A slot: its character, chests and people, each versioned on its own.
    if (v.hero?.version === v.version) hero(v.hero, steps);
    if (v.chests?.version === v.version) chests(v.chests, steps);
    if (v.people?.version === v.version) people(v.people, steps);
  }
  // Where the player was (its map and point are kept as they were), and a slot's note: only
  // the version.
  v.version = SAVE_VERSION;
  return v;
}
