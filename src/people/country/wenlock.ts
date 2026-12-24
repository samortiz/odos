// Wenlock the palmer (a six-day `round`, schedule.ts): walks from Millbrook to Saint Brannoc's
// well on Gull Point and back, over and over: Millbrook, Ashford, Gullhaven, a night at the
// hermitage, Gullhaven, Ashford. Carries letters for a copper, and a sorrow he doesn't name.

import type { PersonDef } from "../../talk";

export const wenlock: PersonDef = {
  name: "Wenlock",
  title: "palmer",
  ties: [{ who: "cuthwin", is: "the hermit of the well" }, { who: "maud", is: "lodges at the Arms (in Millbrook)" }, { who: "aldous", is: "an old friend (in Millbrook)" }],
  looks: { kind: "village_elder", variant: "woad" },
  round: [
    [{ from: 8, at: "vale_03/well", doing: "millbrook", wander: 2, acts: ["talk"] }, { from: 18, at: "int_hall/corner", doing: "inn", wander: 0.5, acts: ["talk"] }, { from: 21, at: "int_hall_chambers/wenlock_bed", sleep: true }],
    [{ from: 6, at: "vale_02/old_road", doing: "road", wander: 2 }, { from: 11, at: "ashford/well", doing: "ashford", wander: 2, acts: ["talk"] }, { from: 18, at: "int_ash_inn/corner", doing: "inn", wander: 0.5, acts: ["talk"] }, { from: 21, at: "int_ash_inn_chambers/wenlock_bed", sleep: true }],
    [{ from: 6, at: "gullhaven/well", doing: "gullhaven", wander: 2, acts: ["talk"] }, { from: 18, at: "int_gull_tavern/long_table_b", doing: "inn", sit: true, acts: ["talk"] }, { from: 21, at: "int_gull_tavern/wenlock_bed", sleep: true }],
    [{ from: 7, at: "gull_point/well", doing: "well", wander: 1.5, acts: ["talk"] }, { from: 12, at: "int_hermit_cell/supper", doing: "hermitage", wander: 0.5 }, { from: 13, at: "gull_point/well", doing: "well", wander: 1.5 }, { from: 20, at: "int_hermit_cell/wenlock_bed", sleep: true }],
    [{ from: 7, at: "gullhaven/cliffs", doing: "gullhaven", wander: 2 }, { from: 11, at: "gullhaven/well", doing: "gullhaven", wander: 2, acts: ["talk"] }, { from: 18, at: "int_gull_tavern/long_table_b", doing: "inn", sit: true, acts: ["talk"] }, { from: 21, at: "int_gull_tavern/wenlock_bed", sleep: true }],
    [{ from: 6, at: "ashford/well", doing: "ashford", wander: 2, acts: ["talk"] }, { from: 18, at: "int_ash_inn/corner", doing: "inn", wander: 0.5, acts: ["talk"] }, { from: 21, at: "int_ash_inn_chambers/wenlock_bed", sleep: true }],
  ],
  asleep: ["...Saint Brannoc, bring her home..."],
  gifts: { love: ["green_pottage", "sea_pinks"], like: ["@flowers", "@food"], dislike: ["@weapons", "@trophies"], hint: "sea pinks, for the well, and a bowl of green pottage." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "God keep you. Elsewhere." },
      first: { say: "Wenlock. A palmer: I walk to Saint Brannoc's well on Gull Point, and home to Millbrook, and to the well again. Six days round. Don't ask me why. Everyone does.", options: [{ text: "Why?", goto: "why" }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: {
        say: [{ if: { at: "well" }, text: "Hush; listen to the spring. ...Yes?" }, "Peace on you."],
        options: [
          { text: "Why do you walk to the well?", if: { opinion: 20 }, goto: "why_told" }, { text: "Where will you be tomorrow?", goto: "round" },
          { text: "Is there anything you need for the well?", if: { noQuest: "dewmoss", opinion: 10 }, goto: "dew" },
          { text: "I've brought dewmoss.", if: { quest: ["dewmoss", "bring"], has: ["dewmoss", 4] }, goto: "dew_done" },
          { text: "Farewell." },
        ],
      },
      dew: {
        say: "The old palmers laid dewmoss on the well-stone: moss with the dawn still on it, from the cushions under the trees. It can be gathered only early, from before dawn until the sun's well up, and only by someone who knows it from the common moss. I never learned. Four pieces, if you can.",
        options: [
          { text: "I'll gather you four.", if: { skill: ["foraging", 8] }, do: { quest: ["dewmoss", "bring"] }, goto: "hub" },
          { text: "I'll gather you four.", if: { skillUnder: ["foraging", 8] }, goto: "dew_later" },
          { text: "Not now.", goto: "hub" },
        ],
      },
      dew_later: { say: "It looks like any moss, to anyone who isn't a forager born. Learn more of plants, and come back.", options: [{ text: "Something else.", goto: "hub" }] },
      dew_done: {
        say: "Dew on it still. Brother Cuthwin will be pleased, though he'll not say so. Take this: a pilgrim's draught, written down by a palmer who walked to Saint Brannoc's before me. I've carried it twenty years and never brewed it.",
        do: { take: ["dewmoss", 4], quest: ["dewmoss", "done"], give: "recipe_potion_pilgrim_strong", opinion: 20, xp: 30 },
        options: [{ text: "Thank you.", goto: "hub" }],
      },
      why: { say: "Ask me when we're friends.", options: [{ text: "Something else.", goto: "hub" }] },
      why_told: { say: "My daughter sailed from Gullhaven, twenty years ago, on a merchant ship for the south. It never came back, or anyone from it. The well is where the wives pray for the boats. I'm not a wife. I go anyway.", do: { opinion: 2 }, options: [{ text: "I'm sorry.", goto: "hub" }] },
      round: { say: "Millbrook, then Ashford, then Gullhaven, then the well and a night with Brother Cuthwin, then Gullhaven, then Ashford, then home. Six days.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
