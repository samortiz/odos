// What carcasses give a butcher (meat) and a skinner (hides). rpg.ts merges carcassGoods()
// into ITEMS.

import type { Icon, ItemDef } from "../rpg";

/**
 * Meat (butchery) and hides (skinning) from carcasses, each with a "prime" grade worth more
 * that only a practised hand gets. A creature names what it gives in its def (creatures.ts,
 * `carcass`). Wolf pelts are listed with the trophies (items.ts), and get a prime grade here.
 */
export const MEAT: [id: string, name: string, value: number, tint: string, text: string][] = [
  ["jointed_hare", "Jointed Hare", 6, "#b0605a", "A hare skinned and jointed, ready for the pot."],
  ["dressed_fowl", "Dressed Fowl", 5, "#e0c0a0", "Plucked and drawn."],
  ["pheasant", "Pheasant", 9, "#c89068", "A brace's worth of dark game bird, hung a few days. Better than any hen."],
  ["venison", "Venison", 18, "#8a3a34", "Dark red deer meat. The forester had better not ask where you got it."],
  ["mutton", "Mutton", 15, "#b2554a", "A joint of sheep."],
  ["pork", "Pork", 16, "#d8908a", "A side of pig, fat and pale."],
  ["beef", "Beef", 18, "#9a3e36", "A heavy joint of beef."],
  ["goat_meat", "Goat Meat", 15, "#a05048", "Lean and strong-tasting."],
  ["bear_meat", "Bear Meat", 20, "#7a3a2e", "Dark and rich, marbled with fat. Wants long, slow cooking."],
  ["boar_meat", "Boar Meat", 20, "#8a3e36", "Dark, lean wild pork. The Arms' cook would give a great deal for a haunch of it."],
  ["beaver_tail", "Beaver Tail", 10, "#4a3e36", "A beaver's flat scaly tail, all fat under the scales. The friars hold it is fish, so it may be eaten in Lent."],
  ["toad_legs", "Toad Legs", 8, "#b8a888", "The meaty hind legs of a mire toad, skinned. A delicacy, fried in butter, if you can face it."],
];
export const HIDES: [id: string, name: string, value: number, tint: string, text: string][] = [
  ["hare_pelt", "Hare Pelt", 10, "#9a7a58", "Soft brown fur, for lining gloves."],
  ["fox_pelt", "Fox Pelt", 18, "#c4662e", "A red fox's fur, brush and all."],
  ["deer_hide", "Deer Hide", 18, "#a0724a", "A red deer's hide, for buckskin."],
  ["stag_hide", "Stag Hide", 28, "#8a6040", "A big stag's hide, thick at the neck."],
  ["sheepskin", "Sheepskin", 12, "#e4dcc4", "A sheepskin with the wool on."],
  ["cowhide", "Cowhide", 20, "#5a3a2a", "A whole hide, heavy. The tanner's bread and butter."],
  ["pigskin", "Pigskin", 10, "#d8a090", "Tough and bristly."],
  ["goatskin", "Goatskin", 10, "#b8a080", "For a water skin, or vellum."],
  ["badger_pelt", "Badger Pelt", 16, "#7a7a7a", "Coarse grey hair, prized for brushes."],
  ["beaver_pelt", "Beaver Pelt", 30, "#5e3c22", "Thick, glossy chestnut fur with a dense underfur. The best felt hats are made of it."],
  ["otter_pelt", "Otter Pelt", 30, "#5a4030", "Dense, waterproof fur. Furriers fight over these."],
  ["bear_pelt", "Bear Pelt", 150, "#5a3d26", "A whole brown bearskin, heavy as a man. A lord's bed-cover, or a winter cloak."],
  ["cougar_pelt", "Cougar Pelt", 80, "#a8784a", "A long tawny pelt, the tail tipped black. Hunters who take one tell the story for years."],
  ["boar_hide", "Boar Hide", 30, "#5e544a", "Coarse, bristly and tough as a boot sole. Good for shield faces and saddle flaps."],
];
/** Carcass goods drawn as something more particular than a joint or a hide. */
const CARCASS_LOOKS: Record<string, Icon> = {
  dressed_fowl: "fowl", pheasant: "fowl", beaver_tail: "beaver_tail", toad_legs: "toad_legs",
  hare_pelt: "pelt", fox_pelt: "pelt", badger_pelt: "pelt", beaver_pelt: "pelt", otter_pelt: "pelt",
  bear_pelt: "pelt", cougar_pelt: "pelt", sheepskin: "fleece",
};
/** The prime grade of a carcass good: how much more it is worth. */
export const PRIME_VALUE = 2.5;

export function carcassGoods(): Record<string, ItemDef> {
  const out: Record<string, ItemDef> = {};
  const add = (list: typeof MEAT, sort: Icon, prime: string) => {
    for (const [id, name, value, tint, text] of list) {
      const icon = CARCASS_LOOKS[id] ?? sort;
      out[id] = { name, stacks: true, value, icon, sort, tint, text };
      out[`prime_${id}`] = { name: `${prime} ${name}`, stacks: true, value: Math.round(value * PRIME_VALUE), icon, sort, tint, text: `${text} Cleanly taken: it fetches more.` };
    }
  };
  add(MEAT, "meat", "Prime");
  add(HIDES, "hide", "Fine");
  out.prime_wolf_pelt = { name: "Fine Wolf Pelt", stacks: true, value: Math.round(25 * PRIME_VALUE), icon: "pelt", sort: "hide", tint: "#9aa0a4", text: "A whole grey pelt without a nick in it." };
  return out;
}
