// A run through the sewers under Aldermouth: down the grate, floor after floor, until the player climbs a well
// or dies. The floors themselves are made by sewers.ts (in the map workers); this keeps the run: what the
// grate and the wells ask, the way down past a boss, what is seen of the floor for the map, the record,
// and forgetting every floor as it is left. What is saved of it is People.sewer (talk.ts); the rest of a
// floor (the dead and hurt, chests, doors, things dropped) is kept with every other map's, by the floor's id.

import { BOSSES, DEPTH, FIXED, SEWERS } from "./data/sewers";
import { DEFS } from "./data/creatures";
import { ITEMS } from "./rpg";
import type { CompiledMap, Door } from "./mapdata";
import type { Game } from "./game";
import type { Prop } from "./props";
import { FloorSeen, type SewerState, type ShutDoor, drawFloor, floorCells, look } from "./sewermap";
import { type SewerKit, sewerId, sewerKit, sewerOf } from "./sewers";

/** The levels a run may start from: the first, and the one below every boss beaten. */
export function startLevels(s: SewerState): number[] {
  return [1, ...[...s.beaten].sort((a, b) => a - b).map((l) => l + 1)];
}

const newSeed = () => 1 + Math.floor(Math.random() * 999999);

export class SewerRun {
  /** The run the grate leads to next, chosen ahead so that its first floor can be made ahead. */
  private next = newSeed();
  private cells: { map: string; cells: Uint8Array } | null = null;
  private lookTimer = 0;
  private request: SewerKit | null = null;

  constructor(private readonly g: Game) {}

  /** The floor the player is on, if they are down there. */
  get floor(): CompiledMap["sewer"] {
    return this.g.world.here ? this.g.region.data.sewer : undefined;
  }

  /** What a map worker needs to make a floor, in place of a map file's text (fields.worker.ts). */
  text(id: string): string | null {
    const f = sewerOf(id);
    if (!f) return null;
    this.request ??= sewerKit(this.g.landscape.assets);
    return JSON.stringify({ sewer: { ...f, kit: this.request } });
  }

  /** Maps worth making ahead of a door being taken. */
  ahead(door: Door): string {
    return door.sewer === "grate" ? sewerId(this.next, 1) : door.to;
  }

  /** Why a way off a floor is shut, if it is: what guards it lives. */
  guarded(door: Door): boolean {
    if (!door.slain) return false;
    const map = this.g.region.data.id;
    const boss = this.g.npcs.find((n) => n.slot === door.slain && !n.who && n.region === map);
    return boss ? boss.c.alive : this.g.people.wild[map]?.[door.slain]?.dead === undefined;
  }

  /** The player is at one of the sewers' doors: asks, or goes. */
  take(door: Door): void {
    if (door.sewer === "down") {
      this.g.changeMap(door.to, null);
      return;
    }
    this.g.playerPath = null;
    if (door.sewer === "well") {
      this.g.ask.show("The well", `level ${this.floor!.level}`, "Leave the sewers? They will have changed when you come back.", [
        { text: "Climb up to Aldermouth.", do: () => this.climb() },
        { text: "Stay below." },
      ]);
      return;
    }
    const s = this.g.people.sewer;
    this.g.ask.show("The sewer grate", s.deepest ? `Deepest: level ${s.deepest}` : "", s.deepest
      ? "The bars lift on their hinge. Cold air comes up, and the sound of water that was not there last time."
      : "Iron bars over a black shaft. The rungs go down as far as you can see. They say it is never the same twice, and that there is no climbing back up the way you came.", [
      ...[1, ...startLevels(s).filter((l) => l > 1).slice(-7)].map((level) => ({
        text: level === 1 ? "Climb down." : `Go straight down to level ${level}.`,
        hint: level === 1 ? "level 1" : `below ${this.bossName(level - 1)}`, do: () => this.enter(level),
      })),
      { text: "Leave it shut." },
    ]);
  }

  private bossName(level: number): string {
    const b = BOSSES[level / DEPTH.boss - 1];
    return b ? DEFS[b.kind as keyof typeof DEFS].name.replace(/^The /, "the ") : `level ${level}'s guardian`;
  }

  /** Down the grate: a new run. */
  enter(level: number, seed = this.next): void {
    this.next = newSeed();
    this.g.changeMap(sewerId(seed, level), null);
  }

  /** Up the well, out by the grate: the run is over. */
  private climb(): void {
    const at = this.grateAt();
    this.g.changeMap(SEWERS.town, at && { x: at[0], y: at[1] }, () => this.g.note({ text: "You climb out by the grate", color: "#f3ead0" }));
  }

  private grateAt(): [number, number] | null {
    return this.g.world.index.places[SEWERS.town]?.links.find((l) => l.to === SEWERS.place)?.at ?? null;
  }

  /** A map has been loaded: any floor but this one is forgotten, and a new one written down. */
  arrived(id: string): void {
    const { people, chests } = this.g;
    const gone = (map: string) => map !== id && !!sewerOf(map);
    for (const kept of [people.wild, people.foraged, people.mined, this.g.propStates]) for (const map of Object.keys(kept)) if (gone(map)) delete kept[map];
    for (const [who, b] of Object.entries(people.bodies)) if (gone(b.map)) delete people.bodies[who];
    if (chests.forget(gone)) chests.save();
    const s = people.sewer;
    if (s.seen && s.seen.map !== id) delete s.seen;
    this.cells = null;
    const f = sewerOf(id);
    if (!f) return;
    s.seen ??= new FloorSeen(id, this.g.region.data.size);
    if (f.level > s.deepest) {
      s.deepest = f.level;
      if (f.level > 1) this.g.note({ text: `The deepest you have been: level ${f.level}`, color: "#ecd27a" });
    }
    this.lookTimer = 0;
  }

  private floorCells(): Uint8Array {
    const id = this.g.region.data.id;
    if (this.cells?.map !== id) this.cells = { map: id, cells: floorCells(this.g.region.data) };
    return this.cells!.cells;
  }

  /** The floor's doors that are shut, for what can be seen past them. */
  private shutDoors(): ShutDoor[] {
    return this.g.region.standing
      .filter((p) => p.id?.startsWith("sewer_door_") && p.state === "shut")
      .map((p) => ({ x: p.pos.x, y: p.pos.y, alongX: p.variant.yaw % 180 === 0 }));
  }

  update(dt: number): void {
    const f = this.floor;
    if (!f || (this.lookTimer -= dt) > 0) return;
    this.lookTimer = 0.25;
    const s = this.g.people.sewer;
    if (s.seen) look(s.seen, this.floorCells(), this.g.player.pos, this.shutDoors());
    if (!f.boss || s.beaten.includes(f.level) || !this.g.player.alive || this.g.people.wild[this.g.region.data.id]?.[f.boss]?.dead === undefined) return;
    s.beaten.push(f.level);
    this.g.people.save();
    this.g.note({ text: "The way down stands open", color: "#ecd27a", big: true });
    this.g.note({ text: `From now on you can start a run at level ${f.level + 1}, from the grate`, color: "#e8e0c8" });
  }

  /** A chest of a floor opened: what a quest wants from this level is in the first of them. */
  stock(prop: Prop): void {
    const f = this.floor;
    if (!f || prop.id !== "sewer_chest_1") return;
    for (const x of FIXED) {
      if (x.in !== "chest" || x.level !== f.level || !this.wanted(x)) continue;
      const items = this.g.chests.get(this.g.region.data.id, prop.id);
      if (items.some((st) => st?.id === x.item)) continue;
      const free = items.indexOf(null);
      items[free < 0 ? items.length - 1 : free] = { id: x.item, qty: 1 };
      this.g.chests.save();
    }
  }

  /** A stone read: what a quest wants of it goes in the bag. */
  read(prop: Prop): void {
    const f = this.floor;
    if (!f) return;
    for (const x of FIXED) {
      if (x.in !== "stone" || x.level !== f.level || prop.id !== `sewer_stone_${x.item}` || !this.wanted(x)) continue;
      if (this.g.hero.add(x.item, 1) < 1) this.g.note({ text: "Your bag is full", color: "#ff7a64" });
      else this.g.note({ text: `You take a ${ITEMS[x.item].name.toLowerCase()}`, color: "#ecd27a" });
      this.g.syncHero();
    }
  }

  private wanted(x: (typeof FIXED)[number]): boolean {
    const q = this.g.people.quests[x.quest];
    return q?.step === x.step && !q.dropped && !this.g.hero.count(x.item);
  }

  /** The book's map page, down here. */
  draw(canvas: HTMLCanvasElement): void {
    const seen = this.g.people.sewer.seen;
    if (seen) drawFloor(this.g, canvas, seen, this.floorCells());
  }

  /** Development: straight to a level, of a seed if given. */
  jump(level: number, seed = newSeed()): void {
    this.g.changeMap(sewerId(seed, level), null);
  }
}
