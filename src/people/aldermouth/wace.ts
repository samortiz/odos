// Wace, lamplighter (int_ald_wace): lights the city's lamps at dusk and puts them out at dawn,
// and sees everything that happens in between. His father was captain of the old mine above the Alder
// (int_old_mine_1 to _4), shut fifty years, and was blamed for it: the quest "mine_ledger".

import type { PersonDef } from "../../talk";
import { lessons } from "../trade";

export const wace: PersonDef = {
  name: "Wace",
  title: "lamplighter",
  ties: [{ who: "peter", is: "keeps the night with him" }],
  looks: { kind: "village_elder", variant: "russet_grey" },
  day: [
    { from: 6, at: "aldermouth/quay", doing: "lamps", wander: 5, acts: ["work"] },
    { from: 7, at: "int_ald_wace/wace_bed", sleep: true },
    { from: 14, at: "int_ald_wace/home", doing: "home", wander: 1 },
    { from: 18, at: "aldermouth/high_street", doing: "lamps", wander: 6, acts: ["work", "talk"] },
    { from: 20, at: "aldermouth/market", doing: "lamps", wander: 5, acts: ["talk"] },
    { from: 23, at: "aldermouth/back_lane", doing: "lamps", wander: 6 },
  ],
  asleep: ["...trim the wick..."],
  gifts: { love: ["mushroom_fry", "wisp_light"], like: ["@drink"], dislike: ["@flowers"], hint: "a light that never goes out, and a mushroom fry." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Wace. I light the lamps. And I see who's out after dark, and where they go, and I say nothing. Mostly.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: {
        say: [{ if: { quest: ["mine_ledger", "done"] }, text: "Evening. Mind that lamp, it's a good one tonight. They're all good ones tonight." }, "Evening."],
        options: [
          { text: "Seen anything?", goto: "seen" },
          { text: "How does a man come to light lamps?", if: { noQuest: "mine_ledger" }, goto: "father" },
          { text: "I have the mine's last ledger.", if: { quest: ["mine_ledger", "find"], has: ["mine_ledger", 1] }, goto: "ledger_done" },
          { text: "About your father's mine...", if: { quest: ["mine_ledger", "find"] }, goto: "ledger_remind" },
          { text: "Did your father teach you to mine?", goto: "mining" },
          { text: "Farewell." },
        ],
      },
      mining: {
        say: "He taught me on the spoil heap, with half a pick, so I'd know it when I went down. I never went down. I still know it. It doesn't leave you, a thing like that.",
        options: [{ text: "Would you teach me?", goto: "lessons" }, { text: "Something else.", goto: "hub" }],
      },
      ...lessons("lessons", [{ if: { knows: ["mining", true] }, text: "You've swung one, then. I can give you the rest of what he gave me. It's been no use to anybody up here." }, "I'd like that. Somebody should have it. You'll want a pick; there's a stack of the men's in my shed, and I'll not be needing them."], [
        { skill: "mining", ask: "Teach me to mine", price: 35, tool: { tool: "pick", item: "pickaxe", with: 150, buy: "Buy a pickaxe and learn to mine" }, done: "Listen to it. Father said a rock tells you, before it tells your eyes. Dull is stone. If it rings, there's something in it, and then you go round it, not through it." },
        { skill: "mining", to: 15, from: 8, ask: "Teach me what the captain knew", price: 200, if: { opinion: 10 }, done: "Dark stone with a blue-white thread in it: that's moonvein, and you don't find it above the second ladder. And a gem comes out whole or not at all, so you take the rock away from the gem, and never the gem from the rock. That's all of it. That's everything he had." },
      ]),
      seen: { say: "Jocelyn under the Anchor's window. Gervase counting at midnight. And the mage on her tower steps, looking east at the Greyspine, every night, as if she's waiting for it to move.", options: [{ text: "Something else.", goto: "hub" }] },
      father: {
        say: "I was reared to lamps. Father was captain of the mine in the Greyspine, north of the Alder River, east of the bridge on the path down to the Pass. Coal and salt. I filled the men's lamps at the shaft head, and counted them back at night. I was eleven when it shut.",
        options: [{ text: "Why did it shut?", goto: "shut" }, { text: "Something else.", goto: "hub" }],
      },
      shut: {
        say: [
          { if: { level: 7 }, text: "They broke through, at the bottom, into somebody else's digging. Dwarf work. And there were stone men standing in it, and one turned its head. Father rang them all up. Then the old earl's reeve gave out that he'd run, and left six below, and nobody would drink with him after. I counted the lamps in that night. Forty. Nobody asks a boy. But he wrote every shift in a ledger, down and up, and he left it on his desk, at the far end of the lowest level. I'd like it read out. Once. In the square." },
          "They dug into something. ...You'll want to ask me the rest, and then you'll want to go and look, and you'd not come up. Not yet. I've counted men in before. Come back when you've seen a bit more of the dark.",
        ],
        options: [
          { text: "I'll fetch it up.", if: { level: 7 }, do: { quest: ["mine_ledger", "find"] }, goto: "ledger_way" },
          { text: "Something else.", goto: "hub" },
        ],
      },
      ledger_way: { say: "You'll know the place by the cairn, on the river's north bank, and the windlass up behind it. Four ladders down. There's been goblins seen about the head of it, and the third level was always wet. For the stone men, a hammer; Father said a pick only made them look at you. I'll keep a lamp lit.", options: [{ text: "Something else.", goto: "hub" }] },
      ledger_remind: { say: "East along the Alder's north bank, from the bridge on the path to the Pass. Up at the cairn, and down the shaft. His desk was at the far end of the lowest level, as far from the ladder as you can walk. He liked it quiet.", options: [{ text: "Something else.", goto: "hub" }] },
      ledger_done: {
        say: "That's his hand. ...Thirty-eight. Thirty-nine. And there's him, last up, and he's ticked it, look, same as the rest. He'd have done that standing on the ladder. I'll have Aldwin read it out at noon, when there's most of them about. I'll stay up for it. Here: this was his, he wore it below, it never wants filling. And that's the men's box. They paid in a penny a week for whoever went down after somebody. Well. You went.",
        do: { take: "mine_ledger", quest: ["mine_ledger", "done"], world: "mine_ledger_read", give: "glowstone_pendant", coins: 350, opinion: 40, xp: 280 },
        options: [{ text: "Forty lamps.", goto: "forty" }],
      },
      forty: { say: "Forty lamps. I did say.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
