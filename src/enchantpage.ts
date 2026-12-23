// The enchanting table's page in the workshop window (workshop.ts): what the player has made and can still enchant, what could be laid on it, and the
// chance, part by part. The rules are in enchanting.ts. A bar runs while it is done; stopping, or shutting the window, before the end loses nothing.
// After it, whatever came of it, the thing can never be enchanted again.

import { BUFFS } from "./data/enchanting";
import { SCHOOLS, SPELLS } from "./data/spells";
import { type Craft, enchantName, enchantRank, enchantSchools, givesOf, isSpell } from "./enchantment";
import { enchant, enchantChance, enchantSecs, goTogether, suits, type Caster, type Enchanting } from "./enchanting";
import { charmLines, edgeLines } from "./gear";
import { iconSvg } from "./icons";
import { esc, inflictLine, statLines, statSummary } from "./itemtext";
import { madeId, type MadeSpec, madeSpec, vesselOf } from "./made";
import { spellSvg } from "./magic";
import { ITEMS, SKILLS } from "./rpg";
import type { Bench, CraftPage, Said } from "./workshop";

const pct = (n: number) => `${Math.round(n * 100)}%`;
const signed = (n: number) => `${n < 0 ? "−" : "+"}${Math.abs(n * 100).toFixed(0)}%`;
const schoolName = (s: Craft) => (s === "stealth" ? SKILLS.stealth.name : SCHOOLS[s].name);

const ENDS: Record<Enchanting["end"], (name: string) => string> = {
  made: (n) => `It took: ${n}`,
  stronger: (n) => `It took, and strongly: ${n}`,
  more: (n) => `It took, and the stones gave more: ${n}`,
  stray: (n) => `The magic went astray, and something else came: ${n}`,
  faint: (n) => `It took, but faintly: ${n}`,
  nothing: (n) => `The magic would not hold. ${n} is as it was, and can never be enchanted now`,
};

export class EnchantPage implements CraftPage {
  /** The thing on the table, by item, and what is to be laid on it. */
  private thing: string | null = null;
  private ids: string[] = [];
  private done = 0;
  private working = false;
  /** The last thing finished, to look at. */
  private last: string | null = null;

  enter(): void {
    this.thing = null;
    this.ids = [];
    this.working = false;
    this.last = null;
  }

  private who(b: Bench): Caster {
    return { level: b.level, school: (c) => (c === "stealth" ? b.hero.skill("stealth") : b.hero.school(c)) };
  }

  html(b: Bench): string {
    if (this.thing && !b.have(this.thing)) {
      this.thing = null;
      this.working = false;
    }
    const spec = this.thing ? madeSpec(this.thing)! : null;
    const off = this.working ? " off" : "";
    const things = Object.keys(b.all()).filter((id) => ITEMS[id]?.enchantable).sort((p, q) => ITEMS[p].name.localeCompare(ITEMS[q].name));
    const rows = things.map((id) => `<div class="row${id === this.thing ? " on" : off}" data-do="thing" data-on="${esc(id)}">
        <div class="ic">${iconSvg(ITEMS[id].icon, ITEMS[id].tint)}${b.have(id) > 1 ? `<span class="qty">${b.have(id)}</span>` : ""}</div>
        <div class="nm"><b>${esc(ITEMS[id].name)}</b><small>${[statSummary(ITEMS[id]), this.stones(madeSpec(id)!)].join(" · ")}</small></div></div>`).join("");
    return `<div class="cols">
        <section><h3>What you have made</h3><div class="list">${rows || `<p class="empty">Nothing here can be enchanted: only what you have forged or carved yourself, once, and not while you are wearing it.</p>`}</div></section>
        <section><h3>What to lay on it</h3><div class="list">${spec ? this.magicHtml(b, spec) : `<p class="empty">Choose a thing first.</p>`}</div></section>
        <section class="result">${spec ? this.oddsHtml(b, spec) : this.lastHtml()}</section>
      </div>`;
  }

  private stones(spec: MadeSpec): string {
    return spec.gems.length ? spec.gems.map((g) => ITEMS[g].name.replace(/,.*/, "")).join(", ") : "no stones";
  }

  private magicHtml(b: Bench, spec: MadeSpec): string {
    const vessel = vesselOf(spec.form);
    const suit = (id: string) => Math.max(0, ...spec.gems.map((g) => suits(g, id)));
    // What the stones suit comes first, then the easiest.
    const order = (list: string[]) => [...list].sort((p, q) => suit(q) - suit(p) || enchantRank(p) - enchantRank(q));
    const row = (id: string) => {
      const gives = givesOf({ id, strength: 100 }, vessel);
      const on = this.ids.includes(id);
      const shut = !gives || this.working;
      const does = gives ? [...(gives.edge ? edgeLines(gives.edge) : []), ...(gives.charm ? charmLines(gives.charm, SKILLS) : []), ...(gives.inflicts ? [inflictLine(gives.inflicts)] : []),
        ...(gives.charged ? [`Shoots it: ${gives.charged.charges} charges`] : []), ...(gives.casts ? [`Casts it: ${gives.casts.charges} charge${gives.casts.charges > 1 ? "s" : ""}`] : [])].join("; ")
        : "does nothing on this";
      const schools = (Object.keys(enchantSchools(id)) as Craft[]).filter((s) => enchantSchools(id)[s] === 1).map(schoolName).join();
      const icon = isSpell(id) ? spellSvg(id) : iconSvg("gem", BUFFS[id].school === "stealth" ? "#6a6a78" : SCHOOLS[BUFFS[id].school as Exclude<Craft, "stealth">].tint);
      return `<div class="row${on ? " on" : ""}${shut ? " off" : ""}" data-do="magic" data-on="${id}"><div class="ic">${icon}</div>
        <div class="nm"><b>${esc(enchantName(id))}</b>${suit(id) > 0 ? ` <span class="good">suits the stones${suit(id) < 1 ? " in part" : ""}</span>` : ""}<small>${schools} ${enchantRank(id)} · ${esc(does)}</small></div></div>`;
    };
    const spells = b.hero.spells.filter((s) => SPELLS[s]);
    return `<h3>Buffs</h3>${order(Object.keys(BUFFS)).map(row).join("")}
      <h3>Spells in your book</h3>${order(spells).map(row).join("") || `<p class="empty">None. Read a scroll to write its spell in your book.</p>`}`;
  }

  private oddsHtml(b: Bench, spec: MadeSpec): string {
    if (!this.ids.length) return `<h3>${esc(ITEMS[this.thing!].name)}</h3>${statLines(ITEMS[this.thing!]).join("")}
      <p class="dim">Choose a spell or a buff, or a spell and a buff, or two buffs. Two are harder than one.</p>`;
    const { chance, parts } = enchantChance(spec, this.ids, this.who(b));
    const def = ITEMS[madeId({ ...spec, enchantable: false, magic: this.ids.map((id) => ({ id, strength: 100 })) })];
    const line = (name: string, n: number) => `<p class="part"><span class="dim">${name}</span> <b class="${n < 0 ? "bad" : ""}">${signed(n)}</b></p>`;
    const bar = this.working ? `<div class="bar"><i class="runs" style="animation-duration:${enchantSecs()}s;animation-delay:${-this.done}s"></i></div><div class="btns"><div class="go" data-do="stop">Stop</div></div>`
      : `<div class="btns"><div class="go" data-do="go">Enchant it</div></div>`;
    return `<h3>${esc(def.name)}</h3>${statLines(def).join("")}
      <p class="chance"><b>${pct(chance)}</b> to take</p>
      ${line("To begin with", parts.base)}${line(`Your Enchanting, ${b.level}`, parts.level)}${line("Your level of its school", parts.school)}
      ${line(spec.gems.length ? "The stones" : "No stones", parts.stones)}${line("What it is made of", parts.material)}${line("How hard it is", parts.difficulty)}
      <p class="warn">One try, whatever comes of it. It can never be enchanted again, until its metal and stones are made into something new.</p>
      ${bar}`;
  }

  private lastHtml(): string {
    if (!this.last) return `<h3>One try</h3><p class="dim">Magic takes best where the stones suit it, in fine metal, by someone who knows its school. A thing it does not take in is as good as it was, but is never tried again.</p>`;
    return `<h3>${esc(ITEMS[this.last].name)}</h3>${statLines(ITEMS[this.last]).join("")}<p class="dim">${esc(ITEMS[this.last].text)}</p>`;
  }

  act(b: Bench, what: string, on: string): Said | null {
    if (what === "stop") this.working = false;
    if (this.working) return null;
    if (what === "thing" && ITEMS[on]?.enchantable) {
      this.thing = on;
      // Kept, where it does something on this one too.
      this.ids = this.ids.filter((id) => givesOf({ id, strength: 100 }, vesselOf(madeSpec(on)!.form)));
    }
    if (what === "magic" && this.thing) {
      if (this.ids.includes(on)) this.ids = this.ids.filter((id) => id !== on);
      else {
        // A second spell takes the first's place; a third thing, the last buff's.
        const kept = isSpell(on) ? this.ids.filter((id) => !isSpell(id)) : this.ids;
        const next = [...kept.slice(0, 1), on];
        this.ids = [...next.filter(isSpell), ...next.filter((id) => !isSpell(id))];
      }
    }
    if (what === "go" && this.thing && b.have(this.thing) && goTogether(this.ids)) {
      this.working = true;
      this.done = 0;
    }
    return null;
  }

  tick(b: Bench, dt: number): Said | null {
    if (!this.working || !this.thing) return null;
    this.done += dt;
    if (this.done < enchantSecs()) return null;
    this.working = false;
    const spec = madeSpec(this.thing);
    if (!spec || !b.have(this.thing)) return null;
    const got = enchant(spec, this.ids, this.who(b), Math.random);
    const id = madeId({ ...spec, enchantable: false, ...(got.magic.length ? { magic: got.magic } : {}) });
    b.use({ [this.thing]: 1 });
    if (!b.give(id, 1, false)) b.give(id, 1, true);
    for (const tried of this.ids) for (const [school, n] of Object.entries(enchantSchools(tried))) b.study(school as Craft, n! * enchantRank(tried));
    b.practise(got.xp);
    b.changed();
    this.last = id;
    this.thing = null;
    this.ids = [];
    return { text: ENDS[got.end](ITEMS[id].name), good: got.end !== "nothing" };
  }
}
