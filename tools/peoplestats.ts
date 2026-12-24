// Everyone on the island, town by town, with what they offer the player: what they like as gifts, the quests
// they give, carry on or speak of, their shop and other trades, what they teach, and whether they would travel
// or work for the player. `npm run peoplestats` prints it (tools/peoplestats.mjs), to find those who have
// nothing to do with the player but talk. Everything is read from their conversations as the game has them.

import { COUNTRYFOLK, PEOPLE, TOWNSFOLK } from "../src/people/index";
import { QUESTS } from "../src/data/quests";
import { ITEMS } from "../src/rpg";
import type { Cond, Effect, ItemQty, Option, PersonDef } from "../src/talk";

interface Found {
  quests: { gives: Set<string>; moves: Set<string>; ends: Set<string>; speaks: Set<string> };
  teach: Set<string>;
  boost: Map<string, number>;
  recipes: Set<string>;
  spells: Set<string>;
  lore: Set<string>;
  foes: Set<string>;
  buildings: Set<string>;
  works: Set<string>;
  makes: Set<string>;
  gives: Set<string>;
  buys: Set<string>;
  sells: Set<string>;
  tastes: Set<string>;
  shop: boolean;
  join: boolean;
  employ: boolean;
  lodge: boolean;
  heal: boolean;
  paid: boolean;
  nodes: number;
  answers: number;
}

const itemName = (q: ItemQty) => {
  const [id, n] = typeof q === "string" ? [q, 1] : q;
  return `${ITEMS[id]?.name ?? id}${n > 1 ? ` x${n}` : ""}`;
};

function scanCond(c: Cond | undefined, f: Found) {
  if (!c) return;
  if (c.quest) f.quests.speaks.add(c.quest[0]);
  if (c.noQuest) f.quests.speaks.add(c.noQuest);
  if (c.questReady) f.quests.speaks.add(c.questReady);
  for (const a of c.any ?? []) scanCond(a, f);
}

function scanEffect(e: Effect | undefined, f: Found) {
  if (!e) return;
  if (e.quest) {
    const [id, step] = e.quest;
    const first = QUESTS[id] && Object.keys(QUESTS[id].steps)[0];
    (step === first ? f.quests.gives : step === "done" ? f.quests.ends : f.quests.moves).add(id);
  }
  if (e.improve) f.works.add(e.improve[1] === "larger" ? "makes them larger" : e.improve[1] === "bed" ? "beds" : ITEMS[e.improve[1]].name);
  if (e.teach) f.teach.add(e.teach);
  if (e.boost) f.boost.set(e.boost[0], Math.max(f.boost.get(e.boost[0]) ?? 0, e.boost[1]));
  if (e.recipe) f.recipes.add(e.recipe);
  if (e.spell) f.spells.add(e.spell);
  for (const h of [e.lore ?? []].flat()) f.lore.add(h);
  for (const k of Object.keys(e.foe ?? {})) f.foes.add(k);
  if (e.building) f.buildings.add(e.building);
  if (e.give) f.gives.add(itemName(e.give));
  if (e.coins && e.coins > 0) f.paid = true;
  if (e.join) f.join = true;
  if (e.employ) f.employ = true;
  if (e.lodge) f.lodge = true;
  if (e.heal) f.heal = true;
  if (e.tastes) f.tastes.add(e.tastes.who ?? "self");
}

function scan(p: PersonDef): Found {
  const f: Found = {
    quests: { gives: new Set(), moves: new Set(), ends: new Set(), speaks: new Set() },
    works: new Set(), makes: new Set(), teach: new Set(), boost: new Map(), recipes: new Set(), spells: new Set(), lore: new Set(), foes: new Set(),
    buildings: new Set(), gives: new Set(), buys: new Set(), sells: new Set(), tastes: new Set(),
    shop: false, join: false, employ: false, lodge: false, heal: false, paid: false, nodes: 0, answers: 0,
  };
  for (const s of p.talk.start) scanCond(s.if, f);
  for (const n of Object.values(p.talk.nodes)) {
    f.nodes++;
    scanEffect(n.do, f);
    for (const l of [n.say].flat()) if (typeof l !== "string") scanCond(l.if, f);
    for (const o of (n.options ?? []) as Option[]) {
      f.answers++;
      scanCond(o.if, f);
      scanEffect(o.do, f);
      if (o.do?.take && o.do.give && (o.do.coins ?? 0) < 0) f.makes.add(itemName(o.do.give));
      if (o.shop) f.shop = true;
      if (o.buy) f.buys.add(itemName([o.buy.item, o.buy.qty ?? 1]));
      if (o.sell) f.sells.add(itemName(o.sell.item));
    }
  }
  // Steps a quest's starter set are "gives"; a quest someone also carries on or ends is not merely spoken of.
  for (const id of [...f.quests.gives, ...f.quests.moves, ...f.quests.ends]) f.quests.speaks.delete(id);
  return f;
}

/** What counts as something to do with the player, beyond talk, gift-giving and working for their company. */
function meaningful(p: PersonDef, f: Found): string[] {
  const q = f.quests;
  const out: string[] = [];
  if (q.gives.size || q.moves.size || q.ends.size) out.push("quest");
  if (f.shop || f.buys.size || f.sells.size) out.push("trade");
  if (f.works.size) out.push("builds");
  if (f.makes.size) out.push("makes");
  if (f.teach.size || f.boost.size) out.push("teaches");
  if (f.recipes.size) out.push("recipes");
  if (f.spells.size) out.push("spells");
  if (f.lore.size) out.push("lore");
  if (f.foes.size) out.push("foes");
  if (f.buildings.size) out.push("buildings");
  if (f.join || p.companion) out.push("party");
  if (f.lodge || f.heal) out.push("inn");
  if (f.gives.size || f.paid) out.push("gifts");
  return out;
}

const list = (s: Iterable<string>) => [...s].join(", ");

function describe(p: PersonDef, f: Found): string[] {
  const out: string[] = [];
  const add = (label: string, text: string) => text && out.push(`    ${label.padEnd(9)}${text}`);
  const g = p.gifts;
  const likes = g ? [g.love?.length && `love ${list(g.love)}`, g.like?.length && `like ${list(g.like)}`, g.dislike?.length && `dislike ${list(g.dislike)}`, g.refuse?.length && `refuse ${list(g.refuse)}`].filter(Boolean).join("; ") : "(default: food and drink)";
  add("likes", likes || "(nothing set)");
  if (g?.hint) add("", `hint: "${g.hint}"`);
  const q = f.quests;
  add("quests", [q.gives.size && `gives ${list(q.gives)}`, q.moves.size && `carries on ${list(q.moves)}`, q.ends.size && `ends ${list(q.ends)}`, q.speaks.size && `speaks of ${list(q.speaks)}`].filter(Boolean).join("; "));
  if (p.shop) add("shop", `${p.shop.name} [${p.shop.kinds.join(", ")}]: sells ${p.shop.sells.length}, buys ${(p.shop.buys?.length ?? 0) + (p.shop.buysKinds?.length ? ` + kinds ${p.shop.buysKinds.join("/")}` : "")}`);
  if (f.sells.size || f.buys.size) add("trades", [f.buys.size && `sells you ${list(f.buys)}`, f.sells.size && `buys ${list(f.sells)}`].filter(Boolean).join("; "));
  add("teaches", [...f.teach, ...[...f.boost].filter(([s]) => !f.teach.has(s)).map(([s]) => s)].map((s) => (f.boost.has(s) ? `${s} (to ${f.boost.get(s)})` : s)).join(", "));
  add("recipes", list(f.recipes));
  add("spells", list(f.spells));
  add("lore", list(f.lore));
  add("foes", list(f.foes));
  add("builds", f.works.size ? `on the player's buildings: ${list(f.works)}` : "");
  add("makes", f.makes.size ? `from the player's goods: ${list(f.makes)}` : "");
  add("sells", f.buildings.size ? `buildings: ${list(f.buildings)}` : "");
  add("gives", [list(f.gives), f.paid ? "pays coin" : ""].filter(Boolean).join("; "));
  add("inn", [f.lodge && "lets a bed", f.heal && "serves meals"].filter(Boolean).join(", "));
  add("party", p.companion ? `joins the party${p.companion.paid ? " (paid)" : ""}` : "");
  add("company", p.work ? `works for the player${p.work.child ? " (child)" : ""}` : "");
  add("tells", f.tastes.size ? `tastes of ${list([...f.tastes].map((w) => (w === "self" ? "self" : PEOPLE[w]?.name ?? w)))}` : "");
  return out;
}

export function peopleStats(only?: string, bare = false): string[] {
  const lines: string[] = [];
  const groups: [string, Record<string, PersonDef>][] = [...Object.entries(TOWNSFOLK), ["country", COUNTRYFOLK]];
  const nothing: string[] = [];
  const workOnly: string[] = [];
  const thin: string[] = [];
  for (const [town, folk] of groups) {
    if (only && only !== town) continue;
    const rows: string[] = [];
    let none = 0;
    for (const id of Object.keys(folk).sort()) {
      const p = PEOPLE[id];
      const f = scan(p);
      const m = meaningful(p, f);
      const tag = m.length ? m.join(" ") : p.work ? "WORK ONLY" : "NOTHING";
      if (!m.length) {
        none++;
        (p.work ? workOnly : nothing).push(`${id} (${town})`);
      } else if (m.length === 1 && (m[0] === "gifts" || m[0] === "lore")) thin.push(`${id} (${town}: ${m[0]})`);
      if (bare && m.length) continue;
      rows.push("", `  ${id}: ${p.name}${p.title ? `, ${p.title}` : ""}  [${f.nodes} nodes, ${f.answers} answers]  — ${tag}`);
      rows.push(...describe(p, f));
    }
    lines.push("", `====== ${town} (${Object.keys(folk).length} people, ${none} with nothing for the player) ======`, ...rows);
  }
  lines.push("", "====== Summary ======");
  lines.push(`Nothing but talk and gifts (${nothing.length}): ${nothing.join(", ") || "none"}`);
  lines.push(`Only work for the player's company (${workOnly.length}): ${workOnly.join(", ") || "none"}`);
  lines.push(`Only a gift or a bit of lore (${thin.length}): ${thin.join(", ") || "none"}`);
  return lines;
}
