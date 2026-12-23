// For development: fills the journal with everything there is to know, so every almanac tab and
// entry can be looked at without playing for it (the dev server only: F9, or
// `game.revealAlmanac()` in the console). It writes into the journal only, never the hero: spells
// show as "not in your book" (their scrolls seen), skills not learned as offered by whoever
// teaches them, and quests are left alone. The journal is saved with the game, so a save made
// after it keeps it all.

import { type SheetKey } from "./defs";
import { ARMED } from "./data/company";
import { DEFS } from "./data/creatures";
import { DISHES } from "./data/dishes";
import { POTION_RECIPES } from "./potions";
import { HINTS } from "./data/potion_recipes";
import { PLANTS } from "./data/plants";
import { ROCKS } from "./data/rocks";
import { METALS, type Gem, type Metal, oreId, roughId } from "./data/minerals";
import type { Reaction } from "./gifts";
import { type Journal, type Place, areaOf } from "./journal";
import { PEOPLE } from "./people";
import { townsfolk } from "./people/townsfolk";
import { keyResult, potionKey, teachRecipe } from "./recipes";
import { ITEMS, type SkillId } from "./rpg";
import type { MapPlaces, Stop } from "./schedule";
import { askOf, payOf } from "./market";
import { buyPrice, sellPrice } from "./talk";

/** What reveal needs of a compiled map: who is spawned in it, and where. */
export interface RevealMap {
  id: string;
  name: string;
  size: number;
  interior?: boolean;
  spawns: { kind: string; at: [number, number]; variant?: string; person?: string }[];
}

/** Puts everything into the journal. `maps`: every compiled map (for where people and creatures
 *  are); `places`: world.json's spots (for where people with a day spend its first stop). */
export function revealAll(j: Journal, maps: RevealMap[], places: Record<string, MapPlaces>): void {
  const byId = new Map(maps.map((m) => [m.id, m]));
  const placeAt = (map: string, at: [number, number]): Place => {
    const m = byId.get(map);
    const name = m?.name ?? places[map]?.name ?? map;
    return { map, mapName: name, area: !m || m.interior ? "" : areaOf(at[0], at[1], m.size), at: [Math.round(at[0]), Math.round(at[1])] };
  };
  const now = j.clock;

  // ------------------------------------------------------------ people
  const spawned = new Map<string, { kind: string; variant?: string; place: Place }>();
  for (const m of maps) {
    for (const s of m.spawns) {
      if (s.person && !spawned.has(s.person)) spawned.set(s.person, { kind: s.kind, variant: s.variant, place: placeAt(m.id, s.at) });
    }
  }
  for (const [id, def] of Object.entries(PEOPLE)) {
    let kind: string | undefined;
    let variant = "base";
    let place: Place | undefined;
    const first: Stop | undefined = def.day?.[0] ?? def.round?.[0]?.[0];
    if (first) {
      const slash = first.at.indexOf("/");
      const map = first.at.slice(0, slash);
      const spot = places[map]?.spots[first.at.slice(slash + 1)];
      place = placeAt(map, spot ?? [0, 0]);
    }
    if (def.looks) {
      kind = def.looks.kind;
      variant = def.looks.variant ?? variant;
    }
    const sp = spawned.get(id);
    if (sp) {
      kind ??= sp.kind;
      if (!def.looks) variant = sp.variant ?? variant;
      place ??= sp.place;
    }
    if (def.companion) kind = def.looks?.kind ?? "adventurer";
    if (!kind || !(kind in DEFS)) kind = "explorer";
    place ??= { map: "", mapName: "Nowhere placed", area: "" };
    const p = j.people[id];
    if (p) {
      p.seen = now;
    } else {
      j.people[id] = { name: def.name, title: def.title, kind: kind as SheetKey, variant, first: now, seen: now, place, log: [] };
    }

    // Their tastes, as if each had said so themselves.
    const t = (j.tastes[id] ??= { told: {}, gifts: [] });
    if (def.gifts?.hint) t.hint ??= id;
    for (const r of ["love", "like", "dislike", "refuse"] as Reaction[]) {
      for (const m of (def.gifts?.[r as "love"] ?? [])) t.told[m] ??= { r, from: id };
    }

    // Their shop: what it sells and pays, to a stranger new to Trading.
    const opinion = def.opinion ?? 0;
    if (def.shop) {
      j.shops[id] = { at: now, kinds: [...(def.shop.buysKinds ?? [])] };
      for (const w of def.shop.sells) price(j, "sells", w.item, id, buyPrice(askOf(def.shop, w), opinion, 1), now);
      for (const b of def.shop.buys ?? []) {
        const pay = payOf(def.shop, b.item);
        if (pay !== null) price(j, "buys", b.item, id, sellPrice(pay, opinion, 1), now);
      }
    }

    // What their conversation offers: skills taught, goods bought and sold.
    for (const node of Object.values(def.talk.nodes)) {
      for (const o of node.options ?? []) {
        if (o.buy && !o.do?.teach) price(j, "sells", o.buy.item, id, buyPrice(o.buy.price, opinion, 1), now);
        if (o.sell) price(j, "buys", o.sell.item, id, sellPrice(o.sell.each, opinion, 1), now);
        const skill: SkillId | undefined = o.do?.teach ?? o.do?.boost?.[0];
        if (skill) {
          const cost = o.buy ? buyPrice(o.buy.price, opinion, 1) * (o.buy.qty ?? 1) : Math.max(0, -(o.do?.coins ?? 0));
          (j.offers[skill] ??= {})[id] ??= { text: o.text, price: cost, at: now };
        }
      }
    }
  }

  // ------------------------------------------------------------ creatures
  // Every sheet that is not a person's (the hero's, companions', townsfolk's, or any named one's).
  const personKinds = new Set<string>(["explorer", ...Object.values(ARMED), ...Object.keys(DEFS).filter((k) => k.startsWith("adventurer")), ...Object.values(j.people).map((p) => p.kind)]);
  for (const m of maps) for (const s of m.spawns) if (s.person) personKinds.add(s.kind);
  const creatureKinds = (Object.keys(DEFS) as SheetKey[]).filter((k) => !personKinds.has(k) && !townsfolk(k, "reveal"));
  for (const kind of creatureKinds) {
    const def = DEFS[kind];
    const c = (j.creatures[kind] ??= { first: now, seen: now, variant: "base", places: {} });
    c.seen = now;
    for (const m of maps) {
      const s = m.spawns.find((s) => s.kind === kind && !s.person);
      if (s && !c.places[m.id]) c.places[m.id] = { ...placeAt(m.id, s.at), seen: now };
    }
    for (const a of [def.attack, def.alt, ...(def.alts ?? [])]) {
      const ail = a?.inflicts?.ailment;
      if (ail && !c.inflicts?.includes(ail)) (c.inflicts ??= []).push(ail);
    }
    if (def.resist) c.resists = { ...def.resist };
    for (const [item] of def.loot?.items ?? []) source(j, item, `Loot: ${def.name}`, now);
    if (def.carcass?.meat) source(j, def.carcass.meat[0], `Butchery: ${def.name}`, now);
    if (def.carcass?.hide) source(j, def.carcass.hide, `Skinning: ${def.name}`, now);
  }

  // ------------------------------------------------------------ plants
  for (const [name, plant] of Object.entries(PLANTS)) {
    j.plants[name] ??= { first: now, seen: now, places: {} };
    for (const part of plant.parts) source(j, part.item, `Foraging: ${name}`, now);
  }

  // ------------------------------------------------------------ rocks
  for (const [kind, rock] of Object.entries(ROCKS)) {
    j.rocks[kind] ??= { first: now, seen: now, places: {} };
    for (const m of Object.keys(rock.main)) source(j, m in METALS ? oreId(m as Metal) : roughId(m as Gem, 1), `Mining: ${rock.name}`, now);
  }

  // ------------------------------------------------------------ every item (scrolls too)
  for (const id of Object.keys(ITEMS)) j.items[id] ??= { first: now, sources: {}, sells: {}, buys: {} };

  // ------------------------------------------------------------ recipes and hints
  for (const id of Object.keys(HINTS)) j.lore[id] ??= "almanac";
  // Every potion recipe, and every dish, with things a teacher would use where there are some.
  for (const r of POTION_RECIPES) {
    const key = potionKey(r.id);
    if (!j.recipes[key]?.result) j.recipes[key] = { mode: "brew", items: [], result: keyResult(key), from: "tried", at: now, made: 0 };
  }
  for (const what of Object.keys(DISHES)) {
    const r = teachRecipe(what);
    if (r && !j.recipes[r.key]?.result) j.recipes[r.key] = { mode: r.mode, items: r.items, result: r.result, from: "tried", at: now, made: 0 };
    else if (!r) console.warn(`revealAll: no mix found for ${what}`);
  }
  j.version++;
}

function source(j: Journal, item: string, from: string, now: number): void {
  if (!ITEMS[item]) return;
  const e = (j.items[item] ??= { first: now, sources: {}, sells: {}, buys: {} });
  e.sources[from] ??= 1;
}

function price(j: Journal, side: "sells" | "buys", item: string, person: string, each: number, now: number): void {
  if (!ITEMS[item]) return;
  const e = (j.items[item] ??= { first: now, sources: {}, sells: {}, buys: {} });
  e[side][person] ??= { each, at: now };
}
