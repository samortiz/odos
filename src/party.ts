// The player's party: people who travel and fight alongside the player. Anyone with a
// `companion` definition (talk.ts, PersonDef) can be asked along in conversation, and joins
// only when the player agrees to it there (the `join` effect). Some come for good, some only
// until a quest is done. The book's Party page (panel.ts) lists them; from there the
// player can open a member's gear and bag to hand things over or take them back, pay them
// (or have them paid by themselves every day), or part ways.
//
// How a member feels about the player is their opinion (People in talk.ts), the same one
// conversations use. Gifts, wages paid and fights won raise it; owing them money lowers
// it. Unhappy, a member grumbles; at LEAVE_AT they walk off.
//
// A member comes with a weapon or some clothes of their own, which cost the player nothing and
// stay theirs (Hero.fixed). Everything else they wear or carry is the player's, moves freely between
// the two, and comes back when they leave (handOver). What can go on them: fitting.ts.
//
// They have skills, and may know spells (CompanionDef.skills, schools, spells), which count in
// their fighting as the player's do and grow with use (hiring.ts, membermagic.ts). What they
// ask is worked out from those: the wage agreed when they sign on holds until they leave, and
// better at their work by then, they ask more the next time.
//
// Pay is a flat wage in copper a day, and nothing else: no share of the loot. It falls due as
// each game day ends (midnight by the clock, slept through or not). With `People.autoPay` on
// and enough in the purse it is paid there and then. Otherwise the member wants a word
// (MemberState.word): the game has them come up and start the conversation themselves, at
// their `dues` node (`dues_last`, a last warning, once a day's wage is late). There the player
// can pay, promise (the `wait` effect: they say no more about it that day, and like it less
// each time), or let them go. Unpaid, they complain, and once LEAVE_LATE days' wages are late
// they leave, however well they like the player.
//
// A member killed is dead for good (died). What the player lent them stays on the body until the
// player takes it (strip). Their death-fee, agreed when they signed on, and any wages owed go to their kin,
// or with none to the keeper of the inn they hired out from (People.wergilds); until it is
// paid nobody at that inn signs on with the player (barred).
//
// Pure rules here; the game (game.ts) puts members on the map, drives them (CompanionBrain in
// ai.ts) and draws them in the gear they wear.

import { dayOf } from "./daytime";
import { personOf } from "./people";
import type { Order } from "./ai";
import { QUESTS } from "./data/quests";
import { SPELLS } from "./data/spells";
import { over } from "./quests";
import { abilityText, rates, train, workerDef } from "./hiring";
import type { School, SpellId } from "./magic";
import { forHire } from "./visitors";
import { Hero, ITEMS, type Look, type Note, type SkillId, type Slot, type Stack, coinText } from "./rpg";
import { Fitting, lent, strip, plural } from "./fitting";
import type { Cond, People, PersonDef, TalkParty } from "./talk";

/** At most this many people follow the player. */
export const MAX_PARTY = 3;
/** Squares in a member's bag. */
export const MEMBER_BAG = 6;
/** Days' wages late (after the one just due) at which a member leaves. */
export const LEAVE_LATE = 2;
/** A member this unhappy (opinion) leaves; below GRUMBLE_AT they complain. */
export const LEAVE_AT = -30;
export const GRUMBLE_AT = -10;
/** Seconds between the complaints of a member who is owed money. */
const NAG_GAP = 150;
/** Brushed off when they came to ask for their pay, they ask again in this many seconds. */
const ASK_AGAIN = 120;

/** When a member speaks up (barks: a line over their head). */
export type Bark =
  | "join" | "wage" | "unpaid" | "thanks" | "grumble"
  | "leave" | "die" | "kill" | "drink" | "done" | "dismiss" | "full";

/** What it takes to hire someone, in copper. */
export interface Terms {
  /** What is paid to sign them on. */
  fee: number;
  wage: number;
  wergild: number;
}

/** A death-fee owed for a member who died: to whom (a person id), and at which inn. */
export interface Wergild {
  who: string;
  to: string;
  inn?: string;
  amount: number;
}

export interface CompanionDef {
  /** Their own colours on the explorer's sheet: hair, skin, cape, and the plain hose and shoes
   *  (`hose`, `shoes`) they have on where they wear nothing better. */
  look: Look;
  /** Shown in the party list ("Level 3"); raises their max HP as it does the player's. */
  level: number;
  /** What they are practised in, by level, when first met (the rest as anyone's), and their
   *  schools of magic, the spells they know and the size of their pool of ME (else START_ME). */
  skills: Partial<Record<SkillId, number>>;
  schools?: Partial<Record<School, number>>;
  spells?: SpellId[];
  me?: number;
  /** What they come with: a weapon, if they fight, and a piece or three of clothes or armour. It is
   *  their own, and stays so (fitting.ts). */
  worn: Partial<Record<Slot, string>>;
  /** They work for pay: a wage as each day ends, a fee to sign on, and a death-fee, worked out from
   *  what they can do (hiring.ts, rates). Otherwise they come for the company. */
  paid?: true;
  /** Not grown: they run from any fight, whatever anyone says. */
  child?: true;
  /** Drawn in their own clothes, in their own colours, whatever they wear: only what they hold shows. */
  plain?: true;
  /** What they ask beside others as good (1.1: a tenth more). Left out, it varies by itself
   *  from person to person. */
  ask?: number;
  /** Who the death-fee goes to (a person id), if they have family. */
  kin?: string;
  /** The keeper (a person id) of the inn they hire out from: paid the death-fee for those with
   *  no family. Until it is paid, nobody else with this `inn` signs on. */
  inn?: string;
  /** Who thinks less of the player for their death, and by how much. */
  mourned?: Record<string, number>;
  /** How much they mind not being paid (1 is ordinary). */
  pride?: number;
  /** What they say, by occasion; one is picked at random. */
  says: Partial<Record<Bark, string[]>>;
}

/** Someone with a home and work of their own who would come and work for the player's company if asked
 *  (people/work.ts). While they do they are for hire like anyone else: workerDef (hiring.ts) makes a
 *  CompanionDef of this. */
export interface WorkDef {
  /** What they can do (left out for someone who can travel with the player: as their `companion` says). */
  level?: number;
  skills?: CompanionDef["skills"];
  /** What they ask beside others as good (1). */
  ask?: number;
  /** Not grown: safe work only, and they run from any fight. Nobody owes a death-fee for them. */
  child?: true;
  /** Who misses them: the death-fee goes to this person, and who thinks less of the player if they die. */
  kin: string;
  mourned?: Record<string, number>;
  pride?: number;
  /** How well they must think of the player (COMPANY.liking), and what must be done first. */
  liking?: number;
  ready?: Cond;
  say: {
    /** Asked: their terms ({pay}, {wergild}); they don't care for the player enough; not until `ready`; and
     *  they left unpaid or unhappy before. */
    ask: string;
    cool: string;
    notYet?: string;
    sore: string;
    hired: string;
    /** At the building: as usual, fond of the player, owed money ({owed}), and paid it. */
    home: string;
    glad: string;
    owed: string;
    paid: string;
    /** How they find it there: well, and badly. */
    lot: string;
    low: string;
    /** Asked about something else than work. */
    other: string;
    /** Met out at work ({errand}), what they have with them ({have} {pack}), and told to go home. */
    out: string;
    pack: string;
    recalled: string;
    gone: string;
  };
  /** What `kin` says of their being away; and, if they can die, owed the death-fee ({wergild}) and paid it. */
  family: { hired: string; owed?: string; paid?: string };
}

/** The orders a member can be given for a fight (the Party page), and what each comes to (ai.ts, CompanionBrain). */
export const ORDERS: Record<Order, { name: string; hint: string }> = {
  own: { name: "As they see fit", hint: "They fight your foe, or whoever comes near, as suits what they carry and the spells they know" },
  target: { name: "Attack my target", hint: "They go for whoever you are fighting and leave the rest alone, unless one is upon them" },
  close: { name: "Close in", hint: "They go straight in, blade in hand" },
  range: { name: "Keep at range", hint: "They shoot or cast from a distance, and give ground to a foe who comes near" },
  back: { name: "Stay back", hint: "They keep well clear of every foe, and shoot or cast only from there" },
  heal: { name: "See to the wounded", hint: "They stay back, mend whoever is hurt, and save their ME for it" },
  flee: { name: "Flee", hint: "They run from every foe, and fight only if cornered" },
};

/** Whether someone knows a healing spell. */
export const mends = (kit: Hero) => kit.spells.some((id) => SPELLS[id].effect.kind === "heal");

/** A member's standing in the party, saved with what people remember. */
export interface MemberState {
  id: string;
  /** Came along only until this quest is done. */
  quest?: string;
  /** The last day (dayOf) whose wage has been reckoned: the day they joined, to begin with. */
  day: number;
  /** Copper owed in wages. */
  owed: number;
  /** The day's wage and the death-fee agreed when they signed on. */
  wage?: number;
  wergild?: number;
  /** What the player has told them to do in a fight (ORDERS); left out: as they see fit. */
  order?: Order;
  /** HP carried from one map to the next (the game sets it). */
  hp?: number;
  /** Seconds since the last complaint about money. */
  nag?: number;
  /** They want to ask for their pay to the player's face. The game starts the conversation. */
  word?: boolean;
  /** The day (dayOf) the player last promised to pay, and how many promises so far. */
  promised?: number;
  promises?: number;
  /** Brushed off: they will bring it up again in this many seconds. */
  again?: number;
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
  /** Someone's gear changed (a member's, or one who has left): draw them in it. */
  changed(id: string): void;
  /** Someone joined: they start following. */
  joined(id: string): void;
  /** Someone left: they go their own way. */
  left(id: string): void;
  /** Takes someone off the company's books (company/staff.ts), to join the party instead. */
  fromCompany(id: string): void;
}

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

  /** What a member is to do in a fight. (One who has lost their healing spells does as they see fit.) */
  order(id: string): Order {
    const o = this.member(id)?.order ?? "own";
    return o === "heal" && !mends(this.kit(id)) ? "own" : o;
  }

  setOrder(id: string, order: Order): void {
    const m = this.member(id);
    if (!m) return;
    if (order === "own") delete m.order;
    else m.order = order;
    this.people.save();
  }

  room(): boolean {
    return this.members.length < MAX_PARTY;
  }

  /** Copper owed to a member, or to someone who left unpaid. */
  owed(id: string): number {
    return this.member(id)?.owed ?? this.people.all[id]?.debt ?? 0;
  }

  /** Days' wages a member is owed besides the last one due. What is paid goes to the oldest
   *  day first. */
  late(id: string): number {
    const wage = this.wage(id);
    return wage ? Math.max(0, Math.ceil(this.owed(id) / wage) - 1) : 0;
  }

  /** A member's wage, as agreed; what anyone else asks now. */
  wage(id: string): number {
    const { comp } = this.def(id);
    return this.member(id)?.wage ?? rates(id, comp, this.kit(id)).wage;
  }

  /** The person and their companion definition. */
  def(id: string): { person: PersonDef; comp: CompanionDef } {
    const person = personOf(id);
    return { person, comp: workerDef(person)! };
  }

  /** A companion's kit (gear, bag, level), made from their definition the first time. */
  kit(id: string): Hero {
    const { person, comp } = this.def(id);
    let kit = this.people.kits[id];
    if (!kit) {
      kit = new Hero();
      kit.worn = { ...comp.worn };
      kit.fixed = Object.keys(comp.worn) as Slot[];
      kit.bag = new Array(MEMBER_BAG).fill(null);
      train(kit, comp);
      kit.me = kit.maxMe;
      this.people.kits[id] = kit;
    }
    kit.name = person.name;
    train(kit, comp);
    kit.base = comp.look;
    return kit;
  }

  /** Whether someone has anything of the player's on them. */
  laden(id: string): boolean {
    return lent(this.kit(id)).length > 0;
  }

  /** What someone can do, in a line. */
  skillText(id: string): string {
    return abilityText(this.kit(id));
  }

  /** What it takes to hire someone now; for a member, the wage and death-fee agreed. */
  terms(id: string): Terms {
    const { comp } = this.def(id);
    const { wage, fee, wergild } = rates(id, comp, this.kit(id));
    const m = this.member(id);
    return { fee, wage: m?.wage ?? wage, wergild: m?.wergild ?? wergild };
  }

  /** What they have of their own, in words: "a bearded axe, a leather jerkin and riding boots". */
  gearText(id: string): string {
    const kit = this.kit(id);
    return (Object.keys(kit.worn) as Slot[]).filter((s) => kit.owns(s)).map((s) => {
      const name = ITEMS[kit.worn[s]!].name.toLowerCase();
      return plural(kit.worn[s]!) ? name : `${/^[aeiou]/.test(name) ? "an" : "a"} ${name}`;
    })
      .join(", ").replace(/, ([^,]*)$/, " and $1");
  }

  /** Someone leaving gives back all that is the player's: it goes into the player's bag (which grows
   *  to hold it). */
  private handOver(id: string): void {
    const goods = strip(this.kit(id));
    for (const s of goods) this.host.hero.add(s.id, s.qty);
    if (goods.length) this.host.note({ text: `What you lent ${personOf(id).name} is in your bag`, color: "#ecd27a" });
  }

  /** A member has been killed: out of the party, and dead for good. What the player lent them is still on them. */
  died(id: string): void {
    const m = this.member(id);
    if (!m) return;
    const { person, comp } = this.def(id);
    const people = this.people;
    this.bark(id, "die");
    people.party = this.members.filter((x) => x !== m);
    const mem = people.memory(id, person);
    mem.dead = true;
    mem.fell = true;
    this.host.note({ text: `${person.name} is dead`, color: "#e0846f", big: true });
    // Wages owed go with the death-fee.
    const amount = (m.wergild ?? 0) + m.owed;
    const to = [comp.kin, comp.inn].find((x) => x && !people.all[x]?.dead);
    if (amount && to) {
      people.wergilds.push({ who: id, to, inn: comp.inn, amount });
      this.host.note({ text: `Wergild: ${coinText(amount)}, owed to ${personOf(to).name}`, color: "#e0a070" });
    }
    for (const [who, by] of Object.entries(comp.mourned ?? {})) people.sway(people.memory(who, personOf(who)), -by);
    people.save();
  }

  /** Takes all of the player's that a dead member has on them into the bag. */
  strip(id: string): void {
    const goods = strip(this.kit(id));
    for (const s of goods) this.host.hero.add(s.id, s.qty);
    const coins = this.people.bodies[id]?.coins ?? 0;
    if (coins) {
      this.host.hero.coins += coins;
      this.host.note({ text: `+${coinText(coins)}`, color: "#ecd27a" });
    }
    delete this.people.bodies[id];
    if (goods.length) this.host.note({ text: `What you lent ${personOf(id).name} is in your bag`, color: "#ecd27a" });
    this.host.changed(id);
    delete this.people.kits[id];
    this.people.save();
  }

  /** The death-fees owed, but for those whose taker has died since. */
  get wergilds(): Wergild[] {
    return this.people.wergilds.filter((w) => !this.people.all[w.to]?.dead);
  }

  wergildTo(id: string): { amount: number; names: string } {
    const due = this.wergilds.filter((w) => w.to === id);
    return { amount: due.reduce((n, w) => n + w.amount, 0), names: due.map((w) => personOf(w.who).name).join(" and ") };
  }

  payWergild(id: string): void {
    const { amount, names } = this.wergildTo(id);
    const hero = this.host.hero;
    if (!amount || hero.coins < amount) return;
    hero.coins -= amount;
    this.people.wergilds = this.people.wergilds.filter((w) => w.to !== id);
    this.host.note({ text: `Wergild for ${names}: −${coinText(amount)}`, color: "#e0a070" });
    this.people.save();
  }

  barred(id: string): boolean {
    const inn = personOf(id)?.companion?.inn;
    return !!inn && this.wergilds.some((w) => w.inn === inn);
  }

  /** Those staying at an inn, or who hire out from it, and are free: who they are, what they ask
   *  a day, and where they are now, a sentence each. */
  lodgers(keeper: string): string {
    return forHire(this.people, keeper).map(({ id, where }) => {
      const def = personOf(id);
      const cross = this.people.all[id]?.flags.includes("left_unhappy") ? ", though not for you again, I hear" : "";
      return `${def.name}, ${def.title}: about ${coinText(this.terms(id).wage)} a day, ${where}${cross}.`;
    }).join(" ");
  }

  /** What they think of the player, -100 to 100. */
  opinion(id: string): number {
    return this.people.memory(id, personOf(id)).opinion;
  }

  private sway(id: string, by: number): void {
    const p = this.people;
    p.sway(p.memory(id, personOf(id)), by);
  }

  /** Says something for an occasion, if they have a line for it. */
  bark(id: string, occasion: Bark, fill: Record<string, string> = {}): void {
    const line = pick(this.def(id).comp.says[occasion]);
    if (line) this.host.bark(id, line.replace(/\{(\w+)\}/g, (all, k: string) => fill[k] ?? all));
  }

  // ------------------------------------------------------------ joining and leaving

  /** Someone joins, for the fee in their terms (the conversation shows it and offers the answer
   *  only to a purse that runs to it). */
  join(id: string, quest?: string): void {
    if (this.has(id) || !personOf(id)?.companion) return;
    if (!this.room()) {
      this.host.note({ text: "Your party is full", color: "#ff7a64" });
      return;
    }
    const { fee, wage, wergild } = this.terms(id);
    const hero = this.host.hero;
    if (hero.coins < fee) {
      this.host.note({ text: "Not enough money", color: "#ff7a64" });
      return;
    }
    this.host.fromCompany(id);
    hero.coins -= fee;
    if (fee) this.host.note({ text: `−${coinText(fee)}`, color: "#e0a070" });
    this.members.push({ id, quest, day: dayOf(this.people.clock), owed: 0, wage, wergild });
    this.host.note({ text: `${personOf(id).name} joins you`, color: "#a9c77a", big: true });
    this.people.save();
    this.host.joined(id);
    this.bark(id, "join");
  }

  /** Takes someone out of the party: dismissed by the player, done with the quest they came
   *  for, fed up, or gone to work for the player's company ("company"). What they are owed is remembered (`Memory.debt`, and the flag "unpaid")
   *  until paid. What the player lent them comes back. From then on they have the flag
   *  "served". */
  leave(id: string, why: "dismissed" | "done" | "unhappy" | "company" = "dismissed"): void {
    const m = this.member(id);
    if (!m) return;
    this.people.party = this.members.filter((x) => x !== m);
    const mem = this.people.memory(id, personOf(id));
    if (m.owed > 0) {
      mem.debt = m.owed;
      if (!mem.flags.includes("unpaid")) mem.flags.push("unpaid");
    }
    if (why === "unhappy" && !mem.flags.includes("left_unhappy")) mem.flags.push("left_unhappy");
    if (!mem.flags.includes("served")) mem.flags.push("served");
    if (why === "company") {
      this.handOver(id);
      return;
    }
    const name = personOf(id).name;
    const text = why === "unhappy" ? `${name} has left you` : `${name} leaves the party`;
    this.host.note({ text, color: why === "unhappy" ? "#e0846f" : "#c9b994", big: why === "unhappy" });
    this.bark(id, why === "unhappy" ? "leave" : why === "done" ? "done" : "dismiss");
    this.handOver(id);
    this.people.save();
    this.host.left(id);
    this.host.changed(id);
  }

  // ------------------------------------------------------------ money

  /** Pays what a member (or someone who left unpaid) is owed, or as much of it as the purse
   *  holds. */
  pay(id: string): void {
    const m = this.member(id);
    const hero = this.host.hero;
    const owed = this.owed(id);
    if (owed <= 0) return;
    const n = Math.min(owed, hero.coins);
    if (n <= 0) {
      this.host.note({ text: "Your purse is empty", color: "#ff7a64" });
      return;
    }
    const late = this.late(id) > 0;
    const mem = this.people.memory(id, personOf(id));
    hero.coins -= n;
    if (m) m.owed -= n;
    else mem.debt = owed - n;
    this.host.note({ text: `Paid ${personOf(id).name} ${coinText(n)}`, color: "#e0a070" });
    if (n === owed) {
      // Paid in full: a late wage is forgiven a little (an old debt, settled, a good deal),
      // and there is nothing left to say.
      this.sway(id, !m ? 15 : late ? 4 : 2);
      if (m) m.word = m.again = m.promised = m.promises = undefined;
      mem.debt = undefined;
      mem.flags = mem.flags.filter((f) => f !== "unpaid" && f !== "promised");
      if (m) this.bark(id, "thanks");
    }
    this.people.save();
  }

  /** Whether wages are paid by themselves as they fall due (the Party page's box). */
  get autoPay(): boolean {
    return this.people.autoPay;
  }

  /** Turning it on pays what is owed already. */
  setAutoPay(on: boolean): void {
    this.people.autoPay = on;
    for (const m of this.members) this.payIfAuto(m);
    this.people.save();
  }

  /** Pays a member in full, if wages are paid by themselves and the purse runs to it. */
  private payIfAuto(m: MemberState): void {
    if (this.autoPay && m.owed > 0 && this.host.hero.coins >= m.owed) this.pay(m.id);
  }

  /** A promise to pay (the `wait` effect): no more is said until the next wage falls due. It
   *  does not put off their leaving, and each promise goes down worse than the last. Sets
   *  their flag "promised", until they are paid. */
  wait(id: string): void {
    const m = this.member(id);
    if (!m) return;
    m.promises = (m.promises ?? 0) + 1;
    m.promised = dayOf(this.people.clock);
    const mem = this.people.memory(id, personOf(id));
    if (!mem.flags.includes("promised")) mem.flags.push("promised");
    this.sway(id, -2 * m.promises * (this.def(id).comp.pride ?? 1));
    this.people.save();
  }

  /** The members who want a word with the player now. */
  wantWord(): MemberState[] {
    return this.members.filter((m) => m.word);
  }

  /** The player walked off without answering: they mind, and will ask again soon. */
  brushedOff(id: string): void {
    const m = this.member(id);
    if (!m) return;
    this.sway(id, -3 * (this.def(id).comp.pride ?? 1));
    this.bark(id, "grumble");
    m.again = ASK_AGAIN;
    this.people.save();
  }

  /** They have had their say. */
  spoke(id: string): void {
    const m = this.member(id);
    if (m) m.word = undefined;
  }

  /** A day ends for a member: their wage falls due, and is paid or asked for. Too many unpaid
   *  already, they leave. */
  private endDay(m: MemberState): void {
    const { comp } = this.def(m.id);
    if (m.owed <= 0 && this.opinion(m.id) < 40) this.sway(m.id, 2);  // a good day on the road together
    const wage = this.wage(m.id);
    m.owed += wage;
    this.payIfAuto(m);
    if (m.owed > 0) {
      const late = this.late(m.id);
      if (late) this.sway(m.id, -Math.round(5 * (comp.pride ?? 1) * late));
      if (late >= LEAVE_LATE) {
        this.leave(m.id, "unhappy");
        return;
      }
      m.word = true;
      m.again = undefined;
      m.nag = 0;
      this.bark(m.id, late ? "unpaid" : "wage", { wage: coinText(wage), owed: coinText(m.owed) });
    } else if (this.opinion(m.id) < GRUMBLE_AT && this.opinion(m.id) > LEAVE_AT) this.bark(m.id, "grumble");
  }

  // ------------------------------------------------------------ handing things over

  /** Someone with the player (in the party, or met who works for the company), to be given things out of
   *  the bag and asked for them back. */
  fitting(id: string): Fitting {
    const { hero } = this.host;
    const { name } = personOf(id);
    const { company } = this.people;
    const out = company.outWith(id);
    return new Fitting(name, this.kit(id), {
      name: "your bag",
      count: (item) => hero.count(item),
      take: (item, n) => hero.remove(item, n),
      put: (item, n) => void hero.add(item, n),
    }, () => {
      if (!this.host.near(id)) return `${name} is too far away`;
      return company.outWith(id)?.fight ? `${name} has a fight on their hands` : null;
    }, () => {
      this.host.changed(id);
      this.people.save();
    }, (what) => this.bark(id, what), out ? {
      name: out.out.length > 1 ? "their pack" : "the pack",
      with: out.out.filter((x) => x !== id).map((x) => personOf(x).name),
      goods: out.pack,
      coins: out.purse,
      count: (item) => out.pack[item] ?? 0,
      take: (item, n) => company.unpack(out, item, n),
      put: (item, n) => void (out.pack[item] = (out.pack[item] ?? 0) + n),
    } : null);
  }

  // ------------------------------------------------------------ events

  /** A fight is won with a member at your side. */
  victory(): void {
    for (const m of this.members) if (Math.random() < 0.5) this.sway(m.id, 1);
  }

  /**
   * Time passing: wages fall due as each day ends, the unpaid complain, members who came for a
   * quest go home once it is done, and the unhappy leave.
   */
  update(dt: number): void {
    const today = dayOf(this.people.clock);
    for (const m of [...this.members]) {
      while (m.day < today - 1 && this.has(m.id)) {
        m.day++;
        this.endDay(m);
      }
      if (!this.has(m.id)) continue;
      this.payIfAuto(m);  // the purse was short when the day ended, and has filled since
      if (m.owed > 0) {
        if (m.again !== undefined && (m.again -= dt) <= 0) {
          m.word = true;
          m.again = undefined;
        }
        m.nag = (m.nag ?? 0) + dt;
        if (m.nag >= NAG_GAP && !m.word && m.promised !== today) {
          m.nag = 0;
          this.bark(m.id, "unpaid", { owed: coinText(m.owed) });
        }
      }
      const quest = m.quest ? this.people.quests[m.quest] : undefined;
      if (m.quest && quest && over(quest)) {
        this.host.note({ text: `${personOf(m.id).name}: ${QUESTS[m.quest].title} is ${quest.step === "done" ? "done" : "over"}`, color: "#c9b994" });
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
