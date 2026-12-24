// Gilbert, a pedlar passing through, lodging at the Millbrook Arms (sleeps in the chambers
// upstairs). Breakfasts at his table in the Arms, lays out his pack in the square from nine to
// five, and is back at his table of an evening (int_hall). Sells odds and
// ends from his pack (a little of everything, dear), buys anything at all (cheaply), and asks
// you to carry a parcel to Osric the smith (the quest "parcel"). Keeps his best piece for
// friends. Has sold herbs to apothecaries all his life: pays better than his usual for the rare
// plant goods, and teaches what they want to friends who know their plants already (Foraging
// up to level 15). Sells brewing recipes (recipes.ts) and, for a copper or two, what the
// apothecaries say of saps, of what is picked by night, and of purple flowers (brewing hints).

import type { PersonDef } from "../../talk";
import { buys, lessons } from "../trade";
import { PAYS } from "../../data/market";

/** Rare plant goods an apothecary in the south pays well for (forage.ts). */
const SIMPLES = [
  "hemlock_root", "four_leaf_clover", "foxglove_leaf", "poppy_milk", "dewmoss", "ghostlight_cap", "fly_agaric_cap", "fern_seed",
  "winter_berry_root", "white_heather_sprig", "flame_maple_sap", "elder_mothers_bark", "witchwood_twig", "tinder_fungus", "hags_taper_spike",
  "blessed_thistle_seed", "yew_berries", "water_lily_root", "willow_bark", "slippery_elm_bark",
];

export const gilbert: PersonDef = {
  name: "Gilbert",
  title: "pedlar",
  opinion: 5,
  ties: [{ who: "maud", is: "landlady" }, { who: "osric", is: "customer" }, { who: "hick", is: "a rival pedlar (the tinker)" }, { who: "thurstan", is: "trades with him (in Ashford)" }, { who: "elfric", is: "buys his simples (in Ashford)" }, { who: "herlewin", is: "sells him pepper, when the Pass is open (in Aldermouth)" }, { who: "wulfstan", is: "argues about the toll (in Ashford)" }],
  looks: { kind: "farmer", variant: "base" },
  day: [
    { from: 7, at: "int_hall/gilbert_table", doing: "arms", sit: true, acts: ["talk"] },
    { from: 9, at: "vale_03/market", wander: 0.8, acts: ["talk"] },
    { from: 17, at: "int_hall/gilbert_table", doing: "arms", sit: true, acts: ["talk"] },
    { from: 22, at: "int_hall_chambers/gilbert_bed", sleep: true },
  ],
  asleep: ["Lovely... lovely price... zzz.", "Not the pack! ...Oh. Zzz."],
  shop: {
    name: "Gilbert's Pack",
    kinds: ["general", "potions", "scrolls", "herbs"],
    say: [
      { if: { quest: ["parcel", "done"] }, text: "For you, friend's prices, and the piece I keep at the bottom." },
      { if: { below: 0 }, text: "Prices are prices. Don't touch what you can't pay for." },
      "Knives, bows, good leather, a potion or two, a scroll of words from a scholar who needed the coin. Everything a traveller needs and several things they don't. And I'll take anything off your hands, for a price.",
    ],
    sells: [
      { item: "rondel_dagger" },
      { item: "hunting_bow" },
      { item: "arrows" },
      // Maps of the country about (data/charts.ts).
      { item: "map_vale" }, { item: "map_wend" },
      { item: "leather_helm" },
      { item: "leather_bracers" },
      { item: "healing_potion" },
      { item: "antidote" },
      { item: "linen_bandage" },
      { item: "wand_of_wayfaring", opinion: 25 },
      { item: "wedge_of_cheese" },
      // A hedge-wizard's leavings: wands and staffs that shoot their spell until spent.
      { item: "wand_of_missiles" },
      { item: "wand_of_frost" },
      { item: "apprentices_staff" },
      { item: "staff_of_embers", if: { any: [{ opinion: 20 }, { quest: ["parcel", "done"] }] } },
      // Scrolls bought off a wandering scholar who needed the coin more than the words.
      { item: "scroll_magic_missile" },
      { item: "scroll_spark" },
      { item: "scroll_frost_shard" },
      { item: "scroll_will_o_wisp" },
      { item: "scroll_mend" },
      { item: "scroll_soothe_beast" },
      { item: "scroll_firebolt" },
      { item: "scroll_binding" },
      { item: "scroll_thunderclap", if: { any: [{ opinion: 20 }, { quest: ["parcel", "done"] }] } },
      // The piece at the bottom of the pack: for friends, or the carrier who proved honest.
      { item: "woodsmans_shield", if: { any: [{ opinion: 35 }, { quest: ["parcel", "done"] }] } },
      // More of the trade (data/gear.ts; scrolls, data/spells.ts), the best for friends.
      { item: "hazel_wand" }, { item: "wand_of_sparks" }, { item: "staff_of_sparks" }, { item: "pilgrims_staff" },
      { item: "copper_band" }, { item: "hares_foot_charm" }, { item: "pilgrims_token" }, { item: "pilgrims_sandals" },
      { item: "glowstone_pendant", opinion: 10 }, { item: "glass_dagger", opinion: 10 }, { item: "vipers_fang", opinion: 10 },
      { item: "ember_knife", opinion: 15 }, { item: "icicle_dirk", opinion: 15 }, { item: "quickhand_gloves", opinion: 20 },
      { item: "dagger_of_speed", opinion: 25 }, { item: "shadow_ring", opinion: 30 }, { item: "scroll_kindle_blade" },
      { item: "scroll_chill" }, { item: "scroll_wolfs_stride" }, { item: "scroll_repulse" }, { item: "scroll_arcane_ward" },
      { item: "scroll_soothe_wounds" }, { item: "scroll_grey_hound", opinion: 10 },
    ],
    // A pedlar takes anything, and pays like one; but rare simples sell in the south.
    buys: buys(SIMPLES, PAYS.side),
    buysKinds: ["any"],
    brought: true,
  },
  gifts: {
    love: ["loaded_trencher", "@trinkets", "spider_silk", "otter_pelt", "prime_otter_pelt"],
    like: ["@any"],
    say: {
      love: "{item}! Oh, that'll fetch a pretty penny in the south. You're a friend, a true friend.",
      like: "{item}? Everything sells to someone. Thank you, friend.",
    },
    hint: "anything he can sell, and trinkets most of all. And a loaded trencher; he eats on the road.",
  },
  talk: {
    start: [
      { if: { below: -40 }, goto: "cold" },
      { if: { met: false }, goto: "first" },
      { goto: "hub" },
    ],
    nodes: {
      cold: { say: "No, no. Not you. I've a living to keep and a throat I'm fond of." },
      first: {
        say: "A customer! I can always tell. Gilbert, pedlar, of everywhere and nowhere, with a pack of wonders at prices that will make you weep. With joy, mostly.",
        options: [
          { text: "Show me these wonders.", shop: true, goto: "hub" },
          { text: "Where have you come from?", goto: "road" },
          { text: "I don't buy from pedlars.", do: { opinion: -5 }, goto: "hub" },
        ],
      },
      hick: {
        say: "Hick! A barrow-man. He goes round the island like a bad penny, every inn from here to Hillcrest, buying rubbish and selling it back. He'll tell you I'm a liar. That's how you know he's lying.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      ...lessons("bargaining", "Teach you to bargain? And who'd I have left to cheat? Ha! Very well. The first lesson is that I charge for it.", [
        { skill: "trading", to: 6, ask: "Teach me to bargain", price: 45, done: "Never say the first number. Never look at the thing you want. And when they name a price, say nothing at all, and count to ten. You'd be amazed what people will say to fill a silence." },
      ]),
      hub: {
        say: [
          { if: { armed: true }, text: "Lovely blade. Lovelier in its sheath, near my pack." },
          { if: { at: "market", hour: [9, 11] }, text: "Step up, step up! First customer of the day gets my blessing, and nothing off." },
          { if: { at: "market" }, text: "Step up! Everything a traveller needs, and the price of it is a song. A long song." },
          { if: { at: "arms", hour: [7, 9] }, text: "Mm, pottage. Pack's out in the square at nine, but for you I'll open it here." },
          { if: { quest: ["parcel", "gilbert"] }, text: "Well? Did my parcel find its way to the smith?" },
          { if: { opinion: 35 }, text: "My favourite customer! Sit, sit, I'll show you the good things." },
          { if: { met: true }, text: "Back again. You can't keep away from a bargain." },
          "Something catch your eye?",
        ],
        options: [
          { text: "Osric has his parcel.", if: { quest: ["parcel", "gilbert"] }, goto: "parcel_done" },
          { text: "Show me your pack. (Trade)", shop: true },
          { text: "Any work going?", if: { noQuest: "parcel" }, goto: "parcel" },
          { text: "Where have you come from?", goto: "road" },
          { text: "You've been down the coast. Any good fishing?", goto: "fishing" },
          { text: "Do you deal in herbs?", goto: "simples" },
          { text: "How do you get such good prices?", if: { skillUnder: ["trading", 6] }, goto: "bargaining" },
          { text: "Do you know anything of brewing?", goto: "brewing" },
          { text: "Do you know Hick the tinker?", goto: "hick" },
          { text: "Farewell." },
        ],
      },
      fishing: {
        say: "The coast? Oh, they eat nothing but fish down there. Go south to Gullhaven, on the coast. Flounder in the mud where a river comes out into the sea, at any hour, and smelt there at dusk that smell of cucumbers. Mackerel off the shingle by the cartload by day, sea bass in the surf at dawn and dusk for anyone who can land one, and grey mullet nosing round the harbour by day, too shy to bite. They'd sell for a good price inland, too. Hint, hint.",
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      simples: {
        say: [
          { if: { skill: ["foraging", 15] }, text: "You know more than the apothecaries now, friend. Bring me the rare things and I'll pay a rare price. Within reason." },
          { if: { skillUnder: ["foraging", 8] }, text: "Herbs! Simples, the apothecaries call them. I've sold them from here to the sea. The rare ones, mind, not your dock leaves. Learn your weeds and your dye plants first, and then we'll talk." },
          { if: { any: [{ opinion: 20 }, { quest: ["parcel", "done"] }] }, text: "Simples, the apothecaries call them. Where the rare ones grow, which hour to cut them, how to keep them so they sell: I'll tell you what I know, for eighty copper. A bargain. It cost me forty years." },
          "Simples, the apothecaries call them. What they pay for, where it grows, which hour to cut it... that's a pedlar's living, friend. I don't give my living away to strangers.",
        ],
        options: [
          {
            text: "Teach me.",
            if: { skill: ["foraging", 8], skillUnder: ["foraging", 15], coins: 80, any: [{ opinion: 20 }, { quest: ["parcel", "done"] }] },
            do: { coins: -80, boost: ["foraging", 15], opinion: 3 },
            goto: "lesson_simples",
          },
          { text: "Something else.", goto: "hub" },
        ],
      },
      lesson_simples: {
        say: "Poppy milk you cut at evening and scrape at dawn. Dewmoss before the sun's on it. The ghostlight caps glow by night in the toadstool rings, and fern seed falls only in the dead hours, if it falls at all. Hemlock grows among the cow parsley: look for the purple blotch on the stem, and wear gloves. A holly old enough has a white root under it that's cold in summer. And once in a long while a maple goes red as fire out of season. Its sap is worth more than my pack.",
        options: [{ text: "Thank you, Gilbert.", do: { opinion: 2 }, goto: "hub" }],
      },
      brewing: {
        say: [
          { if: { any: [{ opinion: 20 }, { quest: ["parcel", "done"] }] }, text: "Brewing! The apothecaries' art. I've watched enough of them at it, and bought enough of their scraps. For you, friend, I'll part with a recipe or two, and cheap." },
          "Brewing! The apothecaries' art. Every potion has its recipe: a thing of this sort and that colour, or this very herb and no other. Which things... well. I have a few recipes, written on scraps. They cost what they cost.",
        ],
        options: [
          { text: "What do the apothecaries say?", if: { coins: 15 }, do: { coins: -15 }, goto: "hints" },
          { text: "A recipe for a Potion of Vigour.", if: { coins: 20, recipe: ["potion_vigour", false] }, do: { coins: -20, recipe: "potion_vigour" }, goto: "sold" },
          { text: "A recipe for a Potion of Embers.", if: { coins: 40, recipe: ["potion_embers", false] }, do: { coins: -40, recipe: "potion_embers" }, goto: "sold" },
          { text: "A recipe for a Potion of Rime.", if: { coins: 40, recipe: ["potion_rime", false] }, do: { coins: -40, recipe: "potion_rime" }, goto: "sold" },
          {
            text: "A recipe for a Potion of Clear Mind.",
            if: { coins: 60, recipe: ["potion_clear_mind", false], any: [{ opinion: 20 }, { quest: ["parcel", "done"] }] },
            do: { coins: -60, recipe: "potion_clear_mind" }, goto: "sold",
          },
          { text: "Something else.", goto: "hub" },
        ],
      },
      hints: {
        say: "What the apothecaries say, and they say it in Latin to make it dearer: saps and resins burn, and a sap in the pot keeps a brew working long after. For a clear head, take what is picked by night. And purple petals and flowers widen the mind. There's a great deal more, and they keep it to themselves. Ask the folk who cook and dye and hunt; they know more than they think.",
        do: { lore: ["saps_burn", "night_mind", "purple_mind"] },
        options: [{ text: "Something else about brewing.", goto: "brewing" }, { text: "Something else.", goto: "hub" }],
      },
      sold: {
        say: "There, on a scrap: what goes in, and how much. Follow it to the letter and it'll come out right. Mostly. Don't blame me if it doesn't.",
        options: [{ text: "Something else about brewing.", goto: "brewing" }, { text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      road: {
        say: [
          { if: { world: "wolves_thinned" }, text: "Up through the Pines, and quiet for once. They say someone's been at the wolves. Was that you?" },
          "Up from the south, through the Pines. Goblins on the hill, wolves in the trees, and the bridge at Ashford wants a toll. A pedlar's life.",
        ],
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      parcel: {
        say: "Work? Hm. As it happens, I've a parcel for Osric the smith, and my feet won't carry me past that barn twice in a day. Take it to him, and he'll see you right; then come and tell me it got there.",
        options: [
          { text: "I'll take it.", do: { give: "pedlars_parcel", quest: ["parcel", "osric"], opinion: 3 }, goto: "parcel_yes" },
          { text: "Carry your own parcels.", goto: "hub" },
        ],
      },
      parcel_yes: {
        say: "Don't open it, don't drop it, and don't sell it to the first fellow who asks. That last is mostly a joke.",
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      parcel_done: {
        say: "Whole? Unopened? An honest carrier, in this day and age! You've earned a friend's price, and you'll have it from now on. And here, for the walk.",
        do: { quest: ["parcel", "done"], coins: 20, opinion: 25, xp: 20 },
        options: [{ text: "Show me your pack, then.", shop: true, goto: "hub" }, { text: "Farewell." }],
      },
    },
  },
};
