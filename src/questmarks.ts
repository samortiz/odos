// Quest marks: where the island map (islandmap.ts, drawMap) shows that a quest wants the
// player next. Worked out from what the quest's step asks, so new quests get marks without
// any extra writing:
//
// - A step to go and talk to someone (no kills, nothing to bring), or one whose kills or
//   things are done: the people whose conversations answer that step (an option or a start
//   entry with `if: { quest: [<quest>, <step>] }`), where their day has them now.
// - A step that asks for kills: the nearest places that kind (or its kin) is spawned, to the
//   one who gave the quest (up to MAX_LAIRS of them, within LAIR_REACH).
// - A step can name its places outright (`where`, quests.ts), which wins over both.
//
// A spot in an interior is marked at its building's door in the country outside. Standing
// offers (a bounty) have no marks: they are wanted anywhere.

import { SEWERS } from "./data/sewers";
import { DEFS } from "./data/creatures";
import { PEOPLE, personOf } from "./people";
import { QUESTS } from "./data/quests";
import { type MapPlaces, placeOf, stopNow } from "./schedule";
import { over } from "./quests";
import type { Cond, Effect, People, PersonDef } from "./talk";
import { type Hero, ITEMS } from "./rpg";

/** Spawn places marked for a kill step, at most, and how far from the giver they may be (m). */
const MAX_LAIRS = 2;
const LAIR_REACH = 500;

export interface QuestMark {
  /** World metres. */
  x: number;
  y: number;
  quest: string;
  title: string;
  /** What is wanted there: "Talk to Maud", "Wolves". */
  what: string;
  /** The "<map>/<spot>" it stands for, when it is one (a step's `where`, or someone's stop). */
  at?: string;
  /** A whole map (a step's `where` naming only a map). */
  map?: string;
  /** Where a kind to kill is spawned. */
  lair?: true;
  /** The room (an interior map) the lair is in, marked at its door. */
  inside?: string;
  /** The person to talk to. */
  person?: string;
}

type Pt = [number, number];

/** A "<map>/<spot>" in world metres; a spot indoors is its building's door outside. */
export function worldSpot(map: string, spot: string, places: Record<string, MapPlaces>, origins: Record<string, Pt>): Pt | null {
  const at = places[map]?.spots[spot];
  if (!at) return null;
  return worldPoint(map, at, places, origins);
}

/**
 * A point on any map in world metres: indoors, the door out in the country that leads in to it,
 * through as many rooms or levels as lie between (the fewest, where there are several ways).
 */
export function worldPoint(map: string, at: Pt, places: Record<string, MapPlaces>, origins: Record<string, Pt>): Pt | null {
  const origin = origins[map];
  if (origin && !places[map]?.interior) return [at[0] + origin[0], at[1] + origin[1]];
  let ways = waysIn.get(places);
  if (!ways) waysIn.set(places, (ways = doorsOutside(places, origins)));
  return ways.get(map) ?? null;
}

/** Each interior's door in the country (doorsOutside), by the places they were worked out from. */
const waysIn = new WeakMap<Record<string, MapPlaces>, Map<string, Pt>>();

/** Where the way in to each interior is, outside: found going in from the country, the nearest
 *  levels first, so two levels that lead to each other are no trouble. */
function doorsOutside(places: Record<string, MapPlaces>, origins: Record<string, Pt>): Map<string, Pt> {
  const found = new Map<string, Pt>();
  for (const [id, p] of Object.entries(places)) {
    const origin = origins[id];
    if (!origin || p.interior) continue;
    for (const l of p.links) if (places[l.to]?.interior && !found.has(l.to)) found.set(l.to, [l.at[0] + origin[0], l.at[1] + origin[1]]);
  }
  // The map grows as it is walked: a level's own ways on come after those found before it.
  for (const [id, at] of found) for (const l of places[id].links) if (places[l.to]?.interior && !found.has(l.to)) found.set(l.to, at);
  return found;
}

let answering: Map<string, Set<string>> | null = null;
/** Who answers each quest step ("<quest>:<step>"): people whose talk tests for it. */
function answerers(): Map<string, Set<string>> {
  if (answering) return answering;
  answering = new Map();
  const note = (id: string, c: Cond | undefined) => {
    const q = c?.quest;
    if (!q) return;
    const key = `${q[0]}:${q[1]}`;
    if (!answering!.has(key)) answering!.set(key, new Set());
    answering!.get(key)!.add(id);
  };
  for (const [id, p] of Object.entries(PEOPLE) as [string, PersonDef][]) {
    for (const s of p.talk.start) note(id, s.if);
    for (const node of Object.values(p.talk.nodes)) for (const o of node.options ?? []) note(id, o.if);
  }
  return answering;
}

let moving: Map<string, Set<string>> | null = null;
/** Who brings each quest to each step, "done" included ("<quest>:<step>"): people whose talk
 *  does it (the `quest` effect). */
function movers(): Map<string, Set<string>> {
  if (moving) return moving;
  moving = new Map();
  const note = (id: string, e: Effect | undefined) => {
    if (!e?.quest) return;
    const key = e.quest.join(":");
    if (!moving!.has(key)) moving!.set(key, new Set());
    moving!.get(key)!.add(id);
  };
  for (const [id, p] of Object.entries(PEOPLE)) {
    for (const node of Object.values(p.talk.nodes)) {
      note(id, node.do);
      for (const o of node.options ?? []) note(id, o.do);
    }
  }
  return moving;
}

/** Who must be alive for a quest to be finished from a step on (null: from its start): for
 *  each step still to come, everyone who can bring it there (any one of them will do). The
 *  steps are taken in the order they are written. */
function needed(q: string, step: string | null): string[][] {
  const def = QUESTS[q];
  if (!def || def.standing) return [];
  const steps = [...Object.keys(def.steps), "done"];
  return steps.slice(step === null ? 0 : steps.indexOf(step) + 1)
    .map((s) => [...(movers().get(`${q}:${s}`) ?? [])]).filter((ids) => ids.length);
}

/** The dead person a quest cannot be finished without, from where it stands (or from its
 *  start, if it has not been taken up); null when it can go on. */
export function lostTo(q: string, people: People): string | null {
  const st = people.quests[q];
  if (st && over(st)) return null;
  const gone = needed(q, st?.step ?? null).find((ids) => ids.every((id) => people.all[id]?.dead));
  return gone?.[0] ?? null;
}

/** Problems with quests that a death in the party could end, for the map compiler: one that
 *  needs somebody who can join must say how it ends without them (`failed`). */
export function checkQuestDeaths(): string[] {
  return Object.entries(QUESTS).flatMap(([q, def]) => {
    const who = needed(q, null).find((ids) => ids.every((id) => PEOPLE[id]?.companion));
    return who && !def.failed ? [`quest ${q}: needs ${who.join(" or ")}, who can join the party and die: say how it ends then (failed)`] : [];
  });
}

/** Where someone is now, in world metres (their day's stop). */
function personAt(id: string, clock: number, places: Record<string, MapPlaces>, origins: Record<string, Pt>): Pt | null {
  const def = personOf(id);
  const stop = def?.day ? stopNow(def, clock) : null;
  if (!stop) return null;
  const { map, spot } = placeOf(stop);
  return worldSpot(map, spot, places, origins);
}

/** Every mark for the quests under way. `party`: who travels with the player (no marks). */
export function questMarks(
  people: People, hero: Hero, places: Record<string, MapPlaces>, origins: Record<string, Pt>, party: (id: string) => boolean,
): QuestMark[] {
  return Object.keys(people.quests).flatMap((q) => marksFor(q, people, hero, places, origins, party));
}

/** The marks for one quest under way (none for a standing offer or a quest done). */
export function marksFor(
  q: string, people: People, hero: Hero, places: Record<string, MapPlaces>, origins: Record<string, Pt>, party: (id: string) => boolean,
): QuestMark[] {
  const out: QuestMark[] = [];
  const st = people.quests[q];
  const def = QUESTS[q];
  if (!def || !st || def.standing || st.dropped || over(st)) return out;
  const step = def.steps[st.step];
  if (!step) return out;
  const add = (at: Pt | null, what: string, extra: Partial<QuestMark>) =>
    at && out.push({ x: at[0], y: at[1], quest: q, title: def.title, what, ...extra });
  const ready = people.ready(q, hero);
  const who = [...(answerers().get(`${q}:${st.step}`) ?? [])].filter((id) => !party(id));
  if (step.where?.length && !ready) {
    for (const w of step.where) {
      // "<map>/<spot>", or a whole stretch of country by its map ("gullhaven_downs_south").
      const [map, spot] = w.split("/");
      const size = (places[map] && origins[map]) ? 80 : 0;
      const what = map === SEWERS.place ? "Down the grate" : step.bring ? ITEMS[step.bring[0]]?.name ?? "Here" : "Here";
      if (spot) add(worldSpot(map, spot, places, origins), what, { at: w });
      else if (size) add([origins[map][0] + size, origins[map][1] + size], what, { map });
    }
  } else if ((step.kill || (step.bring && step.lair)) && !ready) {
    // The nearest lairs of that kind (or its kin) to whoever set the task.
    const kind = step.kill?.[0] ?? step.lair!;
    const kinds = new Set([kind, ...Object.entries(DEFS).filter(([, d]) => d.kin === kind).map(([k]) => k)]);
    const from = who.map((id) => personAt(id, people.clock, places, origins)).find(Boolean) ?? null;
    const lairs: Pt[] = [];
    const rooms = new Map<Pt, string>();
    for (const [map, p] of Object.entries(places)) {
      if (step.lairsIn && !step.lairsIn.includes(map)) continue;
      for (const [k, pts] of Object.entries(p.lairs ?? {})) {
        if (!kinds.has(k)) continue;
        // Indoors (a cave, a hall): marked at the way in.
        for (const pt of pts) {
          const at = worldPoint(map, pt, places, origins);
          if (!at || lairs.some((l) => Math.hypot(l[0] - at[0], l[1] - at[1]) < 20)) continue;
          lairs.push(at);
          if (p.interior) rooms.set(at, map);
        }
      }
    }
    const d = (a: Pt) => (from ? Math.hypot(a[0] - from[0], a[1] - from[1]) : 0);
    lairs.sort((a, b) => d(a) - d(b));
    // The nearest, and another only if it is not much further (wolves are everywhere).
    const reach = lairs.length ? Math.min(LAIR_REACH, Math.max(60, d(lairs[0]) * 1.6)) : 0;
    for (const at of lairs.filter((a) => d(a) <= reach).slice(0, MAX_LAIRS)) add(at, DEFS[kind as keyof typeof DEFS]?.name ?? kind, { lair: true, ...(rooms.has(at) ? { inside: rooms.get(at) } : {}) });
  } else if (!step.bring || ready) {
    for (const id of who) {
      const def = personOf(id);
      const stop = def?.day ? stopNow(def, people.clock) : null;
      add(personAt(id, people.clock, places, origins), `Talk to ${def.name}`, { person: id, ...(stop ? { at: stop.at } : {}) });
    }
  }
  return out;
}

/** Everyone a quest concerns: whoever answers any of its steps. */
export function questPeople(q: string): Set<string> {
  const out = new Set<string>();
  for (const [key, ids] of answerers()) if (key.startsWith(`${q}:`)) for (const id of ids) out.add(id);
  return out;
}

/** Problems with the quests' places, for the map compiler: a `where` that names no spot, or a
 *  `lairsIn` map with none of the kind to kill (or its kin) spawned in it. */
export function checkQuestPlaces(places: Record<string, MapPlaces>): string[] {
  const errors: string[] = [];
  for (const [q, def] of Object.entries(QUESTS)) {
    for (const [s, step] of Object.entries(def.steps)) {
      for (const w of step.where ?? []) {
        const [map, spot] = w.split("/");
        if (!places[map] || (spot && !places[map].spots[spot])) errors.push(`quest ${q}.${s}: where "${w}" is no map or spot`);
      }
      const kind = step.kill?.[0] ?? step.lair;
      for (const map of step.lairsIn ?? []) {
        const lairs = Object.keys(places[map]?.lairs ?? {});
        if (!places[map]) errors.push(`quest ${q}.${s}: lairsIn "${map}" is no map`);
        else if (!lairs.some((k) => k === kind || DEFS[k as keyof typeof DEFS]?.kin === kind)) errors.push(`quest ${q}.${s}: no ${kind} spawned in ${map} (lairsIn)`);
      }
    }
  }
  return errors;
}
