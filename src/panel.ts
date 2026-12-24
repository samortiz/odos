// The book's Bag (on the Person page) and Party pages (book.ts). Bag: the character sheet
// (portrait, worn gear, the Equip squares, level, HP, attack, defence, purse) beside the bag, and
// an open chest or a companion's kit beside that. Party: a card for each companion. Plain DOM;
// each section is redrawn only when what it shows changes.
//
// Bag: no limit (it grows, Hero.tidy), shown by tabs (ITEM_TABS: all, gear, foraged...), each
// scrolling. Click an item to wear it (or eat / drink it; arrows: equip them), right-click
// for a menu of all that can be done with it (menuFor: its almanac entry, setting it down...;
// Shift+right-click drops it at their feet), Ctrl+click to split its stack in half, drag to move it or onto a gear slot. Gear: click a slot to take the item off. Equip: main-hand items
// and spells kept ready (Hero.ready, Hero.readySpells), gone round by the hotbar's hand list and Q; drag
// an item in from the bag or a spell from a hotbar square, click one to take it up, drag it to the bag to
// put it back (a spell is taken out by letting it go anywhere else, and stays in the book). Arrows: the sheaves the bow shoots from (Hero.arrows); click one to shoot it next.
// An open chest shows beside the bag: click an item in it to take it, click a bag item to put
// it in, or drag between the chest, the bag and the gear slots. In a building the player owns
// every chest shows the one store (company/company.ts), which grows and scrolls.
//
// Party: the people travelling with the player (party.ts), their health, mood and
// wages, what each is to do in a fight (ORDERS), a box to have the wages paid by themselves, and buttons to pay them, part ways, or
// open their gear and bag. An open kit (kitsheet.ts), theirs or that of someone who works for the player
// and was asked to see to it, shows beside the bag like a chest: click a bag item to give it, click theirs
// to take it, drag to change what they wear. What is their own can't be taken, only bettered (fitting.ts).

import "./panel.css";
import type { SpriteSheet } from "./assets";
import type { Character } from "./character";
import { SLOT_ICONS, iconSvg } from "./icons";
import { compareHtml, esc, kindName, statLines } from "./itemtext";
import { type Fitting, type KitPlace, type Outcome, type Upgrade, carried } from "./fitting";
import { type Figure, KIT_SQUARES, LEFT_SLOTS, RIGHT_SLOTS, drawFigure, kitPlace, sheetHtml, squareHint, turnFigure } from "./kitsheet";
import type { Order } from "./ai";
import { ORDERS, type Party, mends } from "./party";
import { personOf } from "./people";
import { QUESTS } from "./data/quests";
import { type People, knowsRecipe, opinionWord } from "./talk";
import { teachRecipe } from "./recipes";
import { ITEM_DRAG, SPELL_DRAG } from "./hotbar";
import { type SpellId, spellSvg } from "./magic";
import { CHARTS } from "./data/charts";
import { SPELLS } from "./data/spells";
import {
  BAG_ROW, chargesOf, type Hero, type ItemDef, ITEMS, fitsSlot, type Note, NOT_ARROWS, NOT_READY, SLOT_NAMES, type Slot, type Stack, coinText, levelNeed,
  half, hotbarItem, sortOf, split, splitCoins, transfer,
} from "./rpg";

/** What the panel needs from the game. */
export interface PanelHost {
  hero: Hero;
  player: Character;
  explorer: SpriteSheet;
  /** Shows a note over the player. */
  note(n: Note): void;
  /** Called after the panel changed the hero (equipped, ate, dropped). */
  heroChanged(): void;
  /** Shows outdoor maps on the player's map of the island (false if it had them all), and whether it has. */
  unveil(maps: string[]): boolean;
  unveiled(maps: string[]): boolean;
  /** Takes a bag square out and drops it on the ground by the player (a note to show). */
  dropItem(index: number): Note | null;
  /** Shuts the book to set a bag square down where the player chooses on the map. */
  placeItem(index: number): Note | null;
  /** Shuts the book to move the open chest (one in a building of the player's, `movable`). */
  moveChest(): void;
  /** The chest the player has open, if any. */
  chest: { title: string; items: (Stack | null)[]; movable: boolean } | null;
  /** Called after the panel changed the open chest's contents. */
  chestChanged(): void;
  closeChest(): void;
  /** What people remember, with the quests they have given (talk.ts, quests.ts). */
  people: People;
  /** Who travels with the player. */
  party: Party;
  /** A map's name, as the player knows it. */
  mapName(id: string): string;
  /** A member's HP on the map, and whether they are near enough to hand things to. */
  memberStatus(id: string): { hp: number; maxHp: number; alive: boolean; near: boolean };
  /** Someone as they are dressed, to be drawn (null until their sheet has come). */
  figure(id: string): Figure | null;
  /** The person whose gear and bag are open beside the bag (in place of a chest). */
  readonly trading: string | null;
  setTrading(id: string | null): void;
  /** Turns the book to the Bag page (a companion's kit was opened from the Party page). */
  showBag(): void;
  /** Opens the map to travel by a wand of travel (its item id) carried. */
  travelBy(id: string): void;
  /** Turns the book to an item's almanac entry (its Back returns to the Bag). */
  lookUp(id: string): void;
}

/** A line of the right-click menu. */
interface Choice {
  text: string;
  /** Set apart from the lines above it. */
  apart?: boolean;
  run(): void;
}

/** What using an item from the bag at a click is called (Panel.useBag), or null if a click does nothing. */
function useWord(d: ItemDef): string | null {
  if (d.slot) return d.slot === "main" ? "Hold" : "Wear";
  if (d.ammo) return "Equip and shoot these next";
  if (d.travels) return "Travel with it";
  if (d.spell || d.recipe || d.chart) return "Read";
  if (d.bait) return "Bait your hook";
  if (d.draught || ["potion", "mug"].includes(sortOf(d))) return "Drink";
  if (d.heal) return "Eat";
  return d.cures ? "Use" : null;
}

/** A grid of item squares, each `data-<kind>="<index>"` (its index in `items`, or `at[k]`). */
function squares(items: (Stack | null)[], kind: "bag" | "chest" | "ready" | "arrow", hero?: Hero, at?: number[]): string {
  return items.map((st, k) => {
    const i = at ? at[k] : k;
    if (!st) return `<div class="sq" data-${kind}="${i}"></div>`;
    const def = ITEMS[st.id];
    // A charged staff or wand shows its charges left (the hero's).
    const badge = st.qty > 1 ? `<span class="qty">${st.qty}</span>` : hero && chargesOf(st.id) ? chargeBadge(hero, st.id) : "";
    // The arrows the bow looses next are marked.
    const mark = kind === "arrow" && hero?.nockable() === st.id ? `<span class="nocked" title="Your bow shoots these next">➶</span>` : "";
    return `<div class="sq full" data-${kind}="${i}" data-item="${st.id}" draggable="true">${iconSvg(def.icon, def.tint)}${badge}${mark}</div>`;
  }).join("");
}

/** The Equip squares: main-hand items, and spells kept ready to cast from empty hands. */
function readyHtml(h: Hero): string {
  return h.ready.map((st, i) => {
    const spell = h.readySpells[i];
    if (!spell) return squares([st], "ready", h, [i]);
    const def = SPELLS[spell];
    const title = `${def.name} (${def.cost} ME) · click to take it up: your hands are empty, and a right click casts it · drag it off to take it out (it stays in your book)`;
    return `<div class="sq full spell" data-ready="${i}" data-rspell="${spell}" draggable="true" title="${esc(title)}">${spellSvg(spell)}</div>`;
  }).join("");
}

/** The bag's tabs, and the desk's (company/desk.ts): All, then a tab for each kind of thing (itemTab). */
export type ItemTab = "all" | "gear" | "foraged" | "fish" | "meat" | "potions" | "dishes" | "food" | "other";
export const ITEM_TABS: [ItemTab, string][] = [
  ["all", "All"], ["gear", "Gear"], ["foraged", "Foraged"], ["fish", "Fish"], ["meat", "Meat"], ["potions", "Potions"],
  ["dishes", "Dishes"], ["food", "Food"], ["other", "Other"],
];
/** The tab an item is shown under (besides All). */
export function itemTab(d: ItemDef): ItemTab {
  if (d.slot || d.ammo) return "gear";
  if (d.dish) return "dishes";
  if (d.draught || d.cures || sortOf(d) === "potion") return "potions";
  if (sortOf(d) === "fish") return "fish";
  if (sortOf(d) === "meat") return "meat";
  if (d.forage) return "foraged";
  if (d.heal) return "food";
  return "other";
}

/** The bag, at a tab: every square (All), or what is of the tab's kind and empty squares after
 *  it (to drop into), a row at least. Same `data-bag` numbering either way. */
function bagHtml(h: Hero, tab: ItemTab): string {
  const counts = new Map<ItemTab, number>();
  for (const st of h.bag) if (st) counts.set(itemTab(ITEMS[st.id]), (counts.get(itemTab(ITEMS[st.id])) ?? 0) + 1);
  const all = h.bag.filter(Boolean).length;
  const tabs = ITEM_TABS.filter(([t]) => t === "all" || t === tab || counts.get(t)).map(([t, name]) =>
    `<span class="bagt${t === tab ? " on" : ""}" data-bagtab="${t}">${name} <small>${t === "all" ? all : counts.get(t) ?? 0}</small></span>`).join("");
  let at = h.bag.map((_, i) => i);
  if (tab !== "all") {
    const mine = at.filter((i) => h.bag[i] && itemTab(ITEMS[h.bag[i]!.id]) === tab);
    const empty = at.filter((i) => !h.bag[i]);
    const pad = (BAG_ROW - (mine.length % BAG_ROW)) % BAG_ROW || BAG_ROW;
    at = [...mine, ...empty.slice(0, pad)];
  }
  return `<div class="bagtabs">${tabs}</div><div class="bag-grid">${squares(at.map((i) => h.bag[i]), "bag", h, at)}</div>`;
}

/** Charges left on a charged item, for the corner of its square. */
function chargeBadge(hero: Hero, id: string): string {
  const left = hero.chargesLeft(id);
  return `<span class="qty charges${left ? "" : " spent"}">${left}/${chargesOf(id)!.charges}</span>`;
}

export type PanelTab = "bag" | "party";

/** A member's kit slots, in the panel's order. */
/** The order someone's gear is shown in. */
export const KIT_SLOTS: Slot[] = ["main", "off", "head", "body", "hands", "legs", "feet", "neck", "ring", "ring2"];

export class Panel {
  readonly root: HTMLElement;
  private readonly portrait: HTMLCanvasElement;
  private readonly tip: HTMLElement;
  /** The right-click menu, and what its lines do (empty while it is shut). */
  private readonly menu: HTMLElement;
  private choices: Choice[] = [];
  private readonly parts: Record<"slotsL" | "slotsR" | "ready" | "arrows" | "head" | "stats" | "coins" | "chest" | "kit" | "side" | "bag" | "party", HTMLElement>;
  /** The bag's tab shown, and each tab's scroll. */
  private bagTab: ItemTab = "all";
  private bagScroll: Partial<Record<ItemTab, number>> = {};
  /** The Bag was turned to: its scroll is put back, not read (a hidden page may lose it). */
  private turnedTo = false;
  private readonly bagView: HTMLElement;
  private keys: Record<string, string> = {};
  private tab: PanelTab = "bag";
  /** In the open kit: an upgrade to say yes or no to, and how the last thing done there went. */
  private ask: Upgrade | null = null;
  private said = "";
  private fitted: string | null = null;
  private time = 0;
  private drag: { from: "bag" | "chest" | "ready" | "arrow"; index: number } | { from: "slot"; slot: Slot } | { from: "kit"; place: KitPlace } | null = null;
  /** A spell being dragged from an Equip square: let go anywhere but on Equip or the hand, it is taken out. */
  private spellOff: { index: number; spell: SpellId } | null = null;
  /** The member the player has asked to dismiss, awaiting a yes or no. */
  private confirm: string | null = null;

  constructor(private readonly host: PanelHost) {
    const root = document.createElement("div");
    root.id = "panel";
    root.innerHTML = `
      <div class="bagview">
        <section class="sheetcol">
          <div class="gear">
            <div class="slots" data-part="slotsL"></div>
            <div class="portrait"><canvas title="Click to turn"></canvas></div>
            <div class="slots" data-part="slotsR"></div>
          </div>
          <div class="ready" title="Main-hand things kept ready: the hand on the hotbar lists them, and Q goes round them"><h4>Equip</h4><div class="readygrid" data-part="ready"></div></div>
          <div class="ready" title="The arrows your bow shoots: with a bow in hand, the square left of the hotbar chooses between them"><h4>Arrows</h4><div class="readygrid" data-part="arrows"></div></div>
          <div data-part="head"></div>
          <div class="stats" data-part="stats"></div>
          <div class="coins" data-part="coins"></div>
        </section>
        <section class="bagcol">
          <h3>Bag</h3>
          <div class="bag" data-part="bag"></div>
          <p class="khint dim">Click to wear or use · drag onto gear, Equip, Arrows or the hotbar · Ctrl+click splits a stack in half (Ctrl+drag puts the half where you drop it) · right-click for more: its almanac entry, setting it down</p>
        </section>
        <section class="sidecol">
          <div class="chest" data-part="chest"></div>
          <div class="chest kit" data-part="kit"></div>
          <p class="sidehint dim" data-part="side"></p>
        </section>
      </div>
      <div class="party" data-part="party"></div>`;
    this.root = root;
    const part = (name: string) => root.querySelector<HTMLElement>(`[data-part="${name}"]`)!;
    this.parts = {
      slotsL: part("slotsL"), slotsR: part("slotsR"), ready: part("ready"), arrows: part("arrows"), head: part("head"), stats: part("stats"),
      coins: part("coins"), chest: part("chest"), kit: part("kit"), side: part("side"), bag: part("bag"),
      party: part("party"),
    };
    this.bagView = root.querySelector(".bagview")!;
    this.portrait = root.querySelector(".portrait canvas")!;
    this.tip = document.createElement("div");
    this.tip.className = "itemtip";
    this.menu = document.createElement("div");
    this.menu.id = "itemmenu";
    document.body.append(root, this.tip, this.menu);
    this.wire();
    this.setTab("bag");
  }

  /** Shows the Bag page or the Party page. */
  show(tab: PanelTab): void {
    if (tab !== this.tab) this.setTab(tab);
    this.turnedTo = true;
  }

  /** Hides the tooltip and the right-click menu (the book was shut or turned under them). */
  hideTip(): void {
    this.tip.style.display = "none";
    this.closeMenu();
  }

  // ------------------------------------------------------------ drawing

  update(dt: number): void {
    this.time += dt;
    const h = this.host.hero;
    const p = this.host.player;
    this.drawPortrait();

    this.section("slotsL", JSON.stringify(LEFT_SLOTS.map((s) => h.worn[s])), () => LEFT_SLOTS.map((s) => this.slotHtml(s)).join(""));
    this.section("slotsR", JSON.stringify([RIGHT_SLOTS.map((s) => [h.worn[s], h.chargesLeft(h.worn[s] ?? "")])]), () => RIGHT_SLOTS.map((s) => this.slotHtml(s)).join(""));

    this.section("ready", JSON.stringify([h.ready, h.readySpells]), () => readyHtml(h));
    this.section("arrows", JSON.stringify([h.arrows, h.quiver]), () => squares(h.arrows, "arrow", h));

    const need = levelNeed(h.level);
    this.section("head", `${h.name}|${h.level}|${Math.floor(h.xp)}`, () => `
      <div class="name">${esc(h.name)}</div>
      <div class="sub">Level ${h.level} <span class="dim">·</span> ${h.kills} slain</div>
      <div class="bar xp"><i style="width:${(100 * h.xp) / need}%"></i><span>XP ${Math.floor(h.xp)} / ${need}</span></div>`);

    const hp = Math.ceil(p.hp);
    const [d0, d1] = h.damage;
    const me = Math.floor(h.me);
    this.section("stats", `${hp}|${h.maxHp}|${me}|${h.maxMe}|${h.attack}|${h.defense}|${p.alive}`, () => `
      <div class="bar hp${hp / h.maxHp < 0.3 ? " low" : ""}"><i style="width:${(100 * hp) / h.maxHp}%"></i><span>HP ${hp} / ${h.maxHp}</span></div>
      <div class="bar me"><i style="width:${(100 * me) / h.maxMe}%"></i><span>ME ${me} / ${h.maxMe}</span></div>
      <div class="stat"><b>Attack</b><em>${h.attack}</em><small>${d0}–${d1} damage</small></div>
      <div class="stat"><b>Defence</b><em>${h.defense}</em><small>blocks ${Math.round(h.reduction * 100)}% of each blow</small></div>`);

    this.section("coins", `${h.coins}`, () => {
      const c = splitCoins(h.coins);
      return `<span class="coin gold"></span>${c.gold}<span class="coin silver"></span>${c.silver}<span class="coin copper"></span>${c.copper}`;
    });

    const chest = this.host.chest;
    this.section("chest", chest ? `${chest.title}|${JSON.stringify(chest.items)}` : "", () => {
      this.parts.chest.style.display = chest ? "" : "none";
      if (!chest) return "";
      const move = chest.movable ? `<span class="btn move" data-move="1" title="Pick the chest up and set it down somewhere else in the room">Move</span>` : "";
      return `<div class="chest-head"><b>${esc(chest.title)}</b>${move}<span class="close" data-close="1" title="Close (Esc)">✕</span></div>
        <div class="grid">${squares(chest.items, "chest")}</div>`;
    });
    // An open kit: a member's gear and bag.
    const tid = this.host.trading;
    if (tid !== this.fitted) {
      this.fitted = tid;
      this.ask = null;
      this.said = "";
    }
    const kit = tid ? this.host.party.kit(tid) : null;
    const st = tid ? this.host.memberStatus(tid) : null;
    this.section("kit", kit ? JSON.stringify([tid, kit.worn, kit.fixed, kit.ready, kit.arrows, kit.bag, Math.ceil(st!.hp), this.host.party.opinion(tid!), this.ask, this.said, this.packOf(tid!)]) : "", () => {
      this.parts.kit.style.display = kit ? "" : "none";
      if (!kit || !tid) return "";
      const mood = opinionWord(this.host.party.opinion(tid));
      return `<div class="chest-head"><b>${esc(kit.name)}</b><span class="mood" style="color:${mood.color}">${mood.word}</span><span class="close" data-close="kit" title="Close (Esc)">✕</span></div>
        ${sheetHtml(this.host.party.fitting(tid), `<span>HP <em>${Math.ceil(st!.hp)}/${kit.maxHp}</em></span>`, this.ask, this.said)}
        <p class="khint dim">Click your bag to give · click theirs to take · Shift: a whole stack · Ctrl: half of it · what is marked with a lock is their own · they take up what is in Equip as it serves</p>`;
    });
    // Nothing open beside the bag: what goes there.
    // Nothing beside it: the bag takes the room, twice as wide.
    this.bagView.classList.toggle("wide", !(chest || kit));
    this.section("side", chest || kit ? "x" : "", () => {
      this.parts.side.style.display = chest || kit ? "none" : "";
      return `Open a chest, or a companion's gear and bag (on the Party page), and it shows here.`;
    });
    // The party: who, how they are, what they want.
    const party = this.host.party;
    if (this.tab === "party") {
      const key = JSON.stringify([party.members.map((m) => {
        const s = this.host.memberStatus(m.id);
        // Only what is shown: some of their state ticks every frame, and rewriting the cards
        // every frame would swallow clicks on their buttons.
        const kit = party.kit(m.id);
        return [m.id, m.quest, m.owed, m.order, mends(kit), Math.ceil(s.hp), s.alive, s.near, kit.spells.length && Math.floor(kit.me), kit.maxMe, party.skillText(m.id),
          party.opinion(m.id), kit.maxHp, kit.attack, kit.defense];
      }), this.confirm, h.coins > 0, party.autoPay, party.wergilds, this.host.people.bodies]);
      this.section("party", key, () => this.partyHtml());
    }
    if (this.tab === "bag") {
      h.tidy();  // a row is added as soon as the last one is taken (by dragging too)
      // Rewriting the bag would reset its scroll; each tab keeps its own.
      const was = this.parts.bag.querySelector<HTMLElement>(".bag-grid");
      if (was && !this.turnedTo) this.bagScroll[this.bagTab] = was.scrollTop;
      this.turnedTo = false;
      const key = JSON.stringify([this.bagTab, h.bag, h.bag.map((b) => (b && chargesOf(b.id) ? h.chargesLeft(b.id) : 0))]);
      this.section("bag", key, () => bagHtml(h, this.bagTab));
      const grid = this.parts.bag.querySelector<HTMLElement>(".bag-grid");
      const top = this.bagScroll[this.bagTab] ?? 0;
      if (grid && grid.scrollTop !== top) grid.scrollTop = top;
    }
  }

  /** The party tab: a card for each member. */
  private partyHtml(): string {
    const party = this.host.party;
    const h = this.host.hero;
    // Those who died: where a body still lies with its gear, and the death-fees owed.
    const dead = new Set([...Object.keys(this.host.people.bodies), ...party.wergilds.map((w) => w.who)]);
    const fallen = [...dead].map((id) => {
      const body = this.host.people.bodies[id];
      const due = party.wergilds.filter((w) => w.who === id);
      return `<div class="req late auto-wide"><span>${esc(personOf(id).name)} is dead.${body ? ` <small>The body lies in ${esc(this.host.mapName(body.map))}, with the gear still on it.</small>` : ""}
        ${due.map((w) => `<small>Wergild: ${coinText(w.amount)}, owed to ${esc(personOf(w.to).name)}${personOf(w.to).title ? `, ${esc(personOf(w.to).title!)}` : ""}.</small>`).join(" ")}</span></div>`;
    }).join("");
    if (!party.members.length) {
      return `${fallen}<p class="dim empty">Nobody travels with you. Some people will come along if asked, for a quest, for pay, or for the company.</p>`;
    }
    const auto = `<div class="auto" data-act="auto" title="Paid from your purse at the end of each day. With it off, or too little in the purse, they come and ask.">
      <i class="box${party.autoPay ? " on" : ""}">${party.autoPay ? "✓" : ""}</i>Pay wages automatically each day</div>`;
    return auto + fallen + party.members.map((m) => {
      const { person } = party.def(m.id);
      const wage = party.wage(m.id);
      const kit = party.kit(m.id);
      const s = this.host.memberStatus(m.id);
      const mood = opinionWord(party.opinion(m.id));
      const hp = Math.ceil(s.hp);
      const terms = [
        m.quest ? `With you until <i>${esc(QUESTS[m.quest]?.title ?? m.quest)}</i> is done` : "",
        wage ? `${coinText(wage)} a day` : "",
        m.wergild ? `${coinText(m.wergild)} if they die` : "",
      ].filter(Boolean).join(" · ") || "Comes for the company";
      const late = party.late(m.id);
      const owed = m.owed > 0
        ? `<div class="req${late ? " late" : ""}"><span>Owed ${coinText(m.owed)}${late ? ` <small>${late} day${late > 1 ? "s" : ""} late</small>` : ""}</span>
            <span class="btn${h.coins > 0 ? "" : " off"}" data-act="pay" data-id="${m.id}">Pay</span></div>` : "";
      const confirm = this.confirm === m.id
        ? `<div class="req confirm"><span>Part ways with ${esc(person.name)}? <small>What you lent them comes to you; what is their own goes with them.${m.owed > 0 ? " They will remember what you owe." : ""}</small></span>
            <span class="btn" data-act="dismiss" data-id="${m.id}">Yes</span><span class="btn" data-act="keep" data-id="${m.id}">No</span></div>` : "";
      return `<div class="member">
        <div class="row"><b>${esc(person.name)}</b><small class="dim">${esc(person.title ?? "")} · level ${kit.level}</small>
          <span class="mood" style="color:${mood.color}" data-mood="${m.id}">${mood.word}</span></div>
        <div class="bar hp${hp / s.maxHp < 0.3 ? " low" : ""}"><i style="width:${(100 * hp) / s.maxHp}%"></i><span>${s.alive ? `HP ${hp} / ${Math.round(s.maxHp)}` : ""}</span></div>
        ${kit.spells.length ? `<div class="bar me"><i style="width:${(100 * kit.me) / kit.maxMe}%"></i><span>ME ${Math.floor(kit.me)} / ${kit.maxMe}</span></div>` : ""}
        <small>${esc(party.skillText(m.id))}</small>
        <small class="dim">Attack ${kit.attack} · Defence ${kit.defense} · ${terms}</small>
        <div class="orders"><span class="dim">In a fight</span>${(Object.keys(ORDERS) as Order[]).filter((o) => o !== "heal" || mends(kit)).map((o) =>
          `<span class="order${o === (m.order ?? "own") ? " on" : ""}" data-act="order" data-order="${o}" data-id="${m.id}" title="${esc(ORDERS[o].hint)}">${ORDERS[o].name}</span>`).join("")}</div>
        ${owed}${confirm}
        <div class="btns">
          <span class="btn${s.near ? "" : " off"}" data-act="trade" data-id="${m.id}" title="${s.near ? "Hand things over or take them" : "Too far away"}">Gear &amp; bag</span>
          <span class="btn" data-act="ask" data-id="${m.id}">Part ways</span>
        </div>
      </div>`;
    }).join("");
  }

  /** What someone out at work carries with the others, as it is now. */
  private packOf(id: string): unknown {
    const { pack } = this.host.party.fitting(id);
    return pack && [pack.goods, pack.coins, pack.with];
  }

  /** Rewrites a section's HTML when its key changes. */
  private section(name: keyof Panel["parts"], key: string, html: () => string): void {
    if (this.keys[name] === key) return;
    this.keys[name] = key;
    this.parts[name].innerHTML = html();
  }

  private slotHtml(slot: Slot): string {
    const id = this.host.hero.worn[slot];
    if (!id) return `<div class="sq slot empty" data-slot="${slot}" title="${SLOT_NAMES[slot]}">${iconSvg(SLOT_ICONS[slot], "#ffffff")}</div>`;
    const def = ITEMS[id];
    return `<div class="sq slot full" data-slot="${slot}" data-item="${id}" draggable="true">${iconSvg(def.icon, def.tint)}${chargesOf(id) ? chargeBadge(this.host.hero, id) : ""}</div>`;
  }

  private drawPortrait(): void {
    const p = this.host.player;
    drawFigure(this.portrait, { sheets: [this.host.explorer, ...p.anim.layers], state: p.anim.alias.idle ?? "idle" }, this.time, p.alive);
    // And whoever's kit is open.
    const canvas = this.parts.kit.querySelector("canvas");
    const them = canvas && this.host.trading && this.host.figure(this.host.trading);
    if (them) drawFigure(canvas, them, this.time);
  }

  // ------------------------------------------------------------ actions

  private act(fn: () => Note | null | void): void {
    const note = fn();
    if (note) this.host.note(note);
    this.host.heroChanged();
    if (this.host.chest) this.host.chestChanged();
    this.keys = {};
    this.tip.style.display = "none";
  }

  /** Does something with the open kit. */
  private fit(run: (f: Fitting) => Outcome): void {
    const id = this.host.trading;
    if (!id) return;
    this.act(() => {
      const o = run(this.host.party.fitting(id));
      this.ask = "ask" in o ? o.ask : null;
      this.said = "why" in o ? o.why : "done" in o ? o.done : "";
    });
  }

  private useBag(i: number): void {
    const h = this.host.hero;
    const st = h.bag[i];
    if (!st) return;
    const def = ITEMS[st.id];
    if (def.slot) this.act(() => h.equip(i));
    else if (def.ammo) this.act(() => h.toArrows(i) ?? h.chooseArrows(st.id));
    else if (def.travels) this.host.travelBy(st.id);
    else if (def.spell) {
      // Reading a scroll writes its spell into the book, and uses the scroll up.
      const spell = def.spell;
      this.act(() => {
        const note = h.learnSpell(spell);
        if (!note) return { text: `${SPELLS[spell].name} is already in your book` };
        this.host.people.journal.learnedSpell(spell, "scroll");
        if (--st.qty <= 0) h.bag[i] = null;
        return note;
      });
    } else if (def.recipe) {
      // Reading a recipe teaches a way to make it, and uses the recipe up.
      const what = def.recipe;
      this.act(() => {
        const people = this.host.people;
        if (knowsRecipe(people, what)) return { text: "You already know how to make that" };
        const r = teachRecipe(what);
        if (!r || !people.journal.taught(r, "written")) return { text: "The writing is too faded to follow" };
        if (--st.qty <= 0) h.bag[i] = null;
        return { text: `Recipe: ${ITEMS[r.result].name}`, color: "#ecd27a", big: true };
      });
    } else if (def.chart) {
      // Reading a map shows its part of the island on the player's own, and uses it up.
      const chart = CHARTS[def.chart];
      this.act(() => {
        if (!this.host.unveil(chart.maps)) return { text: "Your own map shows all of this already" };
        if (--st.qty <= 0) h.bag[i] = null;
        return { text: `${chart.name}: drawn on your own map (M)`, color: "#9fe0ff", big: true };
      });
    } else if (def.heal || def.draught || def.cures || def.bait) {
      const p = this.host.player;
      if (!p.alive) return;
      this.act(() => {
        const r = h.consume(i, p.hp, p.ailing);
        p.hp = r.hp;
        p.cure(...r.cured);
        return r.note;
      });
    }
  }

  /** Splits the stack in a square: half to the chest or the kit that is open, or from it to the bag, or with
   *  neither, to a square of its own. False if there is nothing there to halve. */
  private takeHalf(el: HTMLElement): boolean {
    const h = this.host.hero;
    const items = this.host.chest?.items;
    const tid = items ? null : this.host.trading;
    const { bag, chest, arrow } = el.dataset;
    const place = tid ? kitPlace(el) : null;
    if (place) {
      const f = this.host.party.fitting(tid!);
      const n = half("bag" in place ? f.kit.bag[place.bag]?.qty ?? 0 : "arrow" in place ? f.kit.arrows[place.arrow]?.qty ?? 0
        : "pack" in place ? f.pack?.count(place.pack) ?? 0 : 0);
      if (n) this.fit((x) => x.take(place, n));
      return n > 0;
    }
    const from = bag ? h.bag : chest ? items : arrow ? h.arrows : undefined;
    const i = +(bag ?? chest ?? arrow ?? 0);
    const st = from?.[i];
    const n = half(st?.qty ?? 0);
    if (!from || !st || !n) return false;
    if (bag && tid) this.fit((f) => f.offer(st.id, n));
    else if (bag && items) this.act(() => (split(from, i, n, items) ? null : { text: "The chest is full" }));
    else this.act(() => (split(from, i, n, h.bag) ? null : { text: "Bag is full" }));
    return true;
  }

  /** Wears an item from a chest square, putting what was worn in its place. */
  private wearFromChest(items: (Stack | null)[], i: number, slot: Slot): Note | null {
    const def = ITEMS[items[i]?.id ?? ""];
    if (!fitsSlot(def, slot)) return { text: def?.slot ? `That goes in ${SLOT_NAMES[def.slot]}` : "That can't be worn" };
    return this.host.hero.equipFrom(items, i, slot);
  }

  /** Takes off what is worn in a slot into a chest square (or the chest's first free one). */
  private stowInChest(items: (Stack | null)[], slot: Slot, j: number): Note | null {
    const h = this.host.hero;
    const id = h.worn[slot];
    if (!id) return null;
    if (items[j] && fitsSlot(ITEMS[items[j]!.id], slot)) return this.wearFromChest(items, j, slot);
    const at = items[j] ? items.indexOf(null) : j;
    if (at < 0) return { text: "The chest is full" };
    items[at] = { id, qty: 1 };
    delete h.worn[slot];
    return null;
  }

  private setTab(tab: PanelTab): void {
    this.tab = tab;
    this.bagView.style.display = tab === "bag" ? "" : "none";
    this.parts.party.style.display = tab === "party" ? "" : "none";
    this.confirm = null;
    this.keys = {};
  }

  private wire(): void {
    const r = this.root;
    const h = () => this.host.hero;
    const target = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>(`${KIT_SQUARES},[data-bag],[data-chest],[data-slot],[data-ready],[data-arrow],[data-close],[data-act],[data-move],[data-bagtab],[data-figure],[data-upgrade]`);
    const chest = () => this.host.chest?.items;
    /** The member whose kit is open (none while a chest is). */
    const trading = () => (this.host.chest ? null : this.host.trading);

    // Nothing in the panel takes keyboard focus, so Space and the arrows stay with the game.
    r.addEventListener("mousedown", (e) => {
      if (!(e.target as HTMLElement).closest("[draggable]")) e.preventDefault();
    });
    r.addEventListener("contextmenu", (e) => e.preventDefault());
    this.portrait.addEventListener("click", turnFigure);

    r.addEventListener("click", (e) => {
      const el = target(e);
      if (!el) return;
      const items = chest();
      const tid = trading();
      if (el.dataset.bagtab) {
        const grid = this.parts.bag.querySelector<HTMLElement>(".bag-grid");
        if (grid) this.bagScroll[this.bagTab] = grid.scrollTop;
        this.bagTab = el.dataset.bagtab as ItemTab;
        this.keys.bag = "";
      } else if (el.dataset.act) this.partyAct(el);
      else if (el.dataset.figure) turnFigure();
      else if (el.dataset.upgrade) {
        const { ask } = this;
        if (ask && el.dataset.upgrade === "yes") this.fit((f) => f.wear(ask.from, ask.slot, true));
        else this.ask = null;
      }
      else if (el.dataset.move) this.host.moveChest();
      else if (el.dataset.close === "kit") this.act(() => this.host.setTrading(null));
      else if (el.dataset.close) this.host.closeChest();
      // Half a stack with Ctrl: to the chest or the kit that is open, or from it, else into a square of its own.
      else if ((e.ctrlKey || e.metaKey) && this.takeHalf(el)) return;
      // One of a stack at a click; the whole stack with Shift (or by dragging).
      else if (tid && kitPlace(el)) {
        if (el.dataset.item) this.fit((f) => f.take(kitPlace(el)!, e.shiftKey ? undefined : 1));
      }
      else if (tid && el.dataset.bag && h().bag[+el.dataset.bag]) {
        const { id, qty } = h().bag[+el.dataset.bag]!;
        this.fit((f) => f.offer(id, e.shiftKey ? qty : 1));
      }
      else if (el.dataset.chest && items) {
        this.act(() => (items[+el.dataset.chest!] && !h().takeOut(items, +el.dataset.chest!) ? { text: "Bag is full" } : null));
      } else if (el.dataset.bag && items) {
        this.act(() => {
          const st = h().bag[+el.dataset.bag!];
          if (!st) return null;
          return !transfer(h().bag, +el.dataset.bag!, items) ? { text: "The chest is full" } : null;
        });
      } else if (el.dataset.bag) this.useBag(+el.dataset.bag);
      else if (el.dataset.slot) this.act(() => h().unequip(el.dataset.slot as Slot));
      else if (el.dataset.ready && (h().ready[+el.dataset.ready] || h().readySpells[+el.dataset.ready])) this.act(() => h().hold(+el.dataset.ready!));
      else if (el.dataset.arrow && el.dataset.item) this.act(() => h().chooseArrows(el.dataset.item!));
    });
    // A right click opens the menu of what can be done with an item; with Shift, a bag
    // square is dropped at the player's feet.
    r.addEventListener("auxclick", (e) => {
      const el = target(e);
      if (e.button !== 2 || !el?.dataset.item) return;
      if (e.shiftKey && el.dataset.bag) this.act(() => this.host.dropItem(+el.dataset.bag!));
      else this.openMenu(el, e.clientX, e.clientY);
    });
    this.menu.addEventListener("contextmenu", (e) => e.preventDefault());
    this.menu.addEventListener("mousedown", (e) => e.preventDefault());
    this.menu.addEventListener("click", (e) => {
      const line = (e.target as HTMLElement).closest<HTMLElement>("[data-choice]");
      const choice = line && this.choices[+line.dataset.choice!];
      if (!choice) return;
      this.closeMenu();
      choice.run();
    });
    // A press or a scroll anywhere else shuts it, and Esc (which then leaves the book open).
    document.addEventListener("mousedown", (e) => {
      if (!this.menu.contains(e.target as Node)) this.closeMenu();
    }, true);
    document.addEventListener("wheel", () => this.closeMenu(), { capture: true, passive: true });
    window.addEventListener("keydown", (e) => {
      if (e.code !== "Escape" || !this.choices.length) return;
      e.stopImmediatePropagation();
      this.closeMenu();
    }, true);

    // Drag and drop between bag squares and gear slots.
    r.addEventListener("dragstart", (e) => {
      const el = target(e);
      if (el?.dataset.bag) this.drag = { from: "bag", index: +el.dataset.bag };
      else if (el?.dataset.chest) this.drag = { from: "chest", index: +el.dataset.chest };
      else if (el && kitPlace(el)) this.drag = { from: "kit", place: kitPlace(el)! };
      else if (el?.dataset.slot) this.drag = { from: "slot", slot: el.dataset.slot as Slot };
      else if (el?.dataset.ready) this.drag = { from: "ready", index: +el.dataset.ready };
      else if (el?.dataset.arrow) this.drag = { from: "arrow", index: +el.dataset.arrow };
      else return;
      this.spellOff = el.dataset.rspell ? { index: +el.dataset.ready!, spell: el.dataset.rspell as SpellId } : null;
      // (On to the hotbar too, as from the book.)
      if (this.spellOff) e.dataTransfer?.setData(SPELL_DRAG, this.spellOff.spell);
      e.dataTransfer?.setData("text/plain", "item");
      // The bag's and a chest's items can be dropped on the hotbar (hotbar.ts) too.
      if ((el.dataset.bag || el.dataset.chest || el.dataset.slot) && el.dataset.item) e.dataTransfer?.setData(ITEM_DRAG, el.dataset.item);
      this.tip.style.display = "none";
    });
    r.addEventListener("dragover", (e) => {
      if (this.drag && target(e)) e.preventDefault();
      // A spell from a hotbar square onto an Equip square.
      else if (!this.drag && target(e)?.dataset.ready && e.dataTransfer?.types.includes(SPELL_DRAG)) e.preventDefault();
    });
    r.addEventListener("dragend", () => {
      const off = this.spellOff;
      this.drag = null;
      this.spellOff = null;
      if (off && h().readySpells[off.index] === off.spell) this.act(() => void h().unreadySpell(off.index));
    });
    r.addEventListener("drop", (e) => {
      e.preventDefault();
      const el = target(e);
      const d = this.drag;
      this.drag = null;
      // A spell from an Equip square goes to another or to the hand; dropped anywhere else, `dragend` takes it out.
      if (this.spellOff) {
        if (!el?.dataset.ready && el?.dataset.slot !== "main") return;
        this.spellOff = null;
      }
      const spell = e.dataTransfer?.getData(SPELL_DRAG) as SpellId | undefined;
      if (!d && el?.dataset.ready && spell && SPELLS[spell]) {
        const j = +el.dataset.ready;
        this.act(() => (h().readySpells[j] === spell ? null : h().readySpell(spell, j)));
        return;
      }
      if (!el || !d) return;
      const hero = h();
      const items = chest();
      const tid = trading();
      // With Ctrl, half the stack: to a free square, or one with the same in it.
      if ((e.ctrlKey || e.metaKey) && (d.from === "bag" || d.from === "chest" || d.from === "arrow") && (el.dataset.bag || (el.dataset.chest && items))) {
        const from = d.from === "bag" ? hero.bag : d.from === "arrow" ? hero.arrows : items;
        const n = half(from?.[d.index]?.qty ?? 0);
        if (from && n) {
          const [to, j] = el.dataset.bag ? [hero.bag, +el.dataset.bag] : [items!, +el.dataset.chest!];
          this.act(() => (split(from, d.index, n, to, j) || (from === to && j === d.index) ? null : { text: "Half a stack goes in a free square, or with more of the same" }));
          return;
        }
      }
      // A member's kit: give, take, or change what they wear.
      const place = kitPlace(el);
      if (tid && (d.from === "kit" || place)) {
        const item = d.from === "bag" ? hero.bag[d.index] : null;
        if (d.from === "kit") {
          if (place || el.dataset.bag) this.fit((f) => f.move(d.place, place ?? "pile"));
          else if (el.dataset.ready || el.dataset.arrow) this.host.note({ text: "Into your bag first" });
        } else if (item && place) this.fit((f) => f.move({ item: item.id, qty: item.qty }, place));
        else if (d.from === "slot") this.host.note({ text: "Take it off first" });
        else if (d.from !== "bag") this.host.note({ text: "Into your bag first" });
        return;
      }
      if (d.from === "kit") return;
      if (items && d.from === "chest") {
        if (el.dataset.chest) this.act(() => void transfer(items, d.index, items, +el.dataset.chest!));
        else if (el.dataset.bag) this.act(() => void transfer(items, d.index, hero.bag, +el.dataset.bag!));
        else if (el.dataset.slot) this.act(() => this.wearFromChest(items, d.index, el.dataset.slot as Slot));
        return;
      }
      if (items && el.dataset.chest) {
        const j = +el.dataset.chest;
        if (d.from === "bag") {
          // What is in the chest square swaps into the bag's.
          this.act(() => void transfer(hero.bag, d.index, items, j));
        }
        else if (d.from === "slot") this.act(() => this.stowInChest(items, d.slot, j));
        return;
      }
      if (d.from === "chest") {
        if (el.dataset.ready || el.dataset.arrow) this.host.note({ text: "Into your bag first" });
        return;
      }
      // The Arrows squares: in from the bag, out to it, or swapped.
      if (d.from === "arrow") {
        if (el.dataset.bag) this.act(() => hero.fromArrows(d.index, +el.dataset.bag!));
        else if (el.dataset.arrow) {
          const j = +el.dataset.arrow;
          this.act(() => void ([hero.arrows[d.index], hero.arrows[j]] = [hero.arrows[j], hero.arrows[d.index]]));
        } else if (el.dataset.ready) this.host.note(NOT_READY);
        return;
      }
      if (el.dataset.arrow) {
        if (d.from === "bag") this.act(() => hero.toArrows(d.index, +el.dataset.arrow!));
        else this.host.note(NOT_ARROWS);
        return;
      }
      // The Equip squares: in from the bag or the hand, out to the bag or the hand, or swapped.
      if (d.from === "ready") {
        if (el.dataset.bag) this.act(() => hero.fromReady(d.index, +el.dataset.bag!));
        else if (el.dataset.slot === "main") this.act(() => hero.hold(d.index));
        else if (el.dataset.ready) {
          const j = +el.dataset.ready;
          this.act(() => void hero.swapReady(d.index, j));
        } else if (el.dataset.slot) this.host.note(NOT_READY);
        return;
      }
      if (el.dataset.ready) {
        const j = +el.dataset.ready;
        if (d.from === "bag") this.act(() => hero.toReady(d.index, j));
        else if (d.from !== "slot") return;
        else if (d.slot !== "main") this.host.note(NOT_READY);
        else if (hero.ready[j] || hero.readySpells[j]) this.act(() => hero.hold(j));
        else this.act(() => {
          hero.ready[j] = { id: hero.worn.main!, qty: 1 };
          delete hero.worn.main;
        });
        return;
      }
      if (d.from === "bag" && el.dataset.bag) this.act(() => hero.move(d.index, +el.dataset.bag!));
      else if (d.from === "bag" && el.dataset.slot) {
        const def = ITEMS[hero.bag[d.index]?.id ?? ""];
        if (fitsSlot(def, el.dataset.slot as Slot)) this.act(() => hero.equipFrom(hero.bag, d.index, el.dataset.slot as Slot));
        else this.host.note({ text: def?.slot ? `That goes in ${SLOT_NAMES[def.slot]}` : "That can't be worn" });
      } else if (d.from === "slot" && el.dataset.bag) {
        this.act(() => hero.unequipTo(d.slot, +el.dataset.bag!));
      }
    });

    // Tooltips.
    r.addEventListener("mousemove", (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>("[data-item],[data-slot],[data-kslot],[data-close],[data-mood]");
      if (!el || this.drag || this.choices.length) {
        this.tip.style.display = "none";
        return;
      }
      this.tip.innerHTML = this.tipHtml(el);
      this.tip.style.display = "block";
      const tw = this.tip.offsetWidth;
      const th = this.tip.offsetHeight;
      this.tip.style.left = `${Math.max(8, e.clientX - tw - 16)}px`;
      this.tip.style.top = `${Math.min(window.innerHeight - th - 8, Math.max(8, e.clientY - 10))}px`;
    });
    r.addEventListener("mouseleave", () => (this.tip.style.display = "none"));
  }

  // ------------------------------------------------------------ the right-click menu

  private closeMenu(): void {
    this.choices = [];
    this.menu.style.display = "none";
  }

  private openMenu(el: HTMLElement, x: number, y: number): void {
    this.hideTip();
    this.choices = this.menuFor(el);
    this.menu.innerHTML = `<b>${esc(ITEMS[el.dataset.item!].name)}</b>` + this.choices.map((c, i) =>
      `<a data-choice="${i}"${c.apart ? ` class="apart"` : ""}>${esc(c.text)}</a>`).join("");
    this.menu.style.display = "block";
    this.menu.style.left = `${Math.max(8, Math.min(window.innerWidth - this.menu.offsetWidth - 8, x))}px`;
    this.menu.style.top = `${Math.max(8, Math.min(window.innerHeight - this.menu.offsetHeight - 8, y))}px`;
  }

  /** What can be done with the item in a square: what a click does first, its almanac entry last. */
  private menuFor(el: HTMLElement): Choice[] {
    const h = this.host.hero;
    const party = this.host.party;
    const { item, bag, chest, kbag, kslot, kready, karrow, kpack, slot, ready, arrow } = el.dataset;
    const id = item!;
    const def = ITEMS[id];
    const items = this.host.chest?.items;
    const tid = items ? null : this.host.trading;
    const out: Choice[] = [];
    const add = (text: string, run: () => void, apart = false) => out.push({ text, run, apart });
    const toHotbar = () => {
      if (!hotbarItem(id)) return;
      const on = h.hotbar.findIndex((e) => e?.kind === "item" && e.id === id);
      const empty = h.hotbar.findIndex((e) => !e);
      if (on >= 0) add("Take off the hotbar", () => this.act(() => void (h.hotbar[on] = null)));
      else if (empty >= 0) add("Put on the hotbar", () => this.act(() => void (h.hotbar[empty] = { kind: "item", id })));
    };
    if (bag) {
      const i = +bag;
      const many = (h.bag[i]?.qty ?? 1) > 1;
      if (items) {
        const put = (n: number) => () => this.act(() => (split(h.bag, i, n, items) ? null : { text: "The chest is full" }));
        add("Put in the chest", put(h.bag[i]?.qty ?? 1));
        if (many) add("Put half in the chest", put(half(h.bag[i]!.qty)));
        if (many) add("Put one in the chest", put(1));
      }
      else if (tid) {
        const name = personOf(tid)?.name ?? "them";
        if (!carried(id)) add(`Put on ${name}`, () => this.fit((f) => f.wear({ item: id })));
        if (def.slot === "main") add(`Keep ready in ${name}'s Equip`, () => this.fit((f) => f.keep({ item: id })));
        if (def.ammo) add(`Put in ${name}'s Arrows`, () => this.fit((f) => f.quiver({ item: id }, undefined, h.bag[i]!.qty)));
        add(`Give to ${name} to carry`, () => this.fit((f) => f.give(id)));
        if (many) add("Give them half", () => this.fit((f) => f.give(id, half(h.bag[i]!.qty))));
        if (many) add("Give them all", () => this.fit((f) => f.give(id, h.bag[i]!.qty)));
        if (party.fitting(tid).pack) add(many ? "Put them all in the pack" : "Put in the pack", () => this.fit((f) => f.load(id, h.bag[i]!.qty)));
      }
      const use = useWord(def);
      if (use) add(use, () => this.useBag(i));
      const free = h.ready.indexOf(null);
      if (def.slot === "main" && free >= 0) add("Keep ready in Equip", () => this.act(() => h.toReady(i, free)));
      toHotbar();
      if (many) {
        add("Split in half", () => this.act(() => (split(h.bag, i, half(h.bag[i]!.qty), h.bag) ? null : { text: "Bag is full" })), true);
        if (h.bag[i]!.qty > 3) add("Split one off", () => this.act(() => (split(h.bag, i, 1, h.bag) ? null : { text: "Bag is full" })));
      }
      add(def.fixture ? "Set it up…" : "Set it down…", () => this.act(() => this.host.placeItem(i)), true);
      add("Drop at your feet", () => this.act(() => this.host.dropItem(i)));
    } else if (chest && items) {
      add("Take", () => this.act(() => (h.takeOut(items, +chest) ? null : { text: "Bag is full" })));
      const qty = items[+chest]?.qty ?? 1;
      const some = (n: number) => () => this.act(() => (split(items, +chest, n, h.bag) ? null : { text: "Bag is full" }));
      if (qty > 1) add("Take half", some(half(qty)));
      if (qty > 1) add("Take one", some(1));
    }
    else if (tid && kbag) {
      if (!carried(id)) add("Put it on", () => this.fit((f) => f.wear({ bag: +kbag })));
      if (def.slot === "main") add("Keep ready in Equip", () => this.fit((f) => f.keep({ bag: +kbag })));
      if (def.ammo) add("Put in Arrows", () => this.fit((f) => f.quiver({ bag: +kbag })));
      add("Take", () => this.fit((f) => f.take({ bag: +kbag }, 1)));
      if ((party.kit(tid).bag[+kbag]?.qty ?? 1) > 1) add("Take them all", () => this.fit((f) => f.take({ bag: +kbag })));
    } else if (tid && kready) {
      if (!carried(id)) add("Have them hold it", () => this.fit((f) => f.wear({ ready: +kready })));
      add("Take", () => this.fit((f) => f.take({ ready: +kready })));
    } else if (tid && karrow) {
      add("Take", () => this.fit((f) => f.take({ arrow: +karrow }, 1)));
      if ((party.kit(tid).arrows[+karrow]?.qty ?? 1) > 1) add("Take them all", () => this.fit((f) => f.take({ arrow: +karrow })));
    } else if (tid && kpack) {
      add("Take", () => this.fit((f) => f.take({ pack: kpack }, 1)));
      if ((party.fitting(tid).pack?.count(kpack) ?? 1) > 1) add("Take them all", () => this.fit((f) => f.take({ pack: kpack })));
    } else if (tid && kslot) {
      if (!party.kit(tid).owns(kslot as Slot)) add("Take", () => this.fit((f) => f.take({ slot: kslot as Slot })));
    }
    else if (slot) {
      add("Take off", () => this.act(() => h.unequip(slot as Slot)));
      toHotbar();
    }
    else if (ready) {
      add("Take up", () => this.act(() => h.hold(+ready)));
      add("Put in your bag", () => this.act(() => h.fromReady(+ready)));
    } else if (arrow) {
      add("Shoot these next", () => this.act(() => h.chooseArrows(id)));
      add("Put in your bag", () => this.act(() => h.fromArrows(+arrow)));
      const n = half(h.arrows[+arrow]?.qty ?? 0);
      if (n) add("Put half in your bag", () => this.act(() => (split(h.arrows, +arrow, n, h.bag) ? null : { text: "Bag is full" })));
    }
    add("Almanac entry", () => this.host.lookUp(id), true);
    return out;
  }

  /** A button on a member's card. */
  private partyAct(el: HTMLElement): void {
    if (el.classList.contains("off")) return;
    const party = this.host.party;
    const id = el.dataset.id!;
    switch (el.dataset.act) {
      case "auto": this.act(() => party.setAutoPay(!party.autoPay)); break;
      case "pay": this.act(() => party.pay(id)); break;
      case "order": this.act(() => party.setOrder(id, el.dataset.order as Order)); break;
      case "trade": this.act(() => this.host.setTrading(id)); this.host.showBag(); break;
      case "ask": this.confirm = id; this.keys = {}; break;
      case "keep": this.confirm = null; this.keys = {}; break;
      case "dismiss": this.confirm = null; this.act(() => party.leave(id, "dismissed")); break;
    }
  }

  private tipHtml(el: HTMLElement): string {
    if (el.dataset.close) return el.dataset.close === "kit" ? "<b>Close</b>" : "<b>Close the chest</b>";
    if (el.dataset.mood) {
      const o = this.host.party.opinion(el.dataset.mood);
      return `<b>${opinionWord(o).word} (${o})</b><div class="dim">How they feel about you. Gifts, pay and fights won raise it;
        late wages lower it. Below −30 they leave, and whatever they think of you, with two days' wages late.</div>`;
    }
    const id = el.dataset.item;
    if (!id) return `<b>${SLOT_NAMES[(el.dataset.slot ?? el.dataset.kslot) as Slot]}</b><div class="dim">Empty</div>`;
    const def = ITEMS[id];
    const lines = statLines(def, this.host.hero);
    const worn = !!el.dataset.slot;
    const open = !!this.host.chest;
    const tid = open ? null : this.host.trading;
    const theirs = !!kitPlace(el);
    const tname = tid ? personOf(tid)?.name ?? "them" : "";
    const many = def.stacks ? " (Shift: all, Ctrl: half)" : "";
    const hint = theirs && tid ? squareHint(this.host.party.fitting(tid), el)
      : tid && el.dataset.bag ? `Click to give to ${tname}${many}`
      : el.dataset.chest ? "Click to take · drag onto gear to wear"
      : el.dataset.ready ? "Click to take it up · the hotbar's hand and Q go round these · drag to your bag to put it back"
      : el.dataset.arrow ? `${this.host.hero.nockable() === id ? "Your bow shoots these next" : "Click to shoot these next"} · drag to your bag to put them back`
      : worn ? `Click to take off${def.casts ? " · drag to the hotbar to cast from it" : ""}`
      : open && el.dataset.bag ? "Click to put in the chest"
      : def.slot === "main" ? "Click to hold · drag onto Equip to keep it ready (Q)"
      : def.slot ? "Click to wear" : hotbarItem(id) ? "Click to use · drag to the hotbar"
      : def.ammo ? "Click to equip and shoot next · drag onto Arrows"
      : def.spell ? (this.host.hero.knowsSpell(def.spell) ? "Already in your book" : "Click to read: writes the spell into your book")
      : def.chart ? (this.host.unveiled(CHARTS[def.chart].maps) ? "Your own map shows all of this already" : "Click to read: draws it on your own map")
      : def.recipe ? (knowsRecipe(this.host.people, def.recipe) ? "You know this one already" : "Click to read: learn the recipe")
      : "";
    // How wearing it would change the stats.
    // Against what the wearer has on: a member's, when their kit is open.
    const cmp = !worn && !el.dataset.kslot ? compareHtml(tid ? this.host.party.kit(tid) : this.host.hero, def, tid ? tname : "") : "";
    return `<b>${esc(def.name)}</b><div class="dim">${kindName(def)}</div>
      ${lines.join("")}${cmp}<p>${esc(def.text)}</p>
      <div class="dim">Worth ${coinText(def.value)}</div><div class="hint2">${hint ? `${hint} · right-click for more` : "Right-click for more"}</div>`;
  }
}
