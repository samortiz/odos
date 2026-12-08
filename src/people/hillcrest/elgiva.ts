// Mother Elgiva, beekeeper on Back Lane (int_hill_elgiva): her skeps stand behind the house. Her
// daughter Sabine married Brand the mason in Ashford and took a skep with her; Elinor is her
// granddaughter. Tells two brewing hints to a friend.

import type { PersonDef } from "../../talk";
import type { Stop } from "../../schedule";

/** Her own day at home with the hives; five days of her eight. */
const HOME: Stop[] = [
    { from: 7, at: "hillcrest/hives", doing: "hives", wander: 2, acts: ["work"] },
    { from: 11, at: "int_hill_elgiva/hearth", doing: "home", sit: true },
    { from: 12, at: "int_hill_elgiva/supper", doing: "home", wander: 0.5 },
    { from: 14, at: "hillcrest/hives", doing: "hives", wander: 2, acts: ["work", "talk"] },
    { from: 17, at: "int_hill_elgiva/hearth", doing: "home", sit: true },
    { from: 20, at: "int_hill_elgiva/elgiva_bed", sleep: true },
];

export const elgiva: PersonDef = {
  name: "Elgiva",
  title: "beekeeper",
  ties: [{ who: "sabine", is: "daughter (married in Ashford)" }, { who: "elinor", is: "granddaughter (in Ashford)" }, { who: "emma", is: "friend" }],
  looks: { kind: "goodwife", variant: "murrey_grey" },
  round: [
    HOME,
    [
      { from: 6, at: "hillcrest/gate", doing: "setting off", wander: 1 },
      { from: 9, at: "hollin_wood/hill_road", doing: "road", wander: 1.5 },
      { from: 15, at: "hollin_wood/inn_yard", doing: "holly_bush", wander: 1.5, acts: ["talk"] },
      { from: 18, at: "int_holly_bush/fireside", doing: "holly_bush", sit: true, acts: ["talk"] },
      { from: 21, at: "int_holly_bush_chambers/elgiva_road_bed", sleep: true },
    ],
    [
      { from: 8, at: "int_ash_mason/home", doing: "visiting", wander: 1, acts: ["talk"] },
      { from: 11, at: "ashford/market", doing: "visiting", wander: 3, acts: ["talk"] },
      { from: 14, at: "int_ash_mason/home", doing: "visiting", wander: 1, acts: ["talk"] },
      { from: 21, at: "int_ash_mason/elgiva_bed", sleep: true },
    ],
    [
      { from: 5, at: "ashford/inn_yard", doing: "setting off", wander: 1.5 },
      { from: 8, at: "hollin_wood/hill_road", doing: "road", wander: 1.5 },
      { from: 14, at: "hillcrest/gate", doing: "home again", wander: 1 },
      { from: 16, at: "int_hill_elgiva/hearth", doing: "home", sit: true },
      { from: 20, at: "int_hill_elgiva/elgiva_bed", sleep: true },
    ],
    HOME, HOME, HOME, HOME,
  ],
  asleep: ["...hush, my dears, hush..."],
  gifts: { love: ["@flowers"], like: ["@berries", "@herbs"], dislike: ["@weapons"], hint: "flowers, for her bees." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "The bees don't like you. Nor do I." },
      first: { say: "Mind the hive, love, they're cross today. Elgiva. My bees and I have kept Hillcrest in honey for forty years.", options: [{ text: "Is Sabine of Ashford your daughter?", goto: "sabine" }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: {
        say: "Yes, love?",
        options: [
          { text: "Is Sabine of Ashford your daughter?", goto: "sabine" },
          { text: "Do the bees teach you anything?", if: { opinion: 10 }, goto: "lore" },
          { text: "Farewell." },
        ],
      },
      sabine: { say: "My girl! She married a mason and went down to the mud. She took a skep with her. Is it thriving? Tell her to keep it out of the wind, and tell Elinor her grandmother has a hive with her name on it, when she comes.", options: [{ text: "Something else.", goto: "hub" }] },
      lore: {
        say: "Bees know which flowers carry what. White blossoms are for the frost-wise, they say: the bees go quiet on them in the cold. And the hedge bites back, like a bee: its leaves make a briar of you. That's what my mother said, and her bees.",
        do: { lore: ["white_blossoms", "hedge_bites"] },
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
