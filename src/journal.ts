// The journal: everything the player has found out, for the almanac (almanac.ts) to show.
// Who they have seen and where, every conversation word for word, the creatures and where
// they roam, the waters fished and what came out of them, every item come across and where
// from, what each shop asked and paid when last visited, and who offered to teach what.
//
// The game records into it as things happen (game.ts); it is saved with what people remember
// (People in talk.ts), so it goes into the autosave and the save slots with them. Nothing in
// it is worked out from the game's data alone: it is what the player has seen and heard. It also
// keeps the kitchen's book: every mix tried in the pot (recipes.ts), what it made or why it
// failed, and the hints about brewing people have told (potions.ts, HINTS).

import { kindId } from "./made";
import type { Ailment, DamageKind, SheetKey } from "./defs";
import { ITEMS, type SkillId, type Waters } from "./rpg";
import type { Shop } from "./shop";
import type { SpellId } from "./magic";
import type { GiftMatch, Reaction } from "./gifts";
import { type Mode, keyResult, recipeKey } from "./recipes";
import { HINTS } from "./data/potion_recipes";
import { type Option, type PersonDef, type Talk, buyPrice, sellPrice } from "./talk";
import { Explored } from "./explored";

/** Where something was seen: the map, and a word on whereabouts in it. */
export interface Place {
  map: string;
  mapName: string;
  /** "the north side", "the middle"; empty indoors. */
  area: string;
  /** Where in the map (its metres), for showing it on a small map; absent in older saves. */
  at?: [number, number];
}

/** One line of a conversation: what they said, what the player said, or what happened. */
export type LogLine = [who: "them" | "you" | "note", text: string];

export interface TalkLog {
  /** Play time it began (Journal.clock). */
  at: number;
  where: string;
  lines: LogLine[];
}

export interface PersonEntry {
  name: string;
  title?: string;
  /** Their sheet and colours, for their picture. */
  kind: SheetKey;
  variant: string;
  first: number;
  seen: number;
  place: Place;
  /** Every conversation, oldest first. */
  log: TalkLog[];
}

export interface CreatureEntry {
  first: number;
  seen: number;
  variant: string;
  /** Where they have been seen, by map. */
  places: Record<string, Place & { seen: number }>;
  /** Ailments it has left on the player. */
  inflicts?: Ailment[];
  /** How it took the player's blows, by kind, where that was not plain (defs.ts, resist). */
  resists?: Partial<Record<DamageKind, number>>;
  /** Tricks the player has seen it use (almanac.ts, TRICKS). */
  tricks?: string[];
}

/** A plant the player has come close enough to know (data/plants.ts, PLANTS: by its name). */
export interface PlantEntry {
  first: number;
  seen: number;
  /** Where it has been seen, by map: the last one seen there. */
  places: Record<string, Place & { seen: number }>;
}

export interface WaterEntry {
  name: string;
  kind: Waters;
  place: Place;
  first: number;
  /** Fish landed here, by item id. */
  caught: Record<string, number>;
}

/** A price seen, in copper apiece (opinion included, as it was then). */
export interface Price {
  each: number;
  at: number;
}

export interface ItemEntry {
  first: number;
  /** Where the player's have come from ("Loot: Goblin", "Fishing: Millbrook Lake"), and how many. */
  sources: Record<string, number>;
  /** People who sell it, and what they asked. */
  sells: Record<string, Price>;
  /** People who buy it, and what they would pay. */
  buys: Record<string, Price>;
}

/** A spell written into the book: how (a scroll, or a person's id), when, and how often cast. */
export interface SpellEntry {
  from: string;
  at: number;
  casts: number;
}

/** Someone offered to teach a skill. */
export interface TeachOffer {
  /** What the player could answer ("Buy a rod and learn (40c)"). */
  text: string;
  /** Copper, as offered; null when only asking about it was offered. */
  price: number | null;
  at: number;
}

/** A mix put in the pot (recipes.ts): what it made (null: nothing, and why), and how the
 *  player came by it: "tried", "written" (read from a recipe item), or the person who taught it.
 *  A dish is kept once, by its pattern (`dishKey`): `result` is the dish, `items` the last mix
 *  that made it (or the one taught). */
export interface RecipeEntry {
  mode: Mode;
  items: string[];
  result: string | null;
  why?: string;
  from: string;
  at: number;
  /** Times made (or, for a failure, tried). */
  made: number;
}

/** Conversations kept per person, and lines per conversation. */
/** What the player has learned of a person's tastes, kept even if they later sour. */
export interface TasteEntry {
  /** Who let slip what they like in general (their taste's `hint`): their own id, or another's. */
  hint?: string;
  /** What has been said of what they love, like, dislike or won't take: item ids or "@groups",
   *  and who said it. */
  told: Record<GiftMatch, { r: Reaction; from: string }>;
  /** Every gift offered, oldest first: the item, how it went down, the opinion it moved. */
  gifts: { item: string; r: Reaction | "bribe" | "raw"; by: number; at: number }[];
}

const MAX_GIFTS = 40;

const MAX_TALKS = 60;
const MAX_LINES = 120;

export type JournalData = ReturnType<Journal["toJSON"]>;

/** A pin the player has put in the island map, and what they called it. */
export interface Pin {
  x: number;
  y: number;
  name: string;
}

export class Journal {
  /** Seconds of play, for "seen 5 min ago". */
  clock = 0;
  people: Record<string, PersonEntry> = {};
  creatures: Partial<Record<SheetKey, CreatureEntry>> = {};
  /** Plants that can be foraged, by name (data/plants.ts, PLANTS), once seen close to. */
  plants: Record<string, PlantEntry> = {};
  /** Kinds of rock (data/rocks.ts, ROCKS), once seen close to. */
  rocks: Record<string, PlantEntry> = {};
  /** Waters fished, by "<map>/<name>". */
  waters: Record<string, WaterEntry> = {};
  items: Record<string, ItemEntry> = {};
  /** Offers to teach, by skill and then person. */
  offers: Partial<Record<SkillId, Record<string, TeachOffer>>> = {};
  /** Who taught each skill learned from someone. */
  learned: Partial<Record<SkillId, string>> = {};
  /** Spells learned and cast (spells known from the start have no entry until cast). */
  spells: Partial<Record<SpellId, SpellEntry>> = {};
  /** Shops visited: when, and whole kinds of things they buy ("arms", "any"). */
  shops: Record<string, { at: number; kinds: string[] }> = {};
  /** Every recipe known, by its key (recipes.ts: "dish:<dish>", "potion:<recipe>"), and every
   *  mix that failed, by its ingredients (recipeKey). */
  recipes: Record<string, RecipeEntry> = {};
  /** Hints about brewing people have told (potions.ts HINTS): who told each. */
  lore: Record<string, string> = {};
  /** How creatures take kinds of harm, as people have told it ("troll:pierce"): who told each. */
  foes: Record<string, string> = {};
  /** What the player knows of each person's tastes in gifts, by person id. */
  tastes: Record<string, TasteEntry> = {};
  /** The ground the player has been near, for the island map (explored.ts). */
  explored = new Explored();
  /** Outdoor maps known only from a map bought or shown (data/charts.ts), the player never having been near:
   *  a wand of travel does not go there. */
  charted: string[] = [];
  /** The player's own pins on the island map, in world metres. */
  pins: Pin[] = [];
  /** Bumped on every change, so the almanac knows to redraw. */
  version = 0;
  /** The conversation being written down. */
  private talk: TalkLog | null = null;

  static from(saved: Partial<JournalData> | null | undefined): Journal {
    const j = new Journal();
    if (!saved) return j;
    j.clock = saved.clock ?? 0;
    j.people = saved.people ?? {};
    j.creatures = saved.creatures ?? {};
    j.plants = saved.plants ?? {};
    j.rocks = saved.rocks ?? {};
    j.waters = saved.waters ?? {};
    j.items = saved.items ?? {};
    j.offers = saved.offers ?? {};
    j.learned = saved.learned ?? {};
    j.spells = saved.spells ?? {};
    j.shops = saved.shops ?? {};
    // Recipes and hints this game no longer has (an older save) are dropped.
    j.recipes = Object.fromEntries(Object.entries(saved.recipes ?? {}).filter(([k, r]) => !r.result || keyResult(k)));
    j.lore = Object.fromEntries(Object.entries(saved.lore ?? {}).filter(([k, v]) => HINTS[k] && typeof v === "string"));
    j.tastes = saved.tastes ?? {};
    j.foes = saved.foes ?? {};
    j.explored = Explored.from(saved.explored);
    j.explored.needsSeed = !saved.explored;
    j.charted = saved.charted ?? [];
    j.pins = saved.pins ?? [];
    return j;
  }

  /** `passing`: those left out, as they will not be about again (People.acquainted). */
  toJSON(passing: (id: string) => boolean = () => false) {
    return {
      clock: this.clock, people: Object.fromEntries(Object.entries(this.people).filter(([id]) => !passing(id))) as Record<string, PersonEntry>, creatures: this.creatures, plants: this.plants as Record<string, PlantEntry> | undefined,
      rocks: this.rocks as Record<string, PlantEntry> | undefined,
      waters: this.waters, items: this.items,
      offers: this.offers, learned: this.learned, spells: this.spells, shops: this.shops,
      recipes: this.recipes as Record<string, RecipeEntry> | undefined,
      lore: this.lore as Record<string, string> | undefined,
      tastes: this.tastes as Record<string, TasteEntry> | undefined,
      foes: this.foes as Record<string, string> | undefined,
      explored: this.explored.toJSON() as Record<string, string> | undefined,
      charted: this.charted as string[] | undefined,
      pins: this.pins as Pin[] | undefined,
    };
  }

  tick(dt: number): void {
    this.clock += dt;
  }

  // ---------------------------------------------------------------- sightings

  /** Someone who talks came into view: their name is known at once. */
  seePerson(id: string, def: PersonDef, kind: SheetKey, variant: string, place: Place): void {
    let p = this.people[id];
    const moved = !p || p.place.map !== place.map || p.place.area !== place.area;
    if (!p) p = this.people[id] = { name: def.name, title: def.title, kind, variant, first: this.clock, seen: this.clock, place, log: [] };
    p.seen = this.clock;
    p.place = place;
    p.kind = kind;
    p.variant = variant;
    if (moved) this.version++;
  }

  /** Someone seen in passing who is gone for good (People.forget). */
  forgetPerson(id: string): void {
    if (!this.people[id]) return;
    delete this.people[id];
    delete this.tastes[id];
    this.version++;
  }

  /** A creature came into view. */
  seeCreature(kind: SheetKey, variant: string, place: Place): void {
    let c = this.creatures[kind];
    const fresh = !c || !c.places[place.map];
    if (!c) c = this.creatures[kind] = { first: this.clock, seen: this.clock, variant, places: {} };
    c.seen = this.clock;
    c.variant = variant;
    c.places[place.map] = { ...place, seen: this.clock };
    if (fresh) this.version++;
  }

  /** A plant that can be foraged came near: known from now on. */
  seePlant(name: string, place: Place): void {
    this.seeKind(this.plants, name, place);
  }

  /** A rock came near: its kind is known from now on. */
  seeRock(kind: string, place: Place): void {
    this.seeKind(this.rocks, kind, place);
  }

  private seeKind(all: Record<string, PlantEntry>, name: string, place: Place): void {
    let p = all[name];
    const fresh = !p || !p.places[place.map];
    if (!p) p = all[name] = { first: this.clock, seen: this.clock, places: {} };
    p.seen = this.clock;
    p.places[place.map] = { ...place, seen: this.clock };
    if (fresh) this.version++;
  }

  /** A creature left an ailment on the player. */
  suffered(kind: SheetKey, ailment: Ailment): void {
    const c = this.creatures[kind];
    if (!c || c.inflicts?.includes(ailment)) return;
    (c.inflicts ??= []).push(ailment);
    this.version++;
  }

  /** The player saw a creature use a trick (a pounce, a charge, mending in a fight). */
  saw(kind: SheetKey, trick: string): void {
    const c = this.creatures[kind];
    if (!c || c.tricks?.includes(trick)) return;
    (c.tricks ??= []).push(trick);
    this.version++;
  }

  /** The player struck a creature with a kind of harm it is proof against, or weak to. */
  resisted(kind: SheetKey, by: DamageKind, mult: number): void {
    const c = this.creatures[kind];
    if (!c || c.resists?.[by] === mult) return;
    (c.resists ??= {})[by] = mult;
    this.version++;
  }

  // ---------------------------------------------------------------- items

  /** An item come across, and where from (none: just seen or carried). Things of the player's making are kept by kind (made.ts, kindId). */
  item(id: string, source?: string, qty = 1): void {
    if (!ITEMS[id]) return;
    id = kindId(id);
    let e = this.items[id];
    if (!e) {
      e = this.items[id] = { first: this.clock, sources: {}, sells: {}, buys: {} };
      this.version++;
    }
    if (source) {
      e.sources[source] = (e.sources[source] ?? 0) + qty;
      this.version++;
    }
  }

  private price(side: "sells" | "buys", item: string, person: string, each: number): void {
    this.item(item);
    const e = this.items[kindId(item)];
    if (!e) return;
    const was = e[side][person];
    e[side][person] = { each, at: this.clock };
    if (was?.each !== each) this.version++;
  }

  /** A shop window opened (or a trade made in it): what is for sale and what they pay. */
  sawShop(person: string, shop: Shop): void {
    this.shops[person] = { at: this.clock, kinds: [...(shop.def.buysKinds ?? [])] };
    for (const l of shop.listings(true)) if (!l.locked) this.price("sells", l.item, person, l.price);
    // What they pay for what they name, and for whatever the player carries.
    const items = new Set([...(shop.def.buys ?? []).map((b) => b.item), ...shop.offers().map((o) => o.item)]);
    for (const item of items) {
      const each = shop.offer(item, true);
      if (each !== null) this.price("buys", item, person, each);
    }
    this.version++;
  }

  // ---------------------------------------------------------------- fishing

  /** A water's name, the first time the player fishes it. */
  fished(name: string, kind: Waters, place: Place): WaterEntry {
    const key = `${place.map}/${name}`;
    let w = this.waters[key];
    if (!w) {
      w = this.waters[key] = { name, kind, place, first: this.clock, caught: {} };
      this.version++;
    }
    return w;
  }

  /** A fish landed in a water; `item` is what went in the bag (a big one is `prime_`). */
  caught(fish: string, name: string, kind: Waters, place: Place, item = fish): void {
    const w = this.fished(name, kind, place);
    w.caught[fish] = (w.caught[fish] ?? 0) + 1;
    this.item(item, `Fishing: ${name}`);
  }

  // ---------------------------------------------------------------- tastes

  private taste(id: string): TasteEntry {
    return (this.tastes[id] ??= { told: {}, gifts: [] });
  }

  /** A person's general hint at what they like has been let slip, by `from`. */
  heardHint(id: string, from: string): void {
    const t = this.taste(id);
    if (t.hint) return;
    t.hint = from;
    this.version++;
  }

  /** `from` said what `id` makes of these things. True if any of it was news. */
  heardTaste(id: string, r: Reaction, matches: GiftMatch[], from: string): boolean {
    const t = this.taste(id);
    let news = false;
    for (const m of matches) {
      if (t.told[m]?.r === r) continue;
      t.told[m] = { r, from };
      news = true;
    }
    if (news) this.version++;
    return news;
  }

  /** A gift was offered to `id`: how it went down, and how far it moved their opinion. */
  gave(id: string, item: string, r: TasteEntry["gifts"][number]["r"], by: number): void {
    const t = this.taste(id);
    t.gifts.push({ item, r, by, at: this.clock });
    if (t.gifts.length > MAX_GIFTS) t.gifts.splice(0, t.gifts.length - MAX_GIFTS);
    this.version++;
  }

  // ---------------------------------------------------------------- conversations

  /** A conversation begins: what they say first is written down. */
  beginTalk(talk: Talk, where: string): void {
    this.endTalk();
    const p = this.people[talk.id];
    if (!p) return;
    this.talk = { at: this.clock, where, lines: [] };
    p.log.push(this.talk);
    if (p.log.length > MAX_TALKS) p.log.splice(0, p.log.length - MAX_TALKS);
    this.heard(talk);
  }

  /** What they say now, unless they are only saying it again (after a purchase). */
  heard(talk: Talk): void {
    const t = this.talk;
    if (!t) return;
    const last = [...t.lines].reverse().find((l) => l[0] !== "note");
    if (!(last?.[0] === "them" && last[1] === talk.text)) this.line("them", talk.text);
    this.options(talk);
  }

  /** The player's answer, before it is acted on: who gives what, and who taught what. */
  chose(talk: Talk, shownIndex: number): void {
    const shown = talk.options[shownIndex];
    if (shown?.about) {
      this.line("you", shown.text);
      return;
    }
    const node = talk.def.talk.nodes[talk.node];
    const opt: Option | undefined = shown && node.options?.[shown.index];
    if (!shown || !opt || shown.off) return;
    this.line("you", shown.text);
    const next = opt.goto ? talk.def.talk.nodes[opt.goto] : undefined;
    for (const give of [opt.do?.give, next?.do?.give]) {
      if (give === undefined) continue;
      const [id, qty] = typeof give === "string" ? [give, 1] : give;
      this.item(id, `Given by ${talk.name}`, qty);
    }
    const teach = opt.do?.teach;
    if (teach && !talk.host.hero.knows(teach)) this.learned[teach] = talk.id;
    const spell = opt.do?.spell;
    if (spell && !talk.host.hero.knowsSpell(spell)) this.learnedSpell(spell, talk.id);
  }

  // ---------------------------------------------------------------- magic

  /** A spell written into the book: from "scroll", or a person's id. */
  learnedSpell(id: SpellId, from: string): void {
    this.spells[id] = { from, at: this.clock, casts: this.spells[id]?.casts ?? 0 };
    this.version++;
  }

  /** A spell cast. */
  cast(id: SpellId): void {
    (this.spells[id] ??= { from: "start", at: this.clock, casts: 0 }).casts++;
    this.version++;
  }

  // ---------------------------------------------------------------- the kitchen

  /** A mix was cooked or brewed: what it made (`made`: the recipe's key, recipes.ts, and the
   *  item that came out), or why it made nothing. A recipe is kept once, by its key, with what
   *  it was last made with; a failure by its ingredients. */
  tried(mode: Mode, items: string[], made: { key: string; item: string } | null, why?: string): RecipeEntry {
    const key = made ? made.key : recipeKey(mode, items);
    const was = this.recipes[key];
    const e = (this.recipes[key] = {
      mode, items: [...items].sort(), result: made ? keyResult(made.key) ?? made.item : null, ...(why ? { why } : {}),
      from: was?.from ?? "tried", at: was?.at ?? this.clock, made: (was?.made ?? 0) + 1,
    });
    if (made) this.item(made.item, "Made in the pot");
    this.version++;
    return e;
  }

  /** Someone taught a recipe (recipes.ts teachRecipe: its key, and things that make it).
   *  Returns false if it was known already. */
  taught(r: { mode: Mode; key: string; items: string[]; result: string }, who: string): boolean {
    if (this.recipes[r.key]?.result) return false;
    this.recipes[r.key] = { mode: r.mode, items: [...r.items].sort(), result: r.result, from: who, at: this.clock, made: 0 };
    this.item(r.result);
    this.version++;
    return true;
  }

  /** Someone told a hint about brewing. Returns false if it was known already. */
  heardBrewHint(id: string, who: string): boolean {
    if (this.lore[id] || !HINTS[id]) return false;
    this.lore[id] = who;
    this.version++;
    return true;
  }

  /** Someone told how a creature takes a kind of harm. Returns false if it was known already
   *  (told before, or felt on it). */
  heardFoe(kind: SheetKey, by: DamageKind, who: string): boolean {
    const key = `${kind}:${by}`;
    if (this.foes[key] || this.creatures[kind]?.resists?.[by] !== undefined) return false;
    this.foes[key] = who;
    this.version++;
    return true;
  }

  /** Something happened in the conversation ("Hedda liked that."). */
  note(text: string): void {
    this.line("note", text);
  }

  endTalk(): void {
    this.talk = null;
  }

  private line(who: LogLine[0], text: string): void {
    const t = this.talk;
    if (!t || !text) return;
    t.lines.push([who, text]);
    if (t.lines.length > MAX_LINES) t.lines.splice(0, t.lines.length - MAX_LINES);
    this.version++;
  }

  /** The answers on offer now: prices to buy and sell, and offers to teach. */
  private options(talk: Talk): void {
    const nodes = talk.def.talk.nodes;
    const opinion = talk.memory.opinion;
    for (const shown of talk.options) {
      const opt = nodes[talk.node].options?.[shown.index];
      if (!opt) continue;
      if (opt.buy && !opt.do?.teach) this.price("sells", opt.buy.item, talk.id, buyPrice(opt.buy.price, opinion, talk.trading));
      if (opt.sell) this.price("buys", opt.sell.item, talk.id, sellPrice(opt.sell.each, opinion, talk.trading));
      const teach = opt.do?.teach ?? opt.do?.boost?.[0];
      if (teach) {
        const price = opt.buy ? buyPrice(opt.buy.price, opinion, talk.trading) * (opt.buy.qty ?? 1) : Math.max(0, -(opt.do?.coins ?? 0));
        this.offer(teach, talk.id, { text: shown.text, price, at: this.clock });
      }
      // An answer that leads to an offer to teach: they teach it, at a price not yet heard.
      for (const o of (opt.goto && nodes[opt.goto]?.options) || []) {
        const skill = o.do?.teach ?? o.do?.boost?.[0];
        if (skill && !this.offers[skill]?.[talk.id]) this.offer(skill, talk.id, { text: `Ask: “${shown.text}”`, price: null, at: this.clock });
      }
    }
  }

  private offer(skill: SkillId, person: string, o: TeachOffer): void {
    const all = (this.offers[skill] ??= {});
    const was = all[person];
    all[person] = o;
    if (was?.text !== o.text || was?.price !== o.price) this.version++;
  }
}

/** The way a step on the ground goes, by the screen (up is north): "north-east". */
function wayOf(dx: number, dy: number): string {
  const sectors = ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"];
  const i = Math.round(Math.atan2(dx + dy, dx - dy) / (Math.PI / 4));
  return sectors[((i % 8) + 8) % 8];
}

/** Whereabouts in a map, by where it shows on screen (up is north): "the north side", "the middle". */
export function areaOf(x: number, y: number, size: number): string {
  // Screen right is +x −y, screen down is +x +y (iso.ts); the map's middle is the origin.
  const dx = x - size / 2;
  const dy = y - size / 2;
  const sx = (dx - dy) / size;
  const sy = (dx + dy) / size;
  if (Math.hypot(sx, sy) < 0.3) return "the middle";
  return `the ${wayOf(dx, dy)} side`;
}

/** A place in words: "the north side of Millbrook", or just the map indoors. */
export function placeText(p: Place): string {
  return p.area ? `${p.area} of ${p.mapName}` : p.mapName;
}

/** How long ago, in play time: "just now", "4 min ago", "2 h ago". */
export function agoText(now: number, then: number): string {
  const s = Math.max(0, now - then);
  if (s < 15) return "just now";
  if (s < 60) return "under a minute ago";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  const h = Math.floor(s / 3600);
  return `${h} h ${Math.round((s % 3600) / 60)} min ago`;
}
