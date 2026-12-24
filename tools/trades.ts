// Who sells each item to the player and who buys it, at what price, read from the people's shops and
// conversations: for the reports (productstats.ts, cavestats.ts).

import { TOWNS } from "../src/data/towns";
import { Market } from "../src/market";
import { COUNTRYFOLK, PEOPLE, TOWNSFOLK } from "../src/people/index";
import { ITEMS } from "../src/rpg";
import type { Option, PersonDef } from "../src/talk";

export const townOf = new Map<string, string>();
for (const [town, folk] of Object.entries(TOWNSFOLK)) for (const id of Object.keys(folk)) townOf.set(id, town);
for (const id of Object.keys(COUNTRYFOLK)) townOf.set(id, "country");
export const placeName = (t: string | undefined) => (t === "country" ? "the country" : (t && TOWNS[t]?.name) || t || "?");

export interface Deal { place: string; who: string; price: number; note: string; unit: number; gated?: boolean }

/** Everyone who sells each item to the player, and everyone who buys it, at the base price. `made`: things of the player's making
 *  (src/made.ts), which no list has, to find buyers for too. */
export function trades(opinion = 0, trading = 0, made: string[] = []): { sells: Map<string, Deal[]>; buys: Map<string, Deal[]> } {
  const sells = new Map<string, Deal[]>(), buys = new Map<string, Deal[]>();
  const push = (m: Map<string, Deal[]>, item: string, d: Deal) => {
    if (!m.has(item)) m.set(item, []);
    m.get(item)!.push(d);
  };
  for (const [id, p] of Object.entries(PEOPLE) as [string, PersonDef][]) {
    const place = placeName(townOf.get(id));
    if (p.shop) {
      const def = p.shop;
      const market = new Market({ def, memory: {}, opinion, trading, clock: 0 });
      const who = `${p.name} (${def.name})`;
      for (const w of def.sells) {
        if (!ITEMS[w.item]) continue;
        const note = [w.if ? "only at times" : "", w.opinion ? `kept for friends: opinion ${w.opinion}` : ""].filter(Boolean).join("; ");
        const price = market.askAt(w, 0);
        push(sells, w.item, { place, who, price, note, unit: price, gated: !!w.opinion });
      }
      for (const item of [...Object.keys(ITEMS), ...made]) {
        const each = market.offerAt(item, 0);
        if (each !== null) push(buys, item, { place, who, price: each, unit: each, note: def.buys?.some((b) => b.item === item) ? "" : "by kind" });
      }
    }
    // Trades in conversation, outside the shop window.
    for (const n of Object.values(p.talk.nodes)) {
      for (const o of (n.options ?? []) as Option[]) {
        if (o.buy && !o.do?.teach && ITEMS[o.buy.item]) {
          const qty = o.buy.qty ?? 1;
          push(sells, o.buy.item, { place, who: `${p.name} (in talk)`, price: o.buy.price, unit: o.buy.price / qty, note: qty > 1 ? `for ${qty}` : "" });
        }
        if (o.sell && ITEMS[o.sell.item]) push(buys, o.sell.item, { place, who: `${p.name} (in talk)`, price: o.sell.each, unit: o.sell.each, note: "" });
      }
    }
  }
  return { sells, buys };
}

export interface Offer { who: string; each: number }

let buyers: { name: string; shop: PersonDef["shop"]; inTalk: Map<string, number> }[] | null = null;

/** What everyone who buys an item pays for each of `load` sold in one visit (the price falls as they go), the worst payer first. */
export function offersFor(item: string, load = 1, opinion = 0, trading = 0): Offer[] {
  buyers ??= (Object.values(PEOPLE) as PersonDef[]).map((p) => {
    const options = Object.values(p.talk.nodes).flatMap((n) => (n.options ?? []) as Option[]);
    return { name: p.name, shop: p.shop, inTalk: new Map(options.flatMap((o) => (o.sell ? [[o.sell.item, o.sell.each] as const] : []))) };
  }).filter((b) => b.shop || b.inTalk.size);
  const out: Offer[] = [];
  for (const { name, shop, inTalk } of buyers) {
    const each = shop && new Market({ def: shop, memory: {}, opinion, trading, clock: 0 }).offerAt(item, (Math.max(1, load) - 1) / 2);
    if (each) out.push({ who: name, each });
    const said = inTalk.get(item);
    if (said) out.push({ who: name, each: said });
  }
  return out.sort((a, b) => a.each - b.each);
}
