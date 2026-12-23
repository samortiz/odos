// Weapons: how each kind of weapon is used (WEAPONS), and every weapon there is as an item
// (WEAPON_ITEMS, merged into ITEMS through gear.ts).
//
// The explorer's sheet has one attack per kind of weapon, and a guard for the two-handed
// ones (render.toml, humanoid_sword). Its state machine is written for the sword; a weapon's
// `states` plays its own states in place of the sword's (Animator.alias), so "swing" becomes
// "chop" with an axe and "guard" becomes "guard_staff" with a staff.

import type { AttackDef, WeaponDef, WeaponKind } from "../defs";
import type { Icon, ItemDef, Look } from "../rpg";
import { DEFS } from "./creatures";
import { C, type Extra, blade, haft, wandLook } from "./gear_makers";

const strike = (state: string, hitFrame: number, range: number, arc: number, knockback: number): AttackDef => ({
  state, hitFrame, range, arc, damage: [0, 0], cooldown: 0, knockback,
});

export const WEAPONS: Record<WeaponKind, WeaponDef> = {
  sword: { states: {}, attack: DEFS.explorer.attack, twoHanded: false, kind: "cut" },
  // Heavier in the head than a sword: harder blows, a little slower (1.05 s a chop).
  axe: { states: { swing: "chop" }, attack: strike("chop", 6, 0.9, 110, 3.5), twoHanded: false, kind: "cut", pace: 0.94 },
  // Tools first: heavy, slow, and poor in a fight. Swung as the axe is.
  pick: { states: { swing: "chop" }, attack: strike("chop", 6, 0.9, 80, 2.5), twoHanded: false, kind: "pierce", pace: 0.8 },
  hammer: { states: { swing: "chop" }, attack: strike("chop", 6, 0.75, 90, 3), twoHanded: false, kind: "crush", pace: 0.94 },
  // Quick little thrusts, about twice a sword's (0.62 s a stab).
  dagger: { states: { swing: "stab" }, attack: strike("stab", 4, 0.6, 50, 1), twoHanded: false, kind: "pierce", pace: 2 },
  // Both hands on a long grip: a slow, wide cut that reaches past a sword's.
  greatsword: {
    states: { guard: "guard_greatsword", swing: "greatsword_swing" },
    attack: strike("greatsword_swing", 6, 1.25, 150, 4),
    twoHanded: true,
    kind: "cut",
    // Slow to swing (1.1 s a cut, against a sword's 0.88).
    pace: 0.64,
  },
  // Held near the butt and swept at full stretch: the longest reach in hand.
  staff: {
    states: { guard: "guard_staff", swing: "staff_swing" },
    attack: strike("staff_swing", 6, 1.75, 150, 3),
    twoHanded: true,
    kind: "crush",
  },
  bow: {
    states: { guard: "guard_bow", swing: "shoot" },
    // range is how near the player walks to a clicked target before loosing.
    attack: { ...strike("shoot", 7, 9, 0, 1), atOnce: true },
    twoHanded: true,
    kind: "pierce",
    shot: { speed: 22, range: 14 },
  },
  // Pointed and thrust like a dagger: a charged wand looses its spell (an item's `charged`,
  // rpg.ts); a spent one is only a poke.
  wand: { states: { swing: "stab" }, attack: strike("stab", 4, 0.6, 50, 0.5), twoHanded: false, kind: "pierce" },
  fist: { states: { swing: "punch" }, attack: strike("punch", 3, 0.5, 70, 1), twoHanded: false, kind: "crush" },
};

const LAYER: Record<WeaponKind, string | undefined> = {
  sword: "sword", greatsword: "greatsword", axe: "axe", pick: "pickaxe", hammer: "hammer", dagger: "dagger", staff: "staff", bow: "bow", wand: "dagger", fist: undefined,
};
const ICON: Record<WeaponKind, Icon> = {
  sword: "sword", greatsword: "greatsword", axe: "axe", pick: "pick", hammer: "hammer", dagger: "dagger", staff: "staff", bow: "bow", wand: "wand", fist: "sword",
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

// ------------------------------------------------------------------ the weapons

const SWORDS: ItemDef[] = [
  weapon("sword", "Rusty Falchion", 10, "#a8743f", blade(C.rust), "Goblin-made, heavy at the tip and pitted with rust.", { value: 40 }),
  weapon("sword", "Short Sword", 12, "#c9ccc8", undefined, "A plain double-edged blade, good for cut and thrust.", { value: 300 }),
  weapon("sword", "Long Sword", 16, "#e2e6e8", blade(C.steel), "A longer grip for a second hand when it is needed.", { value: 540 }),
  weapon("sword", "Steel Sword", 13, "#c9ccc8", undefined, "A knight's plain sidearm, cross-hilted and well balanced. Nothing fancy; nothing wrong with it either."),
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
  // Two-handed swords: no shield with them.
  weapon("greatsword", "Old Two-Hander", 17, "#9aa0a3",
    blade(["#2f3138", "#50545c", "#7a7f84", "#9a9e9c"], ["#3a2a1e", "#5a3e28", "#7a5636", "#9a7048"]),
    "A border soldier's blade, notched and reground. The grip has been rewound more than once.", { value: 600 }),
  weapon("greatsword", "Two-Handed Sword", 21, "#d6dde2", blade(C.steel), "Near as tall as your shoulder, with a grip for both fists and wide quillons. Slow to swing, and nothing stands in its way.",
    { value: 700 }),
  weapon("greatsword", "Dragonbone Greatsword", 24, "#e0d4b8", undefined, "A two-handed blade ground from a dragon's bone, pale as ivory and warm in the hand. Its cuts sometimes catch fire.",
    { crit: 0.1, inflicts: { ailment: "burn", chance: 0.3, seconds: 3, power: 3 }, value: 1000 }),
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
  weapon("greatsword", "Giant-Slayer", 23, "#c9ccc8", blade(C.steel, C.bone), "A blade as long as a man, made for one work: ogres, trolls and ettins take it two and a half times as hard.",
    { edge: { bane: { kin: "giants", mult: 2.5 } }, mag: 1.8 }),
  weapon("greatsword", "Stormcaller", 24, "#fff2a0", blade(C.storm, C.blue), "When it is swung the air smells of rain. Lightning runs down its blade and on through a whole line of foes.",
    { edge: { harm: { kind: "shock", damage: 6, chain: 3 } }, mag: 2.4 }),
  weapon("greatsword", "Earthshaker", 25, "#a8a090", blade(C.dark, C.bronze), "A great broad blade weighted like a maul. Its blows shake the ground, and those near the one struck are thrown down too.",
    { edge: { burst: { radius: 2, share: 0.4, kind: "crush" }, knock: 2 }, mag: 2 }),
  weapon("greatsword", "Wyrmslayer", 26, "#d04a3a", blade(C.bright, C.crimson), "Forged for the old wars against the dragons and never lost. Dragons and wyverns take twice the harm, and its bearer half the burning.",
    { edge: { bane: { kin: "dragons", mult: 2 } }, charm: { resist: { fire: 0.3 } }, mag: 2.2 }),
];

const AXES: ItemDef[] = [
  weapon("axe", "Felling Axe", 12, "#8c9396", undefined, "A long-hafted axe with a narrow bit, made for trees. It will do for goblins at a pinch.", { value: 150 }),
  weapon("axe", "Bearded Axe", 16, "#9aa0a3", undefined, "A long-bearded head on an ash haft. Splits wood and shields alike.", { value: 530 }),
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
  weapon("axe", "Twinbite", 22, "#c4ccd2", haft(C.bright, C.ettin), "A double-bitted axe a giant-killer carried into the Greyfells, a bit for each head. Every swing bites two foes. The giant kept it, and the giant-killer.",
    { crit: 0.06, edge: { hits: 2 }, mag: 1.8 }),
  weapon("axe", "Dwarven War Axe", 23, "#c9ccc8", haft(C.bright, C.bronze), "Made under the mountain to fight the stone things that woke in the deep halls. It splits stone as if it were wood.",
    { crit: 0.08, edge: { bane: { kin: "stone", mult: 2.5 } }, mag: 1.5 }),
];

/** Miners' and smiths' tools, held like an axe. */
const TOOLS: ItemDef[] = [
  weapon("hammer", "Smith's Hammer", 8, "#8c9396", undefined, "A cross-peened head on an ash haft. Made for the anvil, and it will crack a shell.", { value: 90, tool: "hammer" }),
  weapon("dagger", "Drawknife", 3, "#c9ccc8", undefined, "A straight blade with a handle at each end, for shaving a stave. No good for skinning, and little for a fight.", { value: 60, icon: "drawknife", tool: "drawknife" }),
  weapon("pick", "Pickaxe", 8, "#8c9396", undefined, "Two iron points on an ash haft. Made for rock, and slow at anything else.", { value: 120 }),
];

const DAGGERS: ItemDef[] = [
  weapon("dagger", "Rondel Dagger", 7, "#c9ccc8", undefined, "A narrow, stiff blade between two discs. Finds the gaps in armour.", { crit: 0.15, value: 120 }),
  weapon("dagger", "Wyvern Sting", 10, "#2a2620", undefined, "The barbed sting off a wyvern's tail, bound to a grip of wire and leather. The venom in its hollow never quite dries: a cut from it festers green.",
    { crit: 0.12, inflicts: { ailment: "poison", chance: 0.35, seconds: 6, power: 3 }, value: 400 }),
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
  weapon("staff", "Quarterstaff", 9, "#9f7647", undefined, "Iron-shod oak, as tall as a man. Good for keeping trouble at arm's length.", { defense: 2, value: 80 }),
  // Magic staffs (drawn as a staff in other colours) and wands (one-handed, drawn as a dagger in
  // wood and brass): they shoot their spell while charged.
  weapon("staff", "Apprentice's Staff", 7, "#b9a4ff", haft(C.gold, C.blackwood), "Black ash shod in brass, warm to the touch. Point it and say the word, and a dart of light flies. A dozen, then it must rest.",
    { defense: 1, charged: { spell: "magic_missile", charges: 12, rest: 15, recharge: 8 }, value: 420 }),
  weapon("staff", "Staff of Embers", 9, "#ff9a3c",
    haft(["#3a2a20", "#7a4a2a", "#c47a3a", "#ffc070"], ["#2a1410", "#5a2616", "#8a3c1c", "#c4642a"]),
    "Charred oak that never quite stops smouldering. Five times it hurls fire, and then it needs a long while to kindle again.",
    { defense: 1, charged: { spell: "firebolt", charges: 5, rest: 20, recharge: 25 }, value: 900 }),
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
  weapon("staff", "Two-Headed Club", 19, "#a0684c", haft(C.bone, C.hazel), "A forked oak limb with a knot like a head on either branch, too big for a man and swung in both hands. One end or the other always lands, and what it lands on goes flying.",
    { edge: { hits: 2, knock: 3 }, mag: 1.5 }),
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
  weapon("bow", "Hunting Bow", 7, "#9f7647", undefined, "A yew bow with a linen string. Without arrows it is a stout stick.", { value: 180 }),
  weapon("bow", "War Bow", 11, "#6f4a2a", undefined, "A tall bow of the best Spanish yew, horn-tipped, made in Aldermouth for the earl's archers. It takes a strong back and hits like a hammer.",
    { value: 400 }),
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
  weapon("wand", "Wand of Missiles", 2, "#cdb98e", wandLook(C.hazel, C.gold), "A length of polished hazel capped in brass. Wave it at something you dislike. Eight times.",
    { charged: { spell: "magic_missile", charges: 8, rest: 12, recharge: 10, power: 0.9 }, value: 260 }),
  weapon("wand", "Wand of Frost", 2, "#9fe3f2", wandLook(C.ice, ["#3a4a58", "#6a8698", "#9fc4d8", "#e4f4fa"]), "Pale birch, rimed at the tip in any weather. Its shards numb and hold.",
    { charged: { spell: "frost_shard", charges: 8, rest: 12, recharge: 12 }, value: 340 }),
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

/** Every weapon, in the order the shops and the almanac list them. */
export const WEAPON_ITEMS: ItemDef[] = [...SWORDS, ...GREATSWORDS, ...AXES, ...TOOLS, ...DAGGERS, ...STAFFS, ...BOWS, ...WANDS];
