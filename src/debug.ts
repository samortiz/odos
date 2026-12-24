// Development only: the give window (F8 on the dev server), any item, gear or coin straight into
// the player's bag, and any level of any skill, for trying things out; a company at work (F7, makeCompany); and what the
// ground is that the rocks go by (F2, drawGround). Never built into the game: main.ts and game.ts reach
// it only under import.meta.env.DEV.

import { type Vec2 } from "./iso";
import { HOME } from "./company/schedule";
import type { Staff } from "./company/staff";
import { BUILDINGS } from "./data/company";
import { iconSvg } from "./icons";
import { esc, kindName } from "./itemtext";
import { madeId, type MadeSpec, formsOf, vesselOf } from "./made";
import { BUFFS } from "./data/enchanting";
import { QUALITIES } from "./data/making";
import { CARATS, CUTS, type Cut, GEMS, type Gem, gemId } from "./data/minerals";
import { RICHNESS, ROCKS } from "./data/rocks";
import { SPELLS } from "./data/spells";
import { type Enchant, enchantName, givesOf } from "./enchantment";
import { PEOPLE } from "./people";
import { type Patch, patchAt, type Rocks } from "./rocks";
import { type Hero, ITEMS, MAX_SKILL, type Note, type SkillId, SKILLS, sortOf } from "./rpg";
import { makeStranger } from "./strangers";
import type { People } from "./talk";

export interface GiveHost {
  hero: Hero;
  note(n: Note): void;
  /** Called after the hero changed (items, coins or skills given). */
  changed(): void;
}

/** The coin buttons. */
const COINS = [10, 100, 1000, 10000];

export class GiveWindow {
  private readonly el: HTMLDivElement;
  private filter = "";
  private kind = "";
  private qty = 1;
  /** The thing being put together, to give as if it had been made. */
  private made: MadeSpec = { form: "long_sword", stuff: "iron", quality: "good", gems: [], enchantable: true };
  private stones = ["", ""];
  private magic = ["", ""];
  private strength = 100;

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
      <details class="made"${this.making ? " open" : ""}><summary style="cursor:pointer">Something made</summary><div class="made-of"></div></details>
      <details class="skills"${this.skilling ? " open" : ""}><summary style="cursor:pointer">Skills</summary><div class="skill-list"></div></details>
      <div class="list" style="overflow-y:auto;flex:1"></div>`;
    const skills = this.el.querySelector<HTMLDetailsElement>("details.skills")!;
    skills.addEventListener("toggle", () => {
      this.skilling = skills.open;
      if (skills.open) this.skills();  // as they are now: practice moves them on
    });
    this.skills();
    const made = this.el.querySelector<HTMLDetailsElement>("details.made")!;
    made.addEventListener("toggle", () => (this.making = made.open));
    this.makings();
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

  private making = false;
  private skilling = false;

  /** Every skill's level, to set: one nobody has taught yet is at 0, and any level teaches it. */
  private skills(): void {
    const box = this.el.querySelector<HTMLDivElement>(".skill-list")!;
    const { hero } = this.host;
    const ids = Object.keys(SKILLS) as SkillId[];
    // (Only a trade can be not known: rpg.ts, freshSkills.)
    const least = (id: SkillId) => (SKILLS[id].taughtBy ? 0 : 1);
    const set = (id: SkillId, level: number) => {
      hero.skills[id] = { level: Math.max(least(id), Math.min(MAX_SKILL, Math.floor(level) || 0)), xp: 0 };
    };
    const groups = [...new Set(ids.map((id) => SKILLS[id].group))];
    box.innerHTML = `<div style="max-height:40vh;overflow-y:auto;padding:4px 0">
      <div>All: ${[0, 1, 10, 20, MAX_SKILL].filter((n, i, l) => n <= MAX_SKILL && l.indexOf(n) === i).map((n) => `<button data-all="${n}">${n || "untaught"}</button>`).join(" ")}</div>
      ${groups.map((g) => `<div style="opacity:0.6;margin-top:4px">${g}</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:2px 10px">
        ${ids.filter((id) => SKILLS[id].group === g).map((id) => `<label style="display:flex;justify-content:space-between">${esc(SKILLS[id].name)}
          <input data-skill="${id}" type="number" min="${least(id)}" max="${MAX_SKILL}" value="${hero.skills[id].level}" style="width:48px"></label>`).join("")}</div>`).join("")}</div>`;
    box.querySelectorAll<HTMLInputElement>("[data-skill]").forEach((el) => el.addEventListener("change", () => {
      const id = el.dataset.skill as SkillId;
      set(id, +el.value);
      el.value = String(hero.skills[id].level);
      this.host.changed();
      this.host.note({ text: `${SKILLS[id].name} ${hero.skills[id].level}` });
    }));
    box.querySelectorAll<HTMLButtonElement>("[data-all]").forEach((b) => b.addEventListener("click", () => {
      for (const id of ids) set(id, +b.dataset.all!);
      this.host.changed();
      this.host.note({ text: +b.dataset.all! ? `Every skill ${b.dataset.all}` : "Every trade untaught, every other skill 1" });
      this.skills();
    }));
  }

  /** The pickers of a made thing: what cannot go together is left out. */
  private makings(): void {
    const box = this.el.querySelector<HTMLDivElement>(".made-of")!;
    const forms = { ...formsOf("smithing"), ...formsOf("bowyery") };
    const m = this.made;
    const form = forms[m.form];
    if (!form.stuffs.includes(m.stuff)) m.stuff = form.stuffs[0];
    const vessel = vesselOf(m.form);
    const magics = [...Object.keys(BUFFS), ...Object.keys(SPELLS)].filter((id) => givesOf({ id, strength: 100 }, vessel));
    this.magic = this.magic.map((id) => (magics.includes(id) ? id : ""));
    const pick = (name: string, now: string, list: [string, string][]) =>
      `<select data-made="${name}" style="max-width:170px">${list.map(([id, text]) => `<option value="${id}"${id === now ? " selected" : ""}>${esc(text)}</option>`).join("")}</select>`;
    const cuts = (Object.keys(GEMS) as Gem[]).flatMap((g) => CARATS.flatMap((c) => (Object.keys(CUTS) as Cut[]).map((k) => gemId(g, c, k))));
    const stones = [["", "no stone"], ...cuts.map((id) => [id, ITEMS[id].name])] as [string, string][];
    const spells = [["", "no magic"], ...magics.map((id) => [id, enchantName(id)])] as [string, string][];
    box.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:4px;padding:4px 0">
      ${pick("form", m.form, Object.entries(forms).filter(([, f]) => !f.batch).map(([id, f]) => [id, f.name]))}
      ${pick("stuff", m.stuff, form.stuffs.map((s) => [s, s]))}
      ${pick("quality", m.quality, Object.keys(QUALITIES).map((q) => [q, q]))}
      ${Array.from({ length: Math.min(2, form.gems) }, (_, i) => pick(`stone${i}`, this.stones[i], stones)).join("")}
      ${pick("magic0", this.magic[0], spells)}${pick("magic1", this.magic[1], spells)}
      ${pick("strength", String(this.strength), [["60", "faint"], ["100", "as it should be"], ["125", "strongest"]])}
      <button data-make>Give it</button></div>`;
    box.querySelectorAll<HTMLSelectElement>("[data-made]").forEach((s) => s.addEventListener("change", () => {
      const what = s.dataset.made!;
      if (what === "form") m.form = s.value;
      else if (what === "stuff") m.stuff = s.value;
      else if (what === "quality") m.quality = s.value as MadeSpec["quality"];
      else if (what === "strength") this.strength = +s.value;
      else (what.startsWith("stone") ? this.stones : this.magic)[+what.slice(-1)] = s.value;
      this.makings();
    }));
    box.querySelector("[data-make]")!.addEventListener("click", () => {
      const magic: Enchant[] = [...new Set(this.magic.filter(Boolean))].map((id) => ({ id, strength: this.strength }));
      const id = madeId({ ...m, gems: this.stones.slice(0, form.gems).filter(Boolean), enchantable: !magic.length, ...(magic.length ? { magic } : {}) });
      const got = this.host.hero.add(id, this.qty);
      this.host.changed();
      this.host.note({ text: got ? `+${got} ${ITEMS[id].name}` : "The bag is full" });
    });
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

/** F2: the patches the rocks go by, round the player: each one's ground tinted by how rich it is, with the kind of rock it is
 *  mostly of and that of its vein, and a name over every rock (`names`: the props in sight, drawn in a second pass over everything). */
export function drawGround(ctx: CanvasRenderingContext2D, rocks: Rocks, map: string, clock: number, at: Vec2, to: (x: number, y: number) => Vec2,
  names?: { pos: Vec2; rock?: { kind: string } }[]): void {
  const TINTS = ["rgba(130,130,150,0.22)", "rgba(90,190,110,0.25)", "rgba(240,190,50,0.32)"];
  const near = new Map<string, Patch>();
  const STEP = 2;
  const REACH = 40;
  const x0 = Math.floor((at.x - REACH) / STEP) * STEP;
  const y0 = Math.floor((at.y - REACH) / STEP) * STEP;
  for (let x = x0; x < at.x + REACH; x += STEP) for (let y = y0; y < at.y + REACH; y += STEP) {
    const p = patchAt(map, x + STEP / 2, y + STEP / 2);
    near.set(`${p.cx},${p.cy}`, p);
    if (names) continue;
    const corners = [to(x, y), to(x + STEP, y), to(x + STEP, y + STEP), to(x, y + STEP)];
    ctx.fillStyle = TINTS[rocks.describe(map, p, clock).rich];
    ctx.beginPath();
    corners.forEach((c, i) => (i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y)));
    ctx.fill();
    const edge = (a: Vec2, b: Vec2, q: Patch) => {
      if (q.cx === p.cx && q.cy === p.cy) return;
      ctx.strokeStyle = "rgba(255,255,255,0.7)";
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    };
    edge(corners[1], corners[2], patchAt(map, x + STEP * 1.5, y + STEP / 2));
    edge(corners[2], corners[3], patchAt(map, x + STEP / 2, y + STEP * 1.5));
  }
  if (!names) return;
  ctx.font = "13px monospace";
  ctx.textAlign = "center";
  const say = (text: string, p: Vec2, colour: string) => {
    ctx.fillStyle = "rgba(0,0,0,0.7)";
    const w = ctx.measureText(text).width + 8;
    ctx.fillRect(p.x - w / 2, p.y - 12, w, 16);
    ctx.fillStyle = colour;
    ctx.fillText(text, p.x, p.y);
  };
  for (const { pos, rock } of names) if (rock) say(ROCKS[rock.kind].name, to(pos.x, pos.y), "#e8dcc0");
  for (const p of near.values()) {
    const d = rocks.describe(map, p, clock);
    say(`${RICHNESS[d.rich].name}: ${ROCKS[d.own].name}${d.vein ? `, vein of ${ROCKS[d.vein].name}` : ""}`, to(p.x, p.y), "#ffd34a");
  }
  ctx.textAlign = "start";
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
