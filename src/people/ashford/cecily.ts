// Cecily, Hamo the butcher's wife (int_ash_butcher): salts and smokes the meat, raises Piers, and
// keeps Mildred next door from feuding with her husband. Wants rock salt for the curing (quest
// "curing_salt"), and teaches her raised pie for it.

import type { PersonDef } from "../../talk";

export const cecily: PersonDef = {
  name: "Cecily",
  title: "the butcher's wife",
  ties: [{ who: "hamo", is: "husband" }, { who: "piers", is: "son" }, { who: "mildred", is: "neighbour (peacekeeper between her and Hamo)" }],
  looks: { kind: "goodwife", variant: "weld_brown" },
  day: [
    { from: 6, at: "int_ash_butcher/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 10, at: "ashford/well", doing: "well", wander: 2, acts: ["talk"] },
    { from: 11, at: "int_ash_butcher/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 12, at: "int_ash_butcher/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ash_butcher/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_ash_butcher_upper/cecily_bed", sleep: true },
  ],
  asleep: ["...salt... more salt..."],
  gifts: { love: ["wedge_of_cheese"], like: ["@food", "@herbs"], dislike: ["@trophies"], hint: "good cheese, and herbs for the curing." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Hamo says you're not welcome. Nor are you." },
      first: {
        say: "Cecily; Hamo's wife. I salt what he cuts, and smoke what I can't salt, and keep the peace with Mildred next door. Mostly.",
        options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { at: "well" }, text: "Water for the brine. What is it?" }, "Yes?"],
        options: [
          { text: "Is Piers yours?", goto: "piers" },
          { text: "Are you short of anything?", if: { noQuest: "curing_salt" }, goto: "curing_salt" },
          { text: "I've brought your rock salt.", if: { quest: ["curing_salt", "bring"], questReady: "curing_salt" }, goto: "curing_salt_done" },
          { text: "About the salt...", if: { quest: ["curing_salt", "bring"] }, goto: "curing_salt_remind" },
          { text: "Farewell." },
        ],
      },
      curing_salt: {
        say: "Salt. Always salt. The boats bring sea salt, and it's grey, and it's damp, and it turns the hams. I want rock salt, off the mountain, six good lumps. There's an old herb-gatherer, Mildrith, sells it from her hut under the Greyfells, above Millbrook. Or knock it off the crags yourself, if you like goats.",
        options: [{ text: "I'll get you six.", do: { quest: ["curing_salt", "bring"] }, goto: "curing_salt_remind" }, { text: "Not now.", goto: "hub" }],
      },
      curing_salt_remind: { say: "Six lumps of rock salt. Mildrith has it, in the herb-gatherer's hut under the Greyfells, above Millbrook.", options: [{ text: "Something else.", goto: "hub" }] },
      curing_salt_done: {
        say: "White as a tooth. That's the winter's hams saved. Here's what it cost you, and your legs. And I'll show you my raised pie: any meat, a good stiff crust, and it stands up by itself, which is more than Hamo does of a Saturday.",
        do: { take: ["rock_salt", 6], quest: ["curing_salt", "done"], coins: 65, opinion: 20, xp: 30, recipe: "raised_meat_pie" },
        options: [{ text: "Thank you, Cecily.", goto: "hub" }],
      },
      piers: {
        say: "Our only one. He'll be a butcher like his father, or a soldier like Dunstan, if Dunstan has his way. I'd rather the butcher. Butchers come home.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
