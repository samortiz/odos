// The hotbar: a row of squares along the bottom of the game view, each holding something to
// use at a keypress (1 to 8) or a click: food, drink and potions, eaten or drunk from the bag
// (the square keeps its item when the bag runs out, greyed, so buying more fills it again),
// and spells from the book (magic.ts), cast. A spell square is greyed while it cannot be cast
// (too little ME, or something it needs), and shaded while it cools down. A spell aimed at a
// spot or a creature is aimed at the mouse pointer from its key; clicked, the square lights up
// and the next click on the world picks the target (HotbarHost.aiming).
//
// Drag an item from the bag or a spell from the book (panel.ts) onto a square to put it there,
// drag between squares to swap them, right-click a square to empty it. What each square holds
// is saved with the character (Hero.hotbar).
//
// Left of the squares, the hand: what is held in the main hand (a weapon or a tool, or bare
// fists). Click it to pick another main-hand item from the bag, or to put it away; Q (game.ts)
// takes up the next one in the bag (`cycle`).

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
  /** The square whose spell is waiting for a click on its target, if any. */
  readonly aiming: number | null;
  /** Seconds before a spell can be cast again, and the whole wait it began with. */
  cooldown(id: SpellId): { left: number; of: number };
  /** Hold the main-hand item in this bag square, or put away what is held (null). */
  hold(bagIndex: number | null): void;
}

export class Hotbar {
  private readonly root: HTMLElement;
  /** What was last drawn, so the squares are redrawn only when it changes. */
  private drawn = "";
  /** A square being dragged to another. */
  private dragFrom: number | null = null;
  /** The hand square, the list of main-hand items it opens, and the hotbar's own squares. */
  private readonly hand: HTMLElement;
  private readonly picker: HTMLElement;
  private readonly squares: HTMLElement;
  private handDrawn = "";
  /** The bag square Q last took an item from: the one put down lands there, so the next Q
   *  looks on from it and goes round every main-hand item in turn. */
  private cycleAt = -1;

  constructor(private readonly host: HotbarHost) {
    const root = (this.root = document.createElement("div"));
    root.id = "hotbar";
    document.body.append(root);
    this.hand = document.createElement("div");
    this.hand.className = "hb hand";
    this.picker = document.createElement("div");
    this.picker.className = "picker";
    this.picker.style.display = "none";
    this.squares = document.createElement("div");
    this.squares.className = "squares";
    root.append(this.picker, this.hand, this.squares);
    this.hand.addEventListener("click", () => this.togglePicker());
    this.picker.addEventListener("click", (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>("[data-hold]");
      if (!el) return;
      this.host.hold(el.dataset.hold === "" ? null : +el.dataset.hold!);
      this.closePicker();
    });
    // A click anywhere else shuts the list.
    document.addEventListener("mousedown", (e) => {
      const t = e.target as Node;
      if (!this.picker.contains(t) && !this.hand.contains(t)) this.closePicker();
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
    });
    root.addEventListener("dragend", () => (this.dragFrom = null));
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
          this.host.note({ text: "Only food, drink and potions go in the hotbar" });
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
    const state = hero.hotbar.map((e) => (!e ? 0 : e.kind === "item" ? hero.carried(e.id) : cannotCast(hero, e.id) ?? ""));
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

  /** The main-hand items in the bag, one row each (the first square holding it). */
  private holdable(): { id: string; at: number }[] {
    const hero = this.host.hero;
    const out: { id: string; at: number }[] = [];
    hero.bag.forEach((st, at) => {
      if (st && ITEMS[st.id]?.slot === "main" && st.id !== hero.worn.main && !out.some((o) => o.id === st.id)) out.push({ id: st.id, at });
    });
    return out;
  }

  /** Takes up the next main-hand item in the bag (Q). Returns its name, or null with none. */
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
    return ITEMS[next.id].name;
  }

  private togglePicker(): void {
    if (this.picker.style.display !== "none") return this.closePicker();
    this.picker.style.display = "";
    this.handDrawn = "";
    this.drawHand();
  }

  private closePicker(): void {
    if (this.picker.style.display === "none") return;
    this.picker.style.display = "none";
    this.handDrawn = "";
  }

  /** The hand square, and the list it opens, redrawn when what is held or carried changes. */
  private drawHand(): void {
    const hero = this.host.hero;
    const open = this.picker.style.display !== "none";
    const list = open ? this.holdable() : [];
    const sig = JSON.stringify([hero.worn.main ?? "", open, list]);
    if (sig === this.handDrawn) return;
    this.handDrawn = sig;
    const def = ITEMS[hero.worn.main ?? ""];
    this.hand.classList.toggle("open", open);
    this.hand.title = `${def ? `${def.name}${def.attack ? ` (attack ${def.attack})` : ""}` : "Bare hands"} · click to hold something else`;
    this.hand.innerHTML = def ? iconSvg(def.icon, def.tint) : `<span class="fist">${iconSvg("glove", "#b89a78")}</span>`;
    if (!open) return;
    const row = (at: string, icon: string, name: string, note: string) =>
      `<div class="pick" data-hold="${at}">${icon}<span>${esc(name)}</span>${note ? `<i>${esc(note)}</i>` : ""}</div>`;
    const rows = list.map(({ id, at }) => {
      const d = ITEMS[id];
      return row(String(at), iconSvg(d.icon, d.tint), d.name, d.attack ? `${d.attack}` : d.tool ? "tool" : "");
    });
    if (def) rows.push(row("", iconSvg("glove", "#b89a78"), "Put it away", "fists"));
    this.picker.innerHTML = `<h4>Main hand</h4>${rows.join("") || `<div class="none">Nothing else to hold</div>`}`;
  }

  private squareHtml(e: HotbarEntry | null, i: number, state: number | string): string {
    if (e?.kind === "spell" && SPELLS[e.id]) {
      const def = SPELLS[e.id];
      const why = state as string;
      const aim = def.target === "self" ? "" : def.target === "point" ? " · aims at the mouse pointer (click: then click the spot)" : " · aims at whoever is under the pointer (click: then click them)";
      const title = `${def.name} (${def.cost} ME)${why ? ` · ${why}` : ""} · press ${i + 1} or click to cast${aim} · right-click to empty`;
      return `<div class="hb spell${why ? " out" : ""}${this.host.aiming === i ? " aiming" : ""}" data-hb="${i}" draggable="true" title="${esc(title)}">
        ${spellSvg(e.id)}<b>${i + 1}</b><span class="n me">${def.cost}</span><i class="cd"></i></div>`;
    }
    const def = e && ITEMS[e.id];
    if (!e || !def) return `<div class="hb empty" data-hb="${i}" title="Drag food, drink, a potion or a spell here"><b>${i + 1}</b></div>`;
    const n = state as number;
    const title = `${def.name}${def.draught ? ` (${def.draught.short})` : def.heal ? ` (+${healText(def)})` : ""} · press ${i + 1} or click to use · right-click to empty${n ? "" : " · none left"}`;
    return `<div class="hb${n ? "" : " out"}" data-hb="${i}" draggable="true" title="${esc(title)}">
      ${iconSvg(def.icon, def.tint)}<b>${i + 1}</b>${n ? `<span class="n">${n}</span>` : ""}</div>`;
  }
}
