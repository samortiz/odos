// The potion recipes, in rows of the base a recipe makes then its slots (and, last, a variant
// where it is not the plain one: potions.ts, plainVariant), and the hints folk give toward them.
// The same in every game. What a slot can say is in potions.ts (Slot).

import type { Hint } from "../potions";

/** A recipe: the base it makes, then its slots, and maybe a variant. */
export type Row = [base: string, ...slots: string[]];

/** Two-thing recipes: a weak potion of one effect. Hints (below) point to most of them. */
export const PAIRS: Row[] = [
  // Fire: red things, saps and resins.
  ["embers", "hue:red", "sort:sap"], ["embers", "sort:sap", "sort:sap"], ["embers", "hue:red", "sort:berry"], ["embers", "hue:red", "hue:orange"],
  ["embers", "sort:sap", "sort:berry"], ["embers", "hue:red", "hue:red"],
  ["kindler", "hue:orange", "sort:fungus"], ["kindler", "sort:sap", "sort:bark"], ["kindler", "hue:orange", "sort:blossoms"], ["kindler", "hue:orange", "hue:orange"],
  ["wildfire", "hue:red", "sort:petals"], ["wildfire", "hue:orange", "sort:petals"], ["wildfire", "hue:red", "sort:fungus"],
  ["hearth_ward", "home:water", "hue:red"], ["hearth_ward", "home:water", "hue:orange"], ["hearth_ward", "sort:leaves", "hue:orange"], ["hearth_ward", "dock_leaf", "sort:sap"],
  // Cold: blue and white things.
  ["hoarfrost", "hue:blue", "sort:berry"], ["hoarfrost", "hue:blue", "sort:root"], ["hoarfrost", "hue:blue", "hue:white"],
  ["rime", "hue:blue", "sort:leaves"], ["rime", "hue:blue", "home:water"], ["rime", "hue:blue", "hue:blue"],
  ["frostwise", "hue:white", "sort:blossoms"], ["frostwise", "hue:blue", "sort:blossoms"],
  ["deep_winter", "hue:blue", "sort:petals"], ["deep_winter", "hue:white", "sort:sap"], ["deep_winter", "hue:blue", "hue:purple"],
  ["winters_cloak", "hue:red", "sort:fruit"], ["winters_cloak", "sort:fruit", "home:hedge"], ["winters_cloak", "hue:red", "sort:nut"], ["winters_cloak", "hue:red", "sort:root"],
  // Lightning: yellow things; roots in wet ground draw it down.
  ["thunder", "hue:yellow", "sort:blossoms"], ["thunder", "hue:yellow", "sort:sap"], ["thunder", "hue:yellow", "hue:yellow"],
  ["stormward", "home:water", "sort:root"], ["stormward", "hue:yellow", "sort:root"],
  ["starlight", "hue:yellow", "sort:petals"], ["starlight", "hue:yellow", "hue:purple"],
  ["thunderclap", "hue:yellow", "sort:fungus"], ["thunderclap", "hue:yellow", "hue:white"],
  // Blows and the body: brown roots and nuts, dark berries, sharp seeds.
  ["keen_edges", "sort:leaves", "sort:nut"],
  ["ox", "sort:root", "sort:root"], ["ox", "sort:nut", "hue:brown"],
  ["hawk", "sort:berry", "hue:dark"], ["hawk", "sort:berry", "sort:berry"], ["hawk", "sort:berry", "sort:leaves"],
  ["wasp", "hue:yellow", "sort:fruit"], ["wasp", "sort:petals", "sort:herb"], ["wasp", "sort:herb", "sort:fruit"],
  // Defence: bark and what the trees give, hard fungi.
  ["mail_skin", "sort:bark", "hue:brown"], ["mail_skin", "sort:bark", "sort:leaves"],
  ["turned_point", "hue:brown", "sort:fungus"], ["turned_point", "sort:nut", "sort:bark"],
  ["anvil", "sort:root", "sort:nut"], ["anvil", "sort:root", "sort:bark"], ["anvil", "hue:brown", "home:field"],
  ["spellward", "sort:fungus", "hue:white"], ["spellward", "time:night", "sort:fungus"], ["spellward", "sort:fungus", "sort:fungus"],
  ["oak_skin", "sort:bark", "sort:bark"], ["oak_skin", "sort:bark", "home:tree"], ["oak_skin", "hue:brown", "home:tree"],
  ["briar", "home:hedge", "sort:leaves"], ["briar", "home:hedge", "hue:green"],
  ["leech", "home:deadwood", "sort:root"], ["leech", "hue:dark", "sort:fungus"],
  ["hare", "sort:blossoms", "sort:petals"], ["hare", "sort:petals", "home:wayside"], ["hare", "sort:blossoms", "home:field"],
  // Wards against creatures.
  ["spider_ward", "sort:fungus", "home:deadwood"],
  ["goblin_ward", "sort:root", "hue:white"], ["goblin_ward", "ramsons_bulb", "sort:herb"],
  ["wolf_ward", "sort:berry", "home:tree"], ["wolf_ward", "hue:purple", "sort:blossoms"],
  ["beast_ward", "home:field", "hue:red"], ["beast_ward", "home:hedge", "sort:berry"],
  ["mire_ward", "home:water", "sort:herb"], ["mire_ward", "home:water", "hue:dark"],
  ["giant_ward", "sort:bark", "hue:white"], ["giant_ward", "sort:nut", "home:tree"],
  ["stone_ward", "sort:nut", "hue:yellow"], ["stone_ward", "home:field", "sort:nut"],
  ["dragon_ward", "hue:orange", "sort:bark"], ["dragon_ward", "hue:red", "home:tree"],
  ["outlaw_ward", "hue:white", "home:wayside"],
  ["vermin_ward", "home:deadwood", "hue:brown"], ["vermin_ward", "sort:bark", "home:deadwood"],
  ["serpent_ward", "hue:dark", "home:wayside"], ["serpent_ward", "hue:dark", "sort:root"],
  // Life: green herbs heal; fruit and nuts fill you out; blossoms and purple things for the mind.
  ["vigour", "sort:herb", "hue:green"], ["vigour", "sort:herb", "sort:herb"], ["vigour", "sort:herb", "sort:leaves"],
  ["mending", "sort:leaves", "hue:green"], ["mending", "sort:leaves", "sort:leaves"], ["mending", "sort:herb", "home:wayside"],
  ["bear", "sort:fruit", "sort:nut"], ["bear", "sort:fruit", "sort:fruit"], ["bear", "sort:root", "sort:fruit"],
  ["clear_mind", "sort:blossoms", "sort:fungus"], ["clear_mind", "hue:purple", "time:night"], ["clear_mind", "time:night", "sort:blossoms"],
  ["deep_well", "sort:blossoms", "sort:blossoms"], ["deep_well", "sort:blossoms", "home:water"],
  ["wide_mind", "hue:purple", "sort:petals"], ["wide_mind", "hue:purple", "home:field"], ["wide_mind", "sort:petals", "sort:petals"],
  // The schools.
  ["healers_hand", "sort:herb", "sort:blossoms"], ["healers_hand", "hue:green", "sort:blossoms"],
  ["calling", "time:night", "sort:nut"], ["calling", "sort:nut", "hue:white"],
  ["wild_tongue", "sort:fruit", "home:tree"],
  ["hornet", "hue:dark", "sort:fruit"],
  // Cures: what grows by the wayside, and by water.
  ["purging", "sort:root", "home:wayside"], ["purging", "sort:root", "sort:herb"],
  ["stanching", "sort:leaves", "home:wayside"], ["stanching", "yarrow_flowers", "sort:herb"], ["stanching", "soldiers_woundwort", "sort:leaves"],
  ["quickening", "hue:yellow", "home:wayside"], ["quickening", "sort:herb", "sort:sap"],
  ["waking", "sort:herb", "sort:nut"], ["waking", "hue:white", "sort:herb"],
  ["loosing", "sort:sap", "sort:leaves"], ["loosing", "sort:sap", "home:water"],
  ["cooling", "home:water", "hue:white"], ["cooling", "willow_bark", "sort:herb"],
  ["soothing", "sort:leaves", "home:water"], ["soothing", "hue:green", "home:water"],
  ["cleansing", "time:dawn", "sort:herb"], ["cleansing", "time:dawn", "sort:fungus"],
  // The mountains: moss mends, lichens cure, flowers off the rock steady the feet; what grows on
  // stone stands against harm; salt wards, and coal and brimstone burn.
  ["mending", "home:rock", "hue:green"], ["cooling", "home:rock", "sort:herb"], ["purging", "crottle", "sort:root"],
  ["sure_foot", "home:rock", "sort:blossoms"], ["sure_foot", "home:rock", "sort:petals"],
  ["stone_ward", "home:rock", "home:rock"], ["giant_ward", "home:rock", "sort:root"], ["giant_ward", "home:rock", "sort:bark"],
  ["spellward", "sort:mineral", "hue:white"], ["serpent_ward", "rock_salt", "hue:dark"], ["goblin_ward", "rock_salt", "sort:root"],
  ["embers", "coal", "hue:red"], ["embers", "sort:mineral", "sort:sap"], ["kindler", "sort:mineral", "hue:orange"], ["wildfire", "brimstone", "sort:petals"],
  ["hoarfrost", "snow_gentian", "hue:white"],
];

/** Parts of beasts and creatures, by name: each against its own kind, or lending what it is. */
export const PARTS: Row[] = [
  ["vermin_ward", "rat_tail", "hue:green"], ["vermin_ward", "rat_tail", "hue:brown"], ["stanching", "rat_tail", "home:wayside"], ["leech", "rat_tail", "home:water"],
  ["beast_ward", "boar_tusk", "hue:green"], ["ox", "boar_tusk", "hue:brown"], ["briar", "boar_tusk", "home:hedge"], ["keen_edges", "boar_tusk", "home:wayside"],
  ["bear", "bear_claw", "hue:brown"], ["beast_ward", "bear_claw", "hue:green"], ["ox", "bear_claw", "home:wayside"], ["hawk", "bear_claw", "home:hedge"],
  ["giant_ward", "troll_tooth", "hue:brown"], ["mending", "troll_tooth", "hue:green"], ["oak_skin", "troll_tooth", "home:tree"], ["bear", "troll_tooth", "home:hedge"],
  ["serpent_ward", "adder_venom_sac", "hue:green"], ["purging", "adder_venom_sac", "hue:brown"], ["hawk", "adder_venom_sac", "home:hedge"], ["wasp", "adder_venom_sac", "home:wayside"],
  ["vermin_ward", "scorpion_venom", "hue:brown"], ["purging", "scorpion_venom", "hue:green"], ["wasp", "scorpion_venom", "home:hedge"], ["keen_edges", "scorpion_venom", "home:wayside"],
  ["dragon_ward", "wyvern_venom", "hue:brown"], ["purging", "wyvern_venom", "hue:green"], ["serpent_ward", "wyvern_venom", "home:wayside"], ["hornet", "wyvern_venom", "home:hedge"],
  ["spider_ward", "spider_silk", "hue:brown"], ["stanching", "spider_silk", "hue:green"], ["loosing", "spider_silk", "home:water"], ["hare", "spider_silk", "home:wayside"],
  ["turned_point", "chitin_plate", "hue:brown"], ["mail_skin", "chitin_plate", "hue:green"], ["vermin_ward", "chitin_plate", "home:wayside"], ["anvil", "chitin_plate", "home:tree"],
  ["leech", "leech_jaws", "hue:green"], ["leech", "leech_jaws", "hue:brown"], ["mire_ward", "leech_jaws", "home:water"], ["stanching", "leech_jaws", "home:wayside"],
  ["mire_ward", "lurkers_eye", "hue:green"], ["hawk", "lurkers_eye", "hue:brown"], ["clear_mind", "lurkers_eye", "home:water"], ["spellward", "lurkers_eye", "home:wayside"],
  ["spider_ward", "brood_mothers_eye", "hue:green"], ["hawk", "brood_mothers_eye", "hue:brown"], ["wide_mind", "brood_mothers_eye", "home:wayside"], ["hornet", "brood_mothers_eye", "home:hedge"],
  ["mire_ward", "mire_toad_skin", "hue:brown"], ["quickening", "mire_toad_skin", "hue:green"], ["soothing", "mire_toad_skin", "home:water"], ["serpent_ward", "mire_toad_skin", "home:wayside"],
  ["calling", "wisp_light", "hue:green"], ["clear_mind", "wisp_light", "hue:brown"], ["wide_mind", "wisp_light", "home:wayside"], ["starlight", "wisp_light", "home:water"],
  ["vermin_ward", "centipede_venom", "hue:green"], ["wasp", "centipede_venom", "hue:brown"], ["quickening", "centipede_venom", "home:hedge"], ["hornet", "centipede_venom", "home:wayside"],
  ["loosing", "slime_jelly", "hue:green"], ["soothing", "slime_jelly", "hue:brown"], ["leech", "slime_jelly", "home:water"], ["cooling", "slime_jelly", "home:wayside"],
  ["starlight", "glowing_spores", "hue:green"], ["clear_mind", "glowing_spores", "hue:brown"], ["deep_well", "glowing_spores", "home:water"], ["calling", "glowing_spores", "home:wayside"],
  ["mail_skin", "beetle_shell", "hue:green"], ["anvil", "beetle_shell", "hue:brown"], ["turned_point", "beetle_shell", "home:tree"], ["vermin_ward", "beetle_shell", "home:wayside"],
  ["ox", "crayfish_claw", "hue:brown"], ["mire_ward", "crayfish_claw", "hue:green"], ["loosing", "crayfish_claw", "home:water"], ["keen_edges", "crayfish_claw", "home:wayside"],
  ["dragon_ward", "dragons_heart", "hue:green"], ["hearth_ward", "dragons_heart", "hue:brown"], ["embers", "dragons_heart", "home:wayside"], ["bear", "dragons_heart", "home:tree"],
];

/** Three and four things: regular and strong potions, long ones, and blends. */
export const MORE: Row[] = [
  // Regular, of one thing.
  ["embers", "hue:red", "sort:sap", "sort:berry"], ["embers", "flame_maple_sap", "hue:red", "sort:sap"],
  ["hoarfrost", "hue:blue", "sort:berry", "hue:white"], ["thunder", "hue:yellow", "sort:blossoms", "sort:sap"],
  ["keen_edges", "holly_leaf", "sort:nut", "home:hedge"], ["rime", "hue:white", "hue:blue", "home:water"],
  ["ox", "sort:root", "sort:root", "hue:brown"], ["ox", "sort:root", "sort:nut", "hue:brown"], ["hawk", "sort:berry", "sort:berry", "hue:dark"], ["wasp", "hue:yellow", "sort:fruit", "sort:herb"],
  ["mail_skin", "sort:bark", "sort:bark", "hue:brown"], ["turned_point", "sort:fungus", "sort:bark", "hue:brown"], ["anvil", "sort:root", "sort:nut", "sort:bark"],
  ["hearth_ward", "dock_leaf", "home:water", "hue:red"], ["winters_cloak", "hue:red", "sort:fruit", "sort:root"], ["stormward", "home:water", "sort:root", "sort:root"],
  ["spellward", "sort:fungus", "sort:fungus", "hue:white"], ["oak_skin", "sort:bark", "home:tree", "hue:brown"], ["briar", "home:hedge", "sort:leaves", "sort:berry"],
  ["leech", "home:deadwood", "sort:root", "hue:dark"], ["hare", "sort:blossoms", "sort:petals", "home:field"],
  ["vigour", "sort:herb", "sort:herb", "hue:green"], ["vigour", "soldiers_woundwort", "sort:herb", "sort:leaves"], ["mending", "sort:leaves", "sort:leaves", "sort:herb"],
  ["bear", "sort:fruit", "sort:nut", "sort:root"], ["clear_mind", "sort:blossoms", "sort:fungus", "time:night"], ["deep_well", "sort:blossoms", "sort:blossoms", "home:water"],
  ["wide_mind", "hue:purple", "sort:petals", "sort:blossoms"], ["purging", "dandelion_root", "sort:root", "sort:herb"], ["stanching", "yarrow_flowers", "sort:herb", "sort:leaves"],
  ["cooling", "willow_bark", "home:water", "hue:white"], ["soothing", "sort:leaves", "sort:leaves", "home:water"], ["loosing", "sort:sap", "sort:leaves", "home:water"],
  ["waking", "sort:herb", "sort:nut", "hue:white"], ["quickening", "hue:yellow", "sort:herb", "home:wayside"],
  ["spider_ward", "sort:fungus", "sort:fungus", "home:deadwood"], ["goblin_ward", "ramsons_bulb", "sort:root", "hue:white"], ["wolf_ward", "rowan_berries", "sort:berry", "home:tree"],
  ["beast_ward", "home:hedge", "sort:berry", "hue:red"], ["mire_ward", "home:water", "sort:herb", "sort:herb"], ["vermin_ward", "sort:bark", "home:deadwood", "sort:fungus"],
  ["starlight", "hue:yellow", "sort:petals", "sort:blossoms"], ["kindler", "hue:orange", "sort:fungus", "sort:sap"], ["frostwise", "hue:white", "sort:blossoms", "sort:blossoms"],
  ["healers_hand", "sort:herb", "sort:blossoms", "hue:green"], ["wild_tongue", "sort:fruit", "home:tree", "sort:nut"], ["calling", "sort:nut", "sort:nut", "hue:white"],
  ["wildfire", "hue:red", "sort:petals", "sort:sap"], ["thunderclap", "hue:yellow", "sort:fungus", "hue:white"],
  // Strong, of one thing: three things of the rarest, or four.
  ["embers", "flame_maple_sap", "sort:sap", "sort:berry", "hue:red"], ["vigour", "sort:herb", "sort:herb", "sort:herb", "hue:green"],
  ["ox", "sort:root", "sort:root", "sort:nut", "hue:brown"], ["oak_skin", "sort:bark", "sort:bark", "home:tree", "hue:brown"],
  ["clear_mind", "ghostlight_cap", "time:night", "sort:blossoms", "sort:fungus"], ["mending", "sort:leaves", "sort:leaves", "sort:herb", "hue:green"],
  ["cleansing", "time:dawn", "sort:herb", "sort:herb"], ["cleansing", "dewmoss", "time:dawn", "sort:herb", "sort:blossoms"],
  ["dragon_ward", "dragons_heart", "hue:red", "scarce:3", "strong"], ["spider_ward", "brood_mothers_eye", "spider_silk", "home:deadwood", "strong"],
  ["giant_ward", "troll_tooth", "sort:bark", "hue:brown", "strong"], ["hawk", "brood_mothers_eye", "sort:berry", "hue:dark", "strong"],
  ["wide_mind", "four_leaf_clover", "hue:purple", "sort:petals", "strong"], ["calling", "wisp_light", "fern_seed", "time:night", "strong"],
  // Long: a sap, a resin or a bark keeps it working.
  ["embers", "pine_resin", "hue:red", "sort:berry", "long"], ["oak_skin", "sort:bark", "sort:sap", "home:tree", "long"],
  ["mending", "sort:leaves", "sort:herb", "sort:sap", "long"], ["deep_well", "sort:blossoms", "sort:blossoms", "sort:sap", "long"],
  ["mail_skin", "sort:bark", "sort:bark", "sort:sap", "long"], ["hare", "sort:blossoms", "sort:petals", "sort:sap", "long"],
  ["wasp", "hue:yellow", "sort:fruit", "sort:sap", "long"], ["bear", "sort:fruit", "sort:nut", "sort:sap", "long"],
  ["hearth_ward", "home:water", "hue:red", "sort:bark", "long"], ["winters_cloak", "hue:red", "sort:fruit", "sort:sap", "long"],
  // Blends of two: weak from three things, strong from four.
  ["salamander", "hue:red", "sort:sap", "home:water"], ["salamander", "dragons_heart", "hue:red", "sort:sap", "home:water"],
  ["white_wolf", "hue:white", "hue:blue", "sort:fruit"], ["white_wolf", "hue:white", "hue:white", "hue:blue", "sort:fruit"],
  ["storm_rider", "hue:yellow", "sort:root", "home:water"], ["storm_rider", "hue:yellow", "hue:yellow", "sort:root", "home:water"],
  ["berserker", "sort:root", "hue:brown", "sort:herb"], ["berserker", "bear_claw", "boar_tusk", "sort:root", "sort:herb"],
  ["huntsman", "sort:berry", "hue:dark", "home:hedge"], ["huntsman", "boar_tusk", "sort:berry", "hue:dark", "home:hedge"],
  ["knight", "sort:bark", "sort:fruit", "sort:nut"], ["knight", "troll_tooth", "sort:bark", "sort:fruit", "sort:nut"],
  ["hedgehog", "home:hedge", "sort:leaves", "sort:bark"], ["hedgehog", "chitin_plate", "home:hedge", "sort:leaves", "sort:bark"],
  ["lamprey", "leech_jaws", "sort:herb", "sort:leaves"], ["lamprey", "lamprey", "leech_jaws", "sort:herb", "hue:green"],
  ["fen_walker", "home:water", "hue:dark", "sort:herb"], ["fen_walker", "mire_toad_skin", "adder_venom_sac", "home:water", "sort:herb"],
  ["wizard", "sort:blossoms", "sort:blossoms", "sort:fungus"], ["wizard", "wisp_light", "sort:blossoms", "sort:fungus", "time:night"],
  ["sun_wine", "hue:yellow", "sort:herb", "sort:petals"], ["sun_wine", "hue:yellow", "sort:herb", "sort:herb", "sort:petals"],
  ["pyromancer", "hue:orange", "hue:red", "sort:petals"], ["pyromancer", "flame_maple_sap", "hue:orange", "hue:red", "sort:petals"],
  ["rimewright", "hue:blue", "hue:white", "sort:petals"], ["rimewright", "hue:blue", "hue:white", "sort:blossoms", "sort:petals"],
  ["tempest", "hue:yellow", "hue:white", "sort:petals"], ["tempest", "hue:yellow", "hue:yellow", "hue:white", "sort:petals"],
  ["beastmaster", "hue:dark", "sort:fruit", "home:tree"], ["beastmaster", "wyvern_venom", "hue:dark", "sort:fruit", "home:tree"],
  ["pilgrim", "time:dawn", "sort:herb", "home:wayside"], ["pilgrim", "dewmoss", "sort:herb", "sort:herb", "home:wayside"],
  ["soldier", "yarrow_flowers", "sort:bark", "sort:leaves"], ["soldier", "yarrow_flowers", "soldiers_woundwort", "sort:bark", "sort:leaves"],
  ["giant_killer", "troll_tooth", "sort:root", "hue:brown"], ["giant_killer", "troll_tooth", "sort:root", "sort:root", "hue:brown"],
  ["road_warden", "ramsons_bulb", "hue:white", "home:wayside"], ["road_warden", "ramsons_bulb", "sort:root", "hue:white", "home:wayside"],
  // Blends of three: weak, four things.
  ["old_kings", "sort:herb", "sort:bark", "sort:fruit", "sort:nut"],
  ["archmage", "wisp_light", "sort:blossoms", "sort:blossoms", "hue:purple"],
  ["dragon_slayer", "dragons_heart", "home:water", "sort:root", "hue:brown"],
  // The mountains. (At the end: a written recipe's id counts the ones of its base before it.)
  ["mending", "home:rock", "hue:green", "sort:herb"], ["cooling", "iceland_moss", "home:rock", "sort:herb"],
  ["sure_foot", "home:rock", "sort:blossoms", "sort:petals"], ["sure_foot", "home:rock", "sort:blossoms", "sort:sap", "long"],
  ["stone_ward", "rock_salt", "home:rock", "sort:nut"], ["giant_ward", "home:rock", "hue:brown", "sort:bark"],
  ["wildfire", "brimstone", "hue:red", "sort:petals"],
  ["rimewright", "snow_gentian", "home:rock", "hue:white", "sort:petals"], ["pyromancer", "brimstone", "coal", "hue:red", "sort:petals"],
  // Kraken ink, a part like those above. (Here at the end for the same reason.)
  ["mire_ward", "kraken_ink", "hue:brown"], ["deep_well", "kraken_ink", "hue:green"], ["loosing", "kraken_ink", "home:water"], ["spellward", "kraken_ink", "home:wayside"],
];

/** What folk say of brewing (Hint). Told with the `lore` effect by id; the almanac keeps them. */
export const HINTS: Record<string, Hint> = {
  red_fire: { text: "Red things lean to fire: with a sap or a berry, they put fire in your blows.", about: ["embers", "wildfire", "salamander"] },
  saps_burn: { text: "Saps and resins burn, and keep a brew working long after.", about: ["embers", "kindler"] },
  orange_kindles: { text: "Orange things kindle: a fire-caller wants them, with a fungus or a flower.", about: ["kindler", "pyromancer"] },
  water_quenches: { text: "What grows by water quenches fire: with something red, fire can't take you.", about: ["hearth_ward", "salamander"] },
  blue_cold: { text: "Blue and white things hold the cold: in a berry, a root, or both together.", about: ["hoarfrost", "rime", "white_wolf"] },
  white_blossoms: { text: "White blossoms are for the frost-wise.", about: ["frostwise", "rimewright"] },
  red_fruit_warms: { text: "Red fruit keeps the winter out of your bones.", about: ["winters_cloak"] },
  yellow_lightning: { text: "Yellow things hold the lightning: yellow flowers, yellow saps.", about: ["thunder", "starlight", "thunderclap", "storm_rider"] },
  wet_roots: { text: "Roots from wet ground draw the lightning down, away from you.", about: ["stormward", "storm_rider"] },
  brown_roots: { text: "Brown roots and nuts give an ox's strength.", about: ["ox", "anvil", "berserker"] },
  dark_berries: { text: "Dark berries sharpen the eye: you see where to strike.", about: ["hawk", "huntsman"] },
  bark_skin: { text: "Bark hardens the skin, and what the trees give besides.", about: ["oak_skin", "mail_skin", "knight"] },
  hard_fungi: { text: "Hard brown fungi turn a point; white ones turn a spell.", about: ["turned_point", "spellward"] },
  hedge_bites: { text: "The hedge bites back: its leaves make a briar of you.", about: ["briar", "hedgehog"] },
  deadwood_drinks: { text: "What grows on dead wood drinks from the living, and keeps vermin and spiders off.", about: ["leech", "vermin_ward", "spider_ward"] },
  green_herbs: { text: "Green herbs heal: two together close a wound, with leaves they keep it closing.", about: ["vigour", "mending", "sun_wine"] },
  fruit_and_nuts: { text: "Fruit and nuts fill out the body, and a root with them.", about: ["bear", "knight"] },
  blossoms_mind: { text: "Blossoms calm the mind: two of them, or one with water, and your magic wells back.", about: ["deep_well", "wizard", "clear_mind"] },
  purple_mind: { text: "Purple petals and flowers widen the mind.", about: ["wide_mind", "archmage"] },
  night_mind: { text: "What is picked by night clears the mind, and turns spells.", about: ["clear_mind", "spellward"] },
  dawn_cleanses: { text: "What is gathered at dawn cleanses whatever ails you.", about: ["cleansing", "pilgrim"] },
  wayside_cures: { text: "Wayside plants are travellers' cures: roots for poison, leaves for bleeding.", about: ["purging", "stanching", "quickening"] },
  white_roots: { text: "White roots keep goblins off, and robbers too.", about: ["goblin_ward", "road_warden"] },
  tree_berries: { text: "Berries off a tree keep wolves away.", about: ["wolf_ward"] },
  parts_ward: { text: "A beast's part, brewed, wards against its own kind.", about: ["vermin_ward", "spider_ward", "dragon_ward", "mire_ward", "giant_ward"] },
  scarce_stronger: { text: "The scarcer the things in the pot, the stronger the brew comes out.", about: [] },
  herbs_blossoms_heal: { text: "A healer's hand wants herbs and blossoms together.", about: ["healers_hand"] },
  sap_loosens: { text: "Sap with leaves, or sap by water, loosens whatever holds you.", about: ["loosing"] },
  water_cools: { text: "What grows by water cools: white things for a fever, leaves for a burn.", about: ["cooling", "soothing"] },
  stone_stands: { text: "What grows on stone stands against harm: two such together turn stone itself, and one with a root or a bark turns a giant's fist.", about: ["stone_ward", "giant_ward"] },
  rock_flowers: { text: "A flower off the mountain rock gives you the goat's feet.", about: ["sure_foot"] },
  salt_wards: { text: "Salt wards: with something white against spells, with something dark against serpents, with a root against goblins.", about: ["spellward", "serpent_ward", "goblin_ward"] },
  stones_burn: { text: "There are stones that burn, coal and brimstone, and they burn in the pot as well: with a sap, or with something red.", about: ["embers", "wildfire", "pyromancer"] },
};
