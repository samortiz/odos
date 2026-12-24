// The furniture of the player's own buildings, which they can move about (docs/company.md, Moving furniture): what can be
// moved and what its move is saved under, how each kind stands (on the floor, against a far wall, flat as a rug), and
// the places people sit, sleep and stand at, which go with it. The moving itself is Game's (furnish, placeAt).

import { HOUSE_FIXED } from "./data/company";
import { type Facing, facingFor, facingVector, HALF_W, type Vec2 } from "./iso";
import type { CompiledMap } from "./mapdata";
import { type Prop, yawOffset } from "./props";
import type { Region } from "./world";

/** A place people use that goes with a piece of furniture. */
interface Held {
  spot: string;
  /** Where it is from the middle of the piece, and which way it faces, with the piece at yaw 0. */
  x: number;
  y: number;
  face?: Vec2;
  /** Someone sits there; `table`: at a table or a desk, as the house has it. */
  seat?: boolean;
  table?: boolean;
}

/** What makes a prop a piece of furniture the player can move (Prop.piece). */
export interface Piece {
  /** What its move is saved under (Chests.move): its id in the map, or its asset and which of them it is. A room made
   *  larger lists what the smaller one has in the same order, so a move holds there too. */
  key: string;
  /** Where the house has it. */
  house: { at: Vec2; yaw: number };
  /** How it stands: against a far wall, its middle `off` metres from it; flat on the floor; or anywhere. */
  stands: "wall" | "flat" | "floor";
  off: number;
  holds: Held[];
}

const SEATS = ["stool", "bench", "chair"];
const TABLES = ["table", "desk"];
/** How near a seat's middle a table's edge is, for someone to be sitting at it (metres). */
const AT_TABLE = 0.9;
/** How far off someone stands who stands before something (a hearth, a counter). */
const BEFORE = 2.2;

const kindOf = (p: Prop) => p.asset.meta.furniture ?? "";

/** The box a prop takes up on the floor, before it is turned: what it blocks, or for what blocks nothing, its picture's
 *  (a rug's from its width, which is both its sides'; a hanging's is as long as its picture is wide). */
export function floorBox(p: Prop): [number, number] {
  const m = p.asset.meta;
  if (m.collision_box) return m.collision_box;
  if (m.collision_radius) return [m.collision_radius * 2, m.collision_radius * 2];
  if (m.decor) return [p.variant.w / HALF_W / 2, p.variant.w / HALF_W / 2];
  return kindOf(p) === "hanging" ? [0, p.variant.w / HALF_W] : [0.6, 0.6];
}

/** Whether a point is within `room` metres of a prop's box, stood at a spot and turned. */
export function covers(box: number[], at: Vec2, yaw: number, q: Vec2, room: number): boolean {
  const o = yawOffset(q.x - at.x, q.y - at.y, -yaw);
  return Math.abs(o.x) < box[0] / 2 + room && Math.abs(o.y) < box[1] / 2 + room;
}

/** Whether something someone could be at stands before a point, looking a way. */
function before(props: Prop[], kinds: string[], from: Vec2, dir: Vec2, reach: number): Prop | undefined {
  for (let d = 0.2; d <= reach; d += 0.1) {
    const q = { x: from.x + dir.x * d, y: from.y + dir.y * d };
    const hit = props.find((p) => kinds.includes(kindOf(p)) && covers(floorBox(p), p.pos, p.variant.yaw, q, 0.02));
    if (hit) return hit;
  }
  return undefined;
}

/** Marks what can be moved in a room of the player's, as the house has it: before anything of theirs is put where they
 *  put it. */
export function markFurniture(region: Region, props: Prop[], data: CompiledMap): void {
  const seen: Record<string, number> = {};
  const pieces: Prop[] = [];
  for (const p of props) {
    const asset = data.propAssets[data.props[p.index! * 4]].split("?")[0];
    if (kindOf(p) === "wall" || HOUSE_FIXED.includes(asset)) continue;
    const key = p.id ?? `${asset}_${(seen[asset] = (seen[asset] ?? 0) + 1)}`;
    const wall = kindOf(p) === "hanging" || kindOf(p) === "hearth";
    p.piece = {
      key, house: { at: { ...p.pos }, yaw: p.variant.yaw }, stands: wall ? "wall" : p.asset.meta.decor ? "flat" : "floor",
      off: wall ? (p.variant.yaw === 0 ? p.pos.x : p.pos.y) : 0, holds: [],
    };
    pieces.push(p);
  }
  for (const [spot, [x, y]] of Object.entries(region.spots)) {
    const at = { x, y };
    const face = region.faces[spot] && facingVector(region.faces[spot]);
    const seat = pieces.filter((p) => SEATS.includes(kindOf(p)) && covers(floorBox(p), p.pos, p.variant.yaw, at, 0.15))
      .sort((a, b) => Math.hypot(a.pos.x - x, a.pos.y - y) - Math.hypot(b.pos.x - x, b.pos.y - y))[0];
    const holder = pieces.find((p) => p.id === spot) ?? seat ?? (face && before(pieces, ["hearth", "counter"], at, face, BEFORE))
      ?? pieces.find((p) => kindOf(p) === spot);
    if (!holder) continue;
    const yaw = holder.variant.yaw;
    const o = yawOffset(x - holder.pos.x, y - holder.pos.y, -yaw);
    holder.piece!.holds.push({
      spot, x: o.x, y: o.y, face: face && yawOffset(face.x, face.y, -yaw),
      ...(holder === seat ? { seat: true, table: !!face && !!before(pieces, TABLES, at, face, AT_TABLE) } : {}),
    });
  }
}

/** The places that go with a piece, were it stood somewhere (a seat's facing is settled by settleSpots). */
export function spotsWith(p: Prop, at: Vec2, yaw: number): { spot: string; at: Vec2 }[] {
  return (p.piece?.holds ?? []).map((h) => {
    const o = yawOffset(h.x, h.y, yaw);
    return { spot: h.spot, at: { x: at.x + o.x, y: at.y + o.y } };
  });
}

/** Puts a room's places where its furniture is now. Whoever sits at a table goes on facing one: with none before them
 *  now, they turn to one behind them, or on a stool to one at either side. */
export function settleSpots(region: Region): void {
  for (const p of region.props) {
    for (const h of p.piece?.holds ?? []) {
      const yaw = p.variant.yaw;
      const o = yawOffset(h.x, h.y, yaw);
      const at = { x: p.pos.x + o.x, y: p.pos.y + o.y };
      region.spots[h.spot] = [at.x, at.y];
      if (!h.face) continue;
      let to = yawOffset(h.face.x, h.face.y, yaw);
      if (h.table && kindOf(p) !== "chair") {
        const ways = [to, { x: -to.x, y: -to.y }, ...(kindOf(p) === "stool" ? [{ x: -to.y, y: to.x }, { x: to.y, y: -to.x }] : [])];
        to = ways.find((w) => before(region.standing, TABLES, at, w, AT_TABLE)) ?? to;
      }
      region.faces[h.spot] = facingFor(to.x, to.y, region.faces[h.spot] as Facing);
    }
  }
}

/** Where a piece goes for a point on the floor: what stands against a wall, to the far wall it is nearer (a point up on
 *  a wall is under the floor behind it), turned to have its back there; anything else, to the point. */
export function standAt(p: Prop, region: Region, at: Vec2, yaw: number): { at: Vec2; yaw: number } {
  if (p.piece?.stands !== "wall") return { at, yaw };
  const l = region.toLocal(at);
  const under = Math.min(0, l.x, l.y);
  const [x, y] = [l.x - under, l.y - under];
  const half = floorBox(p)[1] / 2 + 0.05;
  const along = (v: number) => Math.min(region.size - half, Math.max(half, v));
  const { off } = p.piece;
  return x < y ? { at: region.at([off, along(y)]), yaw: 0 } : { at: region.at([along(x), off]), yaw: 270 };
}
