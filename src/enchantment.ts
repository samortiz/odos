// What an enchantment is, and what it does on a thing: a spell or a buff at some strength, as the Edge, Charm, ailment or charges of the item it is in
// (made.ts puts them in its ItemDef). The numbers are in data/enchanting.ts; how one is tried for, in enchanting.ts.

import type { Ailment, Inflict } from "./defs";
import { BUFFS, SPELL_ON, SPELL_WORDS } from "./data/enchanting";
import { SPELLS } from "./data/spells";
import type { Charm, Edge } from "./gear";
import { type School, type SpellId, spellKind, spellRank } from "./magic";
import type { Charged } from "./rpg";

/** A school of magic, or Stealth: what onyx draws on. */
export type Craft = School | "stealth";
/** The sorts of thing magic does different things in. */
export type Vessel = "weapon" | "bow" | "stave" | "armour" | "jewel";

export interface GemPower {
  schools: Partial<Record<Craft, number>>;
  buffs: Record<string, number>;
  /** Suits every buff this much. */
  every?: number;
}
export interface Buff {
  name: string;
  school: Craft;
  rank: number;
  charm: Charm;
}

/** One piece of magic in a thing: a spell or a buff, and its strength in hundredths. */
export interface Enchant {
  id: string;
  strength: number;
}

/** What a piece of magic gives the thing it is in. */
export interface Gives {
  edge?: Edge;
  charm?: Charm;
  inflicts?: Inflict;
  /** Shot from a stave in hand; or cast from the hotbar while it is worn. */
  charged?: Charged;
  casts?: Charged;
}

export const isSpell = (id: string): id is SpellId => Object.hasOwn(SPELLS, id);
export const isEnchant = (id: string) => isSpell(id) || Object.hasOwn(BUFFS, id);
export const enchantName = (id: string) => (isSpell(id) ? SPELLS[id].name : `${BUFFS[id].name[0].toUpperCase()}${BUFFS[id].name.slice(1)}`);
export const enchantWord = (id: string) => (isSpell(id) ? SPELL_WORDS[id] : BUFFS[id].name);
export const enchantRank = (id: string) => (isSpell(id) ? spellRank(id) : BUFFS[id].rank);
/** The schools it is of, and how fully. */
export const enchantSchools = (id: string): Partial<Record<Craft, number>> =>
  isSpell(id) ? { ...(SPELLS[id].minor ? { [SPELLS[id].minor!]: 0.5 } : {}), [SPELLS[id].major]: 1 } : { [BUFFS[id].school]: 1 };

/** Counted in points; the rest are shares. */
const POINTS = new Set(["defense", "maxHp", "maxMe", "thorns", "harm", "skills", "schools"]);
const tidy = (n: number, points: boolean) => (points ? Math.sign(n) * Math.max(1, Math.round(Math.abs(n))) : Math.round(n * 100) / 100);

/** A charm so many times as strong. What can't be halved (sure footing, a light) stays as it is. */
function scaled(c: Charm, by: number, limits: Record<string, number> = {}): Charm {
  return Object.fromEntries(Object.entries(c).map(([k, v]) => {
    if (typeof v === "boolean" || k === "light") return [k, v];
    if (typeof v === "number") return [k, tidy(Math.min(v * by, limits[k] ?? Infinity), POINTS.has(k))];
    return [k, Object.fromEntries(Object.entries(v as Record<string, number>).map(([kk, n]) => [kk, tidy(n * by, POINTS.has(k))]))];
  })) as Charm;
}

/** What a spell or a buff gives a thing of this sort, or null where it would do nothing. */
export function givesOf({ id, strength }: Enchant, vessel: Vessel): Gives | null {
  const s = strength / 100;
  if (!isSpell(id)) return { charm: scaled(BUFFS[id].charm, s) };
  const def = SPELLS[id];
  const e = def.effect;
  const rank = spellRank(id);
  const at = ([from, per]: number[]) => (from + per * rank) * s;
  const share = (r: number[]) => Math.round(at(r) * 100) / 100;
  const on = SPELL_ON;
  if (e.kind === "buff") return { charm: scaled(e.charm, on.buff * s, on.limits) };
  if (e.kind === "light") return { charm: { light: Math.round(e.radius * on.light) } };

  if (vessel === "jewel" || vessel === "stave") {
    const { me, most, rest, recharge } = on.charges;
    const held: Charged = {
      spell: id, charges: Math.max(1, Math.min(most, Math.round(me / def.cost))), rest: Math.round(rest[0] + rest[1] * def.cost),
      recharge: Math.round(recharge[0] + recharge[1] * def.cost), power: s,
    };
    return vessel === "stave" && e.kind === "bolt" ? { charged: held } : { casts: held };
  }

  const kind = spellKind(id);
  /** The ailment, as a blow of the weapon would leave it. */
  const left = (f: Inflict | undefined, chance: number[]): { inflicts?: Inflict } => {
    if (!f) return {};
    const most = on.seconds[f.ailment as "root" | "stun"] ?? on.seconds.other;
    return { inflicts: { ...f, chance: share(chance), seconds: Math.min(most, f.seconds), ...(f.power === undefined ? {} : { power: Math.min(on.power, f.power) }) } };
  };
  if (vessel === "armour") {
    const ward = (a: Ailment) => ({ charm: { ward: { [a]: share(on.ward) } } });
    switch (e.kind) {
      case "bolt": return { charm: { resist: { [kind]: share(on.resist) } } };
      case "blast": case "area": return { charm: { thorns: Math.round(at(on.thorns)) } };
      case "heal": return { charm: { hpRegen: share(on.mends) } };
      case "bind": return ward("root");
      case "curse": return ward(e.inflicts.ailment);
      default: return null;
    }
  }
  switch (e.kind) {
    case "bolt": return {
      edge: {
        harm: { kind, damage: Math.round(at(on.harm)), ...(e.chain ? { chain: Math.min(on.chain, e.chain) } : {}) },
        ...(e.burst ? { burst: { radius: Math.min(on.radius, e.burst), share: on.splash, kind } } : {}),
      },
      ...left(e.inflicts ?? (e.hold ? { ailment: "root", chance: 1, seconds: e.hold } : undefined), on.leaves),
    };
    case "blast": case "area": return { edge: { burst: { radius: Math.min(on.radius, e.radius), share: share(on.burst), kind } }, ...left(e.inflicts, on.leaves) };
    case "heal": return { charm: { drain: share(on.drain) } };
    case "bind": return left({ ailment: "root", chance: 1, seconds: e.seconds }, on.curse);
    case "curse": return left(e.inflicts, on.curse);
    default: return null;
  }
}
