// Aethelstan, mayor of Aldermouth (int_ald_mayor): governs the city for the earl, keeps the
// rolls, the harbour dues and the walls. Wants the Pass opened (quest "open_pass": the troll
// under the Alder bridge, then the chief of the goblin warren), and the ettin that killed the old earl's
// twelve spearmen (quest "old_ettin"). Married to Hildegard.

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
          { text: "Is the troll the worst of the mountains?", goto: "ettins" },
          { text: "The old ettin is dead.", if: { quest: ["old_ettin", "kill"], questReady: "old_ettin" }, goto: "elder_done" },
          { text: "About the old ettin...", if: { quest: ["old_ettin", "kill"] }, goto: "elder_remind" },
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
      ettins: { say: "No. There are ettins, up in the Greyfells, in pockets where nobody goes: giants with two heads, that throw rocks as far as a man can shoot. The earl's father lost a dozen spearmen to one. It was his wizard who brought it down. Two heads, two minds, he said, and a spell slips in between them.", do: { foe: { ettin: ["magic"] } }, options: [{ text: "And that was the end of it?", if: { noQuest: "old_ettin" }, goto: "elder" }, { text: "Something else.", goto: "hub" }] },
      elder: {
        say: [
          { if: { level: 9 }, text: "It was given out so. It was the wrong one. The wizard knew; he told the old earl on his deathbed, and the earl told me on his. The one that killed the twelve was older, and bigger, and it's there still, in a cave on the west side of Grey Lake, deep in the mountains. Hobgoblins feed it. I've a wall in my hall with twelve names on it and a lie underneath. Kill it, and I'll have the lie cut off." },
          "So the wall in my hall says. ...There's more to it, and it wants somebody who has been a great deal further into the mountains than you have. Come to me again when you have.",
        ],
        options: [{ text: "I'll kill it.", if: { level: 9 }, do: { quest: ["old_ettin", "kill"], foe: { ettin_elder: ["magic"] } }, goto: "hub" }, { text: "Something else.", goto: "hub" }],
      },
      elder_remind: { say: "The Greyfells, by the west side of Grey Lake. A cave, and its mouth hidden, and the giant at the very bottom. Take spells. And stand behind something.", options: [{ text: "Something else.", goto: "hub" }] },
      elder_done: {
        say: "Both heads? ...Forgive me. I've waited thirty years to ask that. The mason comes in the morning. Twelve names, and under them: avenged. This was the old earl's, made for the work and never carried up there. It should have been. And if you found anything of theirs, keep it. They'd want it used.",
        do: { quest: ["old_ettin", "done"], world: "old_ettin_slain", give: "giant_slayer", coins: 800, opinion: 40, xp: 450 },
        options: [{ text: "They held as long as they could.", goto: "hub" }],
      },
      city: { say: [{ if: { world: "pass_open" }, text: "Aldermouth: the earl's port, where the Alder River meets the sea. The square and the Anchor, the bank, the High Street, the harbour. Ships to Gullhaven and further. And, now the Pass is open, a road to the rest of the island." }, "Aldermouth: the earl's port, where the Alder River meets the sea. The square and the Anchor, the bank, the High Street, the harbour. Ships to Gullhaven and further. And, until the Pass is open, no road to the rest of the island but the sea."], options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
