// Wenna, Leofric and Edith's daughter, who serves at the Ford House (int_ash_inn) and fetches
// the water at noon. Sweet on Edwy the boatman's son, and the whole town knows it.

import type { PersonDef } from "../../talk";

export const wenna: PersonDef = {
  name: "Wenna",
  title: "serving at the Ford House",
  ties: [{ who: "leofric", is: "father" }, { who: "edith", is: "mother" }, { who: "edwy", is: "sweetheart (secretly, she thinks)" }, { who: "ivetta", is: "friend" }],
  looks: { kind: "village_maid", variant: "woad_fair" },
  day: [
    { from: 7, at: "int_ash_inn/serving", wander: 2, acts: ["work", "talk"] },
    { from: 12, at: "ashford/well", doing: "well", wander: 1.5, acts: ["talk"] },
    { from: 13, at: "int_ash_inn/serving", wander: 2, acts: ["work", "talk"] },
    { from: 23, at: "int_ash_inn_chambers/wenna_bed", sleep: true },
  ],
  asleep: ["Edwy... no, I'm not... Mother's listening..."],
  gifts: {
    love: ["knotwork_ring", "bone_charm"],
    like: ["@flowers", "@trinkets", "jug_of_cider"],
    dislike: ["@hides", "@fish"],
    say: { love: "For me? Oh! Don't tell Mother.", dislike: "Ugh. I smell enough fish at Gytha's, thank you." },
    hint: "trinkets and flowers. Not fish; she's sick of it.",
  },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Father says I'm not to talk to you." },
      first: {
        say: [
          { if: { at: "well" }, text: "Oh! You startled me, I nearly dropped the bucket. Wenna; my father keeps the Ford House. Are you stopping there?" },
          "Sit anywhere, I'll be with you. Wenna. I serve; Father pours; Mother cooks. That's the Ford House.",
        ],
        options: [{ text: "Good to meet you, Wenna.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: {
        say: [
          { if: { at: "well" }, text: "Two buckets, every noon. My arms are longer than Edwy's oars." },
          { if: { opinion: 30 }, text: "You again! Sit by the window, it's the best table." },
          { if: { met: true }, text: "What'll you have?" },
          "Yes?",
        ],
        options: [
          { text: "Who's Edwy?", if: { met: true }, goto: "edwy" },
          { text: "What's there to do in Ashford?", goto: "town" },
          { text: "Farewell." },
        ],
      },
      edwy: {
        say: [
          { if: { opinion: 20 }, text: "Hereward's son. He rows the boat on Wend Lake. He's... he's very good with the boat. Don't tell anyone I said so. Especially not Ivetta; she'll tell the whole of Market Street." },
          "Nobody. Hereward's boy. Why? Who's been talking?",
        ],
        options: [{ text: "Something else.", goto: "hub" }],
      },
      town: {
        say: "Market day's every day here, more or less. Edwy takes folk across Wend Lake in his father's boat. Old Ebba tells fortunes if you bring her something sweet. And Dunstan will tell you about the wars until you beg him to stop.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
