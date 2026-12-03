// The bank: coin kept safe in Gervase's ledger in Aldermouth (`Hero.banked`), paid in and drawn
// out with a banker, or with one of the merchants who keep the bank's strongbox in the other
// towns. One account across the island. Coin in the purse is not safe: a death costs a share
// of it (DEATH_PURSE_LOSS, game.ts); coin in the bank is never lost.
//
// A person's answer with `bank: true` opens the window, in place of the conversation box, as
// `shop: true` opens their shop; the conversation goes on when it shuts.

import { type Hero, COPPER_PER_SILVER, SILVER_PER_GOLD, coinText, splitCoins } from "./rpg";
import type { Talk } from "./talk";
import { esc } from "./itemtext";

/** The steps the amount moves by: a copper, a silver, a gold. */
const STEPS = [1, COPPER_PER_SILVER, COPPER_PER_SILVER * SILVER_PER_GOLD];

const coinsHtml = (copper: number) => {
  const c = splitCoins(copper);
  const parts: string[] = [];
  if (c.gold) parts.push(`${c.gold}<i class="coin gold"></i>`);
  if (c.silver) parts.push(`${c.silver}<i class="coin silver"></i>`);
  if (c.copper || !parts.length) parts.push(`${c.copper}<i class="coin copper"></i>`);
  return `<span class="coins">${parts.join(" ")}</span>`;
};

/** Pays coin into the bank; returns what went in. */
export function deposit(h: Hero, copper: number): number {
  const n = Math.max(0, Math.min(Math.floor(copper), h.coins));
  h.coins -= n;
  h.banked += n;
  return n;
}

/** Draws coin out of the bank; returns what came out. */
export function withdraw(h: Hero, copper: number): number {
  const n = Math.max(0, Math.min(Math.floor(copper), h.banked));
  h.banked -= n;
  h.coins += n;
  return n;
}

export class BankWindow {
  private readonly root: HTMLElement;
  talk: Talk | null = null;
  /** The amount to pay in or draw out, in copper. */
  private amount = 0;
  private status: { text: string; good: boolean } | null = null;
  private shown = "";

  constructor(
    /** Shut (✕; Esc is the game's). */
    private readonly close: () => void,
    /** The purse changed. */
    private readonly changed: () => void,
  ) {
    const root = (this.root = document.createElement("div"));
    root.id = "bank";
    root.className = "tradewin bank";
    root.style.display = "none";
    document.body.append(root);
    root.addEventListener("mousedown", (e) => e.preventDefault()); // keep keys with the game
    root.addEventListener("contextmenu", (e) => e.preventDefault());
    root.addEventListener("click", (e) => this.click(e));
  }

  get open(): boolean {
    return !!this.talk;
  }

  show(talk: Talk): void {
    this.talk = talk;
    this.amount = 0;
    this.status = null;
    this.shown = "";
    this.root.style.display = "";
  }

  hide(): void {
    this.talk = null;
    this.root.style.display = "none";
  }

  update(canvas: HTMLCanvasElement): void {
    const t = this.talk;
    if (!t) return;
    const r = canvas.getBoundingClientRect();
    this.root.style.left = `${r.left + r.width / 2}px`;
    this.root.style.top = `${r.top + r.height / 2}px`;
    this.root.style.width = `${Math.min(520, r.width - 24)}px`;
    this.root.style.height = "auto";
    const h = t.host.hero;
    const key = JSON.stringify([h.coins, h.banked, this.amount, this.status]);
    if (key === this.shown) return;
    this.shown = key;
    this.root.innerHTML = this.html(t);
  }

  private html(t: Talk): string {
    const h = t.host.hero;
    const steps = (sign: 1 | -1) => STEPS.map((s, i) => `<span class="step wide" data-step="${sign * s}">${sign > 0 ? "+" : "−"}1${"csg"[i]}</span>`).join("");
    const most = Math.max(h.coins, h.banked);
    return `
      <header>
        <div class="who"><b>The Bank</b><small>${esc(t.name)}${t.def.title ? `, ${esc(t.def.title)}` : ""}</small></div>
        <span class="x" data-close="1" title="Close (Esc)">✕</span>
      </header>
      <p class="greet">Gervase's ledger in Aldermouth: what is paid in at any of the bank's counters can be drawn out at any other. Coin in the bank is never lost; coin in your purse can be.</p>
      <div class="accounts">
        <div><h3>Your purse</h3><div class="sum">${coinsHtml(h.coins)}</div></div>
        <div><h3>In the bank</h3><div class="sum">${coinsHtml(h.banked)}</div></div>
      </div>
      <div class="trade">
        <div class="qtyrow amount"><span class="dim">Amount</span> <span class="n">${coinsHtml(this.amount)}</span></div>
        <div class="qtyrow">${steps(-1)}<span class="step wide" data-step="0">clear</span>${steps(1)}</div>
        <div class="bankgo">
          <div class="go${this.amount && h.coins ? "" : " off"}" data-do="in">Pay in</div>
          <div class="go${this.amount && h.banked ? "" : " off"}" data-do="out">Draw out</div>
        </div>
        <div class="bankgo">
          <div class="go small${h.coins ? "" : " off"}" data-do="allin">Pay in the whole purse</div>
          <div class="go small${h.banked ? "" : " off"}" data-do="allout">Draw out everything</div>
        </div>
      </div>
      <footer>${this.status ? `<span class="${this.status.good ? "good" : "bad"}">${esc(this.status.text)}</span>` : `<span class="dim">${most ? "Set an amount, then pay it in or draw it out" : "You have no coin, in the purse or the bank"}</span>`}</footer>`;
  }

  private click(e: MouseEvent): void {
    const t = this.talk;
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-close],[data-step],[data-do]");
    if (!t || !el) return;
    const h = t.host.hero;
    if (el.dataset.close) return this.close();
    if (el.dataset.step) {
      const s = Number(el.dataset.step);
      this.amount = s === 0 ? 0 : Math.max(0, Math.min(Math.max(h.coins, h.banked), this.amount + s));
      this.status = null;
      return;
    }
    if (el.classList.contains("off")) return;
    const what = el.dataset.do;
    const n = what === "in" ? deposit(h, this.amount) : what === "out" ? withdraw(h, this.amount)
      : what === "allin" ? deposit(h, h.coins) : withdraw(h, h.banked);
    const into = what === "in" || what === "allin";
    const short = (what === "in" || what === "out") && n < this.amount;
    this.status = { text: `${into ? "Paid in" : "Drew out"} ${coinText(n)}${short ? ` (all there was)` : ""}`, good: true };
    this.amount = Math.min(this.amount, Math.max(h.coins, h.banked));
    this.changed();
  }
}

