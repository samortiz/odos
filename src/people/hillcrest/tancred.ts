// Tancred, armourer on the High Street (int_hill_armourer): the best plate on the island, he says,
// and the worst temper. Rival of Godwin in Ashford. His apprentice Jory lives in.

import type { PersonDef } from "../../talk";

export const tancred: PersonDef = {
  name: "Tancred",
  title: "armourer",
  ties: [{ who: "jory", is: "apprentice" }, { who: "godwin", is: "rival (the armourer, in Ashford)" }, { who: "baldric", is: "works beside him" }],
  looks: { kind: "blacksmith", variant: "grey" },
  day: [
    { from: 6, at: "int_hill_armourer/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 12, at: "int_hill_armourer/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_hill_armourer/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 18, at: "int_hill_inn/fire_b", doing: "inn", sit: true },
    { from: 21, at: "int_hill_armourer/tancred_bed", sleep: true },
  ],
  asleep: ["...Godwin's rivets... pah..."],
  shop: {
    name: "Tancred's",
    kinds: ["armour"],
    say: [{ if: { opinion: 30 }, text: "Hm. You've earned the plate. Don't scratch it." }, "Mail and plate. Godwin's is cheaper. That's the only thing it is."],
    sells: [{ item: "leather_helm" }, { item: "leather_jerkin" }, { item: "kettle_hat" }, { item: "mail_coif" }, { item: "rusted_hauberk" }, { item: "painted_shield" },
      { item: "mail_gauntlets", opinion: 15 }, { item: "mail_shirt", opinion: 25 }, { item: "plate_vambraces", opinion: 30 }, { item: "plate_greaves", opinion: 40 },
      { item: "lacquered_cuirass", opinion: 40 }, { item: "breastplate", opinion: 55 }],
    buysKinds: ["armour"],
    share: 0.35,
    buys: [{ item: "charcoal", each: 5 }],
  },
  gifts: { love: ["chitin_plate", "black_breastplate"], like: ["@armour"], dislike: ["@flowers", "@drink"], hint: "fine armour, or strange plates to work. He doesn't drink." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Out." },
      first: { say: "Tancred. Armourer. I don't talk much and I don't haggle. The plate's on the stands.", options: [{ text: "Show me your armour. (Trade)", shop: true }, { text: "Good day.", do: { opinion: 1 }, goto: "hub" }] },
      hub: {
        say: [{ if: { opinion: 40 }, text: "...You again. Good." }, "Well?"],
        options: [{ text: "Show me your armour. (Trade)", shop: true }, { text: "What about Godwin of Ashford?", goto: "godwin" }, { text: "Farewell." }],
      },
      godwin: { say: "Godwin rivets like a woman sews: neat, and it comes apart. Osric taught us both. Osric was disappointed in both. I made a breastplate that stopped a crossbow bolt at ten paces. Godwin made a hauberk. That's all.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
