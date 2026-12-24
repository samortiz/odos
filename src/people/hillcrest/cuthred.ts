// Cuthred, drover (int_hill_drover): drives the downs' sheep down the Hill Road to Ashford's
// butcher and back, every week the road allows. Married to Alys, with a girl, Nell.

import type { PersonDef } from "../../talk";

export const cuthred: PersonDef = {
  name: "Cuthred",
  title: "drover",
  ties: [{ who: "alys", is: "wife" }, { who: "nell", is: "daughter" }, { who: "hamo", is: "sells him sheep (the butcher, in Ashford)" }, { who: "roger", is: "sells him beasts" }],
  looks: { kind: "labourer", variant: "green_black" },
  day: [
    { from: 5, at: "hillcrest/drove_yard", doing: "droving", wander: 3, acts: ["work", "talk"] },
    { from: 12, at: "int_hill_drover/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "hillcrest/drove_yard", doing: "droving", wander: 3, acts: ["work"] },
    { from: 18, at: "int_hill_inn/bar_a", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_hill_drover/cuthred_bed", sleep: true },
  ],
  asleep: ["...hup, hup..."],
  gifts: { love: ["riding_boots"], like: ["@drink", "@food"], dislike: ["@flowers"], hint: "good boots for the road." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Get out of my yard." },
      first: { say: "Cuthred. Drover. I take the downs' sheep down the Hill Road to Hamo in Ashford, when the brigands let me.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: [{ if: { at: "droving" }, text: "Count them for me. No, twice." }, "What is it?"], options: [
        { text: "How's the Hill Road?", goto: "road" },
        { text: "Is there no quicker way home than the road?", if: { noQuest: "hillcrest_waystone" }, goto: "stone" },
        { text: "I've found your grandfather's stone.", if: { quest: ["hillcrest_waystone", "find"], questReady: "hillcrest_waystone" }, goto: "stone_done" },
        { text: "About your grandfather's stone...", if: { quest: ["hillcrest_waystone", "find"], lacks: "hillcrest_waystone" }, goto: "stone_remind" },
        { text: "Farewell." },
      ] },
      stone: {  // in the Chalk Cave (int_chalk_cave), in the bag of the lad Leofwine tells of
        say: "There was. My grandfather's stone: a ram's horn cut in it. He'd sell his sheep in Ashford, walk into the ring of rocks there, and walk out of ours, north of the town, in time for supper. It won't take a flock, so I never troubled with it. I lent it to Leofwine's last lad, to get him home of a night, and he took it into a cave with two bears in. He came out. It didn't.",
        options: [{ text: "I'll look for it.", do: { quest: ["hillcrest_waystone", "find"] }, goto: "stone_remind" }, { text: "I'll walk.", goto: "hub" }],
      },
      stone_remind: { say: "The cave in the west of Hillcrest Downs. It'll be in his bag, or by it. The bears are at home, mostly. Ask Leofwine; he's fond of them.", options: [{ text: "Something else.", goto: "hub" }] },
      stone_done: {
        say: "That's it. There's the horn. Smells of bear. ...No, you hang on to it. I go where the sheep go, and they go by the road. Any ring of rocks'll do: take it in, and you're on our downs. Here, buy yourself a drink with that, and tell me what it's like. He never would say.",
        do: { quest: ["hillcrest_waystone", "done"], coins: 50, opinion: 20, xp: 100 },
        options: [{ text: "Thank you, Cuthred.", goto: "hub" }],
      },
      road: { say: [{ if: { world: "hill_road_cleared" }, text: "Clear, since you dealt with them. I lost no sheep last drove." }, "Brigands by the fen. Wolves in Hollin Wood. I drive at a run past both, and lose a sheep a trip anyway."], options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
