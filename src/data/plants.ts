// What each plant on the maps gives a forager (PLANTS), and which trees and fallen wood can be cut
// (WOOD), both by landscape prop name. The goods themselves are in forage.ts; the rules of
// gathering in src/forage.ts. How many of each plant the maps place is in plant_counts.ts.

import type { PlantDef } from "../forage";

const BIRCH: PlantDef = { parts: [{ item: "birch_bark", w: 5 }, { item: "birch_sap", w: 3, min: 2 }], loads: 2, regrow: 48 };
const OAK: PlantDef = { parts: [{ item: "acorns", w: 6 }, { item: "oak_gall", w: 2, min: 5 }], loads: 2, regrow: 48 };
const PINE: PlantDef = { parts: [{ item: "pine_needles", w: 4 }, { item: "pine_resin", w: 4, min: 2 }], loads: 2, regrow: 48 };
const HOLLY: PlantDef = { parts: [{ item: "holly_leaf", w: 4 }, { item: "holly_berries", w: 4 }, { item: "winter_berry_root", w: 0.7, min: 12 }] };
const JUNIPER: PlantDef = { parts: [{ item: "juniper_berries", w: 1 }] };
const LOG: PlantDef = { parts: [{ item: "turkey_tail_bracket", w: 4, min: 2 }, { item: "wood_ear", w: 3, min: 4 }], loads: 2, regrow: 72 };
const STUMP: PlantDef = { parts: [{ item: "honey_fungus", w: 1, min: 3 }], loads: 2, regrow: 72 };
const DEAD_OAK: PlantDef = { parts: [{ item: "turkey_tail_bracket", w: 3, min: 2 }, { item: "chicken_of_the_woods", w: 2, min: 5 }], loads: 2, regrow: 72 };
const DEAD_BIRCH: PlantDef = { parts: [{ item: "birch_polypore", w: 3, min: 3 }, { item: "tinder_fungus", w: 2, min: 6 }], loads: 2, regrow: 72 };
const DEAD_PINE: PlantDef = { parts: [{ item: "fatwood", w: 3, min: 2 }, { item: "turkey_tail_bracket", w: 2, min: 2 }], loads: 2, regrow: 72 };

/** What each plant gives, by landscape prop name. Small plants are the decoration props. */
export const PLANTS: Record<string, PlantDef> = {
  // Meadow and wayside (small)
  "Dandelions": { parts: [{ item: "dandelion_root", w: 6 }, { item: "wishing_clock_seeds", w: 2, min: 4 }] },
  "Buttercups": { parts: [{ item: "buttercup_petals", w: 6 }, { item: "crowfoot_sap", w: 2, min: 6 }] },
  "Daisies": { parts: [{ item: "days_eye_daisies", w: 1 }] },
  "Plantain": { parts: [{ item: "waybread_leaf", w: 1 }] },
  "Dock": { parts: [{ item: "dock_leaf", w: 5 }, { item: "yellow_dock_root", w: 3, min: 3 }] },
  "Nettles": { parts: [{ item: "nettle_tops", w: 5 }, { item: "nettle_fibre", w: 3, min: 5 }] },
  "Thistle": { parts: [{ item: "thistle_down", w: 5 }, { item: "blessed_thistle_seed", w: 2, min: 7 }] },
  "Cow Parsley": { parts: [{ item: "cow_parsley_seed", w: 6 }, { item: "hemlock_root", w: 1, min: 12 }] },
  "Yarrow": { parts: [{ item: "yarrow_flowers", w: 4 }, { item: "soldiers_woundwort", w: 4, min: 2 }] },
  "Clover": { parts: [{ item: "clover_blossom", w: 10 }, { item: "four_leaf_clover", w: 0.4, min: 10 }] },
  "Foxglove": { parts: [{ item: "fairy_thimble_bells", w: 4 }, { item: "foxglove_leaf", w: 3, min: 3 }] },
  "Mullein": { parts: [{ item: "mullein_leaf", w: 4 }, { item: "hags_taper_spike", w: 2, min: 6 }] },
  "Poppies": { parts: [{ item: "poppy_petals", w: 6 }, { item: "poppy_milk", w: 1.5, min: 9, hours: [17, 8] }] },
  "Cornflowers": { parts: [{ item: "cornflower_petals", w: 1 }] },
  "Bluebells": { parts: [{ item: "bluebell_bulb", w: 1, min: 2 }] },
  "Moss Cushion": { parts: [{ item: "cushion_moss", w: 5 }, { item: "dewmoss", w: 3, min: 8, hours: [4, 8] }] },
  "Toadstools": { parts: [{ item: "brown_toadstool", w: 6 }, { item: "ghostlight_cap", w: 2, min: 12, hours: [21, 4] }] },
  "Fly Agaric": { parts: [{ item: "fly_agaric_cap", w: 1, min: 2 }] },
  "Wild Oats": { parts: [{ item: "wild_oats", w: 1 }] },
  "Fern": { parts: [{ item: "fiddlehead_fern", w: 6 }, { item: "fern_seed", w: 0.6, min: 10, hours: [23, 3] }] },
  "Moonwort": { parts: [{ item: "moonwort", w: 1, min: 6, hours: [22, 4] }] },
  "Field Mushrooms": { parts: [{ item: "field_mushrooms", w: 1, hours: [4, 9] }] },
  // Water's edge (small)
  "White Water Lily": { parts: [{ item: "water_lily_root", w: 1, min: 5 }] },
  "Yellow Pond Lily": { parts: [{ item: "brandy_bottle_seedhead", w: 1, min: 4 }] },
  "Yellow Flag": { parts: [{ item: "flag_iris_root", w: 1, min: 3 }] },
  "Marsh Marigold": { parts: [{ item: "kingcup_petals", w: 1 }] },
  "Horsetail": { parts: [{ item: "horsetail_stems", w: 1 }] },
  "Arrowhead": { parts: [{ item: "arrowhead_tuber", w: 1, min: 2 }] },
  "Bulrush": { parts: [{ item: "bulrush_root", w: 1 }] },
  "Cattails": { parts: [{ item: "cattail_fluff", w: 4 }, { item: "bulrush_root", w: 2, min: 3 }] },
  "Soft Rush": { parts: [{ item: "rush_pith", w: 1 }] },
  // Found in one biome only (maps/scatter.toml)
  "Wild Strawberries": { parts: [{ item: "wild_strawberries", w: 5 }, { item: "strawberry_leaf", w: 2, min: 3 }] },
  "Ramsons": { parts: [{ item: "ramsons", w: 6 }, { item: "ramsons_bulb", w: 2, min: 4 }] },
  "Chanterelles": { parts: [{ item: "chanterelles", w: 1, min: 2 }] },
  "Lily of the Valley": { parts: [{ item: "lily_of_the_valley_bells", w: 1, min: 2 }] },
  "Cowslips": { parts: [{ item: "cowslips", w: 5 }, { item: "cowslip_root", w: 2, min: 4 }] },
  "Wild Thyme": { parts: [{ item: "wild_thyme", w: 1 }] },
  "Corncockle": { parts: [{ item: "corncockle_petals", w: 5 }, { item: "corncockle_seed", w: 2, min: 5 }] },
  "Fat Hen": { parts: [{ item: "fat_hen", w: 5 }, { item: "fat_hen_seed", w: 3, min: 3 }] },
  "Stonecrop": { parts: [{ item: "wall_pepper", w: 1 }] },
  "Harebells": { parts: [{ item: "harebells", w: 1 }] },
  "Roseroot": { parts: [{ item: "roseroot", w: 1, min: 5 }] },
  "Meadowsweet": { parts: [{ item: "meadowsweet", w: 1 }], loads: 2, regrow: 48 },
  "Sundew": { parts: [{ item: "sundew", w: 1, min: 5 }] },
  "Sea Kale": { parts: [{ item: "sea_kale", w: 1 }] },
  "Samphire": { parts: [{ item: "samphire", w: 1 }] },
  // The seashore (the shore rule)
  "Mussel Bed": { parts: [{ item: "mussels", w: 4 }, { item: "whelks", w: 1, min: 3 }] },
  "Clam Bed": { parts: [{ item: "clams", w: 3, min: 2 }, { item: "cockles", w: 2 }] },
  "Bladderwrack": { parts: [{ item: "bladderwrack", w: 1 }] },
  "Sea Beet": { parts: [{ item: "sea_beet", w: 1 }] },
  "Sea Holly": { parts: [{ item: "eryngo_root", w: 1, min: 3 }] },
  "Barnacled Rock": { parts: [{ item: "mussels", w: 5 }, { item: "periwinkles", w: 3, min: 2 }, { item: "shore_crab", w: 1.5, min: 4 }], loads: 3, regrow: 24 },
  // Found in one named place only
  "Sea Pinks": { parts: [{ item: "sea_pinks", w: 1 }] },
  "Pasqueflower": { parts: [{ item: "pasqueflower", w: 1, min: 4 }] },
  "Saltcap": { parts: [{ item: "saltcap", w: 1, min: 4 }] },
  "Herb Paris": { parts: [{ item: "truelove_berry", w: 1, min: 6 }] },
  "Deadly Nightshade": { parts: [{ item: "dwale_berries", w: 5, min: 5 }, { item: "dwale_root", w: 1, min: 10 }] },
  "Marsh Orchid": { parts: [{ item: "marsh_orchid", w: 5 }, { item: "orchid_tuber", w: 1.5, min: 7 }] },
  "Cloudberry": { parts: [{ item: "cloudberries", w: 1, min: 3 }] },
  "Valerian": { parts: [{ item: "valerian_flowers", w: 3 }, { item: "valerian_root", w: 3, min: 4 }], loads: 2, regrow: 48 },
  // The mountains: on every range's stone (rocky_foot, fells, mountains)
  "Mossy Boulder": { parts: [{ item: "rock_moss", w: 1 }], loads: 2, regrow: 48 },
  "Lichened Stones": { parts: [{ item: "crottle", w: 1 }] },
  "Mountain Avens": { parts: [{ item: "mountain_avens", w: 1 }] },
  "Purple Saxifrage": { parts: [{ item: "purple_saxifrage", w: 1 }] },
  "Moss Campion": { parts: [{ item: "moss_campion", w: 1 }] },
  "Alpine Lady's Mantle": { parts: [{ item: "ladys_mantle_leaf", w: 1 }] },
  // One range's own
  "Snow Gentian": { parts: [{ item: "snow_gentian", w: 1, min: 12 }] },
  "Iceland Moss": { parts: [{ item: "iceland_moss", w: 1, min: 4 }] },
  "Mountain Pansy": { parts: [{ item: "mountain_pansy", w: 1, min: 4 }] },
  // Minerals, chipped off the rock
  "Salt Crag": { parts: [{ item: "rock_salt", w: 1 }], loads: 3, regrow: 96 },
  "Coal Seam": { parts: [{ item: "coal", w: 1 }], loads: 3, regrow: 96 },
  "Brimstone Crust": { parts: [{ item: "brimstone", w: 1, min: 8 }], loads: 2, regrow: 96 },
  // Shrubs
  "Bramble": { parts: [{ item: "blackberries", w: 6 }, { item: "bramble_leaf", w: 2, min: 2 }] },
  "Gorse": { parts: [{ item: "gorse_flowers", w: 1 }], loads: 2 },
  "Elder": { parts: [{ item: "elderflowers", w: 4 }, { item: "elderberries", w: 4, min: 2 }, { item: "elder_mothers_bark", w: 0.8, min: 10 }] },
  "Holly Bush": HOLLY,
  "Juniper Bush": JUNIPER,
  "Wild Rose": { parts: [{ item: "rose_hips", w: 4 }, { item: "wild_rose_petals", w: 4 }] },
  "Box Shrub": { parts: [{ item: "box_leaves", w: 1, min: 2 }], loads: 2 },
  "Heather": { parts: [{ item: "heather_tips", w: 8 }, { item: "white_heather_sprig", w: 0.6, min: 8 }], loads: 2 },
  "Bilberry": { parts: [{ item: "bilberries", w: 6 }, { item: "bilberry_leaf", w: 2, min: 3 }] },
  "Spindle": { parts: [{ item: "spindle_berries", w: 1, min: 4 }], loads: 2 },
  "Blackthorn": { parts: [{ item: "sloes", w: 1 }], loads: 3, regrow: 48 },
  "Bullace": { parts: [{ item: "bullaces", w: 1, min: 2 }], loads: 3, regrow: 48 },
  "Woodbine": { parts: [{ item: "woodbine_flowers", w: 1, hours: [19, 2] }], loads: 2, regrow: 48 },
  // Trees
  "Field Maple": { parts: [{ item: "field_maple_sap", w: 6, min: 3 }, { item: "flame_maple_sap", w: 0.5, min: 15 }], loads: 2, regrow: 48 },
  "Silver Birch": BIRCH,
  "Birch Clump": BIRCH,
  "Birch Saplings": { parts: [{ item: "birch_bark", w: 1 }], loads: 1, regrow: 48 },
  "Oak": OAK,
  "Young Oak": OAK,
  "Pine": PINE,
  "Young Pine": PINE,
  "Spruce": PINE,
  "Fir": PINE,
  "Larch": PINE,
  "Ash": { parts: [{ item: "ash_keys", w: 1 }], loads: 2, regrow: 48 },
  "Beech": { parts: [{ item: "beechnuts", w: 1 }], loads: 2, regrow: 48 },
  "Lime": { parts: [{ item: "lime_blossom", w: 1 }], loads: 2, regrow: 48 },
  "Rowan": { parts: [{ item: "rowan_berries", w: 6 }, { item: "witchwood_twig", w: 1, min: 8 }], loads: 2, regrow: 48 },
  "Hawthorn": { parts: [{ item: "haws", w: 4 }, { item: "may_blossom", w: 3, min: 2 }], loads: 2, regrow: 48 },
  "Alder": { parts: [{ item: "alder_bark", w: 1, min: 2 }], loads: 2, regrow: 48 },
  "Willow": { parts: [{ item: "willow_bark", w: 1 }], loads: 2, regrow: 48 },
  "Crab Apple": { parts: [{ item: "crab_apples", w: 1 }], loads: 3, regrow: 48 },
  "Wild Cherry": { parts: [{ item: "wild_cherries", w: 6 }, { item: "cherry_gum", w: 1, min: 6 }], loads: 2, regrow: 48 },
  "Wild Pear": { parts: [{ item: "wild_pears", w: 1 }], loads: 3, regrow: 48 },
  "Medlar": { parts: [{ item: "medlars", w: 1, min: 3 }], loads: 2, regrow: 48 },
  "Wild Service": { parts: [{ item: "chequers", w: 1, min: 4 }], loads: 2, regrow: 48 },
  "Hazel": { parts: [{ item: "hazelnuts", w: 1 }], loads: 3, regrow: 48 },
  "Holly": HOLLY,
  "Juniper": JUNIPER,
  "Yew": { parts: [{ item: "yew_berries", w: 1, min: 6 }], loads: 2, regrow: 48 },
  "Elm": { parts: [{ item: "slippery_elm_bark", w: 1, min: 4 }], loads: 2, regrow: 48 },
  // Dead wood: fungi
  "Dead Oak": DEAD_OAK,
  "Fallen Oak": DEAD_OAK,
  "Dead Birch": DEAD_BIRCH,
  "Birch Log": DEAD_BIRCH,
  "Dead Snag": DEAD_BIRCH,
  "Dead Pine": DEAD_PINE,
  "Fallen Pine": DEAD_PINE,
  "Fallen Log": LOG,
  "Mossy Log": LOG,
  "Great Log": LOG,
  "Uprooted Tree": LOG,
  "Mossy Stump": LOG,
  "Stump": STUMP,
  "Broken Stump": STUMP,
};

/** Trees and fallen wood that can be cut, by prop name, and what better wood each gives. */
export const WOOD: Record<string, { timber: boolean; yew?: boolean }> = Object.fromEntries([
  ...["Silver Birch", "Birch Clump", "Elm", "Field Maple", "Ash", "Beech", "Lime", "Rowan", "Hawthorn", "Alder",
    "Willow", "Aspen", "Crab Apple", "Hazel", "Holly", "Spruce", "Fir", "Larch", "Juniper"].map((n) => [n, { timber: true }]),
  ["Yew", { timber: true, yew: true }],
  ...["Dead Oak", "Dead Pine", "Dead Birch", "Fallen Log", "Mossy Log", "Uprooted Tree", "Birch Log", "Great Log", "Fallen Oak", "Fallen Pine"]
    .map((n) => [n, { timber: false }]),
]);
