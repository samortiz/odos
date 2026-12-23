// The window of what the player has set up to work at (ITEMS' `fixture`), opened by clicking it: one frame for
// every craft, each craft a page of its own (furnacepage.ts, gempage.ts, makepage.ts, enchantpage.ts). What there is to work with, out of the bag and the
// building's store, is on the left; the work in the middle; what it comes to on the right. Paused while open,
// as the desk is. Without the skill it says who teaches it.

import "./shop.css";
import "./workshop.css";
import { BUILDINGS } from "./data/company";
import { EnchantPage } from "./enchantpage";
import type { Craft } from "./enchantment";
import { FurnacePage } from "./furnacepage";
import { esc } from "./itemtext";
import { GemPage } from "./gempage";
import { type Plan, formOf } from "./made";
import { MakePage, hasAll, makeOne, toolInHand } from "./makepage";
import type { Prop } from "./props";
import { type Hero, ITEMS, type Note, SKILLS, type SkillId } from "./rpg";
import type { People } from "./talk";

/** What the window needs from the game. */
export interface WorkshopHost {
  hero: Hero;
  people: People;
  /** Puts things in the bag, telling the player; false if they did not all fit. */
  take(id: string, n: number, source: string): boolean;
  practise(skill: SkillId, amount: number): void;
  /** Practice in a school of magic, or in Stealth, for so many ranks of it worked with. */
  study(craft: Craft, ranks: number): void;
  /** The bag, purse, store or a furnace changed (to save them). */
  changed(): void;
  /** Starts moving it, or takes it down into the bag; or says why not. */
  move(): Note | null;
  takeDown(): Note | null;
  /** Shuts the window, and sets to work at it in the world: once, or (`again`) until something runs out. */
  work(prop: Prop, plan: Plan, again: boolean): void;
  close(): void;
}

/** What a craft's page is given of the bench it is at. */
export interface Bench {
  /** The fixture's id (Chests.fixtures). */
  id: string;
  hero: Hero;
  people: People;
  level: number;
  /** How many of a thing there are, in the bag and the store. */
  have(item: string): number;
  /** Everything there is, by item. */
  all(): Record<string, number>;
  /** Takes things out of the bag, then the store. */
  use(goods: Record<string, number>): void;
  /** Puts things in the bag, as many as fit, or in the store; how many went. */
  give(item: string, n: number, store: boolean): number;
  practise(amount: number): void;
  /** Practice in a school (WorkshopHost.study). */
  study(craft: Craft, ranks: number): void;
  changed(): void;
  /** Sets to work in the world (WorkshopHost.work). */
  work(plan: Plan, again: boolean): void;
}

/** A craft's page: three columns, and what a click on something in them does. */
export interface CraftPage {
  /** Opened at a bench: starts afresh. */
  enter(): void;
  html(b: Bench): string;
  /** A click on an element with `data-do` (and `data-on`, `data-n`). `all`: with Shift. Returns a line to say. */
  act(b: Bench, what: string, on: string, all: boolean): Said | null;
  /** Work that goes on while the window is open: `dt` seconds more of it. Returns a line to say when something is done. */
  tick?(b: Bench, dt: number): Said | null;
}
export interface Said {
  text: string;
  good: boolean;
}

export class Workshop {
  private readonly root: HTMLElement;
  /** What the player is working at, while it is open, and the building it is in. */
  at: Prop | null = null;
  private building = "";
  private said: Said | null = null;
  private readonly pages: Partial<Record<SkillId, CraftPage>> = { smelting: new FurnacePage(), gemcutting: new GemPage(), smithing: new MakePage("smithing"), bowyery: new MakePage("bowyery"), enchanting: new EnchantPage() };

  constructor(private readonly host: WorkshopHost) {
    const root = (this.root = document.createElement("div"));
    root.className = "tradewin workshop";
    root.style.display = "none";
    document.body.append(root);
    root.addEventListener("mousedown", (e) => e.preventDefault()); // keep keys with the game
    root.addEventListener("contextmenu", (e) => e.preventDefault());
    root.addEventListener("click", (e) => this.click(e));
  }

  get open(): boolean {
    return this.at !== null;
  }

  /** Opens it at something set up; `said`: back from work there, with what came of it. */
  show(prop: Prop, building: string, said: Said | null = null): void {
    this.at = prop;
    this.building = building;
    this.said = said;
    if (!said) this.page?.enter();
    this.root.style.display = "";
    this.draw();
  }

  hide(): void {
    this.at = null;
    this.root.style.display = "none";
  }

  /** Every frame while it is open: goes on with the work, and keeps to the game view. */
  update(canvas: HTMLCanvasElement, dt: number): void {
    const said = this.host.hero.knows(this.craft) ? this.page?.tick?.(this.bench, dt) : null;
    if (said) {
      this.said = said;
      this.draw();
    }
    const r = canvas.getBoundingClientRect();
    const w = Math.min(980, r.width - 24);
    Object.assign(this.root.style, { left: `${r.left + r.width / 2}px`, top: `${r.top + r.height / 2}px`, width: `${w}px`, height: `${Math.min(620, r.height - 24)}px` });
    this.root.classList.toggle("narrow", w < 760);
  }

  private get craft(): SkillId {
    return ITEMS[this.at!.fixture!].fixture!.craft;
  }

  private get page(): CraftPage | undefined {
    return this.pages[this.craft];
  }

  /** One try at a plan, at the end of the work in the world. `more`: there is what it takes for another. */
  finish(prop: Prop, building: string, plan: Plan): { said: Said; more: boolean } {
    const b = this.benchAt(prop, building);
    const said = makeOne(b, plan);
    return { said, more: hasAll(this.benchAt(prop, building), plan) };
  }

  /** Can work at a plan go on (the tool in hand)? */
  canWork(prop: Prop, building: string, plan: Plan): boolean {
    return toolInHand(this.benchAt(prop, building), formOf(plan.form)!.craft);
  }

  private get bench(): Bench {
    return this.benchAt(this.at!, this.building);
  }

  private benchAt(prop: Prop, building: string): Bench {
    const { hero, people } = this.host;
    const { craft } = ITEMS[prop.fixture!].fixture!;
    const store = () => people.company.goods([building]);
    return {
      id: prop.id!, hero, people, level: hero.skill(craft),
      have: (item) => hero.count(item) + (store()[item] ?? 0),
      all: () => {
        const all = store();
        for (const st of hero.bag) if (st) all[st.id] = (all[st.id] ?? 0) + st.qty;
        return all;
      },
      use: (goods) => {
        for (const [item, n] of Object.entries(goods)) {
          const left = n - hero.remove(item, n);
          if (left > 0) people.company.take(building, item, left);
        }
      },
      give: (item, n, toStore) => {
        if (toStore) {
          people.company.put(building, item, n);
          people.journal.item(item);
          return n;
        }
        // Arrows go to squares of their own, not the bag's.
        const held = () => hero.count(item) + hero.arrows.reduce((sum, st) => sum + (st?.id === item ? st.qty : 0), 0);
        const had = held();
        this.host.take(item, n, SKILLS[craft].name);
        return held() - had;
      },
      practise: (amount) => this.host.practise(craft, amount),
      study: (school, ranks) => this.host.study(school, ranks),
      changed: () => this.host.changed(),
      work: (plan, again) => this.host.work(prop, plan, again),
    };
  }

  private click(e: MouseEvent): void {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-do]");
    if (!el || el.classList.contains("off") || !this.at) return;
    const { do: what, on } = el.dataset;
    if (what === "close") return this.host.close();
    if (what === "move" || what === "down") {
      const why = what === "move" ? this.host.move() : this.host.takeDown();
      if (!why) return;
      this.said = { text: why.text, good: false };
    } else this.said = this.page?.act(this.bench, what!, on ?? "", e.shiftKey) ?? null;
    // (Setting to work shuts it.)
    if (this.at) this.draw();
  }

  private draw(): void {
    const lists = [...this.root.querySelectorAll<HTMLElement>(".list")].map((l) => l.scrollTop);
    const { name } = ITEMS[this.at!.fixture!];
    const skill = SKILLS[this.craft];
    const known = this.host.hero.knows(this.craft);
    const body = known && this.page ? this.page.html(this.bench)
      : `<div class="untaught"><p>You don't know how to work it. ${esc(skill.name)} is taught by:</p><ul>${(skill.taughtBy ?? "").split("; ").map((w) => `<li>${esc(w)}</li>`).join("")}</ul></div>`;
    this.root.innerHTML = `
      <header>
        <div class="who"><b>${esc(name)}</b><small>${esc(BUILDINGS[this.building].name)}${known ? ` · ${esc(skill.name)} ${this.host.hero.skill(this.craft)}` : ""}</small></div>
        <span class="tools"><a data-do="move">Move it</a><a data-do="down">Take it down</a></span>
        <span class="x" data-do="close" title="Close (Esc)">✕</span>
      </header>
      ${body}
      <footer>${this.said ? `<span class="${this.said.good ? "good" : "bad"}">${esc(this.said.text)}</span>` : `<span class="dim">Uses what is in your bag, then what is in the store here</span>`}</footer>`;
    this.root.querySelectorAll<HTMLElement>(".list").forEach((l, i) => (l.scrollTop = lists[i] ?? 0));
  }
}
