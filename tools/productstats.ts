// Every product on the island: everything a shop sells or buys, grouped by what it is, with its description,
// its stats or effects, where it is found (plants, fish, creatures, trees, chests, people who give it), and
// every shop or person that sells or buys it, at the base price (a shopkeeper with no opinion of the player,
// no Trading, the stock as it usually is: what the shop window shows a stranger). `npm run productstats`
// prints it (tools/productstats.mjs). Everything is read from src/data/, the people and the compiled maps.

import { CHEST_CONTENTS } from "../src/data/chests";
import { DEFS } from "../src/data/creatures";
import { FISH } from "../src/data/fish";
import { BAGS, TROPHIES, WOOD_ITEMS } from "../src/data/items";
import { PLANTS, WOOD } from "../src/data/plants";
import { TOWNS } from "../src/data/towns";
import { itemKind, kindName, statLines } from "../src/itemtext";
import { Market } from "../src/market";
import { COUNTRYFOLK, PEOPLE, TOWNSFOLK } from "../src/people/index";
import { ITEMS, type ItemDef, whenText } from "../src/rpg";
import type { Effect, Option, PersonDef } from "../src/talk";

// ------------------------------------------------------------------ the maps

interface MapInfo { id: string; name: string; props: Map<string, number>; spawns: Map<string, number>; waters: Map<string, Set<string>> }

/** The compiled outdoor maps and the landscape sheets' JSON, as tools/productstats.mjs reads them from public/assets. */
export interface Files { maps: any[]; landscape: any[] }

/** Every outdoor map: how many of each prop (by name) it places, the creatures it spawns, its named waters by fish kind. */
function readMaps(files: Files): MapInfo[] {
  const names = new Map<string, string>();
  for (const j of files.landscape) {
    for (const [id, a] of Object.entries((j.assets ?? {}) as Record<string, { name?: string }>)) if (a?.name) names.set(id, a.name);
  }
  const out: MapInfo[] = [];
  for (const d of files.maps) {
    if (!d?.id || !Array.isArray(d.props)) continue;
    const m: MapInfo = { id: d.id, name: d.name ?? d.id, props: new Map(), spawns: new Map(), waters: new Map() };
    for (let i = 0; i < d.props.length; i += 4) {
      const asset: string = d.propAssets[d.props[i]] ?? "";
      const name = names.get(asset.split("?")[0]);
      if (name) m.props.set(name, (m.props.get(name) ?? 0) + 1);
    }
    for (const s of d.spawns ?? []) m.spawns.set(s.kind, (m.spawns.get(s.kind) ?? 0) + (s.count ?? 1));
    const water = (kind: string | undefined, name: string) => {
      if (!kind) return;
      if (!m.waters.has(kind)) m.waters.set(kind, new Set());
      m.waters.get(kind)!.add(name);
    };
    for (const w of [...(d.rivers ?? []), ...(d.lakes ?? []), ...(d.swamps ?? [])]) water(w.fish, w.name ?? "");
    for (const e of Object.values((d.edges ?? {}) as Record<string, { border?: string }>)) if (e.border === "sea") water("sea", "");
    out.push(m);
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

/** "Hollin Wood 120, Ashford Vale 40, ... (+5 maps)": the maps with the most, by a count per map. */
function topMaps(maps: MapInfo[], count: (m: MapInfo) => number, most = 6): string {
  const rows = maps.map((m) => [m.name, count(m)] as const).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  if (!rows.length) return "on no map";
  const shown = rows.slice(0, most).map(([n, c]) => `${n} ${c}`).join(", ");
  return rows.length > most ? `${shown} (+${rows.length - most} maps)` : shown;
}

// ------------------------------------------------------------------ where things come from

const pct = (p: number) => `${Math.round(p * 1000) / 10}%`;

function sources(maps: MapInfo[]): Map<string, string[]> {
  const src = new Map<string, string[]>();
  const add = (item: string, line: string) => {
    if (!src.has(item)) src.set(item, []);
    src.get(item)!.push(line);
  };

  // Plants: which plants give it, from what Foraging level and at what hours, and the maps that have them.
  for (const [plant, def] of Object.entries(PLANTS)) {
    const total = def.parts.reduce((n, p) => n + p.w, 0);
    for (const part of def.parts) {
      const extra = [part.min ? `Foraging ${part.min}` : "", part.hours ? `${part.hours[0]}:00-${part.hours[1]}:00` : "", `${pct(part.w / total)} of picks`].filter(Boolean).join(", ");
      add(part.item, `foraged from ${plant} (${extra}): ${topMaps(maps, (m) => m.props.get(plant) ?? 0)}`);
    }
  }

  // Trees: firewood from any, timber from sound trees, yew staves from yews.
  const trees = (want: (w: { timber: boolean; yew?: boolean }) => boolean) => {
    const names = Object.entries(WOOD).filter(([, w]) => want(w)).map(([n]) => n);
    return { names, maps: topMaps(maps, (m) => names.reduce((s, n) => s + (m.props.get(n) ?? 0), 0)) };
  };
  const fw = trees(() => true), tb = trees((w) => w.timber), yw = trees((w) => !!w.yew);
  add("firewood", `cut from any tree or fallen wood (Woodcutting): ${fw.maps}`);
  add("sound_timber", `cut from standing trees (${tb.names.length} kinds, with Woodcutting skill): ${tb.maps}`);
  add("yew_stave", `cut from yews (with Woodcutting skill): ${yw.maps}`);

  // Fish: the waters it bites in, when, from what Fishing level, and where those waters are.
  for (const f of FISH) {
    const waters = Object.entries(f.where).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0)).map(([w]) => w);
    const named = waters.map((w) => {
      if (w === "estuary") return "estuary: river mouths";
      const places = maps.filter((m) => m.waters.has(w));
      const names = [...new Set(places.flatMap((m) => [...m.waters.get(w)!].filter(Boolean)))];
      const list = names.length ? names.slice(0, 6).join(", ") + (names.length > 6 ? ` (+${names.length - 6})` : "") : `${places.length} maps`;
      return `${w}: ${list}`;
    });
    const line = `fished (Fishing ${f.min}, ${whenText(f)}) in ${waters.join(", ")}; ${named.join("; ")}`;
    add(f.id, line);
    add(`prime_${f.id}`, `${line} (a big one, with skill)`);
  }

  // Creatures: what they drop, and what their carcass gives, and the maps that spawn them.
  for (const [kind, def] of Object.entries(DEFS)) {
    const where = topMaps(maps, (m) => m.spawns.get(kind) ?? 0);
    for (const [item, chance] of def.loot?.items ?? []) add(item, `dropped by ${def.name} (${pct(chance)}): ${where}`);
    const c = def.carcass;
    if (c?.meat) {
      add(c.meat[0], `butchered from ${def.name} (up to ${c.meat[1]}): ${where}`);
      add(`prime_${c.meat[0]}`, `butchered from ${def.name}, cleanly (Butchery): ${where}`);
    }
    if (c?.hide) {
      add(c.hide, `skinned from ${def.name}: ${where}`);
      add(`prime_${c.hide}`, `skinned from ${def.name}, cleanly (Skinning): ${where}`);
    }
  }

  for (const [chest, items] of Object.entries(CHEST_CONTENTS)) for (const [id] of items) add(id, `in the chest ${chest}`);

  // People who give it in conversation (quest rewards and gifts).
  for (const [id, p] of Object.entries(PEOPLE)) {
    const seen = new Set<string>();
    const give = (e: Effect | undefined) => {
      if (!e?.give) return;
      const item = typeof e.give === "string" ? e.give : e.give[0];
      if (seen.has(item)) return;
      seen.add(item);
      add(item, `given by ${p.name} (${id}, ${placeName(townOf.get(id))})`);
    };
    for (const n of Object.values(p.talk.nodes)) {
      give(n.do);
      for (const o of (n.options ?? []) as Option[]) give(o.do);
    }
  }
  return src;
}

// ------------------------------------------------------------------ trade

const townOf = new Map<string, string>();
for (const [town, folk] of Object.entries(TOWNSFOLK)) for (const id of Object.keys(folk)) townOf.set(id, town);
for (const id of Object.keys(COUNTRYFOLK)) townOf.set(id, "country");
const placeName = (t: string | undefined) => (t === "country" ? "the country" : (t && TOWNS[t]?.name) || t || "?");

interface Deal { place: string; who: string; price: number; note: string; unit: number; gated?: boolean }

/** Everyone who sells each item to the player, and everyone who buys it, at the base price. */
function trades(opinion = 0, trading = 0): { sells: Map<string, Deal[]>; buys: Map<string, Deal[]> } {
  const sells = new Map<string, Deal[]>(), buys = new Map<string, Deal[]>();
  const push = (m: Map<string, Deal[]>, item: string, d: Deal) => {
    if (!m.has(item)) m.set(item, []);
    m.get(item)!.push(d);
  };
  for (const [id, p] of Object.entries(PEOPLE) as [string, PersonDef][]) {
    const place = placeName(townOf.get(id));
    if (p.shop) {
      const def = p.shop;
      const market = new Market({ def, memory: {}, opinion, trading, clock: 0 });
      const who = `${p.name} (${def.name})`;
      for (const w of def.sells) {
        if (!ITEMS[w.item]) continue;
        const note = [w.if ? "only at times" : "", w.opinion ? `kept for friends: opinion ${w.opinion}` : ""].filter(Boolean).join("; ");
        const price = market.askAt(w, 0);
        push(sells, w.item, { place, who, price, note, unit: price, gated: !!w.opinion });
      }
      for (const item of Object.keys(ITEMS)) {
        const each = market.offerAt(item, 0);
        if (each !== null) push(buys, item, { place, who, price: each, unit: each, note: def.buys?.some((b) => b.item === item) ? "" : "by kind" });
      }
    }
    // Trades in conversation, outside the shop window.
    for (const n of Object.values(p.talk.nodes)) {
      for (const o of (n.options ?? []) as Option[]) {
        if (o.buy && !o.do?.teach && ITEMS[o.buy.item]) {
          const qty = o.buy.qty ?? 1;
          push(sells, o.buy.item, { place, who: `${p.name} (in talk)`, price: o.buy.price, unit: o.buy.price / qty, note: qty > 1 ? `for ${qty}` : "" });
        }
        if (o.sell && ITEMS[o.sell.item]) push(buys, o.sell.item, { place, who: `${p.name} (in talk)`, price: o.sell.each, unit: o.sell.each, note: "" });
      }
    }
  }
  return { sells, buys };
}

// ------------------------------------------------------------------ grouping

const FISH_IDS = new Set(FISH.flatMap((f) => [f.id, `prime_${f.id}`]));

function groupOf(id: string, d: ItemDef): string {
  if (d.ammo) return "Arrows";
  if (d.tool || d.travels) return "Tools";
  if (d.slot === "main" || (d.slot === "off" && d.weapon)) return `Weapons: ${d.weapon ?? "other"}`;
  if (d.slot === "off") return "Shields";
  if (d.slot === "ring" || d.slot === "neck") return "Jewellery";
  if (d.slot) return `Armour: ${d.slot}`;
  if (d.spell) return "Scrolls";
  if (d.recipe) return "Recipes";
  if (d.draught) return "Potions";
  if (d.dish) return "Dishes";
  if (d.bait) return "Bait";
  if (FISH_IDS.has(id)) return "Fish";
  if (d.sort === "meat") return "Meat";
  if (d.sort === "hide") return "Hides and pelts";
  if (TROPHIES[id]) return "Trophies";
  if (d.forage) return `Foraged: ${kindName(d).toLowerCase()}`;
  if (WOOD_ITEMS[id]) return "Wood";
  if (BAGS[id]) return "Bags";
  if (d.heal) return "Provisions";
  return "Goods";
}

const GROUP_ORDER = ["Weapons", "Shields", "Armour", "Jewellery", "Arrows", "Tools", "Scrolls", "Recipes", "Potions", "Dishes",
  "Provisions", "Bait", "Fish", "Meat", "Hides and pelts", "Trophies", "Foraged", "Wood", "Bags", "Goods"];
const rank = (g: string) => {
  const i = GROUP_ORDER.findIndex((o) => g === o || g.startsWith(`${o}:`));
  return i < 0 ? GROUP_ORDER.length : i;
};

// ------------------------------------------------------------------ the report

const strip = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&#(\d+);/g, (_, c) => String.fromCharCode(+c)).trim();

/** Deals by place: "Aldermouth: Osric (Osric's Forge) 48, ...; Ashford: ...". */
function dealLines(deals: Deal[]): string[] {
  const byPlace = new Map<string, Deal[]>();
  for (const d of deals) byPlace.set(d.place, [...(byPlace.get(d.place) ?? []), d]);
  return [...byPlace].sort((a, b) => a[0].localeCompare(b[0])).map(([place, ds]) =>
    `${place}: ${ds.sort((a, b) => b.price - a.price).map((d) => `${d.who} ${d.price}c${d.note ? ` [${d.note}]` : ""}`).join(", ")}`);
}

/** "3 sellers, 11-12c". */
function summary(deals: Deal[], who: string): string {
  const lo = Math.min(...deals.map((d) => d.price)), hi = Math.max(...deals.map((d) => d.price));
  return `${deals.length} ${who}${deals.length > 1 ? "s" : ""}, ${lo === hi ? `${lo}c` : `${lo}-${hi}c`}`;
}

// ------------------------------------------------------------------ arbitrage

/** The best round trip in an item: bought from the cheapest seller (by the unit, leaving out stock kept for
 *  friends), sold to the dearest buyer. The market keeps it at a loss within a town, so any gain is between places. */
interface Arbitrage { id: string; buy: Deal; sell: Deal; gain: number; pct: number }

function arbitrage(id: string, sl: Deal[], bl: Deal[]): Arbitrage | null {
  const open = sl.filter((d) => !d.gated);
  if (!open.length || !bl.length) return null;
  const buy = open.reduce((a, b) => (b.unit < a.unit ? b : a));
  const sell = bl.reduce((a, b) => (b.unit > a.unit ? b : a));
  const gain = Math.round((sell.unit - buy.unit) * 10) / 10;
  return { id, buy, sell, gain, pct: buy.unit > 0 ? gain / buy.unit : 0 };
}

const coins = (n: number) => `${Math.round(n * 10) / 10}c`;
const signed = (n: number) => `${n > 0 ? "+" : ""}${coins(n)}`;
const share = (a: Arbitrage) => `${a.pct > 0 ? "+" : ""}${Math.round(a.pct * 100)}%`;
const route = (a: Arbitrage) =>
  `buy ${coins(a.buy.unit)} from ${a.buy.who}, ${a.buy.place}; sell ${coins(a.sell.unit)} to ${a.sell.who}, ${a.sell.place}`;

export interface ProductOptions {
  only?: string; all?: boolean; brief?: boolean; top?: number;
  /** Price as for someone the shopkeepers think this well of, with this level of Trading (default 0 and 0). */
  opinion?: number; trading?: number;
}

export function productStats(files: Files, opt: ProductOptions = {}): string[] {
  const maps = readMaps(files);
  const src = sources(maps);
  const { sells, buys } = trades(opt.opinion, opt.trading);
  const only = opt.only?.toLowerCase();

  const groups = new Map<string, string[]>();
  let untraded = 0;
  for (const [id, d] of Object.entries(ITEMS)) {
    const traded = sells.has(id) || buys.has(id);
    if (!traded) untraded++;
    if (!traded && !opt.all) continue;
    const g = groupOf(id, d);
    if (only && !g.toLowerCase().includes(only) && !id.includes(only) && !d.name.toLowerCase().includes(only)) continue;
    groups.set(g, [...(groups.get(g) ?? []), id]);
  }

  const lines: string[] = [];
  const arbs: Arbitrage[] = [];
  const add = (label: string, text: string) => text && lines.push(`    ${label.padEnd(9)}${label.length >= 9 ? " " : ""}${text}`);
  const sorted = [...groups].sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0]));
  for (const [g, ids] of sorted) {
    lines.push("", `====== ${g} (${ids.length}) ======`);
    for (const id of ids.sort((a, b) => ITEMS[a].value - ITEMS[b].value || ITEMS[a].name.localeCompare(ITEMS[b].name))) {
      const d = ITEMS[id];
      const flags = [d.keep ? "quest item: no one buys it" : "", d.stacks ? "stacks" : "", itemKind(d)].filter(Boolean).join(", ");
      lines.push("", `  ${d.name} (${id})  worth ${d.value}c  [${flags}]`);
      if (!opt.brief) add("", d.text);
      add("stats", statLines(d).map(strip).filter(Boolean).join("; "));
      if (d.dish) add("made", "cooked in the pot");
      else if (d.draught) add("made", "brewed in the pot");
      for (const s of src.get(id) ?? []) add("found", s);
      const sl = sells.get(id) ?? [], bl = buys.get(id) ?? [];
      if (sl.length) {
        add("sold", summary(sl, "seller"));
        for (const l of dealLines(sl)) add("", l);
      } else add("sold", "by no one");
      if (bl.length) {
        add("bought", summary(bl, "buyer"));
        for (const l of dealLines(bl)) add("", l);
      } else add("bought", "by no one");
      const a = arbitrage(id, sl, bl);
      if (a) {
        arbs.push(a);
        add("arbitrage", `${signed(a.gain)} (${share(a)}): ${route(a)}`);
      }
    }
  }
  if (arbs.length) {
    const top = opt.top ?? 15;
    const row = (a: Arbitrage) => `  ${signed(a.gain).padStart(8)} ${share(a).padStart(6)}  ${ITEMS[a.id].name} (${a.id}): ${route(a)}`;
    const gains = arbs.filter((a) => a.gain > 0);
    lines.push("", `====== Arbitrage (${arbs.length} product${arbs.length > 1 ? "s" : ""} both sold and bought; ${gains.length} at a profit) ======`);
    lines.push("Buy from the cheapest seller (by the unit, not stock kept for friends), sell to the dearest buyer, at base prices.");
    lines.push("", `Best, by coins gained:`);
    if (!gains.length) lines.push("  none: every product loses on the round trip");
    for (const a of [...gains].sort((x, y) => y.gain - x.gain || y.pct - x.pct).slice(0, top)) lines.push(row(a));
    if (gains.length) {
      lines.push("", `Best, by share gained:`);
      for (const a of [...gains].sort((x, y) => y.pct - x.pct || y.gain - x.gain).slice(0, top)) lines.push(row(a));
    }
    const losses = arbs.filter((a) => a.gain < 0);
    lines.push("", `Worst, by share lost:`);
    if (!losses.length) lines.push("  none: no product loses on the round trip");
    for (const a of [...losses].sort((x, y) => x.pct - y.pct || x.gain - y.gain).slice(0, top)) lines.push(row(a));
    if (losses.length) {
      lines.push("", `Worst, by coins lost:`);
      for (const a of [...losses].sort((x, y) => x.gain - y.gain || x.pct - y.pct).slice(0, top)) lines.push(row(a));
    }
  }
  const shown = sorted.reduce((n, [, ids]) => n + ids.length, 0);
  lines.push("", "====== Summary ======");
  lines.push(`${shown} products listed in ${sorted.length} groups; ${untraded} items no one sells or buys${opt.all ? " (listed too)" : " (--all to list them)"}.`);
  lines.push(opt.opinion || opt.trading
    ? `Prices for a player every shopkeeper thinks ${opt.opinion ?? 0} of, with Trading ${opt.trading ?? 0}, usual stock (the first unit). Trades in conversation keep their own prices.`
    : "Prices are base: a shopkeeper with no opinion of the player, no Trading, usual stock (the first unit, as the shop window shows a stranger).");
  return lines;
}
