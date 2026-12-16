// The wild creatures killed or hurt, as they are remembered (People.wild, by map and spawn slot):
// when the dead are back, and how far the hurt have mended. The maps about the player go by it
// (living.ts), and so do the company's people elsewhere (company/danger.ts).

import { DEFS } from "./data/creatures";
import { DAY_SECONDS } from "./daytime";
import type { SheetKey } from "./defs";
import type { People, WildState } from "./talk";

/** Game hours before a wild creature that was killed comes back (on or off its map). */
export const RESPAWN_HOURS = 24;
/** Share of its max HP a hurt wild creature mends a game hour while nobody is about. */
const WILD_MEND = 0.08;

/** Game hours before a killed creature of this kind comes back: its def's `respawn` (real
 *  seconds), or RESPAWN_HOURS. */
function respawnHours(key: SheetKey): number {
  const secs = DEFS[key]?.respawn;
  return secs ? (24 * secs) / DAY_SECONDS : RESPAWN_HOURS;
}

/** Whether a creature of a map's that died at `dead` is to be back at a clock. */
export function isBack(people: People, key: SheetKey, map: string, dead: number, clock: number): boolean {
  return clock >= dead + respawnHours(key) || people.wantedBack(key, map, dead);
}

/** The HP of one left hurt, less what it has mended by a clock. */
export function mendedHp(key: SheetKey, rec: WildState, clock: number): number {
  const def = DEFS[key];
  if (rec.hp === undefined) return def.maxHp;
  const hours = Math.max(0, clock - (rec.at ?? clock));
  const mended = def.unmending ? 0 : def.regen ? Infinity : def.maxHp * WILD_MEND * hours;
  return Math.max(1, Math.min(def.maxHp, Math.round(rec.hp + mended)));
}

/** The HP of the creature in a spawn slot at a clock: 0 while it is dead. */
export function wildHp(people: People, key: SheetKey, map: string, slot: string, clock: number): number {
  const rec = people.wild[map]?.[slot];
  if (!rec) return DEFS[key].maxHp;
  if (rec.dead !== undefined) return isBack(people, key, map, rec.dead, clock) ? DEFS[key].maxHp : 0;
  return mendedHp(key, rec, clock);
}
