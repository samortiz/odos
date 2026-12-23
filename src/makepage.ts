// The page of the anvil and of the bowyer's bench in the workshop window (workshop.ts): what can be made, of what, with which gems,
// and how it would come out. The making itself is done in the world, hammer or drawknife in hand (Trades, kind "make"):
// the window shuts for it, and opens again with what came of it. The rules are in making.ts.

import { iconSvg } from "./icons";
import { compareHtml, esc, statLines, statSummary } from "./itemtext";
import { QUALITIES } from "./data/making";
import { CUT_IDS, type MakingCraft, type Plan, type Quality, formOf, formsOf, hardness, madeId, needsOf, stuffOf } from "./made";
import { comesApart, make, makeChance, makeSecs, qualityShares, takeApart } from "./making";
import { ITEMS, coinText } from "./rpg";
import type { Bench, CraftPage, Said } from "./workshop";

const pct = (n: number) => `${Math.round(n * 100)}%`;

const WORDS = {
  smithing: { verb: "Forge", tool: "hammer", need: "Take a smith's hammer in your hand", lost: "It cracked under the hammer" },
  bowyery: { verb: "Make", tool: "drawknife", need: "Take a drawknife in your hand", lost: "The wood split" },
} as const;

/** What a plan would make, come out as well as `quality`. */
const itemOf = (plan: Plan, quality: Quality = "good") => formOf(plan.form)!.batch?.item ?? madeId({ ...plan, quality, enchantable: true });

/** Is there all it needs, gems and all? */
export function hasAll(b: Bench, plan: Plan): boolean {
  const all = { ...needsOf(plan) };
  for (const g of plan.gems) all[g] = (all[g] ?? 0) + 1;
  return Object.entries(all).every(([id, n]) => b.have(id) >= n);
}

/** Is the craft's tool in the player's hand? */
export const toolInHand = (b: Bench, craft: MakingCraft) => ITEMS[b.hero.worn.main ?? ""]?.tool === WORDS[craft].tool;

/** One try at a plan, out of the bag and the store and back into them. */
export function makeOne(b: Bench, plan: Plan): Said {
  const { craft } = formOf(plan.form)!;
  const got = make(plan, b.level, Math.random);
  b.use(got.spent);
  let where = "";
  if (got.item && got.qty) {
    const fit = b.give(got.item, got.qty, false);
    if (fit < got.qty) {
      b.give(got.item, got.qty - fit, true);
      where = ", in the store";
    }
  }
  b.practise(got.xp);
  b.changed();
  const name = got.item && ITEMS[got.item].name;
  if (got.made) return { text: `${got.qty > 1 ? `${got.qty} ` : ""}${name}${where}`, good: true };
  const broken = got.broken.length ? `, and broke ${got.broken.map((g) => ITEMS[g].name).join(" and ")}` : "";
  return { text: `${WORDS[craft].lost}${broken}${got.qty ? `. You saved ${got.qty} ${name}${where}` : ""}`, good: false };
}

export class MakePage implements CraftPage {
  private form = "";
  private stuff = "";
  private gems: string[] = [];
  /** A thing chosen to be taken apart, by item. */
  private apart: string | null = null;

  constructor(private readonly craft: MakingCraft) {}

  enter(): void {
    this.gems = [];
    this.apart = null;
  }

  private get plan(): Plan {
    return { form: this.form, stuff: this.stuff, gems: this.gems };
  }

  html(b: Bench): string {
    const forms = formsOf(this.craft);
    if (!forms[this.form]) this.choose(Object.keys(forms)[0]);
    // Gems used up, or put away, since they were chosen.
    const left = new Map<string, number>();
    this.gems = this.gems.filter((g) => {
      const n = left.get(g) ?? b.have(g);
      left.set(g, n - 1);
      return n > 0;
    });
    if (this.apart && !b.have(this.apart)) this.apart = null;
    let group = "";
    const rows = Object.entries(forms).map(([id, f]) => {
      const head = f.group === group ? "" : `<h3>${esc((group = f.group))}</h3>`;
      const stuff = f.stuffs.includes(this.stuff) ? this.stuff : f.stuffs[0];
      const plan = { form: id, stuff, gems: [] };
      const def = ITEMS[itemOf(plan)];
      return `${head}<div class="row${id === this.form && !this.apart ? " on" : ""}" data-do="form" data-on="${id}">
        <div class="ic">${iconSvg(def.icon, def.tint)}</div>
        <div class="nm"><b>${esc(f.name)}</b><small>${[statSummary(def), `${pct(makeChance(plan, b.level))} to make it`].filter(Boolean).join(" · ")}</small></div></div>`;
    }).join("");
    const own = Object.keys(b.all()).filter(comesApart);
    const apart = own.length ? `<h3>Take apart</h3>${own.map((id) => `<div class="row${id === this.apart ? " on" : ""}" data-do="apart" data-on="${esc(id)}">
        <div class="ic">${iconSvg(ITEMS[id].icon, ITEMS[id].tint)}${b.have(id) > 1 ? `<span class="qty">${b.have(id)}</span>` : ""}</div>
        <div class="nm"><b>${esc(ITEMS[id].name)}</b><small>${statSummary(ITEMS[id])}</small></div></div>`).join("")}` : "";
    return `<div class="cols">
        <section><div class="list">${rows}${apart}</div></section>
        ${this.apart ? this.apartHtml(this.apart) : `<section><div class="list">${this.partsHtml(b)}</div></section><section class="result">${this.oddsHtml(b)}</section>`}
      </div>`;
  }

  private partsHtml(b: Bench): string {
    const f = formOf(this.form)!;
    const chips = f.stuffs.length > 1 ? `<h3>${f.ingots ? "Metal" : "String"}</h3><div class="chips">${f.stuffs.map((s) => `<span class="${s === this.stuff ? "on" : ""}" data-do="stuff" data-on="${s}">${esc(stuffOf(s)!.name)}</span>`).join("")}</div>` : "";
    const needs = Object.entries(needsOf(this.plan)).map(([id, n]) => {
      const have = b.have(id);
      return `<div class="row still"><div class="ic">${iconSvg(ITEMS[id].icon, ITEMS[id].tint)}<span class="qty">${n}</span></div>
        <div class="nm"><b>${esc(ITEMS[id].name)}</b><small class="${have < n ? "warn" : ""}">${have < n ? `needs ${n}, and you have ${have || "none"}` : `${n} of your ${have}`}</small></div></div>`;
    }).join("");
    if (!f.gems) return `${chips}<h3>It takes</h3>${needs}`;
    const gem = (id: string, what: string, n: string) => `<div class="row" data-do="${what}" data-on="${id}"><div class="ic">${iconSvg(ITEMS[id].icon, ITEMS[id].tint)}<span class="qty">${n}</span></div>
        <div class="nm"><b>${esc(ITEMS[id].name)}</b><small>worth ${coinText(ITEMS[id].value)}${what === "unset" ? " · click to leave it out" : ""}</small></div></div>`;
    const full = this.gems.length >= f.gems;
    const spare = full ? [] : CUT_IDS.map((id) => [id, b.have(id) - this.gems.filter((g) => g === id).length] as const).filter(([, n]) => n > 0).sort(([p], [q]) => ITEMS[q].value - ITEMS[p].value);
    return `${chips}<h3>It takes</h3>${needs}
      <h3>Gems: ${this.gems.length} of ${f.gems}</h3>${this.gems.map((g) => gem(g, "unset", "")).join("")}
      ${full ? "" : `<p class="dim">${spare.length ? "Click one to set it:" : "Only cut gems can be set, and there are none here."}</p>`}${spare.map(([id, n]) => gem(id, "set", String(n))).join("")}`;
  }

  private oddsHtml(b: Bench): string {
    const plan = this.plan;
    const f = formOf(plan.form)!;
    const def = ITEMS[itemOf(plan)];
    const { verb, need } = WORDS[this.craft];
    const chance = makeChance(plan, b.level);
    const shares = qualityShares(chance);
    const worth = (q: Quality) => ITEMS[itemOf(plan, q)].value;
    const quality = f.batch ? "" : `<p class="dim">If it is made:</p>${(Object.keys(QUALITIES) as Quality[]).filter((q) => shares[q] > 0).map((q) => {
      const d = ITEMS[itemOf(plan, q)];
      return `<p><span class="dim">${QUALITIES[q].name}</span> ${pct(shares[q])}${statSummary(d) ? ` · ${statSummary(d)}` : ""} · ${coinText(worth(q))}</p>`;
    }).join("")}`;
    const ready = hasAll(b, plan);
    const twice = ready && !plan.gems.length && Object.entries(needsOf(plan)).every(([id, n]) => b.have(id) >= 2 * n);
    return `<h3>${f.batch ? `${f.batch.qty} ` : ""}${esc(def.name)}</h3>
      ${statLines(def).join("")}${compareHtml(b.hero, def)}
      <p class="chance"><b>${pct(chance)}</b> to make it</p>
      ${quality}${f.batch ? `<p><span class="dim">Worth</span> ${coinText(def.value * f.batch.qty)}</p>` : ""}
      <p><span class="dim">Difficulty</span> ${hardness(plan)} <span class="dim">· takes</span> ${Math.round(makeSecs(plan, b.level))} seconds</p>
      <p class="warn">Spoiled, some of the ${this.craft === "smithing" ? "metal" : "wood"} is lost${plan.gems.length ? ", and a gem may break" : ""}.</p>
      ${toolInHand(b, this.craft) ? "" : `<p class="warn">${need}.</p>`}
      <div class="btns"><div class="go${ready ? "" : " off"}" data-do="make">${verb} ${f.batch ? "them" : "it"}</div>${twice ? `<div class="go" data-do="more">Keep at it</div>` : ""}</div>`;
  }

  private apartHtml(id: string): string {
    const back = Object.entries(takeApart(id)).map(([item, n]) => `<div class="row still"><div class="ic">${iconSvg(ITEMS[item].icon, ITEMS[item].tint)}<span class="qty">${n}</span></div>
        <div class="nm"><b>${esc(ITEMS[item].name)}</b></div></div>`).join("");
    return `<section><h3>What comes back</h3><div class="list">${back}</div></section>
      <section class="result"><h3>${esc(ITEMS[id].name)}</h3>${statLines(ITEMS[id]).join("")}
        <p class="dim">Every gem comes out whole, with most of the metal and one piece of the wood.</p>
        <div class="btns"><div class="go" data-do="split">Take it apart</div></div></section>`;
  }

  private choose(form: string): void {
    this.form = form;
    const f = formOf(form)!;
    if (!f.stuffs.includes(this.stuff)) this.stuff = f.stuffs.includes("iron") ? "iron" : f.stuffs[0];
    this.gems = this.gems.slice(0, f.gems);
  }

  act(b: Bench, what: string, on: string): Said | null {
    const f = formOf(this.form);
    if (what === "form" && formsOf(this.craft)[on]) {
      this.apart = null;
      this.choose(on);
    } else if (what === "stuff" && f?.stuffs.includes(on)) this.stuff = on;
    else if (what === "set" && f && this.gems.length < f.gems) this.gems.push(on);
    else if (what === "unset" && this.gems.includes(on)) this.gems.splice(this.gems.indexOf(on), 1);
    else if (what === "apart" && comesApart(on)) this.apart = on;
    else if (what === "split" && this.apart && b.have(this.apart)) {
      const id = this.apart;
      b.use({ [id]: 1 });
      for (const [item, n] of Object.entries(takeApart(id))) {
        const fit = b.give(item, n, false);
        if (fit < n) b.give(item, n - fit, true);
      }
      b.changed();
      return { text: `Took apart ${ITEMS[id].name}`, good: true };
    } else if ((what === "make" || what === "more") && hasAll(b, this.plan)) {
      if (!toolInHand(b, this.craft)) return { text: WORDS[this.craft].need, good: false };
      b.work({ ...this.plan, gems: [...this.gems] }, what === "more");
    }
    return null;
  }
}
