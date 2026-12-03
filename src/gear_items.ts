// Weapons, armour and jewellery beyond the plain kit in rpg.ts: a range of each from cheap to
// rare, many with magic in them (gear.ts: a Charm while worn, a weapon's Edge). Item ids are
// the names in snake case, like every item's (docs/player.md); where each is sold or found is
// in the shops (src/people) and loot tables (defs.ts).
//
// Pure data, so rpg.ts can merge it into ITEMS without a cycle.

import { WEAPONS, type WeaponKind } from "./defs";
import type { Charm } from "./gear";
import type { Icon, ItemDef, Look, Slot } from "./rpg";

// ------------------------------------------------------------------ colours
// Four toon bands each, dark to light, for recolouring a material of the explorer's sheets.

const C = {
  steel: ["#3a4048", "#68707a", "#9aa3ab", "#d6dde2"],
  bright: ["#4a5058", "#8a929a", "#c4ccd2", "#f0f4f6"],
  dark: ["#141519", "#24262c", "#3a3d44", "#5d6068"],
  rust: ["#2e1f1a", "#5e3423", "#88522f", "#a87a52"],
  bronze: ["#3a2410", "#6e4a20", "#a8782e", "#d8aa5a"],
  gold: ["#5a4a20", "#9a7a2e", "#cda546", "#f2dc8a"],
  blue: ["#1a2a44", "#2e4a70", "#4a6e9a", "#7ea0c8"],
  red: ["#2a0c10", "#4a161c", "#6e2228", "#94403e"],
  crimson: ["#3a0a0a", "#6a1414", "#a02020", "#d04a3a"],
  green: ["#1d2b1c", "#2f4a2c", "#4a6b3e", "#6f8f55"],
  wyvern: ["#2a3018", "#4a5a2a", "#7a8a4a", "#a8b870"],
  bone: ["#5a4e3a", "#8a7c60", "#c4b898", "#eae0c8"],
  glass: ["#2a4a58", "#5a8aa0", "#9fd0e0", "#e4f8ff"],
  obsidian: ["#0e0c14", "#1e1a28", "#342e44", "#56506a"],
  ice: ["#2a3a48", "#4a6a80", "#7aa4c0", "#c4e6f2"],
  ember: ["#3a1408", "#7a2a10", "#c4501c", "#ff9a3c"],
  storm: ["#3a3820", "#6a6630", "#b8b050", "#fff2a0"],
  leather: ["#38222a", "#5b3429", "#80502f", "#a8743f"],
  darkLeather: ["#1a1410", "#2e221a", "#4a3628", "#6a5038"],
  tan: ["#4f4535", "#7a6c52", "#a39475", "#c7b998"],
  ash: ["#4a3a28", "#7a6040", "#a88a60", "#d4b88a"],
  yew: ["#3a1a10", "#6a3420", "#9a5232", "#c47a4a"],
  blackwood: ["#2a2030", "#4a3a56", "#6d5a80", "#9886ab"],
  hazel: ["#3a2418", "#6a4428", "#946238", "#c08a52"],
  troll: ["#2a3226", "#3e4a36", "#5e6e52", "#84947a"],
  grey: ["#3a3a3a", "#5e5e5a", "#8a8a84", "#b8b8b0"],
  white: ["#8a8478", "#b8b2a4", "#dcd6c8", "#f4f0e6"],
  purple: ["#2a1a3a", "#4a2e64", "#6e4a90", "#9a78c0"],
  black: ["#121214", "#1e1e22", "#2e2e34", "#46464e"],
  brown: ["#3a2a1e", "#5a4430", "#7a5e44", "#9a7a5a"],
  violet: ["#3a2a5a", "#6a4a9a", "#9a7ad0", "#d8c8ff"],
  jade: ["#0e3a2a", "#1e6a4a", "#3aa070", "#8ae0b0"],
};

// ------------------------------------------------------------------ makers

/** What every maker takes besides its own arguments. `mag` scales the worth for magic. */
type Extra = Partial<ItemDef> & { mag?: number };

const LAYER: Record<WeaponKind, string | undefined> = {
  sword: "sword", greatsword: "greatsword", axe: "axe", dagger: "dagger", staff: "staff", bow: "bow", wand: "dagger", fist: undefined,
};
const ICON: Record<WeaponKind, Icon> = {
  sword: "sword", greatsword: "greatsword", axe: "axe", dagger: "dagger", staff: "staff", bow: "bow", wand: "wand", fist: "sword",
};

/** A weapon's worth from its attack (docs/player.md): one-handed 2.1 × attack² copper,
 *  two-handed ¾ of that, a bow twice the two-handed price; a wand by its magic. */
function weaponWorth(kind: WeaponKind, attack: number): number {
  const one = 2.1 * attack * attack;
  if (kind === "bow") return one * 1.5;
  if (kind === "wand") return 200;
  return WEAPONS[kind].twoHanded ? one * 0.75 : one;
}

function weapon(kind: WeaponKind, name: string, attack: number, tint: string, look: Look | undefined, text: string, x: Extra = {}): ItemDef {
  const { mag = 1, ...rest } = x;
  return {
    name, slot: "main", weapon: kind, attack, icon: ICON[kind], tint, layer: LAYER[kind], look, text,
    value: Math.round(weaponWorth(kind, attack) * mag / 5) * 5, ...rest,
  };
}

/** An armour's worth from its defence: about 16 × defence² copper. */
function armourWorth(defense: number): number {
  return Math.max(15, 16 * defense * defense);
}

const ARMOUR_ICON: Partial<Record<Slot, Icon>> = { head: "helm", body: "tunic", hands: "glove", legs: "legs", feet: "boot", off: "shield" };

function armour(slot: Slot, name: string, defense: number, tint: string, layer: string | undefined, look: Look | undefined, text: string, x: Extra = {}): ItemDef {
  const { mag = 1, ...rest } = x;
  const icon = slot === "body" && layer === "hauberk" ? "mail" : slot === "body" && layer === "breastplate" ? "cuirass" : ARMOUR_ICON[slot]!;
  return {
    name, slot, defense: defense || undefined, icon, tint, layer, look, text,
    value: Math.round(armourWorth(defense) * mag / 5) * 5, ...rest,
  };
}

/** A ring or a neck-piece: not drawn on the explorer (a ring's gem shows at the cape's clasp). */
function jewel(slot: "ring" | "neck", name: string, value: number, tint: string, charm: Charm, text: string, x: Partial<ItemDef> = {}): ItemDef {
  return {
    name, slot, value, icon: slot === "ring" ? "ring" : "amulet", tint, charm, text,
    look: slot === "ring" ? { rune: gem(tint) } : undefined, ...x,
  };
}

/** Four bands from a single gem colour, for a ring's clasp. */
function gem(hex: string): string[] {
  const n = parseInt(hex.slice(1), 16);
  const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const at = (k: number) => `#${rgb.map((v) => Math.round(Math.min(255, v * k)).toString(16).padStart(2, "0")).join("")}`;
  return [at(0.35), at(0.6), at(0.85), at(1.15)];
}

const blade = (iron: string[], brass?: string[]): Look => (brass ? { iron, brass } : { iron });
const haft = (iron: string[], wood: string[]): Look => ({ iron, wood });
const wandLook = (wood: string[], brass: string[]): Look => ({ iron: wood, brass });

// ------------------------------------------------------------------ weapons

const SWORDS: ItemDef[] = [
  weapon("sword", "Arming Sword", 13, "#c9ccc8", undefined, "A knight's plain sidearm, cross-hilted and well balanced. Nothing fancy; nothing wrong with it either."),
  weapon("sword", "Iron Falchion", 11, "#9aa0a3", blade(C.dark), "A heavy single edge that widens to the tip, for hacking more than fencing. Cheap and hard to break."),
  weapon("sword", "Hunter's Hanger", 10, "#b8a888", blade(C.steel, C.bone), "A short curved blade with a stag-horn grip, worn at a huntsman's belt to finish the quarry and break it up after.",
    { charm: { skills: { skinning: 2, butchery: 2 } }, mag: 1.3 }),
  weapon("sword", "Duellist's Sword", 15, "#e2e6e8", blade(C.bright, C.gold), "A slim, quick blade with a swept guard, from a fencing master in the south. In a good hand it is everywhere at once.",
    { crit: 0.05, charm: { pace: 0.15, dodge: 0.05 }, mag: 1.8 }),
  weapon("sword", "Goblin-Cleaver", 14, "#a8b070", blade(C.steel, C.bronze), "A border sword, its blade etched with a goblin's face crossed out. The etching is not just for show: it bites goblin flesh twice as deep.",
    { edge: { bane: { kin: "goblins", mult: 2 } }, mag: 1.6 }),
  weapon("sword", "Fen-Warden's Blade", 15, "#7a9a6a", blade(C.jade, C.bronze), "Carried by the wardens who keep the causeways through the Rushmere. Toads, leeches and lurkers take double harm from it.",
    { edge: { bane: { kin: "mire", mult: 2 } }, charm: { ward: { poison: 0.3 } }, mag: 1.8 }),
  weapon("sword", "Emberbrand", 16, "#ff9a3c", blade(C.ember, C.gold), "The blade glows dull red along its edge and smokes in the rain. Its cuts burn.",
    { edge: { harm: { kind: "fire", damage: 5 } }, mag: 2 }),
  weapon("sword", "Stormblade", 17, "#fff2a0", blade(C.storm, C.steel), "Forged in a thunderstorm on a hilltop, they say, and it remembers. Lightning leaps off its edge to whoever stands near.",
    { edge: { harm: { kind: "shock", damage: 4, chain: 2 } }, mag: 2.2 }),
  weapon("sword", "Wolfsbane Sword", 18, "#b8c0c8", blade(C.bright, C.bronze), "A shepherd-lord's sword, wolfsbane chased along the fuller in silver. Wolves fear the smell of it, and well they might.",
    { edge: { bane: { kin: "wolves", mult: 2.5 } }, mag: 1.8 }),
  weapon("sword", "Knight's Sword", 20, "#e2e6e8", blade(C.steel, C.gold), "Best Aldermouth steel with a gilt pommel, the kind of sword a knight is buried with. Its guard turns a blow as well as any buckler.",
    { defense: 2, charm: { block: 0.05 }, mag: 1.2 }),
  weapon("sword", "Thirsting Blade", 20, "#a02020", blade(C.crimson, C.dark), "A dark blade that drinks what it draws, and gives some of it back to the hand that holds it. Priests do not like it.",
    { charm: { drain: 0.15 }, mag: 2.4 }),
  weapon("sword", "Sunsteel Blade", 22, "#ffe08a", blade(C.gold, C.bright), "A golden blade of a steel nobody can make any more. It shines in the dark like a lantern and burns what it cuts.",
    { crit: 0.05, edge: { harm: { kind: "fire", damage: 6 } }, charm: { light: 5 }, mag: 2.6 }),
];

const GREATSWORDS: ItemDef[] = [
  weapon("greatsword", "Ironwood Waster", 11, "#9f7647", blade(C.hazel, C.hazel), "A wooden practice greatsword, heavy as the real thing. Every bruise it gives teaches its owner something.",
    { charm: { skills: { greatsword: 3 } }, mag: 1.5 }),
  weapon("greatsword", "Iron Greatsword", 15, "#9aa0a3", blade(C.dark), "A long plain blade of soft iron. It bends a little, and you bend it back."),
  weapon("greatsword", "Border Claymore", 18, "#c9ccc8", undefined, "The sword of the hill clans, with down-sloping quillons ending in rings. It has settled more boundary disputes than the courts."),
  weapon("greatsword", "Highland Claymore", 20, "#d6dde2", blade(C.bright, C.bronze), "Longer even than its border cousin. It reaches over a shield to the man behind it.",
    { edge: { reach: 0.3 }, mag: 1.2 }),
  weapon("greatsword", "Long Blade of the Watch", 20, "#b8c0c8", blade(C.steel, C.blue), "Carried on the Aldermouth walls to keep a breach. Its long ricasso can be gripped like a spear, and parries well.",
    { defense: 2, edge: { reach: 0.5 }, mag: 1.3 }),
  weapon("greatsword", "Flamberge", 22, "#d6dde2", blade(C.bright, C.gold), "A wavy blade, all flame-shaped curves. The cuts it leaves are ragged and slow to close.",
    { inflicts: { ailment: "bleed", chance: 0.3, seconds: 5, power: 2 }, mag: 1.4 }),
  weapon("greatsword", "Frostbrand", 22, "#9fe3f2", blade(C.ice, C.steel), "Rimed even in summer, and cold enough to burn. Whatever it strikes stiffens and slows.",
    { edge: { harm: { kind: "frost", damage: 5 } }, inflicts: { ailment: "slow", chance: 0.3, seconds: 4, power: 0.4 }, mag: 2 }),
  weapon("greatsword", "Gilded Greatsword", 23, "#f2dc8a", blade(C.gold, C.crimson), "A parade sword for a lord's champion, gilt all over. It turns out to cut just as well, and to draw coin like a lodestone draws iron.",
    { charm: { gold: 0.25 }, mag: 1.6 }),
  weapon("greatsword", "Giant-Slayer", 23, "#c9ccc8", blade(C.steel, C.bone), "A blade as long as a man, made for one work: ogres and trolls take it two and a half times as hard.",
    { edge: { bane: { kin: "giants", mult: 2.5 } }, mag: 1.8 }),
  weapon("greatsword", "Stormcaller", 24, "#fff2a0", blade(C.storm, C.blue), "When it is swung the air smells of rain. Lightning runs down its blade and on through a whole line of foes.",
    { edge: { harm: { kind: "shock", damage: 6, chain: 3 } }, mag: 2.4 }),
  weapon("greatsword", "Earthshaker", 25, "#a8a090", blade(C.dark, C.bronze), "A great broad blade weighted like a maul. Its blows shake the ground, and those near the one struck are thrown down too.",
    { edge: { burst: { radius: 2, share: 0.4, kind: "crush" }, knock: 2 }, mag: 2 }),
  weapon("greatsword", "Wyrmslayer", 26, "#d04a3a", blade(C.bright, C.crimson), "Forged for the old wars against the dragons and never lost. Dragons and wyverns take twice the harm, and its bearer half the burning.",
    { edge: { bane: { kin: "dragons", mult: 2 } }, charm: { resist: { fire: 0.3 } }, mag: 2.2 }),
];

const AXES: ItemDef[] = [
  weapon("axe", "Hatchet", 9, "#9aa0a3", haft(C.dark, C.ash), "A small axe for kindling and camp work. In a pinch, for other things."),
  weapon("axe", "Woodsman's Axe", 11, "#8c9396", haft(C.steel, C.hazel), "A forester's axe, the haft dark with years of hands. Trees come down faster for it.",
    { charm: { skills: { woodcutting: 4 } }, mag: 1.4 }),
  weapon("axe", "Hand Axe", 13, "#b0b6b8", undefined, "A light war axe, thin in the bit and quick in the hand."),
  weapon("axe", "Whirlwind Axe", 15, "#c4ccd2", haft(C.bright, C.blackwood), "A crescent-bladed axe on a long haft, made to be swung in a full circle. It cleaves through everything in its sweep, not just the first.",
    { edge: { hits: 9 }, mag: 2.2 }),
  weapon("axe", "Broad Axe", 17, "#9aa0a3", haft(C.steel, C.yew), "A broad heavy head that knocks a man off his feet when it doesn't take them off.",
    { edge: { knock: 2 }, mag: 1.1 }),
  weapon("axe", "Hearth Axe", 17, "#ff9a3c", haft(C.ember, C.darkLeather), "Quenched, the smith says, in a dragon's blood; more likely in something else. It glows like a coal and its cuts burn.",
    { edge: { harm: { kind: "fire", damage: 5 } }, mag: 1.8 }),
  weapon("axe", "Long-Hafted Axe", 18, "#b0b6b8", haft(C.steel, C.ash), "A war axe on a haft half again as long. It reaches nearly as far as a two-hander.",
    { edge: { reach: 0.4 }, mag: 1.2 }),
  weapon("axe", "Frostbitten Axe", 18, "#9fe3f2", haft(C.ice, C.grey), "Rime grows on its bit overnight. A cut from it numbs and slows.",
    { edge: { harm: { kind: "frost", damage: 4 } }, inflicts: { ailment: "slow", chance: 0.35, seconds: 3, power: 0.4 }, mag: 1.8 }),
  weapon("axe", "Thunder Axe", 19, "#fff2a0", haft(C.storm, C.dark), "Its head is iron from a fallen star. It strikes with a crack, and the lightning jumps.",
    { edge: { harm: { kind: "shock", damage: 5, chain: 2 }, knock: 1.5 }, mag: 2.1 }),
  weapon("axe", "Berserker's Axe", 20, "#a02020", haft(C.crimson, C.darkLeather), "Wielded in a red fury that forgets to guard: it hits harder and faster, and leaves you open.",
    { charm: { damage: 0.2, pace: 0.1, defense: -4 }, mag: 1.7 }),
  weapon("axe", "Troll-Hewer", 20, "#5e6e52", haft(C.troll, C.yew), "A broad axe whose bit is always hot. Trolls and ogres take it half again as hard, and a troll's wounds will not close after it.",
    { edge: { bane: { kin: "giants", mult: 1.5 }, harm: { kind: "fire", damage: 4 } }, mag: 2 }),
  weapon("axe", "Rune Axe", 21, "#b9a4ff", haft(C.violet, C.blackwood), "Dwarf-made, with a rune on each cheek that flares as it bites. Each blow bursts outward onto whoever stands near.",
    { edge: { burst: { radius: 1.8, share: 0.35, kind: "magic" } }, mag: 2.1 }),
  weapon("axe", "Dwarven War Axe", 23, "#c9ccc8", haft(C.bright, C.bronze), "Made under the mountain to fight the stone things that woke in the deep halls. It splits stone as if it were wood.",
    { crit: 0.08, edge: { bane: { kin: "stone", mult: 2.5 } }, mag: 1.5 }),
];

const DAGGERS: ItemDef[] = [
  weapon("dagger", "Belt Knife", 4, "#c9ccc8", blade(C.steel, C.hazel), "A plain knife for bread, rope and everything else. Everyone carries one."),
  weapon("dagger", "Poniard", 6, "#c9ccc8", undefined, "A slender four-sided blade with a small guard."),
  weapon("dagger", "Misericorde", 8, "#d6dde2", blade(C.bright, C.dark), "A long thin dagger for finding the gaps in plate. Knights carry them for the end of a fight.",
    { crit: 0.18 }),
  weapon("dagger", "Dagger of Speed", 7, "#f0e070", blade(C.bright, C.gold), "Feather-light, and enchanted to be quicker still: it strikes near twice as fast as a plain dagger.",
    { charm: { pace: 0.35 }, mag: 2.6 }),
  weapon("dagger", "Spider-Bane", 8, "#e8e6dc", blade(C.bright, C.bone), "A silver dagger made by a hedge-witch whose children the spiders took. Any spider it so much as scratches dies.",
    { edge: { bane: { kin: "spiders", slays: true } }, mag: 4 }),
  weapon("dagger", "Viper's Fang", 8, "#9ac060", blade(C.wyvern, C.darkLeather), "A hollow-ground blade with venom in the groove. It leaves its cut festering.",
    { inflicts: { ailment: "poison", chance: 0.5, seconds: 6, power: 3 }, mag: 1.8 }),
  weapon("dagger", "Serrated Dirk", 9, "#c9ccc8", blade(C.steel, C.leather), "Toothed like a saw along one edge. The wounds it leaves go on bleeding.",
    { inflicts: { ailment: "bleed", chance: 0.4, seconds: 6, power: 2 }, mag: 1.5 }),
  weapon("dagger", "Thief's Stiletto", 9, "#3a3d44", blade(C.dark, C.black), "Blackened so it will not glint. Its owner learns to walk as softly as it cuts.",
    { crit: 0.1, charm: { veil: 0.15, skills: { stealth: 3 } }, mag: 1.8 }),
  weapon("dagger", "Ember Knife", 10, "#ff9a3c", blade(C.ember, C.dark), "A short blade that is always warm, and sometimes too warm. Its cuts smoulder.",
    { edge: { harm: { kind: "fire", damage: 4 } }, mag: 1.8 }),
  weapon("dagger", "Icicle Dirk", 10, "#c4e6f2", blade(C.ice, C.steel), "A blade of clear ice that never melts. Where it goes in, the cold spreads.",
    { edge: { harm: { kind: "frost", damage: 3 } }, inflicts: { ailment: "slow", chance: 0.35, seconds: 3, power: 0.4 }, mag: 1.9 }),
  weapon("dagger", "Shadowfang", 13, "#56506a", blade(C.obsidian, C.black), "A black dagger that seems to drink the light about it. Its strikes come from nowhere, and land hard.",
    { crit: 0.2, charm: { veil: 0.2, damage: 0.1 }, mag: 2 }),
  weapon("dagger", "Starsilver Dagger", 14, "#d8c8ff", blade(C.violet, C.bright), "A mage's dagger of pale silver that hums when spells are spoken near it. It lends them a little strength.",
    { edge: { harm: { kind: "magic", damage: 4 } }, charm: { spellPower: 0.1, meRegen: 0.15 }, mag: 2 }),
  weapon("dagger", "Glass Dagger", 18, "#9fd0e0", blade(C.glass, C.bright), "A dagger of volcanic glass, sharper than any steel. It cuts terribly deep, and any blow might be its last.",
    { crit: 0.1, edge: { brittle: 0.12 }, mag: 0.4 }),
];

const STAFFS: ItemDef[] = [
  weapon("staff", "Shepherd's Crook", 6, "#a88a60", haft(C.dark, C.ash), "A long ash crook with a hooked head. Wolves have learned to keep their distance from shepherds who carry one.",
    { charm: { kinWard: { wolves: 0.15 } }, mag: 1.5 }),
  weapon("staff", "Pilgrim's Staff", 8, "#9f7647", haft(C.bronze, C.hazel), "A hazel staff with a scallop shell tied on, that has walked to every shrine on the island. It carries you along.",
    { charm: { speed: 0.05, hpRegen: 0.3 }, mag: 2 }),
  weapon("staff", "Friar's Staff", 11, "#7a6040", haft(C.steel, C.brown), "Iron-banded oak. Friars learn to fight with it on the roads, and to step aside from what they cannot stop.",
    { defense: 3, charm: { dodge: 0.08 }, mag: 1.4 }),
  weapon("staff", "Iron-Shod Staff", 12, "#8c9396", haft(C.dark, C.yew), "Iron at both ends and iron bands down its length. It hits like a mace at twice the reach.",
    { edge: { knock: 2 } }),
  weapon("staff", "Warden's Staff", 16, "#7ea0c8", haft(C.blue, C.blackwood), "A long staff of the forest wardens, shod in blued steel. Swung full round, it sweeps two foes at once.",
    { defense: 3, edge: { reach: 0.4, hits: 2 }, mag: 1.3 }),
  weapon("staff", "Hedge-Witch's Staff", 8, "#7fbf6a", haft(C.green, C.hazel), "Blackthorn wound with ivy that never withers. Beast-speech and healing come easier to the one who holds it.",
    { charm: { schools: { beasts: 2, healing: 2 }, meRegen: 0.2 }, mag: 3 }),
  weapon("staff", "Magister's Staff", 9, "#b9a4ff", haft(C.gold, C.blackwood), "A scholar's staff of black wood capped in gold, carved with the names of the masters who carried it before. It deepens the well.",
    { charm: { schools: { energy: 3 }, spellPower: 0.15, maxMe: 15 }, mag: 4 }),
  weapon("staff", "Staff of Sparks", 7, "#ffc04a", haft(C.ember, C.ash), "A young fire-caller's staff. It spits sparks as fast as you can point it, and soon has more.",
    { charged: { spell: "spark", charges: 20, rest: 8, recharge: 3 }, mag: 2.2 }),
  weapon("staff", "Staff of Frost", 8, "#9fe3f2", haft(C.ice, C.ash), "Pale birch shod in silver, rimed at the head. Ten shards of ice, then it must rest.",
    { charged: { spell: "frost_shard", charges: 10, rest: 12, recharge: 9 }, mag: 3 }),
  weapon("staff", "Staff of Storms", 10, "#fff2a0", haft(C.storm, C.blackwood), "Struck by lightning as a living tree and cut afterward. It throws the lightning back, six times over.",
    { charged: { spell: "lightning_bolt", charges: 6, rest: 20, recharge: 18 }, mag: 4.4 }),
  weapon("staff", "Staff of Deep Winter", 11, "#c4eef8", haft(C.bright, C.ice), "Its head is a lump of ice older than the island. It hurls lances of it that go through one foe into the next.",
    { charged: { spell: "ice_lance", charges: 5, rest: 25, recharge: 24 }, charm: { schools: { frost: 2 } }, mag: 4.8 }),
  weapon("staff", "Staff of the Burning Sky", 11, "#ff8a2a", haft(C.ember, C.obsidian), "A staff of charred black wood that roars when you point it. Four fireballs, and then a long cooling.",
    { charged: { spell: "fireball", charges: 4, rest: 25, recharge: 30 }, mag: 5.5 }),
];

const BOWS: ItemDef[] = [
  weapon("bow", "Short Bow", 5, "#a88a60", { wood: C.ash }, "A child's bow, or a poacher's: easy to draw and hide."),
  weapon("bow", "Ash Flatbow", 6, "#c4a070", { wood: C.ash }, "A flat-limbed bow of ash. Cheap, sturdy and forgiving."),
  weapon("bow", "Poacher's Bow", 7, "#4a3628", { wood: C.darkLeather }, "A short dark bow wrapped in sacking so it won't knock on branches. Its owner learns to go unseen.",
    { charm: { veil: 0.15, skills: { stealth: 2 } }, mag: 1.5 }),
  weapon("bow", "Horn Bow", 9, "#d4c8ac", { wood: C.bone }, "A short recurved bow of horn and sinew, after the steppe fashion. It shoots fast.",
    { charm: { pace: 0.12 }, mag: 1.4 }),
  weapon("bow", "Elm Longbow", 9, "#8a6440", { wood: C.brown }, "Elm is not yew, but in a pinch it shoots nearly as far, and far cheaper."),
  weapon("bow", "Deerstalker's Bow", 9, "#7a5e44", { wood: C.hazel }, "A hunter's bow, its grip worn smooth. It hits wild beasts hard, and the hunter who carries it dresses a carcass well.",
    { edge: { bane: { kin: "beasts", mult: 1.5 } }, charm: { skills: { skinning: 2, butchery: 2 } }, mag: 1.5 }),
  weapon("bow", "Composite Bow", 12, "#a88a60", { wood: C.tan }, "Laminated wood, horn and sinew, glued under a lacquer. Small for its strength, and true.",
    { crit: 0.05 }),
  weapon("bow", "Ember Bow", 12, "#ff9a3c", { wood: C.ember }, "A bow of scorched yew whose string glows. The arrows leave it burning.",
    { edge: { harm: { kind: "fire", damage: 4 } }, mag: 1.6 }),
  weapon("bow", "Frostwood Bow", 12, "#9fe3f2", { wood: C.ice }, "Cut from a tree that grew on the snow line. Its arrows fly cold, and whatever they strike slows.",
    { edge: { harm: { kind: "frost", damage: 3 } }, inflicts: { ailment: "slow", chance: 0.4, seconds: 3, power: 0.4 }, mag: 1.6 }),
  weapon("bow", "Yew Longbow", 13, "#c46a3a", { wood: C.yew }, "A man-high stave of the best yew, the sapwood on the back. The earl's archers shoot nothing else."),
  weapon("bow", "Stormbow", 14, "#fff2a0", { wood: C.storm }, "Its string hums before a storm. Lightning goes with each arrow, and leaps on from the one it strikes.",
    { edge: { harm: { kind: "shock", damage: 4, chain: 2 } }, mag: 1.8 }),
  weapon("bow", "Wyvernhorn Bow", 15, "#7a8a4a", { wood: C.wyvern }, "A great recurved bow made from a wyvern's horns. Some of the venom seems to have stayed in it.",
    { crit: 0.05, inflicts: { ailment: "poison", chance: 0.3, seconds: 6, power: 3 }, mag: 1.4 }),
  weapon("bow", "Earl's Greatbow", 16, "#6f4a2a", { wood: C.yew, brass: C.gold }, "The finest bow in Aldermouth, tipped in gilt horn, made for the earl himself. It needs a strong back and an archer worth it.",
    { crit: 0.1, mag: 1.3 }),
];

const WANDS: ItemDef[] = [
  weapon("wand", "Hazel Wand", 3, "#c08a52", wandLook(C.hazel, C.bronze), "A plain wand of hazel, a hedge-wizard's first. It shoots nothing, but the well fills faster while it is in hand.",
    { charm: { meRegen: 0.25 }, mag: 0.8 }),
  weapon("wand", "Willow Wand", 3, "#9ac090", wandLook(C.green, C.bright), "Weeping willow, silver-capped. Healers favour it.",
    { charm: { schools: { healing: 2 }, spellPower: 0.05 }, mag: 1.6 }),
  weapon("wand", "Rowan Wand", 3, "#d04a3a", wandLook(C.red, C.bronze), "Rowan, red-berried, against ill luck. Summoners say what they call comes surer through it.",
    { charm: { schools: { summoning: 2 }, maxMe: 8 }, mag: 1.6 }),
  weapon("wand", "Blackthorn Wand", 3, "#5d4a3a", wandLook(C.darkLeather, C.gold), "A crooked thorny wand that fire-callers swear by.",
    { charm: { schools: { fire: 2, energy: 1 } }, mag: 1.8 }),
  weapon("wand", "Holly Wand", 3, "#4a6b3e", wandLook(C.green, C.bright), "Evergreen holly, for those who work with winter's cold.",
    { charm: { schools: { frost: 2, energy: 1 } }, mag: 1.8 }),
  weapon("wand", "Wand of Sparks", 2, "#ffc04a", wandLook(C.ember, C.gold), "A stub of a wand that spits a dozen sparks and is ready again in no time.",
    { charged: { spell: "spark", charges: 12, rest: 8, recharge: 4 }, mag: 1.2 }),
  weapon("wand", "Wand of Searing", 2, "#ff7a2a", wandLook(C.ember, C.bronze), "Six searing darts that set whatever they strike alight.",
    { charged: { spell: "searing_dart", charges: 6, rest: 12, recharge: 14 }, mag: 2 }),
  weapon("wand", "Wand of Volleys", 2, "#b9a4ff", wandLook(C.violet, C.gold), "Each wave of it looses three darts of light at once. Four waves, then it rests.",
    { charged: { spell: "missile_volley", charges: 4, rest: 15, recharge: 15 }, mag: 2.4 }),
  weapon("wand", "Wand of Fire", 2, "#ff9a3c", wandLook(C.ember, C.dark), "Three firebolts in a stick of charred oak. Mind your eyebrows.",
    { charged: { spell: "firebolt", charges: 3, rest: 20, recharge: 25, power: 0.9 }, mag: 2.8 }),
  weapon("wand", "Wand of Lightning", 2, "#fff2a0", wandLook(C.storm, C.steel), "A twisted iron wand that crackles in the hand. Four bolts of lightning, each leaping on.",
    { charged: { spell: "lightning_bolt", charges: 4, rest: 15, recharge: 18 }, mag: 3 }),
  weapon("wand", "Wand of Ice", 2, "#c4eef8", wandLook(C.ice, C.bright), "A wand of clear ice in a silver sleeve. Three lances, that go through what they strike.",
    { charged: { spell: "ice_lance", charges: 3, rest: 20, recharge: 25 }, mag: 3.6 }),
  weapon("wand", "Wand of Chains", 2, "#fff2a0", wandLook(C.storm, C.gold), "Two charges of chain lightning, sealed in a gilt rod. Kept for the very worst of days.",
    { charged: { spell: "chain_lightning", charges: 2, rest: 25, recharge: 40 }, mag: 5 }),
  weapon("wand", "Wand of Fireballs", 2, "#ff8a2a", wandLook(C.obsidian, C.gold), "Black glass in a gold cage, warm as a hearthstone. Two fireballs in it, and a long wait for more.",
    { charged: { spell: "fireball", charges: 2, rest: 25, recharge: 40 }, mag: 5.5 }),
];

// ------------------------------------------------------------------ armour

const HEAD: ItemDef[] = [
  armour("head", "Woollen Hood", 1, "#8a8a84", "coif", { mail: C.grey }, "A thick grey hood with a long liripipe. Keeps the winter off your ears.",
    { charm: { resist: { frost: 0.2 } }, mag: 2 }),
  armour("head", "Owl-Feather Hood", 2, "#a89a80", "coif", { mail: C.tan }, "A hunter's hood stitched with soft owl feathers. Its wearer comes and goes without a sound.",
    { charm: { veil: 0.15, skills: { stealth: 3 } }, mag: 3 }),
  armour("head", "Scholar's Cap", 0, "#4a2e64", undefined, undefined, "A velvet cap of the kind masters wear in Aldermouth. Thoughts come clearer under it, and spells with them.",
    { charm: { maxMe: 10, meRegen: 0.15 }, value: 180 }),
  armour("head", "Miner's Kettle Hat", 4, "#9aa0a3", "kettle_hat", { iron: C.dark }, "A dented kettle hat with a candle-cup riveted to the brim, from the old workings. It lights the way below.",
    { charm: { light: 5 }, mag: 1.8 }),
  armour("head", "Bronze Helm", 4, "#a8782e", "helm", { iron: C.bronze }, "An old-fashioned helm of beaten bronze with a nasal. It still works."),
  armour("head", "Spangenhelm", 5, "#9aa0a3", "helm", { iron: C.steel }, "Iron plates riveted into bands, with cheek guards. The soldier's helm of the last war."),
  armour("head", "Huntsman's Helm", 5, "#8a7c60", "helm", { iron: C.bone }, "A light helm with a brow of carved antler. Huntsmen swear it steadies their aim.",
    { charm: { skills: { bow: 3, foraging: 2 } }, mag: 1.6 }),
  armour("head", "Helm of the Salamander", 5, "#ff9a3c", "helm", { iron: C.ember }, "A helm enamelled with salamanders in flames. Fire-callers who wear it find their spells come hotter.",
    { charm: { schools: { fire: 2 }, resist: { fire: 0.15 } }, mag: 2.6 }),
  armour("head", "Bascinet", 7, "#4a6e9a", "helm", { iron: C.blue }, "A close helm of blued steel, rounded to turn blows aside."),
  armour("head", "Gilded Helm", 8, "#cda546", "helm", { iron: C.gold }, "A captain's helm, parcel-gilt. It makes the men behind you braver, and it turns a blade.",
    { charm: { kinWard: { outlaws: 0.2 } }, mag: 1.4 }),
  armour("head", "Great Helm", 9, "#5d6068", "helm", { iron: C.dark }, "A flat-topped helm that covers the whole head, with slits to see through. Nothing gets in; not much is seen out."),
  armour("head", "Helm of the Mountain King", 10, "#c4ccd2", "helm", { iron: C.bright }, "Dwarf-work from the Burnt Hall, light as felt and hard as anvils. Clubs and stones skid off it.",
    { charm: { resist: { crush: 0.2 } }, mag: 1.5 }),
];

const BODY: ItemDef[] = [
  armour("body", "Forester's Tunic", 1, "#4a6b3e", undefined, { tunic: C.green }, "Green wool, cut short for the woods. Its wearer blends into the leaves and knows the woods' goods.",
    { charm: { veil: 0.1, skills: { foraging: 2, woodcutting: 2 } }, value: 120 }),
  armour("body", "Mage's Robe", 1, "#6e4a90", undefined, { tunic: C.purple }, "A long violet robe, its hem stitched with signs in silver thread. It does little against blades and much for spells.",
    { charm: { maxMe: 15, spellPower: 0.1 }, value: 420 }),
  armour("body", "Traveller's Coat", 2, "#7a5e44", undefined, { tunic: C.brown }, "A heavy riding coat of oiled wool, warm in the worst weather.",
    { charm: { resist: { frost: 0.15 } }, value: 110 }),
  armour("body", "Brigandine", 6, "#4a3628", "hauberk", { mail: C.darkLeather }, "Small steel plates riveted inside a leather coat, the rivet-heads gilt. Light for what it stops."),
  armour("body", "Troll-Hide Jerkin", 7, "#5e6e52", "hauberk", { mail: C.troll }, "Cured troll hide, still green-grey and faintly warm. Something of the troll's mending stays in it: wounds close while you wear it.",
    { charm: { hpRegen: 0.5 }, mag: 2 }),
  armour("body", "Scale Hauberk", 9, "#a8782e", "hauberk", { mail: C.bronze }, "Bronze scales laced over a leather coat, like a fish. It rustles as you walk."),
  armour("body", "Wyvern-Scale Shirt", 11, "#7a8a4a", "hauberk", { mail: C.wyvern }, "A shirt of overlapping wyvern scales, harder than horn. Venom never gets through it.",
    { charm: { resist: { fire: 0.2 }, ward: { poison: 0.5 } }, mag: 1.6 }),
  armour("body", "Knight's Plate", 15, "#d6dde2", "breastplate", { iron: C.bright }, "A full cuirass of polished steel. Little gets through; you walk a little slower for it.",
    { charm: { speed: -0.05 } }),
  armour("body", "Dragonscale Cuirass", 16, "#a02020", "breastplate", { iron: C.crimson }, "Plates of dragon scale set on steel, oxblood red and warm. The fire that made it cannot hurt its wearer half so much.",
    { charm: { resist: { fire: 0.5 } }, mag: 1.4 }),
];

const HANDS: ItemDef[] = [
  armour("hands", "Archer's Bracer", 1, "#a8743f", "bracers", { leather: C.leather }, "A single stiff leather guard for the bow arm, worn smooth by the string.",
    { charm: { skills: { bow: 2 } }, mag: 3 }),
  armour("hands", "Fisher's Mitts", 1, "#8a8a84", undefined, undefined, "Fingerless wool mitts, salt-stiff. The hands stay warm and the line stays felt.",
    { charm: { skills: { fishing: 3 } }, value: 90 }),
  armour("hands", "Forager's Gloves", 1, "#7a6c52", undefined, undefined, "Thin goatskin gloves, thorn-proof. Nettles, brambles, anything.",
    { charm: { skills: { foraging: 3 } }, value: 90 }),
  armour("hands", "Skinner's Gloves", 1, "#5b3429", undefined, undefined, "Greasy leather gloves stained to the wrist. A skinner's hands know the work.",
    { charm: { skills: { skinning: 3, butchery: 2 } }, value: 100 }),
  armour("hands", "Quickhand Gloves", 1, "#d4b88a", undefined, undefined, "Kid gloves with a little spell sewn into each fingertip. Everything you do with your hands comes faster.",
    { charm: { pace: 0.1 }, value: 320 }),
  armour("hands", "Brawler's Wraps", 2, "#dcd6c8", "bracers", { leather: C.white }, "Linen wound tight over the knuckles and forearms, the way the dockside fighters wear them.",
    { charm: { skills: { brawling: 4 }, damage: 0.05 }, mag: 3 }),
  armour("hands", "Smith's Gauntlets", 3, "#4a3628", "bracers", { leather: C.darkLeather }, "Thick scorched leather to the elbow. A forge's heat hardly reaches through.",
    { charm: { resist: { fire: 0.25 } }, mag: 1.6 }),
  armour("hands", "Bronze Vambraces", 4, "#a8782e", "bracers", { leather: C.bronze }, "Hinged bronze forearm guards in the old style."),
  armour("hands", "Gauntlets of Precision", 4, "#c4ccd2", "bracers", { leather: C.bright }, "Articulated steel gauntlets with fingers fine as a jeweller's. Blows land where they are meant to.",
    { charm: { crit: 0.08 }, mag: 2 }),
  armour("hands", "Blued Gauntlets", 5, "#4a6e9a", "bracers", { leather: C.blue }, "Gauntlets of blued steel plates over mail."),
  armour("hands", "Stone Gauntlets", 6, "#8a8680", "bracers", { leather: C.grey }, "Heavy as the name. A shield held in them hardly moves.",
    { charm: { block: 0.06 }, mag: 1.3 }),
];

const LEGS: ItemDef[] = [
  armour("legs", "Linen Breeches", 1, "#dcd6c8", undefined, { hose: C.white }, "Cool undyed linen, for summer roads."),
  armour("legs", "Shadow Hose", 1, "#2e2e34", undefined, { hose: C.black }, "Close-fitting black hose that make no sound. Night-walkers wear them.",
    { charm: { veil: 0.15 }, value: 200 }),
  armour("legs", "Riding Breeches", 1, "#7a5e44", undefined, { hose: C.brown }, "Leather-seated breeches for long days in the saddle.",
    { charm: { skills: { riding: 3 } }, value: 90 }),
  armour("legs", "Padded Chausses", 2, "#a39475", undefined, { hose: C.tan }, "Quilted linen leggings, as a gambeson for the legs."),
  armour("legs", "Wader's Leggings", 2, "#4a3628", undefined, { hose: C.darkLeather }, "Tarred leather to the hip, laced to the belt. Water, bog and mud make no difference to the one who wears them.",
    { charm: { wade: true }, mag: 6 }),
  armour("legs", "Bronze Greaves", 5, "#a8782e", "greaves", { iron: C.bronze }, "Bronze plates from knee to ankle in the old style."),
  armour("legs", "Scale Chausses", 5, "#a8782e", "chausses", { mail: C.bronze }, "Bronze scales on leather, from hip to ankle."),
  armour("legs", "Greaves of the Stag", 6, "#c4b898", "greaves", { iron: C.bone }, "Light greaves engraved with leaping stags. They lend the legs a stag's spring.",
    { charm: { speed: 0.08 }, mag: 1.6 }),
  armour("legs", "Blued Greaves", 7, "#4a6e9a", "greaves", { iron: C.blue }, "Cuisses and greaves of blued steel."),
  armour("legs", "Dragonscale Greaves", 9, "#a02020", "greaves", { iron: C.crimson }, "Dragon scale on steel from hip to ankle. They shed fire.",
    { charm: { resist: { fire: 0.2 } }, mag: 1.3 }),
];

const FEET: ItemDef[] = [
  armour("feet", "Pilgrim's Sandals", 0, "#a39475", undefined, { shoes: C.tan }, "Worn sandals that have walked to every shrine on the island. Walking in them is restful.",
    { charm: { speed: 0.05, hpRegen: 0.2 }, value: 150 }),
  armour("feet", "Dancer's Shoes", 0, "#9a78c0", undefined, { shoes: C.purple }, "Soft velvet slippers. Light feet slip a blow as easily as a partner.",
    { charm: { dodge: 0.08 }, value: 260 }),
  armour("feet", "Hobnailed Boots", 2, "#4a3628", undefined, { shoes: C.darkLeather }, "Heavy boots studded under the sole. They grip on wet stone."),
  armour("feet", "Fur-Lined Boots", 1, "#b8a080", undefined, { shoes: C.tan }, "Sheepskin inside and out. Toes stay warm in the snow.",
    { charm: { resist: { frost: 0.25 } }, value: 120 }),
  armour("feet", "Poacher's Boots", 1, "#3a2a1e", undefined, { shoes: C.brown }, "Soft-soled boots with the nails pulled out. Not a twig cracks.",
    { charm: { veil: 0.15, skills: { stealth: 2 } }, value: 200 }),
  armour("feet", "Huntsman's Boots", 2, "#5b3429", undefined, { shoes: C.leather }, "Tall boots for days on the hill. The huntsman goes further and sees more.",
    { charm: { speed: 0.05, skills: { foraging: 2 } }, value: 180 }),
  armour("feet", "Marsh Boots", 2, "#2f4a2c", undefined, { shoes: C.green }, "Tall boots, tarred and greased. Fen folk walk through bog and shallows in them as on a road.",
    { charm: { wade: true }, value: 320 }),
  armour("feet", "Seven-League Boots", 2, "#d8aa5a", undefined, { shoes: C.bronze }, "Boots of speed out of the old tales, buckled in gilt. Every stride goes further than it should.",
    { charm: { speed: 0.2 }, value: 900 }),
  armour("feet", "Firewalker Boots", 2, "#c4501c", undefined, { shoes: C.ember }, "Red leather boots that do not scorch. The ground may burn; you will hardly feel it.",
    { charm: { resist: { fire: 0.2 }, ward: { burn: 0.5 } }, value: 380 }),
  armour("feet", "Mountain Boots", 3, "#6a5038", undefined, { shoes: C.darkLeather }, "Stiff boots for rock and scree. Hard to knock off your feet, hard to slow.",
    { charm: { ward: { slow: 0.5, stun: 0.3 } }, mag: 2 }),
  armour("feet", "Fen-Strider's Boots", 3, "#4a6b3e", undefined, { shoes: C.jade }, "Green boots of a fen-warden, charmed against the marsh: they stride over bog and shallows and keep out the leech's sting.",
    { charm: { wade: true, ward: { poison: 0.3 }, kinWard: { mire: 0.15 } }, mag: 4 }),
  armour("feet", "Iron Sabatons", 4, "#9aa0a3", undefined, { shoes: C.steel }, "Laminated iron shoes, laced over leather."),
  armour("feet", "Steel Sabatons", 6, "#d6dde2", undefined, { shoes: C.bright }, "Polished steel shoes with a pointed toe, a knight's."),
];

const SHIELDS: ItemDef[] = [
  armour("off", "Leather Buckler", 2, "#80502f", "buckler", { wood: C.leather, iron: C.leather }, "A fist-shield of boiled leather. Better than nothing."),
  armour("off", "Iron Buckler", 4, "#9aa0a3", "buckler", { wood: C.steel }, "A small round shield of iron, quick to put in the way.",
    { charm: { block: 0.05 }, mag: 1.2 }),
  armour("off", "Duelling Buckler", 4, "#d6dde2", "buckler", { wood: C.bright, iron: C.gold }, "A bright steel buckler for the fencing floor. It catches more blows than its size would say.",
    { charm: { block: 0.1 }, mag: 1.6 }),
  armour("off", "Spiked Buckler", 4, "#5d6068", "buckler", { wood: C.dark, iron: C.bright }, "A buckler with a long spike in its boss. Whoever strikes at you hurts themselves on it.",
    { charm: { thorns: 4 }, mag: 1.6 }),
  armour("off", "Hide Shield", 5, "#5e544a", "round_shield", { cape: C.brown }, "Boar hide stretched over a wicker frame. Arrows lodge in it and go no further.",
    { charm: { resist: { pierce: 0.1 } }, mag: 1.2 }),
  armour("off", "Iron-Rimmed Shield", 7, "#9aa0a3", "round_shield", { cape: C.grey }, "Linden boards bound in an iron rim, painted grey. A soldier's shield."),
  armour("off", "Mirror Shield", 8, "#f0f4f6", "round_shield", { cape: C.bright }, "Polished silver over steel. Spells glance off it like sunlight.",
    { charm: { resist: { magic: 0.3, shock: 0.2 } }, mag: 1.6 }),
  armour("off", "Salamander Shield", 8, "#ff9a3c", "round_shield", { cape: C.ember }, "Painted with a salamander in its flames, and fireproofed by more than paint.",
    { charm: { resist: { fire: 0.35 } }, mag: 1.4 }),
  armour("off", "Warden's Shield", 9, "#4a6e9a", "round_shield", { cape: C.blue }, "A round shield of the forest wardens, painted blue with a white tree."),
  armour("off", "Troll-Hide Shield", 9, "#5e6e52", "round_shield", { cape: C.troll }, "Troll hide over oak, still faintly warm. Clubs and hammers bounce off it.",
    { charm: { resist: { crush: 0.2 } }, mag: 1.3 }),
  armour("off", "Earl's Shield", 11, "#cda546", "round_shield", { cape: C.gold }, "The earl's colours, gold on blue, over steel. Carried by his household knights; given to few others.",
    { charm: { block: 0.08 }, mag: 1.3 }),
  armour("off", "Dragonscale Shield", 12, "#a02020", "round_shield", { cape: C.crimson }, "A round of dragon scale on a steel frame. It has turned dragon-fire before.",
    { charm: { resist: { fire: 0.3 } }, mag: 1.3 }),
];

// ------------------------------------------------------------------ jewellery

const RINGS: ItemDef[] = [
  jewel("ring", "Copper Band", 30, "#c47f5d", { defense: 1 }, "A plain copper ring. Farm folk wear them against aches and bad luck."),
  jewel("ring", "Ring of Might", 260, "#c8743a", { damage: 0.08 }, "A heavy iron ring set with a garnet. The arm that wears it hits harder."),
  jewel("ring", "Ring of Warding", 240, "#a0a060", { defense: 3 }, "A ring of twisted silver and iron that hardens the skin a little, like a potion of oak-skin that never wears off."),
  jewel("ring", "Ring of Swiftness", 300, "#f0e070", { speed: 0.1 }, "A thin gold ring set with a yellow topaz. Feet go lighter."),
  jewel("ring", "Ring of Quickness", 320, "#e0d0a0", { pace: 0.1 }, "Silver set with a chip of quartz that flickers. Your blows come round sooner."),
  jewel("ring", "Ring of Precision", 340, "#ff6060", { crit: 0.06 }, "A ruby cut to a point. Strikes find the soft places."),
  jewel("ring", "Ring of Mending", 380, "#7fdc6a", { hpRegen: 0.5 }, "A green jasper ring, warm as a hand. Small wounds close on their own while you wear it."),
  jewel("ring", "Ring of the Wellspring", 360, "#7a9aff", { meRegen: 0.3 }, "A sapphire as deep as a well. ME comes back faster."),
  jewel("ring", "Ring of Depths", 360, "#5a5adc", { maxMe: 15 }, "A dark blue stone in old gold. The well of ME runs deeper."),
  jewel("ring", "Salamander Ring", 420, "#ff8a2a", { resist: { fire: 0.5 } }, "A gold ring shaped as a salamander biting its tail. Fire does only half its harm to the wearer."),
  jewel("ring", "Ring of the North Wind", 400, "#9fe3f2", { resist: { frost: 0.5 } }, "White gold set with a moonstone, cold to the touch. Frost does only half its harm."),
  jewel("ring", "Ring of the Lodestone", 400, "#fff2a0", { resist: { shock: 0.5 } }, "An iron ring set with a lodestone. Lightning goes round its wearer and into the ground."),
  jewel("ring", "Wolfbane Ring", 520, "#9aa0a4", { kinWard: { wolves: 1 } }, "A silver ring with a sprig of wolfsbane under crystal. No wolf's bite can harm its wearer."),
  jewel("ring", "Spiderward Ring", 440, "#e8e6dc", { kinWard: { spiders: 0.5 }, ward: { grab: 0.5 } }, "A ring of woven silver wire, like a web. Spiders' fangs glance off, and webs often part before it."),
  jewel("ring", "Ring of the Adder", 340, "#9ac060", { ward: { poison: 0.75 } }, "A ring of two bronze snakes biting their tails. Venom seldom takes."),
  jewel("ring", "Ring of the Eel", 380, "#5d5a3a", { ward: { grab: 1 } }, "A slippery ring of eel-skin and silver. No tongue, web or root can hold the one who wears it."),
  jewel("ring", "Ring of Thorns", 300, "#7fbf6a", { thorns: 5 }, "A ring of silver briars with points on the inside, they say, and outside too. Whoever strikes the wearer is pricked."),
  jewel("ring", "Ring of the Leech", 460, "#8a2a34", { drain: 0.08 }, "A dark red stone like a drop of blood. Some of the harm you do comes back to you as health."),
  jewel("ring", "Shadow Ring", 360, "#56506a", { veil: 0.2, skills: { stealth: 2 } }, "A smoky crystal that seems to swallow light. Creatures notice its wearer from much less far."),
  jewel("ring", "Fisher's Ring", 160, "#4a7a8a", { skills: { fishing: 4 } }, "A pewter ring with a fish on it, worn by fishers on every coast. The fish come."),
  jewel("ring", "Forager's Ring", 160, "#7fbf6a", { skills: { foraging: 4 } }, "Wood and silver, with a sprig of rue inlaid. The eyes find what grows."),
  jewel("ring", "Ember Ring", 380, "#ff9a3c", { schools: { fire: 2 } }, "A fire opal that flickers from inside. Fire spells come readier."),
  jewel("ring", "Rime Ring", 380, "#c4e6f2", { schools: { frost: 2 } }, "A ring of clear crystal, always cold. Frost spells come readier."),
  jewel("ring", "Miser's Ring", 300, "#e8c040", { gold: 0.3 }, "A gold ring worn thin by counting. Coin finds its way to the wearer's purse."),
  jewel("ring", "Scholar's Ring", 400, "#d8c49a", { xp: 0.1 }, "An old ring with a tiny book carved on its bezel. Its wearer learns more from every fight."),
];

const NECKS: ItemDef[] = [
  jewel("neck", "Hare's-Foot Charm", 60, "#9a7a58", { dodge: 0.05, speed: 0.05 }, "A hare's foot on a leather thong, for luck and quick feet."),
  jewel("neck", "Bear-Claw Necklace", 140, "#d4c8ac", { damage: 0.05, defense: 2 }, "Three bear claws on a cord. A hunter's boast, and a hunter's strength."),
  jewel("neck", "Pilgrim's Token", 120, "#c8b89a", { hpRegen: 0.3, xp: 0.05 }, "A lead badge from a shrine, worn smooth by thumbs. Travellers say it mends them on the road."),
  jewel("neck", "Amulet of Health", 280, "#c8423a", {}, "A garnet in a gold cage on a chain. The heart beats stronger under it.", { maxHp: 15 }),
  jewel("neck", "Amulet of Vigour", 420, "#7fdc6a", { hpRegen: 0.8 }, "A green stone that pulses faintly. Wounds close as you fight."),
  jewel("neck", "Amulet of the Mind", 420, "#b98aff", { maxMe: 25, meRegen: 0.2 }, "An amethyst on a silver chain. The well runs deep and fills fast."),
  jewel("neck", "Witch's Eye", 480, "#c45ae0", { spellPower: 0.12 }, "A glass eye in a silver mount, that seems to look about on its own. Spells cast under it go harder."),
  jewel("neck", "Glowstone Pendant", 220, "#ffe8a0", { light: 6 }, "A pale stone that glows like a candle in the dark. Bats keep away from it."),
  jewel("neck", "Amber Amulet", 360, "#e8a020", { ward: { poison: 1, fever: 1 } }, "A lump of amber with a fly caught in it. Venom and fever cannot take the one who wears it."),
  jewel("neck", "Torc of the Hearth", 360, "#d8aa5a", { resist: { frost: 0.3, fire: 0.2 } }, "A bronze torc that keeps an even warmth. Neither cold nor flame bites as deep."),
  jewel("neck", "Storm Amulet", 400, "#fff2a0", { resist: { shock: 0.6 }, schools: { energy: 1 } }, "A twist of glass from where lightning struck sand. It drinks lightning."),
  jewel("neck", "Steel Gorget", 260, "#aeb3b0", { defense: 4 }, "A collar of steel plates to guard the throat. Not jewellery, quite.", { icon: "amulet" }),
  jewel("neck", "Collar of Iron", 300, "#6e6c68", { ward: { stun: 1 }, defense: 2 }, "A plain iron collar, like a hound's, charmed so its wearer cannot be dazed."),
  jewel("neck", "Wolfhide Collar", 320, "#7a7f84", { kinWard: { wolves: 0.5 }, speed: 0.05 }, "A collar of grey wolf fur. Wolves take its wearer for one of their own, and bite half as hard."),
  jewel("neck", "Huntsman's Collar", 340, "#8a6040", { kinWard: { beasts: 0.3 }, skills: { skinning: 2 } }, "Stag leather set with boar tusks. Wild beasts do less harm to its wearer."),
  jewel("neck", "Bramble Torc", 340, "#5a8a3a", { thorns: 8 }, "A torc of living briar that never dies back. Whoever strikes its wearer is torn."),
  jewel("neck", "Bloodstone Amulet", 520, "#8a1a2a", { drain: 0.1 }, "A green stone flecked with red. Some of the harm you do comes back to you."),
  jewel("neck", "Thief's Locket", 380, "#46464e", { veil: 0.25, gold: 0.15 }, "A black locket that holds nothing. Purses open to its wearer, and eyes pass over them."),
  jewel("neck", "Heartwood Amulet", 400, "#7a5e44", { schools: { beasts: 2, healing: 1 } }, "A disc of oak heartwood carved with a running hart. The wild listens to its wearer."),
  jewel("neck", "Summoner's Chain", 420, "#cfe9a8", { schools: { summoning: 2 }, maxMe: 10 }, "A chain of little silver links, each a different shape. What it calls comes surer."),
  jewel("neck", "Fen-Walker's Charm", 300, "#4a6b3e", { wade: true, ward: { poison: 0.3 } }, "A reed charm wound with green thread. Bog and shallows do not slow its wearer."),
  jewel("neck", "Fisher's Charm", 180, "#6a8a9a", { skills: { fishing: 3 }, wade: true }, "A carved fish-bone on a cord. Its wearer wades out to the best water without a thought."),
  jewel("neck", "Wyvern-Tooth Necklace", 480, "#a8b870", { kinWard: { dragons: 0.3 }, resist: { fire: 0.15 } }, "A wyvern's tooth on a gold chain. Its kin do less harm to the one who wears it."),
  jewel("neck", "Stoneheart Amulet", 480, "#8a8680", { kinWard: { giants: 0.3 }, resist: { crush: 0.25 } }, "A grey stone heart, heavy for its size. Clubs and fists land soft on its wearer."),
];

// ------------------------------------------------------------------ all of it

/** An item's id: its name in snake case, without apostrophes (docs/player.md). */
export function idOf(name: string): string {
  return name.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

export const GEAR_ITEMS: Record<string, ItemDef> = Object.fromEntries(
  [...SWORDS, ...GREATSWORDS, ...AXES, ...DAGGERS, ...STAFFS, ...BOWS, ...WANDS, ...HEAD, ...BODY, ...HANDS, ...LEGS, ...FEET, ...SHIELDS, ...RINGS, ...NECKS]
    .map((d) => [idOf(d.name), d]),
);
