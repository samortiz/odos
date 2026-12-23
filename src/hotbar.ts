// The hotbar: a row of squares along the bottom of the game view, each holding something to
// use at a keypress (1 to 8) or a click: food, drink, potions and bait, used from the bag
// (the square keeps its item when the bag runs out, greyed, so buying more fills it again),
// and spells from the book (magic.ts), cast. A spell square is greyed while it cannot be cast
// (too little ME, or something it needs), and shaded while it cools down. A spell aimed at a
// spot or a creature is aimed at the mouse pointer from its key; clicked, the square lights up
// and each click on the world casts it there, until it is put away (HotbarHost.aiming).
//
// Drag an item from the bag or a spell from In your book (almanac.ts, the Person page's Spells tab) onto a square to put it there,
// drag between squares to swap them, drag a square off the bar or right-click it to empty it. What each square holds
// is saved with the character (Hero.hotbar).
//
// Left of the squares, the hand: what is held in the main hand (a weapon or a tool, a spell
// with empty hands, or bare fists). Click it to pick another main-hand item or spell from the Equip
// squares (Hero.ready and Hero.readySpells, under the gear on the Bag page), or to put it away; Q
// (game.ts) takes up the next one (`cycle`). A spell dropped on it (from the book or a square)
// goes into a free Equip square and is taken up. With a
// bow in hand, the arrows it shoots next show left of it: click to choose another kind from the
// Arrows squares (Hero.arrows, under Equip).

import "./hotbar.css";
import { iconSvg } from "./icons";
import { esc } from "./itemtext";
import { type Hero, type HotbarEntry, ITEMS, type Note, healText, hotbarItem } from "./rpg";
import { type SpellId, cannotCast, spellSvg } from "./magic";
import { SPELLS } from "./data/spells";

/** The type a dragged item carries (panel.ts sets it to the item's id). */
export const ITEM_DRAG = "application/x-odos-item";
/** The type a spell dragged from the book carries (its id). */
export const SPELL_DRAG = "application/x-odos-spell";

/** What the hotbar needs from the game. */
export interface HotbarHost {
  hero: Hero;
  /** Use what a square holds (the game eats or drinks it). */
  use(index: number): void;
  note(n: Note): void;
  /** The hotbar's contents changed (to save the character). */
  changed(): void;
  /** The square whose spell is held ready for clicks on targets, if any. */
  readonly aiming: number | null;
  /** Seconds before a spell can be cast again, and the whole wait it began with. */
  cooldown(id: SpellId): { left: number; of: number };
  /** Hold the main-hand item or spell in this Equip square, or put away what is held (null). */
  hold(readyIndex: number | null): void;
  /** Put a spell from the book in a free Equip square and take it up. */
  holdSpell(id: SpellId): void;
  /** Shoot this kind of arrow next. */
  nock(id: string): void;
}

export class Hotbar {
  private readonly root: HTMLElement;
  /** What was last drawn, so the squares are redrawn only when it changes. */
  private drawn = "";
  /** A square being dragged to another. */
  private dragFrom: number | null = null;
  /** The arrows square (with a bow in hand), the hand square, the list either opens, and the
   *  hotbar's own squares. */
  private readonly nocked: HTMLElement;
  private readonly hand: HTMLElement;
  private readonly picker: HTMLElement;
  private readonly squares: HTMLElement;
  /** Which square the list is open for, if it is. */
  private picking: "hand" | "arrows" | null = null;
  private handDrawn = "";
  /** The Equip square Q last took an item from: the one put down lands there, so the next Q
   *  looks on from it and goes round every one in turn. */
  private cycleAt = -1;

  constructor(private readonly host: HotbarHost) {
    const root = (this.root = document.createElement("div"));
    root.id = "hotbar";
    document.body.append(root);
    this.nocked = document.createElement("div");
    this.nocked.className = "hb nock";
    this.nocked.style.display = "none";
    this.hand = document.createElement("div");
    this.hand.className = "hb hand";
    this.picker = document.createElement("div");
    this.picker.className = "picker";
    this.picker.style.display = "none";
    this.squares = document.createElement("div");
    this.squares.className = "squares";
    root.append(this.picker, this.nocked, this.hand, this.squares);
    this.hand.addEventListener("click", () => this.togglePicker("hand"));
    // A spell dragged from the book or a square onto the hand: kept in Equip and taken up.
    this.hand.addEventListener("dragover", (e) => {
      const from = this.dragFrom === null ? null : this.host.hero.hotbar[this.dragFrom];
      if (from?.kind === "spell" || e.dataTransfer?.types.includes(SPELL_DRAG)) e.preventDefault();
    });
    this.hand.addEventListener("drop", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const from = this.dragFrom === null ? null : this.host.hero.hotbar[this.dragFrom];
      this.dragFrom = null;
      const id = from?.kind === "spell" ? from.id : (e.dataTransfer?.getData(SPELL_DRAG) as SpellId | undefined);
      if (id && SPELLS[id]) this.host.holdSpell(id);
    });
    this.nocked.addEventListener("click", () => this.togglePicker("arrows"));
    this.picker.addEventListener("click", (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>("[data-hold],[data-nock]");
      if (!el) return;
      if (el.dataset.nock) this.host.nock(el.dataset.nock);
      else this.host.hold(el.dataset.hold === "" ? null : +el.dataset.hold!);
      this.closePicker();
    });
    // A click anywhere else shuts the list.
    document.addEventListener("mousedown", (e) => {
      const t = e.target as Node;
      if (!this.picker.contains(t) && !this.hand.contains(t) && !this.nocked.contains(t)) this.closePicker();
    }, true);
    // Keys stay with the game; right-click empties a square rather than opening a menu.
    root.addEventListener("mousedown", (e) => {
      if (!(e.target as HTMLElement).closest("[draggable]")) e.preventDefault();
    });
    root.addEventListener("contextmenu", (e) => e.preventDefault());
    const square = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>("[data-hb]");
    root.addEventListener("click", (e) => {
      const el = square(e);
      if (el) this.host.use(+el.dataset.hb!);
    });
    root.addEventListener("auxclick", (e) => {
      const el = square(e);
      if (e.button !== 2 || !el) return;
      const bar = this.host.hero.hotbar;
      if (!bar[+el.dataset.hb!]) return;
      bar[+el.dataset.hb!] = null;
      this.host.changed();
    });
    root.addEventListener("dragstart", (e) => {
      const el = square(e);
      if (!el || !this.host.hero.hotbar[+el.dataset.hb!]) return;
      this.dragFrom = +el.dataset.hb!;
      e.dataTransfer?.setData("text/plain", "hotbar");
      // A spell can go into an Equip square on the Bag page (panel.ts) too.
      const entry = this.host.hero.hotbar[this.dragFrom];
      if (entry?.kind === "spell") e.dataTransfer?.setData(SPELL_DRAG, entry.id);
    });
    // Dropped anywhere but a square (dropEffect "none"): the square is emptied.
    root.addEventListener("dragend", (e) => {
      const from = this.dragFrom;
      this.dragFrom = null;
      if (from === null || e.dataTransfer?.dropEffect !== "none" || !this.host.hero.hotbar[from]) return;
      this.host.hero.hotbar[from] = null;
      this.host.changed();
    });
    root.addEventListener("dragover", (e) => {
      if (!square(e)) return;
      const types = e.dataTransfer?.types ?? [];
      if (this.dragFrom !== null || types.includes(ITEM_DRAG) || types.includes(SPELL_DRAG)) e.preventDefault();
    });
    root.addEventListener("drop", (e) => {
      const el = square(e);
      if (!el) return;
      e.preventDefault();
      const to = +el.dataset.hb!;
      const bar = this.host.hero.hotbar;
      if (this.dragFrom !== null) {
        // Square to square: swap.
        const from = this.dragFrom;
        this.dragFrom = null;
        [bar[from], bar[to]] = [bar[to], bar[from]];
      } else if (e.dataTransfer?.types.includes(SPELL_DRAG)) {
        const id = e.dataTransfer.getData(SPELL_DRAG) as SpellId;
        if (!SPELLS[id]) return;
        const was = bar.findIndex((x) => x?.kind === "spell" && x.id === id);
        if (was >= 0) bar[was] = null;
        bar[to] = { kind: "spell", id };
      } else {
        const id = e.dataTransfer?.getData(ITEM_DRAG) ?? "";
        if (!ITEMS[id]) return;
        if (!hotbarItem(id)) {
          this.host.note({ text: "Only things to use from the bag (food, drink, potions, bait, wands of travel, enchanted things that cast) go in the hotbar" });
          return;
        }
        // One square an item: putting it in a second moves it.
        const was = bar.findIndex((x) => x?.kind === "item" && x.id === id);
        if (was >= 0) bar[was] = null;
        bar[to] = { kind: "item", id };
      }
      this.host.changed();
    });
  }

  /** A square flashes when used. */
  flash(index: number): void {
    const el = this.squares.querySelector<HTMLElement>(`[data-hb="${index}"]`);
    if (!el) return;
    el.classList.remove("used");
    void el.offsetWidth;  // restart the animation
    el.classList.add("used");
  }

  /** Keeps the bar centred along the bottom of the game view, shown only when `visible`, and
   *  redraws it when what it holds (or how many are carried) changes. */
  update(canvas: HTMLCanvasElement, visible: boolean): void {
    this.root.style.display = visible ? "" : "none";
    if (!visible) {
      this.closePicker();
      return;
    }
    const r = canvas.getBoundingClientRect();
    this.root.style.left = `${r.left + r.width / 2}px`;
    const hero = this.host.hero;
    // Items: how many are carried. Spells: whether they can be cast (redrawn when that turns).
    const state = hero.hotbar.map((e) => (!e ? 0 : e.kind === "item" ? (ITEMS[e.id]?.casts ? (hero.castsWorn(e.id) ? hero.chargesLeft(e.id) : 0) : hero.carried(e.id)) : cannotCast(hero, e.id) ?? ""));
    const sig = JSON.stringify([hero.hotbar, state, this.host.aiming]);
    if (sig !== this.drawn) {
      this.drawn = sig;
      this.squares.innerHTML = hero.hotbar.map((e, i) => this.squareHtml(e, i, state[i])).join("");
    }
    this.drawHand();
    // The cooldown shade, without redrawing the squares (that would swallow clicks).
    for (const el of this.squares.querySelectorAll<HTMLElement>(".cd")) {
      const e = hero.hotbar[+el.parentElement!.dataset.hb!];
      const cd = e?.kind === "spell" ? this.host.cooldown(e.id) : { left: 0, of: 1 };
      el.style.height = `${Math.max(0, Math.min(1, cd.left / cd.of)) * 100}%`;
    }
  }

  /** The main-hand items and spells in the Equip squares, one row each. */
  private holdable(): { id: string; at: number; spell?: SpellId }[] {
    const out: { id: string; at: number; spell?: SpellId }[] = [];
    const hero = this.host.hero;
    hero.ready.forEach((st, at) => {
      const spell = hero.readySpells[at];
      if (st && ITEMS[st.id]?.slot === "main") out.push({ id: st.id, at });
      else if (spell && hero.knowsSpell(spell)) out.push({ id: spell, at, spell });
    });
    return out;
  }

  /** Takes up the next main-hand item or spell in the Equip squares (Q). Returns its name, or null with none. */
  cycle(): string | null {
    const list = this.holdable();
    if (!list.length) return null;
    const next = list.find((o) => o.at > this.cycleAt) ?? list[0];
    this.cycleAt = next.at;
    this.host.hold(next.at);
    this.closePicker();
    this.hand.classList.remove("used");
    void this.hand.offsetWidth;  // restart the animation
    this.hand.classList.add("used");
    return next.spell ? SPELLS[next.spell].name : ITEMS[next.id].name;
  }

  private togglePicker(which: "hand" | "arrows"): void {
    if (this.picking === which) return this.closePicker();
    this.picking = which;
    this.drawHand();
    // Over the square that opened it.
    this.picker.style.display = "";
    this.picker.style.left = `${(which === "hand" ? this.hand : this.nocked).offsetLeft}px`;
  }

  private closePicker(): void {
    this.picking = null;
    this.picker.style.display = "none";
  }

  /** The hand and arrows squares, and the list one opens, redrawn when what is held, carried or
   *  chosen changes. */
  private drawHand(): void {
    const hero = this.host.hero;
    const bow = hero.usesArrows;
    if (!bow && this.picking === "arrows") this.closePicker();
    const next = bow ? hero.nockable() : null;
    const list = this.picking === "hand" ? this.holdable() : [];
    const spell = hero.heldSpell;
    const why = spell ? cannotCast(hero, spell) ?? "" : "";
    const sig = JSON.stringify([hero.worn.main ?? "", spell, why, this.picking, list, bow && [next, hero.arrows]]);
    if (sig === this.handDrawn) return;
    this.handDrawn = sig;
    const def = ITEMS[hero.worn.main ?? ""];
    this.hand.classList.toggle("open", this.picking === "hand");
    this.hand.classList.toggle("out", !!why);
    this.hand.title = spell ? `${SPELLS[spell].name} (${SPELLS[spell].cost} ME)${why ? ` · ${why}` : ""} · right-click (or Space) casts it at the pointer · click to hold something else`
      : `${def ? `${def.name}${def.attack ? ` (attack ${def.attack})` : ""}` : "Bare hands"} · click to hold something else · drop a spell here to cast it from your hands`;
    this.hand.innerHTML = spell ? `${spellSvg(spell)}<span class="n me">${SPELLS[spell].cost}</span>`
      : def ? iconSvg(def.icon, def.tint) : `<span class="fist">${iconSvg("glove", "#b89a78")}</span>`;
    this.nocked.style.display = bow ? "" : "none";
    if (bow) {
      const ammo = ITEMS[next ?? "arrows"];
      const n = hero.arrows.find((st) => st?.id === next)?.qty ?? 0;
      this.nocked.classList.toggle("open", this.picking === "arrows");
      this.nocked.classList.toggle("out", !next);
      this.nocked.title = next ? `${ammo.name} (${n} left) · click to shoot another kind` : "No arrows equipped: put some in Arrows, under your gear (E)";
      this.nocked.innerHTML = `${iconSvg(ammo.icon, ammo.tint)}<span class="n">${n}</span>`;
    }
    if (!this.picking) return;
    const row = (data: string, icon: string, name: string, note: string, on = false) =>
      `<div class="pick${on ? " on" : ""}" ${data}>${icon}<span>${esc(name)}</span>${note ? `<i>${esc(note)}</i>` : ""}</div>`;
    if (this.picking === "arrows") {
      const rows = hero.arrows.flatMap((st) => {
        if (!st) return [];
        const d = ITEMS[st.id];
        return [row(`data-nock="${st.id}"`, iconSvg(d.icon, d.tint), d.name, `×${st.qty}`, st.id === next)];
      });
      this.picker.innerHTML = `<h4>Arrows</h4>${rows.join("") || `<div class="none">Nothing in your Arrows squares (under your gear, E)</div>`}`;
      return;
    }
    const rows = list.map(({ id, at, spell }) => {
      if (spell) return row(`data-hold="${at}"`, spellSvg(spell), SPELLS[spell].name, `${SPELLS[spell].cost} ME`);
      const d = ITEMS[id];
      return row(`data-hold="${at}"`, iconSvg(d.icon, d.tint), d.name, d.attack ? `${d.attack}` : d.tool ? "tool" : "");
    });
    if (def || spell) rows.push(row(`data-hold=""`, iconSvg("glove", "#b89a78"), "Put it away", "fists"));
    this.picker.innerHTML = `<h4>Main hand</h4>${rows.join("") || `<div class="none">Nothing in your Equip squares (under your gear, E): drop a spell on the hand to hold it</div>`}`;
  }

  private squareHtml(e: HotbarEntry | null, i: number, state: number | string): string {
    if (e?.kind === "spell" && SPELLS[e.id]) {
      const def = SPELLS[e.id];
      const why = state as string;
      const aim = def.target === "self" ? "" : def.target === "point" ? " · aims at the mouse pointer (click: then click each spot; Esc or click again to stop)" : " · aims at whoever is under the pointer (click: then click each target; Esc or click again to stop)";
      const title = `${def.name} (${def.cost} ME)${why ? ` · ${why}` : ""} · press ${i + 1} or click to cast${aim} · drag off or right-click to empty`;
      return `<div class="hb spell${why ? " out" : ""}${this.host.aiming === i ? " aiming" : ""}" data-hb="${i}" draggable="true" title="${esc(title)}">
        ${spellSvg(e.id)}<b>${i + 1}</b><span class="n me">${def.cost}</span><i class="cd"></i></div>`;
    }
    const def = e && ITEMS[e.id];
    if (!e || !def) return `<div class="hb empty" data-hb="${i}" title="Drag food, drink, a potion, bait or a spell here"><b>${i + 1}</b></div>`;
    const n = state as number;
    if (def.casts) {
      const { spell } = def.casts;
      const on = this.host.hero.castsWorn(e.id);
      const why = !on ? " · wear it to cast from it" : n ? "" : " · spent; it wakes again in time";
      return `<div class="hb spell${n ? "" : " out"}${this.host.aiming === i ? " aiming" : ""}" data-hb="${i}" draggable="true" title="${esc(`${def.name}: ${SPELLS[spell].name}, ${n} of ${def.casts.charges} charges${why} · press ${i + 1} or click to cast · drag off or right-click to empty`)}">
        ${spellSvg(spell)}<b>${i + 1}</b><span class="n">✦${n}</span></div>`;
    }
    const title = `${def.name}${def.draught ? ` (${def.draught.short})` : def.heal ? ` (+${healText(def)})` : ""} · press ${i + 1} or click to use · drag off or right-click to empty${n ? "" : " · none left"}`;
    return `<div class="hb${n ? "" : " out"}" data-hb="${i}" draggable="true" title="${esc(title)}">
      ${iconSvg(def.icon, def.tint)}<b>${i + 1}</b>${n ? `<span class="n">${n}</span>` : ""}</div>`;
  }
}
