// How an outing gets from place to place, over the whole island, with none of its maps loaded: from a
// map's way out to the way in across the edge (world.json), and within each map by its work data's
// ground (workdata.ts). Ways are kept once found.

import { BUILDINGS, COMPANY } from "../data/company";
import { DAY_SECONDS } from "../daytime";
import type { Pt } from "../mapdata";
import type { MapPlaces, WorldIndex } from "../schedule";
import { type WorkMap, loadWork } from "../workdata";
import { INNS } from "../data/hirelings";
import { type FixedPlace, type Spot, buildingOf } from "./schedule";

/** Metres of plain ground an outing covers in a game hour. */
export const PER_HOUR = (COMPANY.pace * DAY_SECONDS) / 24;
/** Game hours in so many real seconds. */
export const hoursOf = (seconds: number) => (seconds * 24) / DAY_SECONDS;

/** A stretch of a way within one map: the points walked through, in its own metres. */
export interface Leg {
  map: string;
  points: Pt[];
}
export interface Way {
  legs: Leg[];
  /** How long it takes, game hours. */
  hours: number;
}

/** A point along a way, and the share of its time gone by when they are there. */
export interface Milestone extends Spot {
  part: number;
}
/** The strides a way is looked along in, metres. */
const STRIDE = 2;

/** How much longer a way within a map is than the straight line, at a guess, to choose the maps by. */
const WINDING = 1.2;
/** Seconds to wait before asking again for work data that would not load. */
const RETRY = 10;

type Link = MapPlaces["links"][number];

const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export class Routes {
  private readonly maps = new Map<string, WorkMap>();
  /** Maps being fetched, and those that failed, by when to try again. */
  private readonly coming = new Set<string>();
  private readonly failed = new Map<string, number>();
  private readonly ways = new Map<string, Way | null>();
  private readonly timed = new WeakMap<Way, Milestone[]>();
  private readonly parts = new Map<string, number>();
  /** The way into the house each room is in (outside). */
  private readonly doors = new Map<string, Spot | null>();

  /** `arrived` is called as each map's work data comes in. */
  constructor(private readonly index: Pick<WorldIndex, "maps" | "places">, private readonly arrived: () => void = () => {}) {}

  /** Whether any work data is on its way. */
  get loading(): boolean {
    return this.coming.size > 0;
  }

  /** A map's work data; undefined, and sent for, if it is not here yet. */
  work(map: string): WorkMap | undefined {
    const here = this.maps.get(map);
    if (here || this.coming.has(map) || (this.failed.get(map) ?? 0) > Date.now()) return here;
    this.coming.add(map);
    loadWork(map).then((w) => this.maps.set(map, w), () => this.failed.set(map, Date.now() + RETRY * 1000)).finally(() => {
      this.coming.delete(map);
      this.arrived();
    });
    return undefined;
  }

  origin(map: string): Pt {
    return this.index.maps[map].origin;
  }

  /** A place out of doors in the world's own metres, and the outdoor maps with any ground within so far of it. */
  round(s: Spot, range: number): { x: number; y: number; maps: string[] } {
    const { map, at } = this.porch(s);
    const [x, y] = this.world(map, at);
    const off = (v: number, from: number, size: number) => Math.max(from - v, 0, v - from - size);
    return { x, y, maps: Object.entries(this.index.maps).filter(([, m]) => Math.hypot(off(x, m.origin[0], m.size), off(y, m.origin[1], m.size)) <= range).map(([id]) => id) };
  }

  mapName(map: string): string {
    return this.index.maps[map]?.name ?? this.index.places[map]?.name ?? map;
  }

  /** The step outside a building's front door. */
  door(building: string): Spot {
    const { map, rooms } = BUILDINGS[building];
    return { map, at: this.index.places[map].links.find((l) => l.to === rooms[0])!.at };
  }

  /** Is a map a room, or a cave: somewhere not out of doors? */
  indoors(map: string): boolean {
    return !this.index.maps[map];
  }

  /** The room whose door a place out of doors is the step of, if it is one. */
  room(s: Spot): string | undefined {
    return this.indoors(s.map) ? undefined : this.index.places[s.map].links.find((l) => this.indoors(l.to) && dist(l.at, s.at) < 0.1)?.to;
  }

  /** Where one stands on coming into a room from a map. */
  doorway(room: string, from: string): Pt | undefined {
    const { links } = this.index.places[room];
    return (links.find((l) => l.to === from) ?? links[0])?.at;
  }

  /** A "<map>/<spot>" in its map's metres. */
  spotIn(at: string): Pt | undefined {
    const [map, spot] = at.split("/");
    return this.index.places[map]?.spots[spot];
  }

  /** Where one goes, out of doors, to come to a "<map>/<spot>": the spot itself, or for one indoors the
   *  step outside the house. Null if there is no such place. */
  outside(at: string): Spot | null {
    const { places, maps } = this.index;
    const [map, spot] = at.split("/");
    if (maps[map]) return places[map].spots[spot] ? { map, at: places[map].spots[spot] } : null;
    const known = this.doors.get(map);
    if (known !== undefined) return known;
    let door: Spot | null = null;
    const rooms = [map];
    for (const room of rooms) {
      for (const [m, p] of Object.entries(places)) {
        const link = p.links.find((l) => l.to === room);
        if (!link) continue;
        if (maps[m]) door ??= { map: m, at: link.at };
        else if (!rooms.includes(m)) rooms.push(m);
      }
      if (door) break;
    }
    this.doors.set(map, door);
    return door;
  }

  /** Where one walks to for a place: itself, or for one indoors (a cave to hunt in) the step outside. */
  porch(s: Spot): Spot {
    return this.index.maps[s.map] ? s : this.outside(`${s.map}/`) ?? s;
  }

  /** Where a place is, for an outing that works from `home`. */
  spot(p: FixedPlace, home: string): Spot {
    if ("building" in p) return this.door(buildingOf(p.building, home));
    return "inn" in p ? this.outside(INNS[p.inn].places[0].seat)! : { map: p.map, at: p.at };
  }

  /** The ground nearest a point that can be walked on; undefined until the map's data is here. */
  ground(s: Spot): Spot | undefined {
    const w = this.work(s.map);
    return w && { map: s.map, at: w.nearest(s.at) };
  }

  /** The way between two places; null if there is none, undefined while data for it is on its way. */
  way(from: Spot, to: Spot): Way | null | undefined {
    const key = [from.map, ...from.at, to.map, ...to.at].join();
    const known = this.ways.get(key);
    if (known !== undefined) return known;
    const a = this.ground(this.porch(from));
    const b = this.ground(this.porch(to));
    if (!a || !b) return undefined;
    const way = this.find(a, b);
    if (way !== undefined) this.ways.set(key, way);
    return way;
  }

  /** A way as it is walked, a stride at a time: they are quicker on a road than through a bog. */
  milestones(way: Way): Milestone[] {
    let list = this.timed.get(way);
    if (!list) {
      list = [];
      let gone = 0;
      for (const { map, points } of way.legs) {
        const w = this.work(map)!;
        list.push({ map, at: points[0], part: gone });
        for (let k = 1; k < points.length; k++) {
          const [a, b] = [points[k - 1], points[k]];
          const far = dist(a, b);
          const n = Math.max(1, Math.ceil(far / STRIDE));
          for (let i = 1; i <= n; i++) {
            const at: Pt = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n];
            gone += far / n / (w.speedAt(at[0], at[1]) || 1);
            list.push({ map, at, part: gone });
          }
        }
      }
      for (const m of list) m.part /= gone || 1;
      this.timed.set(way, list);
    }
    return list;
  }

  /** Where someone on a way is with a share of its time gone; or, `behind` so many strides back along it. */
  along(way: Way, part: number, behind = 0): Spot {
    const list = this.milestones(way);
    let lo = 0;
    let hi = list.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (list[mid].part < part) lo = mid + 1;
      else hi = mid;
    }
    const i = Math.max(0, lo - 1);
    const a = list[Math.max(0, i - behind)];
    const b = list[Math.max(0, Math.max(0, lo) - behind)];
    const span = list[lo].part - list[i].part;
    const t = span ? Math.max(0, Math.min(1, (part - list[i].part) / span)) : 1;
    return a.map === b.map ? { map: a.map, at: [a.at[0] + (b.at[0] - a.at[0]) * t, a.at[1] + (b.at[1] - a.at[1]) * t] } : b;
  }

  private find(from: Spot, to: Spot): Way | null | undefined {
    const stops = this.stops(from, to);
    if (!stops) return null;
    // Every map on the way is sent for at once.
    if (stops.map(([a]) => this.work(a.map)).some((w) => !w)) return undefined;
    const legs: Leg[] = [];
    let effort = 0;
    let last: Pt | null = null;
    for (const [a, b] of stops) {
      const w = this.work(a.map)!;
      const leg = w.way({ x: a.at[0], y: a.at[1] }, { x: b.at[0], y: b.at[1] });
      if (!leg) return null;
      effort += leg.effort;
      if (last) effort += dist(last, this.world(a.map, a.at));
      last = this.world(b.map, b.at);
      legs.push({ map: a.map, points: leg.points.map((p) => [p.x, p.y]) });
    }
    return { legs, hours: effort / PER_HOUR };
  }

  /** Which part of its map (partsOf in tools/work.ts) a place is on: 1, but on the few maps that are
   *  cut in several. */
  private part(s: Spot): number {
    const links = this.index.places[s.map].links;
    if (!links.some((l) => l.part !== undefined)) return 1;
    const key = [s.map, ...s.at].join();
    let part = this.parts.get(key);
    if (part === undefined) {
      const w = this.work(s.map)!;
      const at = { x: s.at[0], y: s.at[1] };
      part = links.find((l) => w.way(at, { x: l.at[0], y: l.at[1] }))?.part ?? 0;
      this.parts.set(key, part);
    }
    return part;
  }

  /** The stretches to walk, map by map: the shortest chain of ways out and ways in (Dijkstra over
   *  them). Null if there is none. */
  private stops(from: Spot, to: Spot): [Spot, Spot][] | null {
    const { places, maps } = this.index;
    const start = this.part(from);
    const goal = this.part(to);
    if (from.map === to.map && start === goal) return [[from, to]];
    interface Node { map: string; link: number; cost: number; back: Node | null; done?: true }
    const nodes = new Map<string, Node>();
    const reach = (map: string, link: number, cost: number, back: Node | null) => {
      const key = `${map}/${link}`;
      const n = nodes.get(key);
      if (!n) nodes.set(key, { map, link, cost, back });
      else if (!n.done && cost < n.cost) Object.assign(n, { cost, back });
    };
    const outside = (map: string, part: number) => places[map].links.map((l, link) => ({ l, link })).filter(({ l }) => maps[l.to] && (l.part ?? 1) === part);
    for (const { l, link } of outside(from.map, start)) reach(from.map, link, dist(from.at, l.at) * WINDING, null);
    /** The best way into the goal's map so far, and what it costs to the goal itself. */
    let best: { cost: number; by: Node; back: Link } | null = null;
    for (;;) {
      let n: Node | null = null;
      for (const x of nodes.values()) if (!x.done && (!n || x.cost < n.cost)) n = x;
      if (!n || (best && best.cost <= n.cost)) break;
      n.done = true;
      const out = places[n.map].links[n.link];
      const back = this.entry(n.map, out);
      if (!back) continue;
      const over = n.cost + dist(this.world(n.map, out.at), this.world(out.to, back.at));
      if (out.to === to.map && (back.part ?? 1) === goal) {
        const cost = over + dist(back.at, to.at) * WINDING;
        if (!best || cost < best.cost) best = { cost, by: n, back };
      }
      for (const { l, link } of outside(out.to, back.part ?? 1)) if (l.to !== n.map) reach(out.to, link, over + dist(back.at, l.at) * WINDING, n);
    }
    if (!best) return null;
    const way: [Spot, Spot][] = [[{ map: to.map, at: best.back.at }, to]];
    for (let k: Node | null = best.by; k; k = k.back) {
      const leave: Spot = { map: k.map, at: places[k.map].links[k.link].at };
      const b: Node | null = k.back;
      way.unshift([b ? { map: k.map, at: this.entry(b.map, places[b.map].links[b.link])!.at } : from, leave]);
    }
    return way;
  }

  private world(map: string, at: Pt): Pt {
    const o = this.origin(map);
    return [at[0] + o[0], at[1] + o[1]];
  }

  /** The way into the next map for someone who leaves one by a way out: the nearest of those back. */
  private entry(from: string, out: Link): Link | null {
    const at = this.world(from, out.at);
    const far = (l: Link) => dist(this.world(out.to, l.at), at);
    return this.index.places[out.to].links.filter((l) => l.to === from).reduce<Link | null>((a, b) => (a && far(a) <= far(b) ? a : b), null);
  }
}
