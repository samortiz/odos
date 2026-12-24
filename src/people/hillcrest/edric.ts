// Captain Edric of the Hillcrest watch (int_hill_tower): keeps the crest and the north road with
// one man left, since the Crown bandits killed two of the watch on the North Road under the Crowns (quest
// "crown_bandits", the hardest in Hillcrest).

import type { PersonDef } from "../../talk";
import { lessons } from "../trade";

export const edric: PersonDef = {
  name: "Edric",
  title: "captain of the Hillcrest watch",
  fights: { rank: "fighter" },
  ties: [{ who: "lambert", is: "his last watchman" }, { who: "ranulf", is: "answers to him" }, { who: "alric", is: "wants to join the watch" }, { who: "dunstan", is: "served under him once (the old soldier, in Ashford)" }],
  looks: { kind: "blacksmith", variant: "green_chestnut" },
  day: [
    { from: 6, at: "hillcrest/crest", doing: "watch", wander: 2, acts: ["talk"] },
    { from: 12, at: "int_hill_tower/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "hillcrest/gate", doing: "watch", wander: 2, acts: ["talk"] },
    { from: 20, at: "int_hill_inn/long_table_b", doing: "inn", sit: true, acts: ["talk"] },
    { from: 22, at: "int_hill_tower/edric_bed", sleep: true },
  ],
  asleep: ["...stand to... stand to..."],
  gifts: { love: ["steel_helm", "mail_shirt"], like: ["@weapons", "@armour", "jug_of_ale"], dislike: ["@flowers"], hint: "good soldier's gear." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      ...lessons("lessons", "Harden you? I've hardened every lad who stood the north gate. Few of them left. ...Aye, I'll drill you, if you'll take it.", [
        { skill: "toughness", to: 9, from: 3, ask: "Drill me", price: 50, done: "Again. Again. Up. Again. ...Good. You'll ache tomorrow and be harder the day after. That's the watch." },
      ]),
      cold: { say: "You're on my watch list. Move on." },
      first: { say: "Halt. Edric, captain of the Hillcrest watch. Such as it is: me and Lambert, since the Crown bandits killed Aelric and Tom on the North Road. State your business.", options: [{ text: "The Crown bandits?", goto: "bandits" }, { text: "Just passing through.", do: { opinion: 2 }, goto: "hub" }] },
      hub: {
        say: [{ if: { world: "crown_bandits_broken" }, text: "There's the one who broke the Crown bandits. Hillcrest stands you a drink, any night." }, { if: { at: "inn" }, text: "Off watch. Barely." }, "What is it?"],
        options: [
          { text: "The Crown bandits?", if: { noQuest: "crown_bandits" }, goto: "bandits" },
          { text: "Their crossbowmen are dead.", if: { quest: ["crown_bandits", "kill"], questReady: "crown_bandits" }, goto: "bandits_done" },
          { text: "About the bandits...", if: { quest: ["crown_bandits", "kill"] }, goto: "bandits_remind" },
          { text: "Could you harden me up?", if: { at: "watch" }, goto: "lessons" }, { text: "Farewell." },
        ],
      },
      bandits: {
        say: [
          { if: { level: 5 }, text: "A gang that holds a toll gate on the North Road under the Crowns, west past Crownwood. Their crossbowmen killed my men from the rocks. It's the worst country on the island: goblins on the Pass, a troll under the bridge, ogres in the hills. If you can kill three of their crossbowmen, the gate falls. I'll not pretend it's safe." },
          "A gang on the North Road, under the Crowns. It's no work for a traveller, not yet. Prove yourself on the roads nearer home first: Rowena's brigands, Wybert's wolves. Then come back.",
        ],
        options: [{ text: "I'll break them.", if: { level: 5 }, do: { quest: ["crown_bandits", "kill"], chart: ["greyspine_north"] }, goto: "bandits_accept" }, { text: "Something else.", goto: "hub" }],
      },
      bandits_accept: { say: "Then give me your map, and I'll put in the country under the Crowns, off my own. The gate's where the road goes narrow. Keep to cover, and come back to tell me.", options: [{ text: "I will.", goto: "hub" }] },
      bandits_remind: { say: "The toll gate on the North Road, under the Crowns. Three crossbowmen. Keep to cover.", options: [{ text: "Something else.", goto: "hub" }] },
      bandits_done: {
        say: "Three of them? Aelric and Tom can rest. Here: a steel helm, the best Tancred's made, and two silver from the watch's chest. Hillcrest won't forget.",
        do: { quest: ["crown_bandits", "done"], world: "crown_bandits_broken", give: "steel_helm", coins: 200, opinion: 30, xp: 200 },
        options: [{ text: "For Aelric and Tom.", goto: "hub" }],
      },
    },
  },
};
