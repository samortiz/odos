// Leofric, innkeeper of the Ford House on Ashford's square (int_ash_inn). Keeps the bar from
// seven till near midnight, with a turn in the yard after his dinner to see the carts in. His
// wife Edith keeps the cooking fire, their daughter Wenna serves, and keeps
// the bar while he sleeps. Rents out the spare bed in the
// chambers (innOptions, innNodes in ../inn.ts). Knows everyone who crosses the
// ford, and most of what they carried.

import { INNS } from "../../data/hirelings";
import type { PersonDef } from "../../talk";
import { innNodes, innOptions, type InnTerms } from "../inn";
import { buys, DISH_IDS } from "../trade";
import { PAYS } from "../../data/market";

export const INN: InnTerms = {
  at: "bar", ale: 1, supper: 9, bed: INNS.ashford.bed,
  lodgers: {
    some: "People on their way somewhere, mostly, and short of what it costs to get there.",
    none: "Not a soul. They were here, and then they'd work, or they'd had enough of my ale. Try me tomorrow.",
  },
  say: {
    ale: [
      { if: { talks: 4 }, text: "Your usual. You'll be wanting a stool with your name on it next." },
      "Ford House ale, brewed in the yard. Mind the head on it; it's half the charm.",
    ],
    supper: [
      { if: { opinion: 30 }, text: "Edith's put an extra slice of the pie on that. Don't let Ealdred see, he'll want one." },
      "Mutton and barley, a heel of bread, and Edith's pickle. Eat it by the fire.",
    ],
    bed: [
      { if: { opinion: 40 }, text: "For you, the bed by the window upstairs, and no charge. You've been good to this house." },
      "Four coppers, and the bed by the window upstairs is yours whenever you cross the ford. Clean straw, a blanket, and you're out by noon. The other beds are ours.",
    ],
    let: ["It's yours, any night you're by. Up the stair in the corner, the one by the window. The door's never barred: Wenna sits up when I don't."],
    abed: ["The one by the window, up the stair. Paid for, and kept for you."],
  },
};

export const leofric: PersonDef = {
  name: "Leofric",
  title: "innkeeper of the Ford House",
  ties: [{ who: "edith", is: "wife" }, { who: "wenna", is: "daughter" }, { who: "ealdred", is: "friend, and the mayor" },
    { who: "maud", is: "a rival innkeeper, in Millbrook (friendly)" }, { who: "swithun", is: "cousin (keeps the Shepherd's Rest, in Hillcrest)" }],
  looks: { kind: "townsman", variant: "sanguine_black" },
  day: [
    { from: 6, at: "int_ash_inn/bar", wander: 0.8, acts: ["work", "talk"] },
    { from: 13, at: "ashford/inn_yard", doing: "yard", wander: 2, acts: ["work"] },
    { from: 14, at: "int_ash_inn/bar", wander: 0.8, acts: ["work", "talk"] },
    { from: 23, at: "int_ash_inn_chambers/leofric_bed", sleep: true },
  ],
  lets: "int_ash_inn_chambers/spare_bed",
  asleep: ["Last orders... last...", "Wenna's at the bar... ask Wenna..."],
  shop: {
    name: "The Ford House",
    kinds: ["inn"],
    say: [{ if: { opinion: 30 }, text: "Take what you need. I'll put it on your slate, and forget the slate." }, "Bread, cheese, a pie for the road, something to drink. Travellers' fare."],
    sells: [{ item: "jug_of_ale" }, { item: "jug_of_cider" }, { item: "flask_of_mead" }, { item: "loaf_of_bread" },
      { item: "wedge_of_cheese" }, { item: "mutton_pie" }, { item: "dried_meat" }],
    buys: buys(["brown_trout", "eel", "pike", "bream", "tench", "mutton", "pork", "venison", "dressed_fowl"], PAYS.side).concat(buys(DISH_IDS)),
  },
  gifts: {
    love: ["flask_of_mead", "salmon"],
    like: ["@drink", "@fish", "@food"],
    dislike: ["@hides", "@trophies"],
    say: { love: "{item}! That's going behind the bar for my own cup. Thank you.", dislike: "Not in the taproom, if you please. It puts folk off their ale." },
    hint: "a good mead, or a fat salmon. Nothing that smells of the slaughterhouse in his taproom.",
  },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "There's no room at the Ford House. There's no room for you anywhere in Ashford, if I have my way." },
      first: {
        say: [
          { if: { at: "yard" }, text: "Mind the cart, it's loaded. Leofric; I keep the Ford House, the inn on the square. You'll find me behind the bar most hours God sends." },
          "Come in, come in, the door sticks. Leofric, and this is the Ford House: ale, supper, a bed. Everyone who crosses the ford comes through that door sooner or later.",
        ],
        options: [{ text: "What news on the roads?", goto: "roads" }, { text: "Good to meet you, Leofric.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: {
        say: [
          { if: { at: "yard" }, text: "Just seeing Oswy's cart in. What can I do for you?" },
          { if: { hour: [19, 23], opinion: 20 }, text: "Busy night! Squeeze in by the fire, there's room if Dunstan moves his feet." },
          { if: { opinion: 40 }, text: "My best customer! What'll it be?" },
          { if: { met: true }, text: "Back again. What'll it be?" },
          "What'll it be?",
        ],
        options: [
          ...innOptions(INN),
          { text: "What news on the roads?", goto: "roads" },
          { text: "Who are the folk in here?", goto: "folk" },
          { text: "Does any house here stand empty?", if: { owns: ["ash_lodge", false] }, goto: "empty" },
          { text: "Is there work in Ashford?", goto: "work" },
          { text: "Farewell." },
        ],
      },
      ...innNodes(INN),
      empty: { say: "The masons' lodge, at the end of Ford Lane. Brand's crew slept there while they did the bridge, and drank here, God bless them. He'd let it go to the right buyer. Ask him; he's in of an evening.", options: [{ text: "Something else.", goto: "hub" }] },
      roads: {
        say: [
          { if: { world: "pass_open", notWorld: "toll_road_clear" }, text: "The Old Road west through the Pines is bad: brigands, and the carts come in short. North, the Hill Road's quiet as far as the fen, then nobody knows. But the Pass is open! I never thought I'd pour ale for an Aldermouth carter again." },
          { if: { world: "pass_open" }, text: "Quieter on the Old Road since you dealt with those brigands. The Hill Road north's as it was. And the Pass is open, over the mountains to Aldermouth, though I'd still go armed." },
          { if: { notWorld: "toll_road_clear" }, text: "The Old Road west through the Pines is bad: brigands, and the carts come in short. North, the Hill Road's quiet as far as the fen, then nobody knows. And nobody goes over the Pass to Aldermouth now, not without an escort and a priest." },
          "Quieter on the Old Road since you dealt with those brigands. The Hill Road north's as it was. The Pass, over the mountains to Aldermouth, is still no road for anyone who wants to grow old.",
        ],
        options: [{ text: "The Pass?", goto: "pass" }, { text: "Something else.", goto: "hub" }],
      },
      pass: {
        say: [{ if: { world: "pass_open" }, text: "The Pass climbs out of the Greyfells past the Wend spring and over the Greyspine to the North Road, by the bridge over the Alder River. The troll's dead and the goblins are broken, they say, and the carts are going over. It's still the mountains, mind. Don't sleep out." }, "The Pass climbs out of the Greyfells past the Wend spring and over the Greyspine to the North Road. Wolves at the spring, goblins on the top, and they say a troll on the bridge where it crosses the Alder River. Merchants for Aldermouth go round by sea now, from Gullhaven, when they go at all."],
        options: [{ text: "Something else.", goto: "hub" }],
      },
      folk: {
        say: "Ealdred the mayor, at the long table most nights, and his wife Aldith when she can drag him home. The smiths, Godwin and Sigeric, who'll argue over whose work saved more lives. Hamo the butcher. Dunstan by the fire, who was a soldier and wants you to know it. And Oswy the carter, who's been to Millbrook and back more times than he's had hot dinners.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      work: {
        say: "Ealdred's always got something that wants doing; ask at the moot hall. Wulfstan at the bridge has been cursing brigands all month. Cola's losing sheep. And Elfric the apothecary pays for odd things, if you don't ask what for.",
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
    },
  },
};
