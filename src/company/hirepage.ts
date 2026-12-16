// The desk's page for taking people on (desk.ts): the notices posted at the inns and one to write, those
// who have come about them, and who else is for hire at each inn whose keeper the player has spoken
// with. Rules: notices.ts.

import { BUILDINGS, COMPANY } from "../data/company";
import { INNS, TEMPERS } from "../data/hirelings";
import { dateText } from "../daytime";
import { abilities } from "../hiring";
import { esc } from "../itemtext";
import { PEOPLE, personOf } from "../people";
import { type Hero, SKILLS, type SkillId, coinText } from "../rpg";
import { coinsHtml } from "../shop";
import type { People } from "../talk";
import { upperFirst } from "../talk";
import { forHire } from "../visitors";
import { innName } from "./ledger";
import { ASKED, type Notice, applicants, applying, barredAt, chanceOf, goingRate, noticeCost, post, takeDown, turnDown } from "./notices";
import type { Staff } from "./staff";

/** What the page needs from the desk. */
export interface HireHost {
  people: People;
  hero: Hero;
  staff: Staff;
  rng: () => number;
  /** The buildings looked at, and the one the desk is in. */
  looked(): string[];
  here(): string;
  moved(text?: string, good?: boolean): void;
}

const N = COMPANY.notices;
/** How long it may be until someone comes, by the chance that an afternoon brings them. */
const SOON: [chance: number, text: string][] = [
  [0.6, "Someone should come within a day or two"], [0.3, "Someone should come within a few days"], [0.1, "It may be a good while before anyone comes"],
  [0, "Hardly anyone would come for that"],
];
/** The highest level that can be asked for. */
const MOST = 18;

const option = (value: string | number, name: string, on = false) => `<option value="${esc(String(value))}"${on ? " selected" : ""}>${esc(name)}</option>`;
const button = (hire: string, v: string, name: string, more = "") => `<span class="go" data-hire="${hire}" data-v="${esc(v)}" ${more}>${name}</span>`;
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const skillsText = (skills: Notice["skills"]) => (Object.entries(skills) as [SkillId, number][]).map(([s, n]) => `${SKILLS[s].name} ${n}`).join(", ");

export class HirePage {
  /** The notice being written. */
  private inn = "";
  private count = 1;
  private skills: [SkillId, number][] = [["foraging", 3]];
  private pay = 10;
  private days: number = N.days[1];

  constructor(private readonly host: HireHost) {}

  /** The inns whose keepers the player has spoken with. */
  private get inns(): string[] {
    return Object.keys(INNS).filter((i) => this.host.people.all[INNS[i].keeper]?.talks);
  }

  private get draft(): Pick<Notice, "inn" | "people" | "skills" | "pay"> {
    return { inn: this.inn, people: this.count, skills: Object.fromEntries(this.skills), pay: this.pay };
  }

  html(): string {
    const { inns } = this;
    if (!inns.length) return `<h3>Notices</h3><p class="empty">Speak with an innkeeper, and you can have a notice for hands put up at their inn.</p>`;
    if (!inns.includes(this.inn)) {
      const { map } = BUILDINGS[this.host.here()];
      this.inn = inns.find((i) => INNS[i].places[0].walk.startsWith(`${map}/`)) ?? inns[0];
    }
    return `<div class="list hiring" data-list="hiring">${this.applicantsHtml()}${this.noticesHtml()}${this.newHtml()}${inns.map((i) => this.innHtml(i)).join("")}</div>`;
  }

  private applicantsHtml(): string {
    const { people, staff } = this.host;
    const all = applicants(people);
    const bunks = this.host.looked().filter((b) => people.company.bunk(b));
    const rows = all.map((s) => {
      const { wage, wergild } = staff.terms(s.id);
      const { inn, until } = s.stay!;
      const take = barredAt(people, inn) ? `<small class="bad">Not while a wergild is owed there</small>`
        : bunks.length ? bunks.map((b) => button("take", `${s.id}/${b}`, bunks.length > 1 ? `Take on for ${esc(BUILDINGS[b].name)}` : "Take on", `title="To live at ${esc(BUILDINGS[b].name)}"`)).join("")
          : `<small class="bad">No bunk free</small>`;
      return `<tr><td><b>${esc(s.name)}</b><small>${esc(personOf(s.id).title ?? "")}</small></td>
        <td>${esc(this.skillsOf(s.id, Infinity))}<small>${esc(PEOPLE[INNS[inn].keeper].name)} says: ${esc(TEMPERS[s.temper].word[s.pick])}</small></td>
        <td>${coinsHtml(wage)}<small>Wergild ${coinText(wergild)}</small></td>
        <td>At once<small>At ${esc(innName(inn))} until ${esc(dateText(until))}</small></td>
        <td><div class="btns">${take}${button("refuse", s.id, "Turn down")}</div></td></tr>`;
    }).join("");
    return `<h3>Come about your notices</h3>${rows ? `<table class="holdings plain"><thead><tr><th>Name</th><th>Skills</th><th>A day</th><th>Can start</th><th></th></tr></thead><tbody>${rows}</tbody></table>`
      : `<p class="empty">Nobody is waiting to hear from you.</p>`}`;
  }

  /** Their best skills, and their spells. */
  private skillsOf(id: string, most = 5): string {
    const { skills, spells } = abilities(this.host.staff.who(id).kit);
    return [skills.slice(0, most).map((s) => `${s.name} ${s.level}`).join(", ") || "None to speak of", ...(spells.length ? [`casts ${spells.join(", ")}`] : [])].join("; ");
  }

  private noticesHtml(): string {
    const { people } = this.host;
    const rows = people.company.notices.map((n) => `<tr><td><b>${esc(upperFirst(innName(n.inn)))}</b>${barredAt(people, n.inn) ? `<small class="bad">Nobody will come while a wergild is owed there</small>` : ""}</td>
      <td>${plural(n.people, "more hand")}</td><td>${esc(skillsText(n.skills) || "Anyone")}</td><td>Up to ${coinText(n.pay)} a day</td><td>Until ${esc(dateText(n.until))}</td>
      <td>${button("down", n.inn, "Take down")}</td></tr>`).join("");
    return `<h3>Notices posted</h3>${rows ? `<table class="holdings plain"><tbody>${rows}</tbody></table>` : `<p class="empty">None.</p>`}`;
  }

  private newHtml(): string {
    const { people, hero } = this.host;
    const field = (set: string, options: string, v: string | number = "") => `<select data-set="notice_${set}" data-v="${v}">${options}</select>`;
    const asked = this.skills.map(([skill, level], i) => `<span class="ask">${field("skill", ASKED.filter((s) => s === skill || !this.skills.some(([x]) => x === s)).sort((a, b) => SKILLS[a].name.localeCompare(SKILLS[b].name))
      .map((s) => option(s, SKILLS[s].name, s === skill)).join(""), i)} <input type="number" min="1" max="${MOST}" data-set="notice_level" data-v="${i}" value="${level}" title="From this level"> or better
      <span class="moves"><a data-hire="drop" data-v="${i}" title="Don't ask for it">✕</a></span></span>`).join("");
    const cost = noticeCost(this.days);
    const chance = chanceOf(this.draft);
    const there = people.company.notices.some((n) => n.inn === this.inn);
    return `<h3>A new notice</h3><div class="notice">
      <div><span>At</span>${field("inn", this.inns.map((i) => option(i, upperFirst(innName(i)), i === this.inn)).join(""))} for
        ${field("people", Array.from({ length: N.people }, (_, i) => option(i + 1, plural(i + 1, "hand"), this.count === i + 1)).join(""))}</div>
      <div><span>Who can do</span>${asked || "anything at all"} ${this.skills.length < N.skills ? button("add", "", this.skills.length ? "And…" : "Ask for a skill…") : ""}</div>
      <div><span>For up to</span><input type="number" min="1" data-set="notice_pay" value="${this.pay}"> copper a day <small>Those who can do it ask about ${coinText(goingRate(this.inn, this.draft.skills))}. ${SOON.find(([c]) => chance >= c)![1]}.</small></div>
      <div><span>Up for</span>${field("days", N.days.map((d) => option(d, plural(d, "day"), d === this.days)).join(""))}
        <span class="go${hero.coins < cost ? " off" : ""}" data-hire="post" title="${there ? "In place of the one there. " : ""}From your purse">Post it for ${coinText(cost)}</span>${there ? ` <small>In place of the one that is up there now.</small>` : ""}</div></div>`;
  }

  private innHtml(inn: string): string {
    const { people, staff } = this.host;
    const rows = forHire(people, INNS[inn].keeper).filter((f) => !applying(people, f.id)).map(({ id, where }) => `<tr><td><b>${esc(personOf(id).name)}</b><small>${esc(personOf(id).title ?? "")}</small></td>
      <td>${esc(this.skillsOf(id))}</td><td>${coinsHtml(staff.terms(id).wage)}</td><td>${esc(upperFirst(where))}</td></tr>`).join("");
    return `<h3>For hire at ${esc(innName(inn))} <small>speak with them there</small></h3>${rows ? `<table class="holdings plain"><tbody>${rows}</tbody></table>` : `<p class="empty">Nobody just now.</p>`}`;
  }

  /** A field of the notice being written was changed. */
  set(el: HTMLInputElement | HTMLSelectElement): void {
    const what = el.dataset.set!.slice("notice_".length);
    const i = Number(el.dataset.v);
    const n = Math.floor(Number(el.value)) || 0;
    if (what === "inn") this.inn = el.value;
    else if (what === "people") this.count = n;
    else if (what === "days") this.days = n;
    else if (what === "pay") this.pay = Math.max(1, n);
    else if (what === "skill") this.skills[i][0] = el.value as SkillId;
    else if (what === "level") this.skills[i][1] = Math.max(1, Math.min(MOST, n));
  }

  click(what: string, v: string): void {
    const { people, hero, staff, rng } = this.host;
    if (what === "add") {
      this.skills.push([ASKED.find((s) => !this.skills.some(([x]) => x === s))!, 1]);
      return this.host.moved();
    }
    if (what === "drop") {
      this.skills.splice(Number(v), 1);
      return this.host.moved();
    }
    if (what === "post") {
      const cost = noticeCost(this.days);
      if (hero.coins < cost) return this.host.moved("Not enough money", false);
      hero.coins -= cost;
      people.company.enter(Math.floor(people.clock / 24), { building: this.host.here() }, { out: cost });
      post(people, rng, this.draft, this.days);
      return this.host.moved(`The notice is up at ${innName(this.inn)}`);
    }
    if (what === "down") {
      takeDown(people, v);
      return this.host.moved(`The notice at ${innName(v)} has come down`);
    }
    const [id, building] = v.split("/");
    const { name } = personOf(id);
    if (what === "refuse") {
      turnDown(people, id);
      return this.host.moved(`${name} has gone on their way`);
    }
    if (what === "take") {
      staff.hire(id, building);
      this.host.moved(staff.has(id) ? `${name} works from ${BUILDINGS[building].name} now` : `${name} could not be taken on`, staff.has(id));
    }
  }
}
