// Fulk, innkeeper of the Anchor on Aldermouth square (int_ald_inn): tradesmen, the harbour and
// the ships' crews drink here. Wife Petronel cooks and sells written recipes; daughter Avelina
// serves, and keeps the bar all night. Rents out the spare bed.

import { INNS } from "../../data/hirelings";
import type { PersonDef } from "../../talk";
import { FISH } from "../../data/fish";
import { innNodes, innOptions, type InnTerms } from "../inn";
import { buys, DISH_IDS } from "../trade";
import { PAYS } from "../../data/market";

export const INN: InnTerms = {
  at: "bar", ale: 2, supper: 14, bed: INNS.aldermouth.bed,
  lodgers: {
    some: "This is the Anchor: the best on the island drink here, and they charge like it.",
    none: "Nobody, for once. In Aldermouth! Give it a day, they come in with the ships.",
  },
  say: {
    ale: [{ if: { talks: 4 }, text: "Same again? You'll be a regular, and I'll have to be civil." }, "Aldermouth ale, and dearer than a village's: it's a city. Worth it."],
    supper: [{ if: { opinion: 30 }, text: "Petronel's roast, with the good bread. On the house's best plate, for you." }, "A city supper: roast, bread, a cup of wine off Hugo's ships."],
    bed: [{ if: { opinion: 40 }, text: "The bed by the window, and no charge. The Anchor's glad of you." }, "Six coppers, and the bed by the window's yours whenever you're in Aldermouth. City prices; city sheets."],
    let: ["It's yours, any night you want it. Up the stair in the corner, by the window."],
    abed: ["By the window, up the stair. Paid for, and kept for you."],
  },
};

export const fulk: PersonDef = {
  name: "Fulk",
  title: "innkeeper of the Anchor",
  ties: [{ who: "petronel", is: "wife" }, { who: "avelina", is: "daughter" }, { who: "aethelstan", is: "friend" }, { who: "ragna", is: "trades news with her (the Gull, in Gullhaven)" }],
  looks: { kind: "townsman", variant: "madder_red" },
  day: [{ from: 7, at: "int_ald_inn/bar", wander: 0.8, acts: ["work", "talk"] }, { from: 23, at: "int_ald_inn_chambers/fulk_bed", sleep: true }],
  lets: "int_ald_inn_chambers/spare_bed",
  asleep: ["...last orders... ships in...", "...Avelina's up... ask her..."],
  shop: {
    name: "The Anchor",
    kinds: ["inn"],
    say: ["Bread, cheese, a pie, wine off the ships. City fare."],
    sells: [{ item: "jug_of_ale" }, { item: "jug_of_cider" }, { item: "flask_of_mead" }, { item: "loaf_of_bread" }, { item: "wedge_of_cheese" }, { item: "mutton_pie" }, { item: "dried_meat" }],
    buys: buys([...FISH.map((f) => f.id), "mutton", "pork", "beef", "venison"], PAYS.side).concat(buys(DISH_IDS)),
  },
  gifts: { love: ["flask_of_mead"], like: ["@drink", "@food"], dislike: ["@hides"], hint: "mead." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "The Anchor's shut to you." },
      first: {
        say: [
          { if: { world: "pass_open" }, text: "Welcome to the Anchor! Fulk. Now the Pass is open, we get travellers from Ashford again. Ale, supper, a bed." },
          "A traveller? Over the mountains? Then you're either very lucky or very hard. Fulk; the Anchor. Ale, supper, a bed.",
        ],
        options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { hour: [19, 23] }, text: "The crews are in. Find a corner." }, { if: { opinion: 40 }, text: "My friend!" }, "What'll it be?"],
        options: [...innOptions(INN), { text: "What's the news?", goto: "news" }, { text: "Does any house here stand empty?", if: { owns: ["ald_heron", false] }, goto: "empty" }, { text: "Is there work in the city?", goto: "work" }, { text: "What do they say of the sewers?", goto: "sewers" }, { text: "Farewell." }],
      },
      ...innNodes(INN),
      empty: { say: "Heron House, the big one at the end of the High Street. Captain Geoffrey's, till the Heron went down. Dame Isabel on Quay Street has the key, and I hear she might part with it, if she liked you.", options: [{ text: "Something else.", goto: "hub" }] },
      news: {
        say: [
          { if: { world: "pass_open" }, text: "The Pass is open! Carts from Ashford for the first time in a year. Gervase is counting money again, and smiling." },
          "The Pass is shut: a troll on the bridge and goblins on the top. A wyvern on the Crowns, taking the farms' cattle. And something worse under the Greyspine, if you believe Aelfgifu at the tower, and I do.",
        ],
        options: [{ text: "Something else.", goto: "hub" }],
      },
      sewers: {
        say: [
          { if: { sewer: 50 }, text: "Fifty levels. I've had to stop the crews betting on you: nobody would take the other side. Is it true about the stone man?" },
          { if: { sewer: 25 }, text: "They say YOU'VE been five-and-twenty down, and there's goblins living there with their own king. In MY city. Under MY cellar. Have you tried the pie?" },
          { if: { sewer: 10 }, text: "That you've been ten levels down and come up again! Dodda told the whole room, and stood on a chair to do it. There's a chalk mark on the beam for you, there. Room for more above it." },
          "That it's never the same twice, and nobody can say why. A curse, says Peter. The tide, says Leofgar. Rats, says Dodda, but Dodda says that about the weather. Aldwin the scrivener has a notion there's old works at the bottom, from before the city. I had a man go down for a wager. He came up the well by the grate a week later and paid me, and wouldn't say.",
        ],
        options: [{ text: "Something else.", goto: "hub" }],
      },
      work: { say: "Aethelstan the mayor wants the Pass opened. Wymar at the harbour watch wants the wyvern dead. Bartholomew the armourer is mad about the stone thing on the Crowns. Buy Sweyn a mead and he'll tell you what he's seen of them from the water. And Aelfgifu at the tower has a job nobody's taken.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
