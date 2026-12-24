// Aldith, Ealdred the mayor's wife (int_ash_mayor). Does her marketing in the morning, keeps
// house, and knows more of the town's business than her husband, which is how she likes it.
// Wants fleeces for Ealdred's chair (quest "mayors_chair").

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
        options: [
          { text: "What's the gossip?", goto: "gossip" },
          { text: "Can I do anything for you?", if: { noQuest: "mayors_chair" }, goto: "chair" },
          { text: "I've brought your sheepskins.", if: { quest: ["mayors_chair", "bring"], questReady: "mayors_chair" }, goto: "chair_done" },
          { text: "About the sheepskins...", if: { quest: ["mayors_chair", "bring"] }, goto: "chair_remind" },
          { text: "Farewell." },
        ],
      },
      chair: {
        say: "You can, and you're not to tell Ealdred. That chair of his in the moot hall is bare oak, and he sits in it all day being fair to people, and comes home and isn't. I want two sheepskins for it. Wulfrun the clothier has them, in Hillcrest, up the Hill Road. If I send the carter, the whole town will know by noon.",
        options: [{ text: "I'll fetch them.", do: { quest: ["mayors_chair", "bring"] }, goto: "hub" }, { text: "Not now.", goto: "hub" }],
      },
      chair_remind: { say: "Two sheepskins, dear, with the wool on. Wulfrun has them, on the High Street in Hillcrest. And if Ealdred asks, you've never met me.", options: [{ text: "Something else.", goto: "hub" }] },
      chair_done: {
        say: "Two, and good thick ones! I'll have them on that chair before he's in. He'll say he hadn't noticed, and he'll be civil till Lammas. That's for what you paid, and that's for your legs.",
        do: { take: ["sheepskin", 2], quest: ["mayors_chair", "done"], coins: 65, opinion: 20, xp: 30 },
        options: [{ text: "Not a word to Ealdred.", goto: "hub" }],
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
