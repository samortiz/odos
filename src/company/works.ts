// Work on the player's buildings (docs/company.md, Improving a building): making one larger, putting in beds, and
// setting up things to work at. A builder (BUILDERS in data/company.ts) is paid for it in talk (people/works.ts),
// and it is done some days later, while the player is out of the house (Game.tendWorks). What it costs is WORKS
// and BUILDINGS in data/company.ts.
//
// A larger building has another map for each of its rooms, `<room>_larger`, which is loaded in the room's place
// and goes by its name, so that everything kept by map (chests, fixtures, days) goes on as it was. A room's map has
// every bed there could be in it; those not bought are left out as it is loaded (`roomAsBuilt`).

import { BUILDINGS, WORKS } from "../data/company";
import type { CompiledMap } from "../mapdata";
import { ITEMS } from "../rpg";
import { type Company, type Owned, isBunk } from "./company";

/** The map of a room once its building has been made larger. */
export const LARGER = "_larger";

export const isImprovement = (what: string): boolean => what === "larger" || what === "bed" || !!ITEMS[what]?.fixture;

/** What a piece of work on a building costs, and the days it takes. */
export function workTerms(building: string, what: string): { price: number; days: number } {
  if (what === "larger") return { price: BUILDINGS[building].larger, days: WORKS.larger.days };
  if (what === "bed") return WORKS.bed;
  return { price: Math.round((ITEMS[what].value * (1 + WORKS.fixture.fitting)) / 5) * 5, days: WORKS.fixture.days };
}

/** Why some work can't be done on a building of the player's now; null if it can. */
export function workBar(c: Company, building: string, what: string): string | null {
  const b = c.buildings[building];
  if (!b) return "That building is not yours";
  const under = (b.works ?? []).filter((w) => w.what === what).length;
  if (what === "larger") return b.larger ? "It is as large as it can be" : under ? "The work is under way" : null;
  if (what === "bed") {
    const { now, larger } = BUILDINGS[building].beds;
    if ((b.beds ?? 0) + under < (b.larger ? larger : now)) return null;
    return b.larger ? "There is no room for another" : "There is no room until it is made larger";
  }
  return null;
}

/** Work on a building is begun, and will be done in its days. (Its price is taken by the conversation.) */
export function beginWork(c: Company, building: string, what: string, clock: number): void {
  (c.buildings[building].works ??= []).push({ what, done: clock + workTerms(building, what).days * 24 });
}

/** Everything due by a clock is done, but in the building the player is in (`here`). Returns the buildings
 *  something was done to. */
export function finishWorks(c: Company, clock: number, here: string | null): string[] {
  const out: string[] = [];
  for (const [id, b] of Object.entries(c.buildings)) {
    const due = id === here ? [] : (b.works ?? []).filter((w) => w.done <= clock);
    if (!due.length) continue;
    b.works = b.works!.filter((w) => !due.includes(w));
    if (!b.works.length) delete b.works;
    for (const w of due) {
      finish(b, BUILDINGS[id].rooms, w.what);
      c.tell(w.done, { kind: "built", building: id, text: doneText(id, w.what) });
    }
    out.push(id);
  }
  return out;
}

function finish(b: Owned, rooms: string[], what: string): void {
  const changed = (...of: string[]) => (b.changed = [...new Set([...(b.changed ?? []), ...of])]);
  if (what === "larger") {
    b.larger = true;
    changed(...rooms);
  } else if (what === "bed") {
    b.beds = (b.beds ?? 0) + 1;
    changed(rooms.at(-1)!);
  } else (b.brought ??= []).push(what);
}

function doneText(building: string, what: string): string {
  const { name } = BUILDINGS[building];
  if (what === "larger") return `The work is done: there is more room in ${name}`;
  return what === "bed" ? `There is another bed in ${name}` : `The ${ITEMS[what].name.toLowerCase()} has come to ${name}`;
}

/** Work under way, for the desk: "Another bed, tomorrow". */
export function workText(w: { what: string; done: number }, clock: number): string {
  const name = w.what === "larger" ? "Being made larger" : w.what === "bed" ? "Another bed" : ITEMS[w.what]?.name ?? w.what;
  const days = Math.ceil((w.done - clock) / 24);
  return `${name}: ${days <= 0 ? "ready when you are out" : days === 1 ? "within a day" : `${days} days to go`}`;
}

/** The file a room's map is in: its own, or that of the larger room. */
export function roomFile(c: Company, room: string): string {
  const building = c.at(room);
  return building && c.buildings[building].larger ? room + LARGER : room;
}

/** A room's map without the beds that have not been bought. */
export function roomAsBuilt(c: Company, data: CompiledMap): CompiledMap {
  const building = c.at(data.id);
  if (!building) return data;
  const out = new Set(data.named.filter((n) => isBunk(n.id) && Number(n.id.slice(5)) > c.bunks(building)).map((n) => n.prop));
  if (!out.size) return data;
  const kept: number[] = [];
  const now = new Map<number, number>();
  for (let i = 0; i < data.props.length / 4; i++) {
    if (out.has(i)) continue;
    now.set(i, now.size);
    kept.push(...data.props.slice(i * 4, i * 4 + 4));
  }
  const gone = new Set(data.named.filter((n) => out.has(n.prop)).map((n) => n.id));
  return {
    ...data, props: kept,
    named: data.named.filter((n) => !out.has(n.prop)).map((n) => ({ ...n, prop: now.get(n.prop)! })),
    spots: Object.fromEntries(Object.entries(data.spots ?? {}).filter(([id]) => !gone.has(id))),
  };
}
