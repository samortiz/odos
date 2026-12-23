// The gem-cutting table's page in the workshop window (workshop.ts): the rough stones there are, the one on the wheel
// with a bar while it is being cut, and what may become of it. The rules are in gemcut.ts. One is cut, or
// all of a kind until the player stops; a stone is only used up when its cut is done, so stopping loses nothing.

import { type Cut, roughId } from "./data/minerals";
import { type Outcome, ROUGH_IDS, cutChance, cutGem, cutOdds, cutSecs, qualityOdds, roughOf } from "./gemcut";
import { iconSvg } from "./icons";
import { esc } from "./itemtext";
import { ITEMS, coinText } from "./rpg";
import type { Bench, CraftPage, Said } from "./workshop";

const pct = (n: number) => `${Math.round(n * 100)}%`;
const CUT_NAMES: Record<Cut, string> = { poor: "Poor", good: "Good", fine: "Fine" };

export class GemPage implements CraftPage {
  /** The rough stone on the wheel, by item. */
  private stone: string | null = null;
  /** Being cut: how long it has been, how long it takes, and whether the rest are to follow. */
  private job: { done: number; secs: number; all: boolean } | null = null;
  /** What this sitting has made, by item, and the stones spoiled. */
  private made: Record<string, number> = {};
  private spoiled = 0;

  enter(): void {
    this.stone = null;
    this.job = null;
    this.made = {};
    this.spoiled = 0;
  }

  html(b: Bench): string {
    const stones = ROUGH_IDS.filter((id) => b.have(id) > 0).sort((p, q) => ITEMS[q].value - ITEMS[p].value);
    if (this.stone && !b.have(this.stone)) this.stone = null;
    const off = this.job ? " off" : "";
    const rows = stones.map((id) => `<div class="row${id === this.stone ? " on" : off}" data-do="pick" data-on="${id}">
        <div class="ic">${iconSvg(ITEMS[id].icon, ITEMS[id].tint)}<span class="qty">${b.have(id)}</span></div>
        <div class="nm"><b>${esc(ITEMS[id].name)}</b><small>worth ${coinText(ITEMS[id].value)} · ${pct(cutChance(roughOf(id)!, b.level))} to cut it</small></div></div>`).join("");
    const cut = Object.entries(this.made).sort(([p], [q]) => ITEMS[q].value - ITEMS[p].value).map(([id, n]) => `<div class="row still">
        <div class="ic">${iconSvg(ITEMS[id].icon, ITEMS[id].tint)}<span class="qty">${n}</span></div>
        <div class="nm"><b>${esc(ITEMS[id].name)}</b><small>worth ${coinText(ITEMS[id].value)}</small></div></div>`).join("");
    const any = cut || this.spoiled;
    return `<div class="cols">
        <section><h3>Rough stones</h3><div class="list">${rows || `<p class="empty">No rough stones here. Rocks with colour in them have the most.</p>`}</div></section>
        <section><h3>On the wheel</h3>${this.wheelHtml(b)}
          <h3>Cut just now</h3><div class="list">${cut}${this.spoiled ? `<p class="empty">${this.spoiled} spoiled</p>` : ""}${any ? "" : `<p class="empty">Nothing yet.</p>`}</div></section>
        <section class="result">${this.oddsHtml(b)}</section>
      </div>`;
  }

  private wheelHtml(b: Bench): string {
    const id = this.stone;
    if (!id) return `<p class="dim">Choose a stone.</p>`;
    const n = b.have(id);
    const name = `<div class="row still"><div class="ic">${iconSvg(ITEMS[id].icon, ITEMS[id].tint)}</div><div class="nm"><b>${esc(ITEMS[id].name)}</b><small>${n > 1 ? `${n} of them` : "the only one"}</small></div></div>`;
    const j = this.job;
    // The bar runs by itself, from where the cut has got to; the page is only drawn again when something changes.
    if (j) return `${name}<div class="bar"><i class="runs" style="animation-duration:${j.secs}s;animation-delay:${-j.done}s"></i></div><div class="btns"><div class="go" data-do="stop">Stop</div></div>`;
    return `${name}<div class="bar"></div><div class="btns"><div class="go" data-do="cut">Cut ${n > 1 ? "one" : "it"}</div>${n > 1 ? `<div class="go" data-do="all">Cut them all</div>` : ""}</div>`;
  }

  private oddsHtml(b: Bench): string {
    const rough = this.stone && roughOf(this.stone);
    if (!rough) return `<h3>What may come of it</h3><p class="dim">A cut stone is worth far more than a rough one, but cutting takes some of it away, and can spoil it. Small, common stones are the easiest.</p>`;
    const odds = cutOdds(rough, b.level);
    const sum = (of: (o: Outcome) => boolean) => odds.filter(of).reduce((s, o) => s + o.p, 0);
    const chance = cutChance(rough, b.level);
    const sizes = [...new Set(odds.filter((o) => o.good).map((o) => o.carats))];
    const saved = odds.find((o) => !o.good && o.item);
    const line = (name: string, p: number) => `<p><span class="dim">${name}</span> ${pct(p)}</p>`;
    const quality = qualityOdds(b.level);
    const best = odds.filter((o) => o.good).reduce((a, o) => (ITEMS[o.item!].value > ITEMS[a.item!].value ? o : a));
    return `<h3>What may come of it</h3>
      <p class="chance"><b>${pct(chance)}</b> to cut it well enough to keep</p>
      <p class="dim">If it is cut:</p>
      ${sizes.map((c) => line(`${c} carat${c > 1 ? "s" : ""}${c === rough.carats && c > 1 ? ", nothing lost" : ""}`, sum((o) => o.good && o.carats === c) / chance)).join("")}
      ${(Object.keys(quality) as Cut[]).filter((q) => quality[q] > 0).map((q) => line(`${CUT_NAMES[q]} cut`, quality[q])).join("")}
      <p><span class="dim">At best</span> ${esc(ITEMS[best.item!].name)}, worth ${coinText(ITEMS[best.item!].value)}</p>
      <p class="warn">${pct(1 - chance)} to spoil it: ${saved ? `most often nothing is left, sometimes ${esc(ITEMS[saved.item!].name)}` : "nothing is left"}.</p>
      <p><span class="dim">Takes</span> ${cutSecs(b.level).toFixed(1)} seconds</p>`;
  }

  act(b: Bench, what: string, on: string): Said | null {
    if (what === "stop") this.job = null;
    if (this.job) return null;
    if (what === "pick" && roughOf(on)) this.stone = on;
    if ((what === "cut" || what === "all") && this.stone && b.have(this.stone)) this.job = { done: 0, secs: cutSecs(b.level), all: what === "all" };
    return null;
  }

  tick(b: Bench, dt: number): Said | null {
    const j = this.job;
    const rough = this.stone && roughOf(this.stone);
    if (!j || !rough) return null;
    j.done += dt;
    if (j.done < j.secs) return null;
    this.job = null;
    const id = roughId(rough.gem, rough.carats);
    if (!b.have(id)) return null;
    const got = cutGem(rough, b.level, Math.random);
    b.use({ [id]: 1 });
    let where = "";
    if (got.item) {
      this.made[got.item] = (this.made[got.item] ?? 0) + 1;
      if (!b.give(got.item, 1, false)) {
        b.give(got.item, 1, true);
        where = ", in the store";
      }
    } else this.spoiled++;
    b.practise(got.xp);
    b.changed();
    if (j.all && b.have(id)) this.job = { done: 0, secs: cutSecs(b.level), all: true };
    const text = got.good ? `${ITEMS[got.item!].name}${where}` : got.item ? `It split. You saved ${ITEMS[got.item].name}${where}` : "It split, and nothing is left of it";
    return { text, good: got.good };
  }
}
