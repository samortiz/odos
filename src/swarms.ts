// Swarms (mapdata.ts, Swarm): a set number of creatures that were not there before, come out of the dark when
// the player sets them off by walking into a room, through a door, into water, or back the way they came:
// all at once, or one after another. The sewers' are placed by their generator (sewers.ts), a cave's by its map
// ([[swarm]]). Each comes once; what has come is remembered with the map's dead (People.wild).

import { DEFS } from "./data/creatures";
import type { SheetKey } from "./defs";
import type { Vec2 } from "./iso";
import type { Game } from "./game";
import type { Swarm } from "./mapdata";
import { sewerOf } from "./sewers";
import type { Pack } from "./ai";
import { RESPAWN_HOURS } from "./wilds";

/** The People.wild key under which a swarm that has come is remembered. */
const swarmKey = (id: string) => `swarm:${id}`;
/** How far off the player must go, metres past its reach, before coming back sets off a "back" swarm. */
const GONE = 9;
/** Seconds between those of a swarm that comes all at once. */
const TOGETHER = 0.25;
/** The water a "water" swarm is set off by, metres deep at the player's feet. */
const WET = 0.08;

interface Run {
  def: Swarm;
  /** Been by once, and gone off again: a "back" swarm is ready. */
  been: boolean;
  gone: boolean;
  /** Those still to come, once it is set off. */
  left: SheetKey[] | null;
  wait: number;
  next: number;
  pack: Pack;
}

export class Swarms {
  private map = "";
  private runs: Run[] = [];

  constructor(private readonly g: Game) {}

  /** The player is on a map (again): its swarms lie in wait, but those that have come. */
  arrived(): void {
    const { data } = this.g.region;
    this.map = data.id;
    const wild = this.g.people.wild[data.id];
    this.runs = (data.swarms ?? []).filter((def) => {
      if (def.until && this.g.people.settled(def.until)) return false;
      const came = wild?.[swarmKey(def.id)]?.dead;
      return came === undefined || (!sewerOf(data.id) && this.g.people.clock >= came + RESPAWN_HOURS);
    }).map((def) => ({
      def, been: false, gone: false, left: null, wait: 0, next: 0,
      pack: { goal: null, timer: 0, owner: null, prey: null, members: [], band: true },
    }));
  }

  update(dt: number): void {
    if (!this.runs.length || this.g.region.data.id !== this.map || !this.g.player.alive) return;
    for (const run of this.runs) {
      if (!run.left) {
        if (this.setOff(run)) this.start(run);
        continue;
      }
      run.wait -= dt;
      if (run.wait > 0) continue;
      // Its sheet may still be coming: it waits for it.
      if (!this.g.sheets[run.left[0]]) continue;
      this.bring(run, run.left.shift()!);
      run.wait = run.def.every ?? TOGETHER;
    }
    this.runs = this.runs.filter((r) => !r.left || r.left.length);
  }

  private setOff(run: Run): boolean {
    const p = this.g.player.pos;
    const { at, r, when } = run.def;
    const c = this.g.region.at({ x: at[0], y: at[1] });
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    if (when === "back") {
      if (d <= r) {
        if (run.gone) return true;
        run.been = true;
      } else if (run.been && d > r + GONE) run.gone = true;
      return false;
    }
    return d <= r && (when !== "water" || this.g.world.depthAt(p.x, p.y) > WET);
  }

  private start(run: Run): void {
    run.left = run.def.foes.flatMap((f) => Array.from({ length: f.count }, () => f.kind as SheetKey)).filter((k) => k in DEFS);
    (this.g.people.wild[this.map] ??= {})[swarmKey(run.def.id)] = { dead: this.g.people.clock };
    this.g.note({ text: run.def.say, color: "#ff8a6a", big: true });
  }

  private bring(run: Run, key: SheetKey): void {
    const from = run.def.from[run.next++ % run.def.from.length];
    const mouth: Vec2 = this.g.region.at({ x: from[0], y: from[1] });
    const at = this.g.world.nearestClear({ x: mouth.x + (this.g.rng() - 0.5) * 0.6, y: mouth.y + (this.g.rng() - 0.5) * 0.6 }, DEFS[key].radius);
    this.g.living.comeOut(key, at, run.pack);
  }
}
