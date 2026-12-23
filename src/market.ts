// What a shop asks and pays: the sums behind every trade, the player's in the window (shop.ts) and a
// company's people, which nobody sees (company/ledger.ts). Who is trading comes down to two numbers, the
// shopkeeper's opinion of them and their Trading; the shop's stock (`Memory.stock`) is the same for all.
//
// Every trading place (a town, or a shop-keeper's house in the country: noteWares) has its own price for
// each item, its local price (`localShare` of its worth): cheapest where the item comes from, and dearer
// the further away by road, the more so if the roads are dangerous (data/market.ts, LOCAL; the routes
// are measured by the map compiler into data/trade_routes.ts). An item comes from the wild ground that
// gives it, from the places whose shops sell it (unless they only carry what is brought from elsewhere:
// `brought`), and from SOURCES (the fishing boats). So fish is cheap in Gullhaven and dear in Hillcrest,
// and things carried between towns can be sold at a profit.
//
// A shop asks a little over the local price (`markup`, ASKS) and pays a little under it (`share`, PAYS).
// Prices are shaded by opinion and by Trading, as in conversation (buyPrice, sellPrice in talk.ts), which
// narrows the gap: a warm friend who is good at Trading may buy in one shop and sell in the next at a
// small profit, but never back to the same shop.
//
// A shop's stock and wants answer to what is traded: each one bought puts up what the next costs (and
// what they would pay for one), by SCARCE_SWING a unit; each one sold beyond that brings what the next
// fetches (and what they ask) down a little, by GLUT_SWING. The shop comes back to its usual prices by
// STOCK_MENDS units a game hour. A cartload can't be bought cheap all at once, and a glutted market pays
// a little less.
//
// Arrows and other ammunition are also sold by the bundle (BUNDLES in data/shops.ts), cheaper apiece. A
// bundle moves the stock as one unit does, and no one pays as much for one arrow as it costs in the
// biggest bundle.

import { kindId } from "./made";
import { ASKS, LOCAL, PAYS, SOURCES, SWING_BY_KIND } from "./data/market";
import { BUNDLES, type SHOP_KINDS } from "./data/shops";
import { ROUTES, TO_MAPS, WILD } from "./data/trade_routes";
import { type ItemKind, itemKind } from "./itemtext";
import { ITEMS } from "./rpg";
import { type Cond, type Line, type Memory, buyPrice, sellPrice } from "./talk";

// ------------------------------------------------------------------ the data

/** Something a shop sells. */
export interface Ware {
  item: string;
  /** A set asking price in copper, before opinion (default: the local price, by the shop's `markup`). */
  price?: number;
  /** Offered only when this holds (not listed otherwise). */
  if?: Cond;
  /** Kept back for those they like this well: listed, but locked, until then. */
  opinion?: number;
  /** Brought from elsewhere, not made here: selling it doesn't make it cheap in this place. */
  brought?: boolean;
}

export type ShopKind = keyof typeof SHOP_KINDS;

export interface ShopDef {
  /** The window's title ("Osric's Forge"). */
  name: string;
  /** What sort of shop it is (SHOP_KINDS), for the census of its town (data/towns.ts). */
  kinds: ShopKind[];
  /** What they say as the window opens: the first line whose condition holds. */
  say?: Line[];
  sells: Ware[];
  /** Things they buy: at a set price apiece before opinion (`each`), or at `share` of the local
   *  price (default: the shop's `share`, or PAYS.dealer). */
  buys?: { item: string; each?: number; share?: number }[];
  /** Whole kinds of things they buy, at `share` of the local price ("any": everything). */
  buysKinds?: (ItemKind | "any")[];
  /** The share of the local price they pay for whole kinds (default PAYS.any) and for the things
   *  they name without a share of their own (default PAYS.dealer). */
  share?: number;
  /** What they ask for wares without a set price, as a share of the local price (default ASKS.usual). */
  markup?: number;
  /** Everything they sell is brought from elsewhere (a pedlar, a general store): it doesn't make
   *  what they sell cheap in their place. */
  brought?: boolean;
  /** Opinion gained with each purchase (default 1). */
  likes?: number;
}

// ------------------------------------------------------------------ local prices

/** The place each shop is in, and the shops of each place (noteWares). */
const placeOf = new WeakMap<ShopDef, string>();
const shopsAt = new Map<string, ShopDef[]>();
/** Each item's nearness to each place, and its local share there (cached). */
let nearness = new Map<string, Map<string, number> | null>();
let locals = new Map<string, number>();
/** The places whose shops make each item (by its plain grade). */
let makers: Map<string, Set<string>> | null = null;

/** Notes the shops of one place (a town, or a lone house in the country) (people/index.ts, once),
 *  for their local prices. */
export function noteWares(place: string, shops: ShopDef[]): void {
  const list = shopsAt.get(place) ?? [];
  shopsAt.set(place, list);
  for (const def of shops) {
    placeOf.set(def, place);
    list.push(def);
  }
  nearness = new Map();
  locals = new Map();
  makers = null;
}

/** The place a shop is in, if it was noted. */
export function shopPlace(def: ShopDef): string | undefined {
  return placeOf.get(def);
}

/** An item's plain grade: "pork" for "prime_pork". */
function plain(item: string): string {
  return item.startsWith("prime_") && ITEMS[item.slice(6)] ? item.slice(6) : item;
}

function makersOf(item: string): Set<string> | undefined {
  if (!makers) {
    makers = new Map();
    for (const [place, shops] of shopsAt) {
      for (const def of shops) {
        if (def.brought) continue;
        for (const w of def.sells) {
          if (w.brought) continue;
          const id = plain(w.item);
          if (!makers.has(id)) makers.set(id, new Set());
          makers.get(id)!.add(place);
        }
      }
    }
  }
  return makers.get(item);
}

/** How near each trading place is to where an item comes from (null: it comes from nowhere). */
function nearnessOf(item: string): Map<string, number> | null {
  const id = plain(item);
  if (nearness.has(id)) return nearness.get(id)!;
  const places = Object.keys(ROUTES);
  const near = new Map(places.map((p) => [p, 0]));
  const fall = (cost: number | undefined) => (cost === undefined ? 0 : Math.exp(-cost / LOCAL.reach));
  const wild = WILD[id];
  const made = makersOf(id);
  const extra = SOURCES.filter((s) => s.items.includes(id));
  for (const p of places) {
    let n = 0;
    if (wild) for (const [map, share] of Object.entries(wild)) n += LOCAL.wild * share * fall(TO_MAPS[p]?.[map]);
    for (const at of made ?? []) n += fall(ROUTES[p]?.[at]);
    for (const s of extra) n += s.weight * fall(ROUTES[p]?.[s.at]);
    near.set(p, n);
  }
  const out = [...near.values()].some((n) => n > 0) ? near : null;
  nearness.set(id, out);
  return out;
}

/** An item's local price in a place, as a share of its worth: LOCAL.best where it is most easily had,
 *  dearer the further it is from where it comes from; 1 where the place or the item's source is not
 *  known. */
export function localShare(place: string | undefined, item: string): number {
  if (place === undefined) return 1;
  const key = `${place}|${item}`;
  const known = locals.get(key);
  if (known !== undefined) return known;
  const near = nearnessOf(item);
  let share = 1;
  if (near && near.has(place)) {
    const best = Math.max(...near.values());
    const here = Math.max(near.get(place)!, best * LOCAL.floor);
    const d = ITEMS[item];
    const swing = LOCAL.swing * SWING_BY_KIND[d.spell || d.recipe ? "written" : itemKind(d)];
    share = Math.min(LOCAL.most, LOCAL.best + swing * Math.log(best / here));
  }
  locals.set(key, share);
  return share;
}

/** An item's local price in a shop's place, in copper (not rounded). */
function localPrice(def: ShopDef, item: string): number {
  return ITEMS[item].value * localShare(placeOf.get(def), item);
}

/** What a shop asks for a ware, before opinion. */
export function askOf(def: ShopDef, w: Ware): number {
  return w.price ?? Math.max(1, Math.round(localPrice(def, w.item) * (def.markup ?? ASKS.usual)));
}

/** What a shop pays for one of an item, before opinion and stock, or null if they don't buy it. */
export function payOf(def: ShopDef, item: string): number | null {
  const d = ITEMS[item];
  if (!d || d.keep || d.value <= 0) return null;
  const named = def.buys?.find((b) => b.item === item);
  const kinds = def.buysKinds ?? [];
  if (named) return Math.max(1, named.each ?? Math.round(localPrice(def, item) * (named.share ?? def.share ?? PAYS.dealer)));
  if (kinds.includes("any") || kinds.includes(itemKind(d))) return Math.max(1, Math.round(localPrice(def, item) * (def.share ?? PAYS.any)));
  return null;
}

/** How far a shop's prices rise for each unit bought there, as a share of them. */
export const SCARCE_SWING = 0.05;
/** How far they fall for each unit sold there (beyond what was bought). */
export const GLUT_SWING = 0.01;
/** Units a game hour a shop's stock comes back toward its usual. */
export const STOCK_MENDS = 3;
/** The least share of their usual price a glutted shop still pays, and the most a bought-out
 *  one asks. */
const STOCK_FLOOR = 0.6;
const STOCK_CEIL = 2;

/** A price's share of its usual with the stock `n` units off it (n > 0: so many more have
 *  been sold to them than bought; n < 0: bought). Falls as n grows, so a unit bought always
 *  costs more than it would then fetch sold back. */
function stockShare(n: number): number {
  return Math.max(STOCK_FLOOR, Math.min(STOCK_CEIL, 1 - (n < 0 ? SCARCE_SWING : GLUT_SWING) * n));
}

// ------------------------------------------------------------------ the sums

/** A shop, and whoever is trading there. */
export interface Dealing {
  readonly def: ShopDef;
  /** The shopkeeper's, for their stock. */
  readonly memory: Pick<Memory, "stock">;
  /** What the shopkeeper thinks of them, and their level of Trading. */
  readonly opinion: number;
  readonly trading: number;
  /** Hours since the first midnight. */
  readonly clock: number;
}

export class Market {
  constructor(private readonly d: Dealing) {}

  /** The stock of an item (things of the player's making go by kind, so one long sword gluts the next): units sold to them more than bought, lately (what
   *  STOCK_MENDS has not yet worn away). */
  stock(item: string): number {
    const st = this.d.memory.stock?.[kindId(item)];
    if (!st) return 0;
    const worn = STOCK_MENDS * Math.max(0, this.d.clock - st.at);
    return Math.abs(st.n) <= worn ? 0 : st.n - Math.sign(st.n) * worn;
  }

  /** So many of an item have been sold to them (less than 0: bought). */
  shift(item: string, by: number): void {
    const m = this.d.memory;
    const n = this.stock(item) + by;
    item = kindId(item);
    m.stock ??= {};
    if (Math.abs(n) < 0.01) delete m.stock[item];
    else m.stock[item] = { n, at: this.d.clock };
  }

  private priceOf(w: Ware): number {
    return buyPrice(askOf(this.d.def, w), this.d.opinion, this.d.trading);
  }

  /** What one more of a ware costs with the stock at n: priced as if it were already gone
   *  (n - 1), so buying one and selling it back never pays. */
  askAt(w: Ware, n: number): number {
    return Math.max(1, Math.round(this.priceOf(w) * stockShare(n - 1)));
  }

  /** What a bundle of `size` of a ware costs with the stock at n (as askAt). */
  bundleAt(w: Ware, size: number, n: number): number {
    const share = BUNDLES.find((b) => b.of === size)?.share ?? 1;
    return Math.max(1, Math.round(buyPrice(askOf(this.d.def, w) * size * share, this.d.opinion, this.d.trading) * stockShare(n - 1)));
  }

  /** What they pay for one of an item, or null if they won't buy it. Never as much as they ask
   *  for it themselves, so nothing can be bought and sold back to the same shop at a profit.
   *  `usual`: whatever has lately been bought or sold here. */
  offer(item: string, usual = false): number | null {
    return this.offerAt(item, usual ? 0 : this.stock(item));
  }

  /** What they pay for one more of an item with their stock of it at n: priced as if it were
   *  already sold (n + 1), and below what they would then ask for it back. */
  offerAt(item: string, n: number): number | null {
    const each = payOf(this.d.def, item);
    if (each === null) return null;
    const def = ITEMS[item];
    let pay = sellPrice(each, this.d.opinion, this.d.trading);
    const ware = this.d.def.sells.find((w) => w.item === item);
    if (ware) pay = Math.min(pay, this.priceOf(ware) - 1);
    // Below what one costs in the biggest bundle, too.
    if (ware && def.ammo && BUNDLES.length) {
      const big = BUNDLES.reduce((a, b) => (b.share < a.share ? b : a));
      pay = Math.min(pay, Math.ceil(this.bundleAt(ware, big.of, 0) / big.of) - 1);
    }
    if (pay < 1) return null;
    pay = Math.max(1, Math.round(pay * stockShare(n + 1)));
    if (ware) pay = Math.min(pay, this.askAt(ware, n + 1) - 1);
    return pay >= 1 ? pay : null;
  }
}
