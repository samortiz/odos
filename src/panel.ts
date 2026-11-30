// The character panel on the right of the screen: portrait, worn gear, level, HP, attack,
// defence, purse, and tabs for the bag, quests and the party. Plain DOM beside the game canvas. Each section is
// redrawn only when what it shows changes.
//
// Bag: click an item to wear it (or eat / drink it), right-click to drop it on the ground, drag to
// move it or onto a gear slot. Gear: click a slot to take the item off.
// An open chest shows below the bag: click an item in it to take it, click a bag item to put
// it in, or drag between the chest, the bag and the gear slots.
//
// Party: the people travelling with the player (party.ts), their health, mood, wages and
// requests, and buttons to pay them, part ways, or open their gear and bag. An open kit shows
// below the bag like a chest: click a bag item to give it, click theirs to take it back (they
// mind), drag within it to change what they wear.

import "./panel.css";
import { type SpriteSheet, drawFrames } from "./assets";
import type { Character } from "./character";
import { SLOT_ICONS, iconSvg } from "./icons";
import { compareHtml, esc, kindName, statLines } from "./itemtext";
import { FACINGS } from "./iso";
import type { Party } from "./party";
import { PEOPLE } from "./people";
import { QUESTS } from "./quests";
import { type People, knowsRecipe, opinionWord } from "./talk";
import { teachRecipe } from "./recipes";
import { ITEM_DRAG } from "./hotbar";
import { SPELLS } from "./magic";
import {
  type Hero, ITEMS, type Note, POUCH_ONLY, SLOT_NAMES, type Slot, type Stack, coinText, levelNeed,
  splitCoins, transfer,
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
  /** The chest the player has open, if any. */
  chest: { title: string; items: (Stack | null)[] } | null;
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
  /** Opens the almanac (everything the player has found out). */
  openAlmanac(): void;
  /** Opens the cooking window. */
  openCooking(): void;
}

const LEFT_SLOTS: Slot[] = ["head", "neck", "body", "legs", "feet"];
const RIGHT_SLOTS: Slot[] = ["main", "off", "hands", "ring"];
/** The portrait crop of the explorer's 160 x 160 cell, in sheet pixels. */
const CROP = { x: 40, y: 18, w: 80, h: 100 };
const PORTRAIT_SCALE = 2;

/** A grid of item squares, each `data-<kind>="<index>"` (counted from `from`). */
function squares(items: (Stack | null)[], kind: "bag" | "chest" | "kbag", hero?: Hero, from = 0, cls = ""): string {
  return items.map((st, k) => {
    const i = from + k;
    if (!st) return `<div class="sq${cls}" data-${kind}="${i}"></div>`;
    const def = ITEMS[st.id];
    // A charged staff or wand shows its charges left (the hero's).
    const badge = st.qty > 1 ? `<span class="qty">${st.qty}</span>` : hero && def.charged ? chargeBadge(hero, st.id) : "";
    return `<div class="sq full${cls}" data-${kind}="${i}" data-item="${st.id}" draggable="true">${iconSvg(def.icon, def.tint)}${badge}</div>`;
  }).join("");
}

/** The player's bag, then the pouch below it (provisions only, same `data-bag` numbering). */
function bagHtml(h: Hero): string {
  const n = h.pouchFrom;
  const pouch = h.bag.slice(n);
  const used = pouch.filter(Boolean).length;
  return squares(h.bag.slice(0, n), "bag", h)
    + `<div class="pouch-head" title="Gathered goods, food and drink, potions, fish and meat go here. It never fills: it grows a row as you need one">Pouch <small>provisions · ${used} kind${used === 1 ? "" : "s"}</small></div>`
    + `<div class="pouch-grid">${squares(pouch, "bag", h, n, " pouch")}</div>`;
}

/** Charges left on a charged item, for the corner of its square. */
function chargeBadge(hero: Hero, id: string): string {
  const left = hero.chargesLeft(id);
  return `<span class="qty charges${left ? "" : " spent"}">${left}/${ITEMS[id].charged!.charges}</span>`;
}

type Tab = "bag" | "quests" | "party";

/** A member's kit slots, in the panel's order. */
const KIT_SLOTS: Slot[] = ["main", "off", "head", "body", "hands", "legs", "feet", "neck", "ring"];

export class Panel {
  readonly root: HTMLElement;
  private readonly portrait: HTMLCanvasElement;
  private readonly tip: HTMLElement;
  private readonly parts: Record<"slotsL" | "slotsR" | "head" | "stats" | "coins" | "chest" | "kit" | "bag" | "quests" | "party", HTMLElement>;
  private keys: Record<string, string> = {};
  private tab: Tab = "bag";
  /** The quest log as last seen on its tab; the tab is marked when it has changed since. */
  private questsSeen = "";
  /** Portrait facing, turned by clicking the portrait. */
  private facing = 0;
  private time = 0;
  private drag: { from: "bag" | "chest" | "kbag"; index: number } | { from: "slot" | "kslot"; slot: Slot } | null = null;
  /** The member whose kit the panel last showed. */
  private kitShown: string | null = null;
  /** The member the player has asked to dismiss, awaiting a yes or no. */
  private confirm: string | null = null;
  visible = true;

  constructor(private readonly host: PanelHost) {
    const root = document.createElement("aside");
    root.id = "panel";
    root.innerHTML = `
      <div class="gear">
        <div class="slots" data-part="slotsL"></div>
        <div class="portrait"><canvas title="Click to turn"></canvas></div>
        <div class="slots" data-part="slotsR"></div>
      </div>
      <div data-part="head"></div>
      <div class="stats" data-part="stats"></div>
      <div class="coins" data-part="coins"></div>
      <div class="btnrow">
        <div class="almanac-btn" data-almanac="1" title="People, wildlife, fish, items, skills, spells and recipes: all you have found out (L)">Almanac <small>L</small></div>
        <div class="almanac-btn" data-cooking="1" title="Cook dishes and brew potions from what you carry (K)">Cooking <small>K</small></div>
      </div>
      <div class="tabs"><div class="tab" data-tab="bag">Bag</div><div class="tab" data-tab="quests">Quests</div><div class="tab" data-tab="party">Party</div></div>
      <div class="bag" data-part="bag"></div>
      <div class="quests" data-part="quests"></div>
      <div class="party" data-part="party"></div>
      <div class="chest" data-part="chest"></div>
      <div class="chest kit" data-part="kit"></div>
      <div class="hint">I  hide panel · L  almanac · K  cooking</div>`;
    this.root = root;
    const part = (name: string) => root.querySelector<HTMLElement>(`[data-part="${name}"]`)!;
    this.parts = {
      slotsL: part("slotsL"), slotsR: part("slotsR"), head: part("head"), stats: part("stats"),
      coins: part("coins"), chest: part("chest"), kit: part("kit"), bag: part("bag"),
      quests: part("quests"), party: part("party"),
    };
    this.portrait = root.querySelector(".portrait canvas")!;
    this.portrait.width = CROP.w;
    this.portrait.height = CROP.h;
    this.portrait.style.width = `${CROP.w * PORTRAIT_SCALE}px`;
    this.portrait.style.height = `${CROP.h * PORTRAIT_SCALE}px`;
    this.tip = document.createElement("div");
    this.tip.id = "tip";
    document.body.append(root, this.tip);
    this.wire();
    this.setTab("bag");
  }

  toggle(): void {
    this.visible = !this.visible;
    this.root.style.display = this.visible ? "" : "none";
    this.tip.style.display = "none";
  }

  // ------------------------------------------------------------ drawing

  update(dt: number): void {
    if (!this.visible) return;
    this.time += dt;
    const h = this.host.hero;
    const p = this.host.player;
    this.drawPortrait();

    this.section("slotsL", JSON.stringify(LEFT_SLOTS.map((s) => h.worn[s])), () => LEFT_SLOTS.map((s) => this.slotHtml(s)).join(""));
    this.section("slotsR", JSON.stringify([RIGHT_SLOTS.map((s) => h.worn[s]), h.chargesLeft(h.worn.main ?? "")]), () => RIGHT_SLOTS.map((s) => this.slotHtml(s)).join(""));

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

    this.section("coins", String(h.coins), () => {
      const c = splitCoins(h.coins);
      return `<span class="coin gold"></span>${c.gold}<span class="coin silver"></span>${c.silver}<span class="coin copper"></span>${c.copper}`;
    });

    const chest = this.host.chest;
    this.section("chest", chest ? `${chest.title}|${JSON.stringify(chest.items)}` : "", () => {
      this.parts.chest.style.display = chest ? "" : "none";
      if (!chest) return "";
      if (this.tab !== "bag") this.setTab("bag");  // the bag is where things go
      return `<div class="chest-head"><b>${esc(chest.title)}</b><span class="close" data-close="1" title="Close (Esc)">✕</span></div>
        <div class="grid">${squares(chest.items, "chest")}</div>`;
    });
    // An open kit: a member's gear and bag.
    const tid = this.host.trading;
    const kit = tid ? this.host.party.kit(tid) : null;
    const st = tid ? this.host.memberStatus(tid) : null;
    this.section("kit", kit ? JSON.stringify([tid, kit.worn, kit.bag, Math.ceil(st!.hp), this.host.party.opinion(tid!)]) : "", () => {
      this.parts.kit.style.display = kit ? "" : "none";
      // Opening a kit shows the bag beside it (where things come from and go to); after
      // that the player may look at other tabs while it stays open.
      const opened = tid !== this.kitShown;
      this.kitShown = tid;
      if (!kit || !tid) return "";
      if (opened && this.tab !== "bag") this.setTab("bag");
      const mood = opinionWord(this.host.party.opinion(tid));
      const [d0, d1] = kit.damage;
      return `<div class="chest-head"><b>${esc(kit.name)}'s gear and bag</b><span class="close" data-close="kit" title="Close (Esc)">✕</span></div>
        <div class="kstats"><span>HP <em>${Math.ceil(st!.hp)}/${kit.maxHp}</em></span><span>Attack <em>${kit.attack}</em> <small>${d0}–${d1}</small></span><span>Defence <em>${kit.defense}</em></span>
          <span class="mood" style="color:${mood.color}">${mood.word}</span></div>
        <div class="grid kslots">${KIT_SLOTS.map((sl) => this.kitSlotHtml(kit.worn[sl], sl)).join("")}</div>
        <div class="grid">${squares(kit.bag, "kbag")}</div>
        <p class="khint dim">Click your bag to give · click theirs to take back · Shift: a whole stack</p>`;
    });
    // The party: who, how they are, what they want.
    const party = this.host.party;
    const wants = party.members.some((m) => m.requests.length || (m.owed > 0 && m.unpaid > 0));
    const tabEl = this.root.querySelector<HTMLElement>('[data-tab="party"]')!;
    tabEl.textContent = party.members.length ? `Party ${party.members.length}` : "Party";
    tabEl.classList.toggle("new", wants && this.tab !== "party");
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
    // The quest log changes with quest steps and with kills toward them.
    const people = this.host.people;
    const log = JSON.stringify([people.quests, Object.keys(people.quests).map((id) => people.progress(id, h))]);
    if (this.tab === "quests") this.questsSeen = log;
    this.root.querySelector('[data-tab="quests"]')!.classList.toggle("new", log !== this.questsSeen && Object.keys(people.quests).length > 0);
    if (this.tab === "bag") {
      h.tidyPouch();  // a row is added as soon as the last one is taken (by dragging too)
      // Rewriting the bag would reset the pouch's scroll; keep it.
      const top = this.parts.bag.querySelector<HTMLElement>(".pouch-grid")?.scrollTop ?? 0;
      this.section("bag", JSON.stringify([h.bag, h.bag.map((b) => (b && ITEMS[b.id].charged ? h.chargesLeft(b.id) : 0))]), () => bagHtml(h));
      const grid = this.parts.bag.querySelector<HTMLElement>(".pouch-grid");
      if (grid && grid.scrollTop !== top) grid.scrollTop = top;
    } else if (this.tab === "quests") {
      this.section("quests", log, () => this.questsHtml());
    }
  }

  /** The quest log: quests under way, standing offers, then quests done. */
  private questsHtml(): string {
    const people = this.host.people;
    const ids = Object.keys(people.quests).filter((id) => QUESTS[id]);
    const active = ids.filter((id) => !QUESTS[id].standing && people.quests[id].step !== "done");
    const standing = ids.filter((id) => QUESTS[id].standing && people.quests[id].step !== "done");
    const done = ids.filter((id) => people.quests[id].step === "done");
    const quest = (id: string) => {
      const def = QUESTS[id];
      const step = def.steps[people.quests[id].step];
      const p = people.progress(id, this.host.hero);
      const ready = p && p.got >= p.need;
      return `<div class="quest">
        <b>${esc(def.title)}</b><small class="dim">${esc(def.giver)}</small>
        <p>${esc(step?.text ?? "")}</p>
        ${p ? `<div class="bar qk${ready ? " ready" : ""}"><i style="width:${(100 * p.got) / p.need}%"></i><span>${esc(step?.label ?? (step?.bring ? "Found" : "Slain"))} ${p.got} / ${p.need}</span></div>
          ${ready ? `<p class="next">Return to ${esc(def.giver.split(",")[0])}.</p>` : ""}` : ""}
      </div>`;
    };
    if (!ids.length) return `<p class="dim empty">No quests yet. Talk to people: some of them will have work for you.</p>`;
    return [
      active.length ? `<h4>Under way</h4>${active.map(quest).join("")}` : "",
      standing.length ? `<h4>Standing offers</h4>${standing.map(quest).join("")}` : "",
      done.length ? `<h4>Done</h4>${done.map((id) => `<div class="quest done"><b>${esc(QUESTS[id].title)}</b><p class="dim">${esc(QUESTS[id].done ?? "")}</p></div>`).join("")}` : "",
    ].join("");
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
      // Reading a recipe teaches a mix that makes it in this world, and uses the recipe up.
      const what = def.recipe;
      this.act(() => {
        const people = this.host.people;
        if (knowsRecipe(people, what)) return { text: "You already know how to make that" };
        const r = teachRecipe(people.seed, what);
        if (!r || !people.journal.taught(r.mode, r.items, r.result, "written")) return { text: "The writing is too faded to follow" };
        if (--st.qty <= 0) h.bag[i] = null;
        return { text: `Recipe: ${ITEMS[r.result].name}`, color: "#ecd27a", big: true };
      });
    } else if (def.heal || def.boon || def.cures) {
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
    if (def?.slot !== slot) return { text: def?.slot ? `That goes in ${SLOT_NAMES[def.slot]}` : "That can't be worn" };
    return this.host.hero.equipFrom(items, i);
  }

  /** Takes off what is worn in a slot into a chest square (or the chest's first free one). */
  private stowInChest(items: (Stack | null)[], slot: Slot, j: number): Note | null {
    const h = this.host.hero;
    const id = h.worn[slot];
    if (!id) return null;
    if (items[j] && ITEMS[items[j]!.id]?.slot === slot) return this.wearFromChest(items, j, slot);
    const at = items[j] ? items.indexOf(null) : j;
    if (at < 0) return { text: "The chest is full" };
    items[at] = { id, qty: 1 };
    delete h.worn[slot];
    return null;
  }

  private setTab(tab: Tab): void {
    this.tab = tab;
    for (const el of this.root.querySelectorAll<HTMLElement>("[data-tab]")) el.classList.toggle("on", el.dataset.tab === tab);
    this.parts.bag.style.display = tab === "bag" ? "" : "none";
    this.parts.quests.style.display = tab === "quests" ? "" : "none";
    this.parts.party.style.display = tab === "party" ? "" : "none";
    this.confirm = null;
    this.keys = {};
  }

  private wire(): void {
    const r = this.root;
    const h = () => this.host.hero;
    const target = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>("[data-bag],[data-chest],[data-kbag],[data-kslot],[data-slot],[data-tab],[data-close],[data-act],[data-almanac],[data-cooking]");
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
      if (el.dataset.almanac) this.host.openAlmanac();
      else if (el.dataset.cooking) this.host.openCooking();
      else if (el.dataset.act) this.partyAct(el);
      else if (el.dataset.close === "kit") this.act(() => this.host.setTrading(null));
      else if (el.dataset.close) this.host.closeChest();
      else if (el.dataset.tab) this.setTab(el.dataset.tab as Tab);
      // One of a stack at a click; the whole stack with Shift (or by dragging).
      else if (tid && el.dataset.kbag) this.act(() => void party.take(tid, { bag: +el.dataset.kbag! }, e.shiftKey ? undefined : 1));
      else if (tid && el.dataset.kslot) this.act(() => void party.take(tid, { slot: el.dataset.kslot as Slot }));
      else if (tid && el.dataset.bag && h().bag[+el.dataset.bag]) this.act(() => void party.give(tid, +el.dataset.bag!, e.shiftKey ? undefined : 1));
      else if (el.dataset.chest && items) {
        this.act(() => (items[+el.dataset.chest!] && !h().takeOut(items, +el.dataset.chest!) ? { text: "Bag is full" } : null));
      } else if (el.dataset.bag && items) {
        this.act(() => (h().bag[+el.dataset.bag!] && !transfer(h().bag, +el.dataset.bag!, items) ? { text: "The chest is full" } : null));
      } else if (el.dataset.bag) this.useBag(+el.dataset.bag);
      else if (el.dataset.slot) this.act(() => h().unequip(el.dataset.slot as Slot));
    });
    r.addEventListener("auxclick", (e) => {
      const el = target(e);
      if (e.button !== 2 || !el?.dataset.bag || !h().bag[+el.dataset.bag]) return;
      const i = +el.dataset.bag;
      this.act(() => this.host.dropItem(i));
    });

    // Drag and drop between bag squares and gear slots.
    r.addEventListener("dragstart", (e) => {
      const el = target(e);
      if (el?.dataset.bag) this.drag = { from: "bag", index: +el.dataset.bag };
      else if (el?.dataset.chest) this.drag = { from: "chest", index: +el.dataset.chest };
      else if (el?.dataset.kbag) this.drag = { from: "kbag", index: +el.dataset.kbag };
      else if (el?.dataset.kslot) this.drag = { from: "kslot", slot: el.dataset.kslot as Slot };
      else if (el?.dataset.slot) this.drag = { from: "slot", slot: el.dataset.slot as Slot };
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
          if (def?.slot === el.dataset.kslot) this.act(() => party.wear(tid, d.index));
          else this.host.note({ text: def?.slot ? `That goes in ${SLOT_NAMES[def.slot]}` : "That can't be worn" });
        } else if (d.from === "slot") this.host.note({ text: "Take it off first" });
        return;
      }
      if (items && d.from === "chest") {
        if (el.dataset.chest) this.act(() => void transfer(items, d.index, items, +el.dataset.chest!));
        else if (el.dataset.bag) {
          const j = +el.dataset.bag;
          if (!hero.fits(j, items[d.index]?.id ?? "")) this.host.note(POUCH_ONLY);
          else this.act(() => void transfer(items, d.index, hero.bag, j));
        }
        else if (el.dataset.slot) this.act(() => this.wearFromChest(items, d.index, el.dataset.slot as Slot));
        return;
      }
      if (items && el.dataset.chest) {
        const j = +el.dataset.chest;
        if (d.from === "bag") {
          // What is in the chest square swaps into the bag's.
          const there = items[j];
          const merge = there && there.id === hero.bag[d.index]?.id && ITEMS[there.id]?.stacks;
          if (there && !merge && !hero.fits(d.index, there.id)) this.host.note(POUCH_ONLY);
          else this.act(() => void transfer(hero.bag, d.index, items, j));
        }
        else if (d.from === "slot") this.act(() => this.stowInChest(items, d.slot, j));
        return;
      }
      if (d.from === "chest" || d.from === "kbag" || d.from === "kslot") return;
      if (d.from === "bag" && el.dataset.bag) this.act(() => hero.move(d.index, +el.dataset.bag!));
      else if (d.from === "bag" && el.dataset.slot) {
        const def = ITEMS[hero.bag[d.index]?.id ?? ""];
        if (def?.slot === el.dataset.slot) this.act(() => hero.equip(d.index));
        else this.host.note({ text: def?.slot ? `That goes in ${SLOT_NAMES[def.slot]}` : "That can't be worn" });
      } else if (d.from === "slot" && el.dataset.bag) {
        this.act(() => hero.unequipTo(d.slot, +el.dataset.bag!));
      }
    });

    // Tooltips.
    r.addEventListener("mousemove", (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>("[data-item],[data-slot],[data-kslot],[data-close],[data-mood]");
      if (!el || this.drag) {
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
      case "trade": this.act(() => this.host.setTrading(id)); this.setTab("bag"); break;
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
      : worn ? "Click to take off"
      : open && el.dataset.bag ? "Click to put in the chest"
      : def.slot ? "Click to wear · right-click to drop" : def.heal || def.boon || def.cures ? "Click to use · drag to the hotbar · right-click to drop"
      : def.spell ? (this.host.hero.knowsSpell(def.spell) ? "Already in your book · right-click to drop" : "Click to read: writes the spell into your book · right-click to drop")
      : def.recipe ? (knowsRecipe(this.host.people, def.recipe) ? "You know this one already · right-click to drop" : "Click to read: learn the recipe · right-click to drop")
      : "Right-click to drop";
    // How wearing it would change the stats.
    // Against what the wearer has on: a member's, when their kit is open.
    const cmp = !worn && !el.dataset.kslot ? compareHtml(tid ? this.host.party.kit(tid) : this.host.hero, def, tid ? tname : "") : "";
    return `<b>${esc(def.name)}</b><div class="dim">${kindName(def)}</div>
      ${lines.join("")}${cmp}<p>${esc(def.text)}</p>
      <div class="dim">Worth ${coinText(def.value)}</div><div class="hint2">${hint}</div>`;
  }
}
