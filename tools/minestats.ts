// npm run minestats (tools/minestats.mjs): what mining gives, worked out with the game's own rules (work.ts,
// rocks.ts) and data (data/rocks.ts, data/minerals.ts). Worth is the items' plain worth, in copper.

import { CARATS, CARAT_ODDS, GEMS, type Gem, METALS, type Mineral, ingotId, oreId, roughId } from "../src/data/minerals";
import { GROUND, LOWLAND, RARITY, RICHNESS, ROCKS, ROCK_SITE, SLIDES } from "../src/data/rocks";
import { DAY_SECONDS } from "../src/daytime";
import { mulberry32 } from "../src/noise";
import { Rocks, groundOf, lastSlide, patchAt, slid } from "../src/rocks";
import { SMELTING, STRIKING } from "../src/data/smelting";
import { Hero, ITEMS, MAX_SKILL, isMade } from "../src/rpg";
import { MAX_SCHOOL } from "../src/magic";
import { SPELLS } from "../src/data/spells";
import { BUFFS } from "../src/data/enchanting";
import { givesOf } from "../src/enchantment";
import { enchantChance } from "../src/enchanting";
import { METAL_IDS, meltDown, melts, smeltOre } from "../src/smelt";
import { cutOdds } from "../src/gemcut";
import { type MakingCraft, type Plan, type Quality, formOf, formsOf, madeId, needsOf, vesselOf } from "../src/made";
import { make, makeChance, makeSecs, qualityShares } from "../src/making";
import { QUALITIES } from "../src/data/making";
import { chopSecs, cutWood, mineRock, mineSecs } from "../src/work";
import { trades } from "./trades";

interface MapIn { id: string; origin?: [number, number]; interior?: boolean; propAssets: string[]; props: number[]; named?: { prop: number }[] }
interface Site { map: string; index: number; x: number; y: number }

const AIM: Record<number, number> = { 1: 5, 10: 11, 25: 24, 50: 60 };
const TRIES = 2000;

const pad = (s: string | number, n: number) => String(s).padStart(n);
const row = (name: string, cells: (string | number)[], w = 9) => `  ${name.padEnd(28)}${cells.map((c) => pad(c, w)).join("")}`;
const num = (v: number) => (v < 10 ? v.toFixed(1) : String(Math.round(v)));

/** The mineral an item is of. */
const mineralOf = (id: string) => (Object.keys(RARITY) as Mineral[]).find((m) => id === `${m}_ore` || id.startsWith(`rough_${m}_`))!;

function strikes(rock: { kind: string; rich: number }, level: number, rng: () => number, n = TRIES) {
  let worth = 0;
  let finds = 0;
  let xp = 0;
  const of: Partial<Record<Mineral, number>> = {};
  const units: Record<string, number> = {};
  for (let i = 0; i < n; i++) {
    const h = mineRock(rock, level, rng);
    xp += h.xp;
    for (const [id, q] of h.goods) {
      finds++;
      worth += ITEMS[id].value * q;
      const m = mineralOf(id);
      of[m] = (of[m] ?? 0) + 1;
      units[m] = (units[m] ?? 0) + q;
    }
  }
  return { worth: worth / n, finds: finds / n, xp: xp / n, of, units };
}

/** The furnace: what a full load of each ore is worth and takes; and that no shop's goods, bought as cheaply as they ever are
 *  and put through it by the best smelter, sell for more than they cost, as metal or as coin. */
function furnaceLines(warn: string[], brief: boolean): string[] {
  const out: string[] = [];
  if (!brief) {
    const levels = [1, 10, 25, 50];
    out.push("A furnace load of 20 ingots: ore it takes, hours of the game, practice", row("", levels.map((l) => `lv ${l}`), 20));
    for (const m of METAL_IDS) {
      out.push(row(METALS[m].name, levels.map((l) => {
        const f = smeltOre({ [m]: SMELTING.load }, l);
        return `${f.load[oreId(m)]} / ${f.hours.toFixed(1)}h / ${Math.round(f.xp)}`;
      }), 20));
    }
  }
  const { sells, buys } = trades(100, MAX_SKILL);
  const most = (id: string) => Math.max(0, ...(buys.get(id) ?? []).map((d) => d.unit));
  // An ingot is worth the best of what a shop gives and what it strikes to.
  const worth = (id: string) => {
    const m = METAL_IDS.find((k) => ingotId(k) === id);
    const s = m && STRIKING[m];
    return Math.max(most(id), s ? s.coins / s.ingots : 0);
  };
  const N = SMELTING.load;
  let best = { id: "", share: 0 };
  let tried = 0;
  for (const [id, deals] of sells) {
    const m = METAL_IDS.find((k) => oreId(k) === id);
    const ingot = METAL_IDS.find((k) => ingotId(k) === id);
    if (!m && !ingot && !melts(id)) continue;
    tried++;
    const cost = Math.min(...deals.map((d) => d.unit));
    let got: number;
    if (ingot) got = worth(id);
    else {
      const f = m ? smeltOre({ [m]: N }, MAX_SKILL) : meltDown({ [id]: N }, MAX_SKILL);
      got = Object.entries(f.made).reduce((s, [i, n]) => s + worth(i) * n, 0) / (m ? f.load[id] : N);
    }
    if (got / cost > best.share) best = { id, share: got / cost };
    if (got >= cost) warn.push(`${ITEMS[id].name} costs ${num(cost)}c at best and is worth ${num(got)}c out of the furnace: buying it to melt or coin pays`);
  }
  out.push(`${brief ? "" : "\n"}${tried} shop goods could go in the furnace; the nearest to paying is ${best.id ? `${ITEMS[best.id].name}, which gives back ${Math.round(best.share * 100)}% of its price` : "none"}`);
  return out;
}

/** Cutting: what a rough stone is worth cut, on average, against rough, over the stones as they are found; the share spoiled. */
function cuttingLines(warn: string[]): string[] {
  const levels = [1, 5, 10, 25, 50];
  const share = (l: number, pick: (gem: Gem, carats: number) => boolean = () => true) => {
    let rough = 0, cut = 0, spoiled = 0, all = 0;
    for (const gem of Object.keys(GEMS) as Gem[]) {
      CARATS.forEach((carats, k) => {
        if (!pick(gem, carats)) return;
        const n = RARITY[gem] * CARAT_ODDS[k];
        const odds = cutOdds({ gem, carats }, l);
        const sum = odds.reduce((s, o) => s + o.p, 0);
        if (Math.abs(sum - 1) > 1e-9) warn.push(`the chances for a rough ${gem} of ${carats} add up to ${sum}`);
        all += n;
        rough += n * ITEMS[roughId(gem, carats)].value;
        for (const o of odds) {
          cut += n * o.p * (o.item ? ITEMS[o.item].value : 0);
          if (!o.item) spoiled += n * o.p;
        }
      });
    }
    return { pays: cut / rough, spoiled: spoiled / all };
  };
  const times = (pick?: (gem: Gem, carats: number) => boolean) => levels.map((l) => `x${share(l, pick).pays.toFixed(2)}`);
  const pays = levels.map((l) => share(l).pays);
  if (pays[0] > 1.15) warn.push(`cutting pays x${pays[0].toFixed(2)} at level 1: it should pay little or nothing`);
  if (pays[1] < 1) warn.push(`cutting pays x${pays[1].toFixed(2)} at level 5: it should pay from about there`);
  return ["Cutting gems: worth cut against rough, over the stones as they are found", row("", levels.map((l) => `lv ${l}`)), row("Any", times()),
    ...CARATS.map((c) => row(`${c} carat${c > 1 ? "s" : ""}`, times((_, k) => k === c))),
    row("Diamonds", times((g) => g === "diamond")), row("Nothing left", levels.map((l) => `${Math.round(100 * share(l).spoiled)}%`))];
}

/** Forging and bowyery: what the best things to make at each level bring in an hour of work, sold to a stranger's best shop with nobody
 *  having sold it any lately, over what the stuff would have fetched as it is (cut and dug oneself), or over what it costs in a shop.
 *  Beside it, what cutting the wood brings. (Arrows are sold a batch a time, so their price falls as they go.) */
function makingLines(warn: string[]): string[] {
  const levels = [1, 5, 10, 25, 50];
  const crafts: MakingCraft[] = ["smithing", "bowyery"];
  const plans: Plan[] = crafts.flatMap((c) => Object.entries(formsOf(c)).flatMap(([form, f]) => f.stuffs.map((stuff) => ({ form, stuff, gems: [] }))));
  const qualities = Object.keys(QUALITIES) as Quality[];
  const idOf = (p: Plan, quality: Quality) => formOf(p.form)!.batch?.item ?? madeId({ ...p, quality, enchantable: true });
  const { sells, buys } = trades(0, 0, plans.flatMap((p) => qualities.map((q) => idOf(p, q))).filter(isMade));
  const most = (id: string) => Math.max(0, ...(buys.get(id) ?? []).map((d) => d.unit));
  const least = (id: string) => Math.min(...(sells.get(id) ?? []).map((d) => d.unit));
  const rng = mulberry32(11);
  /** Copper an hour, with the stuff at `cost` each. Infinity-cost stuff can't be bought. */
  const hourly = (p: Plan, level: number, cost: (id: string) => number) => {
    const chance = makeChance(p, level);
    const shares = qualityShares(chance);
    const batch = formOf(p.form)!.batch;
    const good = batch ? batch.qty * most(batch.item) * (1 - 0.005 * batch.qty) : qualities.reduce((s, q) => s + shares[q] * most(idOf(p, q)), 0);
    let spoiled = 0;
    let n = 0;
    // What failures cost and save, tried out.
    for (let i = 0; i < 300; i++) {
      const got = make(p, -1000, rng);
      if (got.made) continue;
      n++;
      spoiled += Object.entries(got.spent).reduce((s, [id, k]) => s + cost(id) * k, 0) - (batch ? got.qty * most(batch.item) : 0);
    }
    const all = Object.entries(needsOf(p)).reduce((s, [id, k]) => s + cost(id) * k, 0);
    return ((chance * (good - all) - (1 - chance) * (spoiled / n)) * 3600) / makeSecs(p, level);
  };
  const TREES = ["Ash", "Yew"];
  const wood = (level: number) => {
    let sum = 0;
    for (const t of TREES) for (let i = 0; i < 4000; i++) for (const [id, k] of cutWood(t, level, rng).goods) sum += most(id) * k;
    return ((sum / (4000 * TREES.length)) * 3600) / chopSecs(level);
  };
  const cut = levels.map(wood);
  const out = ["Making things: copper an hour of work, over what the stuff would fetch as it is (own) or costs in a shop (bought); the best at each level", row("", levels.map((l) => `lv ${l}`), 34),
    row("Cutting wood", cut.map((v) => Math.round(v)), 34)];
  for (const c of crafts) {
    for (const [name, cost] of [["own", most], ["bought", least]] as const) {
      out.push(row(`${c}, ${name}`, levels.map((l, i) => {
        const best = plans.filter((p) => formOf(p.form)!.craft === c).map((p) => ({ p, v: hourly(p, l, cost) })).filter((x) => Number.isFinite(x.v)).reduce((a, x) => (x.v > a.v ? x : a), { p: plans[0], v: -Infinity });
        if (name === "bought" && best.v >= cut[i]) warn.push(`${c} from bought stuff brings ${Math.round(best.v)}c an hour at level ${l} (${best.p.form}, ${best.p.stuff}), and cutting wood ${Math.round(cut[i])}c`);
        if (best.v === -Infinity) return "-";
        return `${Math.round(best.v)} ${best.p.stuff === "plain" ? "" : `${best.p.stuff} `}${best.p.form}`;
      }), 34));
    }
  }
  return out;
}

/** Enchanting: the chance for easy, middling and great spells, with good stones that suit them and with none; and the best a master can make
 *  beside the best gear there is, by slot, in the points companions choose by (Hero.gearScore). */
function enchantingLines(warn: string[]): string[] {
  const levels = [1, 10, 25, 50];
  const tries: [string, string, string[]][] = [["Spark on iron", "spark", ["ruby", "ruby"]], ["Fireball on iron", "fireball", ["ruby_5_good", "ruby"]], ["Meteor on iron", "meteor", ["ruby_8_fine", "ruby_5_good"]]];
  const at = (stuff: string, id: string, gems: string[], l: number) => enchantChance({ form: "long_sword", stuff, quality: "good", gems, enchantable: true }, [id], { level: l, school: () => Math.min(MAX_SCHOOL, l) }).chance;
  const pc = (n: number) => `${Math.round(100 * n)}%`;
  const out = ["Enchanting: the chance of it, with the school at the same level", row("", levels.map((l) => `lv ${l}`))];
  for (const [name, id, gems] of tries) {
    out.push(row(`${name}, matched`, levels.map((l) => pc(at("iron", id, gems, l)))), row(`${name}, no stones`, levels.map((l) => pc(at("iron", id, [], l)))));
  }
  out.push(row("Meteor on mithril, matched", levels.map((l) => pc(at("mithril", "meteor", ["ruby_8_fine", "ruby_5_good"], l)))));
  const first = at("iron", "spark", ["ruby", "ruby"], 1);
  if (first < 0.25 || first > 0.4) warn.push(`the easiest matched enchantment takes ${pc(first)} of the time at level 1: it should be about 30%`);
  if (at("iron", "meteor", ["ruby_8_fine", "ruby_5_good"], 25) > 0.9) warn.push("the hardest enchantment is near certain well before mastery");
  // Everything one piece or two of magic can make of each form, against what is found and sold.
  const best = new Map<string, { id: string; v: number }>();
  const found = new Map<string, { id: string; v: number }>();
  const plain = new Map<string, { id: string; v: number }>();
  const put = (m: typeof best, key: string, id: string) => {
    const v = Hero.gearScore(id) + (ITEMS[id].edge?.harm?.damage ?? 0) * 1.5 + (ITEMS[id].edge?.burst?.share ?? 0) * 20;
    if (v > (m.get(key)?.v ?? -1)) m.set(key, { id, v });
  };
  const magics = [...Object.keys(SPELLS), ...Object.keys(BUFFS)];
  for (const f of [...Object.entries(formsOf("smithing")), ...Object.entries(formsOf("bowyery"))]) {
    if (f[1].batch || f[1].group === "Tools") continue;
    const vessel = vesselOf(f[0]);
    for (const stuff of f[1].stuffs) put(plain, f[1].weapon ?? f[1].slot!, madeId({ form: f[0], stuff, quality: "masterly", gems: [], enchantable: false }));
    for (const m of magics) for (const n of ["", ...Object.keys(BUFFS)]) {
      if (m === n || !givesOf({ id: m, strength: 100 }, vessel)) continue;
      const stuff = f[1].stuffs.includes("mithril") ? "mithril" : f[1].stuffs.at(-1)!;
      put(best, f[1].weapon ?? f[1].slot!, madeId({ form: f[0], stuff, quality: "masterly", gems: [], enchantable: false, magic: [m, n].filter(Boolean).map((id) => ({ id, strength: n ? 100 : 125 })) }));
    }
  }
  for (const [id, d] of Object.entries(ITEMS)) if (d.slot) put(found, d.weapon ?? d.slot, id);
  out.push("", "The best a master can make, beside the best found or sold (attack, defence and magic, in points)");
  for (const [slot, b] of best) {
    const f = found.get(slot)!;
    out.push(`  ${slot.padEnd(11)}${pad(num(b.v), 5)}  (${num(plain.get(slot)!.v)} without) ${ITEMS[b.id].name.padEnd(56)}${pad(num(f.v), 5)}  ${ITEMS[f.id].name}`);
    if (b.v > f.v * 1.35 && b.v > f.v + 8) warn.push(`a master's ${ITEMS[b.id].name} is worth ${num(b.v)} points, and the best ${slot} there is, ${ITEMS[f.id].name}, ${num(f.v)}`);
  }
  return out;
}

export function mineStats(maps: MapIn[], opts: { levels?: number[]; nights: number; brief?: boolean }): string[] {
  const levels = opts.levels ?? [1, 10, 25, 50];
  const out: string[] = [];
  const warn: string[] = [];
  const rng = mulberry32(7);

  const sites: Site[] = [];
  for (const m of maps) {
    const named = new Set((m.named ?? []).map((n) => n.prop));
    for (let i = 0; i < m.props.length; i += 4) {
      if (m.propAssets[m.props[i]] !== ROCK_SITE || named.has(i / 4)) continue;
      const [ox, oy] = m.interior ? [0, 0] : m.origin!;
      sites.push({ map: m.id, index: i / 4, x: m.props[i + 2] + ox, y: m.props[i + 3] + oy });
    }
  }

  // What stands on each stretch of country, over the nights (every fifth, as few change in one).
  const rocks = new Rocks(12345);
  const grounds = [...GROUND, LOWLAND];
  const count = new Map(grounds.map((g) => [g, { sites: 0, kinds: {} as Record<string, number>, rich: RICHNESS.map(() => 0), all: 0 }]));
  for (const s of sites) count.get(groundOf(s.map))!.sites++;
  for (let night = 0; night < opts.nights; night += 5) {
    for (const s of sites) {
      const c = count.get(groundOf(s.map))!;
      const r = rocks.at(s.map, s.index, s.x, s.y, night * 24 + SLIDES.hour + 1);
      const k = `${r.kind}/${r.rich}`;
      c.kinds[k] = (c.kinds[k] ?? 0) + 1;
      c.rich[r.rich]++;
      c.all++;
    }
  }

  // Worth of each kind at each richness and level, once.
  const worth = new Map<string, ReturnType<typeof strikes>>();
  const at = (kind: string, rich: number, level: number) => {
    const k = `${kind}/${rich}/${level}`;
    let v = worth.get(k);
    if (!v) worth.set(k, (v = strikes({ kind, rich }, level, rng)));
    return v;
  };
  const mean = (list: [string, number][], level: number, f: (s: ReturnType<typeof strikes>) => number) => {
    let sum = 0;
    let n = 0;
    for (const [k, c] of list) {
      const [kind, rich] = k.split("/");
      sum += f(at(kind, +rich, level)) * c;
      n += c;
    }
    return n ? sum / n : 0;
  };
  const everywhere = grounds.flatMap((g) => Object.entries(count.get(g)!.kinds));

  out.push("A strike, on the island's rocks as they lie", row("", levels.map((l) => `lv ${l}`)));
  out.push(row("finds something", levels.map((l) => `${Math.round(mean(everywhere, l, (s) => s.finds) * 100)}%`)));
  out.push(row("worth", levels.map((l) => `${num(mean(everywhere, l, (s) => s.worth))}c`)));
  out.push(row("seconds", levels.map((l) => mineSecs(l).toFixed(1))));
  out.push(row("worth a game hour", levels.map((l) => `${Math.round((mean(everywhere, l, (s) => s.worth) * DAY_SECONDS) / 24 / mineSecs(l))}c`)));
  out.push(row("practice", levels.map((l) => num(mean(everywhere, l, (s) => s.xp)))));
  for (const l of levels) {
    const w = mean(everywhere, l, (s) => s.worth);
    if (AIM[l] && (w < AIM[l] * 0.7 || w > AIM[l] * 1.4)) warn.push(`a strike at level ${l} is worth ${num(w)}c: the aim is ${AIM[l]}c`);
  }

  out.push("", "By country: worth a strike", row("", ["boulders", ...levels.map((l) => `lv ${l}`)]));
  for (const g of grounds) {
    const c = count.get(g)!;
    if (c.sites) out.push(row(g.name, [c.sites, ...levels.map((l) => `${num(mean(Object.entries(c.kinds), l, (s) => s.worth))}c`)]));
  }

  if (!opts.brief) {
    const all = Object.values(count.get(LOWLAND)!.kinds).length ? everywhere.reduce((s, [, n]) => s + n, 0) : 1;
    out.push("", "By rock: worth a strike on fair ground, and its share of all rocks", row("", ["share", ...levels.map((l) => `lv ${l}`)]));
    for (const [k, r] of Object.entries(ROCKS)) {
      const n = everywhere.filter(([x]) => x.startsWith(`${k}/`)).reduce((s, [, c]) => s + c, 0);
      out.push(row(r.name, [`${((100 * n) / all).toFixed(1)}%`, ...levels.map((l) => `${num(at(k, 1, l).worth)}c`)]));
      if (!n) warn.push(`${r.name} never stands anywhere`);
    }
    out.push("", "Each mineral: finds in a thousand strikes", row("", levels.map((l) => `lv ${l}`)));
    for (const m of Object.keys(RARITY) as Mineral[]) out.push(row(m, levels.map((l) => (1000 * mean(everywhere, l, (s) => (s.of[m] ?? 0) / TRIES)).toFixed(1))));
    out.push("", "Commonest rocks by country");
    for (const g of grounds) {
      const c = count.get(g)!;
      const by: Record<string, number> = {};
      for (const [k, n] of Object.entries(c.kinds)) by[k.split("/")[0]] = (by[k.split("/")[0]] ?? 0) + n;
      const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, n]) => `${ROCKS[k].name} ${Math.round((100 * n) / c.all)}%`);
      if (c.all) out.push(`  ${g.name}: ${top.join(", ")}`);
    }
    // For a smith or a jeweller: strikes to find an ingot's worth of ore.
    out.push("", "Strikes to an ingot (one hand, any rock)", row("", levels.map((l) => `lv ${l}`)));
    for (const [m, d] of Object.entries(METALS)) {
      out.push(row(d.name, levels.map((l) => {
        const units = mean(everywhere, l, (s) => (s.units[m] ?? 0) / TRIES);
        return units ? Math.round(d.perIngot / units) : "-";
      })));
    }
    const moon = levels.map((l) => Math.round(METALS.mithril.perIngot / ((at("moonvein", 1, l).units.mithril ?? 0) / TRIES)));
    out.push(row("Mithril, from Moonvein", moon));
  }

  // A rich patch against a poor one, all kinds as they lie.
  for (const l of levels) {
    const rich = mean(everywhere.filter(([k]) => k.endsWith("/2") && ROCKS[k.split("/")[0]].shape !== "plain"), l, (s) => s.worth);
    const usual = mean(everywhere, l, (s) => s.worth);
    if (!opts.brief) out.push(`${l === levels[0] ? "\n" : ""}A rich patch's marked rocks at level ${l}: ${num(rich)}c, ${(rich / usual).toFixed(1)} times the usual`);
  }

  // How long rocks lie between slides.
  const patches = new Map(sites.map((s) => { const p = patchAt(s.map, s.x, s.y); return [`${p.salt},${p.cx},${p.cy}`, p] as const; }));
  let falls = 0;
  let never = 0;
  const nights = 400;
  for (const p of patches.values()) {
    for (let n = 0; n < nights; n++) if (slid(12345, p, n)) falls++;
    if (lastSlide(12345, p, nights * 24) < 0) never++;
  }
  const every = (patches.size * nights) / falls;
  out.push("", `${sites.length} boulders in ${patches.size} patches; a patch slides once in ${every.toFixed(1)} days${never ? `; ${never} not in ${SLIDES.back} nights` : ""}`);
  if (every < 12 || every > 16) warn.push(`a patch slides once in ${every.toFixed(1)} days: it should be 12 to 16`);

  out.push("", ...cuttingLines(warn));
  out.push("", ...furnaceLines(warn, !!opts.brief));
  out.push("", ...makingLines(warn));
  out.push("", ...enchantingLines(warn));

  out.push("", ...(warn.length ? warn.map((w) => `WARNING ${w}`) : ["No warnings."]));
  return out;
}
