// The book's Cooking page (book.ts): the bag's ingredients, a pot of up to four of them, and the
// recipes known. Opened with K, or from a recipe in the almanac with it in the pot.
//
// Click an ingredient to put one in the pot, and one in the pot to take it out (right-click
// either, or a recipe, for its almanac entry); then Cook (a
// dish: its kinds, tags, or the very thing) or Brew (a potion: a recipe's slots, by name or by
// attributes). Choosing a recipe fills the pot with whatever in the bag fits its pattern ("any
// meat, any root"; "anything red, any sap") and makes it. What a pot makes, or why it fails, is
// the rules' (recipes.ts); every recipe found and every mix that failed is kept in the journal,
// and a mix that failed before asks to be confirmed before it is tried again. A failed mix is lost.
// A pot that makes something is finished by the skill of whoever is best at it here, the player or
// a companion who lends a hand (`craft`), and both learn by it.

import "./shop.css";
import "./cooking.css";
import { HABITAT_NAMES, KIND_NAMES, SCARCITY_NAMES, SCARCITY_TINTS, TIME_NAMES, attributesOf } from "./attributes";
import { iconSvg } from "./icons";
import { esc, statLines } from "./itemtext";
import type { RecipeEntry } from "./journal";
import { CRAFT_SKILL, POT_MAX, POT_MIN, type Mode, craft, craftXp, isIngredient, keyText, lacking, mix, potFor, recipeKey } from "./recipes";
import { Hero, ITEMS, type Note, SKILLS, type SkillId } from "./rpg";
import type { People } from "./talk";

/** What the window needs from the game. */
export interface CookingHost {
  hero: Hero;
  people: People;
  note(n: Note): void;
  gainXp(n: number): void;
  /** Someone in the party by the player who is better at a skill than they are, to lend a hand. */
  helper(skill: SkillId): { name: string; level: number } | null;
  /** Practice at a skill, for the player and whoever lent a hand. */
  practise(skill: SkillId, amount: number): void;
  /** The bag changed (to save it). */
  changed(): void;
  /** The player shut the window (✕). */
  close(): void;
  /** Turns the book to an item's almanac entry, or a known recipe's (a key of
   *  Journal.recipes); Back there returns to the pot. */
  lookUp(id: string): void;
  lookUpRecipe(key: string): void;
}

/** XP for a new recipe found by guesswork. */
const FOUND_XP = 10;

/** An ingredient's attributes in a line (attributes.ts): its kind, colour, where and when it is
 *  found, how scarce, and whether it is no food: "berry · red · in the hedges · Scarce". */
export function attrsHtml(id: string): string {
  const a = attributesOf(id);
  if (!a) return "";
  const kind = a.kind ? KIND_NAMES[a.kind].one.replace(/^an? /, "") : "";
  const words = [kind, a.colour, ...(a.home ? [HABITAT_NAMES[a.home]] : []), ...a.times.map((t) => TIME_NAMES[t])].filter(Boolean)
    .map((w) => `<span class="sign">${esc(w)}</span>`);
  words.push(`<span class="sign" style="color:${SCARCITY_TINTS[a.scarcity]}">${SCARCITY_NAMES[a.scarcity]}</span>`);
  if (a.edible !== "edible") words.push(`<span class="sign bad">${a.edible === "poison" ? "poison" : "not food"}</span>`);
  return words.join(" · ");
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
  /** The item a recipe chosen from the list makes, to show what it does. */
  private chosen: string | null = null;
  private shown = "";
  /** The lists' scroll when something was looked up, to put back on return (a hidden page loses it). */
  private left: number[] | null = null;

  constructor(private readonly host: CookingHost) {
    const root = (this.root = document.createElement("div"));
    root.id = "cooking";
    root.className = "tradewin cooking";
    root.addEventListener("mousedown", (e) => e.preventDefault()); // keep keys with the game
    root.addEventListener("contextmenu", (e) => e.preventDefault());
    root.addEventListener("click", (e) => this.click(e));
    root.addEventListener("auxclick", (e) => {
      if (e.button === 2) this.lookUp(e);
    });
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
    this.touched();
    this.chosen = r.result ?? null;
    if ((key.startsWith("dish:") || key.startsWith("potion:")) && r.result) {
      const got = potFor(key, this.have(), r.items);
      this.hint = r.mode;
      if (got.items) this.pot = got.items;
      else this.said = { text: got.lack.length ? `You lack ${got.lack.join(", ")}.` : "What you carry would make something else first.", good: false };
      return;
    }
    const missing: string[] = [];
    for (const id of r.items) {
      if (this.spare(id) > 0) this.pot.push(id);
      else missing.push(ITEMS[id]?.name ?? id);
    }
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

  /** A right click: the almanac entry of an ingredient (in the list or the pot) or a recipe. */
  private lookUp(e: MouseEvent): void {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-add],[data-out],[data-recipe]");
    if (!el) return;
    this.left = this.scrolls();
    if (el.dataset.recipe) this.host.lookUpRecipe(el.dataset.recipe);
    else this.host.lookUp(el.dataset.add ?? this.pot[Number(el.dataset.out)]);
  }

  private scrolls(): number[] {
    return [...this.root.querySelectorAll<HTMLElement>(".list")].map((l) => l.scrollTop);
  }

  /** The pot changed: what was said, and any confirmation pending, no longer hold. */
  private touched(): void {
    this.said = null;
    this.confirm = null;
    this.hint = null;
    this.chosen = null;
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
    const out = mix(mode, this.pot);
    const used = [...this.pot];
    if (out.ok && !roomAfter(h, used, out.item, out.qty)) {
      this.said = { text: "There is no room in your bag for what it would make.", good: false };
      return;
    }
    takeFrom(h, used);
    const skill = CRAFT_SKILL[mode];
    if (!out.ok) {
      this.host.practise(skill, craftXp(null));
      j.tried(mode, used, null, out.why);
      this.said = { text: out.why, good: false };
    } else {
      const { level } = this.hand(mode);
      const made = craft(used, out, level, Math.random);
      h.add(made.item, made.qty);
      if (made.saved) h.add(made.saved, 1);
      this.host.practise(skill, craftXp(made));
      const before = j.recipes[out.key];
      const fresh = !before?.result;
      j.tried(mode, used, { key: out.key, item: made.item });
      const name = ITEMS[made.item].name;
      const luck = [
        made.better ? `${mode === "cook" ? "It came out uncommonly well" : "It came out stronger than it should"}.` : "",
        made.extra ? "There was enough for one more." : "",
        made.saved ? `You had ${ITEMS[made.saved].name} left over.` : "",
      ].filter(Boolean).map((s) => ` ${s}`).join("");
      this.said = { text: `${fresh ? "A new recipe! " : ""}You made ${made.qty > 1 ? `${made.qty} × ` : ""}${name}.${luck}`, good: true };
      if (!before) this.host.gainXp(FOUND_XP);
    }
    this.fit();
    this.host.changed();
    this.host.people.save();
  }

  /** Whose skill a pot is made with, and how much of it: the player's, or a better companion's. */
  private hand(mode: Mode): { name: string | null; level: number } {
    const skill = CRAFT_SKILL[mode];
    return this.host.helper(skill) ?? { name: null, level: this.host.hero.skill(skill) };
  }

  // ---------------------------------------------------------------- drawing

  /** Redraws the page when what it shows has changed. */
  update(): void {
    const narrow = this.root.clientWidth < 720;
    this.root.classList.toggle("narrow", narrow);
    const h = this.host.hero;
    const j = this.host.people.journal;
    const key = JSON.stringify([h.bag, this.pot, this.said, this.confirm, this.hint, this.chosen, j.version, narrow, this.hand("cook"), this.hand("brew")]);
    if (key === this.shown && !this.left) return;
    this.shown = key;
    const scrolls = this.left ?? this.scrolls();
    this.left = null;
    this.root.innerHTML = this.html();
    this.root.querySelectorAll<HTMLElement>(".list").forEach((l, i) => (l.scrollTop = scrolls[i] ?? 0));
  }

  private html(): string {
    return `
      <header>
        <div class="who"><b>Cooking</b><small>pot and kettle: dishes and potions</small></div>
        <span class="x" data-close="1" title="Close (Esc)">✕</span>
      </header>
      <div class="cols">
        <section><h3>Ingredients <small>click to put one in the pot · right-click: almanac</small></h3><div class="list">${this.ingredientsHtml()}</div></section>
        <section class="potcol">${this.potHtml()}</section>
        <section><h3>Recipes <small>click to fill the pot · right-click: almanac</small></h3><div class="list">${this.recipesHtml()}</div></section>
      </div>
      <footer><span class="dim">Cook for a dish (meat, fish, roots, leaves, fruit, nuts...) · Brew for a potion (what things are, and their colour, home and hours) · a mix that makes nothing is lost</span></footer>`;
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
        <div class="nm"><b>${esc(d.name)}</b><small>${attrsHtml(id)}</small></div>
      </div>`;
    }).join("");
  }

  private potHtml(): string {
    const j = this.host.people.journal;
    const squares = Array.from({ length: POT_MAX }, (_, i) => {
      const id = this.pot[i];
      if (!id) return `<div class="sq empty"></div>`;
      const d = ITEMS[id];
      return `<div class="sq" data-out="${i}" title="${esc(d.name)}: click to take it out, right-click for its almanac entry">${iconSvg(d.icon, d.tint)}</div>`;
    }).join("");
    const names = this.pot.map((id) => esc(ITEMS[id].name)).join(", ");
    const enough = this.pot.length >= POT_MIN;
    const was = (mode: Mode): RecipeEntry | undefined => {
      if (!enough) return undefined;
      const tried = j.recipes[recipeKey(mode, this.pot)];
      if (tried) return tried;
      // A recipe known by its pattern: this pot makes it, if it fits.
      const o = mix(mode, this.pot);
      return o.ok && j.recipes[o.key] ? { ...j.recipes[o.key], result: o.item } : undefined;
    };
    const button = (mode: Mode, label: string) => {
      const e = was(mode);
      const again = this.confirm === recipeKey(mode, this.pot);
      return `<div class="go${enough ? "" : " off"}${this.hint === mode ? " on" : ""}" data-make="${mode}">${again ? `${label} anyway` : label}</div>${this.handLine(mode)}${this.knownLine(e)}`;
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
      ${say}${this.effectsHtml()}`;
  }

  /** What the recipe chosen from the list makes, and what that does. */
  private effectsHtml(): string {
    const d = this.chosen ? ITEMS[this.chosen] : undefined;
    if (!d) return "";
    return `<div class="effects"><div class="ehead">${iconSvg(d.icon, d.tint)}<b>${esc(d.name)}</b></div>${statLines(d).join("")}</div>`;
  }

  /** Under a button: whose skill it is made with. */
  private handLine(mode: Mode): string {
    const { name, level } = this.hand(mode);
    const def = SKILLS[CRAFT_SKILL[mode]];
    return `<small class="${name ? "good" : "dim"}" title="${esc(`${name ? `${name} lends a hand. ` : ""}${def.effect(level)}`)}">${esc(name ? `${name}'s` : "Your")} ${def.name} ${level}</small>`;
  }

  /** Under a button: what that mix made before, if it was made or tried. */
  private knownLine(e: RecipeEntry | undefined): string {
    if (!e) return "";
    if (e.result) return `<small class="good">Makes ${esc(ITEMS[e.result].name)}</small>`;
    return `<small class="bad">Failed before${e.made > 1 ? ` (${e.made} times)` : ""}</small>`;
  }

  private recipesHtml(): string {
    const all = Object.entries(this.host.people.journal.recipes).filter(([, r]) => r.result && ITEMS[r.result]);
    if (!all.length) return `<p class="empty">You know no recipes yet. Try things, or ask folk who cook and brew.</p>`;
    const have = this.have();
    const row = ([key, r]: [string, RecipeEntry]) => {
      const d = ITEMS[r.result!];
      if (key.startsWith("dish:") || key.startsWith("potion:")) {
        const lack = lacking(key, have);
        return `<div class="row${lack.length ? " off" : ""}" data-recipe="${esc(key)}">
          <div class="ic">${iconSvg(d.icon, d.tint)}</div>
          <div class="nm"><b>${esc(d.name)}</b><small>${r.mode === "brew" ? "Brew" : "Cook"}: ${esc(keyText(key))}${lack.length ? ` · <span class="bad">lacking ${esc(lack.join(", "))}</span>` : ""}</small></div>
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
