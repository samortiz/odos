// Alys, Cuthred the drover's wife (int_hill_drover): waits for her man to come home up the Hill
// Road, and makes cheese with Merewyn. Shows a friend the oatcakes she packs for him.

import type { PersonDef } from "../../talk";

export const alys: PersonDef = {
  name: "Alys",
  title: "the drover's wife",
  ties: [{ who: "cuthred", is: "husband" }, { who: "nell", is: "daughter" }, { who: "merewyn", is: "friend" }],
  looks: { kind: "goodwife", variant: "tawny_chestnut" },
  day: [
    { from: 6, at: "int_hill_drover/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 10, at: "hillcrest/pasture", doing: "dairy", wander: 3, acts: ["work", "talk"] },
    { from: 12, at: "int_hill_drover/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_hill_drover/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_hill_drover/alys_bed", sleep: true },
  ],
  asleep: ["...Cuthred... is that you..."],
  gifts: { love: ["wedge_of_cheese"], like: ["@flowers", "@food"], dislike: ["@weapons"], hint: "cheese, which she makes and still loves." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Alys; Cuthred's wife. He's on the road half the week, and I'm at Merewyn's cows the other half.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "Yes?", options: [{ text: "What does Cuthred eat on the road?", goto: "road_food" }, { text: "Farewell." }] },
      road_food: {
        say: [{ if: { opinion: 10 }, text: "Oatcakes and cheese. The oats grow wild and the cheese is mine, and it rides in a saddlebag for a week and comes out no worse. He says he can taste home in it. He says that when he's late. I'll show you how." }, "Oatcakes and cheese, and he comes home for more. That's why I make them."],
        options: [
          { text: "Show me.", if: { opinion: 10, recipe: ["oatcakes_and_cheese", false] }, do: { recipe: "oatcakes_and_cheese" }, goto: "taught" },
          { text: "Something else.", goto: "hub" },
        ],
      },
      taught: { say: "Thin, and a hot stone, and don't fuss them. There. Now you've no excuse to be late home either.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
