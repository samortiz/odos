// The potions: what each base does (POTION_BASES) and how strong a regular one is, and how each
// variant scales it. potions.ts makes the items (`potion_<base>_<variant>`) from these; the
// recipes that brew them are in potion_recipes.ts.

import type { Ailment, DamageKind, Kin } from "../defs";
import type { Charm } from "../gear";
import type { School } from "../magic";
import type { Family, PotionBase, Variant } from "../potions";

/** How each variant scales a regular potion: its power, the seconds it lasts, and its worth. */
export const VARIANT_POWER: Record<Variant, number> = { weak: 0.6, regular: 1, strong: 1.6, long: 1 };
export const VARIANT_SECS: Record<Variant, number> = { weak: 60, regular: 90, strong: 120, long: 180 };
export const VARIANT_VALUE: Record<Variant, number> = { weak: 0.6, regular: 1, strong: 1.8, long: 1.5 };

const ALL_AILMENTS: Ailment[] = ["poison", "bleed", "slow", "stun", "root", "fever", "burn"];

// The amounts a regular potion gives. A resistance to one kind of harm is strong enough that a
// strong potion (VARIANT_POWER 1.6) makes you proof against it while it lasts. A cure's ward is
// whole at every strength (CURE_WARD 1: never that ailment while it lasts); the strength sets
// only how long.
const HARM = 5, FREEZE = 0.8, DAMAGE = 0.2, CRIT = 0.08, PACE = 0.15, RESIST = 0.625, DEFENSE = 7, THORNS = 4, DRAIN = 0.06;
const DODGE = 0.08, SPEED = 0.12, KIN_WARD = 0.3, HEAL = 45, REGEN = 1.5, MAX_HP = 20, ME = 30, ME_REGEN = 0.5, MAX_ME = 15, SCHOOL = 3;
const SPELL_HARM = 0.2, CURE_WARD = 1;

const harm = (k: DamageKind): Charm => ({ harm: { [k]: HARM } });
const resist = (k: DamageKind): Charm => ({ resist: { [k]: RESIST } });
const kin = (k: Kin): Charm => ({ kinWard: { [k]: KIN_WARD } });
const school = (s: School): Charm => ({ schools: { [s]: SCHOOL } });
const spell = (s: School): Charm => ({ spellHarm: { [s]: SPELL_HARM } });
const both = (...cs: Charm[]): Charm => Object.assign({}, ...cs.map((c) => ({ ...c })), {
  ...(cs.some((c) => c.kinWard) ? { kinWard: Object.assign({}, ...cs.map((c) => c.kinWard ?? {})) } : {}),
  ...(cs.some((c) => c.resist) ? { resist: Object.assign({}, ...cs.map((c) => c.resist ?? {})) } : {}),
});

type B = Omit<PotionBase, "family">;
const fam = (family: Family, bases: Record<string, B>) =>
  Object.fromEntries(Object.entries(bases).map(([k, b]) => [k, { ...b, family }])) as Record<string, PotionBase>;

export const POTION_BASES: Record<string, PotionBase> = {
  ...fam("Blows", {
    embers: { name: "Potion of Embers", short: "Embers", tint: "#ff8a3c", charm: harm("fire"), long: true, value: 40,
      text: "Orange and faintly smoking, and it burns all the way down. For a while after, your hands are hot as coals." },
    hoarfrost: { name: "Potion of Hoarfrost", short: "Hoarfrost", tint: "#a8dcf0", charm: harm("frost"), long: true, value: 40,
      text: "White and gritty, like snow scraped off a wall. Frost feathers your knuckles after." },
    thunder: { name: "Potion of Thunder", short: "Thunder", tint: "#f0e060", charm: harm("shock"), long: true, value: 45,
      text: "Yellow, and it crackles on the tongue. Your hair stands up, and so does everyone's near you." },
    keen_edges: { name: "Potion of Keen Edges", short: "Keen", tint: "#b8c8a0", charm: harm("cut"), long: true, value: 40,
      text: "Thin, green and bitter as a whetstone. Whatever you strike with feels sharper for it." },
    rime: { name: "Potion of Rime", short: "Rime", tint: "#8ad0f0", charm: { freeze: FREEZE }, long: true, value: 45,
      text: "Pale blue, and so cold the flask frosts over. What you strike stiffens where it stands." },
    ox: { name: "Potion of the Ox", short: "Ox", tint: "#c8743a", charm: { damage: DAMAGE }, long: true, value: 45,
      text: "Brown, thick and earthy, like stout brewed in a ditch. Your arms feel like a smith's." },
    hawk: { name: "Potion of the Hawk", short: "Hawk", tint: "#6a4a7a", charm: { crit: CRIT }, long: true, value: 45,
      text: "Dark as a bruise. Everything goes sharp-edged, and you see where to strike before you strike." },
    wasp: { name: "Potion of the Wasp", short: "Wasp", tint: "#e0c040", charm: { pace: PACE }, long: true, value: 45,
      text: "Sour and fizzing. Your hands won't keep still." },
  }),
  ...fam("Defence", {
    mail_skin: { name: "Potion of Mail-Skin", short: "Mail-Skin", tint: "#9a9a8a", charm: resist("cut"), long: true, value: 40,
      text: "Grey and gritty. Your skin goes tough and dull, and a blade drags on it." },
    turned_point: { name: "Potion of the Turned Point", short: "Turn-Point", tint: "#8a7050", charm: resist("pierce"), long: true, value: 40,
      text: "Tastes of old wood and mushroom. Points glance off you as off a shield's rim." },
    anvil: { name: "Potion of the Anvil", short: "Anvil", tint: "#6a6060", charm: resist("crush"), long: true, value: 40,
      text: "Heavy as lead in the stomach. Blows thud on you and go no further." },
    hearth_ward: { name: "Potion of Hearth-Ward", short: "Hearth-Ward", tint: "#d07a5a", charm: resist("fire"), long: true, value: 40,
      text: "Cool and wet as a cellar step. Smiths drink it before they work the big fires." },
    winters_cloak: { name: "Potion of Winter's Cloak", short: "Winter-Cloak", tint: "#c05040", charm: resist("frost"), long: true, value: 40,
      text: "Red and warm and sweet. The cold can't find its way in." },
    stormward: { name: "Potion of Stormward", short: "Stormward", tint: "#7a8a6a", charm: resist("shock"), long: true, value: 45,
      text: "Muddy and still, like water from a well's bottom. The lightning goes round you, into the ground." },
    spellward: { name: "Potion of Spellward", short: "Spellward", tint: "#d8d8e8", charm: resist("magic"), long: true, value: 50,
      text: "Clear, and tastes of nothing at all. Spells slide off you like rain off oilcloth." },
    oak_skin: { name: "Potion of Oak-Skin", short: "Oak-Skin", tint: "#a0a060", charm: { defense: DEFENSE }, long: true, value: 45,
      text: "Tastes of tannin and old wood. Your skin stiffens and dulls, like bark." },
    briar: { name: "Potion of the Briar", short: "Briar", tint: "#4a6a3a", charm: { thorns: THORNS }, long: true, value: 40,
      text: "Green and prickling all the way down. Whoever lays a hand on you pays for it." },
    leech: { name: "Potion of the Leech", short: "Leech", tint: "#5a2a3a", charm: { drain: DRAIN }, long: true, value: 50,
      text: "Dark and thick, with a taste of iron. What you wound, you drink from." },
    hare: { name: "Potion of the Hare", short: "Hare", tint: "#e8e0b0", charm: { dodge: DODGE }, long: true, value: 45,
      text: "Thin and pale and fizzing. You start at shadows, and blows find you already gone." },
    sure_foot: { name: "Potion of the Goat", short: "Goat", tint: "#b8c0a8", charm: { speed: SPEED }, long: true, value: 45,
      text: "Thin and stony, like snowmelt. Your feet find the ground before you look for it, and you go over scree as over a lawn." },
  }),
  ...fam("Wards", {
    spider_ward: { name: "Potion of Spider-Ward", short: "Spider-Ward", tint: "#8a8a9a", charm: kin("spiders"), value: 35,
      text: "Smells of crushed walnut leaves. Spiders bite you and spit." },
    goblin_ward: { name: "Potion of Goblin-Ward", short: "Goblin-Ward", tint: "#d8d0a0", charm: kin("goblins"), value: 35,
      text: "Reeks of wild garlic. Goblins hate the smell, and strike you half-hearted." },
    wolf_ward: { name: "Potion of Wolf-Ward", short: "Wolf-Ward", tint: "#b05040", charm: kin("wolves"), value: 35,
      text: "Rowan-red and bitter. Wolves sniff at you and think twice." },
    beast_ward: { name: "Potion of Beast-Ward", short: "Beast-Ward", tint: "#a07040", charm: kin("beasts"), value: 35,
      text: "Smells of the hedge after rain. Wild things take you for part of it." },
    mire_ward: { name: "Potion of Mire-Ward", short: "Mire-Ward", tint: "#5a7a4a", charm: kin("mire"), value: 35,
      text: "Brackish, and it tastes of the fen. The things of the fen take you for one of their own." },
    giant_ward: { name: "Potion of Giant-Ward", short: "Giant-Ward", tint: "#8a7a5a", charm: kin("giants"), value: 40,
      text: "Pale and gritty. A giant's fist lands on you like a pillow, nearly." },
    stone_ward: { name: "Potion of Stone-Ward", short: "Stone-Ward", tint: "#9a9080", charm: kin("stone"), value: 40,
      text: "Dusty, like water drawn through a quarry. Stone forgets how to crush you." },
    dragon_ward: { name: "Potion of Dragon-Ward", short: "Dragon-Ward", tint: "#d06020", charm: kin("dragons"), value: 60,
      text: "Hot, red and smoking. Dragonkind find you hard to hurt, for a while." },
    outlaw_ward: { name: "Potion of Outlaw-Ward", short: "Outlaw-Ward", tint: "#c0c0b0", charm: kin("outlaws"), value: 35,
      text: "Pale and plain, a wayfarer's drink. Cutthroats' blows go wide of you." },
    vermin_ward: { name: "Potion of Vermin-Ward", short: "Vermin-Ward", tint: "#7a6a50", charm: kin("vermin"), value: 30,
      text: "Smells of a woodshed. Rats, bats and scorpions bite you and let go." },
    serpent_ward: { name: "Potion of Serpent-Ward", short: "Serpent-Ward", tint: "#3a4a3a", charm: kin("serpents"), value: 40,
      text: "Black and oily. Fangs slide off you." },
  }),
  ...fam("Life", {
    vigour: { name: "Potion of Vigour", short: "Vigour", tint: "#7fdc6a", heal: HEAL, value: 35,
      text: "Green and grassy, like a summer meadow in a cup. It knits flesh while you feel it working." },
    mending: { name: "Potion of Mending", short: "Mending", tint: "#5ab060", charm: { hpRegen: REGEN }, long: true, value: 40,
      text: "Bitter and green. Your wounds close as you fight, a little at a time." },
    bear: { name: "Potion of the Bear", short: "Bear", tint: "#8a5030", charm: { maxHp: MAX_HP }, long: true, value: 45,
      text: "Rich and brown and filling. You feel a size larger." },
    clear_mind: { name: "Potion of Clear Mind", short: "Mind", tint: "#b98aff", me: ME, value: 40,
      text: "Violet, with a shimmer like oil on water. The world goes very sharp and very quiet." },
    deep_well: { name: "Potion of the Deep Well", short: "Deep Well", tint: "#8a7ad8", charm: { meRegen: ME_REGEN }, long: true, value: 45,
      text: "Cool and sweet as well water. Your magic wells back up quickly." },
    wide_mind: { name: "Potion of the Wide Mind", short: "Wide Mind", tint: "#9a5ac0", charm: { maxMe: MAX_ME }, long: true, value: 50,
      text: "Purple and heady. There seems more room in your head than there was." },
  }),
  ...fam("Magic", {
    starlight: { name: "Potion of Starlight", short: "Starlight", tint: "#e8e090", charm: school("energy"), value: 55,
      text: "Pale gold, and it glitters when shaken. The words of the energy spells come easier." },
    kindler: { name: "Potion of the Kindler", short: "Kindler", tint: "#ff9a3c", charm: school("fire"), value: 55,
      text: "Orange and smoky. Fire wants to come when you call it." },
    frostwise: { name: "Potion of the Frostwise", short: "Frostwise", tint: "#c0e0f0", charm: school("frost"), value: 55,
      text: "So cold it numbs the lips. The frost spells come clear as ice." },
    healers_hand: { name: "Potion of the Healer's Hand", short: "Healer", tint: "#ff9f9f", charm: school("healing"), value: 55,
      text: "Pink and mild, like milk with honey. Your hands feel warm and steady." },
    calling: { name: "Potion of Calling", short: "Calling", tint: "#cfe9a8", charm: school("summoning"), value: 55,
      text: "Pale green, and it hums faintly. Things answer when you call." },
    wild_tongue: { name: "Potion of the Wild Tongue", short: "Wild Tongue", tint: "#d8b37a", charm: school("beasts"), value: 55,
      text: "Tastes of moss and fur. Beasts' voices start to sound like words." },
    wildfire: { name: "Potion of Wildfire", short: "Wildfire", tint: "#e04020", charm: spell("fire"), value: 55,
      text: "Red, and too hot to hold long. Your fire spells come out fiercer." },
    deep_winter: { name: "Potion of Deep Winter", short: "Deep Winter", tint: "#6a90d0", charm: spell("frost"), value: 55,
      text: "Blue-black and still. Your frost spells bite deeper." },
    thunderclap: { name: "Potion of the Thunderclap", short: "Thunderclap", tint: "#d8d060", charm: spell("energy"), value: 55,
      text: "It fizzes until the cork flies. Your energy spells strike harder." },
    hornet: { name: "Potion of the Hornet", short: "Hornet", tint: "#3a2a3a", charm: spell("beasts"), value: 55,
      text: "Black and sour as a sloe. The wild things you call bite harder." },
  }),
  ...fam("Cures", {
    purging: { name: "Potion of Purging", short: "Purging", tint: "#9ac050", cures: ["poison"], charm: { ward: { poison: CURE_WARD } }, value: 35,
      text: "Bitter enough to make you shudder. Venom goes out of the blood, and stays out a while." },
    stanching: { name: "Potion of Stanching", short: "Stanching", tint: "#c05050", cures: ["bleed"], charm: { ward: { bleed: CURE_WARD } }, value: 30,
      text: "Thick and green-brown. Wounds stop running." },
    quickening: { name: "Potion of Quickening", short: "Quickening", tint: "#e0d070", cures: ["slow"], charm: { ward: { slow: CURE_WARD } }, value: 30,
      text: "Sharp and bright. The heaviness goes out of your legs." },
    waking: { name: "Potion of Waking", short: "Waking", tint: "#f0f0a0", cures: ["stun"], charm: { ward: { stun: CURE_WARD } }, value: 30,
      text: "So bitter your eyes water. Your head clears at once." },
    loosing: { name: "Potion of Loosing", short: "Loosing", tint: "#a0c0a0", cures: ["root"], charm: { ward: { root: CURE_WARD, grab: CURE_WARD } }, value: 30,
      text: "Slippery as an eel. Whatever holds you can't keep its grip." },
    cooling: { name: "Potion of Cooling", short: "Cooling", tint: "#d0e0d0", cures: ["fever"], charm: { ward: { fever: CURE_WARD } }, value: 35,
      text: "Cool and willowy. The fever breaks." },
    soothing: { name: "Potion of Soothing", short: "Soothing", tint: "#90b890", cures: ["burn"], charm: { ward: { burn: CURE_WARD } }, value: 30,
      text: "Cool and green, like dock rubbed on a nettle sting. The burning stops." },
    cleansing: { name: "Potion of Cleansing", short: "Cleansing", tint: "#f0f0e0", cures: ALL_AILMENTS,
      charm: { ward: Object.fromEntries(ALL_AILMENTS.map((a) => [a, CURE_WARD])) }, value: 60,
      text: "Clear as dew, and as cold. Whatever ails you, it washes out." },
  }),
  ...fam("Blends", {
    salamander: { name: "Salamander's Draught", short: "Salamander", tint: "#e06a2a", charm: both(resist("fire"), harm("fire")), value: 80,
      text: "Hot and wet at once. Fire won't take you, and your own blows burn." },
    white_wolf: { name: "Draught of the White Wolf", short: "White Wolf", tint: "#d0e8f0", charm: both(resist("frost"), { freeze: FREEZE }), value: 80,
      text: "White and freezing. The cold is your friend: it shuns you, and stiffens your foes." },
    storm_rider: { name: "Storm-Rider's Draught", short: "Storm-Rider", tint: "#e0e070", charm: both(resist("shock"), harm("shock")), value: 85,
      text: "It tastes of the air before a storm. Lightning runs off you, and out through your blows." },
    berserker: { name: "Berserker's Draught", short: "Berserker", tint: "#b03020", charm: { damage: DAMAGE, pace: PACE }, value: 90,
      text: "Red and rank. You stop caring about anything but the next blow, and the one after." },
    huntsman: { name: "Huntsman's Draught", short: "Huntsman", tint: "#7a5a30", charm: both({ crit: CRIT }, kin("beasts")), value: 80,
      text: "Smells of leaf mould and blood. You know where the beast will be, and it can't get to you." },
    knight: { name: "Knight's Draught", short: "Knight", tint: "#a0a0a0", charm: { defense: DEFENSE, maxHp: MAX_HP }, value: 85,
      text: "Like wine with iron filings in it. You stand bigger and harder." },
    hedgehog: { name: "Hedgehog's Draught", short: "Hedgehog", tint: "#6a5030", charm: both({ thorns: THORNS }, resist("pierce")), value: 80,
      text: "Prickly in the throat. Points glance off, and whoever strikes you is pricked." },
    lamprey: { name: "Lamprey's Draught", short: "Lamprey", tint: "#4a2030", charm: { drain: DRAIN, hpRegen: REGEN }, value: 90,
      text: "Dark and salty. You mend as you fight, and the more you hurt them the more you mend." },
    fen_walker: { name: "Fen-Walker's Draught", short: "Fen-Walker", tint: "#4a6a3a", charm: both(kin("mire"), kin("serpents")), value: 70,
      text: "Brackish and black. Nothing in the fen wants to bite you." },
    wizard: { name: "Wizard's Draught", short: "Wizard", tint: "#8a6ae0", me: ME, charm: { meRegen: ME_REGEN }, value: 85,
      text: "Violet and bright. Your magic comes back at once, and keeps on coming." },
    sun_wine: { name: "Sun-Wine", short: "Sun-Wine", tint: "#f0c050", heal: HEAL, charm: school("energy"), value: 85,
      text: "Gold and warm as a summer noon. It mends you, and sets your hands crackling." },
    pyromancer: { name: "Pyromancer's Draught", short: "Pyromancer", tint: "#ff6020", charm: both(school("fire"), spell("fire")), value: 95,
      text: "It smokes in the flask. Fire comes when you call, and comes hungry." },
    rimewright: { name: "Rimewright's Draught", short: "Rimewright", tint: "#90c8f0", charm: both(school("frost"), spell("frost")), value: 95,
      text: "Ice clinks in it, and it never melts. The frost spells come easy and bite deep." },
    tempest: { name: "Tempest Draught", short: "Tempest", tint: "#c8c070", charm: both(school("energy"), spell("energy")), value: 95,
      text: "It crackles and spits. The energy spells come quick, and strike like hammers." },
    beastmaster: { name: "Beastmaster's Draught", short: "Beastmaster", tint: "#a08040", charm: both(school("beasts"), spell("beasts")), value: 95,
      text: "Musky and wild. Beasts heed you, and the ones you call bite deep." },
    pilgrim: { name: "Pilgrim's Draught", short: "Pilgrim", tint: "#f0e8d0", heal: HEAL, cures: ALL_AILMENTS, value: 90,
      text: "Clean and plain as spring water. Whatever ails you goes, and your wounds close." },
    soldier: { name: "Soldier's Draught", short: "Soldier", tint: "#9a6050", cures: ["bleed"], charm: both(resist("cut"), { ward: { bleed: CURE_WARD } }), value: 75,
      text: "What the camp surgeons give before a battle. Wounds stop running, and blades bite less." },
    giant_killer: { name: "Giant-Killer's Draught", short: "Giant-Killer", tint: "#7a6a4a", charm: both(kin("giants"), { damage: DAMAGE }), value: 85,
      text: "Gritty and brown. The bigger they are, the less they frighten you." },
    road_warden: { name: "Road-Warden's Draught", short: "Road-Warden", tint: "#b0a080", charm: both(kin("outlaws"), kin("goblins")), value: 70,
      text: "What the reeve's men drink before a long road. Robbers and goblins both strike you half-hearted." },
    old_kings: { name: "Elixir of the Old Kings", short: "Old Kings", tint: "#d0a030", heal: HEAL, charm: { maxHp: MAX_HP, defense: DEFENSE }, value: 140,
      text: "Gold and heavy. It mends you, and for a while you stand like a king in his armour." },
    archmage: { name: "Archmage's Elixir", short: "Archmage", tint: "#7a4ae0", me: ME, charm: { meRegen: ME_REGEN, maxMe: MAX_ME }, value: 150,
      text: "Deep violet, with stars in it. Your magic floods back, and keeps flooding." },
    dragon_slayer: { name: "Dragon-Slayer's Elixir", short: "Dragon-Slayer", tint: "#c04010", charm: both(resist("fire"), kin("dragons"), { damage: DAMAGE }), value: 160,
      text: "Red as a coal, and it roars in the belly. Dragonfire, dragon claws: neither bites as it should, and you bite back." },
  }),
};
