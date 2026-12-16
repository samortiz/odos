// Wigmund, keeper of the Holly Bush (int_holly_bush), the wayside inn on the Hill Road by Hollin
// Wood, a day's cart from Ashford and from Hillcrest. Wife Aediva cooks; their boy Tibbe serves.
// He keeps the bar from noon and all night, and sleeps the morning while Aediva minds the house.
// Carters, drovers and pedlars sleep here; he rents out the spare bed.

import { INNS } from "../../data/hirelings";
import type { PersonDef } from "../../talk";
import type { Ware } from "../../market";
import { innNodes, innOptions, type InnTerms } from "../inn";
import { buys, DISH_IDS } from "../trade";

export const INN: InnTerms = {
  at: "bar", ale: 1, supper: 9, bed: INNS.holly_bush.bed,
  lodgers: {
    some: "Everyone stops at the Bush, there's nowhere else to.",
    none: "Nobody but you. It's a long road, and it's empty some nights.",
  },
  say: {
    ale: [{ if: { talks: 4 }, text: "The usual for the road. You're a regular now." }, "Holly Bush ale. Brewed here, in the back, from Hillcrest barley."],
    supper: [{ if: { opinion: 30 }, text: "Aediva's rabbit pie, the big one. On the house's best plate." }, "Rabbit pie and a hunk of bread. Road food; good road food."],
    bed: [{ if: { opinion: 40 }, text: "The bed by the window, no charge. You keep the road safe for my custom." }, "Three coppers, and the bed by the window's yours whenever the road brings you by. Mind Dudda's snoring; he's in the next."],
    let: ["Up the stair in the corner, by the window. Bar your shutter: there's wolves in the wood."],
    abed: ["By the window, up the stair. Yours, paid for."],
  },
};

/** What the Bush sells for the road, from him or (while he sleeps) from Aediva. */
export const LARDER: Ware[] = [{ item: "jug_of_ale", price: 1 }, { item: "jug_of_cider", price: 2 }, { item: "loaf_of_bread", price: 2 }, { item: "wedge_of_cheese", price: 3 }, { item: "mutton_pie", price: 10 }, { item: "dried_meat", price: 8 }];

export const wigmund: PersonDef = {
  name: "Wigmund",
  title: "keeper of the Holly Bush",
  ties: [{ who: "aediva", is: "wife" }, { who: "tibbe", is: "son" }, { who: "leofric", is: "buys his ale (the Ford House, in Ashford)" }, { who: "swithun", is: "a fellow innkeeper (the Shepherd's Rest, in Hillcrest)" }, { who: "wybert", is: "drinks here on his rides" }, { who: "dudda", is: "his best customer" }],
  looks: { kind: "farmer", variant: "sanguine_black" },
  day: [{ from: 5, at: "int_holly_bush_chambers/wigmund_bed", sleep: true }, { from: 12, at: "int_holly_bush/bar", wander: 0.8, acts: ["work", "talk"] }],
  lets: "int_holly_bush_chambers/spare_bed",
  asleep: ["...a cart in the yard... who's that...", "...up all night with the house... ask Aediva..."],
  shop: {
    name: "The Holly Bush", kinds: ["inn"],
    say: ["Bread, cheese, a pie for the road, ale in a skin."],
    sells: LARDER,
    buys: buys(DISH_IDS, 0.7),
  },
  gifts: { love: ["flask_of_mead"], like: ["@drink", "@food"], dislike: ["@hides"], hint: "mead; he can't brew it." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Sleep in the wood, then." },
      first: { say: "Come in, come in, out of the wood! The Holly Bush: Wigmund. Ale, a pie, a bed; it's a long road either way, to Ashford or to Hillcrest.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: {
        say: [{ if: { hour: [0, 5] }, text: "Still up? So am I. Somebody's always on the road. There's a fire, and a bed if you want it." }, { if: { hour: [18, 23] }, text: "Busy tonight. Find a stool." }, "What'll it be?"],
        options: [...innOptions(INN), { text: "Who comes by?", goto: "road" }, { text: "Farewell." }],
      },
      ...innNodes(INN),
      road: { say: "Dudda with the wool cart, twice a week each way. Hick the tinker, with his pots. Old Elgiva of Hillcrest, riding with Dudda to see her daughter in Ashford. Wybert the forester, for his dinner. And brigands, on the Hill Road, when they're feeling bold: they never come in. I've a big dog.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
