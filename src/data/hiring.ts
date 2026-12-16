// What people ask to be hired for (the sums are in hiring.ts). A day's wage is worked out from
// their level, skills, schools of magic and spells; the fee to sign them on and their death-fee
// follow from the wage. What gear they have is their own, and costs the player nothing.
//
// Set against what a player takes in a day (daytime.ts) from loot sold at the shops, reckoned at
// five foes of their own level a day: someone about as good as the player asks a tenth of it or a
// little less, so a full party costs a quarter, and someone well above them most of a day's work.

import type { SkillId } from "../rpg";

export const PAY = {
  /** Copper a day for anyone at all, and for each level. */
  base: 2.5,
  perLevel: 1.5,
  /** A skill or school adds `weight × (level − 1) ^ curve`: experts cost far more than
   *  beginners. The best weapon and the best school count in full, the others `rest` of it. */
  curve: 1.25,
  weapon: 0.6,
  armour: 0.3,
  trade: 0.15,
  school: 0.7,
  rest: 0.25,
  /** Share of a known spell's price (data/spells.ts) added to the wage. */
  spell: 0.003,
  /** Copper a day more for a place in the player's company, whoever they are. */
  company: 3,
  /** Skills that are no use to the player in someone they hire, so are not paid for. */
  unpaid: ["riding", "stealth", "fishing", "trading"] as SkillId[],
  /** The same for someone taken on by the player's company: fishing and dealing are work there. */
  unpaidCompany: ["riding", "stealth"] as SkillId[],
  /** How far one person's asking differs from another's as good, each way. */
  spread: 0.15,
  /** Days' wages in the fee, and in the death-fee; rounded to these. */
  feeDays: 2.5,
  feeStep: 5,
  wergildDays: 20,
  wergildStep: 10,
};
