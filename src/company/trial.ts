// Development only: the same fight worked out many times (skirmish.ts) and fought a few times for
// real, side by side, to tune COMPANY.danger.hit by. `await game.company.trial({ people: ["sellsword",
// "sellsword"], foes: ["wolf", "wolf"] })` in the console, out of doors on open ground. The player lies
// down out of it meanwhile, and everything is as it was when it is over.

import type { NpcBrain } from "../ai";
import type { Character } from "../character";
import { COMPANY } from "../data/company";
import { DEFS } from "../data/creatures";
import type { CallingId, Rank } from "../data/hirelings";
import type { SheetKey } from "../defs";
import type { Vec2 } from "../iso";
import { personOf } from "../people";
import { Hero } from "../rpg";
import { makeStranger } from "../strangers";
import { People } from "../talk";
import { train } from "../hiring";
import { loadWork } from "../workdata";
import type { LedgerHost } from "./ledger";
import { type Ground, type Outcome, skirmish } from "./skirmish";

export interface Trial {
  people: CallingId[];
  rank?: Rank;
  foes: SheetKey[];
  worked?: number;
  real?: number;
  /** Healing potions in each one's bag. */
  potions?: number;
  /** What each keeps in their Equip squares, and the arrows they have. */
  ready?: string[];
  arrows?: string;
}

interface Body {
  c: Character;
  brain: NpcBrain;
  kit?: Hero;
}

/** The parts of the game it makes use of. */
export interface TrialGame {
  people: People;
  hero: Hero;
  player: Character;
  attackTarget: Character | null;
  npcs: Body[];
  rng: () => number;
  world: { index: { maps: object }; nearestClear(at: Vec2, r: number): Vec2 };
  living: { makeNpc(key: SheetKey, at: Vec2, variant?: string, who?: { id: string; def: ReturnType<typeof personOf> }): Body };
  toMember(n: Body): void;
  sheet(key: SheetKey): Promise<unknown>;
  update(dt: number): void;
}

const mean = (list: number[]) => Math.round((list.reduce((a, b) => a + b, 0) / Math.max(1, list.length)) * 100) / 100;

export async function trial(g: TrialGame, host: Pick<LedgerHost, "clip" | "run">, t: Trial): Promise<Record<string, unknown>> {
  const { people, rank = "able", foes, worked = 200, real = 5, potions = 0, ready = [], arrows } = t;
  const saved = JSON.stringify(g.people);
  const strangers = { ...g.people.strangers };
  const kits = { ...g.people.kits };
  const player = { hp: g.player.hp, pos: { ...g.player.pos } };
  const npcs = g.npcs;
  const ids = people.map((calling) => {
    const s = makeStranger(g.rng, { calling, rank, taken: Object.values(g.people.strangers) });
    g.people.strangers[s.id] = s;
    return s.id;
  });
  const kinds = [...new Set([...foes, ...ids.map((id) => g.people.strangers[id].kind)])];
  for (const k of kinds) await g.sheet(k);
  const def = (id: string) => personOf(id);
  // Their kits as they come, made anew for each fight.
  const kitOf = (id: string) => {
    const { companion } = def(id);
    const kit = new Hero();
    kit.worn = { ...companion!.worn };
    kit.bag = new Array(6).fill(null);
    if (potions) kit.add("healing_potion", potions);
    ready.forEach((item, i) => (kit.ready[i] = { id: item, qty: 1 }));
    if (arrows) kit.arrows[0] = { id: arrows, qty: 200 };
    return kit;
  };
  const fresh = () => ids.map((id) => {
    const kit = kitOf(id);
    train(kit, def(id).companion!);
    kit.me = kit.maxMe;
    return kit;
  });
  // The paces of creatures, from whatever map has them.
  const paces: Ground["paces"] = {};
  for (const map of Object.keys(g.world.index.maps)) {
    if (foes.every((k) => paces[k])) break;
    Object.assign(paces, (await loadWork(map)).data.paces);
  }
  const gap = Math.max(3, ...foes.map((k) => DEFS[k].aggroRadius * 1.1));
  const ground: Ground = { clip: host.clip, run: host.run, paces, gap };

  const ours = fresh();
  const full = ours.map((k) => k.maxHp);
  const lost = (hp: number[]) => mean(hp.map((h, i) => 1 - h / full[i]));
  const outs: Outcome[] = [];
  for (let i = 0; i < worked; i++) outs.push(skirmish(ours.map((kit, k) => ({ id: ids[k], kit, hp: kit.maxHp, stands: true })), foes.map((kind) => ({ kind, hp: DEFS[kind].maxHp })), false, ground, [], g.rng));
  const sums = {
    won: mean(outs.map((o) => +(o.end === "won"))), dead: mean(outs.map((o) => o.us.filter((u) => u.hp <= 0).length)),
    lost: mean(outs.map((o) => lost(o.us.map((u) => u.hp)))), secs: mean(outs.map((o) => o.secs)),
  };

  const fights: { won: number; dead: number; lost: number; secs: number }[] = [];
  for (let f = 0; f < real; f++) {
    g.npcs = [];
    g.player.alive = false;
    g.player.pos = { x: player.pos.x - 60, y: player.pos.y };
    const at = player.pos;
    const us = fresh().map((kit, i) => {
      g.people.kits[ids[i]] = kit;
      const n = g.living.makeNpc(g.people.strangers[ids[i]].kind, g.world.nearestClear({ x: at.x, y: at.y + (i - (ids.length - 1) / 2) * 1.2 }, 0.4), "base", { id: ids[i], def: def(ids[i]) });
      g.npcs.push(n);
      g.toMember(n);
      return n;
    });
    const them = foes.map((k, i) => {
      const n = g.living.makeNpc(k, g.world.nearestClear({ x: at.x + gap, y: at.y + (i - (foes.length - 1) / 2) * 1.2 }, 0.5));
      n.brain.provoke?.(us[i % us.length].c);
      g.npcs.push(n);
      return n;
    });
    let secs = 0;
    while (secs < 240 && us.some((n) => n.c.alive) && them.some((n) => n.c.alive)) {
      // Nobody stands and waits, as they would for the player: with no foe by them, they go for one.
      const idle = !us.some((n) => n.c.alive && (n.brain as { target?: Character | null }).target);
      g.attackTarget = idle ? them.find((n) => n.c.alive)!.c : g.attackTarget?.alive ? g.attackTarget : null;
      g.update(1 / 30);
      g.player.alive = false;
      secs += 1 / 30;
    }
    fights.push({ won: +!them.some((n) => n.c.alive), dead: us.filter((n) => !n.c.alive).length, lost: lost(us.map((n) => Math.max(0, n.c.hp))), secs });
    if (f % 2) await new Promise((r) => setTimeout(r));
  }
  const reals = { won: mean(fights.map((f) => f.won)), dead: mean(fights.map((f) => f.dead)), lost: mean(fights.map((f) => f.lost)), secs: mean(fights.map((f) => f.secs)) };

  g.people = People.from(JSON.parse(saved));
  g.people.strangers = strangers;
  Object.assign(g.people.kits, kits);
  g.npcs = npcs;
  g.attackTarget = null;
  g.player.alive = true;
  g.player.hp = player.hp;
  g.player.pos = player.pos;
  return { hit: COMPANY.danger.hit, worked: sums, real: reals, fights };
}
