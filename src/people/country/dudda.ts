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
      first: { say: "Dudda. Wool. Hillcrest fleece down the Hill Road to Thurstan in Ashford, and Ashford goods back up. Four days there and back, with a night at the Holly Bush on the way down, if Wigmund's ale holds out.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: {
        say: [{ if: { at: "road" }, text: "Walk on, walk on. You going my way?" }, "Eh?"],
        options: [
          { text: "Is the Hill Road safe?", goto: "road" }, { text: "Where will you be tomorrow?", goto: "round" },
          { text: "You're quiet today.", if: { noQuest: "truelove", opinion: 5 }, goto: "truelove" },
          { text: "I've found a truelove berry.", if: { quest: ["truelove", "bring"], has: "truelove_berry" }, goto: "truelove_done" },
          { text: "Did Merewyn say yes?", if: { quest: ["truelove", "done"] }, goto: "truelove_after" },
          { text: "Farewell." },
        ],
      },
      truelove: {
        say: "Merewyn. The dairywoman, in Hillcrest. Nine years I've bought her cheese and said nothing. I mean to ask her. But you don't ask a woman like that empty-handed, and the old way is a truelove: the one black berry of Herb Paris, in its ring of four leaves. It grows in Hollin Wood, under the pines on the North Road side, and hardly anywhere else. My road's the Hill Road. I've looked from the cart for nine years all the same, and never seen one. You'd need a forager's eye.",
        options: [
          { text: "I'll find you one.", if: { skill: ["foraging", 6] }, do: { quest: ["truelove", "bring"] }, goto: "hub" },
          { text: "I'll find you one.", if: { skillUnder: ["foraging", 6] }, goto: "truelove_later" },
          { text: "Not now.", goto: "hub" },
        ],
      },
      truelove_later: { say: "Kind of you. But if I can't see one in nine years, you'll not in a week, unless you know plants better than me. Come back when you do.", options: [{ text: "Something else.", goto: "hub" }] },
      truelove_done: {
        say: "That's it. That's the one. Look at it. Right. Right. I'll ask her the next time I'm up the hill. Here, forty copper, and I'll bring you a cheese of hers, if she'll still sell to me after.",
        do: { take: ["truelove_berry", 1], quest: ["truelove", "done"], coins: 40, give: ["wedge_of_cheese", 2], opinion: 20, xp: 25 },
        options: [{ text: "Good luck.", goto: "hub" }],
      },
      truelove_after: { say: "Before I'd finished. Before I'd got the berry out of my pocket. Nine years! Wigmund laughed till he cried. We're to wed at Michaelmas.", options: [{ text: "Something else.", goto: "hub" }] },
      road: { say: [{ if: { quest: ["hill_road_brigands", "done"] }, text: "Safer, since you dealt with Rowena's brigands. I've not lost a fleece since." }, "Brigands. They've had two of Rowena's carts. They leave me be; wool's heavy and cheap. But I keep a cudgel under the seat."], options: [{ text: "Something else.", goto: "hub" }] },
      round: { say: "A day loading in Hillcrest. A day on the road down to the Holly Bush. A day in Ashford. And the long pull home in one, up the hill. Then again.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
