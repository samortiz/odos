// Gamel, hedger (int_hill_gamel): lays the hedges along the south road, keeps to himself, and is
// seen walking out to the north downs at night, which nobody sensible does. (He watches the
// hobgoblins' fires; he lost a brother to them.)

import type { PersonDef } from "../../talk";

export const gamel: PersonDef = {
  name: "Gamel",
  title: "hedger",
  ties: [{ who: "leofwine", is: "friend" }],
  looks: { kind: "farmer", variant: "weld_brown" },
  day: [
    { from: 6, at: "hillcrest/hedges", doing: "hedging", wander: 3, acts: ["work"] },
    { from: 12, at: "int_hill_gamel/home", doing: "home", wander: 0.5 },
    { from: 13, at: "hillcrest/hedges", doing: "hedging", wander: 3, acts: ["work"] },
    { from: 18, at: "int_hill_inn/corner", doing: "inn", wander: 0.5 },
    { from: 22, at: "int_hill_gamel/gamel_bed", sleep: true },
  ],
  asleep: ["...Osric... no... Os..."],
  gifts: { love: ["leather_gloves"], like: ["@drink"], dislike: ["@trinkets"], hint: "gloves, for the thorns." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Gamel. Hedges. ...That's all.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: [{ if: { opinion: 25 }, text: "Oh. You. Sit." }, "What?"], options: [{ text: "Why do you walk the north downs at night?", if: { opinion: 15 }, goto: "downs" }, { text: "Farewell." }] },
      downs: { say: [{ if: { world: "downs_hobgoblins_killed" }, text: "I don't, now. You killed the ones that... It's enough. Thank you." }, "To watch their fires. The hobgoblins. They killed my brother Os, two winters back, out with Leofwine's sheep. One day I'll do something about it. Not yet."], options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
