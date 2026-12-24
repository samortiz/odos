// Whether being liked by someone does the player any good: better prices, wares kept for friends, work done
// for the company, company on the road, or a quest, a lesson, a recipe or a gift they keep for those they
// think well of. Only then do others say what that person would like as a gift (Talk.askable).

import type { Cond, Conversation, Effect, Flags, PersonDef } from "./talk";

/** What an answer may do that is worth having (beyond a change of opinion, or a tale told). */
const WORTH: (keyof Effect)[] = ["give", "xp", "heal", "quest", "join", "teach", "boost", "spell", "recipe", "lore", "foe", "chart",
  "employ", "lodge", "building"];

const list = (f: Flags | undefined): string[] => (f === undefined ? [] : Array.isArray(f) ? f : [f]);

/** Every answer and node of a conversation that gives something worth having and can be come to by someone
 *  they think this well of, sooner or later (all else that is asked of the player being done). */
function within(c: Conversation, opinion: number): Set<string> {
  const flags = new Set<string>();
  const holds = (x: Cond | undefined): boolean => !x
    || ((x.opinion === undefined || opinion >= x.opinion) && (x.below === undefined || opinion < x.below)
      && list(x.flag).every((f) => flags.has(f)) && (!x.any || x.any.some(holds)));
  const out = new Set<string>();
  const seen = new Set<string>();
  const gain = (key: string, e: Effect | undefined) => {
    if (!e) return;
    for (const f of list(e.set)) flags.add(f);
    if (WORTH.some((k) => e[k] !== undefined) || (e.coins ?? 0) > 0) out.add(key);
  };
  // Over and over, until nothing new is come to: a flag set in one place opens another.
  for (let before = -1; before !== seen.size + flags.size;) {
    before = seen.size + flags.size;
    const todo = c.start.filter((s) => holds(s.if)).map((s) => s.goto);
    const been = new Set<string>();
    while (todo.length) {
      const id = todo.pop()!;
      const node = c.nodes[id];
      if (!node || been.has(id)) continue;
      been.add(id);
      seen.add(id);
      gain(id, node.do);
      node.options?.forEach((o, i) => {
        if (!holds(o.if)) return;
        gain(`${id}/${i}`, o.do);
        if (o.goto) todo.push(o.goto);
      });
    }
  }
  return out;
}

const known = new WeakMap<Conversation, boolean>();

/** Does it do the player any good to be liked by this person? */
export function likingPays(def: PersonDef): boolean {
  if (def.shop || def.work || def.companion) return true;
  let pays = known.get(def.talk);
  if (pays === undefined) {
    const open = within(def.talk, def.opinion ?? 0);
    pays = [...within(def.talk, 100)].some((k) => !open.has(k))
      || Object.values(def.talk.nodes).some((n) => n.options?.some((o) => o.buy || o.sell));
    known.set(def.talk, pays);
  }
  return pays;
}
