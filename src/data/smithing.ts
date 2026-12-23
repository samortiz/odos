// What can be forged at an anvil (FORMS), and the metals it is made of (METALWORK). How it goes is in making.ts,
// for these and for a bowyer's work (bowyery.ts) alike; what a made thing is, by its id, in src/made.ts. Attack and defence
// are those of a good one in iron.

import type { Form, Stuff } from "../made";
import { C } from "./gear_makers";

/** The metals, as what a thing is made of. */
export const METALWORK: Record<string, Stuff> = {
  copper: { name: "Copper", ingot: "copper_ingot", hard: 0, ramp: C.copper, tint: "#c87848" },
  iron: { name: "Iron", ingot: "iron_ingot", hard: 3, ramp: C.steel, tint: "#aeb3b0" },
  silver: { name: "Silver", ingot: "silver_ingot", hard: 5, ramp: C.bright, tint: "#ccd2d8" },
  gold: { name: "Gold", ingot: "gold_ingot", hard: 8, ramp: C.gold, tint: "#deb032" },
  mithril: { name: "Mithril", ingot: "mithril_ingot", hard: 20, times: 1.25, pace: 0.05, ramp: C.mithril, tint: "#aadcee" },
};

const ARMS = ["iron", "mithril"];
const ANY = ["copper", "iron", "silver", "gold", "mithril"];

export const FORMS: Record<string, Form> = {
  // Weapons.
  dagger: { name: "Dagger", group: "Weapons", craft: "smithing", stuffs: ARMS, slot: "main", weapon: "dagger", attack: 7, crit: 0.1, ingots: 1, gems: 1, hard: 2,
    layer: "dagger", icon: "dagger", paint: ["iron"], gemPaint: "brass", text: "A stiff double-edged blade a hand and a half long." },
  hatchet: { name: "Hatchet", group: "Weapons", craft: "smithing", stuffs: ARMS, slot: "main", weapon: "axe", attack: 9, ingots: 1, needs: { firewood: 1 }, gems: 2, hard: 2,
    layer: "axe", icon: "axe", paint: ["iron"], text: "A small axe for one hand, for kindling or for trouble." },
  short_sword: { name: "Short Sword", group: "Weapons", craft: "smithing", stuffs: ARMS, slot: "main", weapon: "sword", attack: 12, ingots: 2, gems: 2, hard: 5,
    layer: "sword", icon: "sword", paint: ["iron"], gemPaint: "brass", text: "A plain blade, good for cut and thrust." },
  war_axe: { name: "War Axe", group: "Weapons", craft: "smithing", stuffs: ARMS, slot: "main", weapon: "axe", attack: 14, ingots: 3, needs: { sound_timber: 1 }, gems: 2, hard: 7,
    layer: "axe", icon: "axe", paint: ["iron"], text: "A bearded head on a long ash haft." },
  long_sword: { name: "Long Sword", group: "Weapons", craft: "smithing", stuffs: ARMS, slot: "main", weapon: "sword", attack: 16, ingots: 3, gems: 2, hard: 9,
    layer: "sword", icon: "sword", paint: ["iron"], gemPaint: "brass", text: "A long straight blade with room for a second hand on the grip." },
  two_handed_sword: { name: "Two-Handed Sword", group: "Weapons", craft: "smithing", stuffs: ARMS, slot: "main", weapon: "greatsword", attack: 20, ingots: 6, gems: 2, hard: 14,
    layer: "greatsword", icon: "greatsword", paint: ["iron"], gemPaint: "brass", text: "Near as tall as your shoulder, and it wants both fists." },
  // Armour.
  kettle_hat: { name: "Kettle Hat", group: "Armour", craft: "smithing", stuffs: ARMS, slot: "head", defense: 3, ingots: 3, gems: 1, hard: 4,
    layer: "kettle_hat", icon: "helm", paint: ["iron"], text: "A broad-brimmed hat of beaten metal." },
  vambraces: { name: "Vambraces", group: "Armour", craft: "smithing", stuffs: ARMS, slot: "hands", defense: 4, ingots: 3, gems: 1, hard: 7,
    layer: "bracers", icon: "glove", paint: ["leather"], text: "Hinged guards for the forearms." },
  helm: { name: "Helm", group: "Armour", craft: "smithing", stuffs: ARMS, slot: "head", defense: 6, ingots: 4, gems: 1, hard: 9,
    layer: "helm", icon: "helm", paint: ["iron"], text: "A rounded cap with a nasal, raised from one plate." },
  coif: { name: "Mail Coif", group: "Armour", craft: "smithing", stuffs: ARMS, slot: "head", defense: 4, ingots: 3, gems: 1, hard: 8,
    layer: "coif", icon: "helm", paint: ["mail"], text: "A hood of riveted rings, over the head and shoulders." },
  greaves: { name: "Greaves", group: "Armour", craft: "smithing", stuffs: ARMS, slot: "legs", defense: 6, ingots: 5, gems: 1, hard: 11,
    layer: "greaves", icon: "legs", paint: ["iron"], text: "Plates from hip to ankle, buckled behind." },
  chausses: { name: "Mail Chausses", group: "Armour", craft: "smithing", stuffs: ARMS, slot: "legs", defense: 4, ingots: 4, gems: 1, hard: 9,
    layer: "chausses", icon: "legs", paint: ["mail"], text: "Leggings of riveted rings, tied up to the belt." },
  hauberk: { name: "Hauberk", group: "Armour", craft: "smithing", stuffs: ARMS, slot: "body", defense: 8, ingots: 8, gems: 3, hard: 14,
    layer: "hauberk", icon: "mail", paint: ["mail"], text: "Riveted rings to mid-thigh, some thousands of them, and every one closed by hand." },
  breastplate: { name: "Breastplate", group: "Armour", craft: "smithing", stuffs: ARMS, slot: "body", defense: 12, ingots: 9, gems: 3, hard: 18,
    layer: "breastplate", icon: "cuirass", paint: ["iron"], text: "Breast and back, a fauld over the belly and plates at the shoulders." },
  // Shields.
  buckler: { name: "Buckler", group: "Shields", craft: "smithing", stuffs: ARMS, slot: "off", defense: 4, ingots: 2, gems: 1, hard: 5,
    layer: "buckler", icon: "shield", paint: ["wood", "iron"], text: "A small round shield, quick to put in the way." },
  round_shield: { name: "Round Shield", group: "Shields", craft: "smithing", stuffs: ARMS, slot: "off", defense: 7, ingots: 4, needs: { sound_timber: 1 }, gems: 1, hard: 9,
    layer: "round_shield", icon: "shield", paint: ["cape"], text: "Metal over boards, with a boss in the middle." },
  // Jewellery: nothing in itself, until it is enchanted.
  ring: { name: "Ring", group: "Jewellery", craft: "smithing", stuffs: ANY, slot: "ring", ingots: 1, gems: 1, hard: 3, named: true,
    icon: "ring", paint: ["rune"], gemPaint: "rune", text: "A plain band, filed smooth inside." },
  necklace: { name: "Necklace", group: "Jewellery", craft: "smithing", stuffs: ANY, slot: "neck", ingots: 2, gems: 3, hard: 6, named: true,
    icon: "amulet", paint: [], text: "Small links, drawn and closed one at a time." },
  // Tools.
  smiths_hammer: { name: "Smith's Hammer", group: "Tools", craft: "smithing", stuffs: ARMS, slot: "main", weapon: "hammer", attack: 8, ingots: 2, needs: { firewood: 1 }, gems: 0, hard: 3,
    layer: "hammer", icon: "hammer", paint: ["iron"], helps: "smithing", text: "A cross-peened head on an ash haft, for the anvil." },
  pickaxe: { name: "Pickaxe", group: "Tools", craft: "smithing", stuffs: ARMS, slot: "main", weapon: "pick", attack: 8, ingots: 3, needs: { sound_timber: 1 }, gems: 0, hard: 4,
    layer: "pickaxe", icon: "pick", paint: ["iron"], helps: "mining", text: "Two points on an ash haft, for rock." },
};
