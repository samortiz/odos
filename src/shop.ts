// Shops: a person's wares and what they will buy (`shop` in their PersonDef), traded in a
// large window that an answer with `shop: true` opens from the conversation.
//
// The window lists what is for sale on the left and the player's bag on the right, each with
// its price; a third column shows the chosen item: its stats, how wearing it would change
// the player's, its description, and a quantity to buy or sell. What they ask and pay is
// worked out in market.ts, by the keeper's opinion of the player and the player's Trading. Wares kept
// for friends show locked until the person likes the player well enough. Things sold this visit can be
// bought back at what was paid for them, until the conversation ends.

import "./shop.css";
import { iconSvg } from "./icons";
import { type ItemKind, compareHtml, esc, itemKind, kindName, statLines, statSummary } from "./itemtext";
import { type SpellId, schoolsText, spellNeeds, spellSummary, spellSvg } from "./magic";
import { SCHOOLS, SPELLS } from "./data/spells";
import { type Hero, type ItemDef, ITEMS, SKILLS, coinText, splitCoins } from "./rpg";
import { BUNDLES } from "./data/shops";
import { Market, type ShopDef } from "./market";
import { CHARTS } from "./data/charts";
import { type Talk, knowsRecipe, opinionMeter, opinionTip, priceShade, tradeXp } from "./talk";

// ------------------------------------------------------------------ the lists

/** A line in the for-sale list. */
export interface Listing {
  item: string;
  /** Copper apiece, opinion included. */
  price: number;
  /** Why it is not for sale to the player yet (kept for friends). */
  locked?: string;
  /** The opinion a locked ware needs. */
  need?: number;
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

// ------------------------------------------------------------------ the trading

/** One visit to a shop, for as long as its conversation lasts. */
export class Shop {
  /** What the player has sold this visit: what was paid for each, the last sold last (bought
   *  back last first, at what it fetched). */
  readonly sold: { item: string; paid: number[] }[] = [];
  /** A line on the last trade, for the window's footer. */
  status: { text: string; good: boolean } | null = null;
  /** What they ask the player and pay them. */
  private readonly market: Market;

  constructor(
    readonly talk: Talk,
    /** Called after a trade changed the purse, the bag or an opinion. */
    private readonly changed: () => void,
  ) {
    const shop = this;
    this.market = new Market({
      def: talk.def.shop!,
      get memory() { return shop.talk.memory; },
      get opinion() { return shop.opinion; },
      get trading() { return shop.trading; },
      get clock() { return shop.talk.host.people.clock; },
    });
  }

  get def(): ShopDef {
    return this.talk.def.shop!;
  }

  private get hero() {
    return this.talk.host.hero;
  }

  get opinion(): number {
    return this.talk.memory.opinion;
  }

  /** The player's level of Trading. */
  get trading(): number {
    return this.talk.trading;
  }

  /** The visit is over: practice at Trading, by the worth of all that was sold and not bought
   *  back (so that selling a thing and buying it back, over and over, teaches nothing). */
  leave(): void {
    const worth = this.sold.reduce((n, s) => n + s.paid.length * ITEMS[s.item].value, 0);
    this.sold.length = 0;
    if (!worth) return;
    const up = this.hero.practise("trading", tradeXp(worth));
    if (up) this.talk.host.note(up);
    this.changed();
  }

  /** What they say as the window opens. */
  greeting(): string {
    const line = (this.def.say ?? []).find((l) => typeof l === "string" || this.talk.holds(l.if));
    return line === undefined ? "" : typeof line === "string" ? line : line.text;
  }

  /** What they pay the player for one of an item, or null if they won't buy it (Market.offer). */
  offer(item: string, usual = false): number | null {
    return this.market.offer(item, usual);
  }

  /** What is for sale: things sold back first, then the wares on offer. `usual`: at their
   *  usual prices, whatever the player has lately bought or sold here (for the journal). */
  listings(usual = false): Listing[] {
    const out: Listing[] = usual ? [] : this.sold.filter((s) => s.paid.length).map((s) => ({ item: s.item, price: s.paid[s.paid.length - 1], back: s.paid.length }));
    for (const w of this.def.sells) {
      if (!this.talk.holds(w.if)) continue;
      const l: Listing = { item: w.item, price: this.market.askAt(w, usual ? 0 : this.market.stock(w.item)) };
      if (w.opinion !== undefined && this.opinion < w.opinion) {
        l.need = w.opinion;
        l.locked = `${this.talk.name} keeps this for friends: needs opinion ${w.opinion} (you: ${Math.round(this.opinion)})`;
      }
      out.push(l);
      if (!usual && ITEMS[w.item].ammo) {
        for (const b of BUNDLES) out.push({ ...l, bundle: b.of, price: this.market.bundleAt(w, b.of, this.market.stock(w.item)) });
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

  /** What buying n of a listing costs in all, one at a time (each puts up the next). */
  buyCost(l: Listing, n: number): number {
    if (l.back !== undefined) {
      const paid = this.sold.find((s) => s.item === l.item)?.paid ?? [];
      return paid.slice(Math.max(0, paid.length - n)).reduce((a, b) => a + b, 0);
    }
    const w = this.def.sells.find((x) => x.item === l.item);
    if (!w) return 0;
    let total = 0;
    for (let i = 0, k = this.market.stock(l.item); i < n; i++, k--) total += l.bundle ? this.market.bundleAt(w, l.bundle, k) : this.market.askAt(w, k);
    return total;
  }

  /** What selling n of an item fetches in all, one at a time (each brings down the next). */
  sellTotal(item: string, n: number): number {
    let total = 0;
    for (let i = 0, k = this.market.stock(item); i < n; i++, k++) total += this.market.offerAt(item, k) ?? 0;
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
    this.market.shift(l.item, -Math.ceil(got / size));
    this.status = { text: `Bought ${qtyName(l.item, got)} for ${coinText(paid)}`, good: true };
    this.done();
  }

  sell(item: string, n: number): void {
    const h = this.hero;
    n = Math.min(n, h.count(item));
    if (this.offer(item) === null || n <= 0) return;
    const paid: number[] = [];
    for (let k = this.market.stock(item); paid.length < n; k++) paid.push(this.market.offerAt(item, k) ?? 0);
    const total = paid.reduce((a, b) => a + b, 0);
    h.remove(item, n);
    h.coins += total;
    const s = this.sold.find((x) => x.item === item);
    if (s) s.paid.push(...paid);
    else this.sold.unshift({ item, paid });
    this.market.shift(item, n);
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

export const coinsHtml = (copper: number) => {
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
    const s = this.shop;
    this.shop = null;
    s?.leave();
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
    const key = JSON.stringify([h.coins, h.bag, h.worn, s.opinion, s.trading, s.sold, s.status, this.tab, this.pick, this.qty, r.width < 760]);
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
    const off = Math.round(100 * priceShade(s.opinion, s.trading));
    const shade = off > 0 ? `prices ${off}% your way` : off < 0 ? `prices ${-off}% against you` : "full prices";
    const why = `You pay less and are paid more the better they like you, and the better you are at Trading: ${SKILLS.trading.effect(s.trading).toLowerCase()}`;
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
      const what = l.locked ? `🔒 for friends · needs ${l.need}` : l.back !== undefined ? "sold this visit · buy back"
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
        <div class="mood" title="${esc(`${opinionTip(s.opinion)} ${why}`)}">${opinionMeter(s.opinion)} <small>· Trading ${s.trading} · ${shade}</small></div>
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
        : def.chart ? "Your own map shows all of this already"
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

  /** A scroll whose spell is in the player's book, a recipe they know already, or a map of what theirs shows. */
  private known(s: Shop, item: string): boolean {
    const def = ITEMS[item];
    if (def?.spell) return s.talk.host.hero.knowsSpell(def.spell);
    if (def?.recipe) return knowsRecipe(s.talk.host.people, def.recipe);
    if (def?.chart) return s.talk.host.unveiled(CHARTS[def.chart].maps);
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
