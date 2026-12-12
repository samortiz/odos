// What placed chests hold the first time they are opened.

/**
 * What a chest holds the first time it is opened, by its place id in the map (a placed chest,
 * asset prp_020, with an id). Chests without an entry start empty.
 */
export const CHEST_CONTENTS: Record<string, [id: string, qty?: number][]> = {
  // The old camp in the cave under the Greyfells, where Tom (Maud's son) left his father's
  // horn when the spiders ran him off: the quest "horn", for Annot in the Arms.
  cave_camp: [["silver_rimmed_horn"], ["dried_meat", 2], ["jug_of_ale"]],
  // The player's own cottage, once Thurkil the fisher's: the receipts he left in the chest by
  // the bed, two plain dishes and a draught against venom, for a first meal and a first fight.
  home_chest: [["recipe_fish_in_leaves"], ["recipe_dandelion_pottage"], ["recipe_potion_purging"]],
};
