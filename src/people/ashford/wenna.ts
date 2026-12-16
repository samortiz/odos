// Wenna, Leofric and Edith's daughter, who serves at the Ford House (int_ash_inn) and fetches
// the water at noon. She keeps the bar while her father sleeps, lets the spare bed by night, and
// sleeps the afternoon. Sweet on Edwy the boatman's son, and the whole town knows it.

import type { PersonDef } from "../../talk";
import { nightNodes, nightOptions, type NightTerms } from "../inn";
import { INN } from "./leofric";

const NIGHT: NightTerms = {
  at: "serving", ale: INN.ale, bed: INN.bed,
  say: {
    ale: ["There. Father pours it slower, but it's the same barrel."],
    bed: [{ if: { opinion: 40 }, text: "The bed by the window upstairs, and no charge. Father would say the same." }, "The spare by the window upstairs. Pay once, and it's yours whenever you cross the ford. Father lets me do the letting, nights."],
    let: ["Up the stair in the corner, by the window. Go soft past the others; they're asleep, lucky things."],
    abed: ["Up the stair, the one by the window. It's kept for you."],
  },
};

export const wenna: PersonDef = {
  name: "Wenna",
  title: "serving at the Ford House",
  ties: [{ who: "leofric", is: "father" }, { who: "edith", is: "mother" }, { who: "edwy", is: "sweetheart (secretly, she thinks)" }, { who: "ivetta", is: "friend" }],
  looks: { kind: "village_maid", variant: "woad_fair" },
  day: [
    { from: 7, at: "int_ash_inn/serving", wander: 2, acts: ["work", "talk"] },
    { from: 12, at: "ashford/well", doing: "well", wander: 1.5, acts: ["talk"] },
    { from: 13, at: "int_ash_inn_chambers/wenna_bed", sleep: true },
    { from: 20, at: "int_ash_inn/serving", wander: 2, acts: ["work", "talk"] },
    { from: 23, at: "int_ash_inn/bar", doing: "serving", wander: 0.8, acts: ["work", "talk"] },
  ],
  lets: "int_ash_inn_chambers/spare_bed",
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
          { if: { hour: [23, 7], at: "serving" }, text: "Shh, they're all abed. I have the nights, and sleep after the well. Ale? Or a bed?" },
          { if: { opinion: 30 }, text: "You again! Sit by the window, it's the best table." },
          { if: { met: true }, text: "What'll you have?" },
          "Yes?",
        ],
        options: [
          ...nightOptions(NIGHT),
          { text: "Who's Edwy?", if: { met: true }, goto: "edwy" },
          { text: "What's there to do in Ashford?", goto: "town" },
          { text: "Farewell." },
        ],
      },
      ...nightNodes(NIGHT),
      edwy: {
        say: [
          { if: { hired: "edwy", opinion: 20 }, text: "He's gone to work for you, hasn't he? He walked past to tell me, and then he told me it was a nice evening. It was raining. Is he... is he putting money by, do you know?" },
          { if: { opinion: 20 }, text: "Hereward's son. He rows the boat on Wend Lake. He's... he's very good with the boat. Don't tell anyone I said so. Especially not Ivetta; she'll tell the whole of Market Street." },
          "Nobody. Hereward's boy. Why? Who's been talking?",
        ],
        options: [{ text: "Something else.", goto: "hub" }],
      },
      town: {
        say: [{ if: { hired: "edwy" }, text: "Market day's every day here, more or less. Hereward takes folk across Wend Lake, on his own now, and talks the whole way. Old Ebba tells fortunes if you bring her something sweet. And Dunstan will tell you about the wars until you beg him to stop." }, "Market day's every day here, more or less. Edwy takes folk across Wend Lake in his father's boat. Old Ebba tells fortunes if you bring her something sweet. And Dunstan will tell you about the wars until you beg him to stop."],
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
