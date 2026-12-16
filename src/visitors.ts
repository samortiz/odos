// Visitors at the inns: the people for hire (strangers.ts) who turn up, stay some nights and
// move on. Each inn keeps a few places for them (INNS in data/hirelings.ts: a seat, a bed and
// somewhere to walk), and someone with a place has a day like anyone else's (Stranger.stay,
// strangers.ts), so living.ts puts them in the maps and walks them about.
//
// Nothing here looks at where the player is: who is staying is worked out from the clock, as it
// moves on or jumps (a night's sleep). A place is empty from the morning someone leaves, or from
// when they are hired or killed, until the next one comes of an afternoon (People.vacant). The
// places `kept` are not for these, but for those who answer the player's notices (company/notices.ts).

import { INNS, STAYS } from "./data/hirelings";
import { PEOPLE, folk, personOf } from "./people";
import { doingAt, placeOf, stopNow } from "./schedule";
import { type Stranger, makeStranger } from "./strangers";
import type { People } from "./talk";

const placeKey = (inn: string, place: number) => `${inn}/${place}`;
export const between = (rng: () => number, [lo, hi]: readonly [number, number]) => lo + rng() * (hi - lo);

/** The morning `nights` days after a clock, at the hour folk set out. */
export function departure(rng: () => number, from: number, nights: readonly [number, number]): number {
  const n = Math.floor(between(rng, [nights[0], nights[1] + 1]));
  return (Math.floor(from / 24) + n) * 24 + between(rng, STAYS.leaveHour);
}

/** When the next visitor comes to a place empty since a clock. */
function arrival(rng: () => number, since: number): number {
  let at = Math.floor(since / 24) * 24 + between(rng, STAYS.comeHour);
  if (at < since + STAYS.gap) at += 24;
  return rng() < STAYS.slow ? at + 24 : at;
}

/** Who has a place at an inn (staying, or on their way back to it). */
export function holder(people: People, inn: string, place: number): Stranger | undefined {
  return Object.values(people.strangers).find((s) => s.stay?.inn === inn && s.stay.place === place);
}

/** Those who hire out from the inn someone keeps, and are free: who, and where they are now, in words. */
export function forHire(people: People, keeper: string): { id: string; where: string }[] {
  const bar = stopNow(personOf(keeper), people.clock);
  return folk().flatMap(([id, def]) => {
    const stop = stopNow(def, people.clock);
    if (!def.companion?.paid || def.companion.inn !== keeper || !stop || people.all[id]?.dead || people.party.some((m) => m.id === id) || people.company.employees[id]) return [];
    return [{ id, where: stop.sleep ? "abed" : bar && placeOf(stop).map === placeOf(bar).map ? "in the room now" : doingAt(stop) === "walk" ? "out for a walk" : "out just now" }];
  });
}

/**
 * Brings the inns up to the clock: those whose stay is over, or who have been hired or killed,
 * give up their place, and new visitors take the empty ones. `busy` says who can't go just now
 * (the player is talking with them). Returns whether anyone came or went.
 */
export function tendVisitors(people: People, rng: () => number, busy: (id: string) => boolean = () => false): boolean {
  const clock = people.clock;
  let changed = false;
  for (const s of Object.values(people.strangers)) {
    const stay = s.stay;
    if (!stay) continue;
    const key = placeKey(stay.inn, stay.place);
    const taken = !!people.all[s.id]?.dead || people.party.some((m) => m.id === s.id) || !!people.company.employees[s.id];
    if (!INNS[stay.inn]?.places[stay.place]) s.stay = undefined;  // a place there no longer is
    else if (taken || (stay.until <= clock && !busy(s.id))) {
      s.stay = undefined;
      if (!INNS[stay.inn].places[stay.place].kept) people.vacant[key] = arrival(rng, taken ? clock : stay.until);
    } else if (stay.from !== undefined && stay.from <= clock) stay.from = undefined;
    else continue;
    changed = true;
  }
  for (const [inn, def] of Object.entries(INNS)) {
    def.places.forEach((at, place) => {
      if (at.kept || holder(people, inn, place)) return;
      const key = placeKey(inn, place);
      // The first time, the inns are as they would be on any day: most places taken, by people
      // part way through their stay.
      let due = people.vacant[key] ?? (rng() < STAYS.full ? clock : arrival(rng, clock));
      let until = departure(rng, due, STAYS.nights);
      // Those who would have come and gone while the player was not looking.
      while (until <= clock) {
        due = arrival(rng, until);
        until = departure(rng, due, STAYS.nights);
      }
      people.vacant[key] = due;
      if (due > clock) return;
      delete people.vacant[key];
      const s = makeStranger(rng, { inn, taken: Object.values(people.strangers), keeperName: (id) => PEOPLE[id].name });
      s.stay = { inn, place, until };
      people.strangers[s.id] = s;
      changed = true;
    });
  }
  return changed;
}

/**
 * Someone who has left the party, or the player's company, alive goes back to the inn they hired out from for a few days
 * (STAYS.back), after `travel` game hours on the road. If no place is free, a visitor the player
 * has had nothing to do with moves on to make room, or else whoever would have gone soonest.
 */
export function backToInn(people: People, rng: () => number, id: string, travel: number): void {
  const s = people.strangers[id];
  const home = s && Object.entries(INNS).find(([, i]) => i.keeper === s.inn);
  if (!home) return;
  const [inn, def] = home;
  const who = def.places.filter((p) => !p.kept).map((p) => holder(people, inn, def.places.indexOf(p)));
  let place = who.findIndex((x) => !x || x.id === id);
  if (place < 0) {
    const last = (x: Stranger) => x.stay!.until + (people.acquainted(x.id) ? 1e6 : 0);
    place = who.reduce((best, x, i) => (last(x!) < last(who[best]!) ? i : best), 0);
    who[place]!.stay = undefined;
  }
  delete people.vacant[placeKey(inn, place)];
  const from = people.clock + travel;
  s.stay = { inn, place, from: travel > 0 ? from : undefined, until: departure(rng, from, STAYS.back) };
}
