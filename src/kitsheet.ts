// The character sheet of someone hired, as the bag (panel.ts) and the desk (company/desk.ts) show it:
// them in what they wear between their gear slots, how they fight, what they keep ready (Equip), their
// arrows, their bag, and the question asked before something of their own is replaced. What can go where is
// fitting.ts's. Squares are `data-kslot="<slot>"`, and `data-kready`, `data-karrow` and `data-kbag="<index>"`,
// and for the pack they share with those they are out at work with `data-kpack="<item>"` (kitPlace); whoever shows the sheet answers clicks and drags on them, and draws the
// figure every frame (drawFigure).

import "./kitsheet.css";
import { type SpriteSheet, drawFrames } from "./assets";
import type { Fitting, KitPlace, Upgrade } from "./fitting";
import { SLOT_ICONS, iconSvg } from "./icons";
import { FACINGS } from "./iso";
import { esc } from "./itemtext";
import { ITEMS, SLOT_NAMES, type Slot, type Stack, coinText } from "./rpg";

export const LEFT_SLOTS: Slot[] = ["head", "neck", "body", "legs", "feet"];
export const RIGHT_SLOTS: Slot[] = ["main", "off", "hands", "ring", "ring2"];

/** Someone to be drawn: their sheet and its gear layers, and the state they stand in. */
export interface Figure {
  sheets: SpriteSheet[];
  state: string;
}

/** The size of the picture, in sheet pixels, and where in it their feet are. */
const FIGURE = { w: 80, h: 100, x: 40, y: 82 };
const FIGURE_SCALE = 2;

/** Which way the figures face, turned by clicking one. */
let facing = 0;
export const turnFigure = () => void (facing = (facing + 1) % FACINGS.length);

/** Draws someone standing at ease: a carried weapon shows stowed (at the hip or on the back). */
export function drawFigure(canvas: HTMLCanvasElement, { sheets, state }: Figure, time: number, alive = true): void {
  if (canvas.width !== FIGURE.w) {
    canvas.width = FIGURE.w;
    canvas.height = FIGURE.h;
    canvas.style.width = `${FIGURE.w * FIGURE_SCALE}px`;
    canvas.style.height = `${FIGURE.h * FIGURE_SCALE}px`;
  }
  const { animations } = sheets[0].meta;
  const at = FACINGS[facing];
  const key = [`${state}_${at}`, `idle_${at}`].find((k) => animations[k]);
  if (!key) return;
  const anim = animations[key];
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, FIGURE.w, FIGURE.h);
  // A soft shadow under the feet.
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(FIGURE.x, FIGURE.y, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = alive ? 1 : 0.4;
  drawFrames(ctx, sheets, key, Math.floor(time * anim.fps) % anim.frames.length, FIGURE.x, FIGURE.y, 1);
  ctx.globalAlpha = 1;
}

const LOCK = `<svg class="own" viewBox="0 0 10 12"><path d="M2.5 5V3.5a2.5 2.5 0 0 1 5 0V5" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="1" y="5" width="8" height="6" rx="1" fill="currentColor"/></svg>`;

function slotHtml(f: Fitting, slot: Slot): string {
  const id = f.kit.worn[slot];
  if (!id) return `<div class="sq slot empty" data-kslot="${slot}" title="${SLOT_NAMES[slot]}">${iconSvg(SLOT_ICONS[slot], "#ffffff")}</div>`;
  const own = f.kit.owns(slot);
  return `<div class="sq slot full${own ? " owned" : ""}" data-kslot="${slot}" data-item="${id}"${own ? "" : ` draggable="true"`}>${iconSvg(ITEMS[id].icon, ITEMS[id].tint)}${own ? LOCK : ""}</div>`;
}

/** The squares of a sheet, for finding the one under the pointer. */
export const KIT_SQUARES = "[data-kslot],[data-kbag],[data-kready],[data-karrow],[data-kpack]";

/** Which place in their kit a square of the sheet is; null for anything else. */
export function kitPlace({ dataset: d }: HTMLElement): KitPlace | null {
  return d.kslot ? { slot: d.kslot as Slot } : d.kbag ? { bag: Number(d.kbag) } : d.kready ? { ready: Number(d.kready) } : d.karrow ? { arrow: Number(d.karrow) } : d.kpack !== undefined ? { pack: d.kpack } : null;
}

const EQUIP_HINT = "Equip: weapons and tools they take up when they serve. In a fight, a bow for foes further off and a blade for those close by; a rod to fish, an axe to cut wood";
const ARROWS_HINT = "Arrows: what their bow shoots, the first square first. They gather up most of them again, and with none here they shoot plain ones of their own";

function squares(list: (Stack | null)[], kind: "kbag" | "kready" | "karrow", empty = ""): string {
  return list.map((st, i) => (st ? `<div class="sq full" data-${kind}="${i}" data-item="${st.id}" draggable="true">${iconSvg(ITEMS[st.id].icon, ITEMS[st.id].tint)}${st.qty > 1 ? `<span class="qty">${st.qty}</span>` : ""}</div>`
    : `<div class="sq" data-${kind}="${i}"${empty ? ` title="${empty}"` : ""}></div>`)).join("");
}

/** Squares in a row of the pack, and the fewest it shows. */
const PACK_ROW = 6;

/** What someone out at work carries with the others, in squares that scroll, always with one free to drop things on. */
function packHtml({ pack }: Fitting): string {
  if (!pack) return "";
  const goods = Object.entries(pack.goods).filter(([id]) => ITEMS[id]).sort(([a], [b]) => ITEMS[a].name.localeCompare(ITEMS[b].name));
  const free = PACK_ROW - (goods.length % PACK_ROW);
  return `<h4>${pack.with.length ? `The pack <small>shared with ${esc(pack.with.join(", "))}</small>` : "The pack"}</h4>
    <div class="pack">${goods.map(([id, n]) => `<div class="sq full" data-kpack="${id}" data-item="${id}" draggable="true">${iconSvg(ITEMS[id].icon, ITEMS[id].tint)}${n > 1 ? `<span class="qty">${n}</span>` : ""}</div>`).join("")}${`<div class="sq" data-kpack="" title="What they have got at work, and bring home: drag things here to send them along"></div>`.repeat(free)}</div>
    ${pack.coins ? `<p class="coins">And ${coinText(pack.coins)} in their purse</p>` : ""}`;
}

/** The sheet, with how they are (`head`, HTML) over it, and the question being asked, if one is. */
export function sheetHtml(f: Fitting, head: string, ask: Upgrade | null, said = ""): string {
  const { kit } = f;
  const [low, high] = kit.damage;
  const slots = (list: Slot[]) => `<div class="slots">${list.map((s) => slotHtml(f, s)).join("")}</div>`;
  const question = ask ? `<div class="ask"><p>${esc(f.warning(ask))}</p><span class="btn go" data-upgrade="yes">Upgrade</span><span class="btn go" data-upgrade="no">Leave it</span></div>` : "";
  return `<div class="kitsheet">
    <div class="gear">${slots(LEFT_SLOTS)}<div class="portrait"><canvas data-figure="1" title="Click to turn"></canvas></div>${slots(RIGHT_SLOTS)}</div>
    <div class="kstats">${head}<span>Attack <em>${kit.attack}</em> <small>${low}–${high}</small></span><span>Defence <em>${kit.defense}</em></span></div>
    ${question || (said ? `<p class="said">${esc(said)}</p>` : "")}
    <div class="kept"><h4 title="${EQUIP_HINT}">Equip</h4>${squares(kit.ready, "kready", EQUIP_HINT)}</div>
    <div class="kept"><h4 title="${ARROWS_HINT}">Arrows</h4>${squares(kit.arrows, "karrow", ARROWS_HINT)}</div>
    <h4>Carries</h4>
    <div class="carries">${squares(kit.bag, "kbag")}</div>
    ${packHtml(f)}
  </div>`;
}

/** What a click does with a square of the sheet, for its tooltip. */
export function squareHint(f: Fitting, el: HTMLElement): string {
  const slot = el.dataset.kslot as Slot | undefined;
  if (slot && f.kit.owns(slot)) return `${f.name}'s own: it stays with them · something better can take its place`;
  if (slot) return "Click to take";
  const def = ITEMS[el.dataset.item!];
  const more = el.dataset.kpack ? "" : el.dataset.kready ? " · they take it up when it serves"
    : el.dataset.karrow ? (f.kit.nockable() === el.dataset.item ? " · their bow shoots these first" : " · drag them to the first square to have them shot first")
    : def.ammo ? " · drag onto Arrows for their bow" : def.slot === "main" ? " · drag onto Equip to keep it ready, or onto their hand" : def.slot ? " · drag onto their gear to wear" : "";
  return `Click to take${def.stacks || el.dataset.kpack ? " (Shift: all)" : ""}${more}`;
}
