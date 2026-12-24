// Peter, watchman of the harbour watch (int_ald_watch): the night watch. Wants the goblins camped
// south of the city gone (quest "night_lights").

import type { PersonDef } from "../../talk";

export const peter: PersonDef = {
  name: "Peter",
  title: "watchman",
  fights: { rank: "fighter" },
  ties: [{ who: "wymar", is: "his sergeant" }],
  looks: { kind: "townsman", variant: "sable_fair" },
  day: [
    { from: 3, at: "int_ald_watch/peter_bed", sleep: true },
    { from: 11, at: "int_ald_watch/guardroom", doing: "home", wander: 1 },
    { from: 15, at: "aldermouth/harbour", doing: "watch", wander: 3 },
    { from: 19, at: "aldermouth/gate", doing: "watch", wander: 2, acts: ["talk"] },
  ],
  asleep: ["...all's well..."],
  gifts: { love: ["herb_roast_meat", "jug_of_ale"], like: ["@drink", "@food"], dislike: ["@flowers"], hint: "an ale for the night watch, and herb-roast meat." },
  talk: { start: [{ if: { below: -40 }, goto: "cold" }, { goto: "hub" }], nodes: {
    cold: { say: "Move along. That's an order. It's nearly the only one I've got." },
    lights: {
      say: "Mostly. There's lights. Out on the rough ground south of Mill Lane, this side of the rock ring, where nobody lives. I went as far as the last house, and I heard them talking, and it wasn't talking. Goblins. Three, and one's got a sword. The sergeant says my post is the gate, and I've never been so glad of a post. Would you?",
      options: [{ text: "I'll put their lights out.", do: { quest: ["night_lights", "kill"] }, goto: "hub" }, { text: "Not now.", goto: "hub" }],
    },
    lights_remind: { say: "South of Mill Lane, on the rough ground, before you come to the rock ring. Three of them. I'll be here. At my post.", options: [{ text: "Something else.", goto: "hub" }] },
    lights_done: {
      say: "I know! I looked, and it was dark. Lovely and dark, all the way down. I've had a whip-round in the guardroom; it's mostly the sergeant's. He says well done. He says it to you, not me.",
      do: { quest: ["night_lights", "done"], coins: 90, opinion: 25, xp: 60 },
      options: [{ text: "All's well.", goto: "hub" }],
    },
    hub: { say: [{ if: { met: false }, text: "Peter, the watch. The night watch. All's well. Mostly." }, "All's well."], options: [{ text: "Mostly?", if: { noQuest: "night_lights" }, goto: "lights" }, { text: "The goblins south of the city are dead.", if: { quest: ["night_lights", "kill"], questReady: "night_lights" }, goto: "lights_done" }, { text: "About those lights...", if: { quest: ["night_lights", "kill"] }, goto: "lights_remind" }, { text: "What's under the grate by the river?", goto: "sewers" }, { text: "Farewell." }] },
    sewers: { say: [{ if: { world: "old_works_read" }, text: "A lock, Aldwin says. Somebody built it to keep something in. I'm the night watch, and I'd sooner he'd kept that to himself." }, { if: { sewer: 25 }, text: "You'd know better than me, by all accounts. Five-and-twenty down! I only stand on it." }, { if: { sewer: 10 }, text: "Ten levels, they say you've been. I've heard it at night, you know, when it's quiet. Grinding. That's not water." }, "The sewers. It's my job to see nobody falls in. It's a curse, they say: the old earl walled a man up down there, and he goes round moving the walls to find the way out. Nothing's ever where it was. I've not looked."], options: [{ text: "Something else.", goto: "hub" }] }, } },
};
