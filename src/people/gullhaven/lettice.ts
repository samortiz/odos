// Lettice, Godfrey the chandler's wife (int_gull_chandler): keeps the chandlery's books and the
// village's secrets, and watches the sea for the merchant ships to Aldermouth.

import type { PersonDef } from "../../talk";

export const lettice: PersonDef = {
  name: "Lettice",
  title: "the chandler's wife",
  ties: [{ who: "godfrey", is: "husband" }, { who: "matilda", is: "friend" }],
  looks: { kind: "market_woman", variant: "murrey_cream" },
  day: [
    { from: 7, at: "int_gull_chandler/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 10, at: "gullhaven/market", doing: "square", wander: 3, acts: ["talk"] },
    { from: 12, at: "int_gull_chandler/supper", doing: "home", wander: 0.5 },
    { from: 14, at: "gullhaven/harbour", doing: "harbour", wander: 3, acts: ["talk"] },
    { from: 17, at: "int_gull_chandler/home", doing: "home", wander: 1 },
    { from: 21, at: "int_gull_chandler/lettice_bed", sleep: true },
  ],
  asleep: ["...a sail... it's a sail..."],
  gifts: { love: ["bramble_jelly", "knotwork_ring"], like: ["@trinkets", "@flowers"], dislike: ["@fish"], hint: "trinkets; a ring. Bramble jelly, if she's honest." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "I'll thank you to keep away." },
      first: { say: "Lettice; Godfrey's wife. I keep the books, and the books say we're doing better than Godfrey thinks.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: {
        say: [{ if: { at: "harbour" }, text: "Looking for sails. None today." }, "Yes?"],
        options: [
          { text: "Sails?", goto: "sails" },
          { text: "Is something the matter?", if: { noQuest: "moonwort_key", opinion: 5 }, goto: "key" },
          { text: "I've brought moonwort.", if: { quest: ["moonwort_key", "bring"], has: ["moonwort", 2] }, goto: "key_done" },
          { text: "Farewell." },
        ],
      },
      key: {
        say: "I've lost the key to Mother's sea-chest. Aldermouth lock; Godfrey says he'd have to break the lid, and he'll not. But old Aelfwine says moonwort opens any lock: a little fern, like half-moons, up on Gullhaven Downs north-east of the village. Only by night, mind, from ten till four, and you have to know it when you see it. I'd go myself, but what would people say? Two would do.",
        options: [
          { text: "I'll find you two.", if: { skill: ["foraging", 6] }, do: { quest: ["moonwort_key", "bring"] }, goto: "hub" },
          { text: "I'll find you two.", if: { skillUnder: ["foraging", 6] }, goto: "key_later" },
          { text: "Not now.", goto: "hub" },
        ],
      },
      key_later: { say: "In the dark? You'd never tell it from grass. Agatha would say the same. Learn your plants first.", options: [{ text: "Something else.", goto: "hub" }] },
      key_done: {
        say: "Two! Let's see, then. ...Well. It's open. Godfrey says he found the key under the counter while I was out, and I say it was the moonwort, and we'll never agree. Here: Mother's linen, Mother's letters, and this, a brewer's recipe in her mother's hand. I can't make head or tail of it. Take it, and thirty copper.",
        do: { take: ["moonwort", 2], quest: ["moonwort_key", "done"], give: "recipe_potion_hearth_ward_regular", coins: 30, opinion: 20, xp: 20 },
        options: [{ text: "Thank you.", goto: "hub" }],
      },
      sails: { say: [{ if: { world: "pass_open" }, text: "The merchant ships, going round to Aldermouth by sea. There were more of them while the Pass was closed; they put in for water and biscuit, and bought half our stock. Good for Aldermouth, that it's open. Bad for trade." }, "The merchant ships, going round to Aldermouth by sea since the Pass closed. They put in here for water and biscuit, and buy half our stock. Good for trade. Bad for Aldermouth, I expect."], options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
