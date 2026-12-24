// How an item is described to the player: its kind, its stats, and what wearing it would
// change. Shared by the panel's tooltips (panel.ts) and the shop window (shop.ts).

import type { Inflict } from "./defs";
import { madeIdOf } from "./made";
import { AILMENTS, DAMAGE_KINDS } from "./data/combat";
import { WEAPONS } from "./data/weapons";
import { type Hero, type ItemDef, ITEMS, SKILLS, SLOT_NAMES, healText } from "./rpg";
import { schoolsText, spellSummary } from "./magic";
import { teachRecipe } from "./recipes";
import { SPELLS } from "./data/spells";
import { DISHES } from "./data/dishes";
import { charmLines, edgeLines } from "./gear";
import { FISH_TAG_NAMES, HABITAT_NAMES, KIND_NAMES, MEAT_TAG_NAMES, SCARCITY_NAMES, SCARCITY_TINTS, TIME_NAMES, attributesOf } from "./attributes";

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** The shop's groups of things (and the tabs it filters by). */
export type ItemKind = "arms" | "armour" | "provisions" | "goods";

export function itemKind(def: ItemDef): ItemKind {
  if (def.slot === "main" || def.slot === "off" || def.ammo) return "arms";
  if (def.slot) return "armour";
  if (def.heal || def.draught || def.bait) return "provisions";
  return "goods";
}

/** Each item's id, by its definition (the descriptions are given a definition). */
let ids: Map<ItemDef, string> | null = null;
function idOf(def: ItemDef): string | undefined {
  ids ??= new Map(Object.entries(ITEMS).map(([id, d]) => [d, id]));
  return ids.get(def) ?? madeIdOf(def);
}

/** What an item is, under its name: its slot, or what sort of thing it is. */
export function kindName(def: ItemDef): string {
  if (def.slot) return SLOT_NAMES[def.slot];
  const a = attributesOf(idOf(def) ?? "");
  if (a?.kind) {
    const k = KIND_NAMES[a.kind];
    const name = ["leaves", "blossoms", "petals", "seafood", "meat", "fish", "fruit"].includes(a.kind) ? k.many : k.one.replace(/^an? /, "");
    return name.charAt(0).toUpperCase() + name.slice(1);
  }
  if (def.forage) return "Plant";
  if (def.draught) return "Potion";
  if (def.dish) return "Dish";
  if (def.heal) return "Provisions";
  if (def.tool) return "Tool";
  if (def.bait) return "Bait";
  if (def.spell) return "Scroll";
  if (def.chart) return "Map";
  if (def.ammo) return "Arrows";
  return "Goods";
}

/** A short summary for a list row: "+12 attack", "+4 defence, +5 HP", "Restores 15 HP". */
export function statSummary(def: ItemDef): string {
  const parts: string[] = [];
  if (def.attack) parts.push(`${def.attack} atk`);
  if (def.defense) parts.push(`${def.defense} def`);
  if (def.maxHp) parts.push(`+${def.maxHp} HP`);
  if (def.crit) parts.push(`+${Math.round(def.crit * 100)}% crit`);
  if (def.draught) parts.push(def.draught.short.toLowerCase());
  else if (def.heal) parts.push(`heals ${def.heal}`);
  if (def.ammo) {
    if (def.ammo.damage) parts.push(`+${def.ammo.damage} dmg`);
    if (def.ammo.inflicts) parts.push(AILMENTS[def.ammo.inflicts.ailment].name.toLowerCase());
  }
  // (What the player made owes what it does to its metal or its string, not to magic.)
  if (def.enchanted || ((def.charm || def.edge) && def.enchantable === undefined)) parts.push("magic");
  if (!parts.length) parts.push(kindName(def).toLowerCase());
  return parts.join(" · ");
}

/** What anyone can see of an ingredient (attributes.ts), one `<div>` each: its colour, where
 *  and when it is found, its tags, how scarce it is, and whether it can be eaten. */
export function attributeLines(id: string): string[] {
  const a = attributesOf(id);
  if (!a) return [];
  const seen = [a.colour, ...(a.home ? [HABITAT_NAMES[a.home]] : []), ...a.times.map((t) => TIME_NAMES[t])];
  if (a.fish) seen.push(...a.fish.tags.map((t) => FISH_TAG_NAMES[t]));
  if (a.meat) seen.push(...a.meat.map((t) => MEAT_TAG_NAMES[t]));
  const said = seen.join(" · ");
  const lines = [`<div class="attrs">${esc(said.charAt(0).toUpperCase() + said.slice(1))}</div>`];
  const eat = a.edible === "poison" ? ` · <span class="bad">Poisonous</span>` : a.edible === "inedible" ? ` · <span class="dim">Not edible</span>` : "";
  lines.push(`<div class="attrs"><span style="color:${SCARCITY_TINTS[a.scarcity]}">${SCARCITY_NAMES[a.scarcity]}</span>${eat}</div>`);
  return lines;
}

/** What drinking a potion does, in a line: "Restores 45 HP at once; mends 3 HP a second, even
 *  fighting, for 30s". */
export function draughtText(def: ItemDef): string {
  const d = def.draught;
  if (!d) return "";
  const now = [
    ...(def.heal ? [`restores ${def.heal} HP`] : []), ...(d.me ? [`restores ${d.me} ME`] : []),
    ...(d.cures?.length ? [`ends ${d.cures.map((a) => AILMENTS[a].name.toLowerCase()).join(", ")}`] : []),
  ];
  const lasting = charmLines(d.charm, SKILLS).map((l, i) => (i === 0 && now.length ? l.charAt(0).toLowerCase() + l.slice(1) : l));
  const out = [...(now.length ? [`${now.join(", ")} at once`] : []), ...(lasting.length ? [`${lasting.join("; ")}, for ${d.secs}s`] : [])].join("; ");
  return out.charAt(0).toUpperCase() + out.slice(1);
}

/** What reading a recipe teaches to make (a dish, or the potion of the recipe taught), by
 *  item id; kept, for finding a potion's recipe takes a while. */
const recipeMade = new Map<string, string | null>();
export function recipeMakes(recipe: string): string | null {
  if (!recipeMade.has(recipe)) {
    const r = teachRecipe(recipe);
    recipeMade.set(recipe, r && ITEMS[r.result] ? r.result : null);
  }
  return recipeMade.get(recipe)!;
}

/** The item's stats and uses, one `<div>` each. Given a hero, a scroll says what its spell
 *  would do in their hands (the shop shows that in its own box, so gives none). */
export function statLines(def: ItemDef, hero?: Hero): string[] {
  const id = idOf(def);
  return [...(id ? attributeLines(id) : []), ...useLines(def, hero)];
}

/** What a weapon may leave in whoever it strikes. */
export const inflictLine = (f: Inflict) => `${Math.round(f.chance * 100)}% to leave it ${AILMENTS[f.ailment].name.toLowerCase()} for ${f.seconds}s`;

/** What an item does, one `<div>` each: statLines without what is seen of an ingredient. */
function useLines(def: ItemDef, hero?: Hero): string[] {
  const lines: string[] = [];
  if (def.attack) lines.push(`<div class="good">+${def.attack} attack</div>`);
  if (def.defense) lines.push(`<div class="good">+${def.defense} defence</div>`);
  if (def.maxHp) lines.push(`<div class="good">+${def.maxHp} max HP</div>`);
  if (def.draught) lines.push(`<div class="good">${esc(draughtText(def))}</div>`);
  else if (def.heal) lines.push(`<div class="good">Restores ${healText(def)}</div>`);
  if (def.fixture) lines.push(`<div class="good">Set it up in a building of your own, to work at: ${SKILLS[def.fixture.craft].name}</div>`);
  if (def.bait) lines.push(`<div class="good">Use: Fishing +${def.bait.level} for ${def.bait.secs}s</div>`);
  if (def.fed) lines.push(`<div class="good">Well fed for ${Math.round(def.fed.secs / 60)} min: ${charmLines(def.fed, SKILLS).join(", ")}</div>`);
  if (def.charged) {
    const c = def.charged;
    lines.push(`<div class="good">Shoots ${SPELLS[c.spell].name}: ${c.charges} charges</div>`);
    lines.push(`<div class="dim">Regains a charge every ${c.recharge}s once left unused for ${c.rest}s${def.weapon === "staff" ? "; spent, it is a staff to fight with" : "; spent, it is only a stick"}</div>`);
  }
  if (def.casts) {
    const c = def.casts;
    lines.push(`<div class="good">Worn, casts ${SPELLS[c.spell].name} from the hotbar: ${c.charges} charge${c.charges > 1 ? "s" : ""}, no ME</div>`);
    lines.push(`<div class="dim">Regains a charge every ${c.recharge}s once left unused for ${c.rest}s</div>`);
  }
  if (def.spell) {
    lines.push(`<div class="good">Teaches ${SPELLS[def.spell].name} (${schoolsText(def.spell)})</div>`);
    if (hero) lines.push(`<div class="magic">${esc(spellSummary(hero, def.spell))} · ${SPELLS[def.spell].cost} ME</div>`);
  }
  if (def.chart) lines.push(`<div class="good">Read, it shows this part of the island on your map (M)</div>`);
  // A recipe: what it makes, and what that does (not what goes in: that is what it sells).
  const made = def.recipe ? recipeMakes(def.recipe) : null;
  if (made) {
    const m = ITEMS[made];
    lines.push(`<div class="good">Teaches ${esc(m.name)}${m.dish && def.recipe && DISHES[def.recipe]?.makes > 1 ? ` (makes ${DISHES[def.recipe].makes})` : ""}:</div>`);
    for (const l of useLines(m)) lines.push(l.replace(/^<div class="(\w+)">/, `<div class="$1 made">`));
  }
  if (def.weapon) {
    const how = { sword: "Swings", greatsword: "Cuts wide and heavy, past a sword's reach", axe: "Chops overhead", pick: "Swung overhead, slowly", hammer: "Swung overhead", dagger: "Stabs, short and quick", staff: "Sweeps from the end, at the longest reach",
      bow: "Shoots arrows", wand: "Pointed and thrust", fist: "" }[def.weapon];
    lines.push(`<div class="dim">${WEAPONS[def.weapon].twoHanded ? "Two-handed" : "One-handed"} · ${how}</div>`);
    const shot = WEAPONS[def.weapon].shot;
    if (shot) lines.push(`<div class="good">Range ${shot.range} m</div>`);
  }
  if (def.crit) lines.push(`<div class="good">+${Math.round(def.crit * 100)}% critical hits</div>`);
  if (def.inflicts) lines.push(`<div class="good">${inflictLine(def.inflicts)}</div>`);
  for (const l of def.edge ? edgeLines(def.edge) : []) lines.push(`<div class="magic">${esc(l)}</div>`);
  for (const l of def.charm ? charmLines(def.charm, SKILLS) : []) lines.push(`<div class="magic">${esc(l)}</div>`);
  if (def.enchantable !== undefined) lines.push(`<div class="dim">${def.enchantable ? "Can be enchanted" : "Cannot be enchanted again"}</div>`);
  if (def.ammo) {
    const a = def.ammo;
    if (a.damage) lines.push(`<div class="good">+${a.damage} damage a shot</div>`);
    if (a.kind) lines.push(`<div class="good">${DAMAGE_KINDS[a.kind].name} harm, not Pierce</div>`);
    if (a.inflicts) lines.push(`<div class="good">${Math.round(a.inflicts.chance * 100)}% to leave it ${AILMENTS[a.inflicts.ailment].name.toLowerCase()} for ${a.inflicts.seconds}s</div>`);
    lines.push(`<div class="dim">For a bow: one a shot, from your Arrows squares (under your gear)</div>`);
  }
  const uses: Record<string, string> = { rod: "Fishing: hold it in hand and click deep water", knife: "Butchery and skinning: click a carcass", axe: "Woodcutting: hold it in hand and click a tree", pick: "Mining: hold it in hand and click a boulder",
    hammer: "Smithing: hold it in hand at an anvil of your own", drawknife: "Bowyery: hold it in hand at a bowyer's bench of your own" };
  const tool = def.tool ?? (def.weapon === "dagger" ? "knife" : def.weapon === "axe" ? "axe" : def.weapon === "pick" ? "pick" : undefined);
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
