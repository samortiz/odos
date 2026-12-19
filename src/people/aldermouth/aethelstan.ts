// Aethelstan, mayor of Aldermouth (int_ald_mayor): governs the city for the earl, keeps the
// rolls, the harbour dues and the walls. Wants the Pass opened (quest "open_pass": the troll
// under the Alder bridge, then the chief of the goblin warren). Married to Hildegard.

import type { PersonDef } from "../../talk";

export const aethelstan: PersonDef = {
  name: "Aethelstan",
  title: "mayor of Aldermouth",
  ties: [{ who: "hildegard", is: "wife" }, { who: "ealdred", is: "the mayor of Ashford" }, { who: "ranulf", is: "the mayor of Hillcrest" }, { who: "bryce", is: "the harbourmaster of Gullhaven" }, { who: "gervase", is: "owes him the city's debts" }],
  looks: { kind: "village_elder", variant: "sable_white" },
  day: [
    { from: 7, at: "int_ald_mayor/home", doing: "home", wander: 1 },
    { from: 9, at: "aldermouth/quay", doing: "quay", wander: 4, acts: ["talk"] },
    { from: 12, at: "int_ald_mayor/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "aldermouth/market_b", doing: "square", wander: 4, acts: ["talk"] },
    { from: 16, at: "int_ald_mayor/hearth", doing: "home", sit: true },
    { from: 19, at: "int_ald_inn/long_table", doing: "inn", sit: true, acts: ["talk"] },
    { from: 22, at: "int_ald_mayor/aethelstan_bed", sleep: true },
  ],
  asleep: ["...the Pass... the tolls..."],
  gifts: { love: ["hoard_crown", "gold_chalice"], like: ["@drink", "@trinkets"], dislike: ["@trophies"], hint: "something worthy of the city's treasury." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "You'll leave the city by the next tide." },
      first: {
        say: "Aethelstan, mayor of Aldermouth, for the earl. You came over the mountains? Then you've seen what holds the Pass. Sit. I may have use for you.",
        options: [{ text: "What holds the Pass?", goto: "pass" }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { world: "pass_open" }, text: "The one who opened the Pass! Aldermouth is in your debt." }, { if: { at: "inn" }, text: "Sit, sit. Fulk, wine." }, "What is it?"],
        options: [
          { text: "What holds the Pass?", if: { noQuest: "open_pass" }, goto: "pass" },
          { text: "The troll on the bridge is dead.", if: { quest: ["open_pass", "troll"], questReady: "open_pass" }, goto: "troll_done" },
          { text: "The goblin chief on the Pass is dead.", if: { quest: ["open_pass", "warren"], questReady: "open_pass" }, goto: "warren_done" },
          { text: "About the Pass...", if: { any: [{ quest: ["open_pass", "troll"] }, { quest: ["open_pass", "warren"] }] }, goto: "pass_remind" },
          { text: "Tell me about the city.", goto: "city" },
          { text: "Farewell." },
        ],
      },
      pass: {
        say: [
          { if: { level: 6 }, text: "A troll stands on the bridge where the way down to the Pass crosses the Alder River, east along the North Road and south off it, with goblins watching it from both banks, and a goblin warren sits where that way meets the North Road. Between them, nothing gets through. Kill the troll first: the tales say fire is what it fears. Then the warren's chief. Open the Pass, and the city will remember it." },
          "A troll, and goblins, and worse. It wants someone seasoned. Prove yourself on the farms first: Aylmer has a bear, Wymar has a wyvern. Come back when you've the measure of the mountains.",
        ],
        options: [{ text: "I'll open the Pass.", if: { level: 6 }, do: { quest: ["open_pass", "troll"], foe: { troll: ["fire"] } }, goto: "hub" }, { text: "Something else.", goto: "hub" }],
      },
      pass_remind: { say: [{ if: { quest: ["open_pass", "warren"] }, text: "The goblin warren where the way down to the Pass meets the North Road, east of here. Their chief." }, "The troll on the Alder bridge, on the way down to the Pass, east along the North Road. Bring fire."], options: [{ text: "Something else.", goto: "hub" }] },
      troll_done: {
        say: "The troll is dead? Then half the work is done. Now the warren: where the way down to the Pass meets the North Road. Kill their chief and they'll scatter.",
        do: { quest: ["open_pass", "warren"], coins: 150, opinion: 10, xp: 100 },
        options: [{ text: "I'll go.", goto: "hub" }],
      },
      warren_done: {
        say: "Then the Pass is open. The Pass is open! I'll have it cried from the quay. The carts of Aldermouth will be in Ashford within the week. Here: five silver from the city, and the freedom of Aldermouth, for what that's worth. It's worth a good deal at the Anchor.",
        do: { quest: ["open_pass", "done"], world: "pass_open", coins: 500, opinion: 30, xp: 250 },
        options: [{ text: "Glad to help.", goto: "hub" }],
      },
      city: { say: "Aldermouth: the earl's port, where the Alder River meets the sea. The square and the Anchor, the bank, the High Street, the harbour. Ships to Gullhaven and further. And, until the Pass is open, no road to the rest of the island but the sea.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
