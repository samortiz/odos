// For development: fills the journal with everything there is to know, so every almanac tab and
// entry can be looked at without playing for it (the dev server only: F9, or
// `game.revealAlmanac()` in the console). It writes into the journal only, never the hero: spells
// show as "not in your book" (their scrolls seen), skills not learned as offered by whoever
// teaches them, and quests are left alone. The journal is saved with the game, so a save made
// after it keeps it all.

import { DEFS, type SheetKey } from "./defs";
import { DISHES, TIERS, VIRTUE_IDS, potionId } from "./dishes";
import { PLANTS } from "./forage";
import type { Reaction } from "./gifts";
import { type Journal, type Place, areaOf } from "./journal";
import { PEOPLE } from "./people";
import { townsfolk } from "./people/townsfolk";
import { isIngredient, madeKey, mix, teachRecipe, virtuesOf } from "./recipes";
import { ITEMS, type SkillId } from "./rpg";
import type { MapPlaces, Stop } from "./schedule";
import { askOf } from "./shop";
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
export function revealAll(j: Journal, seed: number, maps: RevealMap[], places: Record<string, MapPlaces>): void {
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
    if (def.companion) kind = "adventurer";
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

    // Their shop: what it sells and pays, to a stranger.
    const opinion = def.opinion ?? 0;
    if (def.shop) {
      j.shops[id] = { at: now, kinds: [...(def.shop.buysKinds ?? [])] };
      for (const w of def.shop.sells) price(j, "sells", w.item, id, buyPrice(askOf(def.shop, w), opinion), now);
      for (const b of def.shop.buys ?? []) {
        const d = ITEMS[b.item];
        if (d) price(j, "buys", b.item, id, sellPrice(Math.max(1, b.each ?? Math.round(d.value * (def.shop.share ?? 0.4))), opinion), now);
      }
    }

    // What their conversation offers: skills taught, goods bought and sold.
    for (const node of Object.values(def.talk.nodes)) {
      for (const o of node.options ?? []) {
        if (o.buy && !o.do?.teach) price(j, "sells", o.buy.item, id, buyPrice(o.buy.price, opinion), now);
        if (o.sell) price(j, "buys", o.sell.item, id, sellPrice(o.sell.each, opinion), now);
        const skill: SkillId | undefined = o.do?.teach ?? o.do?.boost?.[0];
        if (skill) {
          const cost = o.buy ? buyPrice(o.buy.price, opinion) * (o.buy.qty ?? 1) : Math.max(0, -(o.do?.coins ?? 0));
          (j.offers[skill] ??= {})[id] ??= { text: o.text, price: cost, at: now };
        }
      }
    }
  }

  // ------------------------------------------------------------ creatures
  // Every sheet that is not a person's (the hero's, companions', townsfolk's, or any named one's).
  const personKinds = new Set<string>(["explorer", "adventurer", ...Object.values(j.people).map((p) => p.kind)]);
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

  // ------------------------------------------------------------ every item (scrolls too)
  for (const id of Object.keys(ITEMS)) j.items[id] ??= { first: now, sources: {}, sells: {}, buys: {} };

  // ------------------------------------------------------------ recipes and lore
  for (const v of VIRTUE_IDS) j.lore[v] = { hue: j.lore[v]?.hue ?? "almanac", nature: j.lore[v]?.nature ?? "almanac" };
  const all = Object.keys(ITEMS).filter(isIngredient).sort();
  const add = (mode: "cook" | "brew", items: string[], result: string) => {
    const key = madeKey(mode, items, result);
    if (!j.recipes[key]?.result) j.recipes[key] = { mode, items: [...items].sort(), result, from: "tried", at: now, made: 0 };
  };
  // Every potion at every strength: every mix of up to four of the ingredients that hold most
  // of its virtue, or most of it and least of any other.
  for (const v of VIRTUE_IDS) {
    const score = (id: string) => {
      const vs = virtuesOf(seed, id);
      const rest = Object.entries(vs).filter(([k]) => k !== v).reduce((a, [, n]) => a + (n ?? 0), 0);
      return (vs[v] ?? 0) - 2 * rest;
    };
    const holders = all.filter((id) => (virtuesOf(seed, id)[v] ?? 0) > 0);
    const strongest = [...holders].sort((a, b) => (virtuesOf(seed, b)[v] ?? 0) - (virtuesOf(seed, a)[v] ?? 0)).slice(0, 20);
    const holds = [...new Set([...[...holders].sort((a, b) => score(b) - score(a)).slice(0, 20), ...strongest])];
    const want = new Set(TIERS.map((t) => potionId(v, t)));
    const walk = (from: number, items: string[]): void => {
      if (!want.size) return;
      if (items.length >= 2) {
        const o = mix(seed, "brew", items);
        if (o.ok && want.delete(o.item)) add("brew", items, o.item);
      }
      if (items.length === 4) return;
      for (let i = from; i < holds.length; i++) walk(i, [...items, holds[i]]);
    };
    walk(0, []);
    // Some strengths can't be brewed in some worlds (too few things carry the virtue strongly).
    if (want.size) console.info(`revealAll: no mix found for ${[...want].join(", ")}`);
  }
  // Every dish: a mix this world's teachers would show.
  for (const what of Object.keys(DISHES)) {
    const r = teachRecipe(seed, what);
    if (r) add(r.mode, r.items, r.result);
    else console.warn(`revealAll: no mix found for ${what}`);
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
