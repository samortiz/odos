// The book's Bag (on the Person page) and Party pages (book.ts). Bag: the character sheet
// (portrait, worn gear, the Equip squares, level, HP, attack, defence, purse) beside the bag, and
// an open chest or a companion's kit beside that. Party: a card for each companion. Plain DOM;
// each section is redrawn only when what it shows changes.
//
// Bag: no limit (it grows, Hero.tidy), shown by tabs (BAG_TABS: all, gear, foraged...), each
// scrolling. Click an item to wear it (or eat / drink it; arrows: equip them), right-click
// for a menu of all that can be done with it (menuFor: its almanac entry, setting it down...;
// Shift+right-click drops it at their feet), drag to move it or onto a gear slot. Gear: click a slot to take the item off. Equip: main-hand items kept ready
// (Hero.ready), gone round by the hotbar's hand list and Q; drag one in from the bag, click it
// to take it up. Arrows: the sheaves the bow shoots from (Hero.arrows); click one to shoot it next.
// An open chest shows beside the bag: click an item in it to take it, click a bag item to put
// it in, or drag between the chest, the bag and the gear slots.
//
// Party: the people travelling with the player (party.ts), their health, mood, wages and
// requests, and buttons to pay them, part ways, or open their gear and bag. An open kit shows
// beside the bag like a chest: click a bag item to give it, click theirs to take it back (they
// mind), drag within it to change what they wear.

import "./panel.css";
import { type SpriteSheet, drawFrames } from "./assets";
import type { Character } from "./character";
import { SLOT_ICONS, iconSvg } from "./icons";
import { compareHtml, esc, kindName, statLines } from "./itemtext";
import { FACINGS } from "./iso";
import type { Party } from "./party";
import { PEOPLE } from "./people";
import { QUESTS } from "./data/quests";
import { type People, knowsRecipe, opinionWord } from "./talk";
import { teachRecipe } from "./recipes";
import { ITEM_DRAG } from "./hotbar";
import { SPELLS } from "./data/spells";
import {
  BAG_ROW, chargesOf, type Hero, type ItemDef, ITEMS, fitsSlot, type Note, NOT_ARROWS, NOT_READY, SLOT_NAMES, type Slot, type Stack, coinText, levelNeed,
  hotbarItem, sortOf, splitCoins, transfer,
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
  /** Takes a bag square out and drops it on the ground by the player (a note to show). */
  dropItem(index: number): Note | null;
  /** Shuts the book to set a bag square down where the player chooses on the map. */
  placeItem(index: number): Note | null;
  /** Shuts the book to move the open chest (one of the player's own, `movable`). */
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
  /** A member's HP on the map, and whether they are near enough to hand things to. */
  memberStatus(id: string): { hp: number; maxHp: number; alive: boolean; near: boolean };
  /** The member whose gear and bag are open below the bag (in place of a chest). */
  readonly trading: string | null;
  setTrading(id: string | null): void;
  /** Turns the book to the Bag page (a companion's kit was opened from the Party page). */
  showBag(): void;
  /** Opens the map to travel by a wand of travel (its item id) carried. */
  travelBy(id: string): void;
  /** Turns the book to an item's almanac entry (its Back returns to the Bag). */
  lookUp(id: string): void;
}

const LEFT_SLOTS: Slot[] = ["head", "neck", "body", "legs", "feet"];
const RIGHT_SLOTS: Slot[] = ["main", "off", "hands", "ring", "ring2"];
/** The portrait crop of the explorer's 160 x 160 cell, in sheet pixels. */
const CROP = { x: 40, y: 18, w: 80, h: 100 };
const PORTRAIT_SCALE = 2;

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
  if (d.spell || d.recipe) return "Read";
  if (d.bait) return "Bait your hook";
  if (d.draught || ["potion", "mug"].includes(sortOf(d))) return "Drink";
  if (d.heal) return "Eat";
  return d.cures ? "Use" : null;
}

/** A grid of item squares, each `data-<kind>="<index>"` (its index in `items`, or `at[k]`). */
function squares(items: (Stack | null)[], kind: "bag" | "chest" | "kbag" | "ready" | "arrow", hero?: Hero, at?: number[]): string {
  return items.map((st, k) => {
    const i = at ? at[k] : k;
    if (!st) return `<div class="sq" data-${kind}="${i}"></div>`;
    const def = ITEMS[st.id];
    // A charged staff or wand shows its charges left (the hero's).
    const badge = st.qty > 1 ? `<span class="qty">${st.qty}</span>` : hero && (def.charged || def.travels) ? chargeBadge(hero, st.id) : "";
    // The arrows the bow looses next are marked.
    const mark = kind === "arrow" && hero?.nockable() === st.id ? `<span class="nocked" title="Your bow shoots these next">➶</span>` : "";
    return `<div class="sq full" data-${kind}="${i}" data-item="${st.id}" draggable="true">${iconSvg(def.icon, def.tint)}${badge}${mark}</div>`;
  }).join("");
}

/** The bag's tabs: All, then a tab for each kind of thing (bagTab). */
type BagTab = "all" | "gear" | "foraged" | "fish" | "meat" | "potions" | "dishes" | "food" | "other";
const BAG_TABS: [BagTab, string][] = [
  ["all", "All"], ["gear", "Gear"], ["foraged", "Foraged"], ["fish", "Fish"], ["meat", "Meat"], ["potions", "Potions"],
  ["dishes", "Dishes"], ["food", "Food"], ["other", "Other"],
];
/** The tab an item is shown under (besides All). */
function bagTab(d: ItemDef): BagTab {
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
function bagHtml(h: Hero, tab: BagTab): string {
  const counts = new Map<BagTab, number>();
  for (const st of h.bag) if (st) counts.set(bagTab(ITEMS[st.id]), (counts.get(bagTab(ITEMS[st.id])) ?? 0) + 1);
  const all = h.bag.filter(Boolean).length;
  const tabs = BAG_TABS.filter(([t]) => t === "all" || t === tab || counts.get(t)).map(([t, name]) =>
    `<span class="bagt${t === tab ? " on" : ""}" data-bagtab="${t}">${name} <small>${t === "all" ? all : counts.get(t) ?? 0}</small></span>`).join("");
  let at = h.bag.map((_, i) => i);
  if (tab !== "all") {
    const mine = at.filter((i) => h.bag[i] && bagTab(ITEMS[h.bag[i]!.id]) === tab);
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
const KIT_SLOTS: Slot[] = ["main", "off", "head", "body", "hands", "legs", "feet", "neck", "ring", "ring2"];

export class Panel {
  readonly root: HTMLElement;
  private readonly portrait: HTMLCanvasElement;
  private readonly tip: HTMLElement;
  /** The right-click menu, and what its lines do (empty while it is shut). */
  private readonly menu: HTMLElement;
  private choices: Choice[] = [];
  private readonly parts: Record<"slotsL" | "slotsR" | "ready" | "arrows" | "head" | "stats" | "coins" | "chest" | "kit" | "side" | "bag" | "party", HTMLElement>;
  /** The bag's tab shown, and each tab's scroll. */
  private bagTab: BagTab = "all";
  private bagScroll: Partial<Record<BagTab, number>> = {};
  /** The Bag was turned to: its scroll is put back, not read (a hidden page may lose it). */
  private turnedTo = false;
  private readonly bagView: HTMLElement;
  private keys: Record<string, string> = {};
  private tab: PanelTab = "bag";
  /** Portrait facing, turned by clicking the portrait. */
  private facing = 0;
  private time = 0;
  private drag: { from: "bag" | "chest" | "kbag" | "ready" | "arrow"; index: number } | { from: "slot" | "kslot"; slot: Slot } | null = null;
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
          <p class="khint dim">Click to wear or use · drag onto gear, Equip, Arrows or the hotbar · right-click for more: its almanac entry, setting it down</p>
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
    this.portrait.width = CROP.w;
    this.portrait.height = CROP.h;
    this.portrait.style.width = `${CROP.w * PORTRAIT_SCALE}px`;
    this.portrait.style.height = `${CROP.h * PORTRAIT_SCALE}px`;
    this.tip = document.createElement("div");
    this.tip.id = "tip";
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
    this.section("slotsR", JSON.stringify([RIGHT_SLOTS.map((s) => h.worn[s]), h.chargesLeft(h.worn.main ?? "")]), () => RIGHT_SLOTS.map((s) => this.slotHtml(s)).join(""));

    this.section("ready", JSON.stringify(h.ready), () => squares(h.ready, "ready", h));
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
      const move = chest.movable ? `<span class="btn move" data-move="1" title="Pick the chest up and set it down somewhere else in the cottage">Move</span>` : "";
      return `<div class="chest-head"><b>${esc(chest.title)}</b>${move}<span class="close" data-close="1" title="Close (Esc)">✕</span></div>
        <div class="grid">${squares(chest.items, "chest")}</div>`;
    });
    // An open kit: a member's gear and bag.
    const tid = this.host.trading;
    const kit = tid ? this.host.party.kit(tid) : null;
    const st = tid ? this.host.memberStatus(tid) : null;
    this.section("kit", kit ? JSON.stringify([tid, kit.worn, kit.bag, Math.ceil(st!.hp), this.host.party.opinion(tid!)]) : "", () => {
      this.parts.kit.style.display = kit ? "" : "none";
      if (!kit || !tid) return "";
      const mood = opinionWord(this.host.party.opinion(tid));
      const [d0, d1] = kit.damage;
      return `<div class="chest-head"><b>${esc(kit.name)}'s gear and bag</b><span class="close" data-close="kit" title="Close (Esc)">✕</span></div>
        <div class="kstats"><span>HP <em>${Math.ceil(st!.hp)}/${kit.maxHp}</em></span><span>Attack <em>${kit.attack}</em> <small>${d0}–${d1}</small></span><span>Defence <em>${kit.defense}</em></span>
          <span class="mood" style="color:${mood.color}">${mood.word}</span></div>
        <div class="grid kslots">${KIT_SLOTS.map((sl) => this.kitSlotHtml(kit.worn[sl], sl)).join("")}</div>
        <div class="grid">${squares(kit.bag, "kbag")}</div>
        <p class="khint dim">Click your bag to give · click theirs to take back · Shift: a whole stack</p>`;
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
        // Only what is shown: the day's clock and requests' ages tick every frame, and
        // rewriting the cards every frame would swallow clicks on their buttons.
        const kit = party.kit(m.id);
        return [m.id, m.quest, m.owed, m.unpaid, m.requests.map((r) => r.item), Math.ceil(s.hp), s.alive, s.near,
          party.opinion(m.id), kit.maxHp, kit.attack, kit.defense];
      }), this.confirm, h.coins, h.bag.map((b) => b?.id)]);
      this.section("party", key, () => this.partyHtml());
    }
    if (this.tab === "bag") {
      h.tidy();  // a row is added as soon as the last one is taken (by dragging too)
      // Rewriting the bag would reset its scroll; each tab keeps its own.
      const was = this.parts.bag.querySelector<HTMLElement>(".bag-grid");
      if (was && !this.turnedTo) this.bagScroll[this.bagTab] = was.scrollTop;
      this.turnedTo = false;
      const key = JSON.stringify([this.bagTab, h.bag, h.bag.map((b) => (b && ITEMS[b.id].charged ? h.chargesLeft(b.id) : 0))]);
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
    if (!party.members.length) {
      return `<p class="dim empty">Nobody travels with you. Some people will come along if asked, for a quest, for pay, or for the company.</p>`;
    }
    return party.members.map((m) => {
      const { person, comp } = party.def(m.id);
      const kit = party.kit(m.id);
      const s = this.host.memberStatus(m.id);
      const mood = opinionWord(party.opinion(m.id));
      const hp = Math.ceil(s.hp);
      const terms = [
        m.quest ? `With you until <i>${esc(QUESTS[m.quest]?.title ?? m.quest)}</i> is done` : "",
        comp.wage ? `${coinText(comp.wage)} a day` : "",
        comp.share ? `a ${comp.share === 0.25 ? "quarter" : comp.share === 0.2 ? "fifth" : `${Math.round(comp.share * 100)}%`} of the coin` : "",
      ].filter(Boolean).join(" · ") || "Comes for the company";
      const owed = m.owed > 0
        ? `<div class="req${m.unpaid ? " late" : ""}"><span>Owed ${coinText(m.owed)}${m.unpaid ? ` <small>${m.unpaid} day${m.unpaid > 1 ? "s" : ""} late</small>` : ""}</span>
            <span class="btn${h.coins > 0 ? "" : " off"}" data-act="pay" data-id="${m.id}">Pay</span></div>` : "";
      const reqs = m.requests.map((r, i) => `<div class="req"><span>Asks for your ${esc(ITEMS[r.item].name)}</span>
          <span class="btn${s.near ? "" : " off"}" data-act="yes" data-id="${m.id}" data-i="${i}" title="${s.near ? "" : "Too far away"}">Give</span>
          <span class="btn" data-act="no" data-id="${m.id}" data-i="${i}">Refuse</span></div>`).join("");
      const confirm = this.confirm === m.id
        ? `<div class="req confirm"><span>Part ways with ${esc(person.name)}?${m.owed > 0 ? " <small>They will remember what you owe.</small>" : ""}</span>
            <span class="btn" data-act="dismiss" data-id="${m.id}">Yes</span><span class="btn" data-act="keep" data-id="${m.id}">No</span></div>` : "";
      return `<div class="member">
        <div class="row"><b>${esc(person.name)}</b><small class="dim">${esc(person.title ?? "")} · level ${kit.level}</small>
          <span class="mood" style="color:${mood.color}" data-mood="${m.id}">${mood.word}</span></div>
        <div class="bar hp${hp / s.maxHp < 0.3 ? " low" : ""}"><i style="width:${(100 * hp) / s.maxHp}%"></i><span>${s.alive ? `HP ${hp} / ${Math.round(s.maxHp)}` : "Cut down"}</span></div>
        <small class="dim">Attack ${kit.attack} · Defence ${kit.defense} · ${terms}</small>
        ${owed}${reqs}${confirm}
        <div class="btns">
          <span class="btn${s.near ? "" : " off"}" data-act="trade" data-id="${m.id}" title="${s.near ? "Hand things over or take them back" : "Too far away"}">Gear &amp; bag</span>
          <span class="btn" data-act="ask" data-id="${m.id}">Part ways</span>
        </div>
      </div>`;
    }).join("");
  }

  private kitSlotHtml(id: string | undefined, slot: Slot): string {
    if (!id) return `<div class="sq slot empty" data-kslot="${slot}" title="${SLOT_NAMES[slot]}">${iconSvg(SLOT_ICONS[slot], "#ffffff")}</div>`;
    const def = ITEMS[id];
    return `<div class="sq slot full" data-kslot="${slot}" data-item="${id}" draggable="true">${iconSvg(def.icon, def.tint)}</div>`;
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
    return `<div class="sq slot full" data-slot="${slot}" data-item="${id}" draggable="true">${iconSvg(def.icon, def.tint)}${def.charged ? chargeBadge(this.host.hero, id) : ""}</div>`;
  }

  private drawPortrait(): void {
    const sheet = this.host.explorer;
    const p = this.host.player;
    // Standing at ease, not in the fighting stance: a carried weapon shows stowed (at the hip
    // or on the back).
    const state = p.anim.alias.idle ?? "idle";
    let key = `${state}_${FACINGS[this.facing]}`;
    if (!sheet.meta.animations[key]) key = `idle_${FACINGS[this.facing]}`;
    const anim = sheet.meta.animations[key];
    if (!anim) return;
    const index = Math.floor(this.time * anim.fps) % anim.frames.length;
    const ctx = this.portrait.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, CROP.w, CROP.h);
    // A soft shadow under the feet.
    const [ax, ay] = sheet.meta.anchor;
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(ax - CROP.x, ay - CROP.y, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = p.alive ? 1 : 0.4;
    // The gear layers worn, over the base, with the same frame.
    drawFrames(ctx, [sheet, ...p.anim.layers], key, index, ax - CROP.x, ay - CROP.y, 1);
    ctx.globalAlpha = 1;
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
    const target = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>("[data-bag],[data-chest],[data-kbag],[data-kslot],[data-slot],[data-ready],[data-arrow],[data-close],[data-act],[data-move],[data-bagtab]");
    const chest = () => this.host.chest?.items;
    const party = this.host.party;
    /** The member whose kit is open (none while a chest is). */
    const trading = () => (this.host.chest ? null : this.host.trading);

    // Nothing in the panel takes keyboard focus, so Space and the arrows stay with the game.
    r.addEventListener("mousedown", (e) => {
      if (!(e.target as HTMLElement).closest("[draggable]")) e.preventDefault();
    });
    r.addEventListener("contextmenu", (e) => e.preventDefault());
    this.portrait.addEventListener("click", () => (this.facing = (this.facing + 1) % FACINGS.length));

    r.addEventListener("click", (e) => {
      const el = target(e);
      if (!el) return;
      const items = chest();
      const tid = trading();
      if (el.dataset.bagtab) {
        const grid = this.parts.bag.querySelector<HTMLElement>(".bag-grid");
        if (grid) this.bagScroll[this.bagTab] = grid.scrollTop;
        this.bagTab = el.dataset.bagtab as BagTab;
        this.keys.bag = "";
      } else if (el.dataset.act) this.partyAct(el);
      else if (el.dataset.move) this.host.moveChest();
      else if (el.dataset.close === "kit") this.act(() => this.host.setTrading(null));
      else if (el.dataset.close) this.host.closeChest();
      // One of a stack at a click; the whole stack with Shift (or by dragging).
      else if (tid && el.dataset.kbag) this.act(() => void party.take(tid, { bag: +el.dataset.kbag! }, e.shiftKey ? undefined : 1));
      else if (tid && el.dataset.kslot) this.act(() => void party.take(tid, { slot: el.dataset.kslot as Slot }));
      else if (tid && el.dataset.bag && h().bag[+el.dataset.bag]) this.act(() => void party.give(tid, +el.dataset.bag!, e.shiftKey ? undefined : 1));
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
      else if (el.dataset.ready && h().ready[+el.dataset.ready]) this.act(() => h().hold(+el.dataset.ready!));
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
      else if (el?.dataset.kbag) this.drag = { from: "kbag", index: +el.dataset.kbag };
      else if (el?.dataset.kslot) this.drag = { from: "kslot", slot: el.dataset.kslot as Slot };
      else if (el?.dataset.slot) this.drag = { from: "slot", slot: el.dataset.slot as Slot };
      else if (el?.dataset.ready) this.drag = { from: "ready", index: +el.dataset.ready };
      else if (el?.dataset.arrow) this.drag = { from: "arrow", index: +el.dataset.arrow };
      else return;
      e.dataTransfer?.setData("text/plain", "item");
      // The bag's and a chest's items can be dropped on the hotbar (hotbar.ts) too.
      if ((el.dataset.bag || el.dataset.chest) && el.dataset.item) e.dataTransfer?.setData(ITEM_DRAG, el.dataset.item);
      this.tip.style.display = "none";
    });
    r.addEventListener("dragover", (e) => {
      if (this.drag && target(e)) e.preventDefault();
    });
    r.addEventListener("dragend", () => (this.drag = null));
    r.addEventListener("drop", (e) => {
      e.preventDefault();
      const el = target(e);
      const d = this.drag;
      this.drag = null;
      if (!el || !d) return;
      const hero = h();
      const items = chest();
      const tid = trading();
      // A member's kit: give, take back, or change what they wear.
      if (tid && (d.from === "kbag" || d.from === "kslot" || el.dataset.kbag || el.dataset.kslot)) {
        if (d.from === "bag" && (el.dataset.kbag || el.dataset.kslot)) this.act(() => void party.give(tid, d.index));
        else if (d.from === "kbag" && el.dataset.bag) this.act(() => void party.take(tid, { bag: d.index }));
        else if (d.from === "kslot" && el.dataset.bag) this.act(() => void party.take(tid, { slot: d.slot }));
        else if (d.from === "kbag" && el.dataset.kbag) this.act(() => party.shuffle(tid, d.index, +el.dataset.kbag!));
        else if (d.from === "kslot" && el.dataset.kbag) this.act(() => party.unwear(tid, d.slot, +el.dataset.kbag!));
        else if (d.from === "kbag" && el.dataset.kslot) {
          const def = ITEMS[party.kit(tid).bag[d.index]?.id ?? ""];
          if (fitsSlot(def, el.dataset.kslot as Slot)) this.act(() => party.wear(tid, d.index, el.dataset.kslot as Slot));
          else this.host.note({ text: def?.slot ? `That goes in ${SLOT_NAMES[def.slot]}` : "That can't be worn" });
        } else if (d.from === "slot") this.host.note({ text: "Take it off first" });
        return;
      }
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
      if (d.from === "chest" || d.from === "kbag" || d.from === "kslot") {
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
          this.act(() => void ([hero.ready[d.index], hero.ready[j]] = [hero.ready[j], hero.ready[d.index]]));
        } else if (el.dataset.slot) this.host.note(NOT_READY);
        return;
      }
      if (el.dataset.ready) {
        const j = +el.dataset.ready;
        if (d.from === "bag") this.act(() => hero.toReady(d.index, j));
        else if (d.from !== "slot") return;
        else if (d.slot !== "main") this.host.note(NOT_READY);
        else if (hero.ready[j]) this.act(() => hero.hold(j));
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
    const { item, bag, chest, kbag, kslot, slot, ready, arrow } = el.dataset;
    const id = item!;
    const def = ITEMS[id];
    const items = this.host.chest?.items;
    const tid = items ? null : this.host.trading;
    const out: Choice[] = [];
    const add = (text: string, run: () => void, apart = false) => out.push({ text, run, apart });
    if (bag) {
      const i = +bag;
      const many = (h.bag[i]?.qty ?? 1) > 1;
      if (items) add("Put in the chest", () => this.act(() => (transfer(h.bag, i, items) ? null : { text: "The chest is full" })));
      else if (tid) {
        add(`Give to ${PEOPLE[tid]?.name ?? "them"}`, () => this.act(() => void party.give(tid, i, 1)));
        if (many) add("Give them all", () => this.act(() => void party.give(tid, i)));
      }
      const use = useWord(def);
      if (use) add(use, () => this.useBag(i));
      const free = h.ready.indexOf(null);
      if (def.slot === "main" && free >= 0) add("Keep ready in Equip", () => this.act(() => h.toReady(i, free)));
      if (hotbarItem(id)) {
        const on = h.hotbar.findIndex((e) => e?.kind === "item" && e.id === id);
        const empty = h.hotbar.findIndex((e) => !e);
        if (on >= 0) add("Take off the hotbar", () => this.act(() => void (h.hotbar[on] = null)));
        else if (empty >= 0) add("Put on the hotbar", () => this.act(() => void (h.hotbar[empty] = { kind: "item", id })));
      }
      add("Set it down…", () => this.act(() => this.host.placeItem(i)), true);
      add("Drop at your feet", () => this.act(() => this.host.dropItem(i)));
    } else if (chest && items) add("Take", () => this.act(() => (h.takeOut(items, +chest) ? null : { text: "Bag is full" })));
    else if (tid && kbag) {
      add("Take back", () => this.act(() => void party.take(tid, { bag: +kbag }, 1)));
      if ((party.kit(tid).bag[+kbag]?.qty ?? 1) > 1) add("Take them all", () => this.act(() => void party.take(tid, { bag: +kbag })));
    } else if (tid && kslot) add("Take back", () => this.act(() => void party.take(tid, { slot: kslot as Slot })));
    else if (slot) add("Take off", () => this.act(() => h.unequip(slot as Slot)));
    else if (ready) {
      add("Take up", () => this.act(() => h.hold(+ready)));
      add("Put in your bag", () => this.act(() => h.fromReady(+ready)));
    } else if (arrow) {
      add("Shoot these next", () => this.act(() => h.chooseArrows(id)));
      add("Put in your bag", () => this.act(() => h.fromArrows(+arrow)));
    }
    add("Almanac entry", () => this.host.lookUp(id), true);
    return out;
  }

  /** A button on a member's card. */
  private partyAct(el: HTMLElement): void {
    if (el.classList.contains("off")) return;
    const party = this.host.party;
    const id = el.dataset.id!;
    const i = +(el.dataset.i ?? 0);
    switch (el.dataset.act) {
      case "pay": this.act(() => party.pay(id)); break;
      case "yes": this.act(() => party.answer(id, i, true)); break;
      case "no": this.act(() => party.answer(id, i, false)); break;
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
        taking their things, late wages and refusals lower it. Below −30 they leave.</div>`;
    }
    const id = el.dataset.item;
    if (!id) return `<b>${SLOT_NAMES[(el.dataset.slot ?? el.dataset.kslot) as Slot]}</b><div class="dim">Empty</div>`;
    const def = ITEMS[id];
    const lines = statLines(def);
    const worn = !!el.dataset.slot;
    const open = !!this.host.chest;
    const tid = open ? null : this.host.trading;
    const theirs = !!(el.dataset.kbag || el.dataset.kslot);
    const tname = tid ? PEOPLE[tid]?.name ?? "them" : "";
    const many = def.stacks ? " (Shift: all)" : "";
    const hint = theirs ? `Click to take back${el.dataset.kbag ? many : ""} · ${tname} will mind${el.dataset.kbag && def.slot ? " · drag onto their gear to wear" : ""}`
      : tid && el.dataset.bag ? `Click to give to ${tname}${many}`
      : el.dataset.chest ? "Click to take · drag onto gear to wear"
      : el.dataset.ready ? "Click to take it up · the hotbar's hand and Q go round these · drag to your bag to put it back"
      : el.dataset.arrow ? `${this.host.hero.nockable() === id ? "Your bow shoots these next" : "Click to shoot these next"} · drag to your bag to put them back`
      : worn ? "Click to take off"
      : open && el.dataset.bag ? "Click to put in the chest"
      : def.slot === "main" ? "Click to hold · drag onto Equip to keep it ready (Q)"
      : def.slot ? "Click to wear" : hotbarItem(id) ? "Click to use · drag to the hotbar"
      : def.ammo ? "Click to equip and shoot next · drag onto Arrows"
      : def.spell ? (this.host.hero.knowsSpell(def.spell) ? "Already in your book" : "Click to read: writes the spell into your book")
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
