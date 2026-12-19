// Gifts: giving people things from the bag to make them like the player more. Each person has
// a taste (`gifts` in their PersonDef; townsfolk and anyone without one get DEFAULT_TASTE):
// what they love, like, dislike, and refuse outright (the item stays in the bag). Some will
// not take anything worth too much from a stranger (`bribe`): it looks bad.
//
// Opened from the conversation box ("Give a gift"), in a window like the shop's: the bag on
// the left, marked with how this person took each thing before, and the chosen item on the
// right. GIFTS_A_DAY gifts a person a day, the count starting afresh at midnight. A gift counts for
// more the more it is worth, and less each time the same thing is given again that day. How a person took each gift is remembered (Memory.gifts),
// and a person who likes the player well enough lets slip what they like (`hint`).

import { iconSvg } from "./icons";
import { type ItemKind, esc, itemKind, kindName, statSummary } from "./itemtext";
import { dayOf } from "./daytime";
import { ITEMS, coinText, sortOf } from "./rpg";
import { FISH } from "./data/fish";
import { DELIGHTED_AT, GIFTS_A_DAY, GIFT_OPINION, GIFT_WORTH, HINT_AT } from "./data/gifts";
import { type Talk, opinionDelta, opinionMeter, opinionTip } from "./talk";

// ------------------------------------------------------------------ tastes

export type Reaction = "love" | "like" | "neutral" | "dislike" | "refuse";

/** An item id, or a group of things: "@" and a GROUPS name ("@drink", "@arms"). */
export type GiftMatch = string;

export interface GiftTaste {
  love?: GiftMatch[];
  like?: GiftMatch[];
  dislike?: GiftMatch[];
  /** Not taken at all: the item stays in the bag, and asking costs a little goodwill. */
  refuse?: GiftMatch[];
  /** Refuses anything worth more than this many copper (a bribe, to a mayor). */
  bribe?: number;
  /** What they say to each kind of gift, in place of the usual ({item} is the item's name). */
  say?: Partial<Record<Reaction | "bribe", string>>;
  /** What they like, told to a player they like well enough (HINT_AT). */
  hint?: string;
}

const has = (ids: string[]) => (id: string) => ids.includes(id) || ids.includes(id.replace(/^prime_/, ""));

/** The groups a taste can name with "@". The item kinds (arms, armour, provisions, goods) are
 *  groups too, and "@any" is everything. */
const GROUPS: Record<string, (id: string) => boolean> = {
  drink: has(["jug_of_ale", "jug_of_cider", "flask_of_mead"]),
  food: has(["loaf_of_bread", "dried_meat", "wedge_of_cheese", "mutton_pie"]),
  fish: has(FISH.map((f) => f.id)),
  // Cooked dishes (dishes.ts): a good hot meal is welcome nearly anywhere (see `reaction`).
  dishes: (id) => !!ITEMS[id]?.dish,
  meat: has(["jointed_hare", "dressed_fowl", "pheasant", "venison", "mutton", "pork", "beef", "goat_meat", "bear_meat", "boar_meat"]),
  hides: (id) => !!ITEMS[id] && sortOf(ITEMS[id]) === "hide",
  wood: has(["firewood", "sound_timber", "yew_stave"]),
  // Foraged plants (forage.ts): all of them, and by sort.
  herbs: (id) => !!ITEMS[id]?.forage,
  flowers: (id) => !!ITEMS[id]?.forage && sortOf(ITEMS[id]) === "flower",
  berries: (id) => !!ITEMS[id]?.forage && ["berry", "nut"].includes(sortOf(ITEMS[id])),
  mushrooms: (id) => !!ITEMS[id]?.forage && sortOf(ITEMS[id]) === "mushroom",
  trinkets: (id) => ITEMS[id]?.slot === "ring" || ITEMS[id]?.slot === "neck",
  trophies: has(["goblin_ear", "spider_silk"]),
  weapons: (id) => !!ITEMS[id]?.weapon,
  clothes: (id) => ["tunic", "legs", "boot", "glove"].includes(ITEMS[id]?.icon ?? "") && (ITEMS[id]?.defense ?? 0) <= 2,
  any: () => true,
};

function matches(m: GiftMatch, id: string): boolean {
  if (!m.startsWith("@")) return m === id;
  const g = m.slice(1);
  if (GROUPS[g]) return GROUPS[g](id);
  return itemKind(ITEMS[id]) === (g as ItemKind);
}

/** A taste's entry names a real item or group (for checking people, people/index.ts). */
export function giftMatchKnown(m: GiftMatch): boolean {
  if (!m.startsWith("@")) return !!ITEMS[m];
  const g = m.slice(1);
  return !!GROUPS[g] || ["arms", "armour", "provisions", "goods"].includes(g);
}

/** What anyone without a taste of their own makes of a gift: food and drink go down well. */
export const DEFAULT_TASTE: GiftTaste = {
  like: ["@food", "@drink", "@fish", "@meat", "@dishes"],
  dislike: ["goblin_ear"],
};

/** How a person would take an item. Refusals and dislikes are checked first, then loves and
 *  likes; an item named outright beats a group. A cooked dish their taste says nothing of is
 *  liked: almost everyone is glad of a good meal. */
export function reaction(taste: GiftTaste, id: string): Reaction | "bribe" | "keep" {
  const def = ITEMS[id];
  if (!def || def.keep) return "keep";
  if (taste.bribe !== undefined && def.value > taste.bribe) return "bribe";
  const order: Reaction[] = ["refuse", "dislike", "love", "like"];
  for (const exact of [true, false]) {
    for (const r of order) {
      if ((taste[r as keyof GiftTaste] as GiftMatch[] | undefined)?.some((m) => m.startsWith("@") !== exact && matches(m, id))) return r;
    }
  }
  return def.dish ? "like" : "neutral";
}

export { GIFTS_A_DAY, HINT_AT };

/** How much a gift changes an opinion (GIFT_OPINION): a good gift counts for more the more it
 *  is worth (GIFT_WORTH), and for less each time the same thing is given again that day (half
 *  the second time, a third the third...). */
export function giftOpinion(r: Reaction, value: number, givenBefore: number): number {
  const base = GIFT_OPINION[r];
  if (base <= 0) return base;
  const worth = Math.min(GIFT_WORTH.most, GIFT_WORTH.from + GIFT_WORTH.perTenfold * Math.log10(Math.max(0, value) + 1));
  const n = Math.round((base * worth) / (1 + givenBefore));
  return r === "neutral" ? n : Math.max(1, n);
}

const LINES: Record<Reaction | "bribe" | "keep", string> = {
  love: "For me? {item}! Oh, you shouldn't have. Truly, thank you.",
  like: "{item}? That's kind of you. Thank you.",
  neutral: "Oh. {item}. Well... thank you, I suppose.",
  dislike: "{item}? What would I want with that? ...I'll take it, since you've brought it.",
  refuse: "No. I'll not take that. Keep it.",
  bribe: "Put that away. A gift like that from a stranger only looks like one thing.",
  keep: "That's not yours to give away, is it?",
};

/** What someone says to a gift offered within a day of an ill turn. */
const RAW_LINE = "You think a present mends what you did? Not today. Get out of my sight.";

/** Words for what the player knows of a past gift. */
const KNOWN: Record<Reaction | "bribe", string> = {
  love: "loved it", like: "liked it", neutral: "wasn't fussed", dislike: "disliked it", refuse: "refused it", bribe: "refused it",
};
/** Words for what the player has been told of a person's taste. */
const TOLD: Record<Reaction | "bribe", string> = {
  love: "loves these", like: "likes these", neutral: "isn't fussed", dislike: "dislikes these", refuse: "won't take these", bribe: "won't take these",
};
const KNOWN_CLASS: Record<Reaction | "bribe", string> = {
  love: "good", like: "good", neutral: "dim", dislike: "bad", refuse: "bad", bribe: "bad",
};

export function tasteOf(talk: Talk): GiftTaste {
  return talk.def.gifts ?? DEFAULT_TASTE;
}

/** What the player knows of how a person would take an item: how they took it before, else
 *  what has been said of it (the item named outright beats a group it is in). */
export function knownReaction(talk: Talk, id: string): Reaction | "bribe" | undefined {
  const past = talk.memory.gifts?.[id];
  if (past) return past;
  const told = talk.host.people.journal.tastes[talk.id]?.told;
  if (!told) return undefined;
  if (told[id]) return told[id].r;
  const order: Reaction[] = ["refuse", "dislike", "love", "like", "neutral"];
  return order.find((r) => Object.entries(told).some(([m, t]) => t.r === r && m.startsWith("@") && matches(m, id)));
}

/** Someone who likes the player well enough lets slip what they like: the almanac keeps it. */
export function noteHint(talk: Talk): void {
  if (talk.def.gifts?.hint && talk.memory.opinion >= HINT_AT) talk.host.people.journal.heardHint(talk.id, talk.id);
}

/**
 * Gives the item in a bag square to the person in the conversation (one of a stack). Their
 * answer becomes what they say in the conversation box, with how it went down. Returns false
 * if nothing was given (refused, or already given this conversation).
 */
export function giveGift(talk: Talk, bagIndex: number): boolean {
  const h = talk.host.hero;
  const st = h.bag[bagIndex];
  if (!st || giftsLeft(talk) <= 0) return false;
  const def = ITEMS[st.id];
  const taste = tasteOf(talk);
  const r = reaction(taste, st.id);
  const m = talk.memory;
  const name = def.name;
  const line = (taste.say?.[r as Reaction | "bribe"] ?? LINES[r]).replace("{item}", name);
  const before = m.opinion;
  if (r === "keep") {
    talk.say(line, null);
    return false;
  }
  if (talk.host.people.raw(m)) {  // too soon after an ill turn: nothing is taken, nothing learned
    talk.host.people.journal.gave(talk.id, st.id, "raw", 0);
    talk.say(RAW_LINE, { text: `${talk.name} is still too angry to take anything. Give it a day.`, color: "#e0846f" });
    return false;
  }
  m.gifts ??= {};
  m.gifts[st.id] = r;
  if (r === "refuse" || r === "bribe") {
    talk.host.people.sway(m, GIFT_OPINION.refuse);
  } else {
    const given = givenToday(talk);
    const n = given[st.id] ?? 0;
    given[st.id] = n + 1;
    talk.host.people.sway(m, giftOpinion(r, def.value, n));
    st.qty -= 1;
    if (st.qty <= 0) h.bag[bagIndex] = null;
  }
  const d = m.opinion - before;
  talk.host.people.journal.gave(talk.id, st.id, r, d);
  const who = talk.name;
  const how = r === "refuse" || r === "bribe" ? `${who} would not take the ${name.toLowerCase()}.`
    : d >= DELIGHTED_AT ? `${who} was delighted.` : d > 0 ? `${who} was pleased.` : d < 0 ? `${who} did not like that.` : `${who} took it politely.`;
  talk.say(line, { text: how + opinionDelta(d), color: d > 0 ? "#a9c77a" : d < 0 ? "#e0846f" : "#b9ad8e" });
  talk.host.people.save();
  return true;
}

/** What this person has been given today, by item (Memory.given), cleared when the day has turned. */
function givenToday(talk: Talk): Record<string, number> {
  const m = talk.memory;
  const day = dayOf(talk.host.people.clock);
  if (m.giftDay !== day || !m.given) {
    m.given = {};
    m.giftDay = day;
  }
  return m.given;
}

/** What this person has been given today, without clearing an old day's count. */
function seenToday(talk: Talk): Record<string, number> {
  const m = talk.memory;
  return m.giftDay === dayOf(talk.host.people.clock) ? m.given ?? {} : {};
}

/** How many more gifts this person will take today. */
export function giftsLeft(talk: Talk): number {
  return Math.max(0, GIFTS_A_DAY - Object.values(seenToday(talk)).reduce((a, b) => a + b, 0));
}

// ------------------------------------------------------------------ the window

export class GiftWindow {
  private readonly root: HTMLElement;
  talk: Talk | null = null;
  private pick = -1;
  private shown = "";

  constructor(
    /** Shut without giving. */
    private readonly close: () => void,
    /** A gift was given (or refused): the conversation shows their answer. */
    private readonly given: () => void,
  ) {
    const root = (this.root = document.createElement("div"));
    root.id = "gift";
    root.className = "tradewin gift";
    root.style.display = "none";
    document.body.append(root);
    root.addEventListener("mousedown", (e) => e.preventDefault()); // keep keys with the game
    root.addEventListener("contextmenu", (e) => e.preventDefault());
    root.addEventListener("click", (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>("[data-close],[data-row],[data-do]");
      if (!el || !this.talk) return;
      if (el.dataset.close) this.close();
      else if (el.dataset.row) this.pick = Number(el.dataset.row);
      else if (el.dataset.do && !el.classList.contains("off")) this.give();
    });
    root.addEventListener("dblclick", (e) => {
      if ((e.target as HTMLElement).closest("[data-row]")) this.give();
    });
    window.addEventListener("keydown", (e) => {
      if (this.talk && (e.code === "Enter" || e.code === "NumpadEnter")) this.give();
    });
  }

  get open(): boolean {
    return !!this.talk;
  }

  show(talk: Talk): void {
    this.talk = talk;
    noteHint(talk);
    // Start on the first thing shown: what they are known to love, or like, else the bag's first.
    const bag = talk.host.hero.bag;
    const first = (r: Reaction) => bag.findIndex((st) => st && !ITEMS[st.id].keep && this.known(talk, st.id)?.r === r);
    this.pick = [first("love"), first("like"), bag.findIndex(Boolean)].find((i) => i >= 0) ?? -1;
    this.shown = "";
    this.root.style.display = "";
  }

  hide(): void {
    this.talk = null;
    this.root.style.display = "none";
  }

  private give(): void {
    const t = this.talk;
    if (!t || this.pick < 0 || giftsLeft(t) <= 0 || !t.host.hero.bag[this.pick]) return;
    giveGift(t, this.pick);
    this.given();
  }

  update(canvas: HTMLCanvasElement): void {
    const t = this.talk;
    if (!t) return;
    const r = canvas.getBoundingClientRect();
    this.root.style.left = `${r.left + r.width / 2}px`;
    this.root.style.top = `${r.top + r.height / 2}px`;
    this.root.style.width = `${Math.min(760, r.width - 24)}px`;
    this.root.style.height = `${Math.min(560, r.height - 32)}px`;
    this.root.classList.toggle("narrow", r.width < 620);
    const h = t.host.hero;
    const key = JSON.stringify([h.bag, t.memory.opinion, t.memory.gifts, t.host.people.journal.tastes[t.id], giftsLeft(t), this.pick, r.width < 620]);
    if (key === this.shown) return;
    this.shown = key;
    const scroll = this.root.querySelector<HTMLElement>(".list")?.scrollTop ?? 0;
    this.root.innerHTML = this.html(t);
    const list = this.root.querySelector<HTMLElement>(".list");
    if (list) list.scrollTop = scroll;
  }

  private html(t: Talk): string {
    const h = t.host.hero;
    const taste = tasteOf(t);
    const row = (i: number) => {
      const st = h.bag[i]!;
      const def = ITEMS[st.id];
      const k = this.known(t, st.id);
      return `<div class="row${i === this.pick ? " on" : ""}${def.keep ? " off" : ""}" data-row="${i}">
        <div class="ic">${iconSvg(def.icon, def.tint)}${st.qty > 1 ? `<span class="qty">${st.qty}</span>` : ""}</div>
        <div class="nm"><b>${esc(def.name)}</b><small>${esc(statSummary(def))}</small></div>
        <div class="pr">${k ? `<span class="known ${KNOWN_CLASS[k.r]}">${k.given ? KNOWN[k.r] : TOLD[k.r]}</span>` : def.keep ? `<span class="no">not yours to give</span>` : ""}</div>
      </div>`;
    };
    // What they are known to love, then like, at the top; the rest of the bag under it.
    const held = h.bag.flatMap((st, i) => (st ? [i] : []));
    const rank = (i: number) => ({ love: 0, like: 1 } as Record<string, number>)[this.known(t, h.bag[i]!.id)?.r ?? ""] ?? 2;
    const liked = held.filter((i) => rank(i) < 2 && !ITEMS[h.bag[i]!.id].keep).sort((a, b) => rank(a) - rank(b));
    const rest = held.filter((i) => !liked.includes(i));
    const rows = !held.length ? `<p class="empty">Your bag is empty.</p>`
      : liked.length ? `<div class="sub">What ${esc(t.name)} is known to like</div>${liked.map(row).join("")}${rest.length ? `<div class="sub">The rest</div>${rest.map(row).join("")}` : ""}`
      : rest.map(row).join("");
    const from = t.memory.opinion >= HINT_AT ? t.id : t.host.people.journal.tastes[t.id]?.hint;
    const teller = from && from !== t.id ? t.host.people.journal.people[from]?.name : undefined;
    const hint = taste.hint && from
      ? `<p class="greet">${esc(teller ? `${teller} says ${t.name} would like` : `${t.name} has let slip`)}: ${esc(taste.hint)}</p>`
      : `<p class="greet dim">${esc(t.name)} hasn't said what they like. Get on better terms, or try something.</p>`;
    return `
      <header>
        <div class="who"><b>A gift for ${esc(t.name)}</b>${t.def.title ? `<small>${esc(t.def.title)}</small>` : ""}</div>
        <div class="mood" title="${esc(opinionTip(t.memory.opinion))}">${opinionMeter(t.memory.opinion)}</div>
        <span class="x" data-close="1" title="Close (Esc)">✕</span>
      </header>
      ${hint}
      <div class="cols">
        <section><h3>Your bag</h3><div class="list">${rows}</div></section>
        <section class="detail">${this.detailHtml(t)}</section>
      </div>
      <footer><span class="dim">One gift a conversation · the better the gift, and the more it suits them, the more it counts · the same gift again counts for less</span></footer>`;
  }

  /** How the player knows this person would take an item, and whether from giving it before. */
  private known(t: Talk, id: string): { r: Reaction | "bribe"; given: boolean } | undefined {
    const given = t.memory.gifts?.[id];
    if (given) return { r: given, given: true };
    const r = knownReaction(t, id);
    return r ? { r, given: false } : undefined;
  }

  private detailHtml(t: Talk): string {
    const st = t.host.hero.bag[this.pick];
    if (!st) return `<p class="empty">Choose something from your bag.</p>`;
    const def = ITEMS[st.id];
    const k = this.known(t, st.id);
    const times = seenToday(t)[st.id] ?? 0;
    const knew = k?.given
      ? `<div class="${KNOWN_CLASS[k.r]}">${esc(t.name)} ${KNOWN[k.r]} before.</div>`
      : k ? `<div class="${KNOWN_CLASS[k.r]}">You've heard ${esc(t.name)} ${TOLD[k.r]}.</div>`
      : `<div class="dim">You don't know how ${esc(t.name)} would take this.</div>`;
    const left = giftsLeft(t);
    const why = !left ? `${t.name} has had ${GIFTS_A_DAY} gifts from you today. Come back tomorrow.`
      : t.host.people.raw(t.memory) ? "Too soon: they are still angry. Give it a day."
      : def.keep ? "That's not yours to give away." : "";
    return `<div class="info"><div class="dhead"><div class="big">${iconSvg(def.icon, def.tint)}</div>
        <div class="title"><b>${esc(def.name)}</b><small>${esc(kindName(def))}</small></div></div>
        <p class="text">${esc(def.text)}</p>
        <div class="dim">Worth ${coinText(def.value)}</div>
        <div class="stats">${knew}${times ? `<div class="dim">Given ${times === 1 ? "once" : `${times} times`} today: worth less again until tomorrow.</div>` : ""}</div></div>
      <div class="trade">
        <div class="go${why ? " off" : ""}" data-do="1">Give${st.qty > 1 ? " one" : ""}</div>
        <div class="dim">${left} of ${GIFTS_A_DAY} gifts left today</div>
        ${why ? `<div class="why">${esc(why)}</div>` : ""}
      </div>`;
  }
}
