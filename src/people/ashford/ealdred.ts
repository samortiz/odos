// Ealdred, mayor of Ashford: hears the town at the moot hall (int_ash_moot) mornings and late
// afternoons, walks the square after his dinner, and holds court at the Ford House's long table
// of an evening. Lives on the north road (int_ash_mayor) with his wife Aldith. Gives the bigger
// job: the pack at the Wend spring, in the hard country up the Pass (quest "wend_spring").

import type { PersonDef } from "../../talk";

export const ealdred: PersonDef = {
  name: "Ealdred",
  title: "mayor of Ashford",
  ties: [{ who: "aldith", is: "wife" }, { who: "aldous", is: "fellow mayor, in Millbrook (they meet at the hundred-moot)" },
    { who: "leofric", is: "friend" }, { who: "wulfstan", is: "the town's toll-keeper, answers to him" }],
  looks: { kind: "village_elder", variant: "sky_white" },
  day: [
    { from: 6, at: "int_ash_mayor/home", doing: "home", wander: 1 },
    { from: 8, at: "int_ash_moot/moot", doing: "moot", wander: 0.5, acts: ["talk"] },
    { from: 12, at: "int_ash_mayor/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "ashford/square", wander: 4, acts: ["talk"] },
    { from: 16, at: "int_ash_moot/moot", doing: "moot", wander: 0.5, acts: ["talk"] },
    { from: 19, at: "int_ash_inn/long_table", doing: "inn", sit: true, acts: ["talk"] },
    { from: 22, at: "int_ash_mayor/ealdred_bed", sleep: true },
  ],
  asleep: ["...the hundred will hear it... next moot..."],
  gifts: {
    love: ["flask_of_mead", "knotwork_ring"],
    like: ["@drink", "@food"],
    dislike: ["@trophies"],
    say: { love: "{item}! You know the way to an old mayor's heart.", dislike: "Ears? On my table? Take them to the bounty-man, wherever he is." },
    hint: "mead, and a good ring. Not goblin ears on his table.",
  },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "The mayor of Ashford has nothing to say to you, except: leave." },
      first: {
        say: [
          { if: { at: "moot" }, text: "Another quarrel? No? Then sit. Ealdred, mayor of Ashford. I hear the town's grievances, keep its rolls, and answer for it to the hundred." },
          "Ealdred, mayor of Ashford. You'll be the traveller Leofric's been talking about. Welcome. Keep the peace and we'll get on.",
        ],
        options: [{ text: "Is there work for me?", goto: "work" }, { text: "Good to meet you, Mayor.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: {
        say: [
          { if: { at: "inn", opinion: 20 }, text: "Sit, sit! Leofric, another here. Now, what's the news?" },
          { if: { at: "moot" }, text: "The rolls can wait. What is it?" },
          { if: { at: "home" }, text: "At my own fire, even. Well, speak." },
          { if: { opinion: 40 }, text: "My friend! Ashford owes you more than I can pay." },
          { if: { met: true }, text: "Yes? What is it?" },
          "Yes?",
        ],
        options: [
          { text: "Is there work for me?", if: { noQuest: "wend_spring" }, goto: "work" },
          { text: "The leader of the Wend spring pack is dead.", if: { quest: ["wend_spring", "kill"], questReady: "wend_spring" }, goto: "spring_done" },
          { text: "About the Wend spring...", if: { quest: ["wend_spring", "kill"] }, goto: "spring_remind" },
          { text: "Tell me about Ashford.", goto: "town" },
          { text: "Do you know Aldous of Millbrook?", goto: "aldous" },
          { text: "Farewell." },
        ],
      },
      work: {
        say: [
          { if: { level: 4 }, text: "There is, if you're the sort it looks like. A pack lairs at the Wend spring, up in the Greyfells where the Pass climbs toward the Greyspine, and it's led by a wolf as big as a pony. It's taken two drovers this year. Kill the leader and the pack will scatter. It's hard country, mind. Harder than anything round here." },
          "Wulfstan at the bridge wants the brigands off the Old Road, and Cola the shepherd's losing sheep to wolves. Start there. Come back when you've the measure of the country, and I may have something harder.",
        ],
        options: [
          { text: "I'll go to the Wend spring.", if: { level: 4 }, do: { quest: ["wend_spring", "kill"] }, goto: "spring_accept" },
          { text: "Something else.", goto: "hub" },
        ],
      },
      spring_accept: {
        say: "God go with you. North-west, up the Pass through Greystone Pines and into the Greyfells; the spring's where the Wend River rises, below the crags. Take potions, and don't fight the whole pack at once if you can help it. Here, I've had the Greyfells drawn on your map as far as the spring.",
        do: { chart: ["vale_02", "greyfells_east"] },
        options: [{ text: "I'll be back.", goto: "hub" }],
      },
      spring_remind: {
        say: "The Wend spring, up the Pass in the Greyfells. The big one leads them. Kill him and the rest will run.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      spring_done: {
        say: "Dead? The great grey of the Wend spring? I'll have it cried in the market. Here: three silver from the town's chest, and Ashford's thanks, which you'll find is worth something in every house on Market Street.",
        do: { quest: ["wend_spring", "done"], world: "wend_spring_cleared", coins: 300, opinion: 25, xp: 150 },
        options: [{ text: "Glad to help.", goto: "hub" }],
      },
      town: {
        say: "Ashford: where the Old Road from Millbrook, the Hill Road from Hillcrest and the road to Gullhaven meet at the Wend ford. Six shops on Market Street, the Ford House, the moot hall, and folk who've lived here since the ford was a ford. We do well enough, while the roads are open.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      aldous: {
        say: "Aldous! We sit next to each other at the hundred-moot, and he's been telling me the same story about his grandmother and the troll for twenty years. A good man. Tell him Ealdred says his reckoning's still out by a penny.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
