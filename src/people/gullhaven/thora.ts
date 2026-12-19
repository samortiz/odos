// Thora, Ulf's wife (int_gull_ulf): sells the catch from her door, and can row Ulf's boat alone,
// as Hereward of Ashford tells it. Wants sea pinks for her sill while Ulf fishes the deep water
// (quest "sea_pinks"): the village's charm to bring the boats home.

import type { PersonDef } from "../../talk";
import { FISH } from "../../data/fish";
import { buys } from "../trade";
import { ASKS } from "../../data/market";

export const thora: PersonDef = {
  name: "Thora",
  title: "fishwife",
  ties: [{ who: "ulf", is: "husband" }, { who: "ketil", is: "son" }, { who: "agatha", is: "friend" }],
  looks: { kind: "market_woman", variant: "grey_green" },
  day: [
    { from: 6, at: "int_gull_ulf/door", doing: "selling", wander: 0.8, acts: ["work", "talk"] },
    { from: 12, at: "int_gull_ulf/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_gull_ulf/door", doing: "selling", wander: 0.8, acts: ["work", "talk"] },
    { from: 17, at: "gullhaven/well", doing: "well", wander: 2, acts: ["talk"] },
    { from: 18, at: "int_gull_ulf/home", doing: "home", wander: 1 },
    { from: 21, at: "int_gull_ulf/thora_bed", sleep: true },
  ],
  asleep: ["...the boats... the light..."],
  shop: {
    name: "Thora's Door",
    kinds: ["fish"],
    say: ["Fresh off Ulf's boat, or salted. I buy too."],
    markup: ASKS.door,
    sells: [{ item: "sprat" }, { item: "herring" }, { item: "mackerel" }, { item: "flounder" }, { item: "cod" }, { item: "sea_bass", opinion: 15 }],
    buys: buys([...FISH.map((f) => f.id), "mussels", "periwinkles", "clams"]),
  },
  gifts: { love: ["sea_pinks"], like: ["@flowers", "@fish"], dislike: ["@weapons"], hint: "sea pinks, for her sill." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Not a fish for you." },
      first: { say: [{ if: { hired: "ulf" }, text: "Thora; Ulf's wife. You've got him, I hear. So I sell what the other boats bring home. Mackerel, flounder, and bass when they're lucky." }, "Thora; Ulf's wife. I sell what he brings home. Mackerel, flounder, and bass when he's lucky."], options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: {
        say: [{ if: { at: "well" }, text: "Waiting for the boats. What is it?" }, "Buying or selling?"],
        options: [
          { text: "Let's trade. (Trade)", shop: true },
          { text: "Is something wrong?", if: { noQuest: "sea_pinks" }, goto: "pinks" },
          { text: "I've brought you sea pinks.", if: { quest: ["sea_pinks", "bring"], has: ["sea_pinks", 4] }, goto: "pinks_done" },
          { text: "Farewell." },
        ],
      },
      pinks: {
        say: [{ if: { hired: "ulf" }, text: "Ulf's with you, on dry land, so you'd think I'd sleep. But it's his crew that's out in the deep water off Gull Point this week, and their wives are my friends. Silly to fret. But the wives here keep sea pinks on the sill when the men go deep, to bring them home, and mine's dried to dust. They only grow on the downs above the village. Would you pick me four? My knees won't do the cliff path." }, "Ulf's taking the boat out to the deep water off Gull Point this week. Silly to fret. But the wives here keep sea pinks on the sill when the men go deep, to bring them home, and mine's dried to dust. They only grow on the downs above the village. Would you pick me four? My knees won't do the cliff path."],
        do: { tastes: { love: ["sea_pinks"] } },
        options: [{ text: "I'll pick you some.", do: { quest: ["sea_pinks", "bring"] }, goto: "hub" }, { text: "Not now.", goto: "hub" }],
      },
      pinks_done: {
        say: "Oh, they're lovely. There, on the sill. Now he'll come home. Take these, and twenty copper; don't argue.",
        do: { take: ["sea_pinks", 4], quest: ["sea_pinks", "done"], give: ["mackerel", 3], coins: 20, opinion: 20, xp: 20 },
        options: [{ text: "He'll come home.", goto: "hub" }],
      },
    },
  },
};
