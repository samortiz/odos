// The almanac: everything the player has found out (journal.ts), so nothing has to be
// remembered. It serves several of the book's pages (book.ts): Almanac, with tabs for People,
// Wildlife, Plants (those that can be foraged, once seen close to), Items and Gear (arms and
// armour), each in groups (itemGroup); Quests, its quest view on a page of its own; the Person
// page's Skills and Spells; and the Cooking page's food tabs: Recipes (every mix that made
// something, and written recipes), Lore (how the kitchen goes, and the brewers' hints people have
// told), Potions, Foraged, Fish (big ones too), Provisions (food, drink and dishes) and Meat. Each
// tab is a list (searchable, grouped) and the chosen entry beside it. Names in an entry are links
// to their own entries (a shop's wares, who sells a thing, who teaches a skill), on whichever page
// lists them, with Back to return.

import { kindId } from "./made";
import { isMade } from "./rpg";
import "./almanac.css";
import type { SpriteSheet } from "./assets";
import { type DamageKind, type SheetKey } from "./defs";
import { AILMENTS, DAMAGE_KINDS } from "./data/combat";
import { DEFS } from "./data/creatures";
import { HINT_AT, type Reaction } from "./gifts";
import { iconSvg } from "./icons";
import { draughtText, esc, itemKind, kindName, statLines, statSummary } from "./itemtext";
import { type Journal, type PersonEntry, type Place, agoText, areaOf, placeText } from "./journal";
import { PEOPLE, personFor, personOf } from "./people";
import { QUESTS } from "./data/quests";
import { type QuestState, over } from "./quests";
import { BUILDINGS } from "./data/company";
import { TOWNS } from "./data/towns";
import { HAUNT_TEXT, type Haunt, type Hero, whenText, ITEMS, hotbarItem, SKILLS, type SkillId, coinText, healText, skillNeed, sortOf } from "./rpg";
import { FISH } from "./data/fish";
import { ITEM_DRAG, SPELL_DRAG } from "./hotbar";
import { MAX_ME, MAX_SCHOOL, MINOR_SHARE, SCHOOL_IDS, type School, type SpellId, cannotCast, meNeed, meRegen, schoolNeed, schoolsText, spellNeeds, spellRank, spellSummary, spellSvg } from "./magic";
import { SCHOOLS, SPELLS } from "./data/spells";
import { type Effect, type People, type PersonDef, opinionWord } from "./talk";
import { hourOf } from "./daytime";
import { DISH_GROUPS, MADE_ITEMS, dishOf } from "./dishes";
import { DISHES } from "./data/dishes";
import { FAMILIES, POTION_RECIPES, VARIANTS, potionId, potionOf, variantsOf } from "./potions";
import { HINTS } from "./data/potion_recipes";
import { POTION_BASES } from "./data/potions";
import { type Habitat, firstLevel } from "./forage";
import { FORAGE_ITEMS, HABITAT } from "./data/forage";
import { PLANTS } from "./data/plants";
import { MINERAL_ITEMS } from "./data/minerals";
import { ROCKS } from "./data/rocks";
import { KIND_NAMES, PLANT_KINDS, attributesOf } from "./attributes";
import { dishNeeds, dishTakes, fills, isIngredient, keyText, needIsItem, needWord, patternText, potionRecipe, slotWord } from "./recipes";
import { attrsHtml } from "./cooking";
import type { RecipeEntry } from "./journal";
import { worldToScreen } from "./iso";
import { type QuestMark, marksFor, questPeople, worldPoint, worldSpot } from "./questmarks";

/** What the player learns of a foe's tricks by seeing them (Journal.saw). */
const TRICKS: Record<string, string> = {
  pounce: "Springs at you from several paces off. Step aside while it is in the air and it lands on nothing.",
  charge: "Lowers its head and charges in a straight line. Dodge sideways and it thunders past; into a tree, and it is dazed.",
  regen: "Its wounds knit even as you fight it: steel alone will not finish it.",
  burn: "Fire stops its wounds knitting for a while.",
  throw: "Throws rocks at whoever stays out of its reach.",
  heal: "Mends the wounds of its band. Kill it first.",
  cast: "Casts spells from behind its band.",
  pull: "Snatches you from a few paces off and draws you in. Keep your distance, or close in fast.",
  venom: "Venom in its skin poisons a bare hand that strikes it.",
  strike: "Lies still until you tread near, then strikes and slips away. Watch your feet in long grass, or go softly.",
  lure: "Drifts ahead of you as you follow, always out of reach, deeper into the bog and the deep water. It turns on you there.",
  blink: "Blinks out of sight when struck, and can't be hit again until it shows.",
  swoop: "Takes to the air when badly hurt and dives on you out of the sky, talons first. Up there only arrows and spells can reach it.",
  scatter: "Scatters from fire, and comes back once it has passed.",
  breath: "Breathes a jet of fire the length of a hall, swinging it a little to each side: its throat glows first. Get behind stone, or into water if you are burning.",
  lunge: "Throws itself forward behind a raised claw, from further off than you would think. Step aside as the paw goes up.",
  spin: "Crouches and coils its tail, then spins full circle with it. No shield or quick step helps: get outside its reach before it turns.",
  deep: "Swims sunk, no more to be seen than a ripple, and nothing touches it there. It comes up to strike: hurt it then, before it sinks.",
  grip: "Flings its tentacles as far as a bow shoots, and drags you into the shallows to be bitten. Cut the tentacle that holds you, drink a Potion of Loosing, or hurt it badly enough to make it let go.",
  slam: "Comes down out of the air with a slam that knocks everyone near off their feet.",
};
import { BOSSES, DEPTH, SEWERS } from "./data/sewers";
import { type MapPlaces, type WorldIndex, daysOf, hourText, keepsDays, type Stop, outdoorMap, placeOf, roundDay, stopNow, stopText } from "./schedule";

/** The book's page the almanac is showing: the Almanac itself, its quest view, the Person page's
 *  Skills and Spells, or the Cooking page's food tabs (book.ts). */
export type AlmanacSection = "almanac" | "quests" | "person" | "cooking";

/** What the almanac needs from the game. */
export interface AlmanacHost {
  hero: Hero;
  people: People;
  /** Sheets to draw someone or something from (null while they load). */
  picture(kind: SheetKey, variant: string, person?: string): SpriteSheet[] | null;
  /** A plant's picture (data/plants.ts, PLANTS: a landscape prop's name), as it stands unpicked, or a rock's ("rock:<kind>"):
   *  its atlas and the rectangle in it, or null if there is none. */
  plant(name: string): { image: CanvasImageSource; x: number; y: number; w: number; h: number } | null;
  /** Is this person travelling with the player? */
  inParty(id: string): boolean;
  /** Every map's spots and names (world.json), for saying where people's days take them. */
  places: Record<string, MapPlaces>;
  /** The island map (M) and where each outdoor map lies, for showing where a place is; null
   *  while its picture loads. */
  /** The island picture, with the dark over what is not explored (`fog`, on a pen drawing in the
   *  picture's pixels) and whether a world point is explored (`known`). */
  island(): {
    image: HTMLImageElement; view: WorldIndex["overworld"]; maps: WorldIndex["maps"];
    fog(ctx: CanvasRenderingContext2D): void; known(x: number, y: number): boolean;
  } | null;
  /** A link went to a tab on another of the book's pages (the quests, the Almanac, Person or
   *  Cooking): the book turns to it. */
  section(s: AlmanacSection, tab: AlmanacTab): void;
  /** A quest's place: the book's map, with the place marked (world metres). */
  showOnMap(at: [number, number], caption: string): void;
  /** A recipe: the cooking page, with it in the pot (a key of Journal.recipes). */
  cook(key: string): void;
  /** Back to the page something was looked up from (Almanac.lookUp). */
  backTo(page: LookedFrom): void;
  /** A line over the player (a quest taken up again). */
  note(n: { text: string; color?: string }): void;
  /** Keep a spell from the book in a free Equip square, to hold and cast with a right click. */
  readySpell(id: SpellId): void;
}

type FoodTab = "foraged" | "fish" | "provisions" | "meat" | "potions" | "lore" | "recipes";
type Tab = "people" | "quests" | "wildlife" | "plants" | "rocks" | "items" | "gear" | "skills" | "spells" | FoodTab;
export type AlmanacTab = Tab;
/** The book's pages a thing is looked up from, for Back to return to: the Bag, or Cooking's Pot. */
export type LookedFrom = "bag" | "pot";
/** The Almanac page's own tabs, along its top. The rest are the book's sub-tabs (book.ts):
 *  Skills and Spells on the Person page, the food tabs on the Cooking page. */
const TABS: [Tab, string][] = [
  ["people", "People"], ["wildlife", "Wildlife"], ["plants", "Plants"], ["rocks", "Rocks"], ["items", "Items"], ["gear", "Gear"],
];
const FOOD_TABS: FoodTab[] = ["foraged", "fish", "provisions", "meat", "potions", "lore", "recipes"];
const isFoodTab = (t: string): t is FoodTab => (FOOD_TABS as string[]).includes(t);
/** The book's page that shows a tab. */
export const sectionOf = (t: Tab): AlmanacSection =>
  t === "quests" ? "quests" : t === "skills" || t === "spells" ? "person" : isFoodTab(t) ? "cooking" : "almanac";
/** Entries in the Food tabs: a food "i:<item>" (a dish or potion with its recipes, or a thing
 *  gathered or bought), a recipe "r:<key>", a virtue's lore "v:<virtue>", and how the kitchen
 *  goes (KITCHEN_ENTRY, under Lore). */
const KITCHEN_ENTRY = "kitchen";
/** The Spells tab's entry for the pool of magic energy itself; schools' entries are
 *  "school:<id>". */
const ME_ENTRY = "me";
const SCHOOL_ENTRY = "school:";

/** A row in the list. */
interface Entry {
  id: string;
  group: string;
  name: string;
  sub: string;
  /** An item icon, or a picture of someone. */
  icon: string;
  /** What the search box matches. */
  find: string;
  /** A spell in the book: the row can be dragged onto the hotbar. */
  spell?: SpellId;
  /** An item: the row can be dragged onto the hotbar if it goes there (hotbarItem). */
  item?: string;
}

const REACTIONS: [Reaction | "bribe", string][] = [
  ["love", "Loves"], ["like", "Likes"], ["neutral", "Takes politely"], ["dislike", "Dislikes"], ["refuse", "Won't take"], ["bribe", "Won't take (too costly)"],
];
/** How a gift went down, in the almanac's list of gifts given. */
const GIFT_WORDS: Record<Reaction | "bribe", string> = {
  love: "loved it", like: "liked it", neutral: "took it politely", dislike: "disliked it", refuse: "would not take it", bribe: "would not take it (too costly)",
};
/** What a taste's "@group" is called. */
const GROUP_WORDS: Record<string, string> = {
  drink: "drink", food: "bought food", fish: "fish", meat: "meat", hides: "hides", wood: "wood", herbs: "herbs and simples",
  flowers: "flowers", berries: "berries and nuts", mushrooms: "mushrooms", trinkets: "rings and trinkets", trophies: "trophies of the kill",
  weapons: "weapons", clothes: "clothes", any: "anything", arms: "arms", armour: "armour", provisions: "provisions", goods: "goods",
};
const TOOL_FOR: Partial<Record<SkillId, string>> = {
  fishing: "a fishing rod", woodcutting: "an axe", mining: "a pickaxe", smithing: "a smith's hammer", bowyery: "a drawknife", butchery: "a skinning knife or a dagger", skinning: "a skinning knife or a dagger",
};

const coins = (copper: number) => `<span class="cn">${coinText(copper)}</span>`;
/** A potion: a potion of a virtue, or any other flask (a healing potion, an antidote). */
const isPotion = (id: string) => {
  const d = ITEMS[id];
  return !!d && (!!d.draught || (sortOf(d) === "potion" && itemKind(d) === "provisions" && (!!d.cures || id.includes("potion"))));
};
/** Arms and armour: listed under Gear, not Items. */
const isGear = (id: string) => !!ITEMS[id] && ["arms", "armour"].includes(itemKind(ITEMS[id]));
/** A fish, or a big one (its `prime_` grade). */
const isFish = (id: string) => FISH.some((f) => f.id === id || `prime_${f.id}` === id);
/** Meat that is not a dish: raw and prime cuts, and meat cured or dried. */
const isMeat = (id: string) => {
  const d = ITEMS[id];
  return !!d && !d.dish && (sortOf(d) === "meat" || attributesOf(id)?.kind === "meat");
};
/** The tab that lists an item. */
const itemTab = (id: string): Tab => {
  const d = ITEMS[id];
  if (!d) return "items";
  if (id in FORAGE_ITEMS) return "foraged";
  if (isFish(id)) return "fish";
  if (isMeat(id)) return "meat";
  if (isPotion(id)) return "potions";
  if (d.recipe) return "recipes";
  if (isGear(id)) return "gear";
  if (d.dish || itemKind(d) === "provisions") return "provisions";
  return "items";
};
const FOOD_ENTRY = "i:";
/** What makes the row of an item used from the bag (hotbarItem), or the head of its page,
 *  something to drag onto the hotbar. */
const itemDrag = (id: string): string =>
  hotbarItem(id) ? ` data-drag="${esc(id)}" draggable="true" title="Drag onto the hotbar to use it from there"` : "";
/** The same for a spell in the book. */
const spellDrag = (id: SpellId): string => ` data-spell="${id}" draggable="true" title="Drag onto the hotbar to cast it from there, or onto the hand left of it to hold it and cast it with a right click"`;
/** An item's entry id in the tab that lists it. */
const itemEntry = (id: string): string => {
  const t = itemTab(id);
  return t === "fish" ? `f:${id}` : t === "items" || t === "gear" ? id : FOOD_ENTRY + id;
};
/** A link to an entry. An item's link goes to whichever tab lists it. */
const go = (tab: Tab, id: string, text: string) => {
  const to = tab === "items" ? itemTab(id) : tab;
  return `<a data-go="${to}:${esc(tab === "items" ? itemEntry(id) : id)}">${esc(text)}</a>`;
};
/** A recipe's way to the cooking page, with it in the pot. */
const cookLink = (key: string) =>
  `<p><a class="qbtn" data-cook="${esc(key)}" title="Open cooking with this in the pot">Put it in the pot ›</a></p>`;
const pic = (kind: SheetKey, variant: string, person = "", cls = "pic") =>
  `<canvas class="${cls}" data-pic="${kind}|${esc(variant)}|${esc(person)}"></canvas>`;
const itemIcon = (id: string) => {
  const d = ITEMS[id];
  return d ? iconSvg(d.icon, d.tint) : "";
};
/** A dish's need drawn: a fare or a group by a picture of the kind. */
const NEED_ICON: Record<string, Parameters<typeof iconSvg>[0]> = {
  meat: "meat", game: "meat", fowl: "meat", farm: "meat", fish: "fish", small_fry: "fish", salt_fish: "fish", fresh_fish: "fish",
  seafood: "shell", root: "root", leaves: "herb", herb: "herb", blossoms: "herb", petals: "herb", fruit: "berry", berry: "berry",
  nut: "nut", grain: "grain", fungus: "mushroom", sweet: "sap", bread: "bread", cheese: "cheese", eels: "eel", sea_greens: "weed",
  sap: "sap", bark: "nut", mineral: "stone",
};
const needIcon = (need: string) => (needIsItem(need) ? itemIcon(need) : iconSvg(NEED_ICON[need] ?? "pouch", "#b8a07a"));
/** What a known recipe takes, in words for a list: its pattern. */
const recipeParts = (key: string, r: RecipeEntry): string[] => [keyText(key, r.items)];

export class Almanac {
  readonly root: HTMLElement;
  private readonly list: HTMLElement;
  private readonly detail: HTMLElement;
  private readonly search: HTMLInputElement;
  private tab: Tab = "people";
  /** The Almanac page's tab last shown, to come back to from the other pages. */
  private lastTab: Tab = "people";
  /** The entry shown, per tab. */
  private sel: Partial<Record<Tab, string>> = {};
  private filter = "";
  /** The way back: entries left by a link, or the page something was looked up from. */
  private history: ({ tab: Tab; id: string } | LookedFrom)[] = [];
  /** The person whose conversations are shown (hidden behind a button otherwise). */
  private talksOpen: string | null = null;
  /** The place shown on a small map, clicked open: "<map>/<spot>" (a stop in someone's day, a
   *  quest's place), or a point "@x,y,reach,caption" (world metres; a lair, a map, a feature). */
  private whereOpen: string | null = null;
  /** How far the small map is zoomed in from the place's own reach (its + and − buttons). */
  private whereZoom = 1;
  /** The entry the detail pane last showed. */
  private detailShown = "";
  private shown = "";
  /** Some pictures were still loading: draw them again soon. */
  private picsWaiting = 0;
  /** The chosen row was moved to by key: bring it into view once drawn. */
  private scrollToSel = false;

  constructor(private readonly host: AlmanacHost) {
    const root = (this.root = document.createElement("div"));
    root.id = "almanac";
    root.className = "tradewin";
    root.style.display = "none";
    root.innerHTML = `
      <header>
        <div class="who"><b>Almanac</b><small>all you have seen and heard</small></div>
        <nav></nav>
        <span class="back" data-back="1" title="Back to the entry before">‹ Back</span>
        <input type="search" placeholder="Search…" spellcheck="false">
      </header>
      <div class="cols"><div class="list"></div><section class="detail"></section></div>
      <footer><span class="dim">Click an entry to read it (↑ ↓ go up and down the list) · names in an entry lead to their own · Back returns</span></footer>`;
    this.list = root.querySelector(".list")!;
    this.detail = root.querySelector(".detail")!;
    this.search = root.querySelector("input")!;
    document.body.append(root);
    root.addEventListener("mousedown", (e) => {
      // Keep keys with the game (a draggable row must still be let start its drag).
      if (e.target !== this.search && !(e.target as HTMLElement).closest("[draggable]")) e.preventDefault();
    });
    // A spell in the book, or an item used from the bag (its row or the head of its page), dragged onto the
    // hotbar (hotbar.ts takes the drop).
    root.addEventListener("dragstart", (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>("[data-spell],[data-drag]");
      if (!el || !e.dataTransfer) return;
      if (el.dataset.spell) e.dataTransfer.setData(SPELL_DRAG, el.dataset.spell);
      else e.dataTransfer.setData(ITEM_DRAG, el.dataset.drag!);
      e.dataTransfer.effectAllowed = "copy";
      // Only the icon goes with the pointer, held by its middle.
      const ic = el.querySelector<HTMLElement>(".ic, .bigicon");
      if (ic) e.dataTransfer.setDragImage(ic, ic.offsetWidth / 2, ic.offsetHeight / 2);
    });
    root.addEventListener("contextmenu", (e) => e.preventDefault());
    root.addEventListener("click", (e) => this.click(e));
    // Typing in the search box is not playing: only Esc gets through to the game.
    this.search.addEventListener("keydown", (e) => {
      if (e.code === "ArrowUp" || e.code === "ArrowDown") {
        e.preventDefault();
        this.step(e.code === "ArrowUp" ? -1 : 1);
      }
      if (e.code !== "Escape") e.stopPropagation();
      else this.search.blur();
    });
    // ↑ and ↓ go up and down the list (held, they repeat); the search box does the same itself.
    window.addEventListener("keydown", (e) => {
      if ((e.code !== "ArrowUp" && e.code !== "ArrowDown") || e.target === this.search || !this.root.isConnected || this.root.offsetParent === null) return;
      this.step(e.code === "ArrowUp" ? -1 : 1);
    });
    this.search.addEventListener("input", () => (this.filter = this.search.value.trim().toLowerCase()));
  }

  /** The book was opened: the way back starts afresh. */
  reset(): void {
    this.history = [];
    this.shown = "";
  }

  /** Shows the quests (at one, if given) or the Almanac page (at its tab last shown). */
  section(s: "almanac" | "quests", id?: string): void {
    if (s === "quests") {
      this.tab = "quests";
      if (id) this.sel.quests = id;
    } else if (sectionOf(this.tab) !== "almanac") this.tab = this.lastTab;
    this.shown = "";
  }

  /** Shows a tab (one of the Person or Cooking page's, as the book turns to it). */
  show(tab: Tab): void {
    if (tab === this.tab) return;
    this.tab = tab;
    this.shown = "";
    if (this.filter) {
      this.filter = "";
      this.search.value = "";
    }
  }

  /** Turns the book to an item's entry, from the Bag or the Pot; Back returns there. */
  lookUp(item: string, from: LookedFrom): void {
    // Anything in hand has an entry, however it was come by (what the player made, by its kind).
    item = kindId(item);
    if (!this.journal.items[item]) this.journal.item(item);
    this.open(itemTab(item), itemEntry(item), from);
  }

  /** Turns the book to a known recipe's entry (a key of Journal.recipes), likewise. */
  lookUpRecipe(key: string, from: LookedFrom): void {
    this.open("recipes", `r:${key}`, from);
  }

  private open(tab: Tab, id: string, from: LookedFrom): void {
    this.history = [from];
    this.tab = tab;
    this.sel[tab] = id;
    this.filter = "";
    this.search.value = "";
    this.scrollToSel = true;
    this.shown = "";
    this.host.section(sectionOf(this.tab), this.tab);
  }

  /** Moves the choice up or down the list as it is shown (searched), by the arrow keys. Not
   *  remembered for Back: that is for the links followed. */
  step(dir: -1 | 1): void {
    const entries = this.entries(this.tab);
    const shown = this.filter ? entries.filter((e) => e.find.includes(this.filter)) : entries;
    if (!shown.length) return;
    const at = shown.findIndex((e) => e.id === this.sel[this.tab]);
    const next = at < 0 ? (dir > 0 ? 0 : shown.length - 1) : Math.max(0, Math.min(shown.length - 1, at + dir));
    if (shown[next].id === this.sel[this.tab]) return;
    this.sel[this.tab] = shown[next].id;
    this.scrollToSel = true;
  }

  /** How many entries a tab has, for the book's sub-tabs. */
  count(tab: Tab): number {
    return this.entries(tab).length;
  }

  private get journal(): Journal {
    return this.host.people.journal;
  }

  /** Redraws the page when what it shows has changed. */
  update(dt: number): void {
    const narrow = this.root.clientWidth < 720;
    this.root.classList.toggle("narrow", narrow);
    const h = this.host.hero;
    const key = JSON.stringify([this.tab, this.sel[this.tab], this.talksOpen, this.whereOpen, this.whereZoom, this.filter, this.journal.version, h.skills, h.level, h.spells, h.maxMe, h.schools, h.worn.main, h.readySpells, h.heldSpell,
      this.host.people.quests, this.host.people.kills, this.history.length, narrow]);
    if (key !== this.shown) {
      this.shown = key;
      this.render();
    } else if (this.picsWaiting > 0 && (this.picsWaiting -= dt) <= 0) this.drawPictures();
  }

  // ------------------------------------------------------------ drawing

  private render(): void {
    const entries = this.entries(this.tab);
    const count = (t: Tab) => (t === this.tab ? entries.length : this.entries(t).length);
    const section = sectionOf(this.tab);
    if (section === "almanac") this.lastTab = this.tab;
    // The quests are a page of their own, and the Person and Cooking pages' tabs are the
    // book's: only the Almanac page has tabs of its own.
    this.root.classList.toggle("questview", this.tab === "quests");
    this.root.classList.toggle("subview", section === "person" || section === "cooking");
    this.root.querySelector("nav")!.innerHTML = section !== "almanac" ? "" : TABS.map(([t, name]) =>
      `<span class="tab${t === this.tab ? " on" : ""}" data-tab="${t}">${name} <small>${count(t)}</small></span>`).join("");
    const back = this.root.querySelector<HTMLElement>(".back")!;
    const prev = this.history[this.history.length - 1];
    back.classList.toggle("off", !this.history.length);
    back.textContent = prev === "bag" ? "‹ Bag" : prev === "pot" ? "‹ Pot" : "‹ Back";
    back.title = prev === "bag" ? "Back to your bag" : prev === "pot" ? "Back to the pot" : "Back to the entry before";

    // The chosen entry must be one there is; else the first.
    let id = this.sel[this.tab];
    if (!id || !entries.some((e) => e.id === id)) id = this.sel[this.tab] = entries[0]?.id;

    const shown = this.filter ? entries.filter((e) => e.find.includes(this.filter)) : entries;
    let group = "";
    let rows = "";
    for (const e of shown) {
      if (e.group !== group) {
        group = e.group;
        rows += `<h4>${esc(group)}</h4>`;
      }
      rows += `<div class="row${e.id === id ? " on" : ""}" data-row="${esc(e.id)}"${e.spell ? spellDrag(e.spell) : e.item ? itemDrag(e.item) : ""}>
        <div class="ic">${e.icon}</div>
        <div class="nm"><b>${esc(e.name)}</b><small>${e.sub}</small></div></div>`;
    }
    const scroll = this.list.scrollTop;
    this.list.innerHTML = rows || `<p class="empty">${this.filter ? "Nothing found." : EMPTY[this.tab]}</p>`;
    this.list.scrollTop = scroll;
    if (this.scrollToSel) {
      this.scrollToSel = false;
      this.list.querySelector(".row.on")?.scrollIntoView({ block: "nearest" });
    }
    // The same entry redrawn (conversations shown or hidden) keeps its place; another starts
    // at the top, with its conversations hidden.
    const same = `${this.tab}:${id}` === this.detailShown;
    this.detailShown = `${this.tab}:${id}`;
    if (!same && this.talksOpen !== null && this.talksOpen !== id) this.talksOpen = null;
    if (!same) this.whereOpen = null;
    const top = this.detail.scrollTop;
    this.detail.innerHTML = id ? this.detailHtml(this.tab, id) : `<p class="empty">${EMPTY[this.tab]}</p>`;
    this.detail.scrollTop = same ? top : 0;
    this.drawPictures();
  }

  private drawPictures(): void {
    this.picsWaiting = 0;
    for (const c of this.root.querySelectorAll<HTMLCanvasElement>("canvas[data-plant]")) {
      if (c.dataset.drawn) continue;
      const art = this.host.plant(c.dataset.plant!);
      if (!art) continue;
      drawPlant(c, art);
      c.dataset.drawn = "1";
    }
    for (const c of this.root.querySelectorAll<HTMLCanvasElement>("canvas[data-mapat]")) {
      if (c.dataset.drawn) continue;
      const island = this.host.island();
      if (!island) {
        this.picsWaiting = 0.25;
        continue;
      }
      const at = this.whereAt(c.dataset.mapat!);
      if (at) drawWhere(c, island, at.at, at.reach / this.whereZoom);
      c.dataset.drawn = "1";
    }
    for (const c of this.root.querySelectorAll<HTMLCanvasElement>("canvas[data-pic]")) {
      if (c.dataset.drawn) continue;
      const [kind, variant, person] = c.dataset.pic!.split("|");
      const sheets = this.host.picture(kind as SheetKey, variant, person || undefined);
      if (!sheets) {
        this.picsWaiting = 0.25;
        continue;
      }
      // People face the viewer; animals stand three-quarters on, which shows their shape.
      drawPicture(c, sheets, person || !DEFS[kind as SheetKey]?.animal || kind.startsWith("adventurer") ? "s" : "sw");
      c.dataset.drawn = "1";
    }
  }

  // ------------------------------------------------------------ the lists

  private entries(tab: Tab): Entry[] {
    const j = this.journal;
    const people = this.host.people;
    switch (tab) {
      case "people": {
        // By town, then by stretch of country (never by building), the latest seen first.
        const bare = (n: string) => n.replace(/^the /i, "");
        return Object.entries(j.people)
          .map(([id, p]) => ({ id, p, ...this.districtOf(p.place) }))
          .sort((a, b) => Number(b.town) - Number(a.town) || bare(a.name).localeCompare(bare(b.name)) || b.p.seen - a.p.seen)
          .map(({ id, p, name: group }) => {
            const m = people.all[id];
            const mood = m && m.talks > 0 ? opinionWord(m.opinion) : null;
            const state = m?.dead ? `<em class="bad">dead</em>` : this.host.inParty(id) ? `<em class="good">with you</em>`
              : people.company.employees[id] ? `<em class="good">works for you${people.company.outWith(id) ? ", out at work" : ""}</em>`
              : mood ? `<em style="color:${mood.color}">${mood.word}</em>` : `<em class="dim">not spoken to</em>`;
            // Where they should be now, for those whose day the player knows.
            const def = defOf(id, p);
            const stop = def ? stopNow(def, people.clock) : null;
            const now = stop && mood && !m?.dead && !this.host.inParty(id)
              ? ` · <span class="dim">now: ${esc(this.stopPlace(stop, group))}</span>` : "";
            return {
              id, group, name: p.name, sub: `${esc(p.title ?? "")}${p.title ? " · " : ""}${state}${now}`,
              icon: pic(p.kind, p.variant, id, "mini"), find: `${p.name} ${p.title ?? ""} ${p.place.mapName} ${group}`.toLowerCase(),
            };
          });
      }
      case "quests": {
        // Under way, then standing offers, then done, then failed, then abandoned; in the order they were
        // taken up.
        const qs = this.host.people.quests;
        const order = (q: string) => (qs[q].dropped ? 4 : qs[q].step === "failed" ? 3 : qs[q].step === "done" ? 2 : QUESTS[q].standing ? 1 : 0);
        // Last, how deep the player has been in the sewers, once they have been down.
        const { deepest } = people.sewer;
        const record = deepest ? [{
          id: SEWERS.place, group: "How deep", name: SEWERS.name, sub: `Deepest: level ${deepest}`, icon: `<span class="glyph">↓</span>`, find: `${SEWERS.name} deepest`.toLowerCase(),
        }] : [];
        return Object.keys(qs).filter((q) => QUESTS[q]).sort((a, b) => order(a) - order(b)).map((q) => {
          const def = QUESTS[q];
          const done = qs[q].step === "done";
          const ready = !over(qs[q]) && people.ready(q, this.host.hero);
          return {
            id: q, group: ["Under way", "Standing offers", "Done", "Failed", "Abandoned"][order(q)], name: def.title,
            sub: ready ? `<span class="good">Ready: return to ${esc(giverName(def))}</span>` : esc(def.giver),
            icon: `<span class="glyph">${done ? "✓" : qs[q].step === "failed" ? "✗" : def.standing ? "⚑" : "!"}</span>`,
            find: `${def.title} ${def.giver}`.toLowerCase(),
          };
        }).concat(record);
      }
      case "wildlife": {
        return (Object.entries(j.creatures) as [SheetKey, NonNullable<Journal["creatures"][SheetKey]>][])
          .map(([kind, c]) => {
            const def = DEFS[kind];
            const slain = people.kills[kind] ?? 0;
            const where = Object.values(c.places).map((p) => p.mapName);
            return {
              id: kind, group: def.animal ? "Animals" : "Foes", name: def.name,
              sub: `${slain ? `${slain} slain · ` : ""}${esc(where.join(", "))}`,
              icon: pic(kind, c.variant, "", "mini"), find: `${def.name} ${where.join(" ")}`.toLowerCase(),
            };
          })
          .sort((a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name));
      }
      case "plants": {
        return this.knownPlants().map((name) => {
          const where = Object.values(j.plants[name]?.places ?? {}).map((p) => p.mapName);
          const got = this.plantGives(name);
          const sub = got.length ? esc(got.map((i) => ITEMS[i].name).join(", ")) : `<em class="dim">nothing gathered yet</em>`;
          return {
            id: name, group: PLANT_GROUPS[plantHabitat(name)], name, sub,
            icon: `<canvas class="mini" data-plant="${esc(name)}"></canvas>`,
            find: `${name} ${got.map((i) => ITEMS[i].name).join(" ")} ${where.join(" ")}`.toLowerCase(),
          };
        }).sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group) || a.name.localeCompare(b.name));
      }
      case "rocks": {
        return this.knownRocks().map((kind) => {
          const where = Object.values(j.rocks[kind]?.places ?? {}).map((p) => p.mapName);
          const got = this.rockGives(kind).map((i) => ITEMS[i].name);
          return {
            id: kind, group: ROCK_GROUPS[ROCKS[kind].shape], name: ROCKS[kind].name,
            sub: got.length ? esc(got.join(", ")) : `<em class="dim">not mined yet</em>`,
            icon: `<canvas class="mini" data-plant="rock:${kind}"></canvas>`,
            find: `${ROCKS[kind].name} ${got.join(" ")} ${where.join(" ")}`.toLowerCase(),
          };
        }).sort((a, b) => ROCK_ORDER.indexOf(a.group) - ROCK_ORDER.indexOf(b.group) || a.name.localeCompare(b.name));
      }
      case "fish": {
        const out: Entry[] = [];
        for (const f of FISH) {
          const caught = this.caught(f.id);
          if (!caught && !j.items[f.id] && !this.heardOf(f.id).length) continue;
          out.push({
            id: `f:${f.id}`, group: "Fish", name: ITEMS[f.id].name, sub: caught ? `${caught} caught` : `<em class="dim">not caught yet</em>`,
            icon: itemIcon(f.id), find: `${ITEMS[f.id].name} fish`.toLowerCase(), item: f.id,
          });
        }
        // Big fish: the prime grade of each, once landed or seen.
        for (const f of FISH) {
          const id = `prime_${f.id}`;
          if (!j.items[id]) continue;
          const d = ITEMS[id];
          out.push({ id: `f:${id}`, group: "Big fish", name: d.name, sub: esc(statSummary(d)), icon: itemIcon(id), find: `${d.name} big fish`.toLowerCase(), item: id });
        }
        for (const [key, w] of Object.entries(j.waters)) {
          const n = Object.values(w.caught).reduce((a, b) => a + b, 0);
          out.push({
            id: `w:${key}`, group: "Waters fished", name: w.name, sub: `${w.kind} · ${esc(w.place.mapName)} · ${n} caught`,
            icon: `<span class="glyph">≈</span>`, find: `${w.name} ${w.kind} ${w.place.mapName}`.toLowerCase(),
          });
        }
        return out;
      }
      case "items":
      case "gear": {
        // In groups (itemGroup): the gear by slot, the rest by what sort of thing it is.
        const order = tab === "gear" ? GEAR_GROUPS : ITEM_GROUPS;
        return Object.keys(j.items)
          .filter((id) => ITEMS[id] && itemTab(id) === tab)
          .map((id) => {
            const d = ITEMS[id];
            const group = itemGroup(id);
            return { id, group, name: d.name, sub: esc(statSummary(d)), icon: itemIcon(id), find: `${d.name} ${kindName(d)} ${group}`.toLowerCase(), item: id };
          })
          .sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || a.name.localeCompare(b.name));
      }
      case "skills": {
        const h = this.host.hero;
        const groups = { weapons: "Weapons", body: "Body", trades: "Trades" };
        const out: Entry[] = [];
        for (const [id, def] of Object.entries(SKILLS) as [SkillId, (typeof SKILLS)[SkillId]][]) {
          // As the panel lists them: a taught skill once taught, any other once practised.
          const s = h.skills[id];
          if (def.taughtBy || def.known ? s.level >= 1 : s.level > 1 || s.xp > 0) {
            out.push({ id, group: groups[def.group], name: def.name, sub: `Level ${h.skills[id].level}`, icon: `<span class="glyph">✦</span>`, find: def.name.toLowerCase() });
          }
        }
        for (const [id, offers] of Object.entries(j.offers) as [SkillId, Record<string, unknown>][]) {
          if (h.knows(id)) continue;
          const who = Object.keys(offers).map((p) => j.people[p]?.name ?? p);
          out.push({
            id, group: "Not learned yet", name: SKILLS[id].name, sub: `offered by ${esc(who.join(", "))}`,
            icon: `<span class="glyph dim">✧</span>`, find: `${SKILLS[id].name} ${who.join(" ")}`.toLowerCase(),
          });
        }
        return out;
      }
      case "spells": {
        // The book first (by school, easiest first), then the pool and the schools, then
        // spells only heard of: a scroll seen.
        const h = this.host.hero;
        const seen = (s: SpellId) => h.knowsSpell(s) || !!j.items[`scroll_${s}`];
        const ids = (Object.keys(SPELLS) as SpellId[]).sort((a, b) =>
          SCHOOL_IDS.indexOf(SPELLS[a].major) - SCHOOL_IDS.indexOf(SPELLS[b].major) || spellRank(a) - spellRank(b) || SPELLS[a].name.localeCompare(SPELLS[b].name));
        const rank = (s: SpellId) => `${SCHOOLS[SPELLS[s].major].name}${spellRank(s) > 1 ? ` ${spellRank(s)}` : ""}`;
        const out: Entry[] = [];
        for (const id of ids.filter((s) => h.knowsSpell(s))) {
          const def = SPELLS[id];
          const casts = j.spells[id]?.casts ?? 0;
          const why = cannotCast(h, id, true);
          out.push({
            id, group: "In your book", name: def.name,
            sub: `${rank(id)} · ${def.cost} ME${casts ? ` · cast ${casts}` : ""}${why ? ` · <em class="bad">can't cast yet</em>` : ""}`,
            spell: id, icon: spellSvg(id), find: `${def.name} ${schoolsText(id)}`.toLowerCase(),
          });
        }
        out.push({
          id: ME_ENTRY, group: "Magic", name: "Magic energy", sub: `${h.maxMe} max ME`,
          icon: `<span class="glyph me">◈</span>`, find: "magic energy me",
        });
        for (const sc of SCHOOL_IDS) {
          const st = h.schools[sc];
          const of = (Object.keys(SPELLS) as SpellId[]).filter((s) => SPELLS[s].major === sc && seen(s)).length;
          if (!of && st.xp === 0 && st.level <= 1) continue;
          out.push({
            id: SCHOOL_ENTRY + sc, group: "Schools", name: SCHOOLS[sc].name, sub: `Level ${st.level} · ${of} spell${of === 1 ? "" : "s"} known of`,
            icon: `<span class="glyph" style="color:${SCHOOLS[sc].tint}">✦</span>`, find: `${SCHOOLS[sc].name} school`.toLowerCase(),
          });
        }
        for (const id of ids.filter((s) => !h.knowsSpell(s) && j.items[`scroll_${s}`])) {
          const def = SPELLS[id];
          out.push({
            id, group: "Not in your book", name: def.name, sub: `${rank(id)} · a scroll seen`,
            icon: `<span class="dimmed">${spellSvg(id)}</span>`, find: `${def.name} ${schoolsText(id)}`.toLowerCase(),
          });
        }
        return out;
      }
      case "foraged":
      case "provisions":
      case "meat":
      case "potions": {
        // What has been come by, and (provisions and potions) every dish or potion a recipe is
        // known for, one entry each with its recipes in it. Failed mixes are kept in the journal
        // (the cooking window warns of them) but not listed.
        const ids = new Set(Object.keys(j.items).filter((id) => ITEMS[id] && itemTab(id) === tab));
        for (const r of Object.values(j.recipes)) if (r.result && ITEMS[r.result] && itemTab(r.result) === tab) ids.add(r.result);
        const recipesFor = (id: string) => Object.entries(j.recipes).filter(([, r]) => r.result === id);
        const group = (id: string) => {
          const d = ITEMS[id];
          if (tab === "foraged") return forageGroup(id);
          if (tab === "potions") return potionOf(id) ? POTION_BASES[potionOf(id)!.base].family : "Cures and healing";
          if (tab === "meat") return d.heal ? "Cured and cooked" : id.startsWith("prime_") ? "Prime cuts" : "Raw meat";
          return d.dish ? "Dishes" : "Food and drink";
        };
        const order = tab === "potions" ? ["Cures and healing", ...FAMILIES]
          : tab === "provisions" ? ["Dishes", "Food and drink"]
            : tab === "meat" ? ["Raw meat", "Prime cuts", "Cured and cooked"] : [...FORAGE_GROUPS, "Other"];
        return [...ids].map((id) => {
          const d = ITEMS[id];
          const rs = recipesFor(id);
          const sub = esc(statSummary(d)) + (rs.length ? ` · <em>${rs.length} recipe${rs.length === 1 ? "" : "s"}</em>` : "");
          const parts = rs.flatMap(([k, r]) => recipeParts(k, r));
          // A potion sorts by its base, then weak to long, so a base's variants stay together.
          const po = potionOf(id);
          const sort = po ? `${POTION_BASES[po.base].name} ${VARIANTS.indexOf(po.variant)}` : d.name;
          return { id: FOOD_ENTRY + id, group: group(id), name: d.name, sub, icon: itemIcon(id), find: `${d.name} ${kindName(d)} ${parts.join(" ")}`.toLowerCase(), item: id, sort };
        }).sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || a.sort.localeCompare(b.sort)).map(({ sort: _, ...e }) => e);
      }
      case "lore": {
        const out: Entry[] = [{
          id: KITCHEN_ENTRY, group: "The kitchen", name: "Cooking and brewing", sub: "how it goes",
          icon: itemIcon("hunters_stew"), find: "cooking brewing kitchen pot",
        }];
        for (const [id, h] of Object.entries(HINTS)) {
          if (!j.lore[id]) continue;
          const tint = POTION_BASES[h.about[0]]?.tint ?? "#d8c49a";
          out.push({
            id: `h:${id}`, group: "Brewers' hints", name: h.text.replace(/[:,.].*$/, ""), sub: esc(h.text),
            icon: `<span class="glyph" style="color:${tint}">❖</span>`, find: `${h.text} ${h.about.map((b) => POTION_BASES[b]?.name ?? b).join(" ")}`.toLowerCase(),
          });
        }
        return out;
      }
      case "recipes": {
        // Every mix that made something, by what it made; then written recipes come by.
        const out: Entry[] = Object.entries(j.recipes)
          .filter(([, r]) => r.result && ITEMS[r.result])
          .map(([key, r]) => {
            const d = ITEMS[r.result!];
            const parts = recipeParts(key, r);
            return {
              id: `r:${key}`, group: r.mode === "brew" ? "Potions" : "Dishes", name: d.name, sub: esc(parts.join(", ")),
              icon: itemIcon(r.result!), find: `${d.name} ${parts.join(" ")}`.toLowerCase(),
            };
          })
          .sort((a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name) || a.sub.localeCompare(b.sub));
        for (const id of Object.keys(j.items).filter((id) => ITEMS[id]?.recipe).sort((a, b) => ITEMS[a].name.localeCompare(ITEMS[b].name))) {
          const d = ITEMS[id];
          out.push({ id: FOOD_ENTRY + id, group: "Written recipes", name: d.name, sub: esc(kindName(d)), icon: itemIcon(id), find: d.name.toLowerCase() });
        }
        return out;
      }
    }
  }

  /** How cooking and brewing go. */
  private kitchenHtml(): string {
    const j = this.journal;
    const made = Object.values(j.recipes).filter((r) => r.result).length;
    const dishes = Object.values(DISHES).map((d) => d.name);
    return `<div class="dhead"><div class="bigicon">${itemIcon("hunters_stew")}</div><div class="title"><b>Cooking and brewing</b>
        <small>${made} recipe${made === 1 ? "" : "s"} known</small></div></div>
      <p class="text">Anything gathered, caught or butchered goes in the pot, and bread and cheese too: two to four
        things at once (K, or Cooking in the panel). A mix that makes nothing is lost.</p>
      <h3>Cooking</h3>
      <p>A dish wants the right kinds of thing: meat or fish (game, fowl, a sea fish, small fry...), roots, leaves,
        herbs, fruit, berries, nuts, mushrooms, grain, something sweet. Meat and roots make a stew; berries and nuts a
        pudding; grain alone, ground and baked, a loaf of bread. Many dishes want one thing in particular as well:
        venison and grain make a pasty, a pike with bread and herbs is stuffed and baked. Where two dishes could be
        made, the one that asks for something particular wins. A prime cut or a big fish makes a prime dish, that does
        you more good. Poisons, things that are not food, and parts of beasts spoil the pot. Cooks know
        ${dishes.length} dishes or more; your recipes show what each takes ("any meat, any root"). A meal does you good
        for five to ten minutes; only the last one eaten counts.</p>
      <h3>Brewing</h3>
      <p>Every potion has its recipes, the same everywhere: two to four things, each a thing by name, or anything of a
        sort, a colour, a habitat, an hour or a scarcity ("anything red, any sap"). Meat, fish and the parts of beasts
        go in only by name. Two things make a weak potion; three a stronger one, or a blend of two weak ones; four a
        strong one, or a blend. Three or four things that fill no recipe make what the best of them would, the rest
        lost in the brew. The scarcer the things in the pot, the stronger it may come out. Potions of different kinds
        work together; the same kind again takes the place of the first.</p>
      <p class="dim">Ask about: people who brew, cook, dye or hunt know a hint or two. What they tell you is kept
        here.</p>`;
  }

  /** A dish or potion in the Kitchen: the thing itself (if come by), and every recipe known
   *  for it, with its ingredients. */
  private foodHtml(id: string): string {
    const j = this.journal;
    const d = ITEMS[id];
    if (!d) return "";
    const keys = Object.keys(j.recipes).filter((k) => j.recipes[k].result === (dishOf(id) ?? id));
    const head = j.items[id] ? this.itemHtml(id, true)
      : `<div class="dhead"${itemDrag(id)}><div class="bigicon">${itemIcon(id)}</div><div class="title"><b>${esc(d.name)}</b>
          <small>${esc(kindName(d))} · not made yet</small></div></div>
         <div class="stats">${statLines(d).join("")}</div><p class="text">${esc(d.text)}</p>`;
    const recipes = keys.map((k, i) => this.recipeBody(k, keys.length > 1 ? i + 1 : 0)).join("");
    // Come by or not, who sells and buys it (itemHtml has it for one come by).
    return head + recipes + this.potionHtml(id) + (j.items[id] ? "" : this.tradeHtml(id)) + this.writtenHtml(id);
  }

  /** A potion's page, after its own recipes: its family, every variant (seen or not, with your
   *  recipes for each), and the hints heard that point to it. */
  private potionHtml(id: string): string {
    const p = potionOf(id);
    if (!p) return "";
    const j = this.journal;
    const b = POTION_BASES[p.base];
    const variants = variantsOf(p.base).map((v) => {
      const item = potionId(p.base, v);
      const own = Object.keys(j.recipes).filter((k) => k.startsWith("potion:") && j.recipes[k].result === item).length;
      const seen = !!j.items[item] || own > 0;
      const name = `${v.charAt(0).toUpperCase()}${v.slice(1)}`;
      const link = item === id ? `<b>${name}</b>` : seen ? go("items", item, name) : `<span class="dim">${name}</span>`;
      return `<li class="it">${itemIcon(item)}${link} <span class="dim">· ${esc(draughtText(ITEMS[item]))}${own ? ` · ${own} recipe${own === 1 ? "" : "s"}` : seen ? "" : " · not seen"}</span></li>`;
    }).join("");
    const hints = Object.entries(HINTS).filter(([h, x]) => j.lore[h] && x.about.includes(p.base))
      .map(([h, x]) => `<li>${go("lore", `h:${h}`, x.text)}</li>`).join("");
    return `<h3>${esc(b.name)} · ${esc(b.family)}</h3><ul>${variants}</ul>${hints ? `<h3>Hints you have heard</h3><ul>${hints}</ul>` : ""}`;
  }

  /** What a recipe takes, a line each: a potion's ingredients with their signs; a dish's needs
   *  (a thing by name with its signs, else the kind: "Any meat ×2"), and what it was last made with. */
  private recipeItemsHtml(key: string, r: RecipeEntry): string {
    const thing = (i: string) => `<li class="it">${itemIcon(i)}${ITEMS[i] ? go("items", i, ITEMS[i].name) : esc(i)}
      <span class="dim">· ${attrsHtml(i)}</span></li>`;
    const last = r.made && r.items.length ? `<p class="dim">Last made with ${esc(r.items.map((i) => ITEMS[i]?.name ?? i).join(", "))}.</p>` : "";
    if (key.startsWith("potion:")) {
      const p = potionRecipe(key.slice(7));
      if (!p) return "";
      // Each slot: a thing by name, or the attribute and the things known that have it.
      const slots = p.needs.map((s) => {
        if (!s.includes(":")) return thing(s);
        const known = Object.keys(this.journal.items).filter((i) => ITEMS[i] && fills(i, s)).sort((x, y) => ITEMS[x].name.localeCompare(ITEMS[y].name));
        return `<li class="it">${iconSvg("pouch", "#b8a07a")}${esc(slotWord(s).replace(/^./, (c) => c.toUpperCase()))}${known.length
          ? ` <span class="dim">· ${esc(known.slice(0, 8).map((i) => ITEMS[i].name).join(", "))}${known.length > 8 ? "…" : ""}</span>` : ""}</li>`;
      }).join("");
      return `${slots}</ul>${last}<ul>`;
    }
    if (!key.startsWith("dish:") || !r.result) return r.items.map(thing).join("");
    const d = DISHES[r.result];
    const needs = dishNeeds(r.result).map(({ need, n }) => needIsItem(need) ? thing(need).replace("</li>", n > 1 ? ` ×${n}</li>` : "</li>")
      : `<li class="it">${needIcon(need)}${esc(needWord(need).replace(/^./, (c) => c.toUpperCase()))}${n > 1 ? ` ×${n}` : ""}${DISH_GROUPS[need]
        ? ` <span class="dim">· ${esc(DISH_GROUPS[need].items.map((i) => ITEMS[i]?.name ?? i).join(", "))}</span>` : ""}</li>`).join("");
    const total = Object.values(d?.needs ?? {}).reduce((a, n) => a + n, 0);
    const more = (d?.least ?? 0) - total;
    const rules = [more > 0 ? `${more === 1 ? "One more thing" : `${more} more things`}${d?.only ? "" : " of any kind"}` : "",
      d?.only ? patternText(r.result).split(" · ")[1]?.replace(/^./, (c) => c.toUpperCase()) ?? "" : ""].filter(Boolean);
    return `${needs}${rules.map((t) => `<li class="dim">${esc(t)}</li>`).join("")}</ul>${last}<ul>`;
  }

  /** One recipe: who it came from, how often made, and the ingredients with their signs. */
  private recipeBody(key: string, n: number): string {
    const j = this.journal;
    const r: RecipeEntry | undefined = j.recipes[key];
    if (!r?.result) return "";
    const who = r.from === "tried" ? "found by trying" : r.from === "written" ? "from a written recipe" : j.people[r.from] ? `taught by ${go("people", r.from, j.people[r.from].name)}` : `taught by ${esc(r.from)}`;
    const items = this.recipeItemsHtml(key, r);
    return `<h3>Recipe${n ? ` ${n}` : ""}</h3><p class="dim">${r.mode === "brew" ? "Brewed" : "Cooked"} · ${who}${r.made ? ` · made ${r.made} time${r.made === 1 ? "" : "s"}` : " · not made yet"}</p><ul>${items}</ul>${cookLink(key)}`;
  }

  private recipeHtml(key: string): string {
    const j = this.journal;
    const r: RecipeEntry | undefined = j.recipes[key];
    const made = r?.result ? ITEMS[r.result] : null;
    if (!r || !made) return "";
    const who = r.from === "tried" ? "Found by trying" : r.from === "written" ? "From a written recipe" : j.people[r.from] ? `Taught by ${go("people", r.from, j.people[r.from].name)}` : `Taught by ${esc(r.from)}`;
    const items = this.recipeItemsHtml(key, r);
    const head = `<div class="dhead"><div class="bigicon">${itemIcon(r.result!)}</div><div class="title"><b>${go("items", r.result!, made.name)}</b>
          <small>${r.mode === "brew" ? "Brewed" : "Cooked"} · ${who}${r.made ? ` · made ${r.made} time${r.made === 1 ? "" : "s"}` : " · not made yet"}</small></div></div>
         <div class="stats">${statLines(made).join("")}</div>`;
    return `${head}<h3>Ingredients</h3><ul>${items}</ul>${cookLink(key)}${this.tradeHtml(r.result!)}${this.writtenHtml(r.result!)}`;
  }

  /** The written recipes for a dish or potion (a scroll that teaches it), and who trades in
   *  them, where the player has come across one. */
  private writtenHtml(result: string): string {
    const j = this.journal;
    const written = Object.keys(ITEMS).filter((id) => {
      const r = ITEMS[id].recipe;
      return r && j.items[id] && (r === result || result.startsWith(`${r}_`));
    });
    return written.map((id) => `<h3>Its written recipe</h3><ul><li class="it">${itemIcon(id)}${go("items", id, ITEMS[id].name)}</li></ul>${this.tradeHtml(id)}`).join("");
  }

  /** A brewer's hint: who told it, and the potions it points toward, with your recipes for
   *  them. */
  private hintHtml(id: string): string {
    const j = this.journal;
    const h = HINTS[id];
    if (!h) return "";
    const who = j.lore[id];
    const by = who && j.people[who] ? go("people", who, j.people[who].name) : who === "almanac" ? "the almanac" : esc(who ?? "");
    const potions = h.about.map((b) => {
      const mine = Object.entries(j.recipes).filter(([k, r]) => k.startsWith("potion:") && r.result && potionOf(r.result)?.base === b);
      const known = mine.map(([k]) => keyText(k)).join("; ");
      const name = POTION_BASES[b].name;
      const any = POTION_RECIPES.find((r) => r.makes === b);
      const item = any ? `potion_${b}_${any.variant}` : "";
      return `<li class="it">${itemIcon(item)}${j.items[item] ? go("items", item, name) : esc(name)}${known ? ` <span class="dim">· your recipes: ${esc(known)}</span>` : ""}</li>`;
    }).join("");
    return `<div class="dhead"><div class="bigicon"><span class="glyph" style="color:${POTION_BASES[h.about[0]]?.tint ?? "#d8c49a"}">❖</span></div><div class="title"><b>A brewer's hint</b>
        <small>told by ${by}</small></div></div>
      <p class="text">"${esc(h.text)}"</p>
      ${potions ? `<h3>It points toward</h3><ul>${potions}</ul>` : ""}`;
  }

  // ------------------------------------------------------------ entries

  private detailHtml(tab: Tab, id: string): string {
    switch (tab) {
      case "people": return this.personHtml(id);
      case "quests": return this.questHtml(id);
      case "wildlife": return this.creatureHtml(id as SheetKey);
      case "plants": return this.plantHtml(id);
      case "rocks": return this.rockHtml(id);
      case "fish": return id.startsWith("w:") ? this.waterHtml(id.slice(2))
        : id.startsWith("f:prime_") ? this.itemHtml(id.slice(2)) : this.fishHtml(id.slice(2));
      case "items": case "gear": return this.itemHtml(id);
      case "skills": return this.skillHtml(id as SkillId);
      case "spells": return id === ME_ENTRY ? this.meHtml()
        : id.startsWith(SCHOOL_ENTRY) ? this.schoolHtml(id.slice(SCHOOL_ENTRY.length) as School) : this.spellHtml(id as SpellId);
      case "foraged": case "provisions": case "meat": case "potions": case "lore": case "recipes":
        return id === KITCHEN_ENTRY ? this.kitchenHtml()
          : id.startsWith(FOOD_ENTRY) ? (id.slice(FOOD_ENTRY.length) in MADE_ITEMS ? this.foodHtml(id.slice(FOOD_ENTRY.length)) : this.itemHtml(id.slice(FOOD_ENTRY.length)))
          : id.startsWith("h:") ? this.hintHtml(id.slice(2)) : this.recipeHtml(id.slice(2));
    }
  }

  /** The pool of magic energy: how deep, and how it grows and refills. */
  private meHtml(): string {
    const h = this.host.hero;
    const need = meNeed(h.ownMe);
    const schools = SCHOOL_IDS.filter((sc) => this.entries("spells").some((e) => e.id === SCHOOL_ENTRY + sc));
    return `<div class="dhead"><div class="bigicon"><span class="glyph me">◈</span></div><div class="title"><b>Magic energy</b>
        <small>${h.maxMe} max ME${h.maxMe >= MAX_ME ? " (the most there is)" : ""} · ${Math.floor(h.me)} in hand now</small></div></div>
      ${h.ownMe < MAX_ME ? `<div class="bar me"><i style="width:${(100 * h.meXp) / need}%"></i><span>${Math.floor(h.meXp)} / ${need} ME spent to ${h.maxMe + 1}</span></div>` : ""}
      <p class="text">Every spell spends ME. Every point spent is practice, and the pool slowly deepens, so more can
        be cast before resting. What a spell needs, and how hard it hits, comes from its school.</p>
      <table class="kv">
        <tr><th>Comes back</th><td>${meRegen(h.maxMe, true).toFixed(1)} ME a second in a fight, ${meRegen(h.maxMe, false).toFixed(1)} out of one; all of it in a night's sleep</td></tr>
        ${schools.length ? `<tr><th>Schools</th><td>${schools.map((sc) => `${go("spells", SCHOOL_ENTRY + sc, SCHOOLS[sc].name)} ${h.school(sc)}`).join(" · ")}</td></tr>` : ""}
      </table>`;
  }

  /** A school of magic: its level, what practice it wants, and its spells with the level each
   *  needs. */
  private schoolHtml(sc: School): string {
    const h = this.host.hero;
    const def = SCHOOLS[sc];
    const st = h.schools[sc];
    const need = schoolNeed(st.level);
    const seen = (s: SpellId) => h.knowsSpell(s) || !!this.journal.items[`scroll_${s}`];
    const all = (Object.keys(SPELLS) as SpellId[]).sort((a, b) => spellRank(a) - spellRank(b));
    const major = all.filter((s) => SPELLS[s].major === sc && seen(s));
    const minor = all.filter((s) => SPELLS[s].minor === sc && seen(s));
    const row = (s: SpellId) => {
      const lvl = spellRank(s);
      const open = h.school(sc) >= lvl || SPELLS[s].major !== sc;
      return `<li>${go("spells", s, SPELLS[s].name)} ${SPELLS[s].major === sc ? `<span class="${open ? "good" : "bad"}">${lvl > 1 ? `needs ${def.name} ${lvl}` : "needs nothing"}${open ? "" : ` (${lvl - st.level} more)`}</span>` : `<span class="dim">(${SCHOOLS[SPELLS[s].major].name})</span>`}
        ${h.knowsSpell(s) ? "" : ` <span class="dim">· not in your book</span>`}</li>`;
    };
    return `<div class="dhead"><div class="bigicon"><span class="glyph" style="color:${def.tint}">✦</span></div><div class="title"><b>${def.name}</b>
        <small>Level ${st.level}${st.level >= MAX_SCHOOL ? " (the most there is)" : ""}</small></div></div>
      ${st.level < MAX_SCHOOL ? `<div class="bar"><i style="width:${(100 * st.xp) / need}%;background:${def.tint}"></i><span>${Math.floor(st.xp)} / ${need} to level ${st.level + 1}</span></div>` : ""}
      <p class="text">${esc(def.text)}</p>
      <table class="kv">
        <tr><th>Grows by</th><td>Casting its spells: their cost in ME as practice, ${Math.round(MINOR_SHARE * 100)}% of it where it is the lesser school</td></tr>
        <tr><th>Gives</th><td>Its spells hit, heal and last +${3 * (st.level - 1)}% more; +${st.level - 1}% where it is the lesser school</td></tr>
      </table>
      ${major.length ? `<h3>Its spells</h3><ul>${major.map(row).join("")}</ul>` : `<p class="dim">You know of none of its spells yet.</p>`}
      ${minor.length ? `<h3>Spells that draw on it</h3><ul>${minor.map(row).join("")}</ul>` : ""}`;
  }

  private spellHtml(id: SpellId): string {
    const j = this.journal;
    const h = this.host.hero;
    const def = SPELLS[id];
    if (!def) return "";
    const known = h.knowsSpell(id);
    const e = j.spells[id];
    const aim = { point: "Aimed at a spot: flies toward the mouse pointer", creature: "Aimed at a creature: whoever is under the pointer", self: "Cast on yourself" }[def.target];
    const why = known ? cannotCast(h, id, true) : null;
    const learned = !known ? `<span class="dim">Not in your book: read its scroll to learn it</span>`
      : e?.from === "scroll" ? "From a scroll"
      : e && e.from !== "start" ? `Taught by ${j.people[e.from] ? go("people", e.from, j.people[e.from].name) : esc(e.from)}`
      : "Known from the start";
    const scroll = `scroll_${id}`;
    const out: string[] = [];
    out.push(`<div class="dhead"${known ? spellDrag(id) : ""}><div class="bigicon${known ? "" : " dimmed"}">${spellSvg(id)}</div><div class="title"><b>${esc(def.name)}</b>
        <small>${def.cost} ME${def.cooldown >= 1 ? ` · ${def.cooldown}s between casts` : ""}</small>
        <div>${known ? (why ? `<span class="bad">${esc(why)}</span>` : `<span class="good">Ready to cast</span>`) : learned}</div></div></div>
      <p class="text">${esc(def.text)}</p>
      <table class="kv">
        <tr><th>School</th><td>${go("spells", SCHOOL_ENTRY + def.major, SCHOOLS[def.major].name)}${def.minor ? `, drawing on ${go("spells", SCHOOL_ENTRY + def.minor, SCHOOLS[def.minor].name)}` : ""}</td></tr>
        <tr><th>Does</th><td>${esc(spellSummary(h, id))}</td></tr>
        <tr><th>Aim</th><td>${aim}</td></tr>
        <tr><th>Needs</th><td>${spellNeeds(h, id).map((n) => `<span class="${n.ok ? "good" : "bad"}">${n.ok ? "✓" : "✗"} ${esc(n.text)}</span>`).join("<br>") || "Nothing: any caster can try it"}</td></tr>
        ${known ? `<tr><th>Learned</th><td>${learned}</td></tr><tr><th>Cast</th><td>${e?.casts ? `${e.casts} time${e.casts === 1 ? "" : "s"}` : "Never yet"}</td></tr>` : ""}
      </table>
      <p class="dim">It grows stronger as its school does: see ${go("spells", SCHOOL_ENTRY + def.major, SCHOOLS[def.major].name)}.</p>`);
    if (known) {
      out.push(h.heldSpell === id ? `<p class="good">In your hands: a right click casts it</p>`
        : h.readySpells.includes(id) ? `<p class="dim">Kept in your Equip squares: take it up from the hotbar's hand, or with Q, and a right click casts it</p>`
        : `<button class="talks-btn" data-equip="${id}">Keep ready in Equip</button> <span class="dim">to hold it in empty hands (Q) and cast it with a right click</span>`);
    }
    if (j.items[scroll]) out.push(`<h3>Its scroll</h3><ul><li class="it">${itemIcon(scroll)}${go("items", scroll, ITEMS[scroll].name)}</li></ul>${this.tradeHtml(scroll)}`);
    return out.join("");
  }

  /** A person's likes and dislikes, and the gifts given them. */
  private tastesHtml(id: string, name: string, def: ReturnType<typeof defOf>): string {
    const j = this.journal;
    const m = this.host.people.all[id];
    const t = j.tastes[id];
    const taste = def?.gifts;
    const by = (from: string) => from === id ? "said so" : `told by ${j.people[from] ? go("people", from, j.people[from].name) : esc(personOf(from)?.name ?? from)}`;
    const hintFrom = t?.hint ?? (taste?.hint && m && m.opinion >= HINT_AT ? id : undefined);
    const hint = taste?.hint && hintFrom
      ? `<p>${hintFrom === id ? `${esc(name)} has let slip` : `${by(hintFrom)}`}: <i>${esc(taste.hint)}</i></p>` : "";
    const thing = (x: string) => x.startsWith("@") ? `<i>${esc(GROUP_WORDS[x.slice(1)] ?? x.slice(1))}</i>`
      : ITEMS[x] ? go("items", x, ITEMS[x].name) : esc(x);
    const tried = m?.gifts ?? {};
    const rows = REACTIONS.map(([r, label]) => {
      const given = Object.entries(tried).filter(([, x]) => x === r).map(([item]) => `${thing(item)} <span class="dim">(given)</span>`);
      const told = Object.entries(t?.told ?? {}).filter(([x, e]) => e.r === r && tried[x] === undefined)
        .map(([x, e]) => `${thing(x)} <span class="dim">(${by(e.from)})</span>`);
      const all = [...given, ...told];
      return all.length ? `<li><b>${label}:</b> ${all.join(", ")}</li>` : "";
    }).join("");
    const log = [...(t?.gifts ?? [])].reverse().map((g) => {
      const word = g.r === "raw" ? "would not take it (still angry)" : GIFT_WORDS[g.r];
      const moved = g.by > 0 ? `<span class="good">+${g.by}</span>` : g.by < 0 ? `<span class="bad">${g.by}</span>` : `<span class="dim">±0</span>`;
      return `<li class="it">${itemIcon(g.item)}${thing(g.item)} <span class="dim">— ${word},</span> ${moved} <span class="dim">· ${agoText(j.clock, g.at)}</span></li>`;
    }).join("");
    if (!hint && !rows && !log) {
      return `<h3>Likes and dislikes</h3><p class="dim">You don't know yet what ${esc(name)} likes. Ask about, or try a gift.</p>`;
    }
    return `<h3>Likes and dislikes</h3>${hint}${rows ? `<ul>${rows}</ul>` : ""}${log ? `<h5>Gifts given</h5><ul>${log}</ul>` : ""}`;
  }

  private personHtml(id: string): string {
    const j = this.journal;
    const p = j.people[id];
    if (!p) return "";
    const def = defOf(id, p);
    const m = this.host.people.all[id];
    const met = !!m && m.talks > 0;
    const mood = m ? opinionWord(m.opinion) : null;
    const out: string[] = [];

    const status = m?.dead ? `<span class="bad">${m.fell ? "Died travelling with you." : "Dead, by your hand."}</span>`
      : this.host.inParty(id) ? `<span class="good">Travelling with you.</span>`
      : this.host.people.company.employees[id] ? `<span class="good">Works for you, from ${esc(BUILDINGS[this.host.people.company.employees[id].building].name)}.</span>`
      : this.lastSeenHtml(p);
    out.push(`<div class="dhead">${pic(p.kind, p.variant, id, "big")}<div class="title"><b>${esc(p.name)}</b>
      <small>${esc(p.title ?? "")}</small>
      <div>${met && mood ? `<span style="color:${mood.color}">${mood.word}</span> <span class="dim">towards you · ${m.talks} talk${m.talks === 1 ? "" : "s"}</span>` : `<span class="dim">You have not spoken yet.</span>`}</div>
      <div class="where">${status}</div></div></div>`);
    // The last-seen place's small map, under the heading (its link opens and shuts it).
    const seenKey = this.placeKey(p.place, SPOT_REACH, this.seenPlace(p.place));
    if (seenKey && this.whereOpen === seenKey && !m?.dead && !this.host.inParty(id)) out.push(`<div class="wheremap">${this.whereHtml(seenKey)}</div>`);

    // Family and neighbours, once they have talked.
    if (met && def?.ties?.length) {
      const ties = def.ties.map((t) => {
        const known = personOf(t.who);
        const name = known ? (j.people[t.who] ? go("people", t.who, known.name) : esc(known.name)) : esc(t.who);
        return `<li>${name} <span class="dim">— ${esc(t.is)}</span></li>`;
      });
      out.push(`<h3>Family and neighbours</h3><ul>${ties.join("")}</ul>`);
    }

    // Someone for hire who was staying at an inn, and is there no more (visitors.ts).
    const visitor = this.host.people.strangers[id];
    if (visitor && !keepsDays(def!) && !m?.dead && !this.host.inParty(id)) {
      out.push(`<h3>Their day</h3><p class="dim">${visitor.stay ? `On the road back to ${esc(visitor.keeper)}'s inn.` : "They have moved on, nobody knows where."}</p>`);
    }

    // Their day: where to find them at each hour, once they have talked (folk tell you their
    // round soon enough), with where they should be now picked out.
    if (def && keepsDays(def) && !m?.dead) {
      if (!met) out.push(`<h3>Their day</h3><p class="dim">Talk with ${esc(p.name)} to learn where to find them through the day.</p>`);
      else {
        const clock = this.host.people.clock;
        const days = daysOf(def);
        const today = roundDay(def, clock);
        const day = days[today];
        const now = stopNow(def, clock)!;
        // Each place is a link: clicked, a small map shows where it is (a room, by its door).
        const rows = day.map((s, i) => {
          const next = day[(i + 1) % day.length];
          const here = s === now;
          const text = esc(this.stopPlace(s));
          const open = this.whereOpen === s.at;
          const place = this.findable(s.at) ? `<a data-where="${esc(s.at)}" title="Show on the map"${open ? ` class="on"` : ""}>${text}</a>` : text;
          return `<li${here ? ` class="now"` : ""}><span class="hrs">${hourText(s.from)}–${hourText(next.from)}</span>
            ${place}${here ? ` <span class="good">· now</span>` : ""}</li>${open ? `<li class="wheremap">${this.whereHtml(s.at)}</li>` : ""}`;
        });
        const lead = this.host.inParty(id) ? `Travelling with you; otherwise, at ${hourText(hourOf(clock))}:`
          : `At ${hourText(hourOf(clock))}, look for them:`;
        const round = days.length > 1 ? ` They keep a round of ${days.length} days; today is day ${today + 1} of it.` : "";
        out.push(`<h3>Their day</h3><p>${lead} <b>${esc(this.stopPlace(now))}</b>.${round}</p><ul class="day">${rows.join("")}</ul>`);
      }
    }

    // Quests from them, as far as they have gone.
    const quests = [...(personQuests()[id] ?? [])].filter((q) => this.host.people.quests[q]);
    if (quests.length) {
      out.push(`<h3>Quests</h3><ul>${quests.map((q) => `<li>${this.questText(q)}</li>`).join("")}</ul>`);
    }

    // What they teach.
    const teaches = (Object.entries(j.offers) as [SkillId, Record<string, { text: string; price: number | null }>][])
      .filter(([, o]) => o[id]);
    if (teaches.length) {
      out.push(`<h3>Teaches</h3><ul>${teaches.map(([s, o]) => `<li>${go("skills", s, SKILLS[s].name)}
        ${o[id].price !== null ? `for ${coins(o[id].price!)}` : `<span class="dim">(price not asked)</span>`}
        ${this.host.hero.knows(s) ? `<span class="dim">· learned</span>` : ""}</li>`).join("")}</ul>`);
    }

    // Their wares and what they buy, at the prices last seen.
    const sells = Object.entries(j.items).filter(([, e]) => e.sells[id]).map(([item, e]) => [item, e.sells[id]] as const);
    const buys = Object.entries(j.items).filter(([, e]) => e.buys[id]).map(([item, e]) => [item, e.buys[id]] as const);
    const kinds = j.shops[id]?.kinds ?? [];
    if (sells.length || buys.length || kinds.length) {
      const row = ([item, pr]: readonly [string, { each: number }]) =>
        `<li class="it">${itemIcon(item)}${go("items", item, ITEMS[item].name)} <span class="pr">${coins(pr.each)}</span></li>`;
      out.push(`<h3>Trade</h3><div class="two">
        <div><h5>Sells</h5>${sells.length ? `<ul>${sells.map(row).join("")}</ul>` : `<p class="dim">Nothing you've seen.</p>`}</div>
        <div><h5>Buys</h5>${kinds.length ? `<p>${esc(kindsText(kinds))}</p>` : ""}${buys.length ? `<ul>${buys.map(row).join("")}</ul>` : kinds.length ? "" : `<p class="dim">Nothing you've seen.</p>`}</div>
      </div>${j.shops[id] ? `<p class="dim small">Prices when you last traded, ${agoText(j.clock, j.shops[id].at)}; they change with what ${esc(p.name)} thinks of you.</p>` : ""}`);
    }

    // Their likes and dislikes, as far as the player has found out: what they let slip, what
    // others (or they) have said, and how every gift went down. Kept once learned.
    out.push(this.tastesHtml(id, p.name, def));

    // Every conversation, the latest first: behind a button, as it grows long.
    if (p.log.length) {
      const open = this.talksOpen === id;
      out.push(`<button class="talks-btn" data-talks="${esc(id)}">${open ? "▾ Hide" : "▸ Show"} conversations <small>${p.log.length}</small></button>`);
    }
    if (p.log.length && this.talksOpen === id) {
      const talks = [...p.log].reverse().map((t, i) => {
        const lines = t.lines.map(([who, text]) => who === "you" ? `<p class="you">— ${esc(text)}</p>`
          : who === "note" ? `<p class="note">${esc(text)}</p>` : `<p class="them">“${esc(text)}”</p>`).join("");
        return `<div class="talk"><div class="when">${p.log.length - i}. ${esc(t.where)} · ${agoText(j.clock, t.at)}</div>${lines}</div>`;
      });
      out.push(talks.join(""));
    }
    return out.join("");
  }

  /** Each outdoor map's corner in world metres (world.json). */
  private origins(): Record<string, [number, number]> {
    const island = this.host.island();
    return island ? Object.fromEntries(Object.entries(island.maps).map(([k, m]) => [k, m.origin])) as Record<string, [number, number]> : {};
  }

  /** Can a "<map>/<spot>" be shown on the island map (out of doors, or indoors with a door out)? */
  private findable(at: string): boolean {
    const island = this.host.island();
    const [map, spot] = at.split("/");
    if (!island) return !!this.host.places[map]?.spots[spot];
    return !!worldSpot(map, spot, this.host.places, this.origins());
  }

  /** Where a small map's place is (world metres) and how far around it to show: a spot close
   *  enough to pick out its house, a lair or a stretch of country wider. */
  private whereAt(key: string): { at: [number, number]; reach: number; caption: string } | null {
    if (key.startsWith("@")) {
      const [x, y, r, ...caption] = key.slice(1).split(",");
      return { at: [+x, +y], reach: +r, caption: caption.join(",") };
    }
    const [map, spot] = key.split("/");
    const at = worldSpot(map, spot, this.host.places, this.origins());
    return at ? { at, reach: SPOT_REACH, caption: "" } : null;
  }

  /** The outdoor map a world point is in. */
  private mapAt(w: [number, number]): { id: string; name: string; origin: [number, number]; size: number } | null {
    const island = this.host.island();
    if (!island) return null;
    const e = Object.entries(island.maps).find(([, m]) => w[0] >= m.origin[0] && w[1] >= m.origin[1] && w[0] <= m.origin[0] + m.size && w[1] <= m.origin[1] + m.size);
    return e ? { id: e[0], ...e[1] } : null;
  }

  /** A "<map>/<spot>" in words: "The forge, Millbrook"; a room "The Millbrook Arms, in Millbrook". */
  private spotName(at: string): string {
    const [map, spot] = at.split("/");
    const p = this.host.places[map];
    const w = worldSpot(map, spot, this.host.places, this.origins());
    const outside = w ? this.mapAt(w)?.name ?? "" : "";
    const label = p?.labels?.[spot];
    return p?.interior ? `${p.name}${outside && outside !== p.name ? `, in ${outside}` : ""}` : `${label ? `${label.charAt(0).toUpperCase()}${label.slice(1)}, ` : ""}${p?.name ?? map}`;
  }

  /** The town a place is in, or out of the towns its stretch of country ("Saltwood" for
   *  "Saltwood, east"): a room counts as where its building stands. */
  private districtOf(p: { map: string; mapName?: string }): { name: string; town: boolean } {
    const places = this.host.places;
    const map = outdoorMap(places, p.map) ?? p.map;
    const town = Object.values(TOWNS).find((t) => t.map === map);
    return town ? { name: town.name, town: true }
      : { name: (places[map]?.name ?? p.mapName ?? map).replace(/,.*$/, ""), town: false };
  }

  /** Words for a place, with the town or country round it added if it is a room:
   *  "The Millbrook Arms, in Millbrook". Not added where it is `known` already. */
  private inDistrict(text: string, map: string, known = ""): string {
    if (!this.host.places[map]?.interior) return text;
    const { name } = this.districtOf({ map });
    return name === known ? text : `${text}, in ${name.replace(/^The /, "the ")}`;
  }

  /** Where someone was seen, in words. */
  private seenPlace(p: Place): string {
    return this.inDistrict(placeText(p), p.map);
  }

  /** Where a stop in someone's day is, in words. */
  private stopPlace(s: Stop, known = ""): string {
    return this.inDistrict(stopText(this.host.places, s), placeOf(s).map, known);
  }

  /** A point in words: "the north side of Greystone Pines". */
  private pointName(w: [number, number]): string {
    const m = this.mapAt(w);
    return m ? `${areaOf(w[0] - m.origin[0], w[1] - m.origin[1], m.size)} of ${m.name}` : "";
  }

  /** A small map of where a place is (see whereOpen), and in words: a room is shown by its door.
   *  Zoomed with its + and − buttons. */
  private whereHtml(key: string): string {
    const at = this.whereAt(key);
    let name: string;
    let door = false;
    if (key.startsWith("@")) {
      name = at?.caption || (at ? this.pointName(at.at) : "");
      name = name.charAt(0).toUpperCase() + name.slice(1);
    }
    else {
      name = this.spotName(key);
      door = !!this.host.places[key.split("/")[0]]?.interior;
    }
    return `<div class="mapwrap"><canvas class="mapat" data-mapat="${esc(key)}"></canvas>
      <span class="zoom"><a data-zoom="in" title="Zoom in">+</a><a data-zoom="out" title="Zoom out">−</a></span></div>
      <div class="dim">${esc(name)}${door ? " (marked at its door)" : ""} · the gold pin</div>`;
  }

  private creatureHtml(kind: SheetKey): string {
    const j = this.journal;
    const c = j.creatures[kind];
    if (!c) return "";
    const def = DEFS[kind];
    const slain = this.host.people.kills[kind] ?? 0;
    const a = def.animal;
    const temper = !a ? "Hostile: attacks on sight, from some way off."
      : a.temperament === "skittish" ? (def.attack.range > 0 ? "Wild and shy: runs from you, but fights back if hurt." : "Wild and shy: runs from you.")
      : a.temperament === "calm" ? "Tame: pays you no mind, and bolts if hurt."
      : "Leaves you be, but fights back if hurt.";
    const out: string[] = [];
    out.push(`<div class="dhead">${pic(kind, c.variant, "", "big")}<div class="title"><b>${esc(def.name)}</b>
      <small>${temper}</small>
      <div>${slain ? `You have slain ${slain}.` : `<span class="dim">You have not killed one.</span>`}${slain ? ` <span class="dim">Health about ${def.maxHp}${def.xp ? ` · ${def.xp} XP` : ""}.</span>` : ""}</div></div></div>`);
    out.push(this.seenHtml("Where it has been seen", Object.values(c.places), LAIR_REACH));
    // What you have learnt the hard way: what it leaves in you, and how it takes your blows.
    if (c.inflicts?.length) {
      out.push(`<h3>What it has done to you</h3><ul>${c.inflicts.map((a) =>
        `<li><b style="color:${AILMENTS[a].tint}">${AILMENTS[a].name}</b> <span class="dim">· ${esc(AILMENTS[a].text)}</span></li>`).join("")}</ul>`);
    }
    if (c.tricks?.length) {
      out.push(`<h3>What you have seen it do</h3><ul>${c.tricks.filter((t) => TRICKS[t]).map((t) => `<li>${esc(TRICKS[t])}</li>`).join("")}</ul>`);
    }
    // Its strengths and weaknesses: felt on it (Journal.resisted), or told (Journal.heardFoe).
    const resists: [DamageKind, number, string?][] = [];
    for (const k of Object.keys(DAMAGE_KINDS) as DamageKind[]) {
      const felt = c.resists?.[k];
      const who = j.foes[`${kind}:${k}`];
      if (felt !== undefined) resists.push([k, felt]);
      else if (who && def.resist?.[k] !== undefined) resists.push([k, def.resist[k]!, j.people[who]?.name ?? "someone"]);
    }
    if (resists.length) {
      const how = (m: number) => m <= 0 ? "unharmed by" : m < 0.75 ? "shrugs off" : m < 1 ? "is a little proof against" : m > 1.25 ? "is weak to" : "is a little hurt more by";
      out.push(`<h3>How it takes your blows</h3><ul>${resists.sort((a, b) => a[1] - b[1]).map(([k, m, who]) =>
        `<li>It ${how(m)} ${DAMAGE_KINDS[k].what} <span class="dim">(${who ? `so ${esc(who)} told you` : `${Math.round(m * 100)}% harm`})</span></li>`).join("")}</ul>`);
    }
    // What it has given: loot, meat and hides.
    for (const [label, prefix] of [["Loot it has dropped", "Loot"], ["Butchered, it gave", "Butchery"], ["Skinned, it gave", "Skinning"]] as const) {
      const src = `${prefix}: ${def.name}`;
      const items = Object.entries(j.items).filter(([, e]) => e.sources[src]);
      if (items.length) {
        out.push(`<h3>${label}</h3><ul>${items.map(([item, e]) => `<li class="it">${itemIcon(item)}${go("items", item, ITEMS[item].name)} <span class="dim">× ${e.sources[src]}</span></li>`).join("")}</ul>`);
      }
    }
    if (def.carcass && !Object.values(j.items).some((e) => e.sources[`Butchery: ${def.name}`] || e.sources[`Skinning: ${def.name}`])) {
      out.push(`<p class="dim">Its carcass would give something to a butcher or a skinner.</p>`);
    }
    return out.join("");
  }

  private fishHtml(id: string): string {
    const j = this.journal;
    const d = ITEMS[id];
    if (!d) return "";
    const out: string[] = [];
    const caught = this.caught(id);
    out.push(`<div class="dhead"${itemDrag(id)}><div class="bigicon">${itemIcon(id)}</div><div class="title"><b>${esc(d.name)}</b>
      <small>${caught ? `You have caught ${caught}.` : "You have not caught one yet."}</small>
      <div class="dim">Restores ${healText(d)} · worth ${coinText(d.value)}</div></div></div>
      <p class="text">${esc(d.text)}</p>`);
    // Where it lies, once you have caught a few: what fishing has taught you of it.
    const haunts = Object.entries(FISH.find((f) => f.id === id)?.haunts ?? {}).filter(([, m]) => m > 1).sort((a, b) => b[1] - a[1]);
    if (caught >= 3 && haunts.length) {
      out.push(`<h3>Where it lies</h3><p>Look for it in ${haunts.map(([h]) => HAUNT_TEXT[h as Haunt]).join(", ").replace(/, ([^,]*)$/, " and $1")}.</p>`);
    }
    const fish = FISH.find((f) => f.id === id);
    if (caught >= 3 && fish) out.push(`<h3>When it bites</h3><p>It bites ${whenText(fish)}.</p>`);
    const waters = Object.entries(j.waters).filter(([, w]) => w.caught[id]);
    if (waters.length) {
      out.push(`<h3>Where you have caught it</h3><ul>${waters.map(([key, w]) =>
        `<li>${go("fish", `w:${key}`, w.name)} <span class="dim">(${w.kind}, ${esc(w.place.mapName)})</span> × ${w.caught[id]}</li>`).join("")}</ul>`);
    }
    const heard = this.heardOf(id);
    if (heard.length) {
      out.push(`<h3>What folk have said</h3>${heard.map((h) => `<p class="quote">“${esc(h.text)}” <span class="dim">— ${go("people", h.person, h.name)}</span></p>`).join("")}`);
    }
    if (isIngredient(id)) out.push(`<h3>For the pot</h3><p>${attrsHtml(id)}</p>`);
    out.push(this.tradeHtml(id));
    return out.join("");
  }

  private waterHtml(key: string): string {
    const w = this.journal.waters[key];
    if (!w) return "";
    const fish = Object.entries(w.caught).sort((a, b) => b[1] - a[1]);
    return `<div class="dhead"><div class="bigicon"><span class="glyph">≈</span></div><div class="title"><b>${esc(w.name)}</b>
        <small>A ${w.kind}, in ${esc(w.place.mapName)}</small></div></div>
      <h3>What you have caught here</h3>${fish.length ? `<ul>${fish.map(([f, n]) => `<li class="it">${itemIcon(f)}${go("fish", `f:${f}`, ITEMS[f].name)} <span class="dim">× ${n}</span></li>`).join("")}</ul>` : `<p class="dim">Nothing yet.</p>`}`;
  }

  /** An item's entry; `bare` leaves out its recipes (the Kitchen shows them in full after). */
  private itemHtml(id: string, bare = false): string {
    const j = this.journal;
    const d = ITEMS[id];
    const e = j.items[id];
    if (!d || !e) return "";
    const out: string[] = [];
    out.push(`<div class="dhead"${itemDrag(id)}><div class="bigicon">${itemIcon(id)}</div><div class="title"><b>${esc(d.name)}</b>
      <small>${esc(kindName(d))}${FISH.some((f) => f.id === id) ? ` · ${go("fish", `f:${id}`, "fishing notes")}` : ""}</small>
      <div class="dim">Worth ${coinText(d.value)}${this.host.hero.count(id) ? ` · you carry ${this.host.hero.count(id)}` : ""}</div></div></div>
      <div class="stats">${statLines(d).join("")}</div>
      <p class="text">${esc(d.text)}</p>`);
    // A foraged thing: the plants it came from (or, before any, the plants it is had from).
    if (id in FORAGE_ITEMS) out.push(this.plantsHtml(id));
    if (id in MINERAL_ITEMS) out.push(this.rocksHtml(id));
    // For the pot: what it is, and the recipes known it goes into.
    if (isIngredient(id)) {
      out.push(`<h3>For the pot</h3><p>${attrsHtml(id)}</p>`);
      const takes = (k: string, r: RecipeEntry) => k.startsWith("dish:") ? dishTakes(r.result!, id)
        : k.startsWith("potion:") ? !!potionRecipe(k.slice(7))?.needs.some((sl) => fills(id, sl)) : r.items.includes(id);
      const used = Object.entries(j.recipes).filter(([k, r]) => r.result && ITEMS[r.result] && takes(k, r));
      if (used.length) {
        out.push(`<ul>${used.map(([, r]) => `<li class="it">${itemIcon(r.result!)}${go("items", r.result!, ITEMS[r.result!].name)}</li>`).join("")}</ul>`);
      }
    }
    const recipes = Object.entries(j.recipes).filter(([, r]) => r.result === (dishOf(id) ?? id));
    if (recipes.length && !bare) out.push(`<h3>Recipes</h3><ul>${recipes.map(([k, r]) => `<li>${go("items", r.result!, recipeParts(k, r).join(", "))}</li>`).join("")}</ul>`);
    // Quests it belongs to.
    const quests = Object.entries(questItems()).filter(([q, items]) => items.has(id) && this.host.people.quests[q]).map(([q]) => q);
    if (quests.length) out.push(`<h3>Quests</h3><ul>${quests.map((q) => `<li>${this.questText(q)}</li>`).join("")}</ul>`);
    else if (d.keep) out.push(`<p class="dim">Not yours to sell: someone will want this.</p>`);
    // Where the player's have come from.
    const sources = Object.entries(e.sources);
    if (sources.length) {
      out.push(`<h3>Where yours came from</h3><ul>${sources.map(([s, n]) => `<li>${this.sourceHtml(s)} <span class="dim">× ${n}</span></li>`).join("")}</ul>`);
    }
    out.push(this.tradeHtml(id));
    return out.join("");
  }

  /** The plants a foraged thing comes from: a picture and the name of each. Those the player
   *  has gathered it from, else every plant that gives it. */
  private plantsHtml(id: string): string {
    const from = Object.keys(this.journal.items[id]?.sources ?? {})
      .map((s) => /^Foraging: (.*)$/.exec(s)?.[1]).filter((n): n is string => !!n && !!PLANTS[n]);
    const gathered = from.length > 0;
    const names = gathered ? from : Object.keys(PLANTS).filter((n) => PLANTS[n].parts.some((p) => p.item === id));
    if (!names.length) return "";
    const cards = names.map((n) => {
      const known = this.knownPlants().includes(n);
      return `<figure class="plant"${known ? ` data-go="plants:${esc(n)}" title="Its entry under Plants"` : ""}><canvas data-plant="${esc(n)}"></canvas><figcaption>${esc(n)}</figcaption></figure>`;
    }).join("");
    return `<h3>${gathered ? "Gathered from" : "Comes from"}</h3><div class="plants">${cards}</div>`;
  }

  /** The kinds of rock the player has mined a thing from: a picture and the name of each. */
  private rocksHtml(id: string): string {
    const from = Object.keys(ROCKS).filter((k) => this.journal.items[id]?.sources[`Mining: ${ROCKS[k].name}`]);
    if (!from.length) return "";
    return `<h3>Mined from</h3><div class="plants">${from.map((k) =>
      `<figure class="plant" data-go="rocks:${k}" title="Its entry under Rocks"><canvas data-plant="rock:${k}"></canvas><figcaption>${esc(ROCKS[k].name)}</figcaption></figure>`).join("")}</div>`;
  }

  /** The kinds of rock the player knows: seen close to, or mined. */
  private knownRocks(): string[] {
    return Object.keys(ROCKS).filter((k) => this.journal.rocks[k] || this.rockGives(k).length);
  }

  /** What the player has mined from a kind of rock, by item id. */
  private rockGives(kind: string): string[] {
    const src = `Mining: ${ROCKS[kind].name}`;
    return Object.keys(MINERAL_ITEMS).filter((i) => this.journal.items[i]?.sources[src]);
  }

  /** A kind of rock: its picture, what it has given, and where it has been seen. */
  private rockHtml(kind: string): string {
    const j = this.journal;
    const rock = ROCKS[kind];
    if (!rock) return "";
    const e = j.rocks[kind];
    const got = this.rockGives(kind);
    const out = [`<div class="dhead"><canvas class="big plantpic" data-plant="rock:${kind}"></canvas><div class="title"><b>${esc(rock.name)}</b>
      <small>${esc(ROCK_GROUPS[rock.shape])} · gives a few strikes, then is mined out until the ground slides</small>
      <div class="dim">${e ? `First seen ${agoText(j.clock, e.first)}` : "Known from what it gave you"}</div></div></div>`];
    if (got.length) {
      out.push(`<h3>What you have mined from it</h3><ul>${got.map((i) =>
        `<li class="it">${itemIcon(i)}${go("items", i, ITEMS[i].name)} <span class="dim">× ${j.items[i].sources[`Mining: ${rock.name}`]}</span></li>`).join("")}</ul>`);
    } else out.push(`<p class="dim">${this.host.hero.knows("mining") ? "You have found nothing in it yet. Click it with a pickaxe in your hand." : "You don't know how to work it: a mason or a miner would."}</p>`);
    if (e) out.push(this.seenHtml("Where you have seen it", Object.values(e.places), PLANT_REACH));
    return out.join("");
  }

  /** The plants the player knows: seen close to, or gathered from. */
  private knownPlants(): string[] {
    const j = this.journal;
    const out = new Set(Object.keys(j.plants ?? {}).filter((n) => PLANTS[n]));
    for (const e of Object.values(j.items)) {
      for (const src of Object.keys(e.sources)) {
        const n = /^Foraging: (.*)$/.exec(src)?.[1];
        if (n && PLANTS[n]) out.add(n);
      }
    }
    return [...out];
  }

  /** What the player has gathered from a plant, by item id. */
  private plantGives(name: string): string[] {
    const src = `Foraging: ${name}`;
    return PLANTS[name].parts.map((p) => p.item).filter((i, k, all) => all.indexOf(i) === k && ITEMS[i] && this.journal.items[i]?.sources[src]);
  }

  /** A plant: its picture, what it has given (and whether there is more to find), and where it
   *  has been seen, each place opening a small map. */
  private plantHtml(name: string): string {
    const j = this.journal;
    const plant = PLANTS[name];
    if (!plant) return "";
    const e = j.plants?.[name];
    const level = this.host.hero.skill("foraging");
    const got = this.plantGives(name);
    const src = `Foraging: ${name}`;
    const out: string[] = [];
    const large = plant.loads !== undefined || ["hedge", "tree", "deadwood"].includes(plantHabitat(name));
    out.push(`<div class="dhead"><canvas class="big plantpic" data-plant="${esc(name)}"></canvas><div class="title"><b>${esc(name)}</b>
      <small>${esc(PLANT_GROUPS[plantHabitat(name)])}${large ? " · gives a few gatherings, then is picked over a while" : " · one gathering, then it grows back in a day or two"}</small>
      <div class="dim">${e ? `First seen ${agoText(j.clock, e.first)}` : "Known from what it gave you"}</div></div></div>`);
    if (got.length) {
      out.push(`<h3>What you have gathered from it</h3><ul>${got.map((i) => {
        const part = plant.parts.find((p) => p.item === i)!;
        const when = part.hours ? ` <span class="dim">· only ${hourText(part.hours[0])}–${hourText(part.hours[1])}</span>` : "";
        return `<li class="it">${itemIcon(i)}${go("items", i, ITEMS[i].name)} <span class="dim">× ${j.items[i].sources[src]}</span>${when}</li>`;
      }).join("")}</ul>`);
    } else if (level < firstLevel(plant)) {
      out.push(`<p class="dim">You don't know yet what to take from it: a better forager would.</p>`);
    } else out.push(`<p class="dim">You have not gathered from it yet. Click it to forage.</p>`);
    // What more there is, without saying what: found with practice, or at another hour.
    const more = plant.parts.filter((p) => !got.includes(p.item));
    if (got.length && more.length) {
      const later = more.some((p) => (p.min ?? 1) > level);
      out.push(`<p class="dim">There is more to be had from it${later ? ", by a better forager" : ""}${more.some((p) => p.hours) ? ", or at some other hour" : ""}.</p>`);
    }
    if (e) out.push(this.seenHtml("Where you have seen it", Object.values(e.places), PLANT_REACH));
    else out.push(`<h3>Where you have seen it</h3><p class="dim">Nowhere written down.</p>`);
    return out.join("");
  }

  /** Where something has been seen, the latest first: each place a link that opens a small map
   *  of it beneath (`reach`: how much country round it). */
  private seenHtml(title: string, places: (Place & { seen: number })[], reach: number): string {
    const j = this.journal;
    const rows = [...places].sort((x, y) => y.seen - x.seen).map((p) => {
      const key = this.placeKey(p, reach);
      const text = `${esc(placeText(p))} <span class="dim">· ${agoText(j.clock, p.seen)}</span>`;
      if (!key) return `<li>${text}</li>`;
      const open = this.whereOpen === key;
      return `<li><a data-where="${esc(key)}" title="Show on the map"${open ? ` class="on"` : ""}>${esc(placeText(p))}</a> <span class="dim">· ${agoText(j.clock, p.seen)}</span></li>
        ${open ? `<li class="wheremap">${this.whereHtml(key)}</li>` : ""}`;
    });
    return `<h3>${title}</h3><ul class="day">${rows.join("")}</ul>`;
  }

  /** A small map's key (see whereOpen) for a place something was seen: the spot itself, or
   *  (older saves) the middle of its map; indoors, the way in. Null if it can't be shown. */
  private placeKey(p: Place, reach: number, caption = placeText(p)): string | null {
    const island = this.host.island();
    if (!island) return null;
    const at = p.at ? worldPoint(p.map, p.at, this.host.places, this.origins()) : null;
    if (at) return `@${Math.round(at[0])},${Math.round(at[1])},${this.host.places[p.map]?.interior ? SPOT_REACH : reach},${caption}`;
    const m = island.maps[p.map];
    if (m) return `@${m.origin[0] + m.size / 2},${m.origin[1] + m.size / 2},${MAP_REACH},${caption}`;
    const door = this.doorOf(p.map);
    return door ? `@${Math.round(door[0])},${Math.round(door[1])},${SPOT_REACH},${caption}` : null;
  }

  /** "Last seen <place>, <when>.", the place a link that opens its small map (see whereOpen). */
  private lastSeenHtml(p: PersonEntry): string {
    const key = this.placeKey(p.place, SPOT_REACH, this.seenPlace(p.place));
    const text = esc(this.seenPlace(p.place));
    const place = key ? `<a data-where="${esc(key)}" title="Show on the map"${this.whereOpen === key ? ` class="on"` : ""}>${text}</a>` : text;
    return `Last seen ${place}, ${agoText(this.journal.clock, p.seen)}.`;
  }

  /** Who sells and buys a thing, at what was last seen. */
  private tradeHtml(id: string): string {
    const j = this.journal;
    const e = j.items[id];
    const d = ITEMS[id];
    const who = (pid: string) => (j.people[pid] ? go("people", pid, j.people[pid].name) : esc(pid));
    const where = (pid: string) => (j.people[pid] ? ` <span class="dim">· ${esc(this.districtOf(j.people[pid].place).name)}</span>` : "");
    const sells = Object.entries(e?.sells ?? {}).sort((a, b) => a[1].each - b[1].each);
    const buys = Object.entries(e?.buys ?? {}).sort((a, b) => b[1].each - a[1].each);
    // Shops that buy whole kinds of things, where this one's price has not been seen.
    const kindBuyers = d.keep ? [] : Object.entries(j.shops)
      .filter(([pid, s]) => !e?.buys[pid] && (s.kinds.includes("any") || s.kinds.includes(itemKind(d))))
      .map(([pid]) => pid);
    if (!sells.length && !buys.length && !kindBuyers.length) return `<h3>Trade</h3><p class="dim">You don't know anyone who trades in it.</p>`;
    const list = (rows: [string, { each: number; at: number }][]) =>
      `<ul>${rows.map(([pid, pr]) => `<li>${who(pid)} ${coins(pr.each)}${where(pid)} <span class="dim">· ${agoText(j.clock, pr.at)}</span></li>`).join("")}</ul>`;
    return `<h3>Trade</h3><div class="two">
      <div><h5>Sold by</h5>${sells.length ? list(sells) : `<p class="dim">No one you know.</p>`}</div>
      <div><h5>Bought by</h5>${buys.length ? list(buys) : ""}${kindBuyers.length ? `<ul>${kindBuyers.map((pid) => `<li>${who(pid)} <span class="dim">(price not seen)</span>${where(pid)}</li>`).join("")}</ul>` : ""}${!buys.length && !kindBuyers.length ? `<p class="dim">No one you know.</p>` : ""}</div>
    </div>`;
  }

  private skillHtml(id: SkillId): string {
    const j = this.journal;
    const def = SKILLS[id];
    const h = this.host.hero;
    const s = h.skills[id];
    const out: string[] = [];
    const offers = Object.entries(j.offers[id] ?? {});
    if (h.knows(id)) {
      const need = skillNeed(s.level);
      const teacher = j.learned[id];
      out.push(`<div class="dhead"><div class="bigicon"><span class="glyph">✦</span></div><div class="title"><b>${esc(def.name)}</b>
        <small>Level ${s.level}${s.level >= 50 ? " (the most there is)" : ""}</small></div></div>
        ${s.level < 50 ? `<div class="bar"><i style="width:${(100 * s.xp) / need}%"></i><span>${Math.floor(s.xp)} / ${need} to level ${s.level + 1}</span></div>` : ""}
        <table class="kv">
          <tr><th>Now</th><td>${esc(def.effect(s.level))}</td></tr>
          ${s.level < 50 ? `<tr><th>At level ${s.level + 1}</th><td>${esc(def.effect(s.level + 1))}</td></tr>` : ""}
          <tr><th>Grows by</th><td>${esc(def.train)}</td></tr>
          ${TOOL_FOR[id] ? `<tr><th>Needs</th><td>${esc(TOOL_FOR[id]!)}</td></tr>` : ""}
          ${def.lessons ? `<tr><th>Lessons</th><td>${esc(def.lessons)}</td></tr>` : ""}
          ${teacher ? `<tr><th>Taught by</th><td>${j.people[teacher] ? go("people", teacher, j.people[teacher].name) : esc(teacher)}</td></tr>` : ""}
        </table>`);
      if (id === "fishing") {
        const n = Object.values(j.waters).reduce((a, w) => a + Object.values(w.caught).reduce((x, y) => x + y, 0), 0);
        out.push(`<p>${n} fish landed in ${Object.keys(j.waters).length} water${Object.keys(j.waters).length === 1 ? "" : "s"}. See the ${go("fish", Object.keys(j.waters)[0] ? `w:${Object.keys(j.waters)[0]}` : "", "Fish")} tab.</p>`);
      }
    } else {
      out.push(`<div class="dhead"><div class="bigicon"><span class="glyph dim">✧</span></div><div class="title"><b>${esc(def.name)}</b>
        <small>Not learned yet</small></div></div>`);
    }
    if (offers.length) {
      out.push(`<h3>${!def.taughtBy ? "Who gives lessons" : h.knows(id) ? "Also offered by" : "Who will teach it"}</h3>${offers.map(([pid, o]) => {
        const p = j.people[pid];
        return `<div class="offer"><b>${p ? go("people", pid, p.name) : esc(pid)}</b>${p?.title ? ` <span class="dim">${esc(p.title)}</span>` : ""}
          <div>${o.price !== null ? `For ${coins(o.price)}` : `<span class="dim">Price not asked yet</span>`} <span class="dim">· “${esc(o.text.replace(/^Ask: “|”$/g, ""))}”</span></div>
          ${p ? `<div class="dim">Last seen ${esc(this.seenPlace(p.place))}, ${agoText(j.clock, p.seen)}.</div>` : ""}</div>`;
      }).join("")}`);
    }
    return out.join("");
  }

  // ------------------------------------------------------------ helpers

  /** A quest: who gave it, what to do now (with its count), or how it ended, and the people,
   *  creatures and things it concerns. */
  private questHtml(q: string): string {
    if (q === SEWERS.place) return this.sewerHtml();
    const def = QUESTS[q];
    const st = this.host.people.quests[q];
    if (!def || !st) return "";
    const h = this.host.hero;
    const people = this.host.people;
    const j = this.journal;
    const failed = st.step === "failed";
    const done = over(st);
    const step = done ? undefined : def.steps[st.step];
    const p = done ? null : people.progress(q, h);
    const ready = !!p && p.got >= p.need;
    const givers = Object.entries(personQuests()).filter(([pid, set]) => set.has(q) && j.people[pid]).map(([pid]) => pid);
    const from = givers.length ? givers.map((pid) => go("people", pid, j.people[pid].name)).join(", ") : esc(giverName(def));
    const out: string[] = [];
    out.push(`<div class="dhead"><div class="bigicon"><span class="glyph">${failed ? "✗" : done ? "✓" : def.standing ? "⚑" : "!"}</span></div><div class="title"><b>${esc(def.title)}</b>
      <small>${esc(def.giver)}</small>
      <div>${failed ? `<span class="bad">Failed</span>` : done ? `<span class="good">Done</span>` : st.dropped ? `<span class="dim">Abandoned</span>`
        : ready ? `<span class="good">Ready: return to ${esc(giverName(def))}</span>` : def.standing ? "A standing offer" : "Under way"}</div></div></div>`);
    if (st.dropped) {
      out.push(`<p><a class="qbtn" data-resume="${esc(q)}" title="Back into the quest log and onto the map, where you left it">Take it up again</a></p>`);
    }
    // Where it wants the player now (as the island map marks it): each opens a small map.
    const marks = done || st.dropped ? [] : marksFor(q, people, h, this.host.places, this.origins(), (id) => this.host.inParty(id));
    const keys = marks.map((m) => this.markKey(m));
    const linked = this.linkText(failed ? failedText(q, st) : done ? def.done ?? "" : step?.text ?? "", q, marks, keys);
    out.push(`<p class="text">${linked.html}</p>`);
    // A place named in the text and not in the list below opens its map under the text.
    if (this.whereOpen && linked.keys.has(this.whereOpen) && !keys.includes(this.whereOpen)) out.push(`<div class="wheremap">${this.whereHtml(this.whereOpen)}</div>`);
    if (marks.length) {
      const rows = marks.map((m, i) => {
        const key = keys[i];
        const open = this.whereOpen === key;
        const what = m.person && j.people[m.person] ? `Talk to ${go("people", m.person, j.people[m.person].name)}` : esc(m.what);
        const where = m.at ? this.spotName(m.at) : m.map ? this.host.places[m.map]?.name ?? ""
          : m.inside ? this.host.places[m.inside]?.name ?? "" : this.pointName([m.x, m.y]);
        return `<li>${what}: <a data-where="${esc(key)}" title="Show on the map"${open ? ` class="on"` : ""}>${esc(where)}</a></li>
          ${open ? `<li class="wheremap">${this.whereHtml(key)}</li>` : ""}`;
      });
      out.push(`<h3>Where to go</h3><ul class="day">${rows.join("")}</ul>`);
    }
    if (p) {
      out.push(`<div class="qbar${ready ? " ready" : ""}"><i style="width:${(100 * p.got) / p.need}%"></i><span>${esc(step?.label ?? (step?.bring ? "Found" : "Slain"))} ${p.got} / ${p.need}</span></div>`);
    }
    const rows = [`<tr><th>Given by</th><td>${from}</td></tr>`];
    const kill = step?.kill?.[0];
    if (kill && j.creatures[kill as SheetKey]) rows.push(`<tr><th>To kill</th><td>${go("wildlife", kill, DEFS[kill as SheetKey].name)}</td></tr>`);
    const items = [...(questItems()[q] ?? [])].filter((i) => ITEMS[i] && j.items[i]);
    if (items.length) rows.push(`<tr><th>Things</th><td>${items.map((i) => `${itemIcon(i)} ${go(itemTab(i), itemEntry(i), ITEMS[i].name)}`).join("<br>")}</td></tr>`);
    out.push(`<table class="kv">${rows.join("")}</table>`);
    if (!done && !st.dropped) out.push(`<p><a class="qbtn quiet" data-drop="${esc(q)}" title="Out of the quest log and off the map; it stays here, to take up again">Abandon</a></p>`);
    return out.join("");
  }

  /** The sewers' record: how deep, which bosses, and where a run may start. */
  private sewerHtml(): string {
    const s = this.host.people.sewer;
    const out = [`<div class="dhead"><div class="bigicon"><span class="glyph">↓</span></div><div class="title"><b>${esc(SEWERS.name)}</b>
      <small>Down the grate by the river</small><div>Deepest: level ${s.deepest}</div></div></div>`,
    `<p class="text">Never the same twice, and no way back up but the wells. Each level is harder than the last, and every tenth has something sitting across the way down.</p>`];
    // The first five are always the same; below them it is whoever it was that time.
    const beaten = [...s.beaten].sort((a, b) => a - b);
    if (beaten.length) {
      out.push(`<h3>Beaten</h3><ul>${beaten.map((l) => {
        const b = BOSSES[l / DEPTH.boss - 1];
        return `<li>Level ${l}${b ? `: ${this.journal.creatures[b.kind as SheetKey] ? go("wildlife", b.kind, DEFS[b.kind as SheetKey].name) : esc(DEFS[b.kind as SheetKey].name)}` : ""} <span class="dim">· a run may start at level ${l + 1}</span></li>`;
      }).join("")}</ul>`);
    }
    return out.join("");
  }

  /** The key of a quest mark's small map (see whereOpen). */
  private markKey(m: QuestMark): string {
    if (m.at && this.findable(m.at)) return m.at;
    const reach = m.map ? MAP_REACH : m.lair ? LAIR_REACH : SPOT_REACH;
    const room = m.inside && this.host.places[m.inside];
    const caption = m.map ? this.host.places[m.map]?.name ?? "" : room ? `${room.name} (marked at its way in)` : "";
    return `@${Math.round(m.x)},${Math.round(m.y)},${room ? SPOT_REACH : reach},${caption}`;
  }

  /** A quest's words, with the people and places in them linked: a person the player knows to
   *  their entry, a place (a stretch of country, a town, a feature of the island map, a house)
   *  to a small map of it, showing the quest's mark there if it has one. Returns the keys of
   *  the small maps linked. */
  private linkText(text: string, q: string, marks: QuestMark[], markKeys: string[]): { html: string; keys: Set<string> } {
    const j = this.journal;
    const island = this.host.island();
    const targets = new Map<string, string>();  // escaped name: its link
    const keys = new Set<string>();
    const where = (name: string, key: string) => {
      const n = esc(name);
      if (targets.has(n) || !text.includes(name)) return;
      keys.add(key);
      targets.set(n, `<a data-where="${esc(key)}" title="Show on the map"${this.whereOpen === key ? ` class="on"` : ""}>${n}</a>`);
    };
    // People: those the player has come across, the quest's own first where names are shared.
    const mine = new Set([...questPeople(q), ...Object.entries(personQuests()).filter(([, set]) => set.has(q)).map(([pid]) => pid)]);
    const byName = new Map<string, string[]>();
    for (const [pid, e] of Object.entries(j.people)) byName.set(e.name, [...(byName.get(e.name) ?? []), pid]);
    for (const [name, ids] of byName) {
      const pid = ids.length === 1 ? ids[0] : ids.find((id) => mine.has(id));
      if (pid && text.includes(name)) targets.set(esc(name), go("people", pid, name));
    }
    if (island) {
      const strip = (n: string) => n.replace(/^the /i, "");
      const markIn = (m: { origin: [number, number]; size: number }) => {
        const i = marks.findIndex((k) => k.x >= m.origin[0] && k.y >= m.origin[1] && k.x <= m.origin[0] + m.size && k.y <= m.origin[1] + m.size);
        return i >= 0 ? markKeys[i] : null;
      };
      // Stretches of country, by their maps: the quest's mark there, or the whole map.
      for (const m of Object.values(island.maps)) {
        const name = strip(m.name);
        if (/,/.test(name)) continue;
        where(name, markIn(m) ?? `@${m.origin[0] + m.size / 2},${m.origin[1] + m.size / 2},${MAP_REACH},${m.name}`);
      }
      // The names on the island map: towns, hills, waters.
      for (const l of island.view.labels ?? []) {
        const m = this.mapAt(l.at);
        where(strip(l.name), (m && markIn(m)) ?? `@${Math.round(l.at[0])},${Math.round(l.at[1])},${l.kind === "town" ? MAP_REACH / 2 : FEATURE_REACH},${l.name}`);
      }
      // Houses, halls and caves, by their doors (a name only one has; not a bare "Rowena's").
      const rooms = new Map<string, string[]>();
      for (const [id, pl] of Object.entries(this.host.places)) if (pl.interior && !/^\S+'s$/.test(pl.name)) rooms.set(strip(pl.name), [...(rooms.get(strip(pl.name)) ?? []), id]);
      for (const [name, ids] of rooms) {
        if (ids.length !== 1) continue;
        const door = this.doorOf(ids[0]);
        const key = door && `@${Math.round(door[0])},${Math.round(door[1])},${SPOT_REACH},${this.host.places[ids[0]].name}`;
        // "the cave under the Greyfells" as well as "Cave under the Greyfells".
        if (key) for (const n of [name, name.charAt(0).toLowerCase() + name.slice(1)]) where(n, key);
      }
      // Spots out of doors, pinned close: a town's square ("Millbrook square", not all of
      // Millbrook), and a spot whose almanac name is long enough to be its own ("the clearing at
      // the top of the Pass", "the shore of Grey Lake"), if no other spot has it.
      const origins = this.origins();
      const spots = new Map<string, { map: string; at: [number, number] }[]>();
      for (const [id, pl] of Object.entries(this.host.places)) {
        if (pl.interior) continue;
        const named: [string, [number, number]][] = [];
        if (pl.spots.square) named.push([`${strip(pl.name)} square`, pl.spots.square]);
        for (const [s, label] of Object.entries(pl.labels ?? {})) {
          if (pl.spots[s] && /^the /.test(label) && label.split(" ").length >= 4) named.push([strip(label), pl.spots[s]]);
        }
        for (const [n, at] of named) spots.set(n, [...(spots.get(n) ?? []), { map: id, at }]);
      }
      for (const [name, list] of spots) {
        if (list.length !== 1) continue;
        const at = worldPoint(list[0].map, list[0].at, this.host.places, origins);
        if (at) where(name, `@${Math.round(at[0])},${Math.round(at[1])},${SPOT_REACH},${name}`);
      }
    }
    let html = esc(text);
    if (targets.size) {
      const names = [...targets.keys()].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
      const re = new RegExp(`(?<![\\w-])(${names.join("|")})(?![\\w-])`, "g");
      html = html.replace(re, (n) => targets.get(n) ?? n);
    }
    return { html, keys };
  }

  /** Where the way into a room is, out of doors (world metres). */
  private doorOf(map: string): [number, number] | null {
    const origins = this.origins();
    for (const [id, pl] of Object.entries(this.host.places)) {
      const link = pl.links.find((l) => l.to === map);
      if (link) {
        const at = worldPoint(id, link.at, this.host.places, origins);
        if (at) return at;
      }
    }
    return null;
  }

  private questText(q: string): string {
    const def = QUESTS[q];
    const st = this.host.people.quests[q];
    if (!def || !st) return "";
    const text = st.step === "done" ? `<span class="good">Done.</span> ${esc(def.done ?? "")}`
      : st.step === "failed" ? `<span class="bad">Failed.</span> ${esc(failedText(q, st))}` : esc(def.steps[st.step]?.text ?? "");
    return `<b>${go("quests", q, def.title)}</b>${def.standing ? ` <span class="dim">(standing offer)</span>` : ""}<br><span class="small">${text}</span>`;
  }

  /** A source line, with its creature or person linked. */
  private sourceHtml(s: string): string {
    const m = /^(Loot|Butchery|Skinning|Given by|Fishing|Mining): (.*)$/.exec(s) ?? /^(Given by) (.*)$/.exec(s);
    if (!m) return esc(s);
    const [, how, what] = m;
    if (how === "Given by") {
      const pid = Object.keys(this.journal.people).find((id) => this.journal.people[id].name === what);
      return `Given by ${pid ? go("people", pid, what) : esc(what)}`;
    }
    if (how === "Mining") {
      const kind = Object.keys(ROCKS).find((k) => ROCKS[k].name === what);
      return `Mined from ${kind ? go("rocks", kind, what) : esc(what)}`;
    }
    if (how === "Fishing") {
      const key = Object.keys(this.journal.waters).find((k) => this.journal.waters[k].name === what);
      return `Fishing in ${key ? go("fish", `w:${key}`, what) : esc(what)}`;
    }
    const kind = (Object.keys(DEFS) as SheetKey[]).find((k) => DEFS[k].name === what);
    const name = kind && this.journal.creatures[kind] ? go("wildlife", kind, what) : esc(what);
    return `${how === "Loot" ? "Dropped by" : how === "Butchery" ? "Butchered from" : "Skinned from"} ${name}`;
  }

  /** How many of a fish the player has landed. */
  private caught(id: string): number {
    return Object.values(this.journal.waters).reduce((n, w) => n + (w.caught[id] ?? 0), 0);
  }

  /** What people have said of a fish: each sentence naming it, and who said it. */
  private heardOf(id: string): { person: string; name: string; text: string }[] {
    const re = fishWords(id);
    const out: { person: string; name: string; text: string }[] = [];
    const seen = new Set<string>();
    for (const [pid, p] of Object.entries(this.journal.people)) {
      for (const t of p.log) {
        for (const [who, text] of t.lines) {
          if (who !== "them" || !re.test(text)) continue;
          for (const s of text.split(/(?<=[.!?…])\s+/)) {
            if (!re.test(s) || seen.has(s)) continue;
            seen.add(s);
            out.push({ person: pid, name: p.name, text: s });
          }
        }
      }
    }
    return out;
  }

  // ------------------------------------------------------------ actions

  private click(e: MouseEvent): void {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-close],[data-tab],[data-row],[data-go],[data-back],[data-talks],[data-where],[data-zoom],[data-resume],[data-drop],[data-cook],[data-equip]");
    if (!el) return;
    const was = this.tab;
    if (el.dataset.where && this.tab === "quests") {
      // A quest's place: on the book's map.
      const w = this.whereAt(el.dataset.where);
      if (w) this.host.showOnMap(w.at, w.caption || el.textContent || "");
    } else if (el.dataset.cook) this.host.cook(el.dataset.cook);
    else if (el.dataset.equip) this.host.readySpell(el.dataset.equip as SpellId);
    else if (el.dataset.where) {
      this.whereOpen = this.whereOpen === el.dataset.where ? null : el.dataset.where;
      this.whereZoom = 1;
    } else if (el.dataset.zoom) this.whereZoom = Math.max(0.25, Math.min(4, this.whereZoom * (el.dataset.zoom === "in" ? 1.6 : 1 / 1.6)));
    else if (el.dataset.resume) {
      const n = this.host.people.resumeQuest(el.dataset.resume);
      if (n) this.host.note(n);
      this.host.people.save();
    } else if (el.dataset.drop) {
      this.host.people.dropQuest(el.dataset.drop);
      this.host.people.save();
    } else if (el.dataset.talks) this.talksOpen = this.talksOpen === el.dataset.talks ? null : el.dataset.talks;
    else if (el.dataset.back) {
      const prev = this.history.pop();
      if (typeof prev === "string") {
        this.host.backTo(prev);
        return;
      }
      if (prev) {
        this.tab = prev.tab;
        this.sel[prev.tab] = prev.id;
      }
    } else if (el.dataset.tab) this.goTo(el.dataset.tab as Tab);
    else if (el.dataset.row) this.goTo(this.tab, el.dataset.row);
    else if (el.dataset.go) {
      const i = el.dataset.go.indexOf(":");
      this.goTo(el.dataset.go.slice(0, i) as Tab, el.dataset.go.slice(i + 1) || undefined);
    }
    // To a tab on another of the book's pages (the quests, Person, Cooking): the book turns with it.
    if (sectionOf(was) !== sectionOf(this.tab)) this.host.section(sectionOf(this.tab), this.tab);
  }

  /** To a tab, and an entry in it; the way back is remembered. */
  private goTo(tab: Tab, id?: string): void {
    const cur = this.sel[this.tab];
    if (tab === this.tab && (id === undefined || id === cur)) return;
    if (cur) this.history.push({ tab: this.tab, id: cur });
    if (this.history.length > 50) this.history.shift();
    this.tab = tab;
    if (id !== undefined) this.sel[tab] = id;
    // Leaving the search behind with the tab it was for.
    if (this.filter) {
      this.filter = "";
      this.search.value = "";
    }
  }
}

/** How a quest that could not be finished ended: its own words, or who died. */
function failedText(q: string, st: QuestState): string {
  return QUESTS[q].failed ?? `${personOf(st.lost ?? "")?.name ?? "Someone it needed"} is dead, and it cannot be finished now.`;
}

/** The name a quest's giver goes by ("Aldous, mayor of Millbrook": Aldous). */
const giverName = (def: { giver: string }) => def.giver.split(",")[0];

const EMPTY: Record<Tab, string> = {
  quests: "No quests yet. Talk to people: some of them will have work for you.",
  people: "You haven't met anyone yet. Anyone you see is written down here.",
  wildlife: "No creatures seen yet.",
  plants: "No plants known yet. Walk close to one that can be foraged, and it is written down here.",
  rocks: "No rocks known yet. Walk close to a boulder, and its kind is written down here.",
  items: "Nothing come across yet.",
  gear: "No arms or armour come across yet.",
  skills: "No skills yet.",
  spells: "Your book is empty.",
  foraged: "Nothing gathered yet. Plants you know how to pick give something when clicked.",
  fish: "You know nothing of fish yet. Fish, or ask someone who does.",
  provisions: "No food or drink come by yet.",
  meat: "No meat come by yet. Butcher what you hunt (it takes Butchery), or buy from a butcher.",
  potions: "No potions come by yet.",
  lore: "",
  recipes: "No recipes yet. Cook or brew something that works (the Cooking tab), or be taught.",
};

/** The Plants tab's groups, by where a plant's goods are found (forage.ts, HABITAT). */
const PLANT_GROUPS: Record<Habitat, string> = {
  wayside: "Wayside", field: "Fields and meadows", water: "Water's edge and shore", hedge: "Shrubs", tree: "Trees", deadwood: "Dead wood", rock: "Mountain rock",
};
const GROUP_ORDER = Object.values(PLANT_GROUPS);
/** The Rocks tab's groups, by what shows in the stone. */
const ROCK_GROUPS = { plain: "Plain stone", streaked: "Streaked stone", studded: "Studded with crystals" };
const ROCK_ORDER = Object.values(ROCK_GROUPS);
const plantHabitat = (name: string): Habitat => HABITAT[PLANTS[name]?.parts[0]?.item] ?? "wayside";
/** How far (m) a small map shows round where a plant was seen. */
const PLANT_REACH = 30;

/** The Gear tab's groups, in order, and the Items tab's (itemGroup). */
const GEAR_GROUPS = ["Of your own making", "Weapons", "Shields", "Tools", "Head", "Body", "Hands", "Legs", "Feet", "Rings", "Neck", "Other gear"];
const ITEM_GROUPS = ["For quests", "Scrolls", "Tools and bait", "Treasure", "Ores and metals", "Gems", "Animal parts", "Hides and pelts", "Trophies", "Wood and stone", "Other goods"];
/** The group an item is listed under in the Items or Gear tab. */
function itemGroup(id: string): string {
  const d = ITEMS[id];
  if (isGear(id)) {
    if (isMade(id)) return "Of your own making";
    if (d.tool) return "Tools";
    const bySlot: Record<string, string> = { main: "Weapons", off: "Shields", head: "Head", body: "Body", hands: "Hands", legs: "Legs", feet: "Feet", ring: "Rings", neck: "Neck" };
    return (d.slot && bySlot[d.slot]) || "Other gear";
  }
  if (d.keep) return "For quests";
  if (d.spell) return "Scrolls";
  if (id in MINERAL_ITEMS) return d.icon === "ore" || d.icon === "ingot" ? "Ores and metals" : "Gems";
  if (d.tool || d.bait) return "Tools and bait";
  const sort = sortOf(d);
  if (attributesOf(id)?.kind === "parts") return "Animal parts";
  if (sort === "hide") return "Hides and pelts";
  if (d.value >= 100 || ["ring", "amulet", "horn"].includes(sort)) return "Treasure";
  if (sort === "log" || /stone|block/.test(id)) return "Wood and stone";
  if (sort === "pouch" || sort === "meat") return "Trophies";
  return "Other goods";
}

/** Foraged goods' groups in the Foraged tab, in order: by kind (attributes.ts). */
const FORAGE_GROUPS: string[] = PLANT_KINDS.concat("seafood").map((k) => KIND_NAMES[k].many);
const forageGroup = (id: string): string => {
  const k = attributesOf(id)?.kind;
  return k ? KIND_NAMES[k].many : "Other";
};

/** A person's definition: one of the people, or a nameless townsperson of their kind. */
function defOf(id: string, p: PersonEntry): PersonDef | undefined {
  return personFor(p.kind, id, personOf(id) ? id : undefined)?.def;
}

function kindsText(kinds: string[]): string {
  if (kinds.includes("any")) return "Buys anything at all, cheaply.";
  const names: Record<string, string> = { arms: "arms", armour: "armour", provisions: "provisions", goods: "goods" };
  return `Buys any ${kinds.map((k) => names[k] ?? k).join(" and ")}.`;
}

/** A regular expression for a fish's names, singular or plural ("eel", "eels", "sea bass"),
 *  that does not take another fish named the same at the end ("trout" is not "sea trout",
 *  "eel" not "conger eel", "carp" not "crucian carp"). */
function fishWords(id: string): RegExp {
  const names = (x: { id: string; name: string }) => [x.name, ITEMS[x.id]?.name].filter((n): n is string => !!n).map((n) => n.toLowerCase().replace(/s$/, ""));
  const f = FISH.find((x) => x.id === id);
  const own = f ? names(f) : [];
  const words = new Set<string>();
  const lastOf = (n: string) => n.split(" ").at(-1)!;
  for (const w of own) {
    words.add(w);
    // The last word alone ("bass" for Sea Bass) only where no other fish is called by it.
    if (!FISH.some((x) => x.id !== id && names(x).some((n) => lastOf(n) === lastOf(w)))) words.add(lastOf(w));
  }
  // Words that, before one of ours, make it another fish: "sea" before "trout".
  const others = new Set<string>();
  for (const x of FISH) {
    if (x.id === id) continue;
    for (const n of names(x)) {
      const parts = n.split(" ");
      if (parts.length > 1 && words.has(parts.at(-1)!) && !own.includes(n)) others.add(parts.slice(0, -1).join(" "));
    }
  }
  const lit = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const list = [...words].filter((w) => w.length > 2).map(lit);
  const not = others.size ? `(?<!\\b(?:${[...others].map(lit).join("|")})\\s)` : "";
  return new RegExp(`${not}\\b(${list.join("|")})(e?s)?\\b`, "i");
}

let questsBy: Record<string, Set<string>> | null = null;
/** The quests each person's conversation starts or moves on. */
function personQuests(): Record<string, Set<string>> {
  if (questsBy) return questsBy;
  questsBy = {};
  for (const [id, p] of Object.entries(PEOPLE)) {
    const set = new Set<string>();
    for (const e of effects(p)) if (e.quest) set.add(e.quest[0]);
    questsBy[id] = set;
  }
  return questsBy;
}

let itemsBy: Record<string, Set<string>> | null = null;
/** The items each quest asks for, gives or takes. */
function questItems(): Record<string, Set<string>> {
  if (itemsBy) return itemsBy;
  const out: Record<string, Set<string>> = {};
  const add = (q: string, item: string | [string, number] | undefined) => {
    if (item === undefined) return;
    (out[q] ??= new Set()).add(typeof item === "string" ? item : item[0]);
  };
  for (const [q, def] of Object.entries(QUESTS)) for (const s of Object.values(def.steps)) if (s.bring) add(q, s.bring[0]);
  // An answer and the node it leads to are one step of a conversation: a quest moved on there
  // owns what is given or taken there.
  for (const p of Object.values(PEOPLE)) {
    for (const node of Object.values(p.talk.nodes)) {
      for (const o of node.options ?? []) {
        const next = o.goto ? p.talk.nodes[o.goto]?.do : undefined;
        const both = [o.do, next].filter(Boolean) as Effect[];
        const q = both.find((e) => e.quest)?.quest?.[0];
        if (q) for (const e of both) {
          add(q, e.give);
          add(q, e.take);
        }
      }
      if (node.do?.quest) {
        add(node.do.quest[0], node.do.give);
        add(node.do.quest[0], node.do.take);
      }
    }
  }
  return (itemsBy = out);
}

/** Every effect in a person's conversation. */
function effects(p: PersonDef): Effect[] {
  const out: Effect[] = [];
  for (const node of Object.values(p.talk.nodes)) {
    if (node.do) out.push(node.do);
    for (const o of node.options ?? []) if (o.do) out.push(o.do);
  }
  return out;
}

/** Draws someone standing at ease, facing as asked, fitted to the canvas. */
function drawPicture(canvas: HTMLCanvasElement, sheets: SpriteSheet[], facing: string): void {
  const base = sheets[0];
  const anims = base.meta.animations;
  const initial = base.meta.state_machine.initial;
  const key = [`${initial}_${facing}`, `idle_${facing}`, `${initial}_s`, "idle_s"].find((k) => anims[k])
    ?? Object.keys(anims).find((k) => k.endsWith("_s"));
  if (!key) return;
  // The box the frame's pixels fill, over every sheet drawn.
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of sheets) {
    const r = s.meta.animations[key]?.frames[0];
    if (!r || r.w <= 1) continue;
    x0 = Math.min(x0, r.ox ?? 0);
    y0 = Math.min(y0, r.oy ?? 0);
    x1 = Math.max(x1, (r.ox ?? 0) + r.w);
    y1 = Math.max(y1, (r.oy ?? 0) + r.h);
  }
  if (!isFinite(x0)) return;
  const dpr = window.devicePixelRatio || 1;
  const cw = canvas.clientWidth || 40;
  const ch = canvas.clientHeight || 50;
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  let scale = Math.min(canvas.width / (x1 - x0), canvas.height / (y1 - y0));
  // Small creatures are not blown up past four times their size.
  scale = Math.min(scale, 4 * dpr);
  if (scale >= 1) scale = Math.floor(scale * 2) / 2;
  const left = (canvas.width - (x1 - x0) * scale) / 2;
  const top = canvas.height - (y1 - y0) * scale;
  for (const s of sheets) {
    const r = s.meta.animations[key]?.frames[0];
    if (!r || r.w <= 1) continue;
    ctx.drawImage(s.image, r.x, r.y, r.w, r.h,
      Math.round(left + ((r.ox ?? 0) - x0) * scale), Math.round(top + ((r.oy ?? 0) - y0) * scale), r.w * scale, r.h * scale);
  }
}

/** Metres of country round a place that its small map shows, each way. */
/** How far (m) a small map shows around a spot (enough to tell one house from the next), a
 *  lair, a named feature, and a whole map. */
const SPOT_REACH = 24;
const LAIR_REACH = 45;
const FEATURE_REACH = 70;
const MAP_REACH = 95;

/** A piece of the island map round a world point (metres), with a pin at the point. */
function drawWhere(
  canvas: HTMLCanvasElement,
  island: { image: HTMLImageElement; view: WorldIndex["overworld"]; fog(ctx: CanvasRenderingContext2D): void; known(x: number, y: number): boolean },
  at: [number, number], reach: number,
): void {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round((canvas.clientWidth || 360) * dpr);
  canvas.height = Math.round((canvas.clientHeight || 220) * dpr);
  const ctx = canvas.getContext("2d")!;
  const { image, view } = island;
  // A world point on the island picture, in its pixels.
  const px = (x: number, y: number) => {
    const s = worldToScreen(x, y);
    return { x: s.x / view.step + view.originX, y: s.y / view.step + view.originY };
  };
  const c = px(at[0], at[1]);
  const span = px(at[0] + reach, at[1] - reach).x - px(at[0] - reach, at[1] + reach).x;
  const k = canvas.width / span;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = true;
  ctx.setTransform(k, 0, 0, k, canvas.width / 2 - c.x * k, canvas.height / 2 - c.y * k);
  ctx.drawImage(image, 0, 0);
  island.fog(ctx);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // The names on the island map that fall in this piece of it, where explored.
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  for (const l of view.labels ?? []) {
    if (!island.known(l.at[0], l.at[1])) continue;
    const p = px(l.at[0], l.at[1]);
    const x = canvas.width / 2 + (p.x - c.x) * k;
    const y = canvas.height / 2 + (p.y - c.y) * k;
    if (x < 0 || y < 0 || x > canvas.width || y > canvas.height) continue;
    ctx.font = l.kind === "town" ? `bold ${12 * dpr}px serif` : `italic ${11 * dpr}px serif`;
    ctx.lineWidth = 3 * dpr;
    ctx.strokeStyle = "rgba(0,0,0,0.85)";
    ctx.strokeText(l.name, x, y);
    ctx.fillStyle = l.kind === "water" ? "#a8cdea" : l.kind === "town" ? "#f3ead0" : "#cfd8c0";
    ctx.fillText(l.name, x, y);
  }
  // The pin: a gold head on a short staff, its foot at the place.
  const x = canvas.width / 2;
  const y = canvas.height / 2;
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.beginPath();
  ctx.ellipse(x, y, 6 * dpr, 3 * dpr, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#1a1208";
  ctx.lineWidth = 2 * dpr;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 18 * dpr);
  ctx.stroke();
  ctx.fillStyle = "#ffcf4a";
  ctx.beginPath();
  ctx.arc(x, y - 22 * dpr, 5 * dpr, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

/** Draws a plant (a landscape sprite) to fill a canvas, standing on its bottom edge. A small
 *  plant is drawn at most twice its size, so it is not blown up into blocks: the rest of the
 *  frame is left empty. */
function drawPlant(canvas: HTMLCanvasElement, art: { image: CanvasImageSource; x: number; y: number; w: number; h: number }): void {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round((canvas.clientWidth || 96) * dpr);
  canvas.height = Math.round((canvas.clientHeight || 96) * dpr);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  const pad = 4 * dpr;
  let scale = Math.min((canvas.width - 2 * pad) / art.w, (canvas.height - 2 * pad) / art.h);
  scale = Math.min(scale, 2 * dpr);
  const w = art.w * scale;
  const h = art.h * scale;
  ctx.drawImage(art.image, art.x, art.y, art.w, art.h, (canvas.width - w) / 2, canvas.height - pad - h, w, h);
}
