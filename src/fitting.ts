// Fitting out someone hired, in the party or in the player's company: what goes on them, what
// comes off, and what can't. Their kit (a Hero) is on one side, and on the other a pile: the
// player's bag, face to face, or their building's store, from its desk. Docs: docs/party.md, Gear.
//
// What someone came with is their own (Hero.fixed): it costs the player nothing, can't be taken off
// them, and goes with them when they go. Something better can take its place: the old piece comes to
// the pile, and the new one is theirs for good, so that is asked first (Outcome.ask). All else they
// wear, and all that is in their bag, Equip and Arrows squares, is the player's.
//
// Equip squares hold what they take up when it serves (a blade, a bow, a rod, an axe): in a fight by
// themselves (Hero.armFor). Arrows squares hold what their bow shoots, the first square first.
//
// Someone met out at work has a pack too, shared with those they are out with (Fitting.pack: Outing.pack):
// things go between it and the pile.
//
// Pure rules. The screens are kitsheet.ts (how they look), panel.ts (the bag) and company/desk.ts.

import { WEAPONS } from "./data/weapons";
import { type Hero, ITEMS, SKILLS, SLOT_NAMES, type Slot, type Stack, NOT_ARROWS, NOT_READY, WEAPON_SKILL, fitsSlot } from "./rpg";

/** Where the player's things are: what can be given, and where what is taken goes. */
export interface Pile {
  /** As it is said: "your bag". */
  name: string;
  count(item: string): number;
  /** Takes out as many as there are, up to n: how many. */
  take(item: string, n: number): number;
  put(item: string, n: number): void;
}

/** A worn slot of someone's kit, or a square of their bag, Equip or Arrows. */
type OwnPlace = { slot: Slot } | { bag: number } | { ready: number } | { arrow: number };
/** Where a thing of theirs is: there, or in the pack they share (by item; "" for a free square of it). */
export type KitPlace = OwnPlace | { pack: string };

/** What an outing carries between them. */
export interface SharedPack extends Pile {
  /** Who shares it, besides the one who is looked at. */
  with: string[];
  goods: Record<string, number>;
  coins: number;
}

/** Something to put on, from the pile (by item) or from their own squares. */
export type Source = { item: string } | { bag: number } | { ready: number };

/** Putting this on would replace something of their own: to be said yes to. */
export interface Upgrade {
  from: Source;
  slot: Slot;
  item: string;
  old: string;
}

export type Outcome = { done: string } | { why: string } | { ask: Upgrade };

const lower = (item: string) => ITEMS[item].name.toLowerCase();
/** Are there two of it by name: gloves, greaves, hose? */
export const plural = (item: string) => /([^s]s|hose)$/.test(lower(item));
const is = (item: string) => (plural(item) ? "are" : "is");

/** Put in their bag, not on them: what is neither worn nor fought with (a rod is taken up to fish). */
export const carried = (item: string) => !ITEMS[item].slot || (!!ITEMS[item].tool && !ITEMS[item].weapon);

export class Fitting {
  constructor(
    readonly name: string,
    readonly kit: Hero,
    readonly pile: Pile,
    /** Why nothing can be handed over just now, if so. */
    private readonly bar: () => string | null,
    /** Something changed hands. */
    private readonly changed: () => void,
    /** They have something to say of it: better dressed, or laden. */
    private readonly says: (what: "thanks" | "full") => void = () => {},
    /** What they carry between them, if they are out at work. */
    readonly pack: SharedPack | null = null,
  ) {}

  private barred(): string | null {
    const why = this.bar();
    // What they hold is in its own place while things are moved about.
    if (!why) this.kit.drawn = null;
    return why;
  }

  /** The squares a place is one of, and which. */
  private squares(at: { bag: number } | { ready: number } | { arrow: number }): [(Stack | null)[], number] {
    const { kit } = this;
    return "bag" in at ? [kit.bag, at.bag] : "ready" in at ? [kit.ready, at.ready] : [kit.arrows, at.arrow];
  }

  /** Where something would go on them, and what of their own it would replace; or why it can't. */
  plan(item: string, into?: Slot): { slot: Slot; old?: string } | { why: string } {
    const { kit } = this;
    const def = ITEMS[item];
    if (!def?.slot) return { why: "That can't be worn" };
    if (into && !fitsSlot(def, into)) return { why: `That goes in ${SLOT_NAMES[def.slot]}` };
    const slot = into ?? kit.slotFor(def);
    if (slot === "off" && kit.twoHanded) return { why: `Both hands are on the ${lower(kit.worn.main!)}` };
    if (this.bothHands(item) && kit.owns("off")) return { why: `The ${lower(item)} needs both hands, and the ${lower(kit.worn.off!)} is ${this.name}'s own` };
    if (!kit.owns(slot)) return { slot };
    const old = kit.worn[slot]!;
    if (kit.worth(item) <= kit.worth(old) + 0.01) return { why: `${plural(item) ? "They are" : "It is"} no better than ${this.name}'s own ${lower(old)}` };
    return { slot, old };
  }

  /** Would they be better off with it on? */
  better(item: string): boolean {
    const plan = this.plan(item);
    if ("why" in plan || carried(item)) return false;
    const { worn } = this.kit;
    return this.kit.worth(item) > this.kit.worth(worn[plan.slot]) + (this.bothHands(item) ? this.kit.worth(worn.off) : 0) + 0.01;
  }

  private bothHands(item: string): boolean {
    const { weapon } = ITEMS[item];
    return !!weapon && WEAPONS[weapon].twoHanded;
  }

  /** Hands them something from the pile: they put it on if they are the better for it, or else keep it
   *  ready (arrows, and what is held), if there is a square for it, or carry it. */
  offer(item: string, qty = 1): Outcome {
    if (this.better(item)) return this.wear({ item });
    if (ITEMS[item].ammo && this.arrowSquare(item) >= 0) return this.quiver({ item }, undefined, qty);
    if (ITEMS[item].slot === "main" && this.kit.ready.includes(null)) return this.keep({ item });
    const given = this.give(item, qty);
    const plan = carried(item) ? null : this.plan(item);
    return "done" in given && plan && "why" in plan ? { done: `${given.done}. ${plan.why}` } : given;
  }

  /** Puts something from the pile in their bag. */
  give(item: string, qty = 1): Outcome {
    const why = this.barred();
    if (why) return { why };
    // What their own bag has no room for goes in the pack.
    if (this.pack && !this.kit.room(item)) return this.load(item, qty);
    const n = this.kit.add(item, this.pile.take(item, Math.min(qty, this.kit.room(item))));
    if (!n && this.pile.count(item)) this.says("full");
    if (!n) return { why: this.pile.count(item) ? `${this.name} can carry no more` : `There is none in ${this.pile.name}` };
    this.changed();
    return { done: `${this.name} carries the ${lower(item)}` };
  }

  /** Puts something from the pile in the pack. */
  load(item: string, qty = 1): Outcome {
    const why = this.barred();
    if (why) return { why };
    const n = this.pack ? this.pile.take(item, Math.min(qty, this.pile.count(item))) : 0;
    if (!n) return { why: `There is none in ${this.pile.name}` };
    this.pack!.put(item, n);
    this.changed();
    return { done: `The ${lower(item)} ${is(item)} in ${this.pack!.name}` };
  }

  private unload(item: string, qty: number): Outcome {
    const why = this.barred();
    if (why) return { why };
    const n = this.pack?.take(item, Math.min(qty, this.pack.count(item))) ?? 0;
    if (!n) return { why: "There is nothing there" };
    this.pile.put(item, n);
    this.changed();
    return { done: `The ${lower(item)} ${is(item)} in ${this.pile.name}` };
  }

  private arrowSquare(item: string): number {
    const like = this.kit.arrows.findIndex((s) => s?.id === item);
    return like >= 0 ? like : this.kit.arrows.indexOf(null);
  }

  /** Keeps something for the main hand in an Equip square (a free one, if none is said). What was there
   *  changes places with it, or goes to the pile. */
  keep(from: Source | { slot: Slot }, to = this.kit.ready.indexOf(null)): Outcome {
    const { kit, pile } = this;
    const why = this.barred();
    if (why) return { why };
    const item = "item" in from ? from.item : "slot" in from ? kit.worn[from.slot] : this.stackAt(from)?.id;
    if (!item || ("item" in from && !pile.count(item))) return { why: `There is none in ${pile.name}` };
    if (ITEMS[item].slot !== "main") return { why: NOT_READY.text };
    if (to < 0) return { why: `${this.name}'s Equip squares are full` };
    const there = kit.ready[to];
    if ("slot" in from) {
      if (there) return this.wear({ ready: to }, "main");
      if (kit.owns("main")) return { why: this.ownText("main") };
      delete kit.worn.main;
      kit.ready[to] = { id: item, qty: 1 };
    } else if ("item" in from) {
      pile.take(item, 1);
      kit.ready[to] = { id: item, qty: 1 };
      if (there) pile.put(there.id, there.qty);
    } else {
      const [squares, i] = this.squares(from);
      [squares[i], kit.ready[to]] = [there, squares[i]];
    }
    this.changed();
    return { done: `${this.name} keeps the ${lower(item)} ready` };
  }

  /** Puts arrows in an Arrows square: with others of their kind, else the one said, else a free one. What was
   *  there changes places with them, or goes to the pile. */
  quiver(from: { item: string } | { bag: number } | { arrow: number }, to?: number, qty = 1): Outcome {
    const { kit, pile } = this;
    const why = this.barred();
    if (why) return { why };
    const item = "item" in from ? from.item : this.stackAt(from)?.id;
    if (!item || ("item" in from && !pile.count(item))) return { why: `There is none in ${pile.name}` };
    if (!ITEMS[item].ammo) return { why: NOT_ARROWS.text };
    if ("arrow" in from) {
      if (to !== undefined) [kit.arrows[from.arrow], kit.arrows[to]] = [kit.arrows[to], kit.arrows[from.arrow]];
      this.changed();
      return { done: "" };
    }
    const like = kit.arrows.findIndex((s) => s?.id === item);
    const at = like >= 0 ? like : to ?? kit.arrows.indexOf(null);
    if (at < 0) return { why: `${this.name}'s Arrows squares are full` };
    const there = like >= 0 ? null : kit.arrows[at];
    const n = "item" in from ? pile.take(item, qty) : kit.bag[from.bag]!.qty;
    if ("bag" in from) kit.bag[from.bag] = there;
    else if (there) pile.put(there.id, there.qty);
    kit.arrows[at] = { id: item, qty: n + (like >= 0 ? kit.arrows[like]!.qty : 0) };
    this.changed();
    return { done: `${this.name} has the ${lower(item)} for a bow` };
  }

  /** Puts what is in an Equip or Arrows square in a square of their bag; what is there changes places with
   *  it if it can, or else the first free square will do. */
  private unready(from: { ready: number } | { arrow: number }, bag: number): Outcome {
    const { kit } = this;
    const why = this.barred();
    if (why) return { why };
    const [squares, i] = this.squares(from);
    const st = squares[i];
    if (!st) return { why: "There is nothing there" };
    const there = kit.bag[bag];
    if (there && there.id !== st.id && ("ready" in from ? ITEMS[there.id].slot === "main" : !!ITEMS[there.id].ammo)) {
      return "ready" in from ? this.keep({ bag }, i) : this.quiver({ bag }, i);
    }
    if (!there && !(ITEMS[st.id].stacks && kit.count(st.id))) kit.bag[bag] = st;
    else if (!kit.add(st.id, st.qty)) return { why: `${this.name} can carry no more` };
    squares[i] = null;
    this.changed();
    return { done: `${this.name} carries the ${lower(st.id)}` };
  }

  /** Something dragged from one place to another: out of the pile (`qty` of it) or their kit, into the kit
   *  or back to the pile. */
  move(from: { item: string; qty?: number } | KitPlace, to: KitPlace | "pile"): Outcome {
    if (to === "pile") return "item" in from ? { done: "" } : this.take(from);
    // (Between their own things and the pack, by way of the pile.)
    if ("pack" in to) {
      if ("item" in from) return this.load(from.item, from.qty);
      const st = "pack" in from ? null : this.stackAt(from);
      if (!st) return { done: "" };
      const { id, qty } = st;
      const took = this.take(from);
      return "done" in took ? this.load(id, qty) : took;
    }
    if ("pack" in from) {
      const item = from.pack;
      const qty = this.pack?.count(item) ?? 0;
      const had = this.pile.count(item);
      const took = this.unload(item, qty);
      if (!("done" in took)) return took;
      const put = this.move({ item, qty }, to);
      // What they did not take goes back (but for what they are asked about: that waits in the pile).
      const left = this.pile.count(item) - had - ("ask" in put ? 1 : 0);
      if (left > 0) this.load(item, left);
      return put;
    }
    if ("slot" in to) return "slot" in from ? { done: "" } : "arrow" in from ? { why: "Those go in the Arrows squares" } : this.wear(from, to.slot);
    if ("ready" in to) return "arrow" in from ? { why: NOT_READY.text } : this.keep(from, to.ready);
    if ("arrow" in to) return "slot" in from || "ready" in from ? { why: NOT_ARROWS.text } : this.quiver(from, to.arrow, "item" in from ? from.qty : undefined);
    if ("item" in from) return this.give(from.item, from.qty);
    return "slot" in from ? this.stow(from.slot, to.bag) : "bag" in from ? this.shuffle(from.bag, to.bag) : this.unready(from, to.bag);
  }

  private stackAt(at: OwnPlace): Stack | null {
    if ("slot" in at) return this.kit.worn[at.slot] ? { id: this.kit.worn[at.slot]!, qty: 1 } : null;
    const [squares, i] = this.squares(at);
    return squares[i] ?? null;
  }

  /** Puts something on them, what was there going to the pile (or, from their own squares, in its place there).
   *  `sure`: the player knows that it will be theirs for good. */
  wear(from: Source, into?: Slot, sure = false): Outcome {
    const { kit, pile } = this;
    const item = "item" in from ? from.item : this.stackAt(from)?.id;
    const why = this.barred();
    if (why) return { why };
    if (!item || ("item" in from && !pile.count(item))) return { why: `There is none in ${pile.name}` };
    const plan = this.plan(item, into);
    if ("why" in plan) return plan;
    const { slot, old } = plan;
    if (old && !sure) return { ask: { from, slot, item, old } };
    if ("item" in from) pile.take(item, 1);
    else {
      const [squares, i] = this.squares(from);
      if (--squares[i]!.qty <= 0) squares[i] = null;
    }
    const displaced = [kit.worn[slot], this.bothHands(item) ? kit.worn.off : undefined];
    if (displaced[1]) delete kit.worn.off;
    kit.worn[slot] = item;
    // (Their own weapon may have broken: what they are given after it is the player's.)
    if (!old) kit.fixed = kit.fixed.filter((s) => s !== slot);
    // What they held goes where the new one was kept, unless it was their own: that is bettered, and comes back.
    if ("ready" in from && displaced[0] && !old) kit.ready[from.ready] = { id: displaced.shift()!, qty: 1 };
    for (const d of displaced) if (d && (d === old || "item" in from || !kit.add(d))) pile.put(d, 1);
    this.changed();
    this.says("thanks");
    return { done: old ? `The ${lower(item)} ${is(item)} ${this.name}'s own now. The ${lower(old)} ${is(old)} in ${pile.name}` : `${this.name} has the ${lower(item)}` };
  }

  /** Takes something back (`qty` of a stack, or all of it) into the pile. */
  take(from: KitPlace, qty = Infinity): Outcome {
    if ("pack" in from) return this.unload(from.pack, qty);
    const { kit } = this;
    const why = this.barred();
    if (why) return { why };
    const st = this.stackAt(from);
    if (!st) return { why: "There is nothing there" };
    const { id } = st;
    if ("slot" in from) {
      if (kit.owns(from.slot)) return { why: this.ownText(from.slot) };
      delete kit.worn[from.slot];
      this.pile.put(id, 1);
    } else {
      const n = Math.min(qty, st.qty);
      const [squares, i] = this.squares(from);
      if ((st.qty -= n) <= 0) squares[i] = null;
      this.pile.put(id, n);
    }
    this.changed();
    return { done: `The ${lower(id)} ${is(id)} in ${this.pile.name}` };
  }

  /** Takes something off them into their own bag: into a square, or if that holds something for the same
   *  place, changing with it. */
  stow(slot: Slot, bag: number): Outcome {
    const { kit } = this;
    const why = this.barred();
    if (why) return { why };
    const item = kit.worn[slot];
    if (!item) return { why: "There is nothing there" };
    const there = kit.bag[bag];
    if (there && fitsSlot(ITEMS[there.id], slot)) return this.wear({ bag }, slot);
    if (kit.owns(slot)) return { why: this.ownText(slot) };
    if (kit.unequipTo(slot, bag)) return { why: `${this.name} can carry no more` };
    this.changed();
    return { done: `${this.name} carries the ${lower(item)}` };
  }

  /** Moves a stack inside their bag. */
  shuffle(from: number, to: number): Outcome {
    this.kit.move(from, to);
    this.changed();
    return { done: "" };
  }

  /** Why what they wear in a slot stays there. */
  ownText(slot: Slot): string {
    const item = this.kit.worn[slot]!;
    return `The ${lower(item)} ${is(item)} ${this.name}'s own`;
  }

  /** What the player should know before something of theirs is replaced. */
  warning({ item, old }: Upgrade): string {
    const skill = (id: string) => { const w = ITEMS[id].weapon; return w && WEAPON_SKILL[w]; };
    const [now, then] = [skill(old), skill(item)];
    const other = now && then && now !== then ? ` ${this.name} has ${SKILLS[now].name} ${this.kit.skill(now)}, but ${SKILLS[then].name} ${this.kit.skill(then)}.` : "";
    return `Change ${this.name}'s own ${lower(old)} for the ${lower(item)}? The old comes to ${this.pile.name}. The new is theirs for good: you can't take it back, and they keep it when they leave.${other}`;
  }
}

/** What in someone's kit is the player's: all they carry or keep ready, and what they wear that is not their own. */
export function lent(kit: Hero): { id: string; qty: number }[] {
  const worn = (Object.keys(kit.worn) as Slot[]).filter((s) => !kit.owns(s)).map((s) => ({ id: kit.worn[s]!, qty: 1 }));
  return [...worn, ...[...kit.ready, ...kit.arrows, ...kit.bag].filter((s) => s !== null)];
}

/** Takes all of that off them: they are left in what is their own. */
export function strip(kit: Hero): { id: string; qty: number }[] {
  const goods = lent(kit);
  for (const s of Object.keys(kit.worn) as Slot[]) if (!kit.owns(s)) delete kit.worn[s];
  kit.drawn = null;
  for (const squares of [kit.ready, kit.arrows, kit.bag]) squares.fill(null);
  return goods;
}
