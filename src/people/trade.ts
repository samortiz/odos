// Helpers for the people who teach trades (fishing, woodcutting, butchery, skinning) and buy
// what the trades bring in.

import { DISHES } from "../data/dishes";
import { ITEMS } from "../rpg";
import { FISH } from "../data/fish";
import { GEMS, MINERAL_ITEMS, type Metal, ingotId, oreId } from "../data/minerals";
import type { ShopDef } from "../market";
import type { SkillId, Tool } from "../rpg";
import type { Cond, Line, Option, TalkNode } from "../talk";

/** What a person pays for goods, at `share` of their local price apiece (PAYS in data/market.ts;
 *  default the shop's `share`, or PAYS.dealer; opinion shades it further), for a shop's `buys`.
 *  Whoever buys a good buys its prime grade too (a big fish, a prime cut, a fine hide). */
export function buys(items: string[], share?: number): NonNullable<ShopDef["buys"]> {
  const all = [...new Set(items.flatMap((id) => (ITEMS[`prime_${id}`] ? [id, `prime_${id}`] : [id])))];
  return all.map((item) => (share === undefined ? { item } : { item, share }));
}

/** Every potion, at every strength, for those who buy them (apothecaries, herbwives, healers,
 *  general stores). */
export const DRAUGHTS: string[] = Object.keys(ITEMS).filter((id) => ITEMS[id].draught);

/** Every dish the pot makes, for those who buy cooked food (inns, bakers, general stores). */
export const DISH_IDS: string[] = Object.keys(DISHES).filter((id) => !DISHES[id].good);

const metal = (...of: Metal[]) => of.flatMap((m) => [oreId(m), ingotId(m)]);
/** Copper and iron, as ore and as ingots, for the smiths. */
export const BASE_METALS: string[] = metal("copper", "iron");
/** Silver, gold and mithril, and every gem, rough or cut, for the bank. */
export const PRECIOUS: string[] = [...metal("silver", "gold", "mithril"), ...Object.keys(MINERAL_ITEMS).filter((id) => Object.keys(GEMS).some((g) => id === g || id.startsWith(`${g}_`) || id.startsWith(`rough_${g}_`)))];

/** Fish of the sea (mackerel, flounder, bass): cheap where the boats land them, in Gullhaven,
 *  and dear inland. */
export const SEA_FISH: string[] = FISH.filter((f) => f.where.sea).map((f) => f.id);

/** A lesson a teacher gives (`lessons`): a trade taught from nothing (no `to`: level 1, the
 *  `teach` effect) or a skill the player knows raised to `to` (the `boost` effect). */
export interface Lesson {
  skill: SkillId;
  /** The level a lesson raises the skill to; left out, the trade is taught. */
  to?: number;
  /** The player must have the skill at this level already. */
  from?: number;
  /** What the player asks ("Teach me to fish"). Never a price: the conversation adds it. */
  ask: string;
  /** Copper for the lesson alone. */
  price: number;
  /** A trade's tool: the player needs one (`tool`), or buys `item` from the teacher with the
   *  lesson for `with` copper in all. A rod must be in hand to count as one (Hero.hasTool), so
   *  carrying one is enough here. */
  tool?: { tool: Tool; item: string; with: number; buy: string };
  /** What the trade is worked at (data/fixtures.ts), sold at its own worth to whoever has the skill: what the player
   *  asks, and what the teacher says as it is handed over. */
  fixture?: { item: string; ask: string; done: string };
  /** Anything more the lesson needs (opinion, the teacher at work). */
  if?: Cond;
  /** What the teacher says once it is taught. */
  done: string;
}

/** A teacher's lessons as conversation nodes: `id` (their offer, saying `say`, with an answer
 *  for each lesson the player could still take) and a node after each lesson, all leading
 *  back to `back`. Spread into the person's `nodes`, with an answer leading to `id` in their
 *  hub. */
export function lessons(id: string, say: Line | Line[], list: Lesson[], back = "hub"): Record<string, TalkNode> {
  const nodes: Record<string, TalkNode> = {};
  const options: Option[] = [];
  for (const l of list) {
    // A teacher may give the same skill twice, from nothing and further on: each has words of its own.
    const after = `${id}_${l.skill}${l.to === undefined ? "" : `_${l.to}`}`;
    nodes[after] = { say: l.done, options: [{ text: "Something else.", goto: back }, { text: "Farewell." }] };
    if (l.to === undefined) {
      const t = l.tool;
      const own: Cond = t ? (t.tool === "rod" ? { has: t.item } : { tool: t.tool }) : {};
      if (t) {
        options.push({
          text: t.buy, if: { ...l.if, knows: [l.skill, false], lacks: t.item },
          buy: { item: t.item, price: t.with }, do: { teach: l.skill, opinion: 3 }, goto: after,
        });
      }
      options.push({ text: l.ask, if: { ...l.if, ...own, knows: [l.skill, false], coins: l.price }, do: { coins: -l.price, teach: l.skill, opinion: 2 }, goto: after });
      const f = l.fixture;
      if (f) {
        nodes[`${after}_kit`] = { say: f.done, options: [{ text: "Something else.", goto: back }, { text: "Farewell." }] };
        options.push({ text: f.ask, if: { knows: [l.skill, true], lacks: f.item }, buy: { item: f.item, price: ITEMS[f.item].value }, do: { opinion: 2 }, goto: `${after}_kit` });
      }
    } else {
      options.push({
        text: l.ask,
        if: { ...l.if, knows: [l.skill, true], skillUnder: [l.skill, l.to], ...(l.from ? { skill: [l.skill, l.from] } : {}), coins: l.price },
        do: { coins: -l.price, boost: [l.skill, l.to], opinion: 2 }, goto: after,
      });
    }
  }
  options.push({ text: "Not now.", goto: back });
  nodes[id] = { say, options };
  return nodes;
}
