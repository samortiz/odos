// The player's party: people who travel and fight alongside the player. Anyone with a
// `companion` definition (talk.ts, PersonDef) can be asked along in conversation, and joins
// only when the player agrees to it there (the `join` effect). Some come for good, some only
// until a quest is done. The book's Party page (panel.ts) lists them; from there the
// player can open a member's gear and bag to hand things over or take them back, pay them,
// answer what they ask for, or part ways.
//
// How a member feels about the player is their opinion (People in talk.ts), the same one
// conversations use. Gifts, wages paid and fights won raise it; taking their things, owing
// them money, refusing what they ask for and letting them be cut down lower it. Unhappy, a
// member grumbles; at LEAVE_AT they walk off, taking their kit with them.
//
// A member owed a late wage who has turned unhappy does not just grumble: they want a word
// (MemberState.word), and the game has them come up and start the conversation themselves, at
// their `dues` node (a last warning, `dues_last`, once they are near leaving). There the
// player can pay, promise (the `wait` effect: a day's grace, which they like less each time),
// or let them go.
//
// Pure rules here; the game (game.ts) puts members on the map, drives them (CompanionBrain in
// ai.ts) and draws them in the gear they wear.

import { PEOPLE } from "./people";
import { QUESTS } from "./data/quests";
import { Hero, ITEMS, type Look, type Note, type Slot, type Stack, coinText } from "./rpg";
import type { People, PersonDef, TalkParty } from "./talk";

/** At most this many people follow the player. */
export const MAX_PARTY = 3;
/** Squares in a member's bag. */
export const MEMBER_BAG = 6;
/** Seconds of play to one day on the road: wages fall due once a day. */
export const DAY = 300;
/** A member this unhappy (opinion) leaves; below GRUMBLE_AT they complain. */
export const LEAVE_AT = -30;
export const GRUMBLE_AT = -10;
/** An item request not answered in this many seconds counts as refused. */
const REQUEST_TIME = 120;
/** Seconds between a member's remarks about money, so they do not nag at every kill. */
const NAG_GAP = 40;
/** Within this much opinion of LEAVE_AT, a member owed money gives a last warning. */
const LAST_WARNING = 8;

/** When a member speaks up (barks: a line over their head). */
export type Bark =
  | "join" | "wage" | "unpaid" | "share" | "want" | "thanks" | "taken" | "junk" | "grumble"
  | "leave" | "down" | "up" | "kill" | "drink" | "done" | "dismiss" | "full";

export interface CompanionDef {
  /** Their own colours on the explorer's sheet: hair, skin, cape. (Clothes come from what
   *  they wear.) */
  look: Look;
  /** Shown in the party list ("Level 3"); raises their max HP as it does the player's. */
  level: number;
  /** What they wear and carry when first met. */
  worn: Partial<Record<Slot, string>>;
  bag?: [id: string, qty?: number][];
  /** Copper a day, while in the party. */
  wage?: number;
  /** Their cut of the coin from every kill (0.2: a fifth), added to what they are owed. */
  share?: number;
  /** Asks for loot that would suit them better than what they wear. */
  greedy?: boolean;
  /** How much they mind having things taken, or not being paid (1 is ordinary). */
  pride?: number;
  /** What they say, by occasion; one is picked at random. */
  says: Partial<Record<Bark, string[]>>;
}

/** Something a member has asked the player for: an item from the player's bag. */
export interface Request {
  item: string;
  /** Seconds it has gone unanswered. */
  age: number;
}

/** A member's standing in the party, saved with what people remember. */
export interface MemberState {
  id: string;
  /** Came along only until this quest is done. */
  quest?: string;
  /** Seconds into the current day. */
  day: number;
  /** Copper owed: wages and shares of the loot. */
  owed: number;
  /** Days in a row a wage went unpaid. */
  unpaid: number;
  requests: Request[];
  /** Items the player handed them, by id: taking one of those back stings less. */
  gifts: Record<string, number>;
  /** HP carried from one map to the next (the game sets it). */
  hp?: number;
  /** Seconds since the last remark about money. */
  nag?: number;
  /** Something they want to say to the player's face about money: "dues" (a late wage, and
   *  they are unhappy) or "last" (pay now or they go). The game starts the conversation. */
  word?: "dues" | "last";
  /** The last warning has been given (until they are paid in full). */
  warned?: boolean;
  /** Seconds of grace the player bought with a promise, and how many promises so far. */
  grace?: number;
  promises?: number;
  /** Brushed off: they will bring it up again in this many seconds. */
  again?: { word: "dues" | "last"; in: number };
}

/** What the party needs from the game. */
export interface PartyHost {
  hero: Hero;
  people: People;
  /** A line over the player. */
  note(n: Note): void;
  /** A line over a member's head. */
  bark(id: string, text: string): void;
  /** Close enough to hand things over. */
  near(id: string): boolean;
  /** A member's gear changed: draw them in it. */
  changed(id: string): void;
  /** Someone joined: they start following. */
  joined(id: string): void;
  /** Someone left: they go their own way. */
  left(id: string): void;
}

/** Where in a member's kit an item is: a bag square or a worn slot. */
export type KitPlace = { bag: number } | { slot: Slot };

const pick = <T>(xs: T[] | undefined): T | undefined => (xs?.length ? xs[Math.floor(Math.random() * xs.length)] : undefined);

export class Party implements TalkParty {
  constructor(private readonly host: PartyHost) {}

  private get people(): People {
    return this.host.people;
  }

  get members(): MemberState[] {
    return this.people.party;
  }

  member(id: string): MemberState | undefined {
    return this.members.find((m) => m.id === id);
  }

  has(id: string): boolean {
    return !!this.member(id);
  }

  room(): boolean {
    return this.members.length < MAX_PARTY;
  }

  owed(id: string): number {
    return this.member(id)?.owed ?? 0;
  }

  /** The person and their companion definition. */
  def(id: string): { person: PersonDef; comp: CompanionDef } {
    const person = PEOPLE[id];
    return { person, comp: person.companion! };
  }

  /** A companion's kit (gear, bag, level), made from their definition the first time. */
  kit(id: string): Hero {
    const { person, comp } = this.def(id);
    let kit = this.people.kits[id];
    if (!kit) {
      kit = new Hero();
      kit.bag = new Array(MEMBER_BAG).fill(null);
      kit.worn = { ...comp.worn };
      for (const [item, qty] of comp.bag ?? []) kit.add(item, qty ?? 1);
      this.people.kits[id] = kit;
    }
    kit.name = person.name;
    kit.level = comp.level;
    kit.base = comp.look;
    return kit;
  }

  /** What they think of the player, -100 to 100. */
  opinion(id: string): number {
    return this.people.memory(id, PEOPLE[id]).opinion;
  }

  private sway(id: string, by: number): void {
    const p = this.people;
    p.sway(p.memory(id, PEOPLE[id]), by);
  }

  /** Says something for an occasion, if they have a line for it. */
  bark(id: string, occasion: Bark, fill: Record<string, string> = {}): void {
    const line = pick(this.def(id).comp.says[occasion]);
    if (line) this.host.bark(id, line.replace(/\{(\w+)\}/g, (all, k: string) => fill[k] ?? all));
  }

  // ------------------------------------------------------------ joining and leaving

  join(id: string, quest?: string): void {
    if (this.has(id) || !PEOPLE[id]?.companion) return;
    if (!this.room()) {
      this.host.note({ text: "Your party is full", color: "#ff7a64" });
      return;
    }
    this.members.push({ id, quest, day: 0, owed: 0, unpaid: 0, requests: [], gifts: {} });
    this.kit(id);
    this.host.note({ text: `${PEOPLE[id].name} joins you`, color: "#a9c77a", big: true });
    this.people.save();
    this.host.joined(id);
    this.bark(id, "join");
  }

  /** Takes someone out of the party: dismissed by the player, done with the quest they came
   *  for, or fed up. What they are owed is remembered as a grudge until paid. */
  leave(id: string, why: "dismissed" | "done" | "unhappy" = "dismissed"): void {
    const m = this.member(id);
    if (!m) return;
    this.people.party = this.members.filter((x) => x !== m);
    const mem = this.people.memory(id, PEOPLE[id]);
    if (m.owed > 0 && !mem.flags.includes("unpaid")) mem.flags.push("unpaid");
    if (why === "unhappy" && !mem.flags.includes("left_unhappy")) mem.flags.push("left_unhappy");
    const name = PEOPLE[id].name;
    const text = why === "unhappy" ? `${name} has left you` : `${name} leaves the party`;
    this.host.note({ text, color: why === "unhappy" ? "#e0846f" : "#c9b994", big: why === "unhappy" });
    this.bark(id, why === "unhappy" ? "leave" : why === "done" ? "done" : "dismiss");
    this.people.save();
    this.host.left(id);
  }

  // ------------------------------------------------------------ money

  /** Pays what a member is owed, or as much of it as the purse holds. */
  pay(id: string): void {
    const m = this.member(id);
    const hero = this.host.hero;
    if (!m || m.owed <= 0) return;
    const n = Math.min(m.owed, hero.coins);
    if (n <= 0) {
      this.host.note({ text: "Your purse is empty", color: "#ff7a64" });
      return;
    }
    hero.coins -= n;
    m.owed -= n;
    this.host.note({ text: `Paid ${PEOPLE[id].name} ${coinText(n)}`, color: "#e0a070" });
    if (m.owed <= 0) {
      // Paid in full: a late wage is forgiven a little, and there is nothing left to say.
      this.sway(id, m.unpaid > 0 ? 4 : 2);
      m.unpaid = 0;
      m.word = undefined;
      m.again = undefined;
      m.warned = false;
      m.grace = 0;
      m.promises = 0;
      const mem = this.people.memory(id, PEOPLE[id]);
      mem.flags = mem.flags.filter((f) => f !== "unpaid");
      this.bark(id, "thanks");
    }
    this.people.save();
  }

  /** A promise to pay (the `wait` effect): a day's grace before they ask again. Each promise
   *  goes down worse than the last. */
  wait(id: string): void {
    const m = this.member(id);
    if (!m) return;
    m.promises = (m.promises ?? 0) + 1;
    m.grace = DAY;
    this.sway(id, -2 * m.promises * (this.def(id).comp.pride ?? 1));
    this.people.save();
  }

  /** The member who wants a word with the player now, if any. */
  wantsWord(): MemberState | undefined {
    return this.members.find((m) => m.word);
  }

  /** The player walked off without answering: they mind, and will ask again soon. */
  brushedOff(id: string, word: "dues" | "last"): void {
    const m = this.member(id);
    if (!m) return;
    this.sway(id, -3 * (this.def(id).comp.pride ?? 1));
    this.bark(id, "grumble");
    m.again = { word, in: 45 };
    this.people.save();
  }

  /** They have had their say. */
  spoke(id: string): void {
    const m = this.member(id);
    if (m) m.word = undefined;
  }

  /** Coin from a kill: members on a share claim their cut (owed, to be paid). */
  onCoins(copper: number): void {
    for (const m of this.members) {
      const share = this.def(m.id).comp.share;
      if (!share || copper <= 0) continue;
      const cut = Math.max(1, Math.round(copper * share));
      m.owed += cut;
      if ((m.nag ?? NAG_GAP) >= NAG_GAP) {
        m.nag = 0;
        this.bark(m.id, "share", { cut: coinText(cut) });
      }
    }
  }

  /** An item came out of a kill into the player's bag: a greedy member may ask for it. */
  onLoot(item: string): void {
    for (const m of this.members) {
      const comp = this.def(m.id).comp;
      if (!comp.greedy || m.requests.length >= 3 || m.requests.some((r) => r.item === item)) continue;
      if (!this.kit(m.id).better(item)) continue;
      m.requests.push({ item, age: 0 });
      this.bark(m.id, "want", { item: ITEMS[item].name });
      break;  // one asks; the others can wait their turn
    }
  }

  /** Answers a request: hands the item over (if still carried), or refuses. */
  answer(id: string, index: number, yes: boolean): void {
    const m = this.member(id);
    const r = m?.requests[index];
    if (!m || !r) return;
    if (yes) {
      const at = this.host.hero.bag.findIndex((s) => s?.id === r.item);
      if (at < 0) {
        this.host.note({ text: `You no longer have the ${ITEMS[r.item].name}` });
        m.requests.splice(index, 1);
        return;
      }
      if (!this.give(id, at, 1)) return;
      this.sway(id, 3);  // on top of the gift's own worth
    } else {
      m.requests.splice(index, 1);
      this.sway(id, -3 * (this.def(id).comp.pride ?? 1));
      this.bark(id, "grumble");
    }
    this.people.save();
  }

  // ------------------------------------------------------------ handing things over

  /**
   * Gives a member the stack (or `qty` of it) in a square of the player's bag. Gear better
   * than what they wear is put on at once; what it replaces goes into their bag. Returns
   * false when it could not be done (too far, no room).
   */
  give(id: string, bagIndex: number, qty?: number): boolean {
    const hero = this.host.hero;
    const st = hero.bag[bagIndex];
    const m = this.member(id);
    if (!st || !m) return false;
    if (!this.host.near(id)) {
      this.host.note({ text: `${PEOPLE[id].name} is too far away` });
      return false;
    }
    const kit = this.kit(id);
    const def = ITEMS[st.id];
    const n = Math.min(qty ?? st.qty, st.qty);
    const wear = def.slot && kit.better(st.id);
    const added = kit.add(st.id, n);
    if (!added) {
      this.bark(id, "full");
      this.host.note({ text: `${PEOPLE[id].name} can't carry any more` });
      return false;
    }
    st.qty -= added;
    if (st.qty <= 0) hero.bag[bagIndex] = null;
    if (wear) {
      const square = kit.bag.findIndex((s) => s?.id === st.id);
      const note = kit.equipFrom(kit.bag, square);
      if (note) this.host.note(note);
    }
    m.gifts[st.id] = (m.gifts[st.id] ?? 0) + added;
    // A request for it is met.
    const ri = m.requests.findIndex((r) => r.item === st.id);
    if (ri >= 0) m.requests.splice(ri, 1);
    // How it goes down: gear they want and provisions are welcome; trophies are not much use.
    const pleased = wear ? Math.min(8, 2 + Math.round(def.value / 150))
      : def.heal ? Math.min(4, added)
      : def.slot ? 0
      : this.def(id).comp.share ? 1 : 0;
    if (pleased) this.sway(id, pleased);
    this.bark(id, pleased ? "thanks" : "junk", { item: def.name });
    this.host.changed(id);
    this.people.save();
    return true;
  }

  /** Takes something back from a member (`qty` of a stack, or all of it), into the player's
   *  bag. They mind, more for their own things than for what the player lent them. */
  take(id: string, from: KitPlace, qty?: number): boolean {
    const m = this.member(id);
    if (!m) return false;
    if (!this.host.near(id)) {
      this.host.note({ text: `${PEOPLE[id].name} is too far away` });
      return false;
    }
    const kit = this.kit(id);
    const hero = this.host.hero;
    let item: string;
    if ("slot" in from) {
      const worn = kit.worn[from.slot];
      if (!worn) return false;
      item = worn;
      qty = 1;
      if (!hero.add(item)) {
        this.host.note({ text: "Bag is full" });
        return false;
      }
      delete kit.worn[from.slot];
    } else {
      const st = kit.bag[from.bag];
      if (!st) return false;
      item = st.id;
      qty = hero.add(st.id, Math.min(qty ?? st.qty, st.qty));
      if (!qty) {
        this.host.note({ text: "Bag is full" });
        return false;
      }
      st.qty -= qty;
      if (st.qty <= 0) kit.bag[from.bag] = null;
    }
    const lent = Math.min(qty, m.gifts[item] ?? 0);
    if (lent) m.gifts[item] -= lent;
    const own = qty - lent;
    const pride = this.def(id).comp.pride ?? 1;
    const worth = ITEMS[item].value;
    const cost = pride * (lent * 1 + own * Math.min(12, 3 + worth / 60) + ("slot" in from ? 1 : 0));
    this.sway(id, -Math.round(cost));
    this.bark(id, "taken", { item: ITEMS[item].name });
    m.requests = m.requests.filter((r) => hero.count(r.item) > 0);
    this.host.changed(id);
    this.people.save();
    return true;
  }

  /** A member puts on something from their own bag (or takes it off into it): their choice
   *  of kit, so nobody minds. */
  wear(id: string, bagIndex: number, slot?: Slot): Note | null {
    const kit = this.kit(id);
    const note = kit.equipFrom(kit.bag, bagIndex, slot);
    this.host.changed(id);
    return note;
  }

  unwear(id: string, slot: Slot, bagIndex?: number): Note | null {
    const kit = this.kit(id);
    const note = bagIndex === undefined ? kit.unequip(slot) : kit.unequipTo(slot, bagIndex);
    this.host.changed(id);
    return note ? { text: `${PEOPLE[id].name}'s bag is full` } : null;
  }

  /** Moves a stack inside a member's bag (drag and drop). */
  shuffle(id: string, from: number, to: number): void {
    this.kit(id).move(from, to);
  }

  // ------------------------------------------------------------ events

  /** A member was cut down in a fight. */
  downed(id: string): void {
    this.sway(id, -6);
    this.bark(id, "down");
    this.people.save();
  }

  /** A fight is won with a member at your side. */
  victory(): void {
    for (const m of this.members) if (Math.random() < 0.5) this.sway(m.id, 1);
  }

  /**
   * Time passing: wages fall due each day, late wages sour the mood, unanswered requests
   * lapse, members who came for a quest go home once it is done, and the unhappy leave.
   */
  update(dt: number): void {
    for (const m of [...this.members]) {
      const { comp } = this.def(m.id);
      const pride = comp.pride ?? 1;
      m.nag = (m.nag ?? NAG_GAP) + dt;
      m.day += dt;
      if (m.day >= DAY) {
        m.day -= DAY;
        if (m.owed > 0) {
          m.unpaid++;
          this.sway(m.id, -Math.round(5 * pride * m.unpaid));
          // Unhappy as well as unpaid, they will say so to the player's face.
          if (this.opinion(m.id) < GRUMBLE_AT && (m.grace ?? 0) <= 0) m.word = "dues";
          else this.bark(m.id, "unpaid", { owed: coinText(m.owed) });
        } else if (this.opinion(m.id) < 40) {
          this.sway(m.id, 2);  // a good day on the road together
        }
        if (comp.wage) {
          m.owed += comp.wage;
          if (!m.unpaid) this.bark(m.id, "wage", { wage: coinText(comp.wage) });
        }
        if (!m.word && this.opinion(m.id) < GRUMBLE_AT && this.opinion(m.id) > LEAVE_AT) this.bark(m.id, "grumble");
      }
      m.grace = Math.max(0, (m.grace ?? 0) - dt);
      if (m.again && (m.again.in -= dt) <= 0) {
        if (m.owed > 0) m.word = m.again.word;
        m.again = undefined;
      }
      // Owed and near the end of their patience: one last warning (even in a grace).
      if (m.owed > 0 && m.unpaid > 0 && !m.warned && this.opinion(m.id) <= LEAVE_AT + LAST_WARNING) {
        m.warned = true;
        m.word = "last";
      }
      for (const r of m.requests) r.age += dt;
      const lapsed = m.requests.filter((r) => r.age > REQUEST_TIME);
      if (lapsed.length) {
        m.requests = m.requests.filter((r) => r.age <= REQUEST_TIME);
        this.sway(m.id, -lapsed.length);
      }
      // Requests for things the player no longer has are dropped.
      m.requests = m.requests.filter((r) => this.host.hero.count(r.item) > 0);
      if (m.quest && this.people.quests[m.quest]?.step === "done") {
        this.host.note({ text: `${PEOPLE[m.id].name}: ${QUESTS[m.quest].title} is done`, color: "#c9b994" });
        this.leave(m.id, "done");
      } else if (this.opinion(m.id) <= LEAVE_AT) {
        this.leave(m.id, "unhappy");
      }
    }
  }
}

/** The best thing to eat or drink in a bag for someone at `hp` of `max`: a potion in a
 *  fight, the smallest thing that does the job out of one. Null when nothing will do. */
export function pickProvision(bag: (Stack | null)[], hp: number, max: number, fighting: boolean): number | null {
  let best: number | null = null;
  let bestScore = -Infinity;
  bag.forEach((s, i) => {
    // Cures are kept for what they cure (game.ts uses them on an ailing companion).
    const heal = s && !ITEMS[s.id]?.cures && ITEMS[s.id]?.heal;
    if (!heal) return;
    const missing = max - hp;
    // In a fight: the biggest heal, and a potion that heals at once before food that mends
    // slowly. Otherwise: the one that wastes least.
    const def = ITEMS[s.id];
    const score = fighting ? heal * (def.instant || def.draught ? 1 : 0.25) : -Math.abs(missing - heal);
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}
