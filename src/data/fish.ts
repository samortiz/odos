// Fish: where and when each kind bites, and how it takes the bait (FISH), and the fish as items
// (FISH_ITEMS, merged into ITEMS in rpg.ts). The rules of fishing are in rpg.ts and trades.ts.

import type { FishDef, ItemDef } from "../rpg";

/** Every kind of fish, in order of level (the fields are FishDef's, rpg.ts). */
export const FISH: FishDef[] = [
  // Small shoal fish: quick little shadows that worry at the bait.
  { id: "roach", name: "Roach", min: 1, xp: 3, where: { lake: 10, marsh: 6, river: 3 }, haunts: { slack: 1.4 },
    ways: { come: 2.4, nibble: [1, 2.6], grab: 0.15, leaves: 0.1, length: 0.24, width: 0.09, wag: 1.2 } },
  // Bold and greedy: often takes it at once.
  { id: "perch", name: "Perch", min: 1, xp: 4, where: { lake: 6, river: 3, marsh: 2 }, haunts: { cover: 3 }, when: ["dawn", "day", "dusk"],
    ways: { come: 2, nibble: [0.6, 1.6], grab: 0.45, leaves: 0.05, length: 0.28, width: 0.12, wag: 1 } },
  // A tiny bottom fish that picks and picks.
  { id: "gudgeon", name: "Gudgeon", min: 1, xp: 3, where: { brook: 10, river: 4 }, haunts: { slack: 1.3 },
    ways: { come: 2.6, nibble: [2, 4.5], grab: 0.05, leaves: 0.15, length: 0.16, width: 0.06, wag: 1.4 } },
  // Flat and broad on the bottom: a wide, round shadow that creeps up.
  { id: "flounder", name: "Flounder", min: 1, xp: 4, where: { estuary: 8, sea: 6 }, haunts: { meeting: 1.6 },
    ways: { come: 3.5, nibble: [1.5, 3], grab: 0.1, leaves: 0.1, length: 0.34, width: 0.26, wag: 0.4 } },
  // Tiddlers: worth little, but they bite when nothing else will.
  { id: "minnow", name: "Minnows", min: 1, xp: 2, where: { brook: 6, river: 2 }, haunts: { slack: 1.3 }, when: ["day"],
    ways: { come: 2, nibble: [1.5, 3.5], grab: 0.1, leaves: 0.2, length: 0.09, width: 0.03, wag: 1.6 } },
  { id: "bleak", name: "Bleak", min: 1, xp: 2, where: { river: 5, lake: 3 }, haunts: { out: 1.2 }, when: ["day"],
    ways: { come: 1.8, nibble: [0.6, 1.5], grab: 0.3, leaves: 0.15, length: 0.14, width: 0.04, wag: 1.3 } },
  { id: "stone_loach", name: "Stone loach", min: 1, xp: 2, where: { brook: 5 }, haunts: { fast: 1.3 }, when: ["night"],
    ways: { come: 3, nibble: [2, 4], grab: 0.05, leaves: 0.2, length: 0.1, width: 0.03, wag: 1.8 } },
  { id: "sprat", name: "Sprats", min: 1, xp: 2, where: { sea: 5 }, haunts: { out: 1.3 }, when: ["day"],
    ways: { come: 1.6, nibble: [0.5, 1.2], grab: 0.35, leaves: 0.15, length: 0.12, width: 0.03, wag: 1.3 } },
  { id: "dab", name: "Dabs", min: 2, xp: 3, where: { sea: 5, estuary: 3 }, haunts: { slack: 1.2 },
    ways: { come: 3.2, nibble: [1.2, 2.8], grab: 0.1, leaves: 0.1, length: 0.22, width: 0.16, wag: 0.4 } },
  { id: "dace", name: "Dace", min: 2, xp: 3, where: { river: 5, brook: 3 }, haunts: { fast: 1.4 }, when: ["day", "dusk"],
    ways: { come: 1.6, nibble: [0.5, 1.4], grab: 0.35, leaves: 0.12, length: 0.2, width: 0.05, wag: 1.1 } },
  { id: "rudd", name: "Rudd", min: 2, xp: 3, where: { marsh: 5, lake: 4 }, haunts: { slack: 1.3, cover: 1.3 }, when: ["day"],
    ways: { come: 2.2, nibble: [0.8, 2], grab: 0.25, leaves: 0.1, length: 0.22, width: 0.09, wag: 1.1 } },
  { id: "smelt", name: "Smelt", min: 3, xp: 3, where: { estuary: 6 }, haunts: { meeting: 1.4 }, when: ["dusk"],
    ways: { come: 1.8, nibble: [0.6, 1.6], grab: 0.3, leaves: 0.1, length: 0.18, width: 0.04, wag: 1.2 } },
  { id: "herring", name: "Herring", min: 3, xp: 4, where: { sea: 6 }, haunts: { out: 1.6, deep: 1.2 }, when: ["night"],
    ways: { come: 1.5, nibble: [0.5, 1.2], grab: 0.4, leaves: 0.1, length: 0.26, width: 0.06, wag: 1.1 } },
  // Deep-bodied and slow: mouths the bait a long while.
  { id: "bream", name: "Bream", min: 3, xp: 5, where: { lake: 5, marsh: 3 }, haunts: { slack: 1.3, deep: 1.5 }, when: ["dusk", "night", "dawn"],
    ways: { come: 4, nibble: [2.5, 5], grab: 0.05, leaves: 0.15, length: 0.4, width: 0.2, wag: 0.6 } },
  { id: "chub", name: "Chub", min: 4, xp: 5, where: { river: 6, brook: 2 }, haunts: { cover: 3, slack: 1.3 },
    ways: { come: 2.5, nibble: [1, 2.2], grab: 0.35, leaves: 0.1, length: 0.4, width: 0.14, wag: 0.9 } },
  // Darts in from the fast water and snatches.
  { id: "brown_trout", name: "Trout", min: 5, xp: 7, where: { brook: 5, river: 4 }, haunts: { fast: 2.2, meeting: 1.5 }, when: ["dawn", "dusk"],
    ways: { come: 1.6, nibble: [0.5, 1.2], grab: 0.55, leaves: 0.08, length: 0.4, width: 0.11, wag: 1 } },
  { id: "crucian_carp", name: "Crucian carp", min: 5, xp: 6, where: { marsh: 4, lake: 2 }, haunts: { slack: 1.5 }, when: ["dawn", "dusk"],
    ways: { come: 3.2, nibble: [2, 4], grab: 0.08, leaves: 0.15, length: 0.24, width: 0.13, wag: 0.7 } },
  { id: "mackerel", name: "Mackerel", min: 6, xp: 6, where: { sea: 7 }, haunts: { out: 2, deep: 1.3 }, when: ["day"],
    ways: { come: 1.4, nibble: [0.4, 1], grab: 0.6, leaves: 0.05, length: 0.34, width: 0.08, wag: 1.1 } },
  // A shy, thick-set fish of the weeds: the longest nibbler, and often gives it up.
  { id: "tench", name: "Tench", min: 7, xp: 8, where: { marsh: 5, lake: 1.5 }, haunts: { slack: 1.6 }, when: ["dawn", "night"],
    ways: { come: 4.5, nibble: [3, 6], grab: 0.05, leaves: 0.2, length: 0.45, width: 0.17, wag: 0.6 } },
  // Lurks in the rocks and weed under docks, up when the light is low.
  { id: "pollack", name: "Pollack", min: 8, xp: 8, where: { sea: 4 }, haunts: { cover: 2.2, deep: 1.3 }, when: ["dawn", "dusk"],
    ways: { come: 1.8, nibble: [0.6, 1.5], grab: 0.45, leaves: 0.08, length: 0.5, width: 0.13, wag: 0.9 } },
  { id: "grayling", name: "Grayling", min: 9, xp: 9, where: { river: 3, brook: 2 }, haunts: { fast: 2.5 }, when: ["day"],
    ways: { come: 2, nibble: [0.8, 2], grab: 0.3, leaves: 0.1, length: 0.38, width: 0.1, wag: 1 } },
  // A long thin shadow that winds its way in, and toys with the bait.
  { id: "eel", name: "Eels", min: 10, xp: 9, where: { marsh: 4, estuary: 4, lake: 2, river: 1 }, haunts: { cover: 2.5, deep: 1.3 }, when: ["dusk", "night"],
    ways: { come: 3.5, nibble: [2.5, 5.5], grab: 0.1, leaves: 0.12, length: 0.7, width: 0.06, wag: 3 } },
  // The shyest fish in the water: mouths the bait for ages and leaves it often.
  { id: "grey_mullet", name: "Grey mullet", min: 11, xp: 10, where: { estuary: 3, sea: 1.5 }, haunts: { cover: 1.6, meeting: 1.5 }, when: ["day"],
    ways: { come: 3.5, nibble: [3, 6.5], grab: 0.03, leaves: 0.25, length: 0.5, width: 0.14, wag: 0.8 } },
  { id: "barbel", name: "Barbel", min: 12, xp: 11, where: { river: 2.5 }, haunts: { fast: 2.4, deep: 1.3 }, when: ["dusk", "night"],
    ways: { come: 2.8, nibble: [1, 2.5], grab: 0.3, leaves: 0.08, length: 0.6, width: 0.13, wag: 0.8 } },
  { id: "cod", name: "Cod", min: 12, xp: 11, where: { sea: 3 }, haunts: { deep: 2, out: 1.5 },
    ways: { come: 2.6, nibble: [1, 2.4], grab: 0.35, leaves: 0.08, length: 0.7, width: 0.18, wag: 0.7 } },
  // Wriggles in like an eel, at night, and clamps on.
  { id: "lamprey", name: "Lampreys", min: 13, xp: 12, where: { estuary: 1.5, river: 1.2 }, haunts: { fast: 1.5, meeting: 1.5 }, when: ["night"],
    ways: { come: 3, nibble: [1.5, 3.5], grab: 0.2, leaves: 0.1, length: 0.6, width: 0.05, wag: 2.8 } },
  { id: "sea_bass", name: "Sea bass", min: 14, xp: 12, where: { sea: 3, estuary: 1.5 }, haunts: { meeting: 2.5, out: 1.3 }, when: ["dawn", "dusk"],
    ways: { come: 2, nibble: [0.6, 1.6], grab: 0.5, leaves: 0.08, length: 0.55, width: 0.17, wag: 0.9 } },
  // Old and wary: a big slow shadow that mouths the bait an age.
  { id: "carp", name: "Carp", min: 15, xp: 13, where: { lake: 1.5, marsh: 1 }, haunts: { slack: 1.5, deep: 1.3 }, when: ["dawn", "night"],
    ways: { come: 4.5, nibble: [3, 6], grab: 0.05, leaves: 0.2, length: 0.7, width: 0.24, wag: 0.5 } },
  { id: "burbot", name: "Burbot", min: 16, xp: 13, where: { lake: 1.2, river: 0.6 }, haunts: { deep: 2.5, cover: 1.3 }, when: ["night"],
    ways: { come: 3.5, nibble: [1.5, 3.5], grab: 0.15, leaves: 0.1, length: 0.55, width: 0.1, wag: 1.8 } },
  { id: "conger", name: "Conger eels", min: 17, xp: 14, where: { sea: 1.5 }, haunts: { cover: 2.5, deep: 1.5 }, when: ["night"],
    ways: { come: 3, nibble: [1.5, 4], grab: 0.25, leaves: 0.08, length: 1.1, width: 0.12, wag: 2.4 } },
  // Lies off, then strikes: a big shadow that nearly always takes it at once.
  { id: "pike", name: "Pike", min: 18, xp: 14, where: { lake: 1.2, marsh: 0.8 }, haunts: { deep: 3, cover: 1.5 }, when: ["dawn", "day"],
    ways: { come: 1.2, nibble: [0.4, 0.9], grab: 0.8, leaves: 0.05, length: 0.85, width: 0.16, wag: 0.5 } },
  { id: "sea_trout", name: "Sea trout", min: 20, xp: 16, where: { estuary: 2, river: 0.5 }, haunts: { meeting: 2.5, slack: 1.2 }, when: ["night"],
    ways: { come: 1.8, nibble: [0.6, 1.6], grab: 0.45, leaves: 0.1, length: 0.6, width: 0.15, wag: 0.9 } },
  { id: "char", name: "Char", min: 22, xp: 16, where: { lake: 0.8 }, haunts: { deep: 3 }, when: ["dawn"],
    ways: { come: 2.2, nibble: [0.8, 2], grab: 0.35, leaves: 0.1, length: 0.4, width: 0.11, wag: 1 } },
  { id: "salmon", name: "Salmon", min: 25, xp: 18, where: { estuary: 2.5, river: 0.4 }, haunts: { meeting: 3, fast: 1.5 }, when: ["dawn", "day"],
    ways: { come: 1.8, nibble: [0.8, 2], grab: 0.4, leaves: 0.1, length: 0.75, width: 0.2, wag: 0.8 } },
  { id: "turbot", name: "Turbot", min: 28, xp: 20, where: { sea: 0.7 }, haunts: { out: 1.8, deep: 1.5 }, when: ["day"],
    ways: { come: 4, nibble: [1.5, 3.5], grab: 0.15, leaves: 0.12, length: 0.6, width: 0.5, wag: 0.3 } },
  // The great armoured fish of the river mouth: comes up slow at first light.
  { id: "sturgeon", name: "Sturgeon", min: 32, xp: 26, where: { estuary: 0.5 }, haunts: { deep: 2, meeting: 2 }, when: ["dawn"],
    ways: { come: 4, nibble: [2, 4], grab: 0.2, leaves: 0.15, length: 1.3, width: 0.22, wag: 0.5 } },
];

export const FISH_ITEMS: Record<string, ItemDef> = {
  // Fish (fishing): they bite more often, and the better kinds come, as the skill grows.
  roach: { name: "Roach", heal: 3, mends: 10, stacks: true, value: 13, icon: "fish", tint: "#b9c2b0", text: "A small silver fish with red eyes. Bony." },
  perch: { name: "Perch", heal: 4, mends: 10, stacks: true, value: 15, icon: "fish_spiny", sort: "fish", tint: "#8f9a4a", text: "Striped and spiny-backed. Good fried." },
  brown_trout: { name: "Brown Trout", heal: 6, mends: 10, stacks: true, value: 25, icon: "fish_spotted", sort: "fish", tint: "#a8865a", text: "Speckled gold and brown. Fit for the mayor's table." },
  eel: { name: "Eel", heal: 6, mends: 10, stacks: true, value: 30, icon: "eel", sort: "fish", tint: "#5d5a3a", text: "Long, slippery and still wriggling. Jellied, it sells well." },
  pike: { name: "Pike", heal: 9, mends: 10, stacks: true, value: 50, icon: "fish_pike", sort: "fish", tint: "#6d7f4a", text: "A long green pike with a mouthful of teeth. The lake's wolf." },
  salmon: { name: "Salmon", heal: 12, mends: 10, stacks: true, value: 70, icon: "fish_spotted", sort: "fish", tint: "#d08a6a", text: "A great silver salmon, run in from the sea. A lord's fish." },
  gudgeon: { name: "Gudgeon", heal: 2, mends: 10, stacks: true, value: 13, icon: "fish_whiskered", sort: "fish", tint: "#a89a70", text: "A little whiskered bottom-feeder from a gravelly run. Fried whole, by the handful." },
  bream: { name: "Bream", heal: 5, mends: 10, stacks: true, value: 18, icon: "fish_deep", sort: "fish", tint: "#b8a050", text: "Deep-bodied and bronze, and slimy as a wet sack. Bony, but it fills a pot." },
  tench: { name: "Tench", heal: 6, mends: 10, stacks: true, value: 25, icon: "fish_deep", sort: "fish", tint: "#6a7a3a", text: "Olive-green and slippery, with little red eyes. Folk say its slime heals other fish." },
  chub: { name: "Chub", heal: 4, mends: 10, stacks: true, value: 18, icon: "fish", tint: "#8a8a70", text: "A fat, big-mouthed river fish. Eats anything, and tastes of not much." },
  grayling: { name: "Grayling", heal: 6, mends: 10, stacks: true, value: 30, icon: "fish_sail", sort: "fish", tint: "#8a94a0", text: "Silver-grey, with a great sail of a back fin. Smells of thyme fresh from the water." },
  flounder: { name: "Flounder", heal: 5, mends: 10, stacks: true, value: 15, icon: "flatfish", sort: "fish", tint: "#9a8060", text: "A flat brown fish with both eyes on one side. Lies in the mud where the river meets the sea." },
  mackerel: { name: "Mackerel", heal: 7, mends: 10, stacks: true, value: 20, icon: "fish_barred", sort: "fish", tint: "#4a7a8a", text: "Barred blue and green, and oily. Eat it today; it won't keep." },
  sea_bass: { name: "Sea Bass", heal: 10, mends: 10, stacks: true, value: 45, icon: "fish_spiny", sort: "fish", tint: "#a0a8b0", text: "A big silver bass from the surf. A fish for a feast." },
  minnow: { name: "Minnow", heal: 1, mends: 8, stacks: true, value: 4, icon: "fish_slim", sort: "fish", tint: "#9aa88a", text: "A finger-long thing, olive and gold. Hardly a mouthful: fried by the dozen, or kept for bait." },
  bleak: { name: "Bleak", heal: 1, mends: 8, stacks: true, value: 6, icon: "fish_slim", sort: "fish", tint: "#c8d0d0", text: "A slip of a silver fish that shoals at the top of the water. Its scales were scraped off once, for false pearls." },
  stone_loach: { name: "Stone Loach", heal: 1, mends: 8, stacks: true, value: 5, icon: "fish_whiskered", sort: "fish", tint: "#8a7a5a", text: "A little whiskered thing that hides under the stones by day and comes out to feed in the dark." },
  sprat: { name: "Sprat", heal: 1, mends: 8, stacks: true, value: 5, icon: "fish_slim", sort: "fish", tint: "#a8b8c0", text: "A little silver sea fish that comes in shoals of thousands. Salted down by the barrel for winter." },
  dab: { name: "Dab", heal: 2, mends: 10, stacks: true, value: 9, icon: "flatfish", sort: "fish", tint: "#a89070", text: "A little flatfish, rough as a cat's tongue on top. Sweeter than a flounder." },
  smelt: { name: "Smelt", heal: 2, mends: 10, stacks: true, value: 10, icon: "fish_slim", sort: "fish", tint: "#b8c8c0", text: "Slim, silver and nearly see-through. Fresh from the water it smells, of all things, of cucumber." },
  dace: { name: "Dace", heal: 2, mends: 10, stacks: true, value: 11, icon: "fish_slim", sort: "fish", tint: "#b0b8b0", text: "A quick little silver fish of clean runs. It darts off the moment your shadow touches the water." },
  herring: { name: "Herring", heal: 3, mends: 10, stacks: true, value: 11, icon: "fish_slim", sort: "fish", tint: "#8aa0b0", text: "Silver and blue, and so many come in at once the sea seems to boil. Salt it, smoke it, or eat it tonight." },
  rudd: { name: "Rudd", heal: 3, mends: 10, stacks: true, value: 12, icon: "fish_deep", sort: "fish", tint: "#c0a050", text: "Gold-flanked, with fins as red as a robin's breast. Takes from the top of the water on a warm day." },
  crucian_carp: { name: "Crucian Carp", heal: 4, mends: 10, stacks: true, value: 16, icon: "fish_deep", sort: "fish", tint: "#b09040", text: "A round little golden carp of ponds and ditches. It will live a day out of water, the old wives say." },
  pollack: { name: "Pollack", heal: 6, mends: 10, stacks: true, value: 22, icon: "fish", tint: "#6a7a50", text: "Bronze-green, from the rocks and weed under the docks. It comes up to feed when the light is low." },
  grey_mullet: { name: "Grey Mullet", heal: 7, mends: 10, stacks: true, value: 28, icon: "fish", tint: "#9aa0a8", text: "Thick-lipped, grey and shy as a deer: it mouths a bait for an age, and leaves it more often than not." },
  barbel: { name: "Barbel", heal: 7, mends: 10, stacks: true, value: 32, icon: "fish_whiskered", sort: "fish", tint: "#9a8050", text: "A long bronze bottom fish with four whiskers. Pulls like a carthorse. Never eat the roe." },
  cod: { name: "Cod", heal: 8, mends: 10, stacks: true, value: 34, icon: "fish_whiskered", sort: "fish", tint: "#8a8a6a", text: "A great mottled cod with a whisker under its chin. Salted and dried, it keeps all winter." },
  burbot: { name: "Burbot", heal: 8, mends: 10, stacks: true, value: 38, icon: "fish_whiskered", sort: "fish", tint: "#6a6040", text: "The freshwater cod: mottled, whiskered and slimy. It feeds only in the dark and the cold." },
  carp: { name: "Carp", heal: 9, mends: 10, stacks: true, value: 40, icon: "fish_deep", sort: "fish", tint: "#a08040", text: "A great bronze carp, the kind the great houses keep in stew-ponds for fast days. Old and wary." },
  lamprey: { name: "Lamprey", heal: 7, mends: 10, stacks: true, value: 45, icon: "eel", sort: "fish", tint: "#6a6a7a", text: "Eel-shaped, with a round sucking mouth and no jaw. Baked in a pie, a dish for kings, who have died of eating too many." },
  conger: { name: "Conger", heal: 10, mends: 10, stacks: true, value: 48, icon: "eel", sort: "fish", tint: "#4a4a4a", text: "A conger as thick as your arm and longer than you are, out of the holes under the docks. Bites like a dog." },
  char: { name: "Char", heal: 10, mends: 10, stacks: true, value: 55, icon: "fish_spotted", sort: "fish", tint: "#c05a40", text: "Red-bellied and speckled, from cold deep water. It only comes up at first light." },
  sea_trout: { name: "Sea Trout", heal: 11, mends: 10, stacks: true, value: 60, icon: "fish_spotted", sort: "fish", tint: "#b0b8c0", text: "A trout that went to sea and came back silver. It runs up from the salt in the dark." },
  turbot: { name: "Turbot", heal: 14, mends: 10, stacks: true, value: 95, icon: "flatfish", sort: "fish", tint: "#8a7a60", text: "A great round flatfish studded with bony knobs. The finest fish in the sea, the cooks say." },
  sturgeon: { name: "Sturgeon", heal: 18, mends: 10, stacks: true, value: 150, icon: "fish_plated", sort: "fish", tint: "#7a7a6a", text: "Armoured in rows of bony plates and longer than a man. A royal fish: by old right, the lord's." },
};
