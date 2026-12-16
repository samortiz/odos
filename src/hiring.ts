// What someone who travels with the player can do, and what they ask for it: their kit made
// from their definition (skills, schools, spells), their rates (from data/hiring.ts), and their
// abilities in words, for the hiring conversation and the Party page. Pure rules; party.ts
// does the hiring.

import { COMPANY } from "./data/company";
import { PAY } from "./data/hiring";
import { SCHOOLS, SPELLS } from "./data/spells";
import { SCHOOL_IDS, type School, type SpellId } from "./magic";
import type { CompanionDef, WorkDef } from "./party";
import { Hero, SKILLS, type SkillId } from "./rpg";
import type { PersonDef } from "./talk";

const SKILL_IDS = Object.keys(SKILLS) as SkillId[];

/** Brings a kit up to what its owner's definition says they can do. What they have learned
 *  beyond it on the road stays. */
export function train(kit: Hero, comp: CompanionDef): void {
  kit.level = comp.level;
  for (const [id, level] of Object.entries(comp.skills) as [SkillId, number][]) {
    if (kit.skills[id].level < level) kit.skills[id] = { level, xp: 0 };
  }
  for (const [id, level] of Object.entries(comp.schools ?? {}) as [School, number][]) {
    if (kit.schools[id].level < level) kit.schools[id] = { level, xp: 0 };
  }
  for (const id of comp.spells ?? []) if (!kit.knowsSpell(id)) kit.spells.push(id);
  kit.ownMe = Math.max(kit.ownMe, comp.me ?? 0);
}

const workers = new WeakMap<WorkDef, CompanionDef>();

/** Someone as a worker of the player's company has them: their `companion` definition if they are for hire
 *  anyway, one made from their `work` if they have a home to leave, or nothing for anyone else. Working, and only
 *  then, someone with `work` has this as their `companion` (people/index.ts). */
export function workerDef(p: PersonDef, hired = false): CompanionDef | undefined {
  const { work: w, companion: own } = p;
  if (!w || (own && !hired)) return own;
  let def = workers.get(w);
  if (!def) {
    def = {
      ...(own ?? { look: {}, level: w.level ?? 1, skills: w.skills ?? {}, worn: COMPANY.clothes, says: {}, plain: true as const }),
      paid: true, ask: w.ask ?? 1, kin: w.kin, mourned: w.mourned ?? own?.mourned, pride: w.pride ?? own?.pride, ...(w.child ? { child: true as const } : {}),
    };
    workers.set(w, def);
  }
  return def;
}

/** How much one person asks beside another as good (1: the going rate): their own `ask`, or a
 *  share of PAY.spread either way that is always the same for them. */
function askOf(id: string, comp: CompanionDef): number {
  if (comp.ask) return comp.ask;
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 9973;
  return 1 + PAY.spread * ((2 * h) / 9972 - 1);
}

/** What someone asks now: a day's wage, their own fee to sign on (it covers the first day, so
 *  it is never less), and their death-fee. Copper. Nothing for one who comes unpaid. `company`: to
 *  work for the player's company, where more of what they can do is of use. */
export function rates(id: string, comp: CompanionDef, kit: Hero, company = false): { wage: number; fee: number; wergild: number } {
  if (!comp.paid) return { wage: 0, fee: 0, wergild: 0 };
  const unpaid = company ? PAY.unpaidCompany : PAY.unpaid;
  const worth = (weight: number, level: number) => weight * Math.pow(Math.max(0, level - 1), PAY.curve);
  const bestFirst = (all: number[]) => all.sort((a, b) => b - a).reduce((n, w, i) => n + w * (i ? PAY.rest : 1), 0);
  const of = (group: "weapons" | "body" | "trades") => SKILL_IDS.filter((s) => SKILLS[s].group === group && !unpaid.includes(s)).map((s) => kit.skills[s].level);
  const day = PAY.base + (company ? PAY.company : 0) + PAY.perLevel * comp.level
    + bestFirst(of("weapons").map((l) => worth(PAY.weapon, l)))
    + of("body").reduce((n, l) => n + worth(PAY.armour, l), 0)
    + of("trades").reduce((n, l) => n + worth(PAY.trade, l), 0)
    + bestFirst(SCHOOL_IDS.map((s) => worth(PAY.school, kit.schools[s].level)))
    + kit.spells.reduce((n, s) => n + PAY.spell * SPELLS[s].price, 0);
  const wage = Math.max(1, Math.round(day * askOf(id, comp)));
  const step = (n: number, by: number) => Math.ceil(n / by) * by;
  return { wage, fee: step(wage * PAY.feeDays, PAY.feeStep), wergild: comp.child ? 0 : step(wage * PAY.wergildDays, PAY.wergildStep) };
}

/** What someone is practised in, best first (skills and schools past the level everyone has),
 *  and the spells they know. */
export function abilities(kit: Hero): { skills: { name: string; level: number }[]; spells: string[] } {
  const skills = SKILL_IDS.filter((s) => kit.skills[s].level > (SKILLS[s].taughtBy ? 0 : 1)).map((s) => ({ name: SKILLS[s].name, level: kit.skills[s].level }));
  const schools = SCHOOL_IDS.filter((s) => kit.schools[s].level > 1 || kit.spells.some((id: SpellId) => SPELLS[id].major === s))
    .map((s) => ({ name: `${SCHOOLS[s].name} magic`, level: kit.schools[s].level }));
  return { skills: [...skills, ...schools].sort((a, b) => b.level - a.level), spells: kit.spells.map((s) => SPELLS[s].name) };
}

/** The same in one line: "Axe 8, Shield 5, Healing magic 2. Casts Mend". */
export function abilityText(kit: Hero): string {
  const { skills, spells } = abilities(kit);
  return `${skills.map((s) => `${s.name} ${s.level}`).join(", ") || "No skills to speak of"}${spells.length ? `. Casts ${spells.join(", ")}` : ""}`;
}
