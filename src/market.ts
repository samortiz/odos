// What a shop asks and pays: the sums behind every trade, the player's in the window (shop.ts) and a
// company's people, which nobody sees (company/ledger.ts). Who is trading comes down to two numbers, the
// shopkeeper's opinion of them and their Trading; the shop's stock (`Memory.stock`) is the same for all.
//
// Prices are shaded by opinion and by Trading, as in conversation (buyPrice, sellPrice in talk.ts): a
// quarter off for a friend, a quarter on for an enemy, and the skill's share besides. No one pays as
// much for a thing as the cheapest shop in the same place asks a warm friend who is a master of Trading
// (`noteWares`), so nothing can be bought in one shop and sold next door at a profit; but places price
// things differently (fish is cheap in Gullhaven and dear on the downs), so goods carried from one to
// another can be.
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

import { BUNDLES, type SHOP_KINDS } from "./data/shops";
import { type ItemKind, itemKind } from "./itemtext";
import { ITEMS, MAX_SKILL } from "./rpg";
import { type Cond, type Line, type Memory, OPINION_MAX, buyPrice, sellPrice } from "./talk";

// ------------------------------------------------------------------ the data

/** Something a shop sells. */
export interface Ware {
  item: string;
  /** The asking price in copper, before opinion (default: the item's worth). */
  price?: number;
  /** Offered only when this holds (not listed otherwise). */
  if?: Cond;
  /** Kept back for those they like this well: listed, but locked, until then. */
  opinion?: number;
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
  /** Things they buy, and what they pay apiece before opinion (default: `share` of worth). */
  buys?: { item: string; each?: number }[];
  /** Whole kinds of things they buy, at `share` of worth ("any": everything). */
  buysKinds?: (ItemKind | "any")[];
  /** The share of an item's worth they pay for it (default 0.4). */
  share?: number;
  /** What they ask for wares without a set price, as a share of worth (default 1): above 1
   *  for those who sell on what others bring them (fishwives, butchers), so their counter
   *  costs more than the dock or the hunter is paid. */
  markup?: number;
  /** Opinion gained with each purchase (default 1). */
  likes?: number;
}

/** What a shop asks for a ware, before opinion. */
export function askOf(def: ShopDef, w: Ware): number {
  return w.price ?? Math.max(1, Math.round(ITEMS[w.item].value * (def.markup ?? 1)));
}

/** The place each shop is in, and the least asked for each item in each place, before
 *  opinion (noteWares). */
const placeOf = new WeakMap<ShopDef, string>();
const lowestAsk = new Map<string, Map<string, number>>();

/** Notes the shops of one place (a town, or a lone house in the country) and their asking
 *  prices (people/index.ts, once), so no one pays more for a thing than it can be bought for
 *  in the same place. */
export function noteWares(place: string, shops: ShopDef[]): void {
  const asks = lowestAsk.get(place) ?? new Map<string, number>();
  lowestAsk.set(place, asks);
  for (const def of shops) {
    placeOf.set(def, place);
    for (const w of def.sells) {
      const ask = askOf(def, w);
      asks.set(w.item, Math.min(ask, asks.get(w.item) ?? ask));
    }
  }
}

/** The least anyone at all could pay for one of a ware asked at `ask`: a warm friend with all the
 *  Trading there is, and for ammunition by the biggest bundle. */
function leastPaid(ask: number, ammo: boolean): number {
  if (!ammo || !BUNDLES.length) return buyPrice(ask, OPINION_MAX, MAX_SKILL);
  const big = BUNDLES.reduce((a, b) => (b.share < a.share ? b : a));
  return Math.ceil(buyPrice(ask * big.of * big.share, OPINION_MAX, MAX_SKILL) / big.of);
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

  /** The stock of an item: units sold to them more than bought, lately (what
   *  STOCK_MENDS has not yet worn away). */
  stock(item: string): number {
    const st = this.d.memory.stock?.[item];
    if (!st) return 0;
    const worn = STOCK_MENDS * Math.max(0, this.d.clock - st.at);
    return Math.abs(st.n) <= worn ? 0 : st.n - Math.sign(st.n) * worn;
  }

  /** So many of an item have been sold to them (less than 0: bought). */
  shift(item: string, by: number): void {
    const m = this.d.memory;
    const n = this.stock(item) + by;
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

  /** What they pay for one of an item, or null if they won't buy it. Never as much as they
   *  ask for it themselves, nor as much as the cheapest shop in the same place asks a warm
   *  friend with all the Trading there is, so nothing can be bought and sold back at a profit. `usual`:
   *  whatever has lately been bought or sold here. */
  offer(item: string, usual = false): number | null {
    return this.offerAt(item, usual ? 0 : this.stock(item));
  }

  /** What they pay for one more of an item with their stock of it at n: priced as if it were
   *  already sold (n + 1), and below what they would then ask for it back. */
  offerAt(item: string, n: number): number | null {
    const def = ITEMS[item];
    if (!def || def.keep || def.value <= 0) return null;
    const share = this.d.def.share ?? 0.4;
    const named = this.d.def.buys?.find((b) => b.item === item);
    const kinds = this.d.def.buysKinds ?? [];
    let each: number;
    if (named) each = named.each ?? Math.round(def.value * share);
    else if (kinds.includes("any") || kinds.includes(itemKind(def))) each = Math.round(def.value * share);
    else return null;
    let pay = sellPrice(Math.max(1, each), this.d.opinion, this.d.trading);
    const ware = this.d.def.sells.find((w) => w.item === item);
    if (ware) pay = Math.min(pay, this.priceOf(ware) - 1);
    // Below what one costs in the biggest bundle, too.
    if (ware && def.ammo && BUNDLES.length) {
      const big = BUNDLES.reduce((a, b) => (b.share < a.share ? b : a));
      pay = Math.min(pay, Math.ceil(this.bundleAt(ware, big.of, 0) / big.of) - 1);
    }
    const place = placeOf.get(this.d.def);
    const least = place === undefined ? undefined : lowestAsk.get(place)?.get(item);
    if (least !== undefined) {
      // (What only such a friend gets for a single copper still fetches one: that is no profit.)
      const floor = least > 1 && !def.ammo ? 1 : 0;
      pay = Math.min(pay, Math.max(floor, leastPaid(least, !!def.ammo) - 1));
    }
    if (pay < 1) return null;
    pay = Math.max(1, Math.round(pay * stockShare(n + 1)));
    if (ware) pay = Math.min(pay, this.askAt(ware, n + 1) - 1);
    return pay >= 1 ? pay : null;
  }
}
