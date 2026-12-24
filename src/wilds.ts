// The wild creatures killed or hurt, as they are remembered (People.wild, by map and spawn slot):
// when the dead are back, and how far the hurt have mended. The maps about the player go by it
// (living.ts), and so do the company's people elsewhere (company/danger.ts).

import { DEFS } from "./data/creatures";
import { DAY_SECONDS } from "./daytime";
import type { Might } from "./character";
import type { SheetKey } from "./defs";
import { sewerOf, strength } from "./sewers";
import type { People, WildState } from "./talk";

/** Game hours before a wild creature that was killed comes back (on or off its map). */
export const RESPAWN_HOURS = 24;
/** Share of its max HP a hurt wild creature mends a game hour while nobody is about. */
const WILD_MEND = 0.08;

/** Game hours before a killed creature of this kind comes back: its def's `awayDays`, or its `respawn`
 *  (real seconds), or RESPAWN_HOURS. */
export function respawnHours(key: SheetKey): number {
  const days = DEFS[key]?.awayDays;
  if (days) return 24 * days;
  const secs = DEFS[key]?.respawn;
  return secs ? (24 * secs) / DAY_SECONDS : RESPAWN_HOURS;
}

/** Whether a kind is so quick to come back that it does so even with the player by (its def's `respawn`). */
export const quickBack = (key: SheetKey) => !!DEFS[key]?.respawn;

/** Whether a creature of a map's that died at `dead` is to be back at a clock. */
export function isBack(people: People, key: SheetKey, map: string, dead: number, clock: number): boolean {
  if (sewerOf(map)) return false;  // the dead stay dead for as long as the run lasts
  if (people.killedFor(key, map, dead)) return false;
  return clock >= dead + respawnHours(key) || people.wantedBack(key, map, dead);
}

/** What a map multiplies its wild creatures' HP, damage and XP by, and the level they are shown at: only the
 *  floors of the sewers do (sewers.ts, strength). */
export function mightOn(map: string | undefined): Might | undefined {
  const f = map && sewerOf(map);
  return f ? { level: f.level, ...strength(f.level) } : undefined;
}

/** A kind's whole HP on a map. */
export const wholeHp = (key: SheetKey, map: string) => Math.round(DEFS[key].maxHp * (mightOn(map)?.hp ?? 1));

/** The HP of one left hurt on a map, less what it has mended by a clock. */
export function mendedHp(key: SheetKey, map: string, rec: WildState, clock: number): number {
  const def = DEFS[key];
  const whole = wholeHp(key, map);
  if (rec.hp === undefined) return whole;
  const hours = Math.max(0, clock - (rec.at ?? clock));
  const mended = def.unmending ? 0 : def.regen ? Infinity : whole * WILD_MEND * hours;
  return Math.max(1, Math.min(whole, Math.round(rec.hp + mended)));
}

/** The HP of the creature in a spawn slot at a clock: 0 while it is dead. */
export function wildHp(people: People, key: SheetKey, map: string, slot: string, clock: number): number {
  const rec = people.wild[map]?.[slot];
  if (!rec) return wholeHp(key, map);
  if (rec.dead !== undefined) return isBack(people, key, map, rec.dead, clock) ? wholeHp(key, map) : 0;
  return mendedHp(key, map, rec, clock);
}
