// Things the player has made (forged or carved): each one's item id says all there is to say of it, and its ItemDef is
// worked out from that id the first time it is asked for (ITEMS falls back to madeDef, rpg.ts). So bags, chests, stores,
// kits and saves hold them like anything else. The forms are in data/smithing.ts and data/bowyery.ts.
//
//   made:1.long_sword.iron.fine.ruby_3_fine+onyx.e        ...or .x, and then .fireball~100+might~100 if there is magic in it
//        | form      stuff quality gems           e: can be enchanted, x: no longer
//        the way ids are written: a released one can't change without a save migration

import type { WeaponKind } from "./defs";
import { type Enchant, enchantName, enchantWord, givesOf, isEnchant, isSpell, type Vessel } from "./enchantment";
import { type Charm, sumCharms } from "./gear";
import { BOWYER_FORMS, STRINGS } from "./data/bowyery";
import { gem as gemRamp } from "./data/gear_makers";
import { MAKING, QUALITIES } from "./data/making";
import { CARATS, CUTS, type Cut, GEMS, type Gem, METALS, type Metal, gemId } from "./data/minerals";
import { FORMS, METALWORK } from "./data/smithing";
import { type Icon, ITEMS, isMade, type ItemDef, type Look, type SkillId, type Slot } from "./rpg";

export type Quality = "rough" | "good" | "fine" | "masterly";
export type MakingCraft = "smithing" | "bowyery";
type Goods = Record<string, number>;

/** Something that can be made. */
export interface Form {
  name: string;
  /** Its heading in the window. */
  group: string;
  craft: MakingCraft;
  /** What it can be made of (METALWORK), or strung with (STRINGS). */
  stuffs: string[];
  slot?: Slot;
  weapon?: WeaponKind;
  attack?: number;
  defense?: number;
  crit?: number;
  /** Ingots of the metal chosen. */
  ingots?: number;
  /** What else goes into it, by item. */
  needs?: Goods;
  /** Places for gems. */
  gems: number;
  /** Its own difficulty. */
  hard: number;
  layer?: string;
  icon: Icon;
  tint?: string;
  /** The sheet's materials that take the metal's colours; the one that takes the first gem's; and any others as they are. */
  paint?: string[];
  gemPaint?: string;
  look?: Look;
  /** Its gems are part of its name. */
  named?: true;
  /** A tool: made of mithril it lends levels of this skill. */
  helps?: SkillId;
  /** Not one thing, but a batch of an item there already is. */
  batch?: { item: string; qty: number };
  text: string;
}

/** What a thing is made of, or strung with. */
export interface Stuff {
  name: string;
  ingot?: string;
  needs?: Goods;
  hard: number;
  /** Attack and defence are this many times as much. */
  times?: number;
  /** Weapons of it strike (or shoot) this share sooner. */
  pace?: number;
  ramp?: string[];
  tint?: string;
}

export interface MadeSpec {
  form: string;
  stuff: string;
  quality: Quality;
  gems: string[];
  enchantable: boolean;
  /** The magic in it. */
  magic?: Enchant[];
}

/** What is to be made, before anyone knows how well. */
export type Plan = Pick<MadeSpec, "form" | "stuff" | "gems">;

const PREFIX = "made:";
const VERSION = "1";
/** Levels a mithril tool lends. */
const TOOL_HELP = 3;

export const formOf = (id: string): Form | undefined => FORMS[id] ?? BOWYER_FORMS[id];
export const stuffOf = (id: string): Stuff | undefined => METALWORK[id] ?? STRINGS[id];
export const formsOf = (craft: MakingCraft): Record<string, Form> => (craft === "smithing" ? FORMS : BOWYER_FORMS);

const CUT_GEMS = new Map((Object.keys(GEMS) as Gem[]).flatMap((gem) => CARATS.flatMap((carats) => (Object.keys(CUTS) as Cut[]).map((cut) => [gemId(gem, carats, cut), { gem, carats, cut }] as const))));
/** The gem an item is, if it is a cut one. */
export const cutOf = (item: string) => CUT_GEMS.get(item);
export const CUT_IDS = [...CUT_GEMS.keys()];

export function madeId(s: MadeSpec): string {
  return `${PREFIX}${VERSION}.${s.form}.${s.stuff}.${s.quality}.${s.gems.join("+") || "-"}.${s.enchantable ? "e" : "x"}${s.magic?.length ? `.${s.magic.map((m) => `${m.id}~${m.strength}`).join("+")}` : ""}`;
}

/** What an id says; undefined if it is no made thing the game knows. */
export function madeSpec(id: string): MadeSpec | undefined {
  if (!isMade(id)) return undefined;
  const [version, form, stuff, quality, stones, flag, magics, ...rest] = id.slice(PREFIX.length).split(".");
  const f = formOf(form);
  const gems = !stones || stones === "-" ? [] : stones.split("+");
  if (version !== VERSION || rest.length || !f || f.batch || !f.stuffs.includes(stuff) || !Object.hasOwn(QUALITIES, quality) || (flag !== "e" && flag !== "x")
    || !stones || gems.length > f.gems || !gems.every((g) => CUT_GEMS.has(g))) return undefined;
  const spec: MadeSpec = { form, stuff, quality: quality as Quality, gems, enchantable: flag === "e" };
  if (magics === undefined) return spec;
  const magic = magics.split("+").map((m) => /^(\w+)~(\d{1,3})$/.exec(m)).map((m) => m && { id: m[1], strength: Number(m[2]) });
  if (flag === "e" || magic.length > 2 || !magic.every((m) => m && isEnchant(m.id) && m.strength > 0)) return undefined;
  return { ...spec, magic: magic as Enchant[] };
}

/** What sort of thing a form is, to magic. */
export function vesselOf(form: string): Vessel {
  const f = formOf(form)!;
  if (f.slot === "ring" || f.slot === "neck") return "jewel";
  return !f.weapon ? "armour" : f.weapon === "bow" ? "bow" : f.weapon === "staff" ? "stave" : "weapon";
}

/** Everything that goes into it but the gems. */
export function needsOf({ form, stuff }: Pick<Plan, "form" | "stuff">): Goods {
  const f = formOf(form)!;
  const s = stuffOf(stuff)!;
  const out: Goods = { ...f.needs };
  for (const [id, n] of [...(f.ingots && s.ingot ? [[s.ingot, f.ingots] as const] : []), ...Object.entries(s.needs ?? {})]) out[id] = (out[id] ?? 0) + n;
  return out;
}

/** How hard it is to make: the form, the metal and each gem. */
export function hardness({ form, stuff, gems }: Plan): number {
  const kinds = Object.keys(GEMS);
  const { base, rare } = MAKING.gem;
  return formOf(form)!.hard + stuffOf(stuff)!.hard + Math.round(gems.reduce((s, g) => s + base + (rare * kinds.indexOf(cutOf(g)!.gem)) / (kinds.length - 1), 0));
}

/** "a Ruby", "3 Rubies", "an Onyx and a Diamond". */
function gemWords(gems: string[]): string {
  const count = new Map<string, number>();
  for (const g of gems) {
    const { name } = GEMS[cutOf(g)!.gem];
    count.set(name, (count.get(name) ?? 0) + 1);
  }
  const many = (n: string) => (n.endsWith("y") ? `${n.slice(0, -1)}ies` : n.endsWith("x") ? `${n}es` : `${n}s`);
  const words = [...count].map(([n, k]) => (k > 1 ? `${k} ${many(n)}` : `${/^[AEIO]/.test(n) ? "an" : "a"} ${n}`));
  return words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}` : words[0];
}

function build(s: MadeSpec): ItemDef {
  const f = formOf(s.form)!;
  const of = stuffOf(s.stuff)!;
  const q = QUALITIES[s.quality];
  // A small figure still tells the best and the worst apart: one more, or one less.
  const stat = (base?: number) => {
    if (!base) return undefined;
    const plain = Math.round(base * (of.times ?? 1));
    const v = Math.round(base * (of.times ?? 1) * q.times);
    return s.quality === "masterly" ? Math.max(plain + 1, v) : s.quality === "rough" ? Math.max(1, Math.min(plain - 1, v)) : v;
  };
  const { worth } = MAKING;
  const goods = Object.entries(needsOf(s)).reduce((sum, [id, n]) => sum + ITEMS[id].value * n, 0);
  const stones = s.gems.reduce((sum, g) => sum + ITEMS[g].value, 0);
  const value = goods * worth.stuff + stones + worth.work * hardness(s) * q.work;
  const first = s.gems[0] && GEMS[cutOf(s.gems[0])!.gem].tint;
  const look: Look = { ...f.look };
  if (of.ramp) for (const m of f.paint ?? []) look[m] = of.ramp;
  if (first && f.gemPaint) look[f.gemPaint] = gemRamp(first);
  // An enchanted thing is known by its magic, before its stones.
  const magic = s.magic ?? [];
  const name = [(f.named || magic.length) && s.quality === "good" ? "" : q.name, of.ingot ? of.name : "", f.name].filter(Boolean).join(" ") + (magic.length ? ` of ${magic.map((m) => enchantWord(m.id)).join(" and ")}` : f.named && s.gems.length ? ` with ${gemWords(s.gems)}` : "");
  const tool = f.helps && of.times ? { skills: { [f.helps]: TOOL_HELP } } : {};
  const gives = magic.map((m) => givesOf(m, vesselOf(s.form)) ?? {});
  const charm: Charm = sumCharms([f.weapon && of.pace ? { pace: of.pace } : undefined, tool, ...gives.map((g) => g.charm)]);
  const { edge, inflicts, charged, casts } = Object.assign({}, ...gives.map(({ charm: _, ...g }) => g)) as ReturnType<typeof givesOf> & object;
  const held = magic.length ? ` It holds ${magic.map((m) => `${isSpell(m.id) ? "" : "the good of "}${enchantName(m.id)}${m.strength > 100 ? ", and strongly" : m.strength < 100 ? ", but faintly" : ""}`).join("; and ")}.` : "";
  const set = s.gems.length ? ` Set with ${s.gems.map((g) => ITEMS[g].name.replace(", ", " of ").replace("Carat", "carat")).map((n) => `${/^[AEIO]/.test(n) ? "an" : "a"} ${n}`).join(", ")}.` : "";
  const strung = s.stuff === "silk" ? " Strung with spider silk." : "";
  return {
    name, slot: f.slot, weapon: f.weapon, attack: stat(f.attack), defense: stat(f.defense), crit: f.crit, icon: f.icon, layer: f.layer,
    tint: (f.named && first) || of.tint || f.tint || "#aeb3b0", look: Object.keys(look).length ? look : undefined,
    ...(Object.keys(charm).length ? { charm } : {}), ...(magic.length ? { enchanted: true as const, edge, inflicts, charged, casts } : {}), ...(f.weapon === "hammer" ? { tool: "hammer" as const } : {}),
    value: Math.max(1, Math.round(value)), enchantable: s.enchantable, text: `${f.text}${strung}${set}${held} Your own work.`,
  };
}

const defs = new Map<string, ItemDef | undefined>();
const idsOf = new WeakMap<ItemDef, string>();

/** A made thing's definition, worked out once and kept. */
export function madeDef(id: string): ItemDef | undefined {
  if (!defs.has(id)) {
    const s = madeSpec(id);
    const d = s && build(s);
    defs.set(id, d);
    if (d) idsOf.set(d, id);
  }
  return defs.get(id);
}

/** A made thing's id, by its definition. */
export const madeIdOf = (def: ItemDef): string | undefined => idsOf.get(def);

/** The id a thing goes by where all of a kind are one: the almanac, and how much of it a shop has lately bought. For a made
 *  thing, a good one with no gems; for any other, its own. */
export function kindId(id: string): string {
  const s = madeSpec(id);
  return s ? madeId({ ...s, quality: "good", gems: [], enchantable: true, magic: undefined }) : id;
}

/** What melting a made thing gives back (as MADE_OF says of others): its ingots, in the metal's ore, and its gems. Nothing for a
 *  bowyer's work, which is taken apart at the bench. */
export function madeOf(id: string): (Partial<Record<Metal, number>> & { gems?: string[] }) | undefined {
  const s = madeSpec(id);
  const f = s && formOf(s.form)!;
  if (!s || !f?.ingots) return undefined;
  const metal = s.stuff as Metal;
  return { [metal]: f.ingots * METALS[metal].perIngot, ...(s.gems.length ? { gems: s.gems } : {}) };
}
