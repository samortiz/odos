// The living world (docs/architecture.md): which maps are live, their
// creatures spawned (packs, ambushes, webs, horses left about) and come back after a kill, and
// people's days walked map to map. Game holds it as `living`; what is live (LiveState) is set
// aside whole while the player is indoors.

import { AnimalBrain, Brain, CompanionBrain, DeepBrain, type DenSpot, type NpcBrain, type Pack } from "./ai";
import { variantNames } from "./assets";
import { Character } from "./character";
import { backSince } from "./company/days";
import { DAY_TRIP_HOURS, DAY_WALK, type DamageKind, type SheetKey, LAIR_ASSET, WEB_ASSET } from "./defs";
import { DENS, DEFS } from "./data/creatures";
import { type Facing, facingFor, type Vec2 } from "./iso";
import { baseVariants } from "./landscape";
import { AMBUSH_MOUTH, type Ambush } from "./mapdata";
import { type Prop, doorPoints, setState, yawOffset } from "./props";
import { Region } from "./world";
import { type HorseState, type PersonDef } from "./talk";
import { folk, personFor, personOf } from "./people";
import { townHp } from "./uproar";
import { DAY_SECONDS } from "./daytime";
import { RESPAWN_HOURS, isBack, mendedHp, mightOn, quickBack } from "./wilds";
import {
  type Stop, alongRoute, keepsDays, stopsOf, nextWay, placeOf, routeLength, routeOf, stopAndPrior, stopNow, stopSince,
} from "./schedule";
import {
  type Game, type Npc, POOL_DEPTH, spawnKinds, SADDLED, isBed, newOutfit,
} from "./game";

/** A riding horse left away from home (People.horses): it stands about where it was left
 *  (within STRAY_STAND metres), starts to wander (STRAY_RANGE) after STRAY_WANDER game hours
 *  (about two and a half minutes), and is home again STRAY_HOME hours (a day) after it was
 *  left. One got down from within HOME_NEAR of its home spawn is simply home. */
const STRAY_STAND = 1.2;
const STRAY_RANGE = 9;
const STRAY_WANDER = 6;
const STRAY_HOME = 24;
/** How near the player a creature may come back, metres; nearer for one a quest wants
 *  (People.wantedBack), whose lair may be by the one who gave it (Bram's midden). */
const RESPAWN_CLEAR = 14;
const WANTED_CLEAR = 6;
const DAY_WALK_LIMIT = 90;
/** How far toward the pillow a sleeper lies from the middle of the bed, metres, when their
 *  sheet has no sleep pose and they lie in the death clip's last frame. */
const SLEEPER_UP = 0.18;
/** A wild creature killed on a live map (`region`), waiting out RESPAWN_HOURS from when it died
 *  (`dead`), or until a quest wants it, to come back. */
type Unborn = Pick<Npc, "key" | "home" | "variant" | "keep" | "hours" | "den" | "pack" | "lair"> & { slot: string; dead: number; region: string };
/** A spider's ground web (defs.ts, spins): it holds whoever walks into it for WEB_HOLD seconds
 *  (and rouses the spiders in the lair by it), until it is cut with a blade or burned; torn,
 *  it is spun again WEB_RESPIN seconds later while a spider of its lair lives. */
interface Web {
  /** The map whose spiders spun it. */
  region: string;
  prop: Prop;
  r: number;
  lair: Vec2;
  /** Seconds until it is whole again; 0: whole. */
  torn: number;
  /** Who it holds just now. */
  holding: Character | null;
}
const WEB_HOLD = 4;
const WEB_RESPIN = 90;
/** Share of a web's radius that catches a body walking in. */
const WEB_CATCH = 0.6;
/** An ambush on a live map (mapdata.ts, Ambush), as it stands: its sentry, and once sprung, the
 *  band that came out of the caves. */
interface AmbushRun {
  /** The map it is laid on. */
  region: string;
  def: Ambush;
  sentry: Npc;
  band: Npc[];
  sprung: boolean;
  pack: Pack;
}
/** The People.wild key under which a beaten ambush is remembered until it is back. */
const ambushKey = (id: string) => `ambush:${id}`;

/** The sheet someone who can join the party is drawn on: the kind their looks name, if it has
 *  come (Game.sheet); else the explorer's, which is always there. */
export function bodyOf(def: PersonDef): SheetKey {
  return (def.looks?.kind as SheetKey | undefined) ?? "adventurer";
}

/** The colours of it they wear: their own, always. */
export const coloursOf = (def: PersonDef): string => def.looks?.variant ?? "base";

/** Seconds a visitor who is moving on has to walk out of sight. */
const LEAVING_SECS = 25;

/** The kinds of the people whose day takes them into a map at some hour. */
function dayKinds(map: string): SheetKey[] {
  return folk().map(([, p]) => p)
    .filter((p) => p.looks && stopsOf(p).some((s) => placeOf(s).map === map))
    .map((p) => p.looks!.kind as SheetKey);
}

/**
 * What the live maps hold: everyone about, and the wild's state around them. Set aside whole
 * while the player is indoors (section 9 of the design) and taken up again on the way out.
 */
export class LiveState {
  /** Everyone about: creatures, people, the party. */
  npcs: Npc[] = [];
  /** The regions live (section 7.1 of the design: within LIVE_RADIUS of the player, or the
   *  player's own), each with the generation it went live in. */
  live = new Map<string, number>();
  /** Each live region's dens (Living.denSpots is them all). */
  densOf = new Map<string, DenSpot[]>();
  /** Wild creatures killed on the live maps, not back yet. */
  unborn: Unborn[] = [];
  /** The live regions' webs. */
  webs: Web[] = [];
  /** Spawn groups ("<map>/<index>") whose lair and webs are laid while their map is live. */
  webbed = new Map<string, Vec2 | null>();
  /** The live regions' ambushes (springAmbush). */
  ambushes: AmbushRun[] = [];
  /** Named packs (a spawn's `pack`, by "<map>/<pack>"), so spawns of different kinds run as one. */
  namedPacks = new Map<string, Pack>();
}

export class Living {
  constructor(private readonly g: Game) {}

  /** What is live now. */
  state = new LiveState();
  /** The outdoor world set aside while the player is indoors (suspend), and its region. */
  suspended: { region: Region; state: LiveState } | null = null;
  /** The dens animals may hide in (ai.ts, DenSpot): every live region's (gatherDens). */
  denSpots: DenSpot[] = [];

  /** Creatures and people waiting to come in until their spot is out of sight (bring), each
   *  with its region and the generation it went live in (dropped if it has gone cold since). */
  deferred: { at: Vec2; region: string; gen: number; go: () => void }[] = [];
  private liveGen = 0;
  /** Those with a day who went out of a map (by a door, or into one not placed) this stop:
   *  not put back in that map until their stop changes. */
  private gone = new Map<string, { stop: Stop; map: string }>();
  private originsCache: Record<string, [number, number]> | null = null;
  /** Spawning now with the player looking on: anyone who would appear on screen is deferred. */
  private unseen = false;
  /** Seconds until the next look at everyone's day; and set once the loaded map has gone
   *  live (until then, nobody is placed by the day and no region goes live or cold). */
  dayTimer = 0;
  dayPlaced = false;
  /**
   * A region goes live (section 7.1 of the design): its creatures come in, each kind once its
   * sheet has loaded, with its strays and ambushes, and the people the clock has there; its
   * dens are known. `unseen`: the
   * player can see the place already, so any who would appear on screen come once their
   * spot is out of sight (deferred) instead.
   */
  async goLive(region: Region, unseen: boolean): Promise<void> {
    const id = region.id;
    if (this.state.live.has(id)) return;
    const gen = ++this.liveGen;
    this.state.live.set(id, gen);
    const alive = () => this.state.live.get(id) === gen;
    this.state.densOf.set(id, region.standing.filter((p) => DENS[p.asset.id]).map((p) => ({
      at: this.g.world.nearestClear({ x: p.pos.x + yawOffset(0.6, 0, p.variant.yaw).x, y: p.pos.y + yawOffset(0.6, 0, p.variant.yaw).y }, 0.3),
      habitat: DENS[p.asset.id].habitat, room: DENS[p.asset.id].room, inside: [],
    })));
    this.gatherDens();
    const strayKinds = Object.values(this.g.people.horses).filter((h) => h.map === id).map((h) => h.kind as SheetKey);
    const kinds = [...new Set([...spawnKinds(region.data), ...strayKinds, ...dayKinds(id)])];
    const arrivals = kinds.map((kind) =>
      this.g.sheet(kind)
        .then((sheet) => this.g.variants(kind, this.coloursIn(region, kind, variantNames(sheet))))
        .then(() => {
          if (!alive()) return;
          this.unseen = unseen;
          this.spawnNpcs(region, kind);
          this.spawnStrays(region, kind);
          this.placePeople(kind, unseen);
          this.unseen = false;
        })
        .catch((err) => console.error(`${kind}:`, err)),
    );
    await Promise.all(arrivals);
    if (!alive()) return;
    this.unseen = unseen;
    this.postSentries(region);
    this.unseen = false;
  }

  /**
   * A region goes cold: its wild are noted (People.wild), and its creatures and people are
   * gone, all but those in sight, who stay until out of sight (tendLingering); what waited on
   * it (respawns, ambushes, deferred spawns) and what the game put down there (webs, a lair)
   * go too.
   */
  goCold(id: string): void {
    if (!this.state.live.delete(id)) return;
    this.noteWild(id);
    for (const n of [...this.g.npcs]) if (!this.travels(n) && this.homeOf(n) === id && !this.g.onScreen(n.c.pos)) this.removeNpc(n);
    this.state.unborn = this.state.unborn.filter((u) => u.region !== id);
    this.state.ambushes = this.state.ambushes.filter((r) => r.region !== id);
    this.state.webs = this.state.webs.filter((w) => w.region !== id);
    this.deferred = this.deferred.filter((d) => d.region !== id);
    for (const k of [...this.state.namedPacks.keys()]) if (k.startsWith(`${id}/`)) this.state.namedPacks.delete(k);
    for (const k of [...this.state.webbed.keys()]) if (k.startsWith(`${id}/`)) this.state.webbed.delete(k);
    this.state.densOf.delete(id);
    this.gatherDens();
    this.stripAdded([id]);
  }

  /** The kinds whose sheets are wanted: of everyone about, here or in the world set aside, and of
   *  all who may yet come into the maps placed. */
  kindsAbout(): Set<SheetKey> {
    const out = new Set<SheetKey>();
    for (const state of [this.state, this.suspended?.state]) {
      for (const n of state?.npcs ?? []) out.add(n.key);
      for (const u of state?.unborn ?? []) out.add(u.key);
    }
    for (const r of [...this.g.world.regions, ...(this.suspended ? [this.suspended.region] : [])]) {
      for (const k of [...spawnKinds(r.data), ...dayKinds(r.id)]) out.add(k);
    }
    for (const h of Object.values(this.g.people.horses)) out.add(h.kind as SheetKey);
    return out;
  }

  /** Every region cold at once (a door, a teleport): nothing kept but the records. */
  clearLive(): void {
    this.stripAdded([...this.state.live.keys()]);
    const npcs = this.state.npcs;
    this.state = new LiveState();
    this.state.npcs = npcs;
    this.denSpots = [];
    this.deferred = [];
  }

  /** Takes up what the game put down on these maps (a spider's lair, Prop.added). */
  stripAdded(ids: string[]): void {
    for (const id of ids) {
      const r = this.g.regionById(id);
      if (!r) continue;
      for (let i = r.standing.length - 1; i >= 0; i--) if (r.standing[i].added) r.standing.splice(i, 1);
    }
  }

  /** The dens the brains know (Wild.dens): every live region's. */
  gatherDens(): void {
    this.denSpots = [...this.state.densOf.values()].flat();
  }

  /** Notes the wild of every map someone here belongs to. */
  noteAll(): void {
    for (const id of new Set([...this.state.live.keys(), ...this.g.npcs.map((n) => this.homeOf(n))])) this.noteWild(id);
  }

  /** Sets the outdoor world aside while the player is indoors (loadMap brings it back). */
  suspend(): void {
    const left = this.state;
    // Those about stay about until the load clears them (it reads the party's health off them).
    this.state = new LiveState();
    this.state.npcs = left.npcs;
    left.npcs = left.npcs.filter((n) => !this.travels(n));
    this.suspended = { region: this.g.region, state: left };
  }

  /** Takes up the world set aside (suspend) again: everyone where they stood. */
  resume(set: { state: LiveState }): void {
    this.state = set.state;
    this.suspended = null;
    this.deferred = [];
    this.gatherDens();
  }

  /** Brings someone of a region in now, or, while spawning with the player looking on
   *  (unseen) and their spot on screen, once it is out of sight. */
  private bring(region: string, at: Vec2, go: () => void): void {
    if (this.unseen && this.g.onScreen(at)) this.deferred.push({ at: { ...at }, region, gen: this.state.live.get(region) ?? -1, go });
    else go();
  }

  /** Those of a map gone cold, once out of sight, are noted and gone; those waiting to come
   *  in (deferred) come in once their spot is out of sight. */
  tendLingering(): void {
    for (const n of [...this.g.npcs]) {
      if (this.travels(n) || this.state.live.has(this.homeOf(n)) || this.g.onScreen(n.c.pos)) continue;
      this.noteWild(this.homeOf(n), [n]);
      this.removeNpc(n);
    }
    this.deferred = this.deferred.filter((d) => {
      if (this.state.live.get(d.region) !== d.gen && d.region !== this.g.region.id) return false;
      if (this.g.onScreen(d.at)) return true;
      d.go();
      return false;
    });
  }

  /** The colour variants (of `names`, all the kind's sheet has) that those of a kind may come into a
   *  region in: by its spawns and ambushes, as strays, and as people by their day. */
  private coloursIn(region: Region, kind: SheetKey, names: string[]): string[] {
    const own = DEFS[kind].variant;
    const out = own ? [own].flat() : [];
    for (const g of region.spawns) if (g.kind === kind) out.push(...(g.variant ? [g.variant] : own ? [] : names));
    if (!own && region.data.swarms?.some((s) => s.foes.some((f) => f.kind === kind))) out.push(...names);
    for (const h of Object.values(this.g.people.horses)) if (h.map === region.id && h.kind === kind) out.push(h.variant);
    for (const [, p] of folk()) {
      if (p.looks?.kind === kind && stopsOf(p).some((s) => placeOf(s).map === region.id)) out.push(coloursOf(p));
    }
    return out;
  }

  /** The map's spawn groups of one kind, each spread around its point. */
  private spawnNpcs(region: Region, kind: SheetKey): void {
    const data = region.data;
    for (const [gi, g] of region.spawns.entries()) {
      if (g.kind !== kind) continue;
      // Some come only once the world has moved on (a quest finished): `after`, a world flag.
      // Or no more, once something is settled: `until`.
      if ((g.after && !this.g.people.settled(g.after)) || (g.until && this.g.people.settled(g.until))) continue;
      const key = g.kind as SheetKey;
      // Each animal takes one of its sheet's colour variants at random, unless the spawn
      // names one (variant = "black").
      const names = variantNames(this.g.sheets[key]!);
      if (g.variant && !names.includes(g.variant)) console.warn(`${data.id}: ${key} has no variant ${g.variant}`);
      // (One of the deep is put just where it says, out in the deep water: defs.ts, deep.)
      const near = DEFS[key].deep ? { x: g.at[0], y: g.at[1] } : this.g.world.nearestClear({ x: g.at[0], y: g.at[1] }, 0.5);
      // A lurker lies in wait in the water: its home is the nearest pool (defs.ts, lurks).
      const lurks = !!DEFS[key].lurks;
      const centre = lurks ? this.g.poolNear(near) : near;
      let den = g.den ? this.denMouth(region, g.den) : null;
      if (den && !this.g.world.findPath(den, centre, DEFS[key].radius)) {
        console.warn(`${data.id}: ${key}'s den ${g.den} cannot be walked to from its spawn`);
        den = centre;
      }
      // A group of monsters runs as a pack; spawns that name the same pack run as one (a
      // chief and its band).
      let pack: Pack | undefined;
      if (!DEFS[key].animal && g.pack) {
        pack = this.state.namedPacks.get(`${data.id}/${g.pack}`);
        if (!pack) this.state.namedPacks.set(`${data.id}/${g.pack}`, (pack = { goal: null, timer: 0, owner: null, prey: null, members: [] }));
      } else if (!DEFS[key].animal && g.count > 1) pack = { goal: null, timer: 0, owner: null, prey: null, members: [] };
      const hours = g.active || g.vanishes ? { active: g.active, vanishes: g.vanishes } : undefined;
      const lair = this.spinWebs(region, gi, key, centre) ?? undefined;
      for (let i = 0; i < g.count; i++) {
        // Townsfolk are someone: a named person, or a nameless one remembered by where they
        // were spawned. The dead stay dead.
        const who = personFor(key, `${data.id}/${gi}.${i}`, g.person);
        if (who && this.g.people.all[who.id]?.dead) continue;
        if (who && this.g.party.has(who.id)) continue;  // already here, with the player
        // Already about (still here from when the player was last by).
        if (who ? this.g.npcs.some((n) => n.who?.id === who.id) : this.g.npcs.some((n) => n.slot === `${gi}.${i}` && !n.who && this.homeOf(n) === data.id)) continue;
        let home = centre;
        for (let tries = 0; tries < 20 && g.spread > 0; tries++) {
          const p = {
            x: centre.x + (this.g.rng() - 0.5) * 2 * g.spread,
            y: centre.y + (this.g.rng() - 0.5) * 2 * g.spread,
          };
          if (this.g.world.isClear(p.x, p.y, 0.5) && (!lurks || this.g.world.depthAt(p.x, p.y) > POOL_DEPTH)) {
            home = p;
            break;
          }
        }
        const own = g.variant ?? DEFS[key].variant;
        const from = (own ? [own].flat() : names).filter((v) => names.includes(v));
        const variant = from[Math.floor(this.g.rng() * from.length)] ?? "base";
        // A wild one killed less than a day ago is not back yet; one left hurt is still hurt,
        // less what it has mended since.
        const slot = who ? undefined : `${gi}.${i}`;
        // A riding horse left elsewhere (or here, or ridden) is not at its spawn; one away a
        // day has come home.
        const horse = slot && SADDLED.includes(key) ? `${data.id}/${slot}` : undefined;
        if (horse && this.g.people.horses[horse]) {
          if (this.g.ridden?.horse === horse || !this.strayHome(this.g.people.horses[horse])) continue;
          delete this.g.people.horses[horse];
        }
        const rec = slot ? this.g.people.wild[data.id]?.[slot] : undefined;
        if (slot && rec?.dead !== undefined) {
          if (!this.isDue(key, data.id, rec.dead)) {
            this.state.unborn.push({ key, home, variant, keep: { wander: g.wander, acts: g.acts }, hours, den, pack, lair, slot, dead: rec.dead, region: data.id });
            continue;
          }
          delete this.g.people.wild[data.id][slot];
        }
        this.bring(data.id, home, () => {
          const npc = this.makeNpc(key, home, variant, who, data.id);
          npc.c.pos = { ...home };
          npc.keep = { wander: g.wander, acts: g.acts };
          npc.hours = hours;
          npc.den = den;
          npc.pack = pack;
          npc.lair = lair;
          npc.slot = slot;
          if (horse) {
            npc.horse = horse;
            npc.stable = { ...home };
          }
          if (slot && rec?.hp !== undefined) {
            npc.c.hp = mendedHp(key, data.id, rec, this.g.people.clock);
            if (npc.c.hp >= npc.c.maxHp) delete this.g.people.wild[data.id][slot];
          }
          this.wildHabits(npc);
          this.g.npcs.push(npc);
        });
      }
    }
  }

  /** A spinning spider's spawn group (defs.ts, spins), outdoors: its lair (a rock den near
   *  where it was put) and its webs about it, laid the same way each visit. Returns the lair's
   *  mouth, or null for kinds that do not spin. */
  private spinWebs(region: Region, gi: number, key: SheetKey, centre: Vec2): Vec2 | null {
    const data = region.data;
    const spins = DEFS[key].spins;
    if (!spins || data.interior) return null;
    const group = `${data.id}/${gi}`;
    if (this.state.webbed.has(group)) return this.state.webbed.get(group)!;
    const den = this.g.landscape.assets[LAIR_ASSET];
    const web = this.g.landscape.assets[WEB_ASSET];
    if (!den || !web) {
      this.state.webbed.set(group, null);
      return null;
    }
    // Seeded by the map and the group, so the webs lie where they lay last time.
    let seed = (data.seed ^ Math.imul(gi + 1, 0x9e3779b1)) >>> 0;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const pick = (a: typeof den) => {
      const vs = baseVariants(a.meta);
      return a.meta.variants[vs[Math.floor(rand() * vs.length)]];
    };
    const at = this.g.world.nearestClear(centre, 0.8);
    const dv = pick(den);
    region.standing.push({ asset: den, variant: dv, pos: at, alpha: 1, added: true, region: data.id });
    const out = yawOffset(0.7, 0, dv.yaw);
    const mouth = this.g.world.nearestClear({ x: at.x + out.x, y: at.y + out.y }, DEFS[key].radius);
    this.state.webbed.set(group, mouth);
    const laid: Vec2[] = [at];
    for (let k = 0; k < spins.webs; k++) {
      for (let tries = 0; tries < 16; tries++) {
        const a = rand() * Math.PI * 2;
        const d = 2.5 + rand() * (spins.reach - 2.5);
        const p = { x: at.x + Math.cos(a) * d, y: at.y + Math.sin(a) * d };
        if (!region.holds(p.x, p.y) || !this.g.world.isClear(p.x, p.y, 0.6) || this.g.world.depthAt(p.x, p.y) > 0.05) continue;
        if (laid.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 2.4)) continue;
        laid.push(p);
        const v = pick(web);
        this.state.webs.push({ region: data.id, prop: { asset: web, variant: v, pos: p, alpha: 1, state: web.meta.default_state }, r: 0.85, lair: mouth, torn: 0, holding: null });
        break;
      }
    }
    return mouth;
  }

  /** Spiders and their kin walk their own webs. */
  private spiderKin(c: Character): boolean {
    return c.def.sheet === "spider" || c.def.kin === "spider" || !!c.def.spins;
  }

  /** Each frame: whole webs catch whoever walks into them (and rouse the spiders of their
   *  lair if it is the player's side); a hold runs out with the web torn; torn webs are spun
   *  again in time while a spider of their lair lives. */
  updateWebs(dt: number): void {
    for (const w of this.state.webs) {
      if (w.torn > 0) {
        w.torn -= dt;
        if (w.torn <= 0) {
          const spinner = this.g.npcs.some((n) => n.lair && n.c.alive && Math.hypot(n.lair.x - w.lair.x, n.lair.y - w.lair.y) < 0.1);
          if (spinner && !this.g.onScreen(w.prop.pos)) setState(this.g.regionById(w.region) ?? this.g.region, w.prop, "whole");
          else w.torn = 10;
        }
        continue;
      }
      if (w.holding) {
        const c = w.holding;
        if (!c.alive || c.rooted <= 0) this.tearWeb(w, c.alive ? "Tore free" : null);
        continue;
      }
      for (const c of this.g.characters) {
        if (!c.alive || c.hidden || c.flying || c.def.floats || this.spiderKin(c) || c.mount) continue;
        if (this.state.webs.some((o) => o.holding === c)) continue;
        if (Math.hypot(c.pos.x - w.prop.pos.x, c.pos.y - w.prop.pos.y) > w.r * WEB_CATCH + c.radius * 0.5) continue;
        // Gear against being seized: the web tears as it is walked into.
        if (c.faction === "player" && this.g.kitOf(c)?.charm.ward?.grab && this.g.shrugs(c, "grab")) {
          this.tearWeb(w, null);
          continue;
        }
        w.holding = c;
        c.rooted = Math.max(c.rooted, WEB_HOLD);
        this.g.floaters.push({ pos: { ...c.pos }, text: "Caught in a web", color: "#e8e6dc", t: 0, big: false });
        if (c.faction === "player") {
          for (const n of this.g.npcs) {
            if (n.lair && n.brain instanceof Brain && Math.hypot(n.lair.x - w.lair.x, n.lair.y - w.lair.y) < 0.1) n.brain.rouse();
          }
          if (c === this.g.player && this.g.playerPath) this.g.playerPath = null;
        }
        break;
      }
    }
  }

  /** A web torn (cut, burned, or broken out of): whoever it held goes free. */
  private tearWeb(w: Web, text: string | null): void {
    if (w.torn > 0) return;
    const c = w.holding;
    w.holding = null;
    if (c) c.cure("root");
    w.torn = WEB_RESPIN;
    setState(this.g.regionById(w.region) ?? this.g.region, w.prop, "torn");
    if (text) this.g.floaters.push({ pos: { ...w.prop.pos }, text, color: "#e8e6dc", t: 0, big: false });
  }

  /** A blade swung (`att`'s): it cuts the whole webs in front of it, and the one it is caught in. */
  cutWebs(att: Character): void {
    const reach = att.attack.range + att.radius;
    const at = { x: att.pos.x + att.aimDir.x * reach * 0.8, y: att.pos.y + att.aimDir.y * reach * 0.8 };
    for (const w of this.state.webs) {
      if (w.torn > 0) continue;
      if (w.holding === att || Math.hypot(at.x - w.prop.pos.x, at.y - w.prop.pos.y) < w.r + 0.3) this.tearWeb(w, "Cut");
    }
  }

  /** Fire or a magic burst at `pos`: the webs within `r` burn away. */
  burnWebs(pos: Vec2, r: number, kind: DamageKind | undefined): void {
    if (kind !== "fire" && kind !== "magic") return;
    for (const w of this.state.webs) {
      if (w.torn <= 0 && Math.hypot(pos.x - w.prop.pos.x, pos.y - w.prop.pos.y) < r + w.r) this.tearWeb(w, kind === "fire" ? "Burned" : "Blasted");
    }
  }

  drawWebs(cam: Vec2): void {
    for (const w of this.state.webs) this.g.drawProp(w.prop, cam);
  }

  /** Posts each ambush's sentry at its spot, unless the ambush was beaten less than a day ago, or is
   *  over for good (Ambush.until). */
  private postSentries(region: Region): void {
    const data = region.data;
    const wild = this.g.people.wild[data.id];
    for (const def of data.ambushes ?? []) {
      if (def.until && this.g.people.world.includes(def.until)) continue;
      const key = ambushKey(def.id);
      const beaten = wild?.[key]?.dead;
      if (beaten !== undefined && this.g.people.clock < beaten + RESPAWN_HOURS) continue;
      if (wild) delete wild[key];
      const at = this.spotPoint(def.at, region);
      if (!at || !(def.sentry in DEFS)) continue;
      this.bring(data.id, at, () => {
        const pack: Pack = { goal: null, timer: 0, owner: null, prey: null, members: [], band: true };
        const sentry = this.makeNpc(def.sentry as SheetKey, at, undefined, null, data.id);
        sentry.c.pos = { ...at };
        sentry.pack = pack;
        this.wildHabits(sentry);
        this.g.npcs.push(sentry);
        this.state.ambushes.push({ region: data.id, def, sentry, band: [], sprung: false, pack });
      });
    }
  }

  /** Each frame: an ambush whose sentry has seen the player (or been struck, even to death)
   *  is sprung; one whose sentry and band are all dead is remembered as beaten. */
  watchAmbushes(): void {
    for (const run of this.state.ambushes) {
      const brain = run.sentry.brain;
      if (!run.sprung && brain instanceof Brain && brain.mode === "chase") this.springAmbush(run);
      if (run.sprung && !run.sentry.c.alive && run.band.every((n) => !n.c.alive)) {
        (this.g.people.wild[run.region] ??= {})[ambushKey(run.def.id)] = { dead: this.g.people.clock };
        run.band = [];
        run.sprung = false;
        this.state.ambushes = this.state.ambushes.filter((r) => r !== run);
        return;
      }
    }
  }

  /** The ambush's foes come out of its cave mouths, in turn, and go for the player at once as
   *  one band (ai.ts, Pack.band), coming at them from every side. */
  private springAmbush(run: AmbushRun): void {
    run.sprung = true;
    const mouths: Vec2[] = [];
    const region = this.g.regionById(run.region) ?? this.g.region;
    for (const id of run.def.from) {
      const prop = region.standing.find((p) => p.id === id);
      const door = prop ? doorPoints(prop.asset, prop.variant, prop.pos)[0] : undefined;
      if (door) mouths.push({ x: door.x - door.in.x * AMBUSH_MOUTH, y: door.y - door.in.y * AMBUSH_MOUTH });
    }
    const home = this.spotPoint(run.def.at, region) ?? run.sentry.home;
    if (!mouths.length) mouths.push(home);
    let i = 0;
    for (const f of run.def.foes) {
      const key = f.kind as SheetKey;
      if (!DEFS[key]) continue;
      for (let k = 0; k < f.count; k++, i++) {
        const mouth = mouths[i % mouths.length];
        const at = this.g.world.nearestClear({ x: mouth.x + (this.g.rng() - 0.5) * 1.2, y: mouth.y + (this.g.rng() - 0.5) * 1.2 }, DEFS[key].radius);
        const npc = this.makeNpc(key, home, undefined, null, run.region);
        npc.c.pos = at;
        npc.pack = run.pack;
        this.wildHabits(npc);
        npc.brain.provoke(this.g.player);
        this.g.npcs.push(npc);
        run.band.push(npc);
      }
    }
    this.g.note({ text: "An ambush!", color: "#ff8a6a", big: true });
  }

  /** One of a swarm (swarms.ts), just come out at a point of the player's map: after the player at once. */
  comeOut(key: SheetKey, at: Vec2, pack: Pack): Npc {
    const own = DEFS[key].variant;
    const names = own ? [own].flat() : variantNames(this.g.sheets[key]!);
    const npc = this.makeNpc(key, at, names[Math.floor(this.g.rng() * names.length)]);
    npc.c.pos = { ...at };
    npc.pack = pack;
    this.wildHabits(npc);
    npc.brain.provoke(this.g.player);
    this.g.npcs.push(npc);
    return npc;
  }

  /** Whether a riding horse left away has been gone long enough to be home. */
  private strayHome(h: HorseState): boolean {
    return this.g.people.clock - h.left >= STRAY_HOME;
  }

  /** The habits a horse left away has: standing about where it was left, then wandering. */
  strayKeep(h: HorseState, acts?: string[]): AnimalBrain["keep"] {
    return { wander: this.g.people.clock - h.left >= STRAY_WANDER ? STRAY_RANGE : STRAY_STAND, acts };
  }

  /** Riding horses left on a map going live (People.horses), where they were left, as hurt as they
   *  were. One a day gone has gone home instead (spawnNpcs puts it back at its spawn). */
  private spawnStrays(region: Region, kind: SheetKey): void {
    const data = region.data;
    for (const [id, h] of Object.entries(this.g.people.horses)) {
      if (h.map !== data.id || h.kind !== kind || this.g.ridden?.horse === id) continue;
      if (this.g.npcs.some((n) => n.horse === id)) continue;
      if (this.strayHome(h)) {
        delete this.g.people.horses[id];
        continue;
      }
      const at = this.g.world.nearestClear({ x: h.x, y: h.y }, DEFS[kind].radius);
      this.bring(data.id, at, () => {
        if (this.g.npcs.some((n) => n.horse === id)) return;
        const variant = variantNames(this.g.sheets[kind]!).includes(h.variant) ? h.variant : "base";
        const npc = this.makeNpc(kind, at, variant, null, data.id);
        npc.c.pos = { ...at };
        npc.horse = id;
        const homeMap = id.slice(0, id.lastIndexOf("/"));
        npc.stable = { x: h.home[0], y: h.home[1] };  // world metres: reachable from any map
        if (homeMap === data.id) npc.slot = id.slice(homeMap.length + 1);
        if (h.hp !== undefined) npc.c.hp = Math.max(1, Math.min(npc.c.maxHp, h.hp));
        npc.keep = this.strayKeep(h);
        this.wildHabits(npc);
        this.g.npcs.push(npc);
      });
    }
  }

  /** Notes where the riding horses away from home are now (a ridden one is where its rider
   *  is), and forgets one killed (its spawn comes back a day later, like any wild one's). */
  private noteHorses(): void {
    const here = this.g.region.data.id;
    const ridden = this.g.ridden;
    if (ridden?.horse) {
      const h = this.g.people.horses[ridden.horse];
      if (h) {
        const at = this.g.world.nearestClear(this.g.player.pos, ridden.c.radius);
        Object.assign(h, { map: here, x: at.x, y: at.y, left: this.g.people.clock });
      }
    }
    for (const n of this.g.npcs) {
      const h = n.horse ? this.g.people.horses[n.horse] : undefined;
      if (!h) continue;
      if (!n.c.alive) {
        delete this.g.people.horses[n.horse!];
        const homeMap = n.horse!.slice(0, n.horse!.lastIndexOf("/"));
        if (!n.slot || this.homeOf(n) !== homeMap) {
          const slot = n.horse!.slice(homeMap.length + 1);
          (this.g.people.wild[homeMap] ??= {})[slot] = { dead: this.g.people.clock };
        }
        continue;
      }
      // Where it stands now, which may be another map than it was left on.
      h.map = this.g.world.regionAt(n.c.pos.x, n.c.pos.y)?.id ?? h.map;
      h.x = n.c.pos.x;
      h.y = n.c.pos.y;
      h.hp = n.c.hp < n.c.maxHp ? n.c.hp : undefined;
    }
  }

  /** Horses left about the live maps: one left a while starts to wander; one a day gone
   *  heads for its spawn if that map is live (otherwise it is home once its map goes cold:
   *  spawnStrays). */
  tendHorses(): void {
    for (const n of this.g.npcs) {
      const h = n.horse ? this.g.people.horses[n.horse] : undefined;
      if (!h || !n.c.alive || !(n.brain instanceof AnimalBrain)) continue;
      const brain = n.brain;
      if (this.strayHome(h)) {
        const homeMap = n.horse!.slice(0, n.horse!.lastIndexOf("/"));
        if (!n.stable || !this.state.live.has(homeMap)) continue;
        delete this.g.people.horses[n.horse!];
        n.slot = n.horse!.slice(homeMap.length + 1);
        n.region = homeMap;
        n.home = { ...n.stable };
        brain.home = { ...n.stable };
        brain.keep = n.keep = this.spawnKeep(n.slot);
        continue;
      }
      const keep = this.strayKeep(h, brain.keep.acts);
      if (keep.wander !== brain.keep.wander) brain.keep = n.keep = keep;
    }
  }

  /** A spawn slot's own habits on this map ("<group>.<index>"). */
  spawnKeep(slot: string): AnimalBrain["keep"] {
    const g = this.g.region.spawns[+slot.split(".")[0]];
    return g ? { wander: g.wander, acts: g.acts } : {};
  }

  /** Where a den spot's creatures go in and come out: in front of a burrow's mouth (which
   *  faces the prop's yaw), or the spot itself. */
  private denMouth(region: Region, spot: string): Vec2 | null {
    const at = region.spots[spot];
    if (!at) return null;
    const prop = region.standing.find((p) => p.id === spot);
    const out = prop ? yawOffset(0.8, 0, prop.variant.yaw) : { x: 0, y: 0 };
    return this.g.world.nearestClear({ x: at[0] + out.x, y: at[1] + out.y }, 0.3);
  }

  /** Gives a wild creature its spawn's habits, den and pack, and puts it in its den if it
   *  is out of its hours. */
  private wildHabits(npc: Npc): void {
    const b = npc.brain;
    if (b instanceof AnimalBrain) {
      if (npc.keep) b.keep = npc.keep;
      b.den = npc.den ?? null;
      b.settle();
    } else if (b instanceof Brain) {
      if (npc.hours) b.hours = npc.hours;
      b.pack = npc.pack ?? null;
      if (b.pack?.members) b.pack.members = [...b.pack.members.filter((m) => m.self.alive), b];
      if (npc.lair) {
        b.lair = { ...npc.lair };
        b.settle();
      }
    }
  }

  makeNpc(key: SheetKey, home: Vec2, variant = [DEFS[key].variant ?? "base"].flat()[0] as string, who: Npc["who"] = null, region = this.g.world.here?.id): Npc {
    if (who?.def.companion && !this.g.sheets[key]) key = "adventurer";
    const def = DEFS[key];
    const c = new Character(def, this.g.sheetIn(key, variant), def.animal ? "neutral" : "monster", { ...home });
    const brain: NpcBrain = def.animal ? new AnimalBrain(c, home, this.g.rng)
      : def.deep ? new DeepBrain(c, home, this.g.rng) : new Brain(c, home, this.g.rng);
    if (!who) brain.wild = this.g.wild;
    c.might = who ? undefined : mightOn(region);
    if (c.might) c.hp = c.maxHp = Math.round(def.maxHp * c.might.hp);
    this.g.brains.set(c, brain);
    const npc: Npc = { c, brain, key, home, variant, who, region };
    // A townsperson is as hardy as their rank in a fight (uproar.ts).
    if (who && !who.def.companion && def.animal) c.hp = c.maxHp = townHp(who.def);
    // Someone who can join the party is drawn in their own gear (Game.dress).
    if (who?.def.companion) {
      npc.kit = this.g.party.kit(who.id);
      npc.outfit = newOutfit(who.def.companion.plain && c.anim.sheet);
      c.maxHp = npc.kit.maxHp;
      c.hp = c.maxHp;
      c.spared = !!who.def.companion.child;
      this.g.dress(c, npc.kit, npc.outfit);
    }
    return npc;
  }

  /** Are a map's creatures and people about? */
  isLive(region: string): boolean {
    return this.state.live.has(region);
  }

  /** The map an NPC belongs to. */
  private homeOf(n: Npc): string {
    return n.region ?? this.g.region.data.id;
  }

  /** Does an NPC go where the player goes (a party member, one called up by a spell)? */
  private travels(n: Npc): boolean {
    return n.brain instanceof CompanionBrain || !!n.summoned;
  }

  /** May a body other than the player step to a point? Anywhere on placed ground. */
  mayGo(_c: Character, x: number, y: number): boolean {
    return this.g.world.onGround(x, y);
  }

  /** Whether a wild creature of a map's that died at `dead` (the clock) is to come back now. */
  private isDue(key: SheetKey, region: string, dead: number): boolean {
    return isBack(this.g.people, key, region, dead, this.g.people.clock);
  }

  /** Wild creatures come back a game day after they were killed (RESPAWN_HOURS): the dead
   *  are noted (People.wild), their bodies cleared once faded, and they return out of the
   *  player's sight once the day is up, or at once when a quest is taken that wants them
   *  (People.wantedBack). */
  respawnNpcs(): void {
    this.g.npcs = this.g.npcs.filter((n) => {
      if (n.c.alive || n.who || !n.slot) return true;
      const home = this.homeOf(n);
      if (!this.state.live.has(home)) return true;  // its map cold: noted when it is gone
      const rec = ((this.g.people.wild[home] ??= {})[n.slot] ??= {});
      if (rec.dead === undefined) {
        rec.dead = this.g.people.clock;
        delete rec.hp;
        delete rec.at;
      }
      // The body still lies there: nothing comes in its place until it is gone, unless a quest
      // wants it.
      const lies = n.c.opacity > 0;
      if (lies && !this.g.people.wantedBack(n.key, home, rec.dead)) return true;
      if (!lies) this.g.brains.delete(n.c);
      this.state.unborn.push({ key: n.key, home: n.home, variant: n.variant, keep: n.keep, hours: n.hours, den: n.den, pack: n.pack, lair: n.lair, slot: n.slot, dead: rec.dead, region: home });
      if (!lies) return false;
      n.slot = undefined;  // the body stays, its place in the spawn given up
      return true;
    });
    this.state.unborn = this.state.unborn.filter((u) => {
      const until = this.g.regionById(u.region)?.spawns[Number(u.slot.split(".")[0])]?.until;
      if (until && this.g.people.settled(until)) return false;  // gone for good
      if (!this.isDue(u.key, u.region, u.dead)) return true;
      const toPlayer = Math.hypot(u.home.x - this.g.player.pos.x, u.home.y - this.g.player.pos.y);
      // Don't pop in near the player, unless it is quick to come back (a leech, sunk in its pool).
      const clear = this.g.people.wantedBack(u.key, u.region, u.dead) ? WANTED_CLEAR : RESPAWN_CLEAR;
      if (toPlayer < clear && !quickBack(u.key)) return true;
      if (!this.state.live.has(u.region)) return false;
      const wild = this.g.people.wild[u.region];
      if (wild) delete wild[u.slot];
      const fresh = this.makeNpc(u.key, u.home, u.variant, null, u.region);
      fresh.keep = u.keep;
      fresh.hours = u.hours;
      fresh.den = u.den;
      fresh.pack = u.pack;
      fresh.lair = u.lair;
      fresh.slot = u.slot;
      this.wildHabits(fresh);
      this.g.npcs.push(fresh);
      return false;
    });
  }

  /** A wild creature of a map's was hurt or killed (`hp` 0) by the company's people: if the map is about,
   *  so is the one in this spawn slot. The dead fall where they stand if those people are by, and else
   *  are gone, taken up by them. (People.wild has it already: company/danger.ts.) */
  struck(map: string, slot: string, hp: number): void {
    const n = this.g.npcs.find((x) => x.slot === slot && !x.who && this.homeOf(x) === map && x.c.alive);
    if (!n) return;
    if (hp > 0) {
      n.c.hp = hp;
      return;
    }
    if (this.g.live.shot(n)) return;
    const dead = this.g.people.wild[map]![slot].dead!;
    this.state.unborn.push({ key: n.key, home: n.home, variant: n.variant, keep: n.keep, hours: n.hours, den: n.den, pack: n.pack, lair: n.lair, slot, dead, region: map });
    this.removeNpc(n);
  }

  /** Notes a map's dead and hurt wild creatures (the player's, by default) in People.wild (so they stay so when the
   *  player comes back, or loads a save), and forgets the whole ones. */
  private noteWild(id = this.g.world.here?.id, npcs = this.g.npcs): void {
    if (!id) return;
    const wild = (this.g.people.wild[id] ??= {});
    for (const n of npcs) {
      if (!n.slot || n.who || this.homeOf(n) !== id) continue;
      if (!n.c.alive) {
        wild[n.slot] = { dead: wild[n.slot]?.dead ?? this.g.people.clock };
      } else if (n.c.hp < n.c.maxHp) wild[n.slot] = { hp: n.c.hp, at: this.g.people.clock };
      else delete wild[n.slot];
    }
    if (!Object.keys(wild).length) delete this.g.people.wild[id];
    this.noteHorses();
  }

  // ------------------------------------------------------------ people's days

  /** Everyone with a day (of one kind, if given) whom the clock has in a live map now and who
   *  is not about, put there (placePerson). */
  private placePeople(kind?: SheetKey, unseen = false): void {
    for (const [id, def] of folk()) {
      if (!keepsDays(def) || !def.looks || (kind && def.looks.kind !== kind)) continue;
      this.placePerson(id, unseen);
    }
  }

  /** World origins of the outdoor maps, for routes (schedule.ts). */
  private origins(): Record<string, [number, number]> {
    return (this.originsCache ??= Object.fromEntries(Object.entries(this.g.world.index.maps).map(([k, m]) => [k, m.origin])) as Record<string, [number, number]>);
  }

  /**
   * Where the clock has someone with a day now (section 7.3 of the design): at their stop's
   * place, settled, once the trip from the place before is done; until then on their way, a
   * share of it as far as the time since the stop began goes (DAY_WALK, at most
   * DAY_TRIP_HOURS for the whole trip). In a map's own metres.
   */
  private whereNow(id: string): { stop: Stop; map: string; at: [number, number]; settled: boolean; entry?: { at: [number, number]; from: string } } | null {
    const def = personOf(id);
    const now = stopAndPrior(def, this.g.people.clock);
    if (!now) return null;
    const places = this.g.world.index.places ?? {};
    const to = placeOf(now.stop);
    const from = placeOf(now.prior);
    const toAt = places[to.map]?.spots[to.spot];
    if (!toAt) return null;
    const there = { stop: now.stop, map: to.map, at: toAt as [number, number], settled: true };
    const fromAt = places[from.map]?.spots[from.spot];
    if (!fromAt || (from.map === to.map && from.spot === to.spot)) return there;
    const route = routeOf(places, this.origins(), { map: from.map, at: fromAt }, { map: to.map, at: toAt });
    if (!route) return there;
    const length = routeLength(places, this.origins(), route);
    const hours = Math.min(length / ((DAY_WALK * DAY_SECONDS) / 24), DAY_TRIP_HOURS);
    const share = hours > 0 ? (this.g.people.clock - stopSince(def, this.g.people.clock)!) / hours : 1;
    const { at, next } = share >= 1 ? { at: route[route.length - 1], next: route.length } : alongRoute(places, this.origins(), route, length * Math.max(0, share));
    // Where they came into the map they are in, and from which map.
    let k = Math.min(next, route.length) - 1;
    while (k > 0 && route[k - 1].map === at.map) k--;
    const entry = k > 0 ? { at: route[k].at as [number, number], from: route[k - 1].map } : undefined;
    if (share >= 1) return { ...there, entry };
    return { stop: now.stop, map: at.map, at: at.at as [number, number], settled: false, entry };
  }

  /** Puts someone with a day where the clock has them, if that is in a live map and they are
   *  not about already (nor dead, nor in the party, nor gone out of that map this stop).
   *  `unseen`: not where the player would see them appear. */
  private placePerson(id: string, unseen: boolean): void {
    if (this.g.people.all[id]?.dead || this.g.party.has(id) || this.g.npcs.some((n) => n.who?.id === id)) return;
    const w = this.whereNow(id);
    if (!w || !this.state.live.has(w.map)) return;
    const gone = this.gone.get(id);
    if (gone && gone.stop !== w.stop) this.gone.delete(id);
    else if (gone && gone.map === w.map) return;
    const region = this.g.regionById(w.map);
    if (!region) return;
    let at = w.settled ? this.spotPoint(placeOf(w.stop).spot, region) : this.g.world.nearestClear(region.at(w.at), 0.4);
    let settled = w.settled;
    if (at && unseen && this.g.onScreen(at)) {
      // In sight: only by the way they came in from a room, or a map not about, as if they
      // had just come through it, walking on.
      const entry = w.entry ?? this.homecoming(id, w.map);
      if (!entry || this.state.live.has(entry.from)) return;
      at = this.g.world.nearestClear(region.at(entry.at), 0.4);
      settled = false;
    }
    if (!at) return;
    this.spawnPerson(id, w.stop, at, settled, region.id);
  }

  /** The way someone of the company's comes into a room, who has just come home from work. */
  private homecoming(id: string, map: string): { at: [number, number]; from: string } | undefined {
    const from = backSince(id, this.g.people.clock - DAY_TRIP_HOURS);
    const way = from ? nextWay(this.g.world.index.places ?? {}, map, from) : null;
    return way ? { at: way.at, from: way.to } : undefined;
  }

  /** Someone with a day, at a point in a map: settled there (in bed, if their stop is sleep;
   *  seated, if it is a seat), or walking on toward their stop (steer). */
  private spawnPerson(id: string, stop: Stop, at: Vec2, settled: boolean, region: string): void {
    const def = personOf(id);
    const key = def.looks!.kind as SheetKey;
    // Not loaded yet: it loads, and the next look at the day brings them.
    if (!this.g.dressedIn(key, def.looks!.variant ?? "base")) return;
    const names = variantNames(this.g.sheets[key]!);
    const want = def.looks!.variant ?? "base";
    const npc = this.makeNpc(key, at, names.includes(want) ? want : "base", { id, def }, region);
    npc.c.pos = { ...at };
    npc.day = { stop, out: false };
    const brain = npc.brain as AnimalBrain;
    brain.keep = { wander: stop.wander, acts: stop.acts };
    this.g.npcs.push(npc);
    if (!settled) this.steer(npc);
    else if (stop.sleep) this.lieDown(npc, stop);
    else if (stop.sit) this.sitDown(npc, stop);
  }

  /**
   * Sends someone with a day on toward their stop from the map they are in: to its place, if
   * it is this map; else to the way out toward it. Where that way crosses an edge into a
   * placed outdoor map, they walk on over the seam (paths cross it) toward the way after it,
   * or the place; otherwise (a door, a map not placed) they go out by it and are gone
   * (`day.out`), carried on by the clock.
   */
  private steer(npc: Npc): void {
    const stop = npc.day?.stop;
    if (!stop) return;
    const brain = npc.brain as AnimalBrain;
    const places = this.g.world.index.places ?? {};
    const { map, spot } = placeOf(stop);
    const cur = this.homeOf(npc);
    const here = this.g.regionById(cur);
    const toPlace = (r: Region) => {
      const at = this.spotPoint(spot, r);
      npc.day!.out = false;
      if (!at) return;
      npc.home = at;
      brain.home = at;
      brain.goTo(at);
    };
    if (!here) return;
    if (cur === map) return toPlace(here);
    const local = here.toLocal(npc.c.pos);
    const way = nextWay(places, cur, map, [local.x, local.y]);
    if (!way) {
      npc.day!.out = true;
      brain.goTo(this.g.awayFromPlayer(npc.c));
      return;
    }
    const next = this.g.world.placed(way.to);
    if (next && !here.data.interior && !next.data.interior) {
      if (way.to === map) return toPlace(next);
      const on = nextWay(places, way.to, map);
      if (on) {
        npc.day!.out = false;
        brain.goTo(this.g.world.nearestClear(next.at(on.at), 0.4));
        return;
      }
    }
    npc.day!.out = true;
    brain.goTo(this.g.world.nearestClear(here.at(way.at), 0.4));
  }

  /**
   * Looks at the clock for everyone with a day. Someone whose stop has changed sets off for
   * the new one (steer), map to map; someone whom the clock has in a live map and who is not
   * about is put there, out of sight (placePerson). Those who reach their bed lie down; those
   * who go out by a door, or into a map not placed, are gone (the clock carries them on).
   */
  keepDays(): void {
    if (!this.g.world.here || !this.g.player) return;
    this.g.tendVisitors();
    for (const n of [...this.g.npcs]) if (n.day && n.leaving === undefined && n.who && !keepsDays(personOf(n.who.id) ?? n.who.def) && !this.g.party.has(n.who.id)) this.seeOff(n);
    for (const [id, def] of folk()) {
      if (!keepsDays(def) || !def.looks || this.g.people.all[id]?.dead || this.g.party.has(id)) continue;
      let npc = this.g.npcs.find((n) => n.who?.id === id);
      if (npc && def.work) npc = this.recast(npc, def);
      if (!npc) {
        if (this.dayPlaced) this.placePerson(id, true);
        continue;
      }
      if (!npc.day || !(npc.brain instanceof AnimalBrain) || !npc.c.alive) continue;
      const stop = stopNow(def, this.g.people.clock)!;
      const brain = npc.brain;
      // Outdoors, the map they are in now (they walk from one to the next).
      const standing = this.g.region.data.interior ? null : this.g.world.regionAt(npc.c.pos.x, npc.c.pos.y);
      if (standing) npc.region = standing.id;
      // Woken, or brought to their feet, by a blow.
      if (npc.bed && npc.c.hp < npc.c.maxHp) this.wakeUp(npc);
      if (npc.seat && npc.c.hp < npc.c.maxHp) this.standUp(npc);
      if (npc.day.stop !== stop) {
        npc.day.stop = stop;
        if (npc.bed) this.wakeUp(npc);
        if (npc.seat) this.standUp(npc);
        brain.keep = { wander: stop.wander, acts: stop.acts };
        this.steer(npc);
        continue;
      }
      // Held up too long, or lost: out of sight, they are simply there (or gone).
      if (brain.goal && (brain.travelled > DAY_WALK_LIMIT || brain.lost > 4) && !this.g.onScreen(npc.c.pos)) {
        if (!npc.day.out) {
          npc.c.pos = { ...brain.goal };
          brain.goal = null;
        }
        brain.arrived = true;
      }
      if (!brain.arrived) continue;
      brain.arrived = false;
      if (npc.day.out) {
        this.gone.set(id, { stop, map: this.homeOf(npc) });
        this.removeNpc(npc);
        continue;
      }
      // At a way over a seam: on toward the place from the map they have come into.
      const now = this.g.region.data.interior ? null : this.g.world.regionAt(npc.c.pos.x, npc.c.pos.y);
      if (now && now.id !== placeOf(stop).map) {
        npc.region = now.id;
        this.steer(npc);
      } else if (stop.sleep) this.lieDown(npc, stop);
      else if (stop.sit) this.sitDown(npc, stop);
    }
  }

  /** A townsperson who has come to work for the player, or left: from now on they are drawn from the other sheet
   *  (ARMED), with a kit or without, where they stand. Not while the player talks with them. */
  private recast(old: Npc, def: PersonDef): Npc {
    const key = def.looks!.kind as SheetKey;
    if ((old.key === key && !old.kit === !def.companion) || !old.c.alive || this.g.talkingTo(old)) return old;
    if (!this.g.dressedIn(key, coloursOf(def))) return old;
    if (old.seat) this.standUp(old);
    if (old.bed) this.wakeUp(old);
    const npc = this.makeNpc(key, old.home, coloursOf(def), { id: old.who!.id, def }, old.region);
    npc.c.pos = { ...old.c.pos };
    npc.c.anim.facing = old.c.anim.facing;
    npc.day = { stop: null, out: false };
    npc.leaving = old.leaving;
    this.g.brains.delete(old.c);
    this.g.npcs[this.g.npcs.indexOf(old)] = npc;
    return npc;
  }

  /** A visitor whose stay is over (visitors.ts), or someone who has left the player's company or is
   *  off out to work for it, goes: at once, out of sight; else they walk to the door, or off, and
   *  are gone (Npc.leaving). */
  private seeOff(n: Npc): void {
    if (!n.c.alive || !(n.brain instanceof AnimalBrain) || !this.g.onScreen(n.c.pos)) {
      if (n.c.alive) this.removeNpc(n);
      return;
    }
    if (n.bed) this.wakeUp(n);
    if (n.seat) this.standUp(n);
    n.day = undefined;
    n.leaving = LEAVING_SECS;
    n.brain.keep = { wander: 0.5 };
    const places = this.g.world.index.places ?? {};
    const region = this.g.regionById(this.homeOf(n));
    const links = region?.data.interior ? places[region.id]?.links ?? [] : [];
    const door = links.find((l) => !places[l.to]?.interior) ?? links[0];
    n.brain.goTo(door ? this.g.world.nearestClear(region!.at(door.at), 0.4) : this.g.awayFromPlayer(n.c));
  }

  /** Everyone with a day put straight where it has them now (after the clock jumps). */
  resetDays(): void {
    this.g.tendVisitors();
    for (const n of this.g.npcs.filter((n) => n.day && !this.g.party.has(n.who!.id))) this.removeNpc(n);
    this.gone.clear();
    this.placePeople();
  }

  /** A spot in a region (the player's by default), as somewhere to stand: beside it, if it
   *  is a bed. */
  private spotPoint(spot: string, region = this.g.region): Vec2 | null {
    const sp = region.spots?.[spot];
    return sp ? this.g.world.nearestClear({ x: sp[0], y: sp[1] }, 0.35) : null;
  }

  /** Someone gone from this map (walked out). */
  removeNpc(npc: Npc): void {
    if (this.g.talking?.npc === npc) this.g.endTalk();
    if (this.g.talkTarget === npc) this.g.talkTarget = null;
    this.g.npcs = this.g.npcs.filter((n) => n !== npc);
    this.g.brains.delete(npc.c);
    this.g.barks = this.g.barks.filter((b) => b.c !== npc.c);
  }

  /** The region a stop's place is in, if it is placed. */
  private stopRegion(stop: Stop): Region | null {
    return this.g.regionById(placeOf(stop).map);
  }

  /** Into bed (the stop's place, in its map): lying on their back along it, head on the
   *  pillow, still until woken. */
  private lieDown(npc: Npc, stop: Stop): void {
    const spot = placeOf(stop).spot;
    const bed = this.stopRegion(stop)?.standing.find((p) => p.id === spot && isBed(p));
    if (!bed || !(npc.brain instanceof AnimalBrain)) return;
    npc.bed = bed;
    npc.brain.asleep = true;
    npc.brain.goal = null;
    const c = npc.c;
    c.moveDir = { x: 0, y: 0 };
    // The pose is the sheet's sleep (one frame: flat on the back, arms at the sides, the head
    // away from the facing and laid for the pillow when the ground point is the bed's middle),
    // or else the death clip's last frame, a little toward the pillow (that fallen body is
    // centred, and its head falls short of the pillow in some facings). A bed's pillow is at
    // its own -x end, so face its +x end.
    const along = yawOffset(1, 0, bed.variant.yaw);
    const posed = c.anim.hasState("sleep");
    const up = posed ? 0 : SLEEPER_UP;
    c.pos = { x: bed.pos.x - along.x * up, y: bed.pos.y - along.y * up };
    c.anim.facing = facingFor(along.x, along.y, c.anim.facing);
    if (posed) c.anim.set("sleep");
    else if (c.anim.hasState("death")) {
      c.anim.set("death");
      c.anim.frame = c.anim.anim.frames.length - 1;
      c.anim.finished = true;
    }
  }

  /** Up out of bed, standing beside it. */
  wakeUp(npc: Npc): void {
    const bed = npc.bed;
    if (!bed) return;
    npc.bed = undefined;
    if (npc.brain instanceof AnimalBrain) npc.brain.asleep = false;
    npc.c.anim.set("idle");
    npc.c.pos = this.g.world.nearestClear(bed.pos, npc.c.radius);
  }

  /** Down on a seat: exactly on the spot, facing the spot's way (or the nearest table), in
   *  the sit state; the stool or bench under them is remembered for drawing order. */
  private sitDown(npc: Npc, stop: Stop): void {
    const spot = placeOf(stop).spot;
    const region = this.stopRegion(stop);
    const sp = region?.spots?.[spot];
    const c = npc.c;
    if (!sp || !(npc.brain instanceof AnimalBrain) || !c.anim.hasState("sit")) return;
    const at = { x: sp[0], y: sp[1] };
    c.moveDir = { x: 0, y: 0 };
    c.pos = at;
    const near = (names: string[], r: number) => {
      let best: Prop | null = null;
      let bestD = r;
      for (const p of region!.standing) {
        if (!names.includes(p.asset.meta.furniture ?? "")) continue;
        const d = Math.hypot(p.pos.x - at.x, p.pos.y - at.y);
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      }
      return best;
    };
    const face = region!.faces[spot] as Facing | undefined;
    const table = face ? null : near(["table", "desk"], 2.5);
    if (face) c.anim.facing = face;
    else if (table) c.anim.facing = facingFor(table.pos.x - at.x, table.pos.y - at.y, c.anim.facing);
    c.anim.set("sit");
    npc.brain.seated = true;
    npc.brain.goal = null;
    npc.seat = { prop: near(["stool", "bench", "chair"], 1.0) };
  }

  /** Furniture has been moved in a room: whoever is in bed or on a seat goes with it, whoever was on the way to a place
   *  goes to where it is now, and nobody is left standing in anything. */
  refurnished(region: Region): void {
    for (const n of this.g.npcs) {
      if (!n.c.alive) continue;
      const stop = n.day?.stop;
      if (stop && placeOf(stop).map === region.id && n.brain instanceof AnimalBrain) {
        if (n.bed) this.lieDown(n, stop);
        else if (n.seat) this.sitDown(n, stop);
        else if (this.homeOf(n) === region.id) this.steer(n);
      }
      if (!n.bed && !n.seat && region.holds(n.c.pos.x, n.c.pos.y)) n.c.pos = this.g.world.nearestClear(n.c.pos, n.c.radius);
    }
  }

  /** Up off the seat, standing clear of it. */
  standUp(npc: Npc): void {
    if (!npc.seat) return;
    npc.seat = undefined;
    if (npc.brain instanceof AnimalBrain) npc.brain.seated = false;
    npc.c.anim.set("idle");
    npc.c.pos = this.g.world.nearestClear(npc.c.pos, npc.c.radius);
  }
}
