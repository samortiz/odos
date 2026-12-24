// Osgod, farmer among the Aldermouth fields (int_ald_farm_a): beef cattle for Herbert's shop; the
// wyvern on the Crowns takes his cows. Married to Wulfwynn.

import type { PersonDef } from "../../talk";
import { lessons } from "../trade";

export const osgod: PersonDef = {
  name: "Osgod",
  title: "farmer",
  ties: [{ who: "wulfwynn", is: "wife" }, { who: "aylmer", is: "neighbour" }, { who: "herbert", is: "sells him beasts" }],
  looks: { kind: "farmer", variant: "russet_fair" },
  day: [
    { from: 5, at: "aldermouth_fields_east/osgod_field", doing: "field", wander: 5, acts: ["work"] },
    { from: 12, at: "int_ald_farm_a/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "aldermouth_fields_east/osgod_yard", doing: "yard", wander: 3, acts: ["work", "talk"] },
    { from: 18, at: "int_ald_farm_a/home", doing: "home", wander: 1 },
    { from: 21, at: "int_ald_farm_a/osgod_bed", sleep: true },
  ],
  asleep: ["...the brindled cow... gone..."],
  gifts: { love: ["wyvern_scale"], like: ["@drink", "@food"], dislike: ["@flowers"], hint: "proof the wyvern's dead." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      ...lessons("lessons", "Ride? Out here we all do. I can put you up on the mare and teach you to stay there, or teach you to get the best from a horse, if you can sit one already.", [
        { skill: "riding", ask: "Teach me to ride", price: 30, done: "Heels down, hands quiet, and look where you want to go, not at her ears. She'll do the rest. Any riding horse will carry you; click and up you go." },
        { skill: "riding", to: 10, from: 4, ask: "Teach me to ride hard", price: 80, if: { opinion: 10 }, done: "Up out of the saddle at the gallop, weight in your heels, move with her. She goes faster for someone who isn't a sack of meal." },
      ]),
      first: { say: [{ if: { world: "wyvern_slain" }, text: "Osgod. Is it you killed the wyvern? Then you'll have a cup at my table any day you like." }, "Osgod. Cattle. Or I had cattle: the wyvern on the Crowns takes one a week. Wymar at the harbour watch wants it dead; so do I."], options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: [{ if: { world: "wyvern_slain" }, text: "My friend! Cows all counted, every one." }, "Eh?"], options: [{ text: "Could you teach me to ride?", if: { at: ["field", "yard"] }, goto: "lessons" },
        { text: "Did your family always farm here?", if: { noQuest: "aldermouth_waystone" }, goto: "wealds" },
        { text: "The hobgoblins in the Wealds are dead.", if: { quest: ["aldermouth_waystone", "kill"], questReady: "aldermouth_waystone" }, goto: "wealds_done" },
        { text: "About the Wealds...", if: { quest: ["aldermouth_waystone", "kill"] }, goto: "wealds_remind" },
        { text: "Farewell." }] },
      wealds: {
        say: "Here, and the Wealds, south-east of the city. My father had forty head on that grass. He'd a stone with a tower cut in it, and wherever he'd been selling, he walked into the nearest ring of rocks with it and came out of the one in the Wealds. Home before dark, always. Now it's hobgoblins there, and I've the stone in a drawer and nowhere I'd care to come out.",
        options: [
          { text: "I'll clear them out.", if: { level: 5 }, do: { quest: ["aldermouth_waystone", "kill"] }, goto: "wealds_remind" },
          { text: "Hobgoblins?", goto: "wealds_warn" },
          { text: "A pity.", goto: "hub" },
        ],
      },
      wealds_warn: { say: [{ if: { level: 5 }, text: "In mail, with proper swords. You look as if you'd manage. I wouldn't say it to everyone." }, "In mail, with proper swords. Don't you go near them yet. Come back with a few more scars, and we'll talk about it."], options: [{ text: "Something else.", goto: "hub" }] },
      wealds_remind: { say: "The south of the Wealds, down toward Grey Lake. Kill three, and there's cows could graze there again. And the stone's yours; it's no use to a man who's afraid of where it goes.", options: [{ text: "Something else.", goto: "hub" }] },
      wealds_done: {
        say: "All three? Then I'll walk down there on Sunday, and look at the grass. Here: my father's stone. Any ring of rocks on the island, and you'll come out in the Wealds, with the city in front of you. And this from me. Home before dark, mind.",
        do: { quest: ["aldermouth_waystone", "done"], give: "aldermouth_waystone", coins: 100, opinion: 25, xp: 160 },
        options: [{ text: "Thank you, Osgod.", goto: "hub" }],
      },
    },
  },
};
