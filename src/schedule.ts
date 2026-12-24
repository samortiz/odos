// People's days: where each named person is at each hour, and how they get between places.
//
// A person's `day` (in their file in src/people/) is a list of stops, each from an hour until
// the next stop's: a spot in a map ("vale_03/forge"), what they are doing there (for the
// conversation conditions `at` and `hour`, talk.ts), how far they stray from it and what
// they do when they stop, and whether they are asleep (the spot is then their bed, a placed
// bed with an id). The last stop runs on past midnight into the first.
//
// Spots are named in the maps: [[spot]] entries, and every [[place]] with an id. The map
// compiler writes every map's spots and its ways to other maps (doors, and roads crossing its
// edges) into world.json, so a person can walk out of one map toward another, and walk in
// where someone coming from there would.

import type { Pt } from "./mapdata";
import { DEFS } from "./data/creatures";
import { companyDay } from "./company/days";
import { BUILDINGS } from "./data/company";
import { INNS } from "./data/hirelings";
import { PEOPLE, folk } from "./people";
import { visitorDay } from "./strangers";

/** One part of someone's day. */
export interface Stop {
  /** The hour it begins, 0 to 24; it lasts until the next stop begins. */
  from: number;
  /** Where: "<map>/<spot>". */
  at: string;
  /** What they are doing, for conversations (the `at` condition); the spot's name if left out,
   *  or "asleep". */
  doing?: string;
  /** How far they stray from the spot, metres (0: stays put, as behind a bar). */
  wander?: number;
  /** What they do when they stop (animation states: "work", "talk"). */
  acts?: string[];
  /** Asleep in the bed the spot names. */
  sleep?: boolean;
  /** Seated on the spot (a stool, or a place on a bench), facing the spot's `face` or else
   *  the nearest table. */
  sit?: boolean;
}

/** What world.json knows about each map, for walking people between them. */
export interface MapPlaces {
  name: string;
  /** Ways out: the map each leads to, and where in this map to walk to take it. Where the ground is
   *  cut in parts (a river, a range), `part` says which each is on (1 the largest): only those on
   *  the same part can be walked between. */
  links: { to: string; at: Pt; part?: number }[];
  spots: Record<string, Pt>;
  /** What the almanac calls a spot ("the forge"); none: just the map's name. */
  labels?: Record<string, string>;
  /** A room (an interior), not a stretch of country. */
  interior?: boolean;
  /** Where each kind of creature is spawned in the map (defs.ts key: points), for quest marks. */
  lairs?: Record<string, Pt[]>;
}

/** public/assets/maps/world.json, written by the map compiler. */
export interface WorldIndex {
  start: { map: string };
  maps: Record<string, { name: string; origin: [number, number]; size: number }>;
  overworld: {
    image: string; step: number; originX: number; originY: number;
    /** The names shown on the map (M): towns and a few great features, at world metres. */
    labels?: { name: string; at: [number, number]; kind: "town" | "feature" | "water"; angle?: number }[];
  };
  places: Record<string, MapPlaces>;
  /** The player's buildings made larger, by the room each takes the place of (company/works.ts), and where one
   *  coming in from outside arrives. */
  larger?: Record<string, MapPlaces & { start: Pt }>;
}

/** A stop's map and spot. */
export function placeOf(stop: Stop): { map: string; spot: string } {
  const slash = stop.at.indexOf("/");
  return { map: stop.at.slice(0, slash), spot: stop.at.slice(slash + 1) };
}

/** What keeps someone's days: one `day`, the same every day, or a `round` of days kept one
 *  after another and then over again (a pedlar's week on the road). */
export interface Keeps {
  day?: Stop[];
  round?: Stop[][];
  /** Their name: it seeds how early or late they keep each stop (`leeway`). */
  name?: string;
}

/** How far, in hours, anyone keeps a stop early or late: up to a quarter of an hour either way,
 *  so a town does not all walk to work, or leave the inn, on the stroke. Part of it is the
 *  person's own habit (some are always a little early), the rest changes from day to day. */
export const LEEWAY = 0.25;
const HABIT = 0.1;

function seedOf(name: string): number {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** A number in [-1, 1) from a seed and two more numbers, always the same for the same three. */
function mix(seed: number, a: number, b: number): number {
  let h = seed ^ Math.imul(a + 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return ((h >>> 0) / 4294967296) * 2 - 1;
}

/** The hours someone actually starts each stop of a day on day number `n` (from the first
 *  midnight): each stop's `from`, moved early or late by up to LEEWAY, still in order and
 *  within the day. */
export function startsOn(p: Keeps, day: readonly Stop[], n: number): number[] {
  const seed = seedOf(p.name ?? "");
  const habit = p.name ? mix(seed, -1, -1) * HABIT : 0;
  const starts: number[] = [];
  day.forEach((s, i) => {
    const today = p.name ? mix(seed, n, i) * (LEEWAY - HABIT) : 0;
    let h = s.from + habit + today;
    // The night's first stop (from 0) and the stops either side keep their order.
    if (s.from === 0) h = 0;
    const prev = i > 0 ? starts[i - 1] : -1;
    const next = i + 1 < day.length ? day[i + 1].from - LEEWAY : 24;
    h = Math.max(h, prev + 0.01, s.from - LEEWAY, 0);
    h = Math.min(h, Math.max(prev + 0.01, next - 0.01), 23.99);
    starts.push(h);
  });
  return starts;
}

/** Every day someone keeps, in order (one, for those with a `day`; none for those without). */
export function daysOf(p: Keeps): Stop[][] {
  return p.round?.length ? p.round : p.day ? [p.day] : [];
}

/** Whether someone keeps days at all (and so is put in the maps by them). */
export function keepsDays(p: Keeps): boolean {
  return daysOf(p).length > 0;
}

/** All the stops of all someone's days. */
export function stopsOf(p: Keeps): Stop[] {
  return daysOf(p).flat();
}

/** Which day of their round a game clock falls in (0 for those with one day). */
export function roundDay(p: Keeps, clock: number): number {
  const n = daysOf(p).length;
  return n ? (((Math.floor(clock / 24)) % n) + n) % n : 0;
}

/** Which stop of a day is kept at an hour, by the hours it is actually started on day `n`; -1
 *  before the first. */
function indexOn(p: Keeps, day: readonly Stop[], n: number, hour: number): number {
  const starts = startsOn(p, day, n);
  let at = -1;
  starts.forEach((h, i) => {
    if (h <= hour) at = i;
  });
  return at;
}

/** Where someone is at a game clock (hours since the first midnight): today's stop, or, before
 *  today's first, the last of the day before. Each stop starts a little early or late
 *  (`startsOn`). */
export function stopNow(p: Keeps, clock: number): Stop | null {
  return stopAndPrior(p, clock)?.stop ?? null;
}

/** The stop before this one in someone's days (the day before's last, before a day's first).
 *  `day` is the index of the day of their round the stop is kept in (a round may keep the same
 *  day more than once); found by looking when left out. */
export function stopPrior(p: Keeps, stop: Stop, day?: number): Stop {
  const days = daysOf(p);
  const d = day ?? days.findIndex((ds) => ds.includes(stop));
  if (d < 0 || !days[d]) return stop;
  const i = days[d].indexOf(stop);
  if (i > 0) return days[d][i - 1];
  const before = days[(d - 1 + days.length) % days.length];
  return before[before.length - 1];
}

/** Where someone is at a game clock and the stop they came from: today's stop, or before today's
 *  first stop the day before's last (the night runs on). */
export function stopAndPrior(p: Keeps, clock: number): { stop: Stop; prior: Stop } | null {
  const days = daysOf(p);
  if (!days.length) return null;
  const n = Math.floor(clock / 24);
  const t = roundDay(p, clock);
  const hour = ((clock % 24) + 24) % 24;
  const i = indexOn(p, days[t], n, hour);
  const d = i < 0 ? (t - 1 + days.length) % days.length : t;
  const day = days[d];
  const stop = i < 0 ? day[day.length - 1] : day[i];
  return { stop, prior: stopPrior(p, stop, d) };
}

/** What someone is doing at a stop, as conversations test it. */
export function doingAt(stop: Stop): string {
  return stop.doing ?? (stop.sleep ? "asleep" : placeOf(stop).spot);
}

/** The way out of `from` that starts the shortest trip (fewest maps) to `to`, or null when
 *  `to` cannot be reached (or is `from`). */
export function wayOut(places: Record<string, MapPlaces>, from: string, to: string): Pt | null {
  return nextWay(places, from, to)?.at ?? null;
}

/** The way out of `from` (the map it leads to, and where to take it) that starts the
 *  shortest trip to `to`: of the ways into that first map, the one nearest `near` (a point in
 *  `from`), if given. Null when `to` cannot be reached, or is `from`. */
export function nextWay(places: Record<string, MapPlaces>, from: string, to: string, near?: Pt): { to: string; at: Pt } | null {
  if (from === to || !places[from] || !places[to]) return null;
  // Breadth first from `from`, remembering for every map reached the map out of `from` it
  // was first reached through.
  const first = new Map<string, string>();
  const queue: string[] = [];
  for (const l of places[from].links) {
    if (first.has(l.to) || l.to === from) continue;
    first.set(l.to, l.to);
    queue.push(l.to);
  }
  while (queue.length) {
    const m = queue.shift()!;
    if (m === to) {
      const via = first.get(m)!;
      const ways = places[from].links.filter((l) => l.to === via);
      const at = near ? ways.reduce((a, b) => (dist(b.at, near) < dist(a.at, near) ? b : a)).at : ways[0].at;
      return { to: via, at };
    }
    for (const l of places[m]?.links ?? []) {
      if (l.to === from || first.has(l.to)) continue;
      first.set(l.to, first.get(m)!);
      queue.push(l.to);
    }
  }
  return null;
}

const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** A point on someone's way, in a map's own metres. */
export interface RoutePoint {
  map: string;
  at: Pt;
}

/**
 * The way someone walks from one place to another (people.md, days): from where they were,
 * to the way out toward the next map, in at the way back on the other side, and so on to the
 * place. `origins` (world.json) puts the outdoor maps in the world, so a way in is the one
 * across the edge from the way out. Null when there is no way.
 */
export function routeOf(places: Record<string, MapPlaces>, origins: Record<string, [number, number]>, from: RoutePoint, to: RoutePoint): RoutePoint[] | null {
  const route = [from];
  let cur = from;
  for (let hops = 0; cur.map !== to.map; hops++) {
    if (hops > 16) return null;
    const way = nextWay(places, cur.map, to.map, cur.at);
    if (!way) return null;
    route.push({ map: cur.map, at: way.at });
    const out = worldAt(places, origins, { map: cur.map, at: way.at });
    const back = (places[way.to]?.links ?? []).filter((l) => l.to === cur.map);
    let entry = back[0]?.at ?? way.at;
    if (out && back.length > 1) {
      entry = back.reduce((a, b) => {
        const wa = worldAt(places, origins, { map: way.to, at: a.at })!;
        const wb = worldAt(places, origins, { map: way.to, at: b.at })!;
        return dist(wb, out) < dist(wa, out) ? b : a;
      }).at;
    }
    cur = { map: way.to, at: entry };
    route.push(cur);
  }
  route.push(to);
  return route;
}

/** A point in world metres, for an outdoor map (null indoors). */
function worldAt(places: Record<string, MapPlaces>, origins: Record<string, [number, number]>, p: RoutePoint): Pt | null {
  const o = origins[p.map];
  return o && !places[p.map]?.interior ? [p.at[0] + o[0], p.at[1] + o[1]] : null;
}

/** How far it is from one point of a way to the next: walked within a map, or over the seam
 *  between two outdoor maps; nothing through a door. */
function legLength(places: Record<string, MapPlaces>, origins: Record<string, [number, number]>, a: RoutePoint, b: RoutePoint): number {
  if (a.map === b.map) return dist(a.at, b.at);
  const wa = worldAt(places, origins, a);
  const wb = worldAt(places, origins, b);
  return wa && wb ? dist(wa, wb) : 0;
}

/** The whole length of a way, metres. */
export function routeLength(places: Record<string, MapPlaces>, origins: Record<string, [number, number]>, route: readonly RoutePoint[]): number {
  let d = 0;
  for (let i = 1; i < route.length; i++) d += legLength(places, origins, route[i - 1], route[i]);
  return d;
}

/** Where someone is who has walked `d` metres along a way: the point (in its map), and the
 *  index of the next point ahead (route.length when there). */
export function alongRoute(places: Record<string, MapPlaces>, origins: Record<string, [number, number]>, route: readonly RoutePoint[], d: number): { at: RoutePoint; next: number } {
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1];
    const b = route[i];
    const leg = legLength(places, origins, a, b);
    if (d >= leg) {
      d -= leg;
      continue;
    }
    // Part way: over a seam, on whichever side the point falls (the nearer end will do).
    const t = leg > 0 ? d / leg : 0;
    if (a.map !== b.map) return { at: t < 0.5 ? a : b, next: t < 0.5 ? i : i + 1 };
    return { at: { map: a.map, at: [a.at[0] + (b.at[0] - a.at[0]) * t, a.at[1] + (b.at[1] - a.at[1]) * t] }, next: i };
  }
  return { at: route[route.length - 1], next: route.length };
}

/** The game clock at which someone's present stop began (as they actually kept it,
 *  `startsOn`); null for those who keep no days. */
export function stopSince(p: Keeps, clock: number): number | null {
  const days = daysOf(p);
  if (!days.length) return null;
  const n = Math.floor(clock / 24);
  const t = roundDay(p, clock);
  const i = indexOn(p, days[t], n, clock - n * 24);
  if (i >= 0) return n * 24 + startsOn(p, days[t], n)[i];
  const d = (t - 1 + days.length) % days.length;
  return (n - 1) * 24 + startsOn(p, days[d], n - 1)[days[d].length - 1];
}

/** Every person's day checked against the maps: real places, hours in order, a bed to
 *  sleep in, and a way between each stop and the next. `larger`: with the player's buildings made larger and full. */
export function checkDays(places: Record<string, MapPlaces>, larger = false): string[] {
  const errs: string[] = [];
  // With the visitors' places at the inns and the bunks in the player's buildings, each as someone
  // who always has it.
  const all: [string, Keeps & { looks?: { kind: string } }][] = [...Object.entries(PEOPLE),
    ...Object.entries(INNS).flatMap(([inn, { places: at }]) => at.map((_, i): [string, Keeps & { looks: { kind: string } }] =>
      [`visitor ${inn}/${i}`, { day: visitorDay(inn, i), looks: { kind: "adventurer" } }])),
    ...Object.entries(BUILDINGS).flatMap(([b, { bunks, beds }]) => Array.from({ length: bunks + (larger ? beds.larger : beds.now) }, (_, i): [string, Keeps & { looks: { kind: string } }] =>
      [`employee ${b}/${i + 1}`, { day: companyDay(b, i + 1), looks: { kind: "adventurer" } }]))];
  for (const [id, p] of all) {
    const days = daysOf(p);
    if (!days.length) continue;
    if (p.day && p.round) errs.push(`${id}: give a day or a round, not both`);
    if (!p.looks || !DEFS[p.looks.kind as keyof typeof DEFS]) errs.push(`${id}: a day needs looks with a known kind`);
    if (!stopsOf(p).some((s) => s.sleep)) errs.push(`${id}: never sleeps (no stop with sleep: true)`);
    days.forEach((day, d) => {
      const name = p.round ? `round[${d}]` : "day";
      if (!day.length) errs.push(`${id}: an empty ${name}`);
      day.forEach((s, i) => {
        const where = `${id} ${name}[${i}]`;
        if (!(s.from >= 0 && s.from < 24)) errs.push(`${where}: from ${s.from} is not an hour of the day`);
        if (i > 0 && s.from <= day[i - 1].from) errs.push(`${where}: hours must rise through the day`);
        if (s.sit && s.sleep) errs.push(`${where}: cannot sit and sleep at once`);
        const { map, spot } = placeOf(s);
        if (!places[map]) errs.push(`${where}: no map ${map}`);
        else if (!places[map].spots[spot]) errs.push(`${where}: ${map} has no spot ${spot} (one of ${Object.keys(places[map].spots).join(", ")})`);
        const prev = placeOf(stopPrior(p, s, d)).map;
        if (places[map] && places[prev] && prev !== map && !wayOut(places, prev, map)) errs.push(`${where}: no way from ${prev} to ${map}`);
      });
    });
  }
  // A visitor's seat, or one of the company's, is nobody else's, and there is one for each.
  const inns = Object.values(INNS).flatMap((i) => i.places.map((p) => p.seat));
  const seats = new Set([...inns, ...Object.values(BUILDINGS).flatMap((b) => b.seats)]);
  for (const [id, p] of Object.entries(PEOPLE)) for (const s of stopsOf(p)) if (seats.has(s.at)) errs.push(`${id}: at ${s.at}, which is kept for ${inns.includes(s.at) ? "visitors" : "the player's people"}`);
  for (const [id, b] of Object.entries(BUILDINGS)) if (new Set(b.seats).size !== b.bunks + b.beds.larger) errs.push(`building ${id}: ${b.bunks + b.beds.larger} bunks at most, but seats for ${new Set(b.seats).size}`);
  // Two people asleep in one bed (a couple would need a bigger bed).
  const beds = new Map<string, string>();
  for (const [id, p] of all) {
    for (const s of stopsOf(p)) {
      if (!s.sleep) continue;
      const other = beds.get(s.at);
      if (other && other !== id) errs.push(`${id}: sleeps in ${s.at}, which is ${other}'s bed`);
      beds.set(s.at, id);
    }
  }
  return errs;
}

/** The hours of the night an inn must have someone up to let a bed. */
const NIGHT_HOURS = [20, 7];

/** Inns with nobody up and in the house to let a bed, at some hour of some night. */
export function checkInns(): string[] {
  return Object.entries(INNS).flatMap(([inn, { keeper, places }]) => {
    const house = places[0].seat.slice(0, places[0].seat.indexOf("/"));
    const letters = Object.values(PEOPLE).filter((p) => p.lets && p.lets === PEOPLE[keeper]?.lets);
    // Nights differ (startsOn): a few weeks of them, every tenth of an hour.
    for (let t = NIGHT_HOURS[0]; t < 24 * 21; t += 0.1) {
      const hour = t % 24;
      if (hour >= NIGHT_HOURS[1] && hour < NIGHT_HOURS[0]) continue;
      const up = letters.some((p) => {
        const stop = stopNow(p, t);
        return stop && !stop.sleep && placeOf(stop).map === house;
      });
      if (!up) return [`inn ${inn}: nobody up to let a bed at ${hourText(hour)}`];
    }
    return [];
  });
}

/** The outdoor map a map is in: itself, or for a room the one its building stands in, through as
 *  many rooms as it takes (an upstairs, by the floor below). Null if there is no way out. */
export function outdoorMap(places: Record<string, MapPlaces>, map: string): string | null {
  const seen = new Set([map]);
  // The set grows as it is walked: nearest rooms first.
  for (const id of seen) {
    if (!places[id]) continue;
    if (!places[id].interior) return id;
    for (const l of places[id].links) seen.add(l.to);
  }
  return null;
}

/** Where a stop is, in words for the almanac: "The forge, Millbrook", "The Millbrook Arms, by
 *  the fire", "Asleep, Osric's Cottage". */
export function stopText(places: Record<string, MapPlaces>, stop: Stop): string {
  const { map, spot } = placeOf(stop);
  const p = places[map];
  const name = p?.name ?? map;
  const label = p?.labels?.[spot];
  const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  if (stop.sleep) return `Asleep, ${name}`;
  if (!label) return name;
  return p?.interior ? `${name}, ${label}` : `${cap(label)}, ${name}`;
}

/** An hour as a clock time: "06:00", "13:30". */
export function hourText(hour: number): string {
  const h = Math.floor(hour) % 24;
  const m = Math.round((hour - Math.floor(hour)) * 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Whose bed a placed bed is ("<map>/<id>"), if anyone sleeps in it. */
export function bedOwner(at: string): string | null {
  for (const [id, p] of folk()) if (stopsOf(p).some((s) => s.sleep && s.at === at)) return id;
  return null;
}

/** Whether a placed bed is one an inn keeps for visitors, whoever has it now. */
export function visitorsBed(at: string): boolean {
  return Object.values(INNS).some((i) => i.places.some((p) => p.bed === at));
}
