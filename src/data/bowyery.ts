// What a bowyer can make at the bench (BOWYER_FORMS): staves, bows and arrows, in the shape of what a smith can (smithing.ts), and
// what bows are strung with. Which wood and metal each takes is part of the form.

import type { Form, Stuff } from "../made";
import { C } from "./gear_makers";

export const STRINGS: Record<string, Stuff> = {
  /** Staves and arrows: nothing to choose. */
  plain: { name: "", hard: 0 },
  nettle: { name: "Nettle string", needs: { nettle_fibre: 2 }, hard: 0 },
  silk: { name: "Silk string", needs: { spider_silk: 1 }, hard: 1, pace: 0.06 },
};

const STRUNG = ["nettle", "silk"];
const PLAIN = ["plain"];

export const BOWYER_FORMS: Record<string, Form> = {
  walking_staff: { name: "Walking Staff", group: "Staves", craft: "bowyery", stuffs: PLAIN, slot: "main", weapon: "staff", attack: 7, needs: { sound_timber: 1 }, gems: 2, hard: 1,
    layer: "staff", icon: "staff", tint: "#a88a60", look: { iron: C.ash, wood: C.ash }, gemPaint: "iron", text: "A straight pole of heartwood, worn to the hand." },
  quarterstaff: { name: "Quarterstaff", group: "Staves", craft: "bowyery", stuffs: PLAIN, slot: "main", weapon: "staff", attack: 9, defense: 2, needs: { sound_timber: 2, iron_ingot: 1 }, gems: 2, hard: 6,
    layer: "staff", icon: "staff", tint: "#9f7647", look: { iron: C.steel, wood: C.hazel }, gemPaint: "iron", text: "As tall as a man, and shod at the ends." },
  iron_shod_staff: { name: "Iron-Shod Staff", group: "Staves", craft: "bowyery", stuffs: PLAIN, slot: "main", weapon: "staff", attack: 12, defense: 2, needs: { sound_timber: 2, iron_ingot: 2 }, gems: 2, hard: 14,
    layer: "staff", icon: "staff", tint: "#8c9396", look: { iron: C.dark, wood: C.brown }, gemPaint: "iron", text: "Iron at both ends and in bands down its length." },
  war_staff: { name: "War Staff", group: "Staves", craft: "bowyery", stuffs: PLAIN, slot: "main", weapon: "staff", attack: 16, defense: 2, needs: { yew_stave: 2, mithril_ingot: 1 }, gems: 2, hard: 28,
    layer: "staff", icon: "staff", tint: "#aadcee", look: { iron: C.mithril, wood: C.yew }, gemPaint: "iron", text: "Yew laid on yew and shod in mithril: light to lift, and terrible to be under." },
  short_bow: { name: "Short Bow", group: "Bows", craft: "bowyery", stuffs: STRUNG, slot: "main", weapon: "bow", attack: 5, needs: { sound_timber: 1 }, gems: 2, hard: 2,
    layer: "bow", icon: "bow", tint: "#a88a60", look: { wood: C.ash }, gemPaint: "brass", text: "Easy to draw and quick to make." },
  flatbow: { name: "Flatbow", group: "Bows", craft: "bowyery", stuffs: STRUNG, slot: "main", weapon: "bow", attack: 6, needs: { sound_timber: 2 }, gems: 2, hard: 5,
    layer: "bow", icon: "bow", tint: "#c4a070", look: { wood: C.hazel }, gemPaint: "brass", text: "Broad in the limb, and forgiving of the wood it is made from." },
  hunting_bow: { name: "Hunting Bow", group: "Bows", craft: "bowyery", stuffs: STRUNG, slot: "main", weapon: "bow", attack: 8, needs: { yew_stave: 1 }, gems: 2, hard: 9,
    layer: "bow", icon: "bow", tint: "#9f7647", look: { wood: C.brown }, gemPaint: "brass", text: "Yew, sapwood to the back, tillered until both limbs bend alike." },
  longbow: { name: "Longbow", group: "Bows", craft: "bowyery", stuffs: STRUNG, slot: "main", weapon: "bow", attack: 11, needs: { yew_stave: 2 }, gems: 2, hard: 16,
    layer: "bow", icon: "bow", tint: "#c46a3a", look: { wood: C.yew }, gemPaint: "brass", text: "A man's height of the best yew. It takes a strong back." },
  greatbow: { name: "Greatbow", group: "Bows", craft: "bowyery", stuffs: STRUNG, slot: "main", weapon: "bow", attack: 14, needs: { yew_stave: 3, mithril_ingot: 1 }, gems: 2, hard: 30,
    layer: "bow", icon: "bow", tint: "#aadcee", look: { wood: C.yew, brass: C.mithril }, gemPaint: "brass", text: "Three staves in one, tipped in mithril so that the nocks never wear." },
  // Arrows, a batch at a time: the game's own, that stack with bought ones.
  arrows: { name: "Arrows", group: "Arrows", craft: "bowyery", stuffs: PLAIN, batch: { item: "arrows", qty: 40 }, needs: { sound_timber: 1, iron_ingot: 1 }, gems: 0, hard: 1, icon: "arrows", text: "" },
  broadhead_arrows: { name: "Broadhead Arrows", group: "Arrows", craft: "bowyery", stuffs: PLAIN, batch: { item: "broadhead_arrows", qty: 20 }, needs: { sound_timber: 1, iron_ingot: 1 }, gems: 0, hard: 8, icon: "arrows", text: "" },
  bodkin_arrows: { name: "Bodkin Arrows", group: "Arrows", craft: "bowyery", stuffs: PLAIN, batch: { item: "bodkin_arrows", qty: 20 }, needs: { sound_timber: 1, iron_ingot: 2 }, gems: 0, hard: 12, icon: "arrows", text: "" },
  fire_arrows: { name: "Fire Arrows", group: "Arrows", craft: "bowyery", stuffs: PLAIN, batch: { item: "fire_arrows", qty: 20 }, needs: { sound_timber: 1, iron_ingot: 1, pine_resin: 2, brimstone: 1 }, gems: 0, hard: 18, icon: "arrows", text: "" },
};
