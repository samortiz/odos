// Magic in gear: what worn things do beyond attack, defence and HP (a Charm, summed over
// everything worn and over spells in force on the wearer), and a weapon's own magic (its Edge:
// banes, extra harm, bursts, cleaving, breaking). The game applies them (rpg.ts Hero.charm,
// game.ts hit); the items themselves are in gear_items.ts.
//
// Pure data and arithmetic, so rpg.ts can use it without a cycle.

import { AILMENTS, type Ailment, DAMAGE_KINDS, type DamageKind, KIN, type Kin } from "./defs";
import { SCHOOLS, type School } from "./magic";
import type { SkillId } from "./rpg";

/** What a worn thing (or a spell in force) does for its wearer. Numbers are shares unless
 *  said otherwise (0.1 = 10%). Everything worn adds up. */
export interface Charm {
  /** Blows (and arrows) do this share more harm. */
  damage?: number;
  /** Attacks this share faster. */
  pace?: number;
  /** Added chance of a critical hit. */
  crit?: number;
  /** Added defence (points, like armour). */
  defense?: number;
  /** Walks and runs this share faster. */
  speed?: number;
  /** No ground slows you: water, bog, mud and sand are as a road. */
  wade?: boolean;
  /** HP a second, always, even in a fight (not while fevered). */
  hpRegen?: number;
  /** ME comes back this share faster. */
  meRegen?: number;
  /** More ME in the pool (points). */
  maxMe?: number;
  /** Spells hit, heal and last this share more. */
  spellPower?: number;
  /** Harm of a kind taken is cut by this share (0.5 halves it; 1 or more: none at all). */
  resist?: Partial<Record<DamageKind, number>>;
  /** Chance to shrug off an ailment (1: never suffered). `grab`: tongues, webs and roots. */
  ward?: Partial<Record<Ailment | "grab", number>>;
  /** Harm from a family of creatures is cut by this share (1: they cannot hurt you). */
  kinWard?: Partial<Record<Kin, number>>;
  /** Skill levels added (only to skills known). */
  skills?: Partial<Record<SkillId, number>>;
  /** School levels added: spells of it open sooner and hit harder. */
  schools?: Partial<Record<School, number>>;
  /** Creatures notice you from this share less far. */
  veil?: number;
  /** Whoever strikes you in reach takes this much harm back (points). */
  thorns?: number;
  /** This share of the harm your blows do comes back to you as HP. */
  drain?: number;
  /** Chance to slip a blow or an arrow altogether. */
  dodge?: number;
  /** Added chance to block with a shield. */
  block?: number;
  /** Your blows and arrows burn for this much fire harm besides (points). */
  burns?: number;
  /** Coin from the fallen comes this share fuller. */
  gold?: number;
  /** Experience from the fallen comes this share fuller. */
  xp?: number;
  /** A light about you after dark, this many metres round. */
  light?: number;
}

/** A weapon's own magic. Each applies to blows (and a bow's arrows) of the weapon in hand. */
export interface Edge {
  /** Bane of a family: `mult` times the harm to them, or `slays`: any blow that lands kills. */
  bane?: { kin: Kin; mult?: number; slays?: boolean };
  /** Harm of another kind added to each blow, in points (a burning blade's fire, a storm
   *  blade's shock). `chain`: the shock leaps on to so many more foes near the one struck. */
  harm?: { kind: DamageKind; damage: number; chain?: number };
  /** Each blow bursts: everyone within `radius` m of the one struck takes `share` of its harm. */
  burst?: { radius: number; share: number; kind?: DamageKind };
  /** How many bodies a blow strikes (the first body met stops an ordinary one). */
  hits?: number;
  /** More reach, metres. */
  reach?: number;
  /** Chance a blow that lands breaks the weapon for good. */
  brittle?: number;
  /** Throws foes back this much harder. */
  knock?: number;
}

/** The most a resistance, ward or veil can reach by adding up (a single piece may be proof). */
const SHARE_CAP = 0.85;

/** Adds charms up: numbers add, tables add by key, `wade` is any. Shares of protection that
 *  were not whole in any one piece stop at SHARE_CAP. */
export function sumCharms(list: (Charm | undefined)[]): Charm {
  const out: Charm = {};
  const o = out as Record<string, unknown>;
  const whole: Record<string, Set<string>> = {};
  for (const c of list) {
    if (!c) continue;
    for (const [k, v] of Object.entries(c)) {
      if (typeof v === "number") o[k] = ((o[k] as number) ?? 0) + v;
      else if (typeof v === "boolean") o[k] = (o[k] as boolean) || v;
      else if (v && typeof v === "object") {
        const t = ((o[k] as Record<string, number>) ??= {});
        for (const [kk, vv] of Object.entries(v as Record<string, number>)) {
          t[kk] = (t[kk] ?? 0) + vv;
          if (vv >= 1) (whole[k] ??= new Set()).add(kk);
        }
      }
    }
  }
  for (const k of ["resist", "ward", "kinWard"] as const) {
    const t = out[k] as Record<string, number> | undefined;
    if (!t) continue;
    for (const kk of Object.keys(t)) t[kk] = whole[k]?.has(kk) ? 1 : Math.min(SHARE_CAP, t[kk]);
  }
  if (out.veil) out.veil = Math.min(0.7, out.veil);
  if (out.dodge) out.dodge = Math.min(0.5, out.dodge);
  return out;
}

const pc = (n: number) => `${Math.round(n * 100)}%`;
const sign = (n: number) => (n >= 0 ? "+" : "−");

/** Each thing a charm does, a short line each ("+10% damage", "Wolves cannot hurt you"). */
export function charmLines(c: Charm, skills: Record<string, { name: string }>): string[] {
  const out: string[] = [];
  if (c.damage) out.push(`${sign(c.damage)}${pc(Math.abs(c.damage))} damage`);
  if (c.pace) out.push(`${sign(c.pace)}${pc(Math.abs(c.pace))} attack speed`);
  if (c.crit) out.push(`+${pc(c.crit)} critical hits`);
  if (c.defense) out.push(`${sign(c.defense)}${Math.abs(c.defense)} defence`);
  if (c.speed) out.push(`${sign(c.speed)}${pc(Math.abs(c.speed))} movement speed`);
  if (c.wade) out.push("Water, bog and mud do not slow you");
  if (c.hpRegen) out.push(`Mends ${c.hpRegen} HP a second, even fighting`);
  if (c.meRegen) out.push(`ME comes back ${pc(c.meRegen)} faster`);
  if (c.maxMe) out.push(`+${c.maxMe} max ME`);
  if (c.spellPower) out.push(`Spells ${pc(c.spellPower)} stronger`);
  for (const [k, v] of Object.entries(c.resist ?? {}) as [DamageKind, number][]) {
    out.push(v >= 1 ? `Proof against ${DAMAGE_KINDS[k].what}` : `${pc(v)} less harm from ${DAMAGE_KINDS[k].what}`);
  }
  for (const [k, v] of Object.entries(c.ward ?? {}) as [Ailment | "grab", number][]) {
    const what = k === "grab" ? "being seized (tongues, webs, roots)" : AILMENTS[k].name.toLowerCase();
    out.push(v >= 1 ? `Never ${k === "grab" ? "seized or held" : what}` : `${pc(v)} to shrug off ${what}`);
  }
  for (const [k, v] of Object.entries(c.kinWard ?? {}) as [Kin, number][]) {
    const n = KIN[k].name;
    out.push(v >= 1 ? `${n[0].toUpperCase()}${n.slice(1)} cannot hurt you` : `${pc(v)} less harm from ${n}`);
  }
  for (const [k, v] of Object.entries(c.skills ?? {})) out.push(`${skills[k]?.name ?? k} +${v}`);
  for (const [k, v] of Object.entries(c.schools ?? {}) as [School, number][]) out.push(`${SCHOOLS[k].name} magic +${v}`);
  if (c.veil) out.push(`Noticed ${pc(c.veil)} less far`);
  if (c.thorns) out.push(`Strikers take ${c.thorns} harm back`);
  if (c.drain) out.push(`${pc(c.drain)} of the harm you do heals you`);
  if (c.dodge) out.push(`${pc(c.dodge)} to slip a blow`);
  if (c.block) out.push(`+${pc(c.block)} to block with a shield`);
  if (c.burns) out.push(`Blows burn for +${c.burns} fire harm`);
  if (c.gold) out.push(`+${pc(c.gold)} coin from the fallen`);
  if (c.xp) out.push(`+${pc(c.xp)} experience`);
  if (c.light) out.push(`Sheds light ${c.light} m round after dark`);
  return out;
}

/** Each thing a weapon's edge does, a short line each. */
export function edgeLines(e: Edge): string[] {
  const out: string[] = [];
  if (e.bane) out.push(e.bane.slays ? `Any blow that lands kills ${KIN[e.bane.kin].name}` : `${e.bane.mult ?? 2}× harm to ${KIN[e.bane.kin].name}`);
  if (e.harm) out.push(`+${e.harm.damage} ${DAMAGE_KINDS[e.harm.kind].name.toLowerCase()} harm a blow${e.harm.chain ? `, leaping to ${e.harm.chain} more nearby` : ""}`);
  if (e.burst) out.push(`Bursts on striking: ${pc(e.burst.share)} of the harm to all within ${e.burst.radius} m`);
  if (e.hits) out.push(e.hits >= 9 ? "Strikes everything in its sweep" : `Cuts through to ${e.hits} foes`);
  if (e.reach) out.push(`+${e.reach} m reach`);
  if (e.knock) out.push("Throws foes far back");
  if (e.brittle) out.push(`${pc(e.brittle)} to shatter at each blow`);
  return out;
}

/** About what a charm is worth in a fight, for a companion choosing between two things
 *  (rpg.ts Hero.gearScore): a rough sum, in the same points as attack and defence. */
export function charmScore(c: Charm | undefined): number {
  if (!c) return 0;
  const sum = (t?: Partial<Record<string, number>>) => Object.values(t ?? {}).reduce<number>((n, v) => n + (v ?? 0), 0);
  return (c.damage ?? 0) * 40 + (c.pace ?? 0) * 30 + (c.crit ?? 0) * 40 + (c.defense ?? 0) * 2 + (c.speed ?? 0) * 15
    + (c.hpRegen ?? 0) * 12 + sum(c.resist) * 4 + sum(c.ward) * 2 + sum(c.kinWard) * 3 + (c.thorns ?? 0) * 0.8
    + (c.drain ?? 0) * 30 + (c.dodge ?? 0) * 40 + (c.burns ?? 0) * 1.5;
}
