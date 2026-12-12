// Ailward, bowyer on Back Lane (int_hill_bowyer): makes the bows Sigeric sells in Ashford, and
// buys yew; out of good staves (quest "bow_yew").

import type { PersonDef } from "../../talk";
import { buys } from "../trade";

export const ailward: PersonDef = {
  name: "Ailward",
  title: "bowyer",
  ties: [{ who: "sigeric", is: "sells his bows (the weaponsmith, in Ashford)" }, { who: "wybert", is: "finds him yew" }],
  looks: { kind: "townsman", variant: "madder_red" },
  day: [
    { from: 7, at: "int_hill_bowyer/bench", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 12, at: "int_hill_bowyer/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_hill_bowyer/bench", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 18, at: "int_hill_inn/door_table", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_hill_bowyer_upper/ailward_bed", sleep: true },
  ],
  asleep: ["...follow the grain... the grain..."],
  shop: {
    name: "Ailward's",
    kinds: ["bows"],
    say: ["Hunting bows, yew-backed. I'll buy staves, if they're straight."],
    sells: [{ item: "hunting_bow" }, { item: "quarterstaff" }, { item: "arrows" }, { item: "broadhead_arrows" }, { item: "frost_arrows", opinion: 10 }, { item: "bodkin_arrows", opinion: 20 },
      // More of the trade (data/gear.ts; scrolls, data/spells.ts), the best for friends.
      { item: "short_bow" }, { item: "ash_flatbow" }, { item: "archers_bracer" }, { item: "poachers_bow", opinion: 10 },
      { item: "deerstalkers_bow", opinion: 15 }, { item: "huntsmans_helm", opinion: 20 }],
    buys: buys(["yew_stave", "sound_timber"], 0.9),
  },
  gifts: { love: ["yew_stave"], like: ["@wood"], dislike: ["@flowers"], hint: "a good yew stave." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "No bow for you." },
      first: { say: "Ailward, bowyer. Every bow Sigeric sells in Ashford came off this bench. Yew-backed, horn-nocked, and they'll put an arrow through a wolf at sixty paces.", options: [{ text: "Show me your bows. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: {
        say: "What do you need?",
        options: [
          { text: "Show me your bows. (Trade)", shop: true },
          { text: "Business good?", if: { noQuest: "bow_yew" }, goto: "yew" },
          { text: "I've brought yew staves.", if: { quest: ["bow_yew", "bring"], has: ["yew_stave", 3] }, goto: "yew_done" },
          { text: "Farewell." },
        ],
      },
      yew: { say: "Too good. Orders from Ashford, and no yew left worth splitting. A stave's cut from a yew with the sapwood on the back, by someone who knows the axe. Bring me three and I'll make you a bow from the best of them.", do: { tastes: { love: ["yew_stave"] } }, options: [{ text: "I'll bring you three.", do: { quest: ["bow_yew", "bring"] }, goto: "hub" }, { text: "Not now.", goto: "hub" }] },
      yew_done: {
        say: "Three, and sound! Here: the bow I'd make for myself. Take it. And forty copper; the staves are worth more than you'd think.",
        do: { take: ["yew_stave", 3], quest: ["bow_yew", "done"], give: "hunting_bow", coins: 40, opinion: 20, xp: 35 },
        options: [{ text: "Thank you.", goto: "hub" }],
      },
    },
  },
};
