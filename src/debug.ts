// Development only: the give window (F8 on the dev server), any item, gear or coin straight into
// the player's bag, for trying things out; and a company at work (F7, makeCompany). Never built into the game: main.ts and game.ts reach
// it only under import.meta.env.DEV.

import { HOME } from "./company/schedule";
import type { Staff } from "./company/staff";
import { BUILDINGS } from "./data/company";
import { iconSvg } from "./icons";
import { esc, kindName } from "./itemtext";
import { PEOPLE } from "./people";
import { type Hero, ITEMS, type Note, sortOf } from "./rpg";
import { makeStranger } from "./strangers";
import type { People } from "./talk";

export interface GiveHost {
  hero: Hero;
  note(n: Note): void;
  /** Called after the hero changed (items or coins given). */
  changed(): void;
}

/** The coin buttons. */
const COINS = [10, 100, 1000, 10000];

export class GiveWindow {
  private readonly el: HTMLDivElement;
  private filter = "";
  private kind = "";
  private qty = 1;

  constructor(private readonly host: GiveHost) {
    this.el = document.createElement("div");
    this.el.className = "give-window";
    Object.assign(this.el.style, {
      position: "fixed", top: "40px", right: "20px", width: "380px", maxHeight: "80vh", display: "none",
      flexDirection: "column", gap: "6px", padding: "10px", background: "rgba(24,20,16,0.95)", color: "#f0e6cc",
      border: "1px solid #8a7a5a", borderRadius: "6px", font: "13px monospace", zIndex: "60",
    } as Partial<CSSStyleDeclaration>);
    document.body.appendChild(this.el);
    // Keep clicks and the wheel off the game underneath.
    for (const ev of ["mousedown", "mouseup", "click", "wheel", "contextmenu"]) this.el.addEventListener(ev, (e) => e.stopPropagation());
  }

  get open(): boolean {
    return this.el.style.display !== "none";
  }

  toggle(): void {
    if (this.open) this.el.style.display = "none";
    else {
      this.el.style.display = "flex";
      this.render();
      this.el.querySelector<HTMLInputElement>("input.find")?.focus();
    }
  }

  private render(): void {
    const kinds = [...new Set(Object.values(ITEMS).map((d) => kindName(d)))].sort();
    this.el.innerHTML = `
      <div style="display:flex;justify-content:space-between"><b>Give (development)</b><span style="cursor:pointer" data-close>✕</span></div>
      <div>Coins: ${COINS.map((c) => `<button data-coins="${c}">+${c}</button>`).join(" ")}</div>
      <div style="display:flex;gap:4px">
        <input class="find" placeholder="Search items" value="${esc(this.filter)}" style="flex:1">
        <select class="kind"><option value="">Any kind</option>${kinds.map((k) => `<option${k === this.kind ? " selected" : ""}>${esc(k)}</option>`).join("")}</select>
        <input class="qty" type="number" min="1" value="${this.qty}" style="width:48px" title="How many">
      </div>
      <div class="list" style="overflow-y:auto;flex:1"></div>`;
    this.el.querySelector("[data-close]")!.addEventListener("click", () => this.toggle());
    this.el.querySelectorAll<HTMLButtonElement>("[data-coins]").forEach((b) => b.addEventListener("click", () => {
      this.host.hero.coins += +b.dataset.coins!;
      this.host.changed();
      this.host.note({ text: `+${b.dataset.coins}c` });
    }));
    const find = this.el.querySelector<HTMLInputElement>("input.find")!;
    find.addEventListener("input", () => {
      this.filter = find.value;
      this.list();
    });
    const kind = this.el.querySelector<HTMLSelectElement>("select.kind")!;
    kind.addEventListener("change", () => {
      this.kind = kind.value;
      this.list();
    });
    const qty = this.el.querySelector<HTMLInputElement>("input.qty")!;
    qty.addEventListener("input", () => (this.qty = Math.max(1, Math.floor(+qty.value) || 1)));
    this.list();
  }

  /** The items matching the search and kind; a click gives `qty` of one. */
  private list(): void {
    const box = this.el.querySelector<HTMLDivElement>(".list")!;
    const f = this.filter.trim().toLowerCase();
    const ids = Object.keys(ITEMS).filter((id) => {
      const d = ITEMS[id];
      return (!this.kind || kindName(d) === this.kind) && (!f || d.name.toLowerCase().includes(f) || id.includes(f) || sortOf(d).includes(f));
    }).slice(0, 300);
    box.innerHTML = ids.map((id) => {
      const d = ITEMS[id];
      return `<div data-give="${id}" style="display:flex;align-items:center;gap:6px;cursor:pointer;padding:1px 2px" title="${esc(id)}">
        <span style="width:22px;height:22px;display:inline-block">${iconSvg(d.icon, d.tint)}</span>
        <span style="flex:1">${esc(d.name)}</span><span style="opacity:0.6">${esc(kindName(d))}</span></div>`;
    }).join("");
    box.querySelectorAll<HTMLDivElement>("[data-give]").forEach((row) => {
      row.addEventListener("mouseenter", () => (row.style.background = "rgba(255,255,255,0.08)"));
      row.addEventListener("mouseleave", () => (row.style.background = ""));
      row.addEventListener("click", () => {
        const id = row.dataset.give!;
        const got = this.host.hero.add(id, this.qty);
        this.host.changed();
        this.host.note({ text: got ? `+${got} ${ITEMS[id].name}` : "The bag is full" });
      });
    });
  }
}

/** F7: buildings in Millbrook and Ashford, people with the gear for their work, goods and money in
 *  the store, and a schedule that they keep together: root-gathering at Grey Lake. Says what it did. */
export function makeCompany(people: People, staff: Staff, rng: () => number): string {
  const { company } = people;
  const home = "mill_weighhouse";
  for (const id of [home, "ash_lodge"]) {
    if (company.owns(id)) continue;
    company.buy(id, people.clock);
    people.world.push(BUILDINGS[id].flag);
    company.till(id, 2000);
  }
  for (const [item, n] of [["fishing_rod", 2], ["felling_axe", 2], ["skinning_knife", 2], ["loaf_of_bread", 20]] as const) company.put(home, item, n);
  const callings = ["forager", "brewer", "fisher", "pedlar", "woodcutter", "cook"] as const;
  for (let i = 0; company.bunk(home); i++) {
    const s = makeStranger(rng, { calling: callings[i % callings.length], rank: "able", taken: Object.values(people.strangers), keeperName: (id) => PEOPLE[id].name });
    people.strangers[s.id] = s;
    staff.hire(s.id, home);
    if (s.calling === "fisher") staff.fitting(s.id).give("fishing_rod");
  }
  if (company.staff(home).some((e) => e.plan)) return "Your company is fully staffed";
  const lake = { map: "vale_01", at: [30, 60] as [number, number], name: "the shore of Grey Lake" };
  const plan = company.addPlan([[
    { do: "go", to: lake, from: 6 },
    { do: "forage", at: lake, range: 20, from: 7, until: 11, only: ["kind:root"] },
    { do: "dropoff", at: HOME, goods: "found" },
    { do: "rest", at: HOME },
  ]], "Roots at Grey Lake");
  for (const e of company.staff(home)) company.setPlan(e.id, plan.id, people.clock);
  return "You have a company at work, from the Old Weighhouse";
}
