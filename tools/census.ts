// The census of the towns (src/data/towns.ts), run by the map compiler once every map is built: for
// each town whose census is on, every house has an interior, every bed there has a sleeper
// (or is let to travellers), every resident of an interior sleeps there, and the shops its
// people keep cover what the town needs. Towns with the census off get a one-line report.

import type { Landscape } from "../src/landscape";
import { PEOPLE } from "../src/people";
import { type ShopKind } from "../src/shop";
import { SHOP_KINDS } from "../src/data/shops";
import { TOWNS, TOWN_WARES } from "../src/data/towns";
import { stopsOf } from "../src/schedule";

/** The bed asset (interiors). */
const BED = "prp_019";
/** Outbuildings nobody lives or trades in: they need no interior (barns). */
const OUTBUILDINGS = new Set(["str_004"]);

interface MapLike {
  interior?: boolean;
  place?: { asset: string; id?: string; door?: { to: string } }[];
  door?: { to: string }[];
}

/** A town's interiors: those its buildings' doors lead to, and those they lead on to. */
function interiorsOf(start: string, maps: Record<string, MapLike>): Set<string> {
  const out = new Set<string>();
  const queue = [start];
  while (queue.length) {
    const m = maps[queue.shift()!];
    if (!m) continue;
    const next = [...(m.place ?? []).map((p) => p.door?.to), ...(m.interior ? (m.door ?? []).map((d) => d.to) : [])];
    for (const to of next) {
      if (to && maps[to]?.interior && !out.has(to)) {
        out.add(to);
        queue.push(to);
      }
    }
  }
  return out;
}

/** A building people could live or work in: a structure with a door, not a mountain or crag. */
function isHouse(landscape: Landscape, asset: string): boolean {
  const st = landscape.assets[asset]?.meta.structure;
  return !!st && !st.circles && !!st.doors?.length && !OUTBUILDINGS.has(asset);
}

export function census(maps: Record<string, MapLike>, landscape: Landscape): { errors: string[]; report: string[] } {
  const errors: string[] = [];
  const report: string[] = [];
  const sleepers = new Set<string>();
  const lets = new Set<string>();
  for (const p of Object.values(PEOPLE)) {
    for (const s of stopsOf(p)) if (s.sleep) sleepers.add(s.at);
    if (p.lets) lets.add(p.lets);
  }
  for (const [id, town] of Object.entries(TOWNS)) {
    const where = `census ${town.name}`;
    const src = maps[town.map];
    if (!src) {
      errors.push(`${where}: no map ${town.map}`);
      continue;
    }
    const inside = interiorsOf(town.map, maps);
    const here = new Set([town.map, ...inside]);
    const problems: string[] = [];
    // Houses without interiors.
    const houses = (src.place ?? []).filter((p) => isHouse(landscape, p.asset));
    const shut = houses.filter((p) => !p.door || !maps[p.door.to]);
    for (const p of shut) problems.push(`${p.id ?? p.asset} has no interior (door = { to = "int_…" })`);
    // Beds without sleepers.
    let beds = 0;
    for (const m of inside) {
      for (const p of maps[m].place ?? []) {
        if (p.asset !== BED) continue;
        beds++;
        if (!p.id) problems.push(`a bed in ${m} has no id`);
        else if (!sleepers.has(`${m}/${p.id}`) && !lets.has(`${m}/${p.id}`)) problems.push(`bed ${m}/${p.id} has nobody sleeping in it`);
      }
    }
    // Residents: whoever sleeps in the town's interiors.
    const residents = Object.entries(PEOPLE).filter(([, p]) => stopsOf(p).some((s) => s.sleep && here.has(s.at.split("/")[0])));
    // Shops kept by people whose day brings them here.
    const kinds = new Set<ShopKind>();
    for (const p of Object.values(PEOPLE)) {
      if (!p.shop || !stopsOf(p).some((s) => here.has(s.at.split("/")[0]))) continue;
      for (const k of p.shop.kinds) kinds.add(k);
    }
    const missing = town.needs.filter((k) => !kinds.has(k));
    for (const k of missing) problems.push(`no shop for ${k} (${SHOP_KINDS[k]})`);
    // Every town sells plain arrows (TOWN_WARES), at a shop whose keeper's day brings them here.
    for (const item of TOWN_WARES) {
      const sold = Object.values(PEOPLE).some((p) => p.shop?.sells.some((w) => w.item === item && !w.opinion && !w.if)
        && stopsOf(p).some((s) => here.has(s.at.split("/")[0])));
      if (!sold) problems.push(`nobody sells ${item} (every town must)`);
    }
    const others = [...kinds].filter((k) => !town.needs.includes(k)).length;
    if (town.others && others < town.others) problems.push(`${others} other kinds of shop besides those it needs; it wants ${town.others}`);
    const line = `${town.name}: ${houses.length} buildings (${shut.length} without interiors), ${beds} beds, ${residents.length} residents, shops ${[...kinds].sort().join(", ") || "none"}`;
    if (town.census) for (const e of problems) errors.push(`${where}: ${e}`);
    report.push(`${town.census ? "census" : "census off"} ${line}${town.census ? "" : ` (${problems.length} to do)`}`);
    void id;
  }
  return { errors, report };
}
