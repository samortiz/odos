// Gervase, banker of Aldermouth (int_ald_bank): changes money, lends to merchants, and buys gems,
// gold and rare things at better than any shop. Holds the debts of half the island's merchants
// (Thurstan of Ashford, Rowena of Hillcrest, Godfrey of Gullhaven). Would pay a fortune for the
// dwarf-king's crown from the dragon's hoard. His clerk Simon keeps the ledgers.

import type { PersonDef } from "../../talk";
import { buys } from "../trade";

export const gervase: PersonDef = {
  name: "Gervase",
  title: "banker",
  ties: [{ who: "simon", is: "his clerk" }, { who: "thurstan", is: "lends to him (the store in Ashford)" }, { who: "rowena", is: "lends to her (the store in Hillcrest)" },
    { who: "godfrey", is: "lends to him (the chandler in Gullhaven)" }, { who: "aethelstan", is: "lends to the city" }],
  looks: { kind: "village_elder", variant: "murrey_white" },
  day: [
    { from: 7, at: "int_ald_bank/home", doing: "home", wander: 1 },
    { from: 8, at: "int_ald_bank/counter", doing: "bank", wander: 0.5, acts: ["talk"] },
    { from: 12, at: "int_ald_bank/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_bank/counter", doing: "bank", wander: 0.5, acts: ["talk"] },
    { from: 19, at: "int_ald_inn/long_table_b", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_ald_bank_upper/gervase_bed", sleep: true },
  ],
  asleep: ["...four per centum... five..."],
  shop: {
    name: "Gervase's Bank",
    kinds: ["bank"],
    say: [{ if: { has: "hoard_crown" }, text: "Is that... the crown of the Greyfells? Name your price. Within reason. Within very generous reason." }, "Gems, gold, rare things: I pay better than any shop on the island. And I've a ring or two, if you're courting."],
    sells: [{ item: "knotwork_ring" }, { item: "bone_charm" }, { item: "chieftains_torc", opinion: 20 }],
    buys: buys(["ruby", "emerald", "gold_chalice", "hoard_crown", "chieftains_torc", "rune_stone", "dragon_scale", "wyvern_scale", "dragons_heart", "knotwork_ring"], 0.85),
  },
  gifts: { love: ["ruby", "emerald", "gold_chalice"], like: ["@trinkets"], dislike: ["@fish", "@hides"], hint: "gems and gold, naturally." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "The bank does no business with you." },
      first: { say: "Gervase, banker. I change money, lend to merchants, keep coin safe for those who'd rather not carry it, and buy what's rare. If you've found treasure on your travels, you'll get more for it here than anywhere on the island.", options: [{ text: "Let's do business. (Trade)", shop: true }, { text: "Keep my coin safe? How?", goto: "account" }, { text: "Good to meet you.", do: { opinion: 2 }, goto: "hub" }] },
      hub: {
        say: [{ if: { at: "inn" }, text: "Off the bench. But the ledger comes with me." }, "What can the bank do for you?"],
        options: [{ text: "Let's do business. (Trade)", shop: true }, { text: "My account. (Bank)", if: { at: "bank" }, bank: true }, { text: "Keep my coin safe? How?", goto: "account" }, { text: "Who owes you money?", goto: "debts" }, { text: "What would you pay most for?", goto: "crown" }, { text: "Farewell." }],
      },
      account: {
        say: [
          { if: { at: "bank" }, text: "Pay it in at this counter and it goes in the ledger under your name. A purse can be cut, or lost on a body in a ditch; a ledger can't. Draw it out here, or with my correspondents: Thurstan in Ashford, Rowena in Hillcrest, Godfrey in Gullhaven, and the mayor in Millbrook keeps a key to the bank's strongbox there. No fee. I make my money lending it out while you're not looking." },
          "At the bank's counter, not at the supper table. Pay coin in there and it goes in the ledger under your name; draw it out there, or with my correspondents in Ashford, Hillcrest, Gullhaven and Millbrook. A purse can be cut. A ledger can't.",
        ],
        options: [{ text: "My account. (Bank)", if: { at: "bank" }, bank: true }, { text: "Something else.", goto: "hub" }],
      },
      debts: { say: "Discretion is the banker's whole art. ...Thurstan of Ashford, a little. Rowena of Hillcrest, more since the brigands took her carts. Godfrey of Gullhaven, who always pays. And the city itself, which never does. Aethelstan swears the Pass will open and the tolls repay me.", options: [{ text: "Something else.", goto: "hub" }] },
      crown: { say: "The dwarf-king's crown of the Greyfells. It went into a dragon's hoard three hundred years ago, the chroniclers say, under the Greyspine. If anyone ever brings it out, I'll pay them more than this bank is worth to say I held it.", do: { tastes: { love: ["gold_chalice"] } }, options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
