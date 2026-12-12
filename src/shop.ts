// Shops: a person's wares and what they will buy (`shop` in their PersonDef), traded in a
// large window that an answer with `shop: true` opens from the conversation.
//
// The window lists what is for sale on the left and the player's bag on the right, each with
// its price; a third column shows the chosen item: its stats, how wearing it would change
// the player's, its description, and a quantity to buy or sell. Prices are shaded by opinion
// as in conversation (buyPrice, sellPrice in talk.ts): a quarter off for a friend, a quarter
// on for an enemy. Wares kept for friends show locked until the person likes the player well
// enough. Things sold this visit can be bought back at what was paid for them, until the
// conversation ends. No one pays as much for a thing as the cheapest shop in the same place
// asks for it at its friendliest (`noteWares`), so nothing can be bought in one shop and sold
// next door at a profit; but places price things differently (fish is cheap in Gullhaven and
// dear on the downs), so goods carried from one to another can be.
//
// A shop's stock and wants answer to what the player trades: each one bought puts up what the
// next costs (and what they would pay for one), by SCARCE_SWING a unit; each one sold beyond
// that brings what the next fetches (and what they ask) down a little, by GLUT_SWING. The shop
// comes back to its usual prices by STOCK_MENDS units a game hour (`Memory.stock`). A cartload
// can't be bought cheap all at once, and a glutted market pays a little less.
//
// Arrows and other ammunition are also sold by the bundle (BUNDLES in data/shops.ts), cheaper
// apiece. A bundle moves the stock as one unit does, and no one pays as much for one arrow as
// it costs in the biggest bundle.

import "./shop.css";
import { iconSvg } from "./icons";
import { type ItemKind, compareHtml, esc, itemKind, kindName, statLines, statSummary } from "./itemtext";
import { type SpellId, schoolsText, spellNeeds, spellSummary, spellSvg } from "./magic";
import { SCHOOLS, SPELLS } from "./data/spells";
import { type Hero, type ItemDef, ITEMS, coinText, splitCoins } from "./rpg";
import { BUNDLES, type SHOP_KINDS } from "./data/shops";
import { type Cond, type Line, type Talk, OPINION_MAX, buyPrice, knowsRecipe, opinionWord, sellPrice } from "./talk";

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

/** A line in the for-sale list. */
export interface Listing {
  item: string;
  /** Copper apiece, opinion included. */
  price: number;
  /** Why it is not for sale to the player yet (kept for friends). */
  locked?: string;
  /** Sold this visit: bought back at what the player was paid, as many as were sold. */
  back?: number;
  /** A bundle of this many (BUNDLES): `price` is for the bundle. */
  bundle?: number;
}

/** A line in the bag list: an item carried (all its stacks) and what they would pay. */
export interface Offer {
  item: string;
  qty: number;
  /** Copper apiece, or null when they won't buy it. */
  each: number | null;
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

/** How far a shop's prices rise for each unit the player has bought there, as a share of them. */
export const SCARCE_SWING = 0.05;
/** How far they fall for each unit the player has sold there (beyond what was bought). */
export const GLUT_SWING = 0.01;
/** Units a game hour a shop's stock comes back toward its usual. */
export const STOCK_MENDS = 3;
/** The least share of their usual price a glutted shop still pays, and the most a bought-out
 *  one asks. */
const STOCK_FLOOR = 0.6;
const STOCK_CEIL = 2;

/** A price's share of its usual with the stock `n` units off it (n > 0: the player has sold
 *  them that many more than bought; n < 0: bought). Falls as n grows, so a unit bought always
 *  costs more than it would then fetch sold back. */
function stockShare(n: number): number {
  return Math.max(STOCK_FLOOR, Math.min(STOCK_CEIL, 1 - (n < 0 ? SCARCE_SWING : GLUT_SWING) * n));
}

// ------------------------------------------------------------------ the trading

/** One visit to a shop, for as long as its conversation lasts. */
export class Shop {
  /** What the player has sold this visit: what was paid for each, the last sold last (bought
   *  back last first, at what it fetched). */
  readonly sold: { item: string; paid: number[] }[] = [];
  /** A line on the last trade, for the window's footer. */
  status: { text: string; good: boolean } | null = null;

  constructor(
    readonly talk: Talk,
    /** Called after a trade changed the purse, the bag or an opinion. */
    private readonly changed: () => void,
  ) {}

  get def(): ShopDef {
    return this.talk.def.shop!;
  }

  private get hero() {
    return this.talk.host.hero;
  }

  get opinion(): number {
    return this.talk.memory.opinion;
  }

  /** What they say as the window opens. */
  greeting(): string {
    const line = (this.def.say ?? []).find((l) => typeof l === "string" || this.talk.holds(l.if));
    return line === undefined ? "" : typeof line === "string" ? line : line.text;
  }

  /** The stock of an item: units the player has sold them more than bought, lately (what
   *  STOCK_MENDS has not yet worn away). */
  stock(item: string): number {
    const st = this.talk.memory.stock?.[item];
    if (!st) return 0;
    const worn = STOCK_MENDS * Math.max(0, this.talk.host.people.clock - st.at);
    return Math.abs(st.n) <= worn ? 0 : st.n - Math.sign(st.n) * worn;
  }

  private shift(item: string, by: number): void {
    const m = this.talk.memory;
    const n = this.stock(item) + by;
    m.stock ??= {};
    if (Math.abs(n) < 0.01) delete m.stock[item];
    else m.stock[item] = { n, at: this.talk.host.people.clock };
  }

  /** What is for sale: things sold back first, then the wares on offer. `usual`: at their
   *  usual prices, whatever the player has lately bought or sold here (for the journal). */
  listings(usual = false): Listing[] {
    const out: Listing[] = usual ? [] : this.sold.filter((s) => s.paid.length).map((s) => ({ item: s.item, price: s.paid[s.paid.length - 1], back: s.paid.length }));
    for (const w of this.def.sells) {
      if (!this.talk.holds(w.if)) continue;
      const l: Listing = { item: w.item, price: this.askAt(w, usual ? 0 : this.stock(w.item)) };
      if (w.opinion !== undefined && this.opinion < w.opinion) {
        l.locked = `${this.talk.name} keeps this for friends (${opinionWord(w.opinion).word})`;
      }
      out.push(l);
      if (!usual && ITEMS[w.item].ammo) {
        for (const b of BUNDLES) out.push({ ...l, bundle: b.of, price: this.bundleAt(w, b.of, this.stock(w.item)) });
      }
    }
    return out;
  }

  /** The bag, one line per kind of item carried, with what they would pay. */
  offers(): Offer[] {
    const out: Offer[] = [];
    for (const s of this.hero.bag) {
      if (!s) continue;
      const o = out.find((x) => x.item === s.id);
      if (o) o.qty += s.qty;
      else out.push({ item: s.id, qty: s.qty, each: this.offer(s.id) });
    }
    return out;
  }

  /** The kinds of thing this shop deals in: what it has for sale, or would buy. */
  kinds(): Set<ItemKind> {
    const out = new Set<ItemKind>();
    for (const l of this.listings()) out.add(itemKind(ITEMS[l.item]));
    for (const b of this.def.buys ?? []) if (ITEMS[b.item]) out.add(itemKind(ITEMS[b.item]));
    const kinds = this.def.buysKinds ?? [];
    for (const [id] of TABS) if (id !== "all" && (kinds.includes("any") || kinds.includes(id))) out.add(id);
    return out;
  }

  private priceOf(w: Ware): number {
    return buyPrice(askOf(this.def, w), this.opinion);
  }

  /** What one more of a ware costs with the stock at n: priced as if it were already gone
   *  (n - 1), so buying one and selling it back never pays. */
  private askAt(w: Ware, n: number): number {
    return Math.max(1, Math.round(this.priceOf(w) * stockShare(n - 1)));
  }

  /** What a bundle of `size` of a ware costs with the stock at n (as askAt). */
  private bundleAt(w: Ware, size: number, n: number): number {
    const share = BUNDLES.find((b) => b.of === size)?.share ?? 1;
    return Math.max(1, Math.round(buyPrice(askOf(this.def, w) * size * share, this.opinion) * stockShare(n - 1)));
  }

  /** What they pay for one of an item, or null if they won't buy it. Never as much as they
   *  ask for it themselves, nor as much as the cheapest shop in the same place asks a friend,
   *  so nothing can be bought and sold back at a profit. `usual`: whatever the player has
   *  lately bought or sold here. */
  offer(item: string, usual = false): number | null {
    return this.offerAt(item, usual ? 0 : this.stock(item));
  }

  /** What they pay for one more of an item with their stock of it at n: priced as if it were
   *  already sold (n + 1), and below what they would then ask for it back. */
  private offerAt(item: string, n: number): number | null {
    const def = ITEMS[item];
    if (!def || def.keep || def.value <= 0) return null;
    const share = this.def.share ?? 0.4;
    const named = this.def.buys?.find((b) => b.item === item);
    const kinds = this.def.buysKinds ?? [];
    let each: number;
    if (named) each = named.each ?? Math.round(def.value * share);
    else if (kinds.includes("any") || kinds.includes(itemKind(def))) each = Math.round(def.value * share);
    else return null;
    let pay = sellPrice(Math.max(1, each), this.opinion);
    const ware = this.def.sells.find((w) => w.item === item);
    if (ware) pay = Math.min(pay, this.priceOf(ware) - 1);
    // Below what one costs in the biggest bundle, too.
    if (ware && def.ammo && BUNDLES.length) {
      const big = BUNDLES.reduce((a, b) => (b.share < a.share ? b : a));
      pay = Math.min(pay, Math.ceil(this.bundleAt(ware, big.of, 0) / big.of) - 1);
    }
    const place = placeOf.get(this.def);
    const least = place === undefined ? undefined : lowestAsk.get(place)?.get(item);
    if (least !== undefined) pay = Math.min(pay, buyPrice(least, OPINION_MAX) - 1);
    if (pay < 1) return null;
    pay = Math.max(1, Math.round(pay * stockShare(n + 1)));
    if (ware) pay = Math.min(pay, this.askAt(ware, n + 1) - 1);
    return pay >= 1 ? pay : null;
  }

  /** What buying n of a listing costs in all, one at a time (each puts up the next). */
  buyCost(l: Listing, n: number): number {
    if (l.back !== undefined) {
      const paid = this.sold.find((s) => s.item === l.item)?.paid ?? [];
      return paid.slice(Math.max(0, paid.length - n)).reduce((a, b) => a + b, 0);
    }
    const w = this.def.sells.find((x) => x.item === l.item);
    if (!w) return 0;
    let total = 0;
    for (let i = 0, k = this.stock(l.item); i < n; i++, k--) total += l.bundle ? this.bundleAt(w, l.bundle, k) : this.askAt(w, k);
    return total;
  }

  /** What selling n of an item fetches in all, one at a time (each brings down the next). */
  sellTotal(item: string, n: number): number {
    let total = 0;
    for (let i = 0, k = this.stock(item); i < n; i++, k++) total += this.offerAt(item, k) ?? 0;
    return total;
  }

  /** How many of an item the bag has room for. */
  room(item: string): number {
    return this.hero.room(item);
  }

  /** How many of a listing the player could buy now, and if none, why. */
  canBuy(l: Listing): { max: number; why?: string } {
    if (l.locked) return { max: 0, why: l.locked };
    const room = Math.floor(this.room(l.item) / (l.bundle ?? 1));
    const cap = Math.min(room, l.back ?? Infinity, 99);
    let afford = 0;
    while (afford < cap && this.buyCost(l, afford + 1) <= this.hero.coins) afford++;
    const max = Math.min(afford, cap);
    if (max > 0) return { max };
    return { max: 0, why: !room ? "No room in your bag" : "Not enough money" };
  }

  buy(l: Listing, n: number): void {
    const { max } = this.canBuy(l);
    n = Math.min(n, max);
    if (n <= 0) return;
    const h = this.hero;
    const size = l.bundle ?? 1;
    const cost = this.buyCost(l, n);
    const got = h.add(l.item, n * size);
    if (!got) return;
    const paid = got === n * size ? cost : size > 1 ? Math.ceil(cost * got / (n * size)) : this.buyCost(l, got);
    h.coins -= paid;
    if (l.back !== undefined) {
      const s = this.sold.find((x) => x.item === l.item);
      if (s) s.paid.length = Math.max(0, s.paid.length - got);
    } else this.talk.host.people.sway(this.talk.memory, this.def.likes ?? 1);
    this.shift(l.item, -Math.ceil(got / size));
    this.status = { text: `Bought ${qtyName(l.item, got)} for ${coinText(paid)}`, good: true };
    this.done();
  }

  sell(item: string, n: number): void {
    const h = this.hero;
    n = Math.min(n, h.count(item));
    if (this.offer(item) === null || n <= 0) return;
    const paid: number[] = [];
    for (let k = this.stock(item); paid.length < n; k++) paid.push(this.offerAt(item, k) ?? 0);
    const total = paid.reduce((a, b) => a + b, 0);
    let left = n;
    for (let i = 0; i < h.bag.length && left > 0; i++) {
      const s = h.bag[i];
      if (s?.id !== item) continue;
      const k = Math.min(left, s.qty);
      s.qty -= k;
      left -= k;
      if (s.qty <= 0) h.bag[i] = null;
    }
    h.coins += total;
    const s = this.sold.find((x) => x.item === item);
    if (s) s.paid.push(...paid);
    else this.sold.unshift({ item, paid });
    this.shift(item, n);
    this.status = { text: `Sold ${qtyName(item, n)} for ${coinText(total)}`, good: true };
    this.done();
  }

  private done(): void {
    this.talk.host.people.save();
    this.changed();
  }
}

const qtyName = (item: string, n: number) => `${n > 1 ? `${n} × ` : ""}${ITEMS[item]?.name ?? item}`;

// ------------------------------------------------------------------ the window

/** What a scroll's spell is, for the buyer: its glyph, schools, cost, what it does at the
 *  buyer's own strength, and what casting it needs (each met or not). */
function spellHtml(h: Hero, id: SpellId): string {
  const d = SPELLS[id];
  const aim = d.target === "point" ? "aimed at a spot" : d.target === "creature" ? "cast at a creature" : "cast on yourself";
  const needs = spellNeeds(h, id);
  const needText = needs.length
    ? `Needs ${needs.map((n) => `<span class="${n.ok ? "good" : "bad"}">${esc(n.text)}</span>`).join(", ")}`
    : `<span class="good">Anyone can cast it</span>`;
  return `<div class="spell">
    <div class="sphead"><span class="glyph">${spellSvg(id)}</span><b style="color:${d.tint}">${esc(d.name)}</b>
      <small>${esc(schoolsText(id))} · <span style="color:${SCHOOLS[d.major].tint}">${d.cost} ME</span> · ${d.cooldown}s · ${aim}</small></div>
    <div>${esc(spellSummary(h, id))}</div>
    <div class="dim">${needText}</div>
    <p class="text">${esc(d.text)}</p>
  </div>`;
}

type Tab = "all" | ItemKind;
const TABS: [Tab, string][] = [["all", "All"], ["arms", "Arms"], ["armour", "Armour"], ["provisions", "Provisions"], ["goods", "Goods"]];

/** The row chosen: on the for-sale side (`back` for a thing sold back) or the bag side. */
type Pick = { side: "buy"; item: string; back: boolean; bundle?: number } | { side: "sell"; item: string };

/** The listing a buy pick is of. */
const picked = (ls: Listing[], p: { item: string; back: boolean; bundle?: number }) =>
  ls.find((x) => x.item === p.item && (x.back !== undefined) === p.back && x.bundle === p.bundle);

const coinsHtml = (copper: number) => {
  const c = splitCoins(copper);
  const parts: string[] = [];
  if (c.gold) parts.push(`${c.gold}<i class="coin gold"></i>`);
  if (c.silver) parts.push(`${c.silver}<i class="coin silver"></i>`);
  if (c.copper || !parts.length) parts.push(`${c.copper}<i class="coin copper"></i>`);
  return `<span class="coins">${parts.join(" ")}</span>`;
};

export class ShopWindow {
  private readonly root: HTMLElement;
  shop: Shop | null = null;
  private tab: Tab = "all";
  private pick: Pick | null = null;
  private qty = 1;
  private shown = "";

  constructor(
    /** The player shut the window (✕, Esc is the game's). */
    private readonly close: () => void,
  ) {
    const root = (this.root = document.createElement("div"));
    root.id = "shop";
    root.className = "tradewin";
    root.style.display = "none";
    document.body.append(root);
    root.addEventListener("mousedown", (e) => e.preventDefault()); // keep keys with the game
    root.addEventListener("contextmenu", (e) => e.preventDefault());
    root.addEventListener("click", (e) => this.click(e));
    root.addEventListener("dblclick", (e) => {
      // A double click on a row trades one at once.
      const row = (e.target as HTMLElement).closest<HTMLElement>("[data-row]");
      if (row && !row.classList.contains("off")) this.trade(1);
    });
    window.addEventListener("keydown", (e) => {
      if (!this.shop) return;
      if (e.code === "Enter" || e.code === "NumpadEnter") this.trade(e.shiftKey ? Infinity : this.qty);
    });
  }

  get open(): boolean {
    return !!this.shop;
  }

  show(shop: Shop): void {
    this.shop = shop;
    this.tab = "all";
    this.pick = null;
    this.qty = 1;
    this.shown = "";
    this.root.style.display = "";
    // Start on the first thing for sale, so the details column is never empty.
    const first = shop.listings().find((l) => !l.locked);
    if (first) this.pick = { side: "buy", item: first.item, back: false };
  }

  hide(): void {
    this.shop = null;
    this.root.style.display = "none";
  }

  /** Keeps the window centred on the game view, and redraws it when anything shown changed. */
  update(canvas: HTMLCanvasElement): void {
    const s = this.shop;
    if (!s) return;
    const r = canvas.getBoundingClientRect();
    this.root.style.left = `${r.left + r.width / 2}px`;
    this.root.style.top = `${r.top + r.height / 2}px`;
    this.root.style.width = `${Math.min(960, r.width - 24)}px`;
    this.root.style.height = `${Math.min(640, r.height - 32)}px`;
    this.root.classList.toggle("narrow", r.width < 760);
    const h = s.talk.host.hero;
    const key = JSON.stringify([h.coins, h.bag, h.worn, s.opinion, s.sold, s.status, this.tab, this.pick, this.qty, r.width < 760]);
    if (key === this.shown) return;
    this.shown = key;
    // Rewriting the lists would scroll them back to the top: keep where they were.
    const scroll = [...this.root.querySelectorAll<HTMLElement>(".list")].map((el) => el.scrollTop);
    this.root.innerHTML = this.html(s);
    this.root.querySelectorAll<HTMLElement>(".list").forEach((el, i) => (el.scrollTop = scroll[i] ?? 0));
  }

  // ------------------------------------------------------------ drawing

  private html(s: Shop): string {
    const t = s.talk;
    const mood = opinionWord(s.opinion);
    const off = Math.round(s.opinion / 4);
    const shade = off > 0 ? `prices ${off}% off` : off < 0 ? `prices ${-off}% higher` : "full prices";
    const greet = s.greeting();
    // Only the kinds they deal in get a tab; with one kind or none, no tabs at all.
    const dealt = s.kinds();
    const shown = TABS.filter(([id]) => id === "all" || dealt.has(id));
    if (!shown.some(([id]) => id === this.tab)) this.tab = "all";
    const show = (item: string) => this.tab === "all" || itemKind(ITEMS[item]) === this.tab;
    const listings = s.listings().filter((l) => show(l.item));
    // Only what they would buy: the rest of the bag is no business of theirs.
    const offers = s.offers().filter((o) => o.each !== null && show(o.item));
    const h = t.host.hero;
    const p = this.pick;

    // What a bundle saves on as many bought singly, at the single price now.
    const saves = (l: Listing) => {
      const one = listings.find((x) => x.item === l.item && !x.bundle && x.back === undefined);
      const less = one ? one.price * l.bundle! - l.price : 0;
      return less > 0 ? ` · ${coinText(less)} less than singly` : "";
    };
    const buyRows = listings.map((l) => {
      const def = ITEMS[l.item];
      const can = s.canBuy(l);
      const on = p?.side === "buy" && p.item === l.item && p.back === (l.back !== undefined) && p.bundle === l.bundle;
      const what = l.locked ? "🔒 for friends" : l.back !== undefined ? "sold this visit · buy back"
        : l.bundle ? `a bundle${saves(l)}` : esc(statSummary(def));
      return `<div class="row${on ? " on" : ""}${l.locked ? " off locked" : ""}" data-row="buy" data-item="${l.item}" data-back="${l.back !== undefined ? 1 : ""}" data-bundle="${l.bundle ?? ""}">
        <div class="ic">${iconSvg(def.icon, def.tint)}${l.back || l.bundle ? `<span class="qty">${l.back || l.bundle}</span>` : ""}</div>
        <div class="nm"><b>${esc(def.name)}${l.bundle ? ` × ${l.bundle}` : ""}</b><small>${what}${h.better(l.item) && !l.locked ? ' <em class="up">▲ better</em>' : ""}${this.known(s, l.item) ? ' <em class="known">✓ known</em>' : ""}</small></div>
        <div class="pr${can.max ? "" : " short"}">${coinsHtml(l.price)}</div>
      </div>`;
    }).join("") || `<p class="empty">Nothing ${this.tab === "all" ? "" : "of that kind "}for sale.</p>`;

    const sellRows = offers.map((o) => {
      const def = ITEMS[o.item];
      const on = p?.side === "sell" && p.item === o.item;
      return `<div class="row${on ? " on" : ""}" data-row="sell" data-item="${o.item}">
        <div class="ic">${iconSvg(def.icon, def.tint)}${o.qty > 1 ? `<span class="qty">${o.qty}</span>` : ""}</div>
        <div class="nm"><b>${esc(def.name)}</b><small>${esc(statSummary(def))}</small></div>
        <div class="pr">${coinsHtml(o.each!)}</div>
      </div>`;
    }).join("") || `<p class="empty">${!h.bag.some(Boolean) ? "Your bag is empty." : `Nothing in your bag ${this.tab === "all" ? "" : "of that kind "}that ${esc(t.name)} would buy.`}</p>`;

    const tabs = shown.length <= 2 ? "" : shown.map(([id, name]) => `<span class="tab${this.tab === id ? " on" : ""}" data-tab="${id}">${name}</span>`).join("");

    return `
      <header>
        <div class="who"><b>${esc(s.def.name)}</b><small>${esc(t.name)}${t.def.title ? `, ${esc(t.def.title)}` : ""}</small></div>
        <div class="mood"><span style="color:${mood.color}">${mood.word}</span> <small>${shade}</small></div>
        <div class="purse" title="Your purse">${coinsHtml(h.coins)}</div>
        <span class="x" data-close="1" title="Close (Esc)">✕</span>
      </header>
      ${greet ? `<p class="greet">“${esc(greet)}”</p>` : ""}
      ${tabs ? `<nav>${tabs}</nav>` : ""}
      <div class="cols">
        <section><h3>For sale</h3><div class="list">${buyRows}</div></section>
        <section><h3>From your bag <small>what they would buy</small></h3><div class="list">${sellRows}</div></section>
        <section class="detail">${this.detailHtml(s)}</section>
      </div>
      <footer>${s.status ? `<span class="${s.status.good ? "good" : "bad"}">${esc(s.status.text)}</span>` : `<span class="dim">Click an item to see it · double-click to trade one · Enter trades · Esc closes</span>`}</footer>`;
  }

  /** The chosen item: what it is, its stats, and the buy or sell box. */
  private detailHtml(s: Shop): string {
    const p = this.pick;
    if (!p) return `<p class="empty">Choose something to see it here.</p>`;
    const def: ItemDef = ITEMS[p.item];
    const h = s.talk.host.hero;
    const head = `<div class="big">${iconSvg(def.icon, def.tint)}</div>
      <div class="title"><b>${esc(def.name)}</b><small>${esc(kindName(def))}</small></div>`;
    const body = `<div class="stats">${statLines(def).join("")}${compareHtml(h, def)}</div>
      ${def.spell ? spellHtml(h, def.spell) : ""}
      <p class="text">${esc(def.text)}</p>
      <div class="dim">Worth ${coinText(def.value)}${h.count(p.item) ? ` · you carry ${h.count(p.item)}` : ""}</div>`;

    let box: string;
    if (p.side === "buy") {
      const l = picked(s.listings(), p);
      const can = l ? s.canBuy(l) : { max: 0, why: "No longer for sale" };
      // Buying a scroll for a spell already in the book, or a recipe already known, is
      // allowed (it can be sold on), but said plainly.
      const known = this.known(s, p.item);
      const warn = !known ? undefined : def.spell ? `${SPELLS[def.spell].name} is already in your book: reading this would teach you nothing`
        : "You already know this recipe: reading it would teach you nothing";
      box = this.tradeBox("Buy", l?.price ?? 0, can.max, can.why, (n) => (l ? s.buyCost(l, n) : 0), warn, l?.bundle);
    } else {
      const each = s.offer(p.item);
      const n = h.count(p.item);
      const why = each === null ? `${s.talk.name} won't buy this` : !n ? "You have none left" : undefined;
      box = this.tradeBox("Sell", each ?? 0, each === null ? 0 : n, why, (k) => s.sellTotal(p.item, k));
    }
    return `<div class="info"><div class="dhead">${head}</div>${body}</div>${box}`;
  }

  /** A scroll whose spell is in the player's book, or a recipe they know already. */
  private known(s: Shop, item: string): boolean {
    const def = ITEMS[item];
    if (def?.spell) return s.talk.host.hero.knowsSpell(def.spell);
    if (def?.recipe) return knowsRecipe(s.talk.host.people, def.recipe);
    return false;
  }

  private tradeBox(verb: "Buy" | "Sell", each: number, max: number, why: string | undefined, total: (n: number) => number, warn?: string, bundle?: number): string {
    const n = Math.max(1, Math.min(this.qty, max || 1));
    const qty = max > 1
      ? `<div class="qtyrow"><span class="step" data-qty="min">«</span><span class="step" data-qty="-1">−</span>
          <span class="n">${n}</span><span class="step" data-qty="+1">+</span><span class="step" data-qty="max">»</span>
          <small>of ${max === Infinity || max >= 99 ? "many" : max}</small></div>`
      : "";
    const unit = bundle ? ` a bundle of ${bundle}` : "";
    const priceLine = each ? `<div class="each">${verb === "Buy" ? "Price" : "They pay"}${unit} ${coinsHtml(each)}${n > 1 ? ` for the first · ${n} for ${coinsHtml(total(n))}` : ""}</div>` : "";
    return `<div class="trade">${warn ? `<div class="warn">⚠ ${esc(warn)}</div>` : ""}${priceLine}${qty}
      <div class="go${max ? "" : " off"}" data-do="1">${verb}${n > 1 ? ` ${n}` : ""}${bundle ? ` × ${bundle}` : ""}</div>
      ${why ? `<div class="why">${esc(why)}</div>` : ""}</div>`;
  }

  // ------------------------------------------------------------ actions

  private click(e: MouseEvent): void {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-close],[data-tab],[data-row],[data-qty],[data-do]");
    if (!el || !this.shop) return;
    if (el.dataset.close) this.close();
    else if (el.dataset.tab) this.tab = el.dataset.tab as Tab;
    else if (el.dataset.row) {
      const item = el.dataset.item!;
      this.pick = el.dataset.row === "buy" ? { side: "buy", item, back: !!el.dataset.back, bundle: Number(el.dataset.bundle) || undefined } : { side: "sell", item };
      this.qty = 1;
    } else if (el.dataset.qty) {
      const max = this.max();
      const q = el.dataset.qty;
      this.qty = q === "min" ? 1 : q === "max" ? max : Math.max(1, Math.min(max, this.qty + Number(q)));
    } else if (el.dataset.do && !el.classList.contains("off")) this.trade(e.shiftKey ? Infinity : this.qty);
  }

  /** The bag side's items, in the order shown under the current tab. */
  private sellable(s: Shop): string[] {
    return s.offers().filter((o) => o.each !== null && (this.tab === "all" || itemKind(ITEMS[o.item]) === this.tab)).map((o) => o.item);
  }

  /** As many of the chosen item as can be traded now. */
  private max(): number {
    const s = this.shop;
    const p = this.pick;
    if (!s || !p) return 1;
    if (p.side === "sell") return s.offer(p.item) === null ? 1 : Math.max(1, s.talk.host.hero.count(p.item));
    const l = picked(s.listings(), p);
    return Math.max(1, l ? s.canBuy(l).max : 1);
  }

  /** Buys or sells n of the chosen item (as many as can be, if fewer). */
  private trade(n: number): void {
    const s = this.shop;
    const p = this.pick;
    if (!s || !p) return;
    if (p.side === "sell") {
      const before = this.sellable(s);
      s.sell(p.item, n);
      // Sold the last one: go on to the next thing they would buy (the one below it in the
      // list, or above it at the bottom), or, with nothing left to sell, to where it can be
      // bought back.
      if (!s.talk.host.hero.count(p.item)) {
        const after = new Set(this.sellable(s));
        const at = before.indexOf(p.item);
        const next = [...before.slice(at + 1), ...before.slice(0, at).reverse()].find((i) => after.has(i));
        this.pick = next ? { side: "sell", item: next } : { side: "buy", item: p.item, back: true };
      }
    } else {
      const l = picked(s.listings(), p);
      if (!l) return;
      const why = s.canBuy(l).why;
      if (why) s.status = { text: why, good: false };
      else s.buy(l, n);
    }
    this.qty = 1;
  }
}
