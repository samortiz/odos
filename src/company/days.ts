// The days the company gives people. Someone who works for the player lives in the building they
// work from: with nothing to do, they sit at its table, take a turn outside, stand about and sleep
// in their bunk (IDLE_HOURS, and each building's seats, stands and walks, in data/company.ts).
//
// Where anyone's day comes from is settled in one place, personOf and folk (people/index.ts): a
// day given here comes before the one in their file, and before a visitor's at an inn.

import { BUILDINGS, IDLE_HOURS } from "../data/company";
import type { Stop } from "../schedule";
import type { Company } from "./company";

const days = new Map<string, Stop[]>();

/** Where a bunk is: in the building's last room, upstairs if there is one. */
export const bunkAt = (building: string, bunk: number) => `${BUILDINGS[building].rooms.at(-1)}/bunk_${bunk}`;

/** The day of whoever has a bunk, with no work to go to (the same stops each time: living.ts tells
 *  one stop from the next by identity). */
export function companyDay(building: string, bunk: number): Stop[] {
  const key = `${building}/${bunk}`;
  let day = days.get(key);
  if (!day) {
    const b = BUILDINGS[building];
    const turn = <T>(of: T[]) => of[(bunk - 1) % of.length];
    const h = turn(IDLE_HOURS);
    const sit = (from: number): Stop => ({ from, at: turn(b.seats), doing: "table", sit: true });
    day = [
      sit(h.up), { from: h.out, at: turn(b.walks), doing: "walk", wander: 3, acts: ["talk"] },
      { from: h.back, at: turn(b.stands), doing: "room", wander: 1.2, acts: ["talk"] }, sit(h.sit),
      { from: h.bed, at: bunkAt(building, bunk), sleep: true },
    ];
    days.set(key, day);
  }
  return day;
}

let source: () => Company | null = () => null;

/** Where dayGiven finds the player's people: the game's company, whichever is in play. */
export function employeesFrom(where: () => Company): void {
  source = where;
}

/** The day the company gives someone, if they work for it; null while they are out at work, and
 *  so nowhere a day would have them (ledger.ts). */
export function dayGiven(id: string): Stop[] | null | undefined {
  const c = source();
  const e = c?.employees[id];
  return e && (c!.outWith(id) ? null : companyDay(e.building, e.bunk));
}

/** The front door of the building someone works from, as the map it opens on, if they have come
 *  home from work since a clock: they are coming in by it. */
export function backSince(id: string, clock: number): string | null {
  const c = source();
  const e = c?.employees[id];
  return e?.back !== undefined && e.back >= clock && !c!.outWith(id) ? BUILDINGS[e.building].map : null;
}
