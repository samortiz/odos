// Tobin, old Ebba's grandson (int_ash_ebba): an orphan, sharp as a tack, plays with Cuthbert and
// Piers and knows one song, which is rude.

import type { PersonDef } from "../../talk";

export const tobin: PersonDef = {
  name: "Tobin",
  title: "Ebba's grandson",
  ties: [{ who: "ebba", is: "grandmother" }, { who: "cuthbert", is: "friend" }, { who: "piers", is: "friend" }],
  looks: { kind: "village_child", variant: "tawny_chestnut" },
  day: [
    { from: 7, at: "int_ash_ebba/home", doing: "home", wander: 1.5 },
    { from: 9, at: "ashford/play", doing: "play", wander: 4, acts: ["talk"] },
    { from: 12, at: "int_ash_ebba/supper", doing: "home", wander: 0.5 },
    { from: 14, at: "ashford/dunstan_bench", doing: "stories", wander: 1.5, acts: ["talk"] },
    { from: 17, at: "int_ash_ebba/home", doing: "home", wander: 1.5 },
    { from: 20, at: "int_ash_ebba/tobin_bed", sleep: true },
  ],
  asleep: ["...hey nonny... nonny..."],
  gifts: { love: ["hedgerow_pudding", "@berries"], like: ["loaf_of_bread", "wedge_of_cheese"], dislike: ["@herbs"], hint: "berries and hedgerow pudding; Gran gives him herbs every day and he's sick of them." },
  work: {
    level: 1, skills: { foraging: 3 }, ask: 0.5, child: true, kin: "ebba",
    say: {
      ask: "What, for money? I know every nettle in this town, Gran's had me pick them all. {pay} a day. And I'm not singing unless you ask.",
      cool: "Gran says never take a job from someone who hasn't brought you anything. She didn't. I did.",
      sore: "You never paid me. I made up a verse about you. It's not a nice one.",
      hired: "Ha! Wait till I tell Cuthbert. And Piers. Piers'll be sick.",
      home: "Nothing's happened. I'd have made it up if it had.",
      glad: "It's the boss! I've a new verse. You're in it. You come out of it quite well.",
      owed: "It's {owed} you owe me. I can sing it, if that helps.",
      paid: "Lovely. Gran'll say she knew you would. She says that about everybody.",
      lot: "It's good. Nobody's given me a herb in days.",
      low: "It's not as funny as I thought it'd be.",
      other: "Is it the song? I'm not allowed to do the song.",
      out: "{errand}. It's nettles. It's always nettles.",
      pack: "{pack}. I've one in my pocket too, but that's mine, I found it with my foot.",
      recalled: "Home! Best bit of the day.",
      gone: "Suits me. I was running out of verses.",
    },
    family: {
      hired: "I told him he'd go to a big house and do well. I told him Thursday, mind, and it was Monday you came. See he eats something green.",
    },
  },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "You're the stranger. Gran said you'd come. Gran says everyone'll come. I'm Tobin.", options: [{ text: "Hello, Tobin.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "What?", options: [{ text: "Is your gran really wise?", goto: "gran" }, { text: "Farewell." }] },
      gran: { say: "She said it'd rain on Tuesday and it did. She also said it'd rain on Wednesday and Thursday and Friday. She's right a lot, if you count all the times.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
