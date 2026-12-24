// The island's caves, for balancing (tools/cavestats.ts): the levels of each, from the way in down,
// and how hard each is meant to be. A cave with foes in it belongs here.

/** How hard a cave is: its foes by the tiers of maps/creatures.toml, its treasure by CHEST_LOOT (chests.ts). */
export type Band = "early" | "mid" | "late" | "hardest";

/** What each band's levels may hold: the tier (maps/creatures.toml) its hardest foe must reach and may not
 *  pass, and the tiers of treasure its chests may have. */
export const BANDS: Record<Band, { foes: [least: string, most: string]; loot: string[] }> = {
  early: { foes: ["safe", "moderate"], loot: ["early", "early_mid"] },
  mid: { foes: ["moderate", "hard"], loot: ["early_mid", "mid", "mid_late"] },
  late: { foes: ["hard", "hardest"], loot: ["mid_late", "late", "late_hardest"] },
  hardest: { foes: ["hardest", "hardest"], loot: ["late", "late_hardest", "hardest"] },
};

/** Each cave's levels, by map, from the top down. */
export const CAVES: { map: string; band: Band }[][] = [
  [{ map: "int_cave", band: "early" }],
  [{ map: "int_shore_cave", band: "early" }],
  [{ map: "int_downs_cave", band: "mid" }],
  [{ map: "int_root_cave", band: "mid" }],
  [{ map: "int_chalk_cave", band: "mid" }],
  [{ map: "int_greyfells_west", band: "mid" }],
  [{ map: "int_greyspine_cave", band: "mid" }],
  [{ map: "int_old_mine_1", band: "mid" }, { map: "int_old_mine_2", band: "mid" }, { map: "int_old_mine_3", band: "late" }, { map: "int_old_mine_4", band: "late" }],
  [{ map: "int_greyfells_east_1", band: "late" }, { map: "int_greyfells_east_2", band: "late" }],
  [{ map: "int_crowns_cave_1", band: "late" }, { map: "int_crowns_cave_2", band: "late" }],
  [{ map: "int_dragon_deeps_1", band: "hardest" }, { map: "int_dragon_deeps_2", band: "hardest" }, { map: "int_dragon_deeps_3", band: "hardest" }, { map: "int_dragon_lair", band: "hardest" }],
];
