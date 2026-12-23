// The conversation box: who is talking and how they feel about you, what they say, and the
// answers (click one, or press its number). A DOM overlay along the bottom of the game view;
// the game runs on behind it, and the player stands still while it is open.

import "./dialogue.css";
import { coinText } from "./rpg";
import { GIFTS_A_DAY, giftsLeft } from "./gifts";
import { type Talk, opinionMeter, opinionTip } from "./talk";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export class Dialogue {
  private readonly root: HTMLElement;
  talk: Talk | null = null;
  private shown = -1;

  constructor(
    /** An answer was chosen (the index of a shown option); after the end, -1 closes. */
    private readonly choose: (shown: number) => void,
    /** "Give a gift" was clicked (gifts.ts). */
    private readonly gift: () => void,
  ) {
    this.root = document.createElement("div");
    this.root.id = "dialogue";
    this.root.className = "talkbox";
    this.root.style.display = "none";
    document.body.append(this.root);
    this.root.addEventListener("mousedown", (e) => e.preventDefault()); // keep keys with the game
    this.root.addEventListener("contextmenu", (e) => e.preventDefault());
    this.root.addEventListener("click", (e) => {
      if ((e.target as HTMLElement).closest("[data-gift]")) {
        this.gift();
        return;
      }
      const el = (e.target as HTMLElement).closest<HTMLElement>("[data-opt]");
      if (el && !el.classList.contains("off")) this.choose(Number(el.dataset.opt));
    });
  }

  get open(): boolean {
    return !!this.talk;
  }

  show(talk: Talk): void {
    this.talk = talk;
    this.shown = -1;
    this.root.style.display = "";
  }

  hide(): void {
    this.talk = null;
    this.root.style.display = "none";
  }

  /** Keeps the box centred under the game view, and redraws it when the talk has moved on. */
  update(canvas: HTMLCanvasElement): void {
    const t = this.talk;
    if (!t) return;
    const r = canvas.getBoundingClientRect();
    this.root.style.left = `${r.left + r.width / 2}px`;
    this.root.style.maxWidth = `${Math.max(260, r.width - 32)}px`;
    if (t.version === this.shown) return;
    this.shown = t.version;
    const left = giftsLeft(t);
    const opts = t.ended
      ? [`<div class="opt" data-opt="-1"><b>1</b><span>Farewell.</span></div>`]
      : t.options.map((o, i) =>
        `<div class="opt${o.off ? " off" : ""}" data-opt="${i}"><b>${i + 1}</b><span>${esc(o.text)}${o.off ? ` <small>${esc(o.off)}</small>` : ""}</span></div>`);
    // Someone for hire, as the answer that signs them on is offered: what they can do and cost.
    const hire = !t.ended && t.offers ? t.offer : null;
    const cost = hire && (hire.work ? `${coinText(hire.work.wage)} a day to work for your company${hire.work.wergild ? ` · ${coinText(hire.work.wergild)} if they die` : " · safe work only"} · nothing to sign on`
      : hire.paid ? `${coinText(hire.terms.fee)} to sign on · ${coinText(hire.terms.wage)} a day · ${coinText(hire.terms.wergild)} if they die` : "Comes for nothing");
    this.root.innerHTML = `
      <div class="who"><b>${esc(t.name)}</b>${t.def.title ? `<small>${esc(t.def.title)}</small>` : ""}
        <span class="mood" title="${esc(opinionTip(t.memory.opinion))}">${opinionMeter(t.memory.opinion)}</span>
        ${t.ended ? "" : `<span class="giftbtn${left ? "" : " off"}" data-gift="1" title="${left ? `Offer something from your bag (${left} of ${GIFTS_A_DAY} left today)` : `${GIFTS_A_DAY} gifts a day: come back tomorrow`}">Give a gift</span>`}</div>
      <p class="say">${esc(t.text)}</p>
      ${t.reaction ? `<p class="reaction" style="color:${t.reaction.color}">${esc(t.reaction.text)}</p>` : ""}
      ${hire ? `<div class="hire"><b>Level ${hire.level}</b> · ${esc(hire.skills)}<br>${hire.gear ? `Their own: ${esc(hire.gear)}<br>` : ""}${cost}</div>` : ""}
      ${opts.join("")}`;
  }
}
