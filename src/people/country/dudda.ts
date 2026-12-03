// Dudda, the wool-carter (a four-day `round`, schedule.ts): loads Hillcrest wool, carts it down
// the Hill Road, a night at the Holly Bush, a day in Ashford, and back up the hill in one long day.
// Old Elgiva of Hillcrest rides with him to see her daughter Sabine in Ashford, now and then.
// Lodges at the Shepherd's Rest in Hillcrest.

import type { PersonDef } from "../../talk";

export const dudda: PersonDef = {
  name: "Dudda",
  title: "wool-carter",
  ties: [{ who: "leofwine", is: "carts his wool (in Hillcrest)" }, { who: "wulfrun", is: "carts her cloth (in Hillcrest)" }, { who: "thurstan", is: "buys the wool (in Ashford)" }, { who: "elgiva", is: "gives her a ride to Ashford" }, { who: "oswy", is: "a fellow carter (in Ashford)" }, { who: "wigmund", is: "drinks with him (the Holly Bush)" }],
  looks: { kind: "blacksmith", variant: "tawny_dark" },
  round: [
    [{ from: 6, at: "hillcrest/drove_yard", doing: "loading", wander: 2, acts: ["work", "talk"] }, { from: 12, at: "hillcrest/market_b", doing: "hillcrest", wander: 3, acts: ["talk"] }, { from: 18, at: "int_hill_inn/bar_c", doing: "inn", wander: 0.5, acts: ["talk"] }, { from: 22, at: "int_hill_inn_chambers/dudda_bed", sleep: true }],
    [{ from: 6, at: "hillcrest/gate", doing: "setting off", wander: 1 }, { from: 9, at: "hollin_wood/hill_road", doing: "road", wander: 2 }, { from: 15, at: "hollin_wood/inn_yard", doing: "holly_bush", wander: 2, acts: ["work"] }, { from: 18, at: "int_holly_bush/bar_a", doing: "inn", wander: 0.5, acts: ["talk"] }, { from: 22, at: "int_holly_bush_chambers/dudda_road_bed", sleep: true }],
    [{ from: 7, at: "ashford/inn_yard", doing: "unloading", wander: 2, acts: ["work"] }, { from: 11, at: "ashford/market", doing: "ashford", wander: 3, acts: ["talk"] }, { from: 18, at: "int_ash_inn/stair_foot", doing: "inn", wander: 0.8, acts: ["talk"] }, { from: 22, at: "int_ash_inn_chambers/dudda_bed", sleep: true }],
    [{ from: 5, at: "ashford/inn_yard", doing: "loading", wander: 2, acts: ["work"] }, { from: 8, at: "hollin_wood/hill_road", doing: "road", wander: 2 }, { from: 14, at: "hillcrest/gate", doing: "home again", wander: 1 }, { from: 16, at: "hillcrest/drove_yard", doing: "unloading", wander: 2, acts: ["work"] }, { from: 19, at: "int_hill_inn/bar_c", doing: "inn", wander: 0.5, acts: ["talk"] }, { from: 22, at: "int_hill_inn_chambers/dudda_bed", sleep: true }],
  ],
  asleep: ["...gee up... it's a long hill..."],
  gifts: { love: ["hunters_stew", "riding_boots"], like: ["@drink", "@food"], dislike: ["@flowers"], hint: "boots; he walks beside the cart. A hunter's stew at the stopping place." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Out of the way of my cart." },
      first: { say: "Dudda. Wool. Hillcrest fleece down the Hill Road to Thurstan in Ashford, and Ashford goods back up. Four days there and back, a night at the Holly Bush each way, if Wigmund's ale holds out.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: {
        say: [{ if: { at: "road" }, text: "Walk on, walk on. You going my way?" }, "Eh?"],
        options: [{ text: "Is the Hill Road safe?", goto: "road" }, { text: "Where will you be tomorrow?", goto: "round" }, { text: "Farewell." }],
      },
      road: { say: [{ if: { quest: ["hill_road_brigands", "done"] }, text: "Safer, since you dealt with Rowena's brigands. I've not lost a fleece since." }, "Brigands. They've had two of Rowena's carts. They leave me be; wool's heavy and cheap. But I keep a cudgel under the seat."], options: [{ text: "Something else.", goto: "hub" }] },
      round: { say: "A day loading in Hillcrest. A day on the road down to the Holly Bush. A day in Ashford. And the long pull home in one, up the hill. Then again.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
