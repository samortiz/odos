// The census of the towns (src/data/towns.ts), run by the map compiler once every map is built: for
// each town whose census is on, every house has an interior, every bed there has a sleeper
// (or is let to travellers), every resident of an interior sleeps there, and the shops its
// people keep cover what the town needs. Every craft of the mines has teachers in three towns. Towns with the census off get a one-line report. The
// buildings the player can buy (src/data/company.ts) are checked here too (checkBuildings): their
// beds wait for the player and whoever they hire, so nobody need sleep in them.

import type { Landscape } from "../src/landscape";
import { DESK, OWNER_BED, isBunk } from "../src/company/company";
import { BUILDINGS } from "../src/data/company";
import { INNS } from "../src/data/hirelings";
import { PEOPLE } from "../src/people";
import { type ShopKind } from "../src/market";
import { SHOP_KINDS } from "../src/data/shops";
import { TOWNS, TOWN_WARES } from "../src/data/towns";
import { stopsOf } from "../src/schedule";
import type { SkillId } from "../src/rpg";
import type { PersonDef } from "../src/talk";

/** Outbuildings nobody lives or trades in: they need no interior (barns). */
const OUTBUILDINGS = new Set(["str_004"]);

/** The crafts it must be easy to find a teacher for. */
const CRAFTS: SkillId[] = ["mining", "smelting", "gemcutting", "smithing", "bowyery", "enchanting"];

/** The trades someone teaches from nothing. */
function taughtBy(p: PersonDef): Set<SkillId> {
  const out = new Set<SkillId>();
  for (const node of Object.values(p.talk?.nodes ?? {})) for (const o of node.options ?? []) if (o.do?.teach) out.add(o.do.teach);
  return out;
}

interface MapLike {
  interior?: boolean;
  place?: { asset: string; id?: string; door?: { to: string; needs?: string } }[];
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
  const teachers: Record<string, { name: string; town: string }[]> = {};
  const sleepers = new Set<string>();
  const lets = new Set<string>();
  for (const p of Object.values(PEOPLE)) {
    for (const s of stopsOf(p)) if (s.sleep) sleepers.add(s.at);
    if (p.lets) lets.add(p.lets);
  }
  for (const inn of Object.values(INNS)) for (const p of inn.places) sleepers.add(p.bed);
  for (const b of Object.values(BUILDINGS)) {
    for (const room of b.rooms) {
      sleepers.add(`${room}/${OWNER_BED}`);
      for (let i = 1; i <= b.bunks; i++) sleepers.add(`${room}/bunk_${i}`);
    }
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
        if (landscape.assets[p.asset]?.meta.furniture !== "bed") continue;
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
    for (const [name, p] of Object.entries(PEOPLE)) {
      if (!stopsOf(p).some((s) => s.sleep && here.has(s.at.split("/")[0]))) continue;
      for (const skill of taughtBy(p)) (teachers[skill] ??= []).push({ name, town: id });
    }
  }
  // The crafts of the mines are each taught from nothing by three people or more, in three towns or more.
  for (const skill of CRAFTS) {
    const who = teachers[skill] ?? [];
    const towns = new Set(who.map((w) => w.town)).size;
    if (who.length < 3 || towns < 3) errors.push(`census: ${skill} is taught from nothing by ${who.map((w) => `${w.name} (${w.town})`).join(", ") || "nobody"}: it wants three people in three towns`);
  }
  return { errors, report };
}

/** Each building the player can buy: in its place on its map, behind a door that needs its flag,
 *  with a bunk for everyone it is said to sleep, the player's own bed, the desk, a hearth, a table
 *  and one chest (its store); sold by someone who has an answer that sells it; and one in every town. */
export function checkBuildings(maps: Record<string, MapLike>, landscape: Landscape): string[] {
  const errors: string[] = [];
  for (const [id, b] of Object.entries(BUILDINGS)) {
    const fail = (what: string) => errors.push(`building ${id}: ${what}`);
    const door = maps[b.map]?.place?.find((p) => p.id === id)?.door;
    if (!door) fail(`no place ${id} with a door in ${b.map}`);
    else if (door.to !== b.rooms[0]) fail(`its door leads to ${door.to}, not ${b.rooms[0]}`);
    else if (door.needs !== b.flag) fail(`its door needs ${JSON.stringify(b.flag)} (door = { needs = "${b.flag}" })`);
    if (b.town && TOWNS[b.town]?.map !== b.map) fail(`${b.map} is not the town ${b.town}`);
    const missing = b.rooms.filter((r) => !maps[r]?.interior);
    for (const r of missing) fail(`no interior ${r}`);
    if (missing.length) continue;
    const things = b.rooms.flatMap((r) => maps[r].place ?? []);
    const kind = (k: string) => things.filter((p) => landscape.assets[p.asset]?.meta.furniture === k);
    const beds = kind("bed").map((p) => p.id ?? "");
    const want = Array.from({ length: b.bunks }, (_, i) => `bunk_${i + 1}`);
    const bunks = beds.filter(isBunk);
    if (bunks.length !== b.bunks || want.some((w) => !bunks.includes(w))) fail(`sleeps ${b.bunks}, but its bunks are ${bunks.join(", ") || "none"}`);
    if (beds.filter((x) => x === OWNER_BED).length !== 1) fail(`it needs one bed with the id ${OWNER_BED}`);
    for (const x of beds) if (x !== OWNER_BED && !isBunk(x)) fail(`bed ${JSON.stringify(x)} is nobody's`);
    if (kind("desk").filter((p) => p.id === DESK).length !== 1) fail(`it needs one desk with the id ${DESK}`);
    if (!kind("hearth").length) fail("it has no hearth");
    if (!kind("table").length) fail("it has no table");
    if (kind("chest").length !== 1) fail(`it needs one chest, the store, and has ${kind("chest").length}`);
    const sells = Object.values(PEOPLE[b.seller]?.talk.nodes ?? {}).some((n) => n.options?.some((o) => o.do?.building === id));
    if (!sells) fail(`${b.seller} has no answer that sells it`);
  }
  for (const town of Object.keys(TOWNS)) if (!Object.values(BUILDINGS).some((b) => b.town === town)) errors.push(`building: none for sale in ${town}`);
  return errors;
}
