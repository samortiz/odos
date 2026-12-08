// Brother Cuthwin, the hermit of Gull Point (int_hermit_cell): keeps Saint Brannoc's well on the
// downs above the point, where pilgrims walk from Millbrook. Blesses travellers (a full mend), and
// tells a friend the sisters' brewing hints (lore).

import type { PersonDef } from "../../talk";

export const cuthwin: PersonDef = {
  name: "Cuthwin",
  title: "hermit of Gull Point",
  ties: [{ who: "wenlock", is: "the palmer who walks to his well" }, { who: "agatha", is: "brings her herbs for his salves (in Gullhaven)" }, { who: "aelfwine", is: "blessed his boat (in Gullhaven)" }],
  looks: { kind: "village_elder", variant: "russet_grey" },
  day: [
    { from: 5, at: "int_hermit_cell/prayer", doing: "prayers", sit: true },
    { from: 7, at: "gull_point/well", doing: "well", wander: 2, acts: ["talk"] },
    { from: 12, at: "int_hermit_cell/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "gull_point/garden", doing: "garden", wander: 2, acts: ["work", "talk"] },
    { from: 17, at: "gull_point/well", doing: "well", wander: 2, acts: ["talk"] },
    { from: 20, at: "int_hermit_cell/prayer", doing: "prayers", sit: true },
    { from: 21, at: "int_hermit_cell/cuthwin_bed", sleep: true },
  ],
  asleep: ["...and keep the sailors..."],
  gifts: { love: ["green_pottage", "sea_pinks"], like: ["@herbs", "@flowers", "@food"], dislike: ["@weapons", "@trophies"], hint: "sea pinks for the well, and green pottage; never a weapon." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Go in peace. But go." },
      first: { say: "Peace on you, traveller. I am Cuthwin. I keep Saint Brannoc's well, and pray for the boats. Sit; the well is for everyone.", options: [{ text: "Thank you, Brother.", do: { opinion: 4 }, goto: "hub" }] },
      hub: {
        say: [{ if: { at: "prayers" }, text: "...amen. Yes, my child?" }, "Peace on you."],
        options: [
          { text: "Will you bless me, Brother?", goto: "bless" },
          { text: "Who was Saint Brannoc?", goto: "saint" },
          { text: "What do the wise know of brewing?", if: { opinion: 25 }, goto: "lore_ask" },
          { text: "Farewell." },
        ],
      },
      bless: { say: "Kneel, then. ...Go on your road whole, and come back whole. There: you'll feel it.", do: { heal: 999, opinion: 1 }, options: [{ text: "Thank you.", goto: "hub" }] },
      saint: { say: "He came over the sea in a stone boat, the story goes, and struck the downs with his staff, and the spring came up. The fishermen's wives come to it when the boats are late. And Wenlock the palmer comes from Millbrook every few days, for reasons he keeps to himself.", options: [{ text: "Something else.", goto: "hub" }] },
      lore_ask: { say: "The sisters at the old house taught me before I came here. Wayside plants are travellers' cures: roots for poison, leaves for bleeding. What is gathered at dawn cleanses whatever ails you. And a healer's hand wants herbs and blossoms together. Mother Agatha would say the same.", do: { lore: ["wayside_cures", "dawn_cleanses", "herbs_blossoms_heal"] }, options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
