// The compiler's checks on the rocks (src/data/rocks.ts): every kind can be drawn and mined, and every
// stretch of country names maps and kinds there are.

import { GEMS, METALS, oreId, roughId, type Gem, type Metal } from "../src/data/minerals";
import { GROUND, MINING, RARITY, ROCKS, ROCK_SHAPES, ROCK_SITE, ROCK_STATES } from "../src/data/rocks";
import type { Landscape } from "../src/landscape";
import { ITEMS } from "../src/rpg";

export function checkRocks(landscape: Landscape, maps: string[]): string[] {
  const out: string[] = [];
  const ramps = landscape.ground?.ramps ?? {};
  if (!landscape.assets[ROCK_SITE]) out.push(`rocks: no asset ${ROCK_SITE}`);
  for (const id of Object.values(ROCK_SHAPES)) {
    const states = landscape.assets[id]?.meta.states ?? {};
    for (const s of Object.values(ROCK_STATES)) if (!states[s]) out.push(`rocks: ${id} has no state ${s}`);
  }
  for (const [kind, r] of Object.entries(ROCKS)) {
    const roles = landscape.assets[ROCK_SHAPES[r.shape]]?.meta.materials ?? {};
    for (const [role, material] of Object.entries(r.paint)) {
      if (!roles[role]) out.push(`rocks: ${kind} paints ${role}, which a ${r.shape} rock has not got`);
      if (!ramps[material]) out.push(`rocks: ${kind} is painted ${material}, which is not in the palette`);
    }
    const shares = Object.values(r.main).reduce((a, b) => a + b, 0);
    if (shares > 1) out.push(`rocks: ${kind}'s own finds add up to ${shares}, more than 1`);
    for (const m of Object.keys(r.main)) if (!(m in RARITY)) out.push(`rocks: ${kind} gives ${m}, which has no RARITY`);
  }
  for (const m of Object.keys(RARITY)) {
    const id = m in METALS ? oreId(m as Metal) : roughId(m as Gem, 1);
    if (!(m in METALS) && !(m in GEMS)) out.push(`rocks: ${m} is no metal or gem`);
    else if (!ITEMS[id]) out.push(`rocks: no item ${id}`);
    if (m in METALS && !MINING.amount[m]) out.push(`rocks: MINING.amount leaves out ${m}`);
  }
  const seen = new Set<string>();
  for (const g of GROUND) {
    for (const m of g.maps) {
      if (!maps.includes(m)) out.push(`rocks: ${g.name} names a map ${m}, which there is not`);
      if (seen.has(m)) out.push(`rocks: ${m} is in two stretches of country`);
      seen.add(m);
    }
    for (const k of Object.keys(g.of)) if (!ROCKS[k]) out.push(`rocks: ${g.name} names a rock ${k}, which there is not`);
  }
  return out;
}
