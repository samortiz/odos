// Where each one out with an outing is at a clock, and what they are doing there, to a step. It is read off
// the ledger's own state (ledger.ts), so whoever shows them (live.ts, the island map) shows what is
// happening. Docs: docs/company.md, Outings in sight.

import { BUILDINGS } from "../data/company";
import type { Pt } from "../mapdata";
import type { Outing } from "./company";
import type { Ledger } from "./ledger";
import { type Spot, type Step, isDeal, isWork } from "./schedule";

/** What someone is seen to do. */
export type Doing = "walk" | "stand" | "gather" | "fish" | "chop" | "hunt" | "camp";

export interface Post extends Spot {
  doing: Doing;
  /** What they turn to: the plant, the water, the fire. */
  face?: Pt;
}

export interface Whereabouts {
  /** Where the outing is, out of doors (by the door, if it is inside somewhere). */
  at: Spot;
  /** The room they are in, if they are. */
  room?: string;
  posts: Record<string, Post>;
}

/** Those on the road go one behind another, so many strides (Routes.milestones) apart. */
const FILE = 1;
/** How far apart people stand about, metres from the middle. */
const ABOUT = 1.3;
/** How far from someone at work the others keep watch. */
const WATCH = 3;

const DOING = { forage: "gather", fish: "fish", chop: "chop", hunt: "hunt" } as const;

export function whereabouts(l: Ledger, c: Outing, clock: number): Whereabouts | null {
  if (!c.out.length || !c.where) return null;
  const s = c.shift;
  const step: Step | undefined = s?.steps[s.step];
  const posts: Record<string, Post> = {};
  const ring = (id: string, map: string, at: Pt, far: number, doing: Doing, face?: Pt) => {
    const a = ((c.out.indexOf(id) + 0.5) / c.out.length) * Math.PI * 2;
    posts[id] = { map, at: [at[0] + Math.cos(a) * far, at[1] + Math.sin(a) * far], doing, ...(face ? { face } : {}) };
  };

  // On the way.
  if (s?.walk && clock >= s.leave!) {
    const w = s.walk;
    const way = w.hours > 0 ? l.routes.way(w.from, w.to) : null;
    if (way) {
      // (Held up, they are still at what held them up.)
      const passed = w.passed ? l.danger.along(way)[w.passed - 1]?.part ?? 0 : 0;
      const part = Math.min(1, Math.max(passed, 1 - (s.arrive! - clock) / w.hours));
      c.out.forEach((id, i) => (posts[id] = { ...l.routes.along(way, part, i * FILE), doing: "walk" }));
      return { at: l.routes.along(way, part), posts };
    }
  }
  const here = s?.walk ? s.walk.from : c.where;

  // At work out of doors (or in a cave).
  if (s && step && isWork(step) && s.leave !== undefined && !s.walk) {
    const { map, at } = l.ground(step) ?? step.at;
    const w = l.routes.work(map);
    const doing = DOING[step.do];
    let middle = at;
    if (step.do === "hunt") {
      middle = s.hunt?.at ?? at;
      for (const id of c.out) ring(id, map, middle, ABOUT, "hunt");
    } else {
      const busy = Object.entries(s.hands ?? {}).filter(([, h]) => !h.done && (h.plant !== undefined || h.cast !== undefined));
      const plant = (k: number): Pt | undefined => {
        const p = w?.plants.find((q) => q.index === k);
        return p && [p.at.x, p.at.y];
      };
      for (const [id, h] of busy) {
        const cast = h.cast !== undefined ? w?.fishing[h.cast]?.cast : undefined;
        posts[id] = { map, at: h.at, doing, face: cast ? [cast.x, cast.y] : h.plant !== undefined ? plant(h.plant) : undefined };
      }
      const lead = busy[0]?.[1] ?? Object.values(s.hands ?? {})[0];
      if (lead) middle = lead.at;
      // Whoever is done stays where they left off; those who can't do it keep watch.
      for (const [id, h] of Object.entries(s.hands ?? {})) if (h.done) posts[id] = { map, at: h.at, doing: "stand" };
      for (const id of c.out) if (!posts[id]) ring(id, map, middle, busy.length ? WATCH : ABOUT, "stand");
    }
    return { at: l.routes.porch({ map, at: middle }), ...(l.routes.indoors(map) ? { room: map } : {}), posts };
  }

  // Resting, waiting or busy with something, inside if the place is a house's door.
  const waiting = !!s && !!step && isDeal(step) && !s.walk && s.begin !== undefined && clock < s.begin;
  const room = c.open && !s ? undefined : waiting ? undefined : l.routes.room(here);
  if (room) {
    const own = Object.entries(BUILDINGS).find(([, b]) => b.rooms.includes(room));
    const spot = own && l.routes.spotIn(own[1].stands[0]);
    for (const id of c.out) ring(id, room, spot ?? l.routes.doorway(room, here.map) ?? [0, 0], ABOUT, "stand");
    return { at: here, room, posts };
  }
  const camp = !s;
  // (Not across the doorstep.)
  const clear = l.routes.room(here) ? 3 : ABOUT;
  for (const id of c.out) ring(id, here.map, here.at, camp ? Math.max(clear, 1.6) : clear, camp ? "camp" : "stand", camp ? here.at : undefined);
  return { at: l.routes.porch(here), ...(l.routes.indoors(here.map) ? { room: here.map } : {}), posts };
}
