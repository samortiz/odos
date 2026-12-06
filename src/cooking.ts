// The book's Cooking page (book.ts): the bag's ingredients, a pot of up to four of them, and the
// recipes known. Opened with K, or from a recipe in the almanac with it in the pot.
//
// Click an ingredient to put one in the pot, and one in the pot to take it out; then Cook (a
// dish: what matters is the fare, or the very thing) or Brew (a draught: what matters is the
// virtues). Choosing a recipe fills the pot: a potion's ingredients, or for a dish whatever in
// the bag fits its pattern ("any meat, any root") and makes it. What a pot makes, or why it fails, is the rules'
// (recipes.ts); every mix tried is kept in the journal, and a mix that failed before asks to be
// confirmed before it is tried again. A failed mix is lost.

import "./shop.css";
import "./cooking.css";
import { VIRTUES, VIRTUE_IDS, type Virtue } from "./dishes";
import { iconSvg } from "./icons";
import { esc } from "./itemtext";
import type { RecipeEntry } from "./journal";
import { POT_MAX, POT_MIN, type Mode, type Sign, dishKey, isIngredient, lacking, loreOf, madeKey, mix, patternText, potFor, recipeKey, signWord, signsOf } from "./recipes";
import { Hero, ITEMS, type Note } from "./rpg";
import type { People } from "./talk";

/** What the window needs from the game. */
export interface CookingHost {
  hero: Hero;
  people: People;
  note(n: Note): void;
  gainXp(n: number): void;
  /** The bag changed (to save it). */
  changed(): void;
  /** The player shut the window (✕). */
  close(): void;
}

/** XP for a new recipe found by guesswork. */
const FOUND_XP = 10;

/** The signs of an ingredient that the player has been told carry a virtue, and which. */
export function knownVirtues(people: People, id: string): Virtue[] {
  const lore = loreOf(people.seed);
  const told = people.journal.lore;
  const signs = signsOf(id);
  return VIRTUE_IDS.filter((v) => (told[v]?.hue && signs.includes(lore[v].hue)) || (told[v]?.nature && signs.includes(lore[v].nature)));
}

/** An ingredient's signs in words, with any virtue the player knows they carry. */
export function signsHtml(people: People, id: string): string {
  const lore = loreOf(people.seed);
  const told = people.journal.lore;
  return signsOf(id).map((s: Sign) => {
    const v = VIRTUE_IDS.find((x) => (told[x]?.hue && lore[x].hue === s) || (told[x]?.nature && lore[x].nature === s));
    return v ? `<span class="sign" style="color:${VIRTUES[v].tint}" title="${esc(VIRTUES[v].name)}, by what you've heard">${esc(signWord(s))}</span>` : `<span class="sign">${esc(signWord(s))}</span>`;
  }).join(" · ");
}

/** Takes one of each item listed out of the bag. */
function takeFrom(h: Hero, items: string[]): void {
  for (const id of items) {
    const i = h.bag.findIndex((s) => s?.id === id);
    if (i >= 0 && --h.bag[i]!.qty <= 0) h.bag[i] = null;
  }
}

/** Would the bag have room for what a pot makes, once its ingredients are out? */
function roomAfter(h: Hero, used: string[], item: string, qty: number): boolean {
  const t = new Hero();
  t.bag = h.bag.map((s) => s && { ...s });
  takeFrom(t, used);
  return t.add(item, qty) === qty;
}

export class Cooking {
  readonly root: HTMLElement;
  /** The pot: item ids, one each. */
  private pot: string[] = [];
  /** The mode a chosen recipe is for, to show which button makes it. */
  private hint: Mode | null = null;
  /** What happened last: a line, good or bad. */
  private said: { text: string; good: boolean } | null = null;
  /** A pot that failed before, waiting for the player to try it again anyway. */
  private confirm: string | null = null;
  private shown = "";

  constructor(private readonly host: CookingHost) {
    const root = (this.root = document.createElement("div"));
    root.id = "cooking";
    root.className = "tradewin cooking";
    root.addEventListener("mousedown", (e) => e.preventDefault()); // keep keys with the game
    root.addEventListener("contextmenu", (e) => e.preventDefault());
    root.addEventListener("click", (e) => this.click(e));
  }

  /** The book turned to cooking: what was said last time is gone, and the pot keeps only what
   *  the bag still holds. */
  enter(): void {
    this.shown = "";
    this.said = null;
    this.confirm = null;
    this.fit();
  }

  /** Fills the pot with a recipe the journal holds (a key of Journal.recipes), as far as the bag
   *  allows, saying what is lacking. */
  fill(key: string): void {
    const r = this.host.people.journal.recipes[key];
    if (!r) return;
    this.pot = [];
    if (key.startsWith("dish:") && r.result) {
      const got = potFor(r.result, this.have(), r.items);
      this.touched();
      this.hint = "cook";
      if (got.items) this.pot = got.items;
      else this.said = { text: got.lack.length ? `You lack ${got.lack.join(", ")}.` : "What you carry would make something else first.", good: false };
      return;
    }
    const missing: string[] = [];
    for (const id of r.items) {
      if (this.spare(id) > 0) this.pot.push(id);
      else missing.push(ITEMS[id]?.name ?? id);
    }
    this.touched();
    this.hint = r.mode;
    if (missing.length) this.said = { text: `You lack ${[...new Set(missing)].join(", ")}.`, good: false };
  }

  // ---------------------------------------------------------------- the pot

  /** How many of each thing for the pot the bag holds. */
  private have(): Map<string, number> {
    const h = this.host.hero;
    const out = new Map<string, number>();
    for (const s of h.bag) if (s && isIngredient(s.id) && !out.has(s.id)) out.set(s.id, h.carried(s.id));
    return out;
  }

  /** How many of an item the bag holds, less what is in the pot. */
  private spare(id: string): number {
    return this.host.hero.carried(id) - this.pot.filter((p) => p === id).length;
  }

  /** Drops from the pot anything the bag no longer holds enough of. */
  private fit(): void {
    const keep: string[] = [];
    for (const id of this.pot) {
      if (this.host.hero.carried(id) > keep.filter((k) => k === id).length) keep.push(id);
    }
    this.pot = keep;
  }

  private click(e: MouseEvent): void {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-close],[data-add],[data-out],[data-make],[data-recipe],[data-clear]");
    if (!el) return;
    if (el.dataset.close) return this.host.close();
    if (el.dataset.add) {
      const id = el.dataset.add;
      if (this.pot.length < POT_MAX && this.spare(id) > 0) this.pot.push(id);
      this.touched();
    } else if (el.dataset.out !== undefined) {
      this.pot.splice(Number(el.dataset.out), 1);
      this.touched();
    } else if (el.dataset.clear) {
      this.pot = [];
      this.touched();
    } else if (el.dataset.recipe) {
      this.fill(el.dataset.recipe);
    } else if (el.dataset.make && !el.classList.contains("off")) {
      this.make(el.dataset.make as Mode);
    }
  }

  /** The pot changed: what was said, and any confirmation pending, no longer hold. */
  private touched(): void {
    this.said = null;
    this.confirm = null;
    this.hint = null;
  }

  /** Cooks or brews what is in the pot. */
  private make(mode: Mode): void {
    const h = this.host.hero;
    const j = this.host.people.journal;
    if (this.pot.length < POT_MIN) return;
    const key = recipeKey(mode, this.pot);
    const failed = j.recipes[key];
    // A mix that failed before: say so, and go on only when asked again.
    if (failed && !failed.result && this.confirm !== key) {
      this.confirm = key;
      return;
    }
    this.confirm = null;
    const out = mix(this.host.people.seed, mode, this.pot);
    const used = [...this.pot];
    if (out.ok && !roomAfter(h, used, out.item, out.qty)) {
      this.said = { text: "There is no room in your bag for what it would make.", good: false };
      return;
    }
    takeFrom(h, used);
    if (!out.ok) {
      j.tried(mode, used, null, out.why);
      this.said = { text: out.why, good: false };
    } else {
      h.add(out.item, out.qty);
      const before = j.recipes[madeKey(mode, used, out.item)];
      const fresh = !before?.result;
      j.tried(mode, used, out.item);
      const name = ITEMS[out.item].name;
      this.said = { text: `${fresh ? "A new recipe! " : ""}You made ${out.qty > 1 ? `${out.qty} × ` : ""}${name}.`, good: true };
      if (!before) this.host.gainXp(FOUND_XP);
    }
    this.fit();
    this.host.changed();
    this.host.people.save();
  }

  // ---------------------------------------------------------------- drawing

  /** Redraws the page when what it shows has changed. */
  update(): void {
    const narrow = this.root.clientWidth < 720;
    this.root.classList.toggle("narrow", narrow);
    const h = this.host.hero;
    const j = this.host.people.journal;
    const key = JSON.stringify([h.bag, this.pot, this.said, this.confirm, this.hint, j.version, narrow]);
    if (key === this.shown) return;
    this.shown = key;
    const scrolls = [...this.root.querySelectorAll<HTMLElement>(".list")].map((l) => l.scrollTop);
    this.root.innerHTML = this.html();
    this.root.querySelectorAll<HTMLElement>(".list").forEach((l, i) => (l.scrollTop = scrolls[i] ?? 0));
  }

  private html(): string {
    return `
      <header>
        <div class="who"><b>Cooking</b><small>pot and kettle: dishes and potions</small></div>
        <span class="x" data-close="1" title="Close (K or Esc)">✕</span>
      </header>
      <div class="cols">
        <section><h3>Ingredients <small>click to put one in the pot</small></h3><div class="list">${this.ingredientsHtml()}</div></section>
        <section class="potcol">${this.potHtml()}</section>
        <section><h3>Recipes <small>click to fill the pot</small></h3><div class="list">${this.recipesHtml()}</div></section>
      </div>
      <footer><span class="dim">Cook for a dish (meat, fish, roots, greens, fruit, nuts...) · Brew for a potion (the virtues in things) · a mix that makes nothing is lost</span></footer>`;
  }

  private ingredientsHtml(): string {
    const h = this.host.hero;
    const ids = [...new Set(h.bag.filter((s) => s && isIngredient(s.id)).map((s) => s!.id))]
      .sort((a, b) => ITEMS[a].name.localeCompare(ITEMS[b].name));
    if (!ids.length) return `<p class="empty">Nothing in your bag goes in a pot. Gather plants, fish, or butcher a carcass; bread and cheese will do too.</p>`;
    const full = this.pot.length >= POT_MAX;
    return ids.map((id) => {
      const d = ITEMS[id];
      const n = this.spare(id);
      return `<div class="row${n <= 0 || full ? " off" : ""}" data-add="${esc(id)}">
        <div class="ic">${iconSvg(d.icon, d.tint)}${n > 0 ? `<span class="qty">${n}</span>` : ""}</div>
        <div class="nm"><b>${esc(d.name)}</b><small>${signsHtml(this.host.people, id)}</small></div>
      </div>`;
    }).join("");
  }

  private potHtml(): string {
    const j = this.host.people.journal;
    const squares = Array.from({ length: POT_MAX }, (_, i) => {
      const id = this.pot[i];
      if (!id) return `<div class="sq empty"></div>`;
      const d = ITEMS[id];
      return `<div class="sq" data-out="${i}" title="${esc(d.name)}: click to take it out">${iconSvg(d.icon, d.tint)}</div>`;
    }).join("");
    const names = this.pot.map((id) => esc(ITEMS[id].name)).join(", ");
    const enough = this.pot.length >= POT_MIN;
    const was = (mode: Mode): RecipeEntry | undefined => {
      if (!enough) return undefined;
      const tried = j.recipes[recipeKey(mode, this.pot)];
      if (tried || mode === "brew") return tried;
      // A dish known by its pattern: this pot makes it, if it fits.
      const o = mix(0, "cook", this.pot);
      return o.ok && o.dish && j.recipes[dishKey(o.dish)] ? { ...j.recipes[dishKey(o.dish)], result: o.item } : undefined;
    };
    const button = (mode: Mode, label: string) => {
      const e = was(mode);
      const again = this.confirm === recipeKey(mode, this.pot);
      return `<div class="go${enough ? "" : " off"}${this.hint === mode ? " on" : ""}" data-make="${mode}">${again ? `${label} anyway` : label}</div>${this.knownLine(e)}`;
    };
    let say = "";
    if (this.confirm) {
      const e = j.recipes[this.confirm];
      say = `<div class="warn"><b>You have tried this before, and it failed.</b> ${esc(e?.why ?? "")}<br>Press again to try it anyway.</div>`;
    } else if (this.said) {
      say = `<div class="${this.said.good ? "made" : "warn"}">${esc(this.said.text)}</div>`;
    }
    return `<h3>The pot <small>${this.pot.length} of ${POT_MAX}</small>${this.pot.length ? `<span class="clear" data-clear="1">empty it</span>` : ""}</h3>
      <div class="pot">${squares}</div>
      <p class="potnames">${names || `<span class="dim">Two to four things. Click an ingredient to put it in.</span>`}</p>
      <div class="make"><div>${button("cook", "Cook")}</div><div>${button("brew", "Brew")}</div></div>
      ${say}
      ${this.virtuesHtml()}`;
  }

  /** Under a button: what that mix made before, if it was made or tried. */
  private knownLine(e: RecipeEntry | undefined): string {
    if (!e) return "";
    if (e.result) return `<small class="good">Makes ${esc(ITEMS[e.result].name)}</small>`;
    return `<small class="bad">Failed before${e.made > 1 ? ` (${e.made} times)` : ""}</small>`;
  }

  /** What the player has heard of the virtues in the pot's ingredients. */
  private virtuesHtml(): string {
    const tally = new Map<Virtue, number>();
    for (const id of this.pot) for (const v of knownVirtues(this.host.people, id)) tally.set(v, (tally.get(v) ?? 0) + 1);
    if (!tally.size) return "";
    const parts = [...tally].sort((a, b) => b[1] - a[1]).map(([v, n]) => `<span style="color:${VIRTUES[v].tint}">${esc(VIRTUES[v].name)}</span>${n > 1 ? ` ×${n}` : ""}`);
    return `<p class="lore">By what you've heard, this holds: ${parts.join(", ")}</p>`;
  }

  private recipesHtml(): string {
    const all = Object.entries(this.host.people.journal.recipes).filter(([, r]) => r.result);
    if (!all.length) return `<p class="empty">You know no recipes yet. Try things, or ask folk who cook and brew.</p>`;
    const have = this.have();
    const row = ([key, r]: [string, RecipeEntry]) => {
      const d = ITEMS[r.result!];
      if (key.startsWith("dish:")) {
        const lack = lacking(r.result!, have);
        return `<div class="row${lack.length ? " off" : ""}" data-recipe="${esc(key)}">
          <div class="ic">${iconSvg(d.icon, d.tint)}</div>
          <div class="nm"><b>${esc(d.name)}</b><small>Cook: ${esc(patternText(r.result!))}${lack.length ? ` · <span class="bad">lacking ${esc(lack.join(", "))}</span>` : ""}</small></div>
        </div>`;
      }
      const lack = [...new Set(r.items)].filter((id) => this.host.hero.carried(id) < r.items.filter((x) => x === id).length);
      const items = r.items.map((id) => `<span class="${lack.includes(id) ? "bad" : ""}">${esc(ITEMS[id]?.name ?? id)}</span>`).join(", ");
      return `<div class="row${lack.length ? " off" : ""}" data-recipe="${esc(key)}">
        <div class="ic">${iconSvg(d.icon, d.tint)}</div>
        <div class="nm"><b>${esc(d.name)}</b><small>${r.mode === "brew" ? "Brew" : "Cook"}: ${items}</small></div>
      </div>`;
    };
    const dishes = all.filter(([, r]) => r.mode === "cook").sort((a, b) => ITEMS[a[1].result!].name.localeCompare(ITEMS[b[1].result!].name));
    const potions = all.filter(([, r]) => r.mode === "brew").sort((a, b) => ITEMS[a[1].result!].name.localeCompare(ITEMS[b[1].result!].name));
    return `${dishes.length ? `<h5>Dishes</h5>${dishes.map(row).join("")}` : ""}${potions.length ? `<h5>Potions</h5>${potions.map(row).join("")}` : ""}`;
  }
}
