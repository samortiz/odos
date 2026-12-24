// Oswy, the carter (int_ash_carter), who carries goods between Ashford and Millbrook: loads in
// the Ford House yard at dawn, is in Millbrook square by midday, back by evening. Brings Thurstan
// his stock and Maud her barley. Knows both towns' news. Carts
// beds, furnaces, anvils and the like to the player's buildings, and sets them up.

import type { PersonDef } from "../../talk";
import { WORK_OPTIONS, works } from "../works";

export const oswy: PersonDef = {
  name: "Oswy",
  title: "carter",
  ties: [{ who: "thurstan", is: "carts his goods" }, { who: "maud", is: "brings her barley (in Millbrook)" }, { who: "wulfstan", is: "pays him toll every day, and complains" }],
  looks: { kind: "labourer", variant: "tawny_black" },
  day: [
    { from: 5, at: "ashford/inn_yard", doing: "loading", wander: 2, acts: ["work"] },
    { from: 8, at: "vale_03/market", doing: "millbrook", wander: 3, acts: ["work", "talk"] },
    { from: 15, at: "ashford/inn_yard", doing: "loading", wander: 2, acts: ["work"] },
    { from: 18, at: "int_ash_inn/bar_b", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_ash_carter/oswy_bed", sleep: true },
  ],
  asleep: ["...gee up... gee up, you..."],
  gifts: { love: ["sweet_porridge", "riding_boots"], like: ["@drink", "@food"], dislike: ["@herbs"], hint: "good boots for a man who walks beside his cart, drink, and sweet porridge." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Not riding in my cart, you're not." },
      first: {
        say: [
          { if: { at: "millbrook" }, text: "From Ashford, me, if you're wondering. Oswy, carter. Ashford to Millbrook and back, every day the road's dry. Thurstan's stock, Maud's barley, letters if you pay." },
          "Oswy, carter. Millbrook and back, every day. If it's heavy and it's going that way, I'll carry it, for a fair price.",
        ],
        options: [{ text: "What news from the road?", goto: "road" }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { at: "loading" }, text: "Help me with this barrel or stand clear." }, { if: { at: "inn" }, text: "My feet! Every step of the Old Road, twice." }, "What is it?"],
        options: [{ text: "What news from the road?", goto: "road" }, { text: "And the Hill Road?", goto: "hill_road" }, { text: "What's Millbrook like?", goto: "millbrook" }, ...WORK_OPTIONS, { text: "Farewell." }],
      },
      ...works("oswy", {
        none: "If it's heavy, I'll carry it. Beds, benches, furnaces, an anvil once, and never let me talk about the anvil. Carry it where, though? You've no house. Get one, and I'll fill it.",
        which: "I know a man for most things, and I've the cart. Which door am I backing up to?",
        what: "What am I loading?",
        bed: "A bed's no weight at all. It'll be there in {days:bed}. I'll put it up as well, there's only the four pegs.",
        fixture: "That'll have the axle groaning. Give me {days:fixture}, and I'll set it up while I'm there. If there's nowhere to stand it I'll leave it in your store, and you can shout at me when I'm back.",
      }),
      hill_road: {  // the cave in eastwold_south (int_root_cave)
        say: "I don't carry on it, not past the first trees. There's goblins living under the roots: the cave in the south of the Eastwold, north-east of here, a bowshot off the road. You can smell their cooking. My own barley, some of it, by the smell. If you go in and find a sack with a red stitch, that's mine, and you can keep it.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      road: {
        say: [
          { if: { world: "toll_road_clear" }, text: "Clear, for once! No brigands in the Pines since someone saw to them. I get to Millbrook with my whole load now." },
          "Brigands in the Pines, off the Old Road. They had a barrel of Maud's barley off me last week, and laughed. Wulfstan still wanted his toll.",
        ],
        options: [{ text: "Something else.", goto: "hub" }],
      },
      millbrook: {
        say: "Quiet. Sheep, pigs, the Arms. Maud's a fine woman, and her ale's better than Leofric's, but don't tell him I said so. Bram's always got a complaint, Aldous has always got a story. Safe, mostly, since they cleared the cave.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
