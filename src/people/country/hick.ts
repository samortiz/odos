// Hick the tinker, on an eight-day round of the island's road (a `round`, schedule.ts): Millbrook,
// Ashford, two days in Gullhaven, Ashford, the Holly Bush, Hillcrest, and back by Ashford. Mends
// pots, sells odds and ends, and buys anything at all, cheaply: the player can sell on the road.
// Keeps a bed at every inn he lodges at. Gilbert of Millbrook's rival.

import type { PersonDef } from "../../talk";

export const hick: PersonDef = {
  name: "Hick",
  title: "tinker",
  opinion: 5,
  ties: [{ who: "gilbert", is: "a rival pedlar (in Millbrook)" }, { who: "maud", is: "lodges with her (the Arms, in Millbrook)" }, { who: "leofric", is: "lodges with him (the Ford House, in Ashford)" }, { who: "ragna", is: "lodges with her (the Gull, in Gullhaven)" }, { who: "swithun", is: "lodges with him (the Shepherd's Rest, in Hillcrest)" }, { who: "wigmund", is: "lodges with him (the Holly Bush)" }],
  looks: { kind: "labourer", variant: "sky_flaxen" },
  round: [
    [{ from: 8, at: "vale_03/market", doing: "millbrook", wander: 2, acts: ["work", "talk"] }, { from: 18, at: "int_hall/corner", doing: "inn", wander: 0.5, acts: ["talk"] }, { from: 22, at: "int_hall_chambers/hick_bed", sleep: true }],
    [{ from: 7, at: "vale_02/old_road", doing: "road", wander: 3 }, { from: 11, at: "ashford/market_d", doing: "ashford", wander: 2, acts: ["work", "talk"] }, { from: 18, at: "int_ash_inn/stair_foot", doing: "inn", wander: 0.5, acts: ["talk"] }, { from: 22, at: "int_ash_inn_chambers/hick_bed", sleep: true }],
    [{ from: 7, at: "gullhaven/market", doing: "gullhaven", wander: 2, acts: ["work", "talk"] }, { from: 18, at: "int_gull_tavern/home", doing: "inn", wander: 0.5, acts: ["talk"] }, { from: 22, at: "int_gull_tavern/hick_bed", sleep: true }],
    [{ from: 8, at: "gullhaven/green", doing: "gullhaven", wander: 2, acts: ["work", "talk"] }, { from: 18, at: "int_gull_tavern/home", doing: "inn", wander: 0.5, acts: ["talk"] }, { from: 22, at: "int_gull_tavern/hick_bed", sleep: true }],
    [{ from: 7, at: "ashford/market_d", doing: "ashford", wander: 2, acts: ["work", "talk"] }, { from: 18, at: "int_ash_inn/stair_foot", doing: "inn", wander: 0.5, acts: ["talk"] }, { from: 22, at: "int_ash_inn_chambers/hick_bed", sleep: true }],
    [{ from: 7, at: "hollin_wood/hill_road", doing: "road", wander: 3 }, { from: 13, at: "hollin_wood/inn_yard", doing: "holly_bush", wander: 2, acts: ["work", "talk"] }, { from: 18, at: "int_holly_bush/corner", doing: "inn", wander: 0.5, acts: ["talk"] }, { from: 22, at: "int_holly_bush_chambers/hick_road_bed", sleep: true }],
    [{ from: 9, at: "hillcrest/market_c", doing: "hillcrest", wander: 2, acts: ["work", "talk"] }, { from: 18, at: "int_hill_inn/corner", doing: "inn", wander: 0.5, acts: ["talk"] }, { from: 22, at: "int_hill_inn_chambers/hick_bed", sleep: true }],
    [{ from: 7, at: "hollin_wood/hill_road", doing: "road", wander: 3 }, { from: 12, at: "ashford/market_d", doing: "ashford", wander: 2, acts: ["work", "talk"] }, { from: 18, at: "int_ash_inn/stair_foot", doing: "inn", wander: 0.5, acts: ["talk"] }, { from: 22, at: "int_ash_inn_chambers/hick_bed", sleep: true }],
  ],
  asleep: ["...pots to mend... kettles... zzz."],
  shop: {
    name: "Hick's Barrow",
    kinds: ["general"],
    say: [{ if: { opinion: 30 }, text: "For a friend of the road, the good stuff, and a fair price for your rubbish." }, "Pots mended, needles, knives, a ring for your sweetheart. And I'll take whatever you're carrying that you'd rather not: cheap, mind."],
    sells: [{ item: "linen_bandage" }, { item: "skinning_knife" }, { item: "fishing_rod" }, { item: "arrows" }, { item: "knotwork_ring" }, { item: "bone_charm" }, { item: "antidote" }, { item: "loaf_of_bread" }, { item: "dried_meat" }, { item: "leather_gloves", opinion: 15 },
      // More of the trade (data/gear.ts; scrolls, data/spells.ts), the best for friends.
      { item: "belt_knife" }, { item: "hares_foot_charm" },
      // Maps of the country about (data/charts.ts).
      { item: "map_vale" }, { item: "map_wend" }, { item: "map_fen" }, { item: "map_gullhaven" }, { item: "map_hillcrest" }],
    buysKinds: ["any"],
    brought: true,
  },
  gifts: { love: ["loaded_trencher", "knotwork_ring"], like: ["@trinkets", "@drink"], dislike: ["@flowers"], hint: "shiny things; he can't help it. A loaded trencher on the road." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "I don't deal with your sort. And that's saying something." },
      first: { say: "Hick the tinker! Pots mended, wares sold, rubbish bought. I go round the island like the sun: Millbrook, Ashford, Gullhaven, the Holly Bush, Hillcrest, and round again. Find me anywhere, sooner or later.", options: [{ text: "Show me your barrow. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: {
        say: [{ if: { at: "road" }, text: "On the road! Walk with me a bit; the barrow opens anywhere for a paying customer." }, { if: { at: "inn" }, text: "Off my feet for the night, but the barrow's never shut to a buyer." }, "What'll it be?"],
        options: [
          { text: "Show me your barrow. (Trade)", shop: true },
          { text: "Where are you going next?", goto: "round" },
          { text: "What news from the road?", goto: "news" },
          { text: "Do you ever see miners?", goto: "miners" },
          { text: "Farewell." },
        ],
      },
      round: { say: "Millbrook, then Ashford, two days at Gullhaven, back to Ashford, a night at the Holly Bush, a day at Hillcrest, Ashford again, then Millbrook. Eight days round, and every inn keeps a bed for me.", options: [{ text: "Something else.", goto: "hub" }] },
      miners: {
        say: "Not since the old mine shut! But I pick up what I trip on. Some ground's poor and some's rich, and it goes by the patch: if one boulder's been good to you, try its neighbours, and if three have been mean, walk on a bit. And the Greyfells for copper and iron, the Greyspine for silver. Nobody goes up the Crowns for gold twice.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      news: {
        say: [
          { if: { world: "pass_open" }, text: "The Pass is open, they're saying in Hillcrest! I might take the barrow to Aldermouth. They say Herlewin there sells southern pepper for its weight in silver, and I'd buy." },
          { if: { world: ["saltwood_webs_cleared", "hill_road_cleared"] }, text: "Ulf's boy in Gullhaven is sleeping again; the spiders in the Saltwood are dead. And the Hill Road's clear of brigands. I've had to find new things to be frightened of." },
          { if: { world: "saltwood_webs_cleared" }, text: "Ulf's boy in Gullhaven is sleeping again; the spiders in the Saltwood are dead. And brigands still on the Hill Road, if you're going north." },
          { if: { world: "hill_road_cleared" }, text: "The Hill Road's clear of brigands, and I walk it whistling. The Pass to Aldermouth's still shut, mind, with a troll at the bridge. Gilbert in Millbrook would tell you different. Gilbert's a liar." },
          { if: { any: [{ world: "fold_wolves_killed" }, { world: "coast_goblins_killed" }] }, text: "Brigands on the Hill Road. And the Pass to Aldermouth shut a year, with a troll at the bridge. Gilbert in Millbrook would tell you different. Gilbert's a liar." },
          "Brigands on the Hill Road; wolves in the Wend valley; goblins on the Gullhaven coast. And the Pass to Aldermouth shut a year, with a troll at the bridge. Gilbert in Millbrook would tell you different. Gilbert's a liar.",
        ],
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
