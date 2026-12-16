// How far the player's people are to be counted on. Someone's steadiness, from 0 to 1, comes of their rank,
// their temper, something of their own, and how they feel about the player. Each morning it settles whether
// they turn up, how late, and whether they work with a will; and before a fight whether they stand. Docs:
// docs/company.md, Reliability. The numbers are in COMPANY.character.
//
// Nothing of it is saved but what came of it (Employee.record): it is worked out from the person and the day,
// so that it comes out the same however the clock got there.

import { COMPANY } from "../data/company";
import { RANKS, TEMPERS } from "../data/hirelings";
import { mulberry32 } from "../map";
import type { People } from "../talk";
import type { Shift } from "./company";

const C = COMPANY.character;

/** A seed of an id, a day and a count. */
export function seed(id: string, day: number, n: number): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  for (const v of [day, n]) {
    h = Math.imul(h ^ (v + 0x9e3779b9), 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
  }
  return h >>> 0;
}

/** Someone's steadiness now, thinking so well of the player. */
export function steadiness(people: People, id: string, opinion: number): number {
  const s = people.strangers[id];
  const own = s ? RANKS[s.rank].steady + TEMPERS[s.temper].steady : C.townsfolk;
  const roll = mulberry32(seed(`${id}~`, 0, 0))() * 2 - 1;
  return Math.min(C.most, Math.max(C.least, own + C.spread * roll + (C.mood * opinion) / 100));
}

/** That in words. */
export const steadyWord = (steady: number): string => C.words.find(([from]) => steady >= from)![1];

export type Slip = "absent" | "late" | "slack";

/** What goes wrong with someone one morning, if anything does; and for one who is late, by how many hours. */
export function morning(id: string, day: number, steady: number): { slip: Slip; hours: number } | null {
  const rng = mulberry32(seed(`${id}~`, day, 1));
  let r = rng();
  for (const slip of ["late", "slack", "absent"] as const) {
    r -= C.slips[slip] * (1 - steady);
    if (r < 0) return { slip, hours: slip === "late" ? C.late[0] + rng() * (C.late[1] - C.late[0]) : 0 };
  }
  return null;
}

/** How fast some of an outing get on today, beside how they would at their best. */
export function paceOf(s: Shift, ids: string[]): number {
  const each = ids.map((id) => (s.slack?.includes(id) ? C.slack : 1) * (s.tired ? C.tired : 1));
  return each.reduce((a, b) => a + b, 0) / Math.max(1, each.length);
}
