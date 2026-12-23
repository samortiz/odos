// The player's work: foraging, cutting wood, butchering and skinning, fishing; what has been
// gathered and when it grows back. What each try gives is worked out in work.ts, which the
// company's people share. Game holds it as `trades`.

import { type Plan, formOf } from "./made";
import { makeSecs } from "./making";
import { CORPSE_SECS, Character } from "./character";
import { PIXELS_PER_METER, facingVector, worldToScreen, type Vec2 } from "./iso";
import { assetOf, opaqueAt, treeHitAt } from "./landscape";
import { type Prop, dress, setState, yawOffset } from "./props";
import { patchAt, Rocks, nightOf, rockAsset } from "./rocks";
import { ROCKS, ROCK_SITE, ROCK_STATES } from "./data/rocks";
import { Dust } from "./dust";
import { Region } from "./world";
import { type FishingSpot, HAUNT_WORD, LATE_LAND, strikeWindow, ITEMS, type SkillId, TREE_LOADS, castReach, fishLand, pickFish } from "./rpg";
import { WOOD } from "./data/plants";
import { type PlantDef, firstLevel, plantLoads } from "./forage";
import { CHOP_REACH, FISH_DEPTH, FORAGE_REACH, MINE_REACH, type Haul, biteSecs, butcher, chopSecs, cutWood, dressSecs, gather, gatherSecs, landFish, mineRock, mineSecs, regrowHours, skin } from "./work";
import { PLANTS } from "./data/plants";
import { hourOf } from "./daytime";
import { type Fish, type Game, PICKED, SMOKE_UP } from "./game";

/** How far round a fallen log's ground a click still picks it, metres (Trades.onLog). */
const LOG_PICK = 0.5;
/** How fast a fish taking the bait draws the float along the water, m/s. */
const FLOAT_DRIFT = 0.9;
/** Where the rod's tip is in the explorer's fish state: metres ahead of the feet and up. */
const ROD_TIP: [ahead: number, up: number] = [1.15, 2.0];
/** How close the player comes to a carcass to work it, metres (a plant or a tree: work.ts). */
const DRESS_REACH = 1.0;
/** A fish's shadow coming to the float: from how far (metres), how near its mouth hangs, and its
 *  opacity. Its kind's `ways` (rpg.ts) give its size, shape and how quickly it swims in. */
const FISH_SHADOW = { far: 2.6, near: 0.2, alpha: 0.2 };
/** How long of each frame goes to changing rocks after a slide, milliseconds. */
const SETTLE_MS = 3;
/** Seconds to take what a body gives by hand (a leech's bait: its def's `remains`). */
const REMAINS_TIME = 1.2;
const PULL_TIME = 0.8;
/** How far round a small plant's middle a click still takes it, in sprite pixels at zoom 1 (they
 *  are tiny). */
const PLANT_PICK = 7;
/** How far past its map's edge (metres) a small plant can still be under the pointer. */
const PLANT_REGION_PAD = 4;
/** A plant shorter than this on its sheet (pixels) is gathered kneeling; a tree standing. */
const LOW_PLANT = 160;
/** Seconds a carcass the player could still butcher or skin lies before it fades. */
const CARCASS_KEEP = 300;
/** A body that falls nearer a door point than this (metres) is moved out to it, so a click on
 *  it is not taken for the door's (DOOR_PICK in game.ts, and the doorway above). */
const CARCASS_DOOR_CLEAR = 2.4;
/**
 * A line in the water. It waits for a fish (the float rocks gently, job.t up to job.need),
 * then a fish nibbles (the float bounces: striking now is too soon and loses it), then it takes
 * the bait: the float goes under, or is drawn steadily sideways, and the player has
 * strikeWindow seconds to strike (a click on the water or Space). Too slow, and it is usually
 * gone. `t` counts seconds in the phase, `until` is when the phase ends.
 */
interface Cast {
  phase: "wait" | "nibble" | "take";
  t: number;
  until: number;
  /** When each bounce of a nibble starts, seconds into it. */
  bounces: number[];
  /** Whether the nibbling fish will take the bait, or lose interest. */
  takes: boolean;
  /** How it takes: under, or away along `dir` (world, unit). */
  how: "sink" | "drift";
  dir: Vec2;
  /** The way the coming fish's shadow swims in to the float from (world, unit), and, after one
   *  has swum off, the way it went and when (seconds into this wait). */
  from: Vec2;
  gone?: { dir: Vec2; t: number; fish: Fish };
  /** The fish coming to the bait (it decides how it bites, and its shadow). */
  fish: Fish;
}

/** A trade the player is at, or walking to: fishing at a spot in the water, cutting a tree,
 *  or butchering or skinning a carcass. `t` counts up to `need` seconds. */
export type Work = ({ kind: "fish"; spot: Vec2; cast?: Cast; at?: FishingSpot } | { kind: "chop"; prop: Prop } | { kind: "mine"; prop: Prop } | { kind: "dress"; body: Character; skill: "butchery" | "skinning" }
  | { kind: "remains"; body: Character }
  | { kind: "arrows"; body: Character }
  | { kind: "strip"; body: Character }
  | { kind: "loot"; body: Character }
  | { kind: "make"; prop: Prop; plan: Plan; again: boolean }
  | { kind: "forage"; prop: Prop; plant: PlantDef; small: boolean })
  & { t: number; need: number; swing: number };
/** What flies when the hammer comes down on hot metal, or the drawknife along a stave. */
const CHIPS = { smithing: ["#fff2b0", "#ffc04a", "#ff8a2a"], bowyery: ["#d8b888", "#b08a58", "#e8d0a4"] };

export class Trades {
  constructor(private readonly g: Game) {}

  /** Per region, what can be foraged, by prop index: small plants (decoration, baked into the
   *  ground like the rest, but left out of it while gathered: Terrain.hidden), and shrubs,
   *  trees and dead wood (shown in their "picked" state while picked over: showPicked). */
  private forageCache = new WeakMap<Region, { plants: Map<number, Prop>; bushes: Map<number, Prop> }>();
  /** Seconds until gathered plants are next checked for having grown back. */
  regrowTimer = 0;
  /** The trade the player is at (fishing, woodcutting, butchery, skinning), and one walked
   *  toward, begun on arrival. */
  work: Work | null = null;
  pendingWork: Work | null = null;
  /** Loads of wood left in each tree cut (by prop: a map placed again starts afresh). */
  treeLoads = new Map<Prop, number>();
  /** Gatherings left in each shrub or tree foraged (until it is picked over). */
  plantLoads = new Map<Prop, number>();
  /** Chips and dust in the air. */
  readonly dust = new Dust();
  private rockKinds: Rocks | null = null;
  private readonly rocksIn = new WeakMap<Region, Prop[]>();
  /** The last evening whose slides have been shown (regrow). */
  private slideNight = NaN;
  /** Rocks still to be changed after a slide, the last first (settle). */
  private sliding: { region: Region; prop: Prop }[] = [];
  /** Carcasses: the trades already worked on each, and how long it has lain. */
  carcasses = new Map<Character, { done: SkillId[]; age: number }>();
  /** A region's foragable props by index (see forageCache). */
  forageOf(region: Region): { plants: Map<number, Prop>; bushes: Map<number, Prop> } {
    let f = this.forageCache.get(region);
    if (!f) {
      const props = region.props;
      f = {
        plants: new Map(props.filter((p) => p.asset.meta.decor && PLANTS[p.asset.meta.name]).map((p) => [p.index!, p])),
        bushes: new Map(props.filter((p) => !p.asset.meta.decor && PLANTS[p.asset.meta.name]).map((p) => [p.index!, p])),
      };
      this.forageCache.set(region, f);
    }
    return f;
  }

  // ---------------------------------------------------------------- trades

  /**
   * The trade work a click at a canvas point would start: a carcass to butcher or skin, a
   * tree to cut, or water to fish. A string says why it cannot be done (no knife), and null
   * means there is no work there, or none the player knows (an untaught trade is ignored).
   */
  jobAt(cssX: number, cssY: number): Work | string | null {
    const h = this.g.hero;
    if (this.g.player.mount) return null;
    const fresh = { t: 0, need: 0, swing: 0 };
    const body = this.pickCarcass(cssX, cssY);
    // One of the party who died: their gear is the player's, and is taken off the body.
    if (body && this.g.fallenMember(body)) return { kind: "strip", body, ...fresh };
    // What a kill carries is taken first (Game.loot), then the arrows, then the carcass.
    if (body && this.g.loot.has(body)) return { kind: "loot", body, ...fresh };
    // The player's arrows in a body are pulled out first (then it is worked, if it can be).
    if (body && this.g.stuck.has(body)) return { kind: "arrows", body, ...fresh };
    if (body && body.def.remains) return this.g.picked.has(body) ? null : { kind: "remains", body, ...fresh };
    if (body) {
      const skill = this.dressSkills(body)[0];
      if (!skill) return null;
      return h.hasTool("knife") ? { kind: "dress", body, skill, ...fresh } : "You need a knife";
    }
    // A rock: a pickaxe in hand works it.
    const rock = this.level("mining") > 0 ? this.pickRock(cssX, cssY) : null;
    const spent = !!rock && this.strikesLeft(rock) <= 0;
    if (rock && h.weapon === "pick") return spent ? "Mined out" : { kind: "mine", prop: rock, ...fresh };
    // A tree, a shrub or a plant: an axe in hand cuts wood (the tree under the pointer, not
    // what grows at its foot); with no axe in hand, gather from it. Wood is never cut with an
    // axe left in the bag.
    const tree = this.pickTree(cssX, cssY);
    const plant = this.pickPlant(cssX, cssY);
    if (h.weapon === "axe" && this.level("woodcutting") > 0) {
      const wood = tree ?? (plant && WOOD[plant.asset.meta.name] ? plant : null);
      if (wood) return (this.treeLoads.get(wood) ?? TREE_LOADS) <= 0 ? "Cut out for now" : { kind: "chop", prop: wood, ...fresh };
    }
    const prop = plant && (!tree || plant.pos.x + plant.pos.y >= tree.pos.x + tree.pos.y) ? plant : tree;
    if (prop) {
      const def = PLANTS[prop.asset.meta.name];
      if (def) return this.forageJob(prop, def);
      if (!WOOD[prop.asset.meta.name] || this.level("woodcutting") < 1) return null;
      return h.hasTool("axe") ? "Take the axe in your hand to cut wood" : "You need an axe";
    }
    // (A spent one says nothing: a click there walks by it.)
    if (rock && !spent) return h.hasTool("pick") ? "Take the pickaxe in your hand" : "You need a pickaxe";
    const w = this.g.mouseToWorld(cssX, cssY);
    if (h.knows("fishing") && this.g.waterDepth(w) >= FISH_DEPTH) {
      if (this.g.sewers.floor) return "Nothing fit to eat swims down here";
      if (!h.hasTool("rod")) return h.count("fishing_rod") ? "Hold the fishing rod in your hand" : "You need a fishing rod";
      const stand = this.g.world.nearestClear(w, this.g.player.radius);
      if (Math.hypot(stand.x - w.x, stand.y - w.y) > castReach(h.skill("fishing"))) return "Too far out to cast";
      return { kind: "fish", spot: w, ...fresh };
    }
    return null;
  }

  /** A dead creature under the pointer that gives meat or a hide, carries loot, or has
   *  something to take by hand (`remains`). */
  private pickCarcass(cssX: number, cssY: number): Character | null {
    const mx = cssX * this.g.dpr;
    const my = cssY * this.g.dpr;
    const cam = this.g.camScreen();
    const s = this.g.scale;
    let best: Character | null = null;
    for (const n of this.g.npcs) {
      const c = n.c;
      if (c.alive || !(c.def.carcass || (c.def.remains && !this.g.picked.has(c)) || this.g.stuck.has(c) || this.g.loot.has(c) || this.g.fallenMember(c)) || c.opacity < 0.5) continue;
      // A body lies flat: its box is wide and low around the feet.
      const p = this.g.toCanvas(c.pos.x, c.pos.y, cam);
      const hw = Math.max(c.def.pickBox[0], c.def.pickBox[1] * 0.6) * s;
      if (mx < p.x - hw || mx > p.x + hw || my < p.y - c.def.pickBox[1] * 0.5 * s || my > p.y + 10 * s) continue;
      if (!best || c.pos.x + c.pos.y > best.pos.x + best.pos.y) best = c;
    }
    return best;
  }

  /** Foraging a plant, or why it can't be done now. */
  private forageJob(prop: Prop, plant: PlantDef): Work | string {
    const small = !!prop.asset.meta.decor;
    if (this.regrowing(prop)) return "Picked over for now";
    if (this.level("foraging") < firstLevel(plant)) return "You don't know what to take from it";
    const stand = this.g.world.nearestClear(prop.pos, this.g.player.radius);
    if (Math.hypot(stand.x - prop.pos.x, stand.y - prop.pos.y) > FORAGE_REACH + (prop.asset.meta.collision_radius ?? 0)) return "Out of reach";
    return { kind: "forage", prop, plant, small, t: 0, need: 0, swing: 0 };
  }

  /** Has a plant been gathered, and not yet grown back (or borne again)? */
  regrowing(prop: Prop): boolean {
    return (this.g.people.foraged[prop.region ?? this.g.region.data.id]?.[prop.index!] ?? 0) > this.g.people.clock;
  }

  /** Marks a plant gathered until it grows back, `hours` from now. A small one leaves the
   *  ground until then. */
  private pickedOver(prop: Prop, hours: number): void {
    (this.g.people.foraged[prop.region ?? this.g.region.data.id] ??= {})[prop.index!] = this.g.people.clock + hours;
    if (prop.asset.meta.decor) this.g.terrain.refresh(prop);
    else this.showPicked(prop, true);
  }

  /** A shrub, tree or log shown picked over (its "picked" state, built in the landscape
   *  pipeline: berries gone, bark blazed, fungi cut away) or grown again. Its shadow in the
   *  ground follows. */
  private showPicked(prop: Prop, picked: boolean): void {
    const m = prop.asset.meta;
    const state = picked ? PICKED : m.default_state;
    if (!state || !m.states?.[state] || prop.state === state) return;
    const before = prop.variant;
    setState(this.g.regionOfProp(prop), prop, state);
    this.g.terrain.refresh(prop, before);
  }

  /** A plant someone else has gathered (one of the company's) goes from the ground, or stands
   *  picked over, if its map is placed. */
  gone(map: string, index: number): void {
    const region = this.g.regionById(map);
    if (!region) return;
    const { plants, bushes } = this.forageOf(region);
    const prop = plants.get(index);
    if (prop) this.g.terrain.refresh(prop);
    const bush = bushes.get(index);
    if (bush) this.showPicked(bush, true);
  }

  /** Plants on the placed maps that have grown back come back into the ground. */
  regrow(): void {
    const clock = this.g.ledger.settled(this.g.people.clock);
    this.g.people.fished.tidy(clock);
    this.slides();
    for (const region of this.g.world.regions) {
      const picked = this.g.people.foraged[region.id];
      if (!picked) continue;
      const { plants, bushes } = this.forageOf(region);
      for (const [k, until] of Object.entries(picked)) {
        if (until > clock) continue;
        delete picked[+k];
        const prop = plants.get(+k);
        if (prop) this.g.terrain.refresh(prop);
        const bush = bushes.get(+k);
        if (bush) this.showPicked(bush, false);
      }
    }
  }

  /**
   * A plant under the pointer that can be foraged: a shrub (on its opaque pixels) or a tree (on
   * its trunk: a click on the crown passes through to what is behind, landscape.ts), or a
   * small plant in the ground (near its middle: they are tiny, so a little way round counts too,
   * and the nearest to the pointer wins). The front-most of the two.
   */
  /** Is a ground point on a prop lying along the ground (a fallen log or trunk: one with a
   *  collision box, not a building), or within LOG_PICK of it? A log seen from above is a thin
   *  sliver of pixels, so its whole length on the ground answers a click. */
  private onLog(prop: Prop, at: Vec2): boolean {
    const box = prop.asset.meta.collision_box;
    if (!box || prop.asset.meta.structure) return false;
    const u = yawOffset(1, 0, prop.variant.yaw);
    const v = yawOffset(0, 1, prop.variant.yaw);
    const dx = at.x - prop.pos.x;
    const dy = at.y - prop.pos.y;
    return Math.abs(dx * u.x + dy * u.y) <= box[0] / 2 + LOG_PICK && Math.abs(dx * v.x + dy * v.y) <= box[1] / 2 + LOG_PICK;
  }

  private pickPlant(cssX: number, cssY: number): Prop | null {
    const { x: sx, y: sy } = this.g.cursorScreen(cssX, cssY);
    const ground = this.g.mouseToWorld(cssX, cssY);
    let large: Prop | null = null;
    for (const prop of this.g.screenProps()) {
      if (!PLANTS[prop.asset.meta.name]) continue;
      const at = worldToScreen(prop.pos.x, prop.pos.y);
      if (!treeHitAt(prop.asset, prop.variant, sx - at.x, sy - at.y) && !this.onLog(prop, ground)) continue;
      if (!large || prop.pos.x + prop.pos.y > large.pos.x + large.pos.y) large = prop;
    }
    // In zoom-1 pixels: a few screen pixels round it, whatever the zoom.
    const pad = PLANT_PICK * 0.5 + (PLANT_PICK * 0.5) / this.g.scale;
    let small: Prop | null = null;
    let near = Infinity;
    for (const region of this.g.world.regions) {
      // (Only the maps the pointer is on or beside: a small plant is drawn about where it grows.)
      const b = region.box;
      if (ground.x < b.x0 - PLANT_REGION_PAD || ground.y < b.y0 - PLANT_REGION_PAD || ground.x > b.x1 + PLANT_REGION_PAD || ground.y > b.y1 + PLANT_REGION_PAD) continue;
      for (const prop of this.forageOf(region).plants.values()) {
        const v = prop.variant;
        const at = worldToScreen(prop.pos.x, prop.pos.y);
        const dx = Math.abs(sx - (at.x - v.anchor[0] + v.w / 2));
        const dy = Math.abs(sy - (at.y - v.anchor[1] + v.h / 2));
        if (dx > v.w / 2 + pad || dy > v.h / 2 + pad || this.regrowing(prop)) continue;
        const d = Math.hypot(dx, dy);
        if (d < near) {
          near = d;
          small = prop;
        }
      }
    }
    if (!small || !large) return small ?? large;
    return small.pos.x + small.pos.y >= large.pos.x + large.pos.y ? small : large;
  }

  /** A tree (by its trunk) or fallen trunk under the pointer that can be cut for wood. */
  private pickTree(cssX: number, cssY: number): Prop | null {
    const { x: sx, y: sy } = this.g.cursorScreen(cssX, cssY);
    const ground = this.g.mouseToWorld(cssX, cssY);
    let best: Prop | null = null;
    for (const prop of this.g.screenProps()) {
      if (!WOOD[prop.asset.meta.name]) continue;
      const at = worldToScreen(prop.pos.x, prop.pos.y);
      if (!treeHitAt(prop.asset, prop.variant, sx - at.x, sy - at.y) && !this.onLog(prop, ground)) continue;
      if (!best || prop.pos.x + prop.pos.y > best.pos.x + best.pos.y) best = prop;
    }
    return best;
  }

  // ---------------------------------------------------------------- rocks

  /** The rocks of this game (its seed). */
  get rocks(): Rocks {
    const seed = this.g.people.rockSeed;
    if (this.rockKinds?.seed !== seed) this.rockKinds = new Rocks(seed);
    return this.rockKinds!;
  }

  /** Turns a boulder a map has placed into the rock that stands there now, mined out if it has been
   *  since the last slide. (One with an id is part of the map's story, and stays as it is.) */
  dressRock(region: Region, prop: Prop): void {
    if (!prop.rock && (prop.asset.id !== ROCK_SITE || prop.id)) return;
    const rock = this.rocks.at(region.id, prop.index!, prop.pos.x, prop.pos.y, this.g.people.clock);
    const asset = assetOf(this.g.landscape, rockAsset(rock.kind, !!region.data.interior));
    if (!asset) return;
    const mined = this.g.people.mined[region.id];
    if (mined?.[prop.index!] && mined[prop.index!][1] !== rock.night) delete mined[prop.index!];
    prop.rock = rock;
    dress(region, prop, asset, this.strikesLeft(prop) > 0 ? ROCK_STATES.fresh : ROCK_STATES.mined);
  }

  rocksOf(region: Region): Prop[] {
    let list = this.rocksIn.get(region);
    if (!list) this.rocksIn.set(region, (list = region.props.filter((p) => p.rock)));
    return list;
  }

  strikesLeft(prop: Prop): number {
    const m = this.g.people.mined[prop.region ?? this.g.region.id]?.[prop.index!];
    return m ? m[0] : prop.rock!.strikes;
  }

  /** The rock under the pointer, the front-most. */
  pickRock(cssX: number, cssY: number): Prop | null {
    const { x: sx, y: sy } = this.g.cursorScreen(cssX, cssY);
    let best: Prop | null = null;
    for (const prop of this.g.screenProps()) {
      if (!prop.rock) continue;
      const at = worldToScreen(prop.pos.x, prop.pos.y);
      if (!opaqueAt(prop.asset, prop.variant, sx - at.x, sy - at.y)) continue;
      if (!best || prop.pos.x + prop.pos.y > best.pos.x + best.pos.y) best = prop;
    }
    return best;
  }

  /** The colours of a rock's broken stone, for its chips and dust. */
  private stoneColours(prop: Prop): string[] {
    const role = ROCKS[prop.rock!.kind].paint.scar ?? prop.asset.meta.materials?.scar ?? "";
    const ramp = this.g.landscape.ground?.ramps[role];
    return ramp ? ramp.slice(1).map(([r, g, b]) => `rgb(${r},${g},${b})`) : ["#b8b4a8", "#d6d2c6"];
  }

  /** The pick comes down on the rock (its swing's hit frame), or the hammer on the anvil: chips or sparks fly. */
  struck(): void {
    if (this.work?.kind === "mine") this.dust.chips(this.work.prop.pos, this.g.player.pos, this.stoneColours(this.work.prop));
    if (this.work?.kind === "make") this.dust.chips(this.work.prop.pos, this.g.player.pos, CHIPS[formOf(this.work.plan.form)!.craft]);
  }

  /** One strike's worth from a rock. True while there is more in it, and room for it. */
  private mine(prop: Prop): boolean {
    const rock = prop.rock!;
    const haul = mineRock(rock, this.level("mining"), this.g.rng);
    let room = true;
    if (haul.goods.length) {
      const [[id]] = haul.goods;
      const had = this.g.hero.count(id);
      room = this.takeHaul(haul, `Mining: ${ROCKS[rock.kind].name}`);
      // Nothing would go in the bag: the rock is left as it was.
      if (this.g.hero.count(id) === had) return false;
    } else this.g.floaters.push({ pos: { ...this.g.player.pos }, text: "Only stone", color: "#c9b994", t: 0, big: false });
    this.learn("mining", haul.xp);
    const left = this.strikesLeft(prop) - 1;
    (this.g.people.mined[prop.region ?? this.g.region.id] ??= {})[prop.index!] = [left, rock.night];
    if (left > 0) return room;
    const before = prop.variant;
    setState(this.g.regionOfProp(prop), prop, ROCK_STATES.mined);
    this.g.terrain.refresh(prop, before);
    this.g.note({ text: "Mined out", color: "#c9b994" });
    return false;
  }

  /** The patch of ground the player is on slides now (development only: Shift+F2). */
  forceSlide(): void {
    const { pos } = this.g.player;
    this.rocks.force(patchAt(this.g.region.id, pos.x, pos.y), this.g.people.clock);
    this.slideNight = NaN;
  }

  /** The evening's landslides, once each: every rock in a patch that slid is to be changed (`settle`). */
  private slides(): void {
    const night = nightOf(this.g.people.clock);
    if (night === this.slideNight) return;
    this.slideNight = night;
    this.sliding = [];
    for (const region of this.g.world.regions) {
      for (const prop of this.rocksOf(region)) {
        const now = this.rocks.at(region.id, prop.index!, prop.pos.x, prop.pos.y, this.g.people.clock);
        if (now.night !== prop.rock!.night) this.sliding.push({ region, prop });
      }
    }
    // Those the player can see go first.
    const seen = new Set(this.g.screenProps());
    this.sliding.sort((a, b) => Number(seen.has(a.prop)) - Number(seen.has(b.prop)));
  }

  /** Changes the rocks of the patches that slid, for a moment of each frame until all are done: new
   *  ones in the places of the old, in a cloud of dust where the player can see it. */
  settle(): void {
    if (!this.sliding.length) return;
    const until = performance.now() + SETTLE_MS;
    const seen = new Set(this.g.screenProps());
    while (this.sliding.length && performance.now() < until) {
      const { region, prop } = this.sliding.pop()!;
      if (!this.g.world.regions.includes(region)) continue;
      if (this.work?.kind === "mine" && this.work.prop === prop) this.stopWork();
      const before = prop.variant;
      this.dressRock(region, prop);
      this.g.terrain.refresh(prop, before);
      if (seen.has(prop)) this.dust.cloud(prop.pos, this.stoneColours(prop));
    }
  }

  /** The trades the player could still work on a carcass, butchery first. */
  private dressSkills(c: Character): ("butchery" | "skinning")[] {
    const k = c.def.carcass;
    const done = this.carcasses.get(c)?.done ?? [];
    const out: ("butchery" | "skinning")[] = [];
    if (k?.meat && this.level("butchery") > 0 && !done.includes("butchery")) out.push("butchery");
    if (k?.hide && this.level("skinning") > 0 && !done.includes("skinning")) out.push("skinning");
    return out;
  }

  /** Is a plant gathered from on one's knees? */
  isLow(p: Prop): boolean {
    return p.variant.h < LOW_PLANT;
  }

  /** A carcass is somebody else's: there is nothing left on it for the player. */
  taken(c: Character): void {
    this.carcasses.set(c, { done: ["butchery", "skinning"], age: 0 });
  }

  /** Carcasses the player could still work lie on (up to CARCASS_KEEP seconds) instead of
   *  fading away. */
  keepCarcasses(dt: number): void {
    for (const n of this.g.npcs) {
      const c = n.c;
      if (c.alive || !(c.def.carcass || this.g.stuck.has(c) || this.g.loot.has(c))) continue;
      let k = this.carcasses.get(c);
      if (!k) {
        this.carcasses.set(c, (k = { done: [], age: 0 }));
        this.clearOfDoors(c);
      }
      k.age += dt;
      const working = !!this.work && "body" in this.work && this.work.body === c;
      if (working || (k.age < CARCASS_KEEP && (this.dressSkills(c).length || this.g.stuck.has(c) || this.g.loot.has(c)))) c.deadTime = Math.min(c.deadTime, 9);
    }
    for (const c of this.carcasses.keys()) if (c.alive || !this.g.characters.includes(c)) this.carcasses.delete(c);
    // Loot on a body gone from the map (faded, or left behind) is lost with it.
    for (const c of this.g.loot.keys()) if (c.alive || !this.g.characters.includes(c)) this.g.loot.delete(c);
    // Arrows in a body gone from the map (faded, or left) are lost with it.
    for (const c of this.g.stuck.keys()) if (!this.g.characters.includes(c)) this.g.stuck.delete(c);
  }

  /** A body fallen on a doorstep would be under the door's click (which goes through the
   *  door, not to the body): it is moved out from the door, along its outward line, until it
   *  lies CARCASS_DOOR_CLEAR from the door point. */
  clearOfDoors(c: Character): void {
    for (const r of this.g.world.regions) {
      for (const d of r.doors) {
        const dx = c.pos.x - d.x;
        const dy = c.pos.y - d.y;
        if (Math.hypot(dx, dy) >= CARCASS_DOOR_CLEAR) continue;
        // Outward: away from the building (opposite the way that walks in), and away from the
        // door point if the body lies to one side of it.
        let ox = -d.inX + dx * 0.5;
        let oy = -d.inY + dy * 0.5;
        const len = Math.hypot(ox, oy) || 1;
        ox /= len;
        oy /= len;
        const want = { x: d.x + ox * CARCASS_DOOR_CLEAR, y: d.y + oy * CARCASS_DOOR_CLEAR };
        c.pos = this.g.world.nearestClear(want, c.def.radius);
        return;
      }
    }
  }

  /** The skill a trade is worked at: the player's own, or that of a member of the party by them
   *  who is better at it and lends a hand (even at a trade the player was never taught). The
   *  tool is the player's. Fishing is the player's alone. */
  private level(skill: SkillId): number {
    return this.g.helper(skill)?.kit!.skill(skill) ?? this.g.hero.skill(skill);
  }

  /** Practice at a trade, for the player and for whoever lent a hand. */
  learn(skill: SkillId, amount: number): void {
    const helper = this.g.helper(skill);
    this.g.practise(skill, amount);
    if (helper) this.g.memberPractise(helper, skill, amount);
  }

  /** Where the player walks to do a job. */
  workStand(job: Work): Vec2 {
    const r = this.g.player.radius;
    if (job.kind === "fish") return this.g.world.nearestClear(job.spot, r);
    if (job.kind === "chop" || job.kind === "mine" || job.kind === "forage" || job.kind === "make") return this.g.world.nearestClear(job.prop.pos, r);
    return { ...job.body.pos };
  }

  inReach(job: Work): boolean {
    const p = this.g.player.pos;
    const at = this.workAt(job);
    const reach = job.kind === "fish" ? castReach(this.g.hero.skill("fishing")) : job.kind === "chop" ? CHOP_REACH + (job.prop.asset.meta.collision_radius ?? 0)
      : job.kind === "make" ? Infinity  // started from its window, which opens within reach
      : job.kind === "mine" ? MINE_REACH + (job.prop.asset.meta.collision_radius ?? 0)
      : job.kind === "forage" ? FORAGE_REACH + (job.prop.asset.meta.collision_radius ?? 0) + 0.15 : DRESS_REACH;
    return Math.hypot(at.x - p.x, at.y - p.y) <= reach;
  }

  /** Where a job is worked: the water, the tree or plant, the carcass. */
  private workAt(job: Work): Vec2 {
    return job.kind === "fish" ? job.spot : "body" in job ? job.body.pos : job.prop.pos;
  }

  /** Starts a job. `again` for a line cast again by itself (after a catch or a lost fish),
   *  which does not say again which water it is in. */
  startWork(job: Work, again = false): void {
    const p = this.g.player;
    const h = this.g.hero;
    const at = this.workAt(job);
    p.face({ x: at.x - p.pos.x, y: at.y - p.pos.y });
    // A weapon is put away for the work, except an axe in hand for a tree, or a pickaxe for a rock.
    if (p.armed && !(job.kind === "chop" && h.weapon === "axe") && job.kind !== "mine" && job.kind !== "make") p.toggleWeapon();
    if (job.kind === "fish") {
      // Say which water, and what the spot is like, when the player casts: what bites depends
      // on them. A line cast again by itself says nothing.
      const w = this.g.world.watersAt(job.spot.x, job.spot.y);
      if (w && !again) this.g.note({ text: `Fishing ${w.name}`, color: "#9fc8d8" });
      if (w) this.g.people.journal.fished(w.name, w.kind, this.g.placeOf(job.spot));
      job.at = this.fishingSpot(job.spot) ?? undefined;
      if (job.at && !again) this.saySpot(job.at);
      job.need = biteSecs(h.skill("fishing"), job.at ?? null, this.g.rng);
      job.cast = { phase: "wait", t: 0, until: job.need, bounces: [], takes: true, how: "sink", dir: { x: 1, y: 0 }, from: this.fishFrom(job.spot), fish: this.comingFish(job.spot) };
      // Fished out: the line can go in, but nothing comes to it (until the fish are back).
      if (this.fishLeft(job.spot) < 0.5) {
        job.cast.until = Infinity;
        if (!again) this.g.note({ text: "Fished out here: nothing will bite", color: "#c9b994" });
      }
    } else if (job.kind === "chop") job.need = chopSecs(this.level("woodcutting"));
    else if (job.kind === "mine") job.need = mineSecs(this.level("mining"));
    else if (job.kind === "make") job.need = makeSecs(job.plan, h.skill(formOf(job.plan.form)!.craft));
    else if (job.kind === "forage") job.need = gatherSecs(job.small, this.level("foraging"));
    else if (job.kind === "remains" || job.kind === "strip") job.need = REMAINS_TIME;
    else if (job.kind === "arrows" || job.kind === "loot") job.need = PULL_TIME;
    else job.need = dressSecs(job.skill, this.level(job.skill));
    job.t = 0;
    job.swing = 0;
    this.work = job;
  }

  stopWork(): void {
    this.work = null;
    // Up from kneeling, or the rod put away.
    const p = this.g.player;
    if (p.anim.state === "fish" || p.anim.state === "kneel") p.anim.send("stop");
  }

  updateWork(dt: number): void {
    const job = this.work!;
    const p = this.g.player;
    job.t += dt;
    // Fishing stands with the rod out; butchering and skinning kneel to the carcass (once the
    // weapon is away, as these start from standing).
    // Gathering from anything low (a flower, a bush, a log) kneels too; from a tree, stands.
    const low = job.kind === "forage" && this.isLow(job.prop);
    const pose = job.kind === "fish" ? "fish" : "body" in job || low ? "kneel" : null;
    if (pose && p.anim.state !== pose && p.anim.accepts(pose)) p.anim.send(pose);
    if (job.kind === "chop") {
      if (!this.g.regionOfProp(job.prop).standing.includes(job.prop)) return this.stopWork();
      // With the axe in hand, swing it at the trunk now and then.
      if (this.g.hero.weapon === "axe" && (job.swing -= dt) <= 0 && !p.isAttacking) {
        p.tryAttack({ x: job.prop.pos.x - p.pos.x, y: job.prop.pos.y - p.pos.y });
        job.swing = 1.2;
      }
    }
    if (job.kind === "mine") {
      if (this.g.hero.weapon !== "pick" || !this.g.regionOfProp(job.prop).standing.includes(job.prop)) return this.stopWork();
      if ((job.swing -= dt) <= 0 && !p.isAttacking) {
        p.tryAttack({ x: job.prop.pos.x - p.pos.x, y: job.prop.pos.y - p.pos.y });
        job.swing = 1.4;
      }
    }
    if (job.kind === "make") {
      if (!this.g.canMake(job)) return this.stopWork();
      if ((job.swing -= dt) <= 0 && !p.isAttacking) {
        p.tryAttack({ x: job.prop.pos.x - p.pos.x, y: job.prop.pos.y - p.pos.y });
        job.swing = 1.2;
      }
    }
    if (("body" in job) && !this.g.characters.includes(job.body)) return this.stopWork();
    if (job.kind === "forage" && this.regrowing(job.prop)) return this.stopWork();
    if (job.kind === "fish") return this.updateCast(job, dt);
    if (job.t < job.need) return;
    if (job.kind === "forage") {
      // One gathering per click: click again for more while the plant has any.
      this.gather(job);
      this.stopWork();
    } else if (job.kind === "chop") {
      const left = (this.treeLoads.get(job.prop) ?? TREE_LOADS) - 1;
      this.treeLoads.set(job.prop, left);
      const ok = this.cutWood(job.prop);
      if (ok && left > 0) this.startWork({ ...job });
      else {
        if (ok) this.g.note({ text: "Cut out for now", color: "#c9b994" });
        this.stopWork();
      }
    } else if (job.kind === "mine") {
      // On to the next strike, keeping the swing's beat.
      const swing = job.swing;
      if (this.mine(job.prop)) {
        this.startWork({ ...job });
        this.work!.swing = swing;
      } else this.stopWork();
    } else if (job.kind === "make") {
      // Made, or spoiled: on to the next, or back to the window with what came of it.
      const swing = job.swing;
      if (this.g.finishMaking(job)) {
        this.startWork({ ...job });
        this.work!.swing = swing;
      }
    } else if (job.kind === "loot") {
      // Searched: then on to the arrows in it, or its butchery or skinning, or its remains.
      this.g.takeLoot(job.body);
      if (this.g.loot.has(job.body)) return this.stopWork();  // the bag is full
      const skill = this.dressSkills(job.body)[0];
      const fresh = { body: job.body, t: 0, need: 0, swing: 0 };
      if (this.g.stuck.has(job.body)) this.startWork({ kind: "arrows", ...fresh });
      else if (skill && this.g.hero.hasTool("knife")) this.startWork({ kind: "dress", skill, ...fresh });
      else if (job.body.def.remains && !this.g.picked.has(job.body)) this.startWork({ kind: "remains", ...fresh });
      else this.stopWork();
    } else if (job.kind === "arrows") {
      // Pulled out, as many as the bag takes; then on to its butchery or skinning, if any.
      const st = this.g.stuck.get(job.body) ?? {};
      for (const [id, n] of Object.entries(st)) {
        const got = this.g.hero.add(id, n);
        if (got) this.g.note({ text: `${got > 1 ? `${got} ` : ""}${ITEMS[id].name}`, color: "#ecd27a" });
        if (got < n) st[id] = n - got;
        else delete st[id];
      }
      if (Object.keys(st).length) this.g.note({ text: "Bag is full", color: "#ff7a64" });
      else this.g.stuck.delete(job.body);
      this.g.syncHero();
      const skill = this.dressSkills(job.body)[0];
      if (!this.g.stuck.has(job.body) && skill && this.g.hero.hasTool("knife")) this.startWork({ kind: "dress", body: job.body, skill, t: 0, need: 0, swing: 0 });
      else if (!this.g.stuck.has(job.body) && job.body.def.remains && !this.g.picked.has(job.body)) this.startWork({ kind: "remains", body: job.body, t: 0, need: 0, swing: 0 });
      else this.stopWork();
    } else if (job.kind === "strip") {
      const id = this.g.fallenMember(job.body);
      if (id) this.g.party.strip(id);
      this.stopWork();
    } else if (job.kind === "remains") {
      const r = job.body.def.remains!;
      if (this.g.take(r.item, r.qty ?? 1, `Gathered: ${job.body.def.name}`)) {
        // Nothing is left of it: the body fades out over a moment.
        this.g.picked.add(job.body);
        job.body.deadTime = Math.max(job.body.deadTime, CORPSE_SECS - 0.5);
      }
      this.stopWork();
    } else {
      this.carcasses.get(job.body)?.done.push(job.skill);
      const ok = job.skill === "butchery" ? this.butcher(job.body) : this.skin(job.body);
      const next = this.dressSkills(job.body)[0];
      if (ok && next) this.startWork({ ...job, skill: next });
      else this.stopWork();
    }
  }

  /** The cast's phases: waiting, a nibble, the take (see Cast). */
  private updateCast(job: Work & { kind: "fish" }, dt: number): void {
    const c = job.cast!;
    c.t += dt;
    // A line in fished-out water waits on; once the fish are back, one comes in the usual time.
    if (c.until === Infinity && this.fishLeft(job.spot) >= 0.5) c.until = c.t + job.need;
    if (c.t < c.until) return;
    const level = this.g.hero.skill("fishing");
    const ways = c.fish.ways;
    const angle = this.g.rng() * Math.PI * 2;
    const away = { how: this.g.rng() < 0.6 ? "sink" : "drift", dir: { x: Math.cos(angle), y: Math.sin(angle) } } as const;
    if (c.phase === "wait" && this.g.rng() < ways.grab) {
      // A bold one: no nibbling, it takes the bait at once.
      Object.assign(c, { phase: "take", t: 0, until: strikeWindow(level), ...away });
    } else if (c.phase === "wait") {
      // A fish comes to the bait: a few bounces, some way apart, for as long as its kind
      // nibbles.
      const [lo, hi] = ways.nibble;
      const until = lo + this.g.rng() * (hi - lo);
      const bounces: number[] = [];
      for (let at = 0.1 + this.g.rng() * 0.3; at < until - 0.25; at += 0.35 + this.g.rng() * 0.6) bounces.push(at);
      Object.assign(c, { phase: "nibble", t: 0, until, bounces, takes: this.g.rng() >= ways.leaves, ...away });
    } else if (c.phase === "nibble") {
      if (c.takes) Object.assign(c, { phase: "take", t: 0, until: strikeWindow(level) });
      else {
        // It swims off, back the way it came; another comes in a while.
        Object.assign(c, { phase: "wait", t: 0, until: 2 + this.g.rng() * 4, gone: { dir: c.from, t: 0, fish: c.fish },
          from: this.fishFrom(job.spot), fish: this.comingFish(job.spot) });
      }
    } else {
      // Not struck in time: it spits the hook, mostly.
      if (this.g.rng() < LATE_LAND) {
        this.g.note({ text: "It hooked itself", color: "#9fc8d8" });
        this.recast(job, this.landFish(job));
      } else {
        this.g.note({ text: "Too slow: it took the bait and was gone", color: "#c9b994" });
        this.g.practise("fishing", 1);
        this.recast(job, this.spendFish(job.spot));
      }
    }
  }

  /** Strikes (a click on the water, or Space): lands the fish if it has taken the bait, loses
   *  it if it is only nibbling, and with nothing there just casts again. A click before the
   *  take casts again where it was (`at`, water in reach). */
  strike(job: Work & { kind: "fish" }, at?: Vec2 | null): void {
    const c = job.cast!;
    if (c.phase === "take") {
      const quick = Math.max(0, 1 - c.t / c.until);
      if (this.g.rng() < fishLand(this.g.hero.skill("fishing"), quick)) return this.recast(job, this.landFish(job));
      this.g.note({ text: "It slipped the hook", color: "#c9b994" });
      this.g.practise("fishing", 1);
      if (!this.spendFish(job.spot)) return this.stopWork();
    } else if (c.phase === "nibble") {
      this.g.note({ text: "Struck too soon: it got away", color: "#c9b994" });
      if (!this.spendFish(job.spot)) return this.stopWork();
    } else if (!at) {
      this.g.note({ text: "Nothing on the line", color: "#c9b994" });
    }
    if (at && c.phase !== "take") {
      this.g.player.face({ x: at.x - this.g.player.pos.x, y: at.y - this.g.player.pos.y });
      job.spot = at;
      // Cast where the player clicked: a cast of their own, so it says which water it is.
      if (this.work === job) return this.startWork({ ...job, cast: undefined });
    }
    this.recast(job, true);
  }

  /** Water at a click (CSS pixels) deep enough to fish and within a cast of the player. */
  castSpot(cssX: number, cssY: number): Vec2 | null {
    const w = this.g.mouseToWorld(cssX, cssY);
    const p = this.g.player.pos;
    return this.g.waterDepth(w) >= FISH_DEPTH && Math.hypot(w.x - p.x, w.y - p.y) <= castReach(this.g.hero.skill("fishing")) ? w : null;
  }

  /** Casts again after a bite, or stops (bag full). */
  private recast(job: Work & { kind: "fish" }, again: boolean): void {
    if (again && this.work === job) this.startWork({ ...job, cast: undefined }, true);
    else this.stopWork();
  }

  /** Does a click (CSS pixels) strike the line: on fishable water, or close by the float? */
  strikesLine(job: Work & { kind: "fish" }, cssX: number, cssY: number): boolean {
    const w = this.g.mouseToWorld(cssX, cssY);
    const f = this.floatAt(job);
    const p = this.g.player.pos;
    return Math.hypot(w.x - f.x, w.y - f.y) < 2.5 || (this.g.waterDepth(w) >= FISH_DEPTH && Math.hypot(w.x - p.x, w.y - p.y) <= castReach(this.g.hero.skill("fishing")));
  }

  /** A way for a fish to swim in to the float from: out of fishing water FISH_SHADOW.far off,
   *  away from the bank where it can. */
  private fishFrom(spot: Vec2): Vec2 {
    const p = this.g.player.pos;
    const out = Math.atan2(spot.y - p.y, spot.x - p.x);
    let best: Vec2 = { x: Math.cos(out), y: Math.sin(out) };
    for (let k = 0; k < 8; k++) {
      const a = out + (this.g.rng() - 0.5) * Math.PI * (1 + k * 0.15);
      const dir = { x: Math.cos(a), y: Math.sin(a) };
      if (this.g.waterDepth({ x: spot.x + dir.x * FISH_SHADOW.far, y: spot.y + dir.y * FISH_SHADOW.far }) >= FISH_DEPTH) return dir;
      if (k === 0) best = dir;
    }
    return best;
  }

  /** The shadow of a fish near the float, if one is (world point, the way it faces, opacity):
   *  swimming in over the wait's last seconds, hanging under it while it nibbles, gone down with
   *  the float or drawn off with it, and swimming away after it loses interest. */
  private fishShadow(job: Work & { kind: "fish" }): { at: Vec2; dir: Vec2; a: number; fish: Fish } | null {
    const c = job.cast;
    if (!c) return null;
    const { far, near, alpha } = FISH_SHADOW;
    const fish = c.fish;
    const come = fish.ways.come;
    // A bigger fish hangs a little further from the float, its mouth at the bait.
    const by = near + fish.ways.length * 0.4;
    const at = (dir: Vec2, d: number) => ({ x: job.spot.x + dir.x * d, y: job.spot.y + dir.y * d });
    const inward = (dir: Vec2) => ({ x: -dir.x, y: -dir.y });
    if (c.phase === "wait") {
      const off = c.gone && c.t < c.gone.fish.ways.come ? c.gone : null;
      if (off) {
        const u = c.t / off.fish.ways.come;
        return { at: at(off.dir, by + (far - by) * u), dir: off.dir, a: alpha * (1 - u), fish: off.fish };
      }
      const left = c.until - c.t;
      if (left > come) return null;
      const u = 1 - left / come;  // 0 far off, 1 at the float
      const ease = 1 - (1 - u) * (1 - u);
      return { at: at(c.from, far - (far - by) * ease), dir: inward(c.from), a: alpha * Math.min(1, u * 2.5), fish };
    }
    if (c.phase === "nibble") return { at: at(c.from, by * (0.8 + 0.3 * Math.sin(c.t * 5))), dir: inward(c.from), a: alpha, fish };
    if (c.how === "drift") {
      const f = this.floatAt(job);
      return { at: { x: f.x - c.dir.x * fish.ways.length * 0.4, y: f.y - c.dir.y * fish.ways.length * 0.4 }, dir: c.dir, a: alpha, fish };
    }
    return { at: job.spot, dir: inward(c.from), a: alpha * Math.max(0, 1 - c.t / 0.4), fish };  // down with the float
  }

  /** Where the float is: at the cast, or drawn along by a fish taking the bait. */
  private floatAt(job: Work & { kind: "fish" }): Vec2 {
    const c = job.cast;
    if (!c || c.phase !== "take" || c.how !== "drift") return job.spot;
    const d = FLOAT_DRIFT * c.t;
    return { x: job.spot.x + c.dir.x * d, y: job.spot.y + c.dir.y * d };
  }

  /** A fish on the hook: which fish depends on the water (a lake, a river, the sea...) and the
   *  spot in it (rpg.ts, FishingSpot), and the spot decides how likely a big one is. False when
   *  fishing should stop (bag full). */
  private landFish(job: Work & { kind: "fish" }): boolean {
    const spot = job.spot;
    const level = this.g.hero.skill("fishing");
    const water = this.g.world.watersAt(spot.x, spot.y);
    const waters = water?.kind ?? "lake";
    const at = this.spotOrPlain(spot);
    const fish = job.cast!.fish;
    const { id, big, xp } = landFish(fish, level, at, this.g.rng);
    this.g.practise("fishing", xp);
    this.g.people.journal.caught(fish.id, water?.name ?? "the water", waters, this.g.placeOf(spot), id);
    this.g.people.fished.caught(spot, this.g.people.clock);
    if (big) this.g.note({ text: "A big one!", color: "#9fc8d8" });
    const more = this.spendFish(spot);
    return this.g.take(id) && more;
  }

  /** A fish gone from the water where a point is, caught or lost (it slipped the hook, or was
   *  struck at too soon and fled): it counts against the ground's stock. False when that was
   *  the last of them, and fishing there should stop. */
  private spendFish(spot: Vec2): boolean {
    const left = this.g.people.fished.spend(spot, this.g.people.clock, this.g.rng);
    if (left < 0.5) this.g.note({ text: "That was the last of them here", color: "#c9b994" });
    else if (left < 1.5) this.g.note({ text: "Few fish left here", color: "#c9b994" });
    return left >= 0.5;
  }

  /** A cast's spot, or a plain one where the water has no spot data. */
  private spotOrPlain(p: Vec2): FishingSpot {
    const water = this.g.world.watersAt(p.x, p.y);
    return this.fishingSpot(p) ?? { waters: [water?.kind ?? "lake"], names: [water?.name ?? "the water"], depth: this.g.waterDepth(p), offshore: 0, haunts: [], pressure: 0 };
  }

  /** The kind of fish that will come to a bait at a point. */
  private comingFish(p: Vec2): Fish {
    return pickFish(this.g.hero.skill("fishing"), this.g.rng(), this.spotOrPlain(p), hourOf(this.g.people.clock));
  }

  /** How many fish are left where a point is (fished.ts). */
  private fishLeft(p: Vec2): number {
    return this.g.people.fished.left(p, this.g.people.clock);
  }

  /** What a cast at a point lies in, with how hard it has been fished lately. */
  private fishingSpot(p: Vec2): FishingSpot | null {
    const spot = this.g.world.fishingSpot(p.x, p.y);
    if (!spot) return null;
    spot.depth = this.g.waterDepth(p);
    spot.pressure = this.g.people.fished.pressure(p, this.g.people.clock);
    return spot;
  }

  /** Says what a cast's spot is like when that changes: fished out, where waters meet, in the
   *  shade, in fast water, deep, or well out. */
  private saySpot(spot: FishingSpot): void {
    const h = (x: string) => spot.haunts.includes(x as never);
    const text = spot.pressure >= 0.5 ? "Fished hard here: they have gone quiet"
      : h("meeting") ? `Where ${spot.names[0]} meets ${spot.names[1]}: fish gather here`
      : h("cover") ? `In the shade of the ${spot.waters[0] === "river" || spot.waters[0] === "brook" ? "bridge" : "boards"}`
      : h("fast") ? "In the fast water"
      : h("deep") ? "Deep water"
      : h("out") ? "Well out from the bank"
      : null;
    if (text) this.g.note({ text, color: "#9fc8d8" });
  }

  /**
   * One gathering from a plant: a part of it by skill (and hour), now and then two, or spoiled
   * in the picking. A small plant is then gone until it grows back; a larger one is picked over
   * after its loads. True when there is more to gather from it now.
   */
  private gather(job: Work & { kind: "forage" }): boolean {
    const level = this.level("foraging");
    const { prop, plant } = job;
    const name = prop.asset.meta.name;
    const got = gather(plant, level, hourOf(this.g.people.clock), this.g.rng);
    if (!got) {
      this.g.note({ text: "Nothing worth taking at this hour", color: "#c9b994" });
      return false;
    }
    let room = true;
    if (!got.goods.length) {
      this.g.note({ text: job.small ? "Crushed it in the picking" : "Spoiled in the picking", color: "#c9b994" });
    } else {
      const [[id, n]] = got.goods;
      const had = this.g.hero.count(id);
      room = this.g.take(id, n, `Foraging: ${name}`);
      // Nothing would go in the bag: the plant is left as it was.
      if (this.g.hero.count(id) === had) return false;
    }
    this.learn("foraging", got.xp);
    if (job.small) {
      this.pickedOver(prop, regrowHours(plant, true, this.g.rng));
      return false;
    }
    const left = (this.plantLoads.get(prop) ?? plantLoads(plant)) - 1;
    if (left > 0) {
      this.plantLoads.set(prop, left);
      return room;
    }
    this.plantLoads.delete(prop);
    this.pickedOver(prop, regrowHours(plant, false, this.g.rng));
    this.g.note({ text: "Picked over for now", color: "#c9b994" });
    return false;
  }

  /** Takes in what a try at a trade gave; false when the bag would not hold it all. */
  private takeHaul(haul: Haul, from: string): boolean {
    return haul.goods.every(([id, n]) => this.g.take(id, n, from));
  }

  /** A load of wood from a tree. */
  private cutWood(prop: Prop): boolean {
    const name = prop.asset.meta.name;
    const haul = cutWood(name, this.level("woodcutting"), this.g.rng);
    const ok = this.takeHaul(haul, `Woodcutting: ${name}`);
    this.learn("woodcutting", haul.xp);
    return ok;
  }

  /** Meat from a carcass. */
  private butcher(c: Character): boolean {
    const haul = butcher(c.def.carcass!.meat!, this.level("butchery"), this.g.rng);
    this.learn("butchery", haul.xp);
    if (!haul.goods.length) this.g.note({ text: "Spoiled in the cutting", color: "#c9b994" });
    return this.takeHaul(haul, `Butchery: ${c.def.name}`);
  }

  /** A carcass's hide. */
  private skin(c: Character): boolean {
    const haul = skin(c.def.carcass!.hide!, this.level("skinning"), this.g.rng);
    if (!haul.goods.length) this.g.note({ text: "The hide is ruined", color: "#c9b994" });
    this.learn("skinning", haul.xp);
    return this.takeHaul(haul, `Skinning: ${c.def.name}`);
  }

  /** A line out to its float, from the rod's tip in the fish pose (along the facing the sprite shows), or from
   *  the hand while it is still being raised. `f`: the float, on the canvas. */
  private drawCord(p: Character, f: Vec2, bob: number, cam: Vec2): void {
    const { ctx, scale: s } = this.g;
    const ahead = facingVector(p.anim.facing);
    const [reach, up] = p.anim.state === "fish" ? ROD_TIP : [0.3, 1.1];
    const t0 = this.g.toCanvas(p.pos.x + ahead.x * reach, p.pos.y + ahead.y * reach, cam);
    const tip = { x: t0.x, y: t0.y - up * PIXELS_PER_METER * SMOKE_UP * s };
    ctx.strokeStyle = "rgba(240, 235, 215, 0.7)";
    ctx.lineWidth = Math.max(1, 0.6 * s);
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + f.x) / 2, Math.max(tip.y, f.y) + 6 * s, f.x, f.y + bob);
    ctx.stroke();
  }

  /** Somebody else's line in the water (one of the company's: company/live.ts), its float rocking. */
  drawLine(c: Character, at: Vec2, cam: Vec2): void {
    const { ctx, scale: s } = this.g;
    const f = this.g.toCanvas(at.x, at.y, cam);
    const bob = Math.sin(this.g.time * 3 + at.x) * s;
    this.drawCord(c, f, bob, cam);
    ctx.strokeStyle = "rgba(255,255,255,0.3)";
    ctx.beginPath();
    ctx.ellipse(f.x, f.y, 4 * s, 2 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#d8463a";
    ctx.beginPath();
    ctx.arc(f.x, f.y + bob - 1.5 * s, 1.8 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  /** The work under way: a progress bar over the player, and a line out to the float. */
  drawWork(cam: Vec2): void {
    const job = this.work;
    if (!job) return;
    const ctx = this.g.ctx;
    const d = this.g.dpr;
    const s = this.g.scale;
    const p = this.g.player;
    const at = this.g.toCanvas(p.pos.x, p.pos.y, cam);
    if (job.kind === "fish") {
      // The float rocks while waiting, bounces while a fish nibbles, and goes under or is drawn
      // away when it takes the bait.
      const c = job.cast;
      const at0 = this.floatAt(job);
      const f = this.g.toCanvas(at0.x, at0.y, cam);
      let bob = Math.sin(this.g.time * 3) * 1 * s;
      let sunk = 0;  // 0 floating, 1 under
      if (c?.phase === "nibble") {
        for (const b of c.bounces) {
          const u = (c.t - b) / 0.22;
          if (u > 0 && u < 1) bob += Math.sin(u * Math.PI) * 2.6 * s;
        }
      } else if (c?.phase === "take" && c.how === "sink") {
        sunk = Math.min(1, c.t / 0.12);
        bob = 3 * s * sunk;
      } else if (c?.phase === "take") {
        bob = 1.6 * s;  // dragged low in the water
      }
      const stir = c && c.phase !== "wait";
      // A fish near the float: a faint dark shape under the water, wriggling as it swims.
      const fish = this.fishShadow(job);
      if (fish && fish.a > 0.01) {
        // Its body as a few overlapping blobs from head to tail, each swung a little further
        // aside by its wriggle (an eel's whole length snakes), narrowing to the tail.
        const w = fish.fish.ways;
        const side = { x: -fish.dir.y, y: fish.dir.x };
        const blobs = w.wag > 2 ? 7 : 4;
        ctx.fillStyle = `rgba(14, 22, 26, ${fish.a})`;
        const px = PIXELS_PER_METER * s;
        for (let k = 0; k < blobs; k++) {
          const u = k / (blobs - 1);  // 0 head, 1 tail
          const along = (0.5 - u) * w.length;
          const swing = Math.sin(this.g.time * 8 - u * 3) * 0.03 * w.wag * u;
          const c0 = this.g.toCanvas(fish.at.x + fish.dir.x * along + side.x * swing, fish.at.y + fish.dir.y * along + side.y * swing, cam);
          const c1 = this.g.toCanvas(fish.at.x + fish.dir.x * (along + 0.01), fish.at.y + fish.dir.y * (along + 0.01), cam);
          const angle = Math.atan2(c1.y - c0.y, c1.x - c0.x);
          const r = Math.max(0.8 * s, (w.width / 2) * px * 0.7 * (1 - 0.55 * u));
          const len = Math.max(r, (w.length / blobs) * px * 0.75);
          ctx.beginPath();
          ctx.ellipse(c0.x, c0.y, len, r, angle, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      this.drawCord(p, f, bob, cam);
      // Rings on the water: faint while it waits, a ripple with each bounce, rings spreading
      // where it went under, a wake behind it drawn away.
      const ripple = (x: number, y: number, r: number, a: number) => {
        ctx.strokeStyle = `rgba(255,255,255,${a})`;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r / 2, 0, 0, Math.PI * 2);
        ctx.stroke();
      };
      ripple(f.x, f.y, (stir ? 5 : 4) * s, stir ? 0.45 : 0.3);
      if (c?.phase === "nibble") {
        for (const b of c.bounces) {
          const u = (c.t - b) / 0.6;
          if (u > 0 && u < 1) ripple(f.x, f.y, (4 + 6 * u) * s, 0.5 * (1 - u));
        }
      } else if (c?.phase === "take" && c.how === "sink") {
        for (let k = 0; k < 2; k++) {
          const u = ((c.t + k * 0.35) % 0.7) / 0.7;
          ripple(f.x, f.y, (4 + 9 * u) * s, 0.6 * (1 - u));
        }
      } else if (c?.phase === "take") {
        for (let k = 1; k <= 3; k++) {
          const back = Math.max(0, FLOAT_DRIFT * c.t - k * 0.25);
          const w = this.g.toCanvas(job.spot.x + c.dir.x * back, job.spot.y + c.dir.y * back, cam);
          ripple(w.x, w.y, (3 + 2 * k) * s, 0.45 / k);
        }
      }
      if (sunk < 1) {
        ctx.globalAlpha = 1 - sunk;
        ctx.fillStyle = "#d8463a";
        ctx.beginPath();
        ctx.arc(f.x, f.y + bob - 1.5 * s, 1.8 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    const doing = job.kind === "fish" ? (job.at?.haunts.length ? `Fishing · ${job.at.haunts.filter((x) => x !== "slack" || job.at!.haunts.length === 1).map((x) => HAUNT_WORD[x]).join(", ")}` : "Fishing") : job.kind === "chop" ? "Cutting wood" : job.kind === "mine" ? "Mining" : job.kind === "make" ? formOf(job.plan.form)!.name : job.kind === "forage" ? "Gathering"
      : job.kind === "remains" ? "Taking" : job.kind === "loot" ? "Searching" : job.kind === "arrows" ? "Pulling arrows" : job.kind === "strip" ? "Taking their gear" : job.skill === "butchery" ? "Butchering" : "Skinning";
    // Whose skill it is, when one of the party lends a hand.
    const trade = job.kind === "dress" ? job.skill : job.kind === "chop" ? "woodcutting" : job.kind === "mine" ? "mining" : job.kind === "forage" ? "foraging" : null;
    const hand = trade && this.g.helper(trade)?.who?.def.name;
    const label = hand ? `${doing}, with ${hand}` : doing;
    const w = 52 * d;
    const h = 5 * d;
    const x = Math.round(at.x - w / 2);
    const y = Math.round(at.y - p.def.pickBox[1] * s - 14 * d);
    // Fishing has no bar: a bite comes when it comes.
    if (job.kind !== "fish") {
      ctx.fillStyle = "rgba(0,0,0,0.65)";
      ctx.fillRect(x - d, y - d, w + 2 * d, h + 2 * d);
      ctx.fillStyle = "#2a2418";
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "#e0c070";
      ctx.fillRect(x, y, Math.round((w * Math.min(1, job.t / job.need)) / 1), h);
    }
    ctx.font = `bold ${11 * d}px monospace`;
    ctx.textAlign = "center";
    this.g.outlinedText(label, at.x, y - 5 * d, "#f3ead0");
  }
}
