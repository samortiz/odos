// Aldith, Ealdred the mayor's wife (int_ash_mayor). Does her marketing in the morning, keeps
// house, and knows more of the town's business than her husband, which is how she likes it.

import type { PersonDef } from "../../talk";

export const aldith: PersonDef = {
  name: "Aldith",
  title: "the mayor's wife",
  ties: [{ who: "ealdred", is: "husband" }, { who: "hilda", is: "friend (they spin together of a winter)" }, { who: "juliana", is: "friend" }],
  looks: { kind: "market_woman", variant: "grey_green" },
  day: [
    { from: 6, at: "int_ash_mayor/hearth", doing: "home", wander: 1 },
    { from: 9, at: "ashford/market_b", doing: "market", wander: 3, acts: ["talk"] },
    { from: 11, at: "int_ash_mayor/home", doing: "home", wander: 1 },
    { from: 15, at: "ashford/hilda_door", doing: "visiting", wander: 1.5, acts: ["talk"] },
    { from: 17, at: "int_ash_mayor/hearth", doing: "home", wander: 1 },
    { from: 21, at: "int_ash_mayor/aldith_bed", sleep: true },
  ],
  asleep: ["Ealdred... your boots..."],
  gifts: {
    love: ["madder_tunic", "sheepskin"],
    like: ["@clothes", "@flowers", "wedge_of_cheese"],
    dislike: ["@weapons"],
    say: { love: "Oh, this is lovely. Ealdred never thinks of these things." },
    hint: "cloth and wool, and flowers. Not blades.",
  },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "My husband will hear of how you've behaved." },
      first: {
        say: "Aldith. The mayor's wife, which means I hear every quarrel twice: once from the folk who have it, and once from Ealdred, who gets it wrong.",
        options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: {
        say: [
          { if: { at: "market" }, text: "Hamo's mutton's dear today. What is it?" },
          { if: { at: "visiting" }, text: "Hilda and I are setting the world to rights. What is it?" },
          { if: { met: true }, text: "Yes, dear?" },
          "Yes?",
        ],
        options: [{ text: "What's the gossip?", goto: "gossip" }, { text: "Farewell." }],
      },
      gossip: {
        say: [
          { if: { world: "wend_spring_cleared" }, text: "Everyone's talking about you and the wolves at the Wend spring. Ealdred tells it as if he'd held your coat." },
          { if: { quest: ["hildas_letter", "done"] }, text: "Hilda's been smiling all week, since the letter from Millbrook. Three years she and Hedda didn't speak, over a loom! You did a kind thing there." },
          "Wenna at the inn is sweet on Hereward's boy, Edwy, and thinks nobody knows. Sigeric and Godwin had words again over whose work Dunstan carried in the wars. And Hilda hasn't written to her sister in Millbrook in three years. Pride, on both sides.",
        ],
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
