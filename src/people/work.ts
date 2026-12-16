// Townsfolk who would work for the player's company. Each one's file says what they can do and what they
// say to it (`work`, a WorkDef in party.ts); everything that is the same for all of them is here, and is
// put into their conversation as the people are gathered (index.ts): being asked, not being ready or not
// liking the player enough, signing on, working there, being met out at work, their pay, and being
// let go. What else they have to say stays in their own `hub`, which while they work for the player is
// "There was something else." Docs: docs/people.md, Townsfolk who work for you.
//
// Whoever their death-fee goes to (`kin`) gets an answer that pays it, and something to say about them
// while they are away.

import { BUILDINGS, COMPANY } from "../data/company";
import { TOWNS } from "../data/towns";
import type { Cond, Option, PersonDef, TalkNode } from "../talk";

/** An answer for each building of the player's with a bunk free: taking someone on to live there. */
export function bunkOptions(when: Cond, goto: string): Option[] {
  return Object.entries(BUILDINGS).map(([id, b]) => ({
    text: `There's a bunk for you at ${b.name}${b.town ? `, in ${TOWNS[b.town].name}` : ""}.`,
    if: { ...when, bunk: id }, do: { employ: id, opinion: 2 }, goto,
  }));
}

/** Opens someone's gear beside the player's bag: anyone in the party or the company has it, wherever they are met. */
export const SEE_GEAR: Option = { text: "Let's see to your gear and your bag.", do: { fit: true } };
/** The same, when they have said what is in the pack. */
export const SEE_PACK: Option = { text: "Let me see it.", do: { fit: true } };

/** Puts an answer in a hub, before the farewell. */
function offer(p: PersonDef, o: Option): void {
  const { hub } = p.talk.nodes;
  hub.options!.splice(Math.max(0, hub.options!.length - 1), 0, o);
}

function talkOfWork(p: PersonDef): void {
  const w = p.work!;
  const { say } = w;
  const { start, nodes } = p.talk;
  const willing: Cond = { ...w.ready, opinion: w.liking ?? COMPANY.liking, not: "left_unhappy" };
  const settled: Option[] = [{ text: "Carry on." }];
  const back: Option[] = [{ text: "Something else.", goto: "work" }, ...settled];
  const pay = (goto: string): Option => ({ text: "Here's what I owe you. ({owed})", if: { coins: 1, owed: true }, do: { pay: true }, goto });

  // After those who will not speak to the player at all.
  const at = start.findIndex((e) => e.if?.below === undefined);
  start.splice(at, 0,
    { if: { abroad: true }, goto: "abroad" },
    { if: { employed: true }, goto: "work" },
    { if: { flag: "unpaid", party: false }, goto: "work_debt" });
  nodes.hub.say = [{ if: { employed: true }, text: say.other }, ...(Array.isArray(nodes.hub.say) ? nodes.hub.say : [nodes.hub.say])];
  offer(p, { text: "I need hands for my company.", if: { employer: true, employed: false }, goto: "work_ask" });

  const more: Record<string, TalkNode> = {
    work_ask: {
      say: [
        { if: { flag: "left_unhappy" }, text: say.sore },
        ...(say.notYet ? [{ if: willing, text: say.ask }, { if: w.ready, text: say.cool }, say.notYet] : [{ if: willing, text: say.ask }, say.cool]),
      ],
      options: [...bunkOptions(willing, "work_taken"), { text: "Something else.", goto: "hub" }],
    },
    work_taken: { say: say.hired, options: [{ text: "I'll see you there." }] },
    work: {
      say: [{ if: { owed: true }, text: say.owed }, { if: { opinion: 40 }, text: say.glad }, say.home],
      options: [
        pay("work_paid"),
        SEE_GEAR,
        { text: "How do you find it here?", goto: "work_lot" },
        { text: "There was something else.", goto: "hub" },
        { text: "I've no more work for you. You can go home.", goto: "work_end" },
        ...settled,
      ],
    },
    work_lot: { say: [{ if: { below: 0 }, text: say.low }, say.lot], options: back },
    work_paid: { say: [{ if: { owed: true }, text: say.owed }, say.paid], options: back },
    work_end: {
      say: "Home, for good? You mean it?",
      options: [{ text: "I mean it. Go well.", do: { leave: true }, goto: "work_gone" }, { text: "No. Stay.", goto: "work" }],
    },
    work_gone: { say: say.gone },
    // Gone home unpaid.
    work_debt: { say: say.owed, options: [pay("work_square"), { text: "Not today.", do: { opinion: -2 } }] },
    work_square: { say: [{ if: { owed: true }, text: say.owed }, say.paid], options: [{ text: "Something else.", if: { owed: false }, goto: "hub" }, { text: "Farewell." }] },
    // Out at work.
    abroad: {
      say: say.out,
      options: [
        pay("abroad_paid"),
        SEE_GEAR,
        { text: "What have you got with you?", goto: "work_pack" },
        { text: "That's enough for today. Go home.", do: { recall: true }, goto: "work_recalled" },
        ...settled,
      ],
    },
    abroad_paid: { say: [{ if: { owed: true }, text: say.owed }, say.paid], options: [{ text: "Something else.", goto: "abroad" }, ...settled] },
    work_pack: { say: say.pack, options: [SEE_PACK, { text: "That's enough for today. Go home.", do: { recall: true }, goto: "work_recalled" }, ...settled] },
    work_recalled: { say: say.recalled },
  };
  for (const [id, node] of Object.entries(more)) {
    if (nodes[id]) throw new Error(`${p.name}: the node ${id} is for work (people/work.ts)`);
    nodes[id] = node;
  }
}

function talkOfKin(id: string, p: PersonDef, kin: PersonDef): void {
  const { family } = p.work!;
  const { nodes } = kin.talk;
  const back: Option[] = [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }];
  offer(kin, { text: `${p.name} works for me now.`, if: { hired: id }, goto: `kin_${id}` });
  nodes[`kin_${id}`] = { say: family.hired, options: back };
  // (A keeper of an inn has their own way of taking one.)
  if (!family.owed || Object.values(nodes).some((n) => n.options?.some((o) => o.do?.wergild))) return;
  nodes.hub.options!.unshift({ text: "About the wergild.", if: { wergild: true }, goto: "kin_wergild" });
  nodes.kin_wergild = { say: family.owed, options: [{ text: "Here, for {fallen}.", do: { wergild: true, opinion: 5 }, goto: "kin_wergild_paid" }, ...back] };
  nodes.kin_wergild_paid = { say: family.paid!, options: back };
}

/** Everyone, with work put into the conversations of those who would take it, and of their families (copies:
 *  what their files say is left as it was). */
export function offerWork(people: Record<string, PersonDef>): Record<string, PersonDef> {
  const out = { ...people };
  const workers = Object.keys(people).filter((id) => people[id].work);
  for (const id of new Set(workers.flatMap((w) => [w, people[w].work!.kin]))) {
    const { start, nodes } = people[id].talk;
    out[id] = { ...people[id], talk: { start: [...start], nodes: { ...nodes, hub: { ...nodes.hub, options: [...nodes.hub.options!] } } } };
  }
  for (const id of workers) {
    talkOfWork(out[id]);
    talkOfKin(id, out[id], out[out[id].work!.kin]);
  }
  return out;
}
