// How an item is described to the player: its kind, its stats, and what wearing it would
// change. Shared by the panel's tooltips (panel.ts) and the shop window (shop.ts).

import { AILMENTS, DAMAGE_KINDS, WEAPONS } from "./defs";
import { type Hero, type ItemDef, ITEMS, SKILLS, SLOT_NAMES, healText, sortOf } from "./rpg";
import { SPELLS, schoolsText } from "./magic";
import { VIRTUES } from "./dishes";
import { charmLines, edgeLines } from "./gear";

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** The shop's groups of things (and the tabs it filters by). */
export type ItemKind = "arms" | "armour" | "provisions" | "goods";

export function itemKind(def: ItemDef): ItemKind {
  if (def.slot === "main" || def.slot === "off" || def.ammo) return "arms";
  if (def.slot) return "armour";
  if (def.heal || def.boon || def.bait) return "provisions";
  return "goods";
}

/** What a foraged thing is, by its icon. */
const FORAGE_KIND: Partial<Record<ItemDef["icon"], string>> = {
  herb: "Herb", flower: "Flower", berry: "Berries", root: "Root", mushroom: "Fungus", sap: "Sap", nut: "Seeds and nuts", bark: "Bark",
};

/** What an item is, under its name: its slot, or what sort of thing it is. */
export function kindName(def: ItemDef): string {
  if (def.slot) return SLOT_NAMES[def.slot];
  if (def.forage) return FORAGE_KIND[sortOf(def)] ?? "Plant";
  if (def.boon) return `Potion · ${VIRTUES[def.boon.virtue].name}`;
  if (def.dish) return "Dish";
  if (def.heal) return "Provisions";
  if (def.tool) return "Tool";
  if (def.bait) return "Bait";
  if (def.spell) return "Scroll";
  if (def.ammo) return "Arrows";
  if (def.holds) return def.icon === "chest" ? "Chest" : "Bag";
  return "Goods";
}

/** A short summary for a list row: "+12 attack", "+4 defence, +5 HP", "Restores 15 HP". */
export function statSummary(def: ItemDef): string {
  const parts: string[] = [];
  if (def.attack) parts.push(`${def.attack} atk`);
  if (def.defense) parts.push(`${def.defense} def`);
  if (def.maxHp) parts.push(`+${def.maxHp} HP`);
  if (def.crit) parts.push(`+${Math.round(def.crit * 100)}% crit`);
  if (def.boon) parts.push(VIRTUES[def.boon.virtue].name.toLowerCase());
  else if (def.heal) parts.push(`heals ${def.heal}`);
  if (def.ammo) {
    if (def.ammo.damage) parts.push(`+${def.ammo.damage} dmg`);
    if (def.ammo.inflicts) parts.push(AILMENTS[def.ammo.inflicts.ailment].name.toLowerCase());
  }
  if (def.holds) parts.push(`+${def.holds} squares`);
  if (def.charm || def.edge) parts.push("magic");
  if (!parts.length) parts.push(kindName(def).toLowerCase());
  return parts.join(" · ");
}

/** The item's stats and uses, one `<div>` each. */
export function statLines(def: ItemDef): string[] {
  const lines: string[] = [];
  if (def.attack) lines.push(`<div class="good">+${def.attack} attack</div>`);
  if (def.defense) lines.push(`<div class="good">+${def.defense} defence</div>`);
  if (def.maxHp) lines.push(`<div class="good">+${def.maxHp} max HP</div>`);
  if (def.boon) {
    const v = VIRTUES[def.boon.virtue];
    lines.push(`<div class="good">${v.does(v.power[def.boon.tier], v.secs[def.boon.tier])}</div>`);
  } else if (def.heal) lines.push(`<div class="good">Restores ${healText(def)}</div>`);
  if (def.bait) lines.push(`<div class="good">Use: Fishing +${def.bait.level} for ${def.bait.secs}s</div>`);
  if (def.fed) lines.push(`<div class="good">Well fed for ${Math.round(def.fed.secs / 60)} min: ${charmLines(def.fed, SKILLS).join(", ")}</div>`);
  if (def.charged) {
    const c = def.charged;
    lines.push(`<div class="good">Shoots ${SPELLS[c.spell].name}: ${c.charges} charges</div>`);
    lines.push(`<div class="dim">Regains a charge every ${c.recharge}s once left unused for ${c.rest}s${def.weapon === "staff" ? "; spent, it is a staff to fight with" : "; spent, it is only a stick"}</div>`);
  }
  if (def.spell) lines.push(`<div class="good">Teaches ${SPELLS[def.spell].name} (${schoolsText(def.spell)})</div>`);
  if (def.weapon) {
    const how = { sword: "Swings", greatsword: "Cuts wide and heavy, past a sword's reach", axe: "Chops overhead", dagger: "Stabs, short and quick", staff: "Sweeps from the end, at the longest reach",
      bow: "Shoots arrows", wand: "Pointed and thrust", fist: "" }[def.weapon];
    lines.push(`<div class="dim">${WEAPONS[def.weapon].twoHanded ? "Two-handed" : "One-handed"} · ${how}</div>`);
  }
  if (def.crit) lines.push(`<div class="good">+${Math.round(def.crit * 100)}% critical hits</div>`);
  if (def.inflicts) lines.push(`<div class="good">${Math.round(def.inflicts.chance * 100)}% to leave it ${AILMENTS[def.inflicts.ailment].name.toLowerCase()} for ${def.inflicts.seconds}s</div>`);
  for (const l of def.edge ? edgeLines(def.edge) : []) lines.push(`<div class="magic">${esc(l)}</div>`);
  for (const l of def.charm ? charmLines(def.charm, SKILLS) : []) lines.push(`<div class="magic">${esc(l)}</div>`);
  if (def.ammo) {
    const a = def.ammo;
    if (a.damage) lines.push(`<div class="good">+${a.damage} damage a shot</div>`);
    if (a.kind) lines.push(`<div class="good">${DAMAGE_KINDS[a.kind].name} harm, not Pierce</div>`);
    if (a.inflicts) lines.push(`<div class="good">${Math.round(a.inflicts.chance * 100)}% to leave it ${AILMENTS[a.inflicts.ailment].name.toLowerCase()} for ${a.inflicts.seconds}s</div>`);
    lines.push(`<div class="dim">For a bow: one a shot, from the bag</div>`);
  }
  if (def.holds) lines.push(`<div class="good">+${def.holds} bag squares while carried</div>`);
  const uses: Record<string, string> = { rod: "Fishing: hold it in hand and click deep water", knife: "Butchery and skinning: click a carcass", axe: "Woodcutting: hold it in hand and click a tree" };
  const tool = def.tool ?? (def.weapon === "dagger" ? "knife" : def.weapon === "axe" ? "axe" : undefined);
  if (tool) lines.push(`<div class="dim">Tool · ${uses[tool]}</div>`);
  return lines;
}

/** How wearing the item would change the wearer's stats, against what they have on in its
 *  slot ("vs Leather Helm: +1 defence"); empty for things that are not worn. `who` names a
 *  wearer other than the player. */
export function compareHtml(wearer: Hero, def: ItemDef, who = ""): string {
  if (!def.slot) return "";
  const cur = wearer.worn[wearer.slotFor(def)];
  const c = cur ? ITEMS[cur] : null;
  const diff = (k: "attack" | "defense" | "maxHp", label: string) => {
    const d = (def[k] ?? 0) - (c?.[k] ?? 0);
    return d ? `<span class="${d > 0 ? "good" : "bad"}">${d > 0 ? "+" : ""}${d} ${label}</span>` : "";
  };
  const parts = [diff("attack", "attack"), diff("defense", "defence"), diff("maxHp", "HP")].filter(Boolean);
  const vs = c === def ? "Worn now" : c ? `vs ${esc(c.name)}: ${parts.join(", ") || "no change"}` : `Slot empty: ${parts.join(", ") || "no change"}`;
  return `<div class="dim">${who ? `${esc(who)}: ` : ""}${vs}</div>`;
}
