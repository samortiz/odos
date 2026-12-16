// Swithun, innkeeper of the Shepherd's Rest on Hillcrest square (int_hill_inn): the drovers'
// inn at the end of the Hill Road. Leofric of the Ford House in Ashford is his cousin. Wife
// Elfleda keeps the cooking fire, son Alric serves, and keeps the bar all night; rents out the spare bed.

import { INNS } from "../../data/hirelings";
import type { PersonDef } from "../../talk";
import { innNodes, innOptions, type InnTerms } from "../inn";
import { buys, DISH_IDS, SEA_FISH } from "../trade";

export const INN: InnTerms = {
  at: "bar", ale: 1, supper: 9, bed: INNS.hillcrest.bed,
  lodgers: {
    some: "I hear it all from behind here.",
    none: "Only drovers, and they've work, worse luck for them. The road brings somebody most days.",
  },
  say: {
    ale: [{ if: { talks: 4 }, text: "The usual for the usual. You're nearly Hillcrest-born now." }, "Downs ale, brewed with heather. Bitter as a drover's wife."],
    supper: [{ if: { opinion: 30 }, text: "Mutton with barley and a slab of Merewyn's cheese. Elfleda's put extra on, she likes you." }, "Mutton stew. This is a sheep town; it's always mutton."],
    bed: [{ if: { opinion: 40 }, text: "The bed by the window upstairs, and put your purse away." }, "Four coppers, and the bed by the window upstairs is yours whenever you're in Hillcrest. The drovers snore, but they leave at dawn."],
    let: ["It's yours, any night you want it. Up the stair in the corner, by the window."],
    abed: ["By the window, up the stair. Yours, paid for."],
  },
};

export const swithun: PersonDef = {
  name: "Swithun",
  title: "innkeeper of the Shepherd's Rest",
  ties: [{ who: "elfleda", is: "wife" }, { who: "alric", is: "son" }, { who: "leofric", is: "cousin (keeps the Ford House, in Ashford)" }, { who: "ranulf", is: "friend" }],
  looks: { kind: "townsman", variant: "murrey_grey" },
  day: [
    { from: 7, at: "int_hill_inn/bar", wander: 0.8, acts: ["work", "talk"] },
    { from: 23, at: "int_hill_inn_chambers/swithun_bed", sleep: true },
  ],
  lets: "int_hill_inn_chambers/spare_bed",
  asleep: ["...a pint for the drovers... a pint...", "...Alric's got the bar... ask the lad..."],
  shop: {
    name: "The Shepherd's Rest",
    kinds: ["inn"],
    say: ["Bread, cheese, a mutton pie for the road, something to drink."],
    sells: [{ item: "jug_of_ale", price: 1 }, { item: "jug_of_cider", price: 2 }, { item: "flask_of_mead", price: 6 }, { item: "loaf_of_bread", price: 2 }, { item: "wedge_of_cheese", price: 3 }, { item: "mutton_pie", price: 10 }, { item: "dried_meat", price: 8 }],
    buys: buys(["mutton", "pork", "beef", "venison", "dressed_fowl", "brown_trout"], 0.6).concat(buys(SEA_FISH, 1.1), buys(["perch", "bream", "tench", "eel", "pike"], 1), buys(DISH_IDS, 0.7)),
  },
  gifts: { love: ["flask_of_mead"], like: ["@drink", "@food"], dislike: ["@hides"], hint: "mead, the good stuff." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "No room at the Rest for you." },
      first: {
        say: "Come in out of the wind. Swithun; this is the Shepherd's Rest. Drovers, shepherds, and anyone who's come up the Hill Road and lived. Ale, mutton, a bed.",
        options: [{ text: "Are you kin to Leofric of Ashford?", goto: "leofric" }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { hour: [19, 23] }, text: "Busy tonight. The drovers are in." }, { if: { opinion: 40 }, text: "There's my friend!" }, "What'll it be?"],
        options: [...innOptions(INN), { text: "What's the news?", goto: "news" }, { text: "Does any house here stand empty?", if: { owns: ["hill_woolhouse", false] }, goto: "empty" }, { text: "Is there work in Hillcrest?", goto: "work" }, { text: "Farewell." }],
      },
      ...innNodes(INN),
      empty: { say: "The wool house, top of Back Lane, past the watchtower. The town's, so it's Ranulf you'd want. He'll tell you it's a bargain. It might even be one.", options: [{ text: "Something else.", goto: "hub" }] },
      leofric: { say: "My cousin! He got the warm valley inn and I got the windy hill. He says I got the better ale. He's right. Tell him so, he'll hate it.", options: [{ text: "Something else.", goto: "hub" }] },
      news: {
        say: [
          { if: { world: "hill_road_cleared" }, text: "The Hill Road's clear of brigands, thanks to you. The carts come up whole." },
          "Brigands on the Hill Road by the fen. Wolves in Hollin Wood. Hobgoblins on the north downs. And the Crown bandits on the North Road, who killed two of the watch. Hillcrest's a fine place, if you don't leave it.",
        ],
        options: [{ text: "Something else.", goto: "hub" }],
      },
      work: { say: "Rowena at the store wants her carts protected. Wybert the forester's cursing wolves. Leofwine's losing sheep to hobgoblins. And Captain Edric at the tower would give his right arm to see the Crown bandits broken.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
