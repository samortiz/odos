// The furnace's page in the workshop window (workshop.ts): ore to smelt, old metal to melt down, or ingots to strike
// into coin; what is in the load; and what it will come to. The rules are in smelt.ts. Once lit it works by the
// game's clock, wherever the player goes, and what it made waits in it to be taken.

import { DAY_SECONDS, hoursText } from "./daytime";
import { METALS, type Metal, ingotId, oreId } from "./data/minerals";
import { FUEL, SMELTING, STRIKING } from "./data/smelting";
import { iconSvg } from "./icons";
import { esc } from "./itemtext";
import { ITEMS, coinText, counted, isMade } from "./rpg";
import { type Firing, type Furnace, type FurnaceWork, type Goods, METAL_IDS, fuelFor, ingotsIn, meltDown, melts, oreFor, oreYield, partsOf, smeltOre, strikeCoin } from "./smelt";
import type { Bench, CraftPage, Said } from "./workshop";

const WORKS: [FurnaceWork, string, string][] = [
  ["smelt", "Smelt ore", "Ore into ingots"],
  ["melt", "Melt down", "Old metal into ingots, and its stones"],
  ["strike", "Strike coin", "Ingots into coin"],
];

/** What can be put in: a metal's ore (by the ingot), a thing (by the piece), or a metal's ingots (by the striking). */
interface Choice {
  id: string;
  item: string;
  name: string;
  sub: string;
  /** The most of it there is stuff for, and how much of the load one takes up. */
  most: number;
  size: number;
}

export class FurnacePage implements CraftPage {
  private work: FurnaceWork = "smelt";
  /** The load, by choice: ingots of a metal, pieces of a thing, or strikings. */
  private load: Goods = {};
  /** Something with magic in it is in the load, and the player has been asked. */
  private sure = false;

  enter(): void {
    this.load = {};
    this.sure = false;
  }

  private choices(b: Bench): Choice[] {
    if (this.work === "smelt") {
      return METAL_IDS.filter((m) => b.have(oreId(m)) > 0).map((m) => {
        const ore = b.have(oreId(m));
        const most = ingotsIn(m, ore, b.level);
        return {
          id: m, item: oreId(m), name: ITEMS[ingotId(m)].name, most, size: 1,
          sub: `${counted(oreId(m), ore)}: ${most ? `enough for ${most}` : `an ingot takes ${oreFor(m, 1, b.level)}`}`,
        };
      });
    }
    if (this.work === "strike") {
      return METAL_IDS.filter((m) => STRIKING[m] && b.have(ingotId(m)) > 0).map((m) => {
        const s = STRIKING[m]!;
        const n = b.have(ingotId(m));
        return {
          id: m, item: ingotId(m), name: `${coinText(s.coins)} from ${s.ingots > 1 ? `${s.ingots} ingots` : "an ingot"} of ${METALS[m].name.toLowerCase()}`,
          most: Math.floor(n / s.ingots), size: s.ingots, sub: `you have ${n}`,
        };
      });
    }
    return Object.entries(b.all()).filter(([id]) => melts(id)).sort(([p], [q]) => ITEMS[p].name.localeCompare(ITEMS[q].name))
      .map(([id, n]) => ({ id, item: id, name: ITEMS[id].name, most: n, size: 1, sub: `${this.holds(id)} · worth ${coinText(ITEMS[id].value)}` }));
  }

  /** What is in a thing: "iron, and a Ruby". */
  private holds(id: string): string {
    const { gems, ...of } = partsOf(id)!;
    return [...Object.keys(of).map((m) => METALS[m as Metal].name.toLowerCase()), ...(gems ?? []).map((g) => ITEMS[g].name)].join(", ");
  }

  private firing(level: number): Firing {
    return this.work === "smelt" ? smeltOre(this.load, level) : this.work === "melt" ? meltDown(this.load, level) : strikeCoin(this.load, level);
  }

  /** Lets go of what there is no longer enough of. */
  private fit(choices: Choice[]): void {
    for (const id of Object.keys(this.load)) {
      this.load[id] = Math.min(this.load[id], choices.find((c) => c.id === id)?.most ?? 0);
      if (!this.load[id]) delete this.load[id];
    }
  }

  private filled(choices: Choice[]): number {
    return choices.reduce((s, c) => s + (this.load[c.id] ?? 0) * c.size, 0);
  }

  private magic(): string[] {
    return this.work === "melt" ? Object.keys(this.load).filter((id) => (isMade(id) ? ITEMS[id].enchanted : ITEMS[id].charm || ITEMS[id].edge)) : [];
  }

  /** Things of the player's own making in the load. */
  private own(): string[] {
    return this.work === "melt" ? Object.keys(this.load).filter(isMade) : [];
  }

  html(b: Bench): string {
    const busy = b.people.furnaces[b.id];
    if (busy) return this.busyHtml(b, busy);
    const choices = this.choices(b);
    this.fit(choices);
    const room = SMELTING.load - this.filled(choices);
    const tabs = WORKS.map(([id, name, title]) => `<span class="tab${id === this.work ? " on" : ""}" data-do="work" data-on="${id}" title="${title}">${name}</span>`).join("");
    const none = { smelt: "No ore here. Rocks in the hills and the Old Mine have it.", melt: "Nothing here with metal to spare.", strike: "No copper, silver or gold ingots here." }[this.work];
    const rows = choices.map((c) => {
      const left = c.most - (this.load[c.id] ?? 0);
      const off = left <= 0 || room < c.size;
      return `<div class="row${off ? " off" : ""}" data-do="add" data-on="${esc(c.id)}">
        <div class="ic">${iconSvg(ITEMS[c.item].icon, ITEMS[c.item].tint)}${left > 0 ? `<span class="qty">${left}</span>` : ""}</div>
        <div class="nm"><b>${esc(c.name)}</b><small>${esc(c.sub)}</small></div></div>`;
    }).join("");
    const inside = choices.filter((c) => this.load[c.id]).map((c) => `<div class="row" data-do="less" data-on="${esc(c.id)}">
        <div class="ic">${iconSvg(ITEMS[c.item].icon, ITEMS[c.item].tint)}<span class="qty">${this.load[c.id]}</span></div>
        <div class="nm"><b>${esc(c.name)}</b><small>${this.work === "melt" ? "" : esc(this.takes(c, b.level))}</small></div></div>`).join("");
    return `<nav>${tabs}</nav>
      <div class="cols">
        <section><h3>${this.work === "melt" ? "To melt" : this.work === "smelt" ? "Ore" : "Ingots"} <small>click to put one in · Shift: all</small></h3><div class="list">${rows || `<p class="empty">${none}</p>`}</div></section>
        <section><h3>In the furnace <small>${SMELTING.load - room} of ${SMELTING.load} · click to take one out</small></h3><div class="list">${inside || `<p class="empty">Empty.</p>`}</div></section>
        <section class="result">${this.resultHtml(b)}</section>
      </div>`;
  }

  private takes(c: Choice, level: number): string {
    const n = this.load[c.id];
    return this.work === "smelt" ? `takes ${counted(c.item, oreFor(c.id as Metal, n, level))}` : `takes ${n * c.size} ingots`;
  }

  private resultHtml(b: Bench): string {
    if (!Object.keys(this.load).length) {
      const pct = (n: number) => `${Math.round(n * 100)}%`;
      const say = {
        smelt: `At your skill you get ${pct(oreYield(b.level))} of the metal out of ore.`,
        melt: "You get back most of the metal, whole ingots of it, and every stone. Any magic in a thing is lost.",
        strike: "Coin comes to less than the metal in it: the mint keeps its share.",
      }[this.work];
      return `<h3>It makes</h3><p class="dim">${say}</p>`;
    }
    const f = this.firing(b.level);
    const fuel = fuelFor(f.hours, b.have);
    const made = this.madeHtml(f);
    const magic = this.magic();
    const own = this.own();
    const real = Math.max(1, Math.round((f.hours * DAY_SECONDS) / 24 / 60));
    const burn = fuel ? Object.entries(fuel).map(([id, n]) => counted(id, n)).join(", ")
      : `<span class="bad">not enough: it burns for ${hoursText(f.hours)} (${Object.entries(FUEL).map(([id, h]) => `${ITEMS[id].name.toLowerCase()} lasts ${hoursText(h)}`).join(", ")})</span>`;
    const nothing = !f.coins && !Object.keys(f.made).length;
    return `<h3>It makes</h3>${made}${nothing ? `<p class="bad">Too little metal to cast an ingot. Put more in with it.</p>` : ""}
      <p><span class="dim">Takes</span> ${hoursText(f.hours)} <span class="dim">(about ${real} minute${real > 1 ? "s" : ""} of play)</span></p>
      <p><span class="dim">Burns</span> ${burn}</p>
      ${own.length ? `<p class="warn">You made ${own.map((id) => esc(ITEMS[id].name)).join(", ")}.</p>` : ""}
      ${magic.length ? `<p class="warn">There is magic in ${magic.map((id) => esc(ITEMS[id].name)).join(", ")}. It will be lost.</p>` : ""}
      <div class="go${fuel && !nothing ? "" : " off"}" data-do="light">${this.sure && (magic.length || own.length) ? "Light it all the same" : "Light it"}</div>`;
  }

  private madeHtml(f: { made: Goods; coins: number }): string {
    const goods = Object.entries(f.made).map(([id, n]) => `<div class="row still"><div class="ic">${iconSvg(ITEMS[id].icon, ITEMS[id].tint)}</div><div class="nm"><b>${esc(counted(id, n))}</b><small>worth ${coinText(ITEMS[id].value * n)}</small></div></div>`);
    return `<div class="makes">${goods.join("")}${f.coins ? `<p class="coin-made">${coinText(f.coins)} in coin</p>` : ""}</div>`;
  }

  private busyHtml(b: Bench, f: Furnace): string {
    const left = f.end - b.people.clock;
    const done = left <= 0;
    const share = done ? 1 : 1 - left / (f.end - f.start);
    const went = Object.entries(f.load).map(([id, n]) => counted(id, n)).join(", ");
    return `<div class="busy">
      <h3>${done ? "It is done" : "It is burning"}</h3>
      ${went ? `<p class="dim">What went in: ${esc(went)}</p>` : ""}
      <div class="bar"><i style="width:${Math.round(share * 100)}%"></i></div>
      ${done ? "" : `<p>${hoursText(left)} to go. <span class="dim">It works on while you are away.</span></p>`}
      ${this.madeHtml(f)}
      ${done ? `<div class="btns"><div class="go" data-do="take">Take it</div>${Object.keys(f.made).length ? `<div class="go" data-do="store">Put it in the store</div>` : ""}</div>` : ""}</div>`;
  }

  act(b: Bench, what: string, on: string, all: boolean): Said | null {
    if (what === "take" || what === "store") return this.empty(b, what === "store");
    if (b.people.furnaces[b.id]) return null;
    if (what === "light") return this.light(b);
    this.sure = false;
    if (what === "work") {
      this.work = on as FurnaceWork;
      this.load = {};
      return null;
    }
    const choices = this.choices(b);
    const c = choices.find((o) => o.id === on);
    if (!c) return null;
    const now = this.load[on] ?? 0;
    if (what === "less") {
      if (all || now <= 1) delete this.load[on];
      else this.load[on] = now - 1;
    } else if (what === "add") {
      const fits = Math.min(c.most - now, Math.floor((SMELTING.load - this.filled(choices)) / c.size));
      if (fits > 0) this.load[on] = now + (all ? fits : 1);
    }
    return null;
  }

  private light(b: Bench): Said | null {
    this.fit(this.choices(b));
    const f = this.firing(b.level);
    const fuel = fuelFor(f.hours, b.have);
    if (!fuel || (!f.coins && !Object.keys(f.made).length)) return null;
    if ((this.magic().length || this.own().length) && !this.sure) {
      this.sure = true;
      return { text: "Press again to melt it all the same", good: false };
    }
    b.use(f.load);
    b.use(fuel);
    const { hours, ...rest } = f;
    b.people.furnaces[b.id] = { ...rest, start: b.people.clock, end: b.people.clock + hours };
    this.enter();
    b.changed();
    return { text: "The furnace is lit", good: true };
  }

  /** Takes what it made out, into the bag or the store. What the bag has no room for stays in it. */
  private empty(b: Bench, store: boolean): Said | null {
    const f = b.people.furnaces[b.id];
    if (!f || f.end > b.people.clock) return null;
    if (f.xp) b.practise(f.xp);
    f.xp = 0;
    b.hero.coins += f.coins;
    const coins = f.coins;
    f.coins = 0;
    f.load = {};
    for (const [id, n] of Object.entries(f.made)) {
      const left = n - b.give(id, n, store);
      if (left > 0) f.made[id] = left;
      else delete f.made[id];
    }
    const left = Object.keys(f.made).length > 0;
    if (!left) delete b.people.furnaces[b.id];
    b.changed();
    return left ? { text: "Your bag is full: the rest is still in it", good: false } : { text: coins ? `${coinText(coins)} in your purse` : store ? "It is in the store" : "It is in your bag", good: true };
  }
}
