// Odo, Rowena's nephew (int_hill_store): fetches and carries, and wants to be a drover like Cuthred.

import type { PersonDef } from "../../talk";

export const odo: PersonDef = {
  name: "Odo",
  title: "Rowena's nephew",
  ties: [{ who: "rowena", is: "aunt" }, { who: "cuthred", is: "wants to drove with him" }],
  looks: { kind: "farmer", variant: "green_chestnut" },
  day: [
    { from: 7, at: "int_hill_store/home", doing: "home", wander: 1.5, acts: ["work"] },
    { from: 10, at: "hillcrest/market_b", doing: "errands", wander: 4 },
    { from: 12, at: "int_hill_store/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "hillcrest/drove_yard", doing: "drovers", wander: 3, acts: ["talk"] },
    { from: 17, at: "int_hill_store/home", doing: "home", wander: 1.5 },
    { from: 21, at: "int_hill_store_upper/odo_bed", sleep: true },
  ],
  asleep: ["...hup, hup, on you go..."],
  gifts: { love: ["riding_boots"], like: ["@food", "@drink"], dislike: ["@flowers"], hint: "good boots for the road." },
  work: {
    level: 1, skills: { toughness: 3, staff: 3, trading: 3, foraging: 2 }, kin: "rowena", mourned: { rowena: 25, cuthred: 10 },
    say: {
      ask: "Carrying things? Somewhere else? As far as Ashford? ...Further? {pay} a day. I'd have paid you. Don't tell my aunt I said that. If I'm killed it's {wergild} to her, for all the flour I've dropped.",
      cool: "My aunt says I'm to stop saying yes to people. So, not yet. Ask me when she's cross with me.",
      sore: "I told everyone I was off to see the world, and then I came home without a penny. They've a name for me now.",
      hired: "Today? Now? I'll get my stick. I've had my stick ready since I was nine.",
      home: "Anything want lifting? I've lifted the table, but that was only to see.",
      glad: "I've seen a river going the other way! I didn't know they did that!",
      owed: "It's {owed}. I carried all week for that. My shoulders could tell you.",
      paid: "Thanks! I'm having boots. Proper ones. With a heel.",
      lot: "Nobody calls me Rowena's nephew. I'm Odo. There's only the one of me, here.",
      low: "It's the same four walls as my aunt's, only I don't know where she keeps the biscuits.",
      other: "What? I'm listening. I'm only moving this.",
      out: "{errand}. I'm at the front! They said I could be at the front.",
      pack: "{pack}, and I've the most of it. It's nothing. It's a bit in the knees.",
      recalled: "Already? Can we go the long way?",
      gone: "Oh. Well, I've seen some of it. I've seen more of it than Cuthred says there is.",
    },
    family: {
      hired: "I've to lift my own flour. Do you know how many sacks that boy moved, and I only ever shouted about the ones he dropped? Give him that from me. Not in those words.",
      owed: "My sister left me that boy and one good shawl. I've still the shawl. It's {wergild} for {fallen}, and I'll have it now, over the counter, like anything else.",
      paid: "Exact. He'd have dropped some of it.",
    },
  },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Odo. Rowena's my aunt. I carry things. When I'm older I'll drove sheep to Ashford with Cuthred and see the world. Well, Ashford.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "What?", options: [{ text: "What's Ashford like?", goto: "ashford" }, { text: "Farewell." }] },
      ashford: { say: "Cuthred says it's all mud and fish and the ale's thin. I want to see it anyway.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
