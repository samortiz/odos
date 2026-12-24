// Props on a map: the compiled map's prop list turned into sprites the game can draw, with
// their collision added to the map.
//
// Footprints, collision boxes and door points are given at yaw 0 in the asset's JSON; each
// variant is rendered at a yaw, so they are turned to match it here (yawOffset). Most yaws
// are whole quarter turns; a building at yaw 315 faces straight south (down the screen),
// its footprint turned 45 degrees: it blocks with a turned box, and since its walls then
// lie square to the screen it is drawn as one slice at the depth of its front wall.
//
// Structures (buildings, mountains) are cut into depth slices: one column of the sprite per
// diagonal of the footprint, each sorted by the depth of the footprint's front edge in that
// column, so a character beside a long hall is in front of one end and behind the other.
//
// Props with states (a gate) can change: setState swaps the variant and the collision.
//
// A prop's position is in world metres; its blockers live in its region's GameMap, in that
// map's own coordinates, so the functions that change them take the region (`Ground`).

import { HALF_W, type Vec2 } from "./iso";
import { assetOf, baseVariants, type Landscape, type LandscapeAsset, type VariantMeta } from "./landscape";
import type { Blocker, GameMap } from "./map";
import type { CompiledMap } from "./mapdata";
import type { Rock } from "./rocks";
import type { Piece } from "./furnish";

export interface Slice {
  /** Sprite columns, in pixels from the sprite's left edge. */
  x0: number;
  x1: number;
  depth: number;
}

export interface Prop {
  asset: LandscapeAsset;
  variant: VariantMeta;
  pos: Vec2;
  /** Current opacity while faded (1 = solid); eased toward its target each frame. */
  alpha: number;
  /** Its place in the map's prop list (what People.foraged keys a gathered plant by). */
  index?: number;
  /** The map it was placed on (its region's id). */
  region?: string;
  /** Put down by the game, not the map (a spider's lair): taken away when the map is left. */
  added?: boolean;
  /** Its id in the map, for props that can change state. */
  id?: string;
  state?: string;
  /** A signpost's ways, shown when it is clicked. */
  sign?: string;
  /** A chest's tier of treasure (CHEST_LOOT), put in it when it is first opened. */
  loot?: string;
  slices?: Slice[];
  blockers?: Blocker[];
  /** Something of the player's to work at (Chests.fixtures): its item. */
  fixture?: string;
  /** A piece of furniture in a building of the player's, which they can move (furnish.ts). */
  piece?: Piece;
  /** The rock standing in a boulder's place (rocks.ts). */
  rock?: Rock;
}

/** Where props stand: a region's map and the world position of its (0, 0) (world.ts, Region). */
export interface Ground {
  map: GameMap;
  origin: Vec2;
}

export interface WorldBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** A yaw-0 offset (metres along the asset's x and y) turned to a variant's yaw. A render
 *  yaw turns the model counter-clockwise in Blender, which is clockwise in the game's x, y
 *  (the game's y is Blender's -y). */
export function yawOffset(x: number, y: number, yaw: number): Vec2 {
  const a = (yaw * Math.PI) / 180;
  const snap = (v: number) => (Math.abs(v - Math.round(v)) < 1e-9 ? Math.round(v) : v);
  const c = snap(Math.cos(a));
  const s = snap(Math.sin(a));
  return { x: x * c + y * s, y: -x * s + y * c };
}

/** How far back a room's wall sections are drawn: behind anything set against the wall or hung on
 *  it, which can be wider than the metre of wall it stands at. */
const WALL_BACK = 1.4;
/** The same for a solid block of wall (walls.ts, layBlocks), a metre through: less, so that whoever is
 *  behind it is still drawn behind it. */
const BLOCK_BACK = 0.6;

/** A standing prop's sort depth. */
export function propDepth(p: Prop): number {
  const m = p.asset.meta;
  return p.pos.x + p.pos.y - (m.furniture !== "wall" ? 0 : m.collision_box ? WALL_BACK : BLOCK_BACK);
}

/** Is a yaw a whole quarter turn (walls along the world axes)? */
export function squareYaw(yaw: number): boolean {
  return Math.round(yaw) % 90 === 0;
}

/** A structure's footprint corners in the world. */
function footprintCorners(asset: LandscapeAsset, v: VariantMeta, pos: Vec2, inset = 0): Vec2[] | null {
  const st = asset.meta.structure;
  if (!st) return null;
  const hx = st.footprint[0] / 2 - inset;
  const hy = st.footprint[1] / 2 - inset;
  return [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]].map(([x, y]) => {
    const o = yawOffset(x, y, v.yaw);
    return { x: pos.x + o.x, y: pos.y + o.y };
  });
}

/** A structure's footprint in the world (its bounding box, for a turned one), or null for
 *  other props. */
export function footprintBox(asset: LandscapeAsset, v: VariantMeta, pos: Vec2): WorldBox | null {
  const corners = footprintCorners(asset, v, pos);
  if (!corners) return null;
  const xs = corners.map((c) => c.x);
  const ys = corners.map((c) => c.y);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

/** A structure's own collision boxes in the world (structure.boxes), or null when it blocks
 *  its whole footprint. Each is the box's four corners, and its axis box when the yaw is a
 *  quarter turn. */
function partBoxes(asset: LandscapeAsset, v: VariantMeta, pos: Vec2): { corners: Vec2[]; box: WorldBox }[] | null {
  const boxes = asset.meta.structure?.boxes;
  if (!boxes?.length) return null;
  return boxes.map(([x0, y0, x1, y1]) => {
    const corners = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => {
      const o = yawOffset(x, y, v.yaw);
      return { x: pos.x + o.x, y: pos.y + o.y };
    });
    const xs = corners.map((c) => c.x);
    const ys = corners.map((c) => c.y);
    return { corners, box: { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) } };
  });
}

/** How far toward the viewer an axis box reaches along one screen column (x - y = k), as a
 *  depth (x + y), or null where the column misses it. */
function boxFront(b: WorldBox, k: number): number | null {
  if (k < b.x0 - b.y1 || k > b.x1 - b.y0) return null;
  return k <= b.x1 - b.y1 ? 2 * b.y1 + k : 2 * b.x1 - k;
}

/** A mountain's foot circles in the world, if it has them. */
export function footCircles(asset: LandscapeAsset, v: VariantMeta, pos: Vec2): { x: number; y: number; r: number }[] | null {
  const circles = asset.meta.structure?.circles;
  if (!circles?.length) return null;
  return circles.map(([x, y, r]) => {
    const o = yawOffset(x, y, v.yaw);
    return { x: pos.x + o.x, y: pos.y + o.y, r };
  });
}

/** What a prop blocks: an axis box, a turned box (a building facing south), or nothing
 *  beyond its collision radius (a mountain's foot circles are handled apart). */
export type Shape =
  | { kind: "box"; box: WorldBox }
  | { kind: "turned"; x: number; y: number; ux: number; uy: number; hu: number; hv: number }
  | null;

export function collisionShape(asset: LandscapeAsset, v: VariantMeta, pos: Vec2): Shape {
  const m = asset.meta;
  if (v.state && m.states && m.states[v.state]?.blocks_movement === false) return null;
  let size: [number, number] | null = null;
  if (m.structure) {
    const inset = m.structure.inset ?? 0.25;
    size = [m.structure.footprint[0] - 2 * inset, m.structure.footprint[1] - 2 * inset];
  } else if (m.collision_box) size = m.collision_box;
  if (!size) return null;
  const u = yawOffset(1, 0, v.yaw);
  if (!squareYaw(v.yaw)) return { kind: "turned", x: pos.x, y: pos.y, ux: u.x, uy: u.y, hu: size[0] / 2, hv: size[1] / 2 };
  const half = yawOffset(size[0] / 2, size[1] / 2, v.yaw);
  const hx = Math.abs(half.x);
  const hy = Math.abs(half.y);
  return { kind: "box", box: { x0: pos.x - hx, y0: pos.y - hy, x1: pos.x + hx, y1: pos.y + hy } };
}

/** A structure's door points in the world (or a stair's, a ladder's), with the direction that
 *  walks in. */
export function doorPoints(asset: LandscapeAsset, v: VariantMeta, pos: Vec2): { x: number; y: number; in: Vec2 }[] {
  return (asset.meta.structure?.doors ?? asset.meta.doors ?? []).map((d) => {
    const at = yawOffset(d.x, d.y, v.yaw);
    return { x: pos.x + at.x, y: pos.y + at.y, in: yawOffset(d.in[0], d.in[1], v.yaw) };
  });
}

/** A structure's chimney flues in the world: ground point and height in metres. */
export function chimneyPoints(asset: LandscapeAsset, v: VariantMeta, pos: Vec2): { x: number; y: number; z: number }[] {
  return (asset.meta.structure?.chimneys ?? []).map(([x, y, z]) => {
    const at = yawOffset(x, y, v.yaw);
    return { x: pos.x + at.x, y: pos.y + at.y, z };
  });
}

/** How far toward the viewer a character may stand inside a slice's depth and still be
 *  drawn in front: less than a body's diameter (so one behind a corner stays behind), more
 *  than the width of its sprite past its feet (so an arm never slips behind the next column). */
const SLICE_SLACK = 0.4;

/**
 * Depth slices for a structure: one sprite column per diagonal of its footprint, each at the
 * depth of the front edge of its collision box in that column (not of the footprint: a body
 * can stand between the two, and would be drawn behind a wall it stands in front of).
 */
export function sliceStructure(asset: LandscapeAsset, v: VariantMeta, pos: Vec2): Slice[] | undefined {
  const outer = footprintBox(asset, v, pos);
  if (!outer) return undefined;
  const circles = footCircles(asset, v, pos);
  if (circles) return sliceCircles(outer, circles, v, pos);
  const inset = asset.meta.structure!.inset ?? 0.25;
  const parts = partBoxes(asset, v, pos);
  if (!squareYaw(v.yaw)) {
    // Turned 45 degrees: its walls lie square to the screen. Seen from the front only its
    // front wall and roof show, and a body beside it is beside, not behind: one slice at the
    // depth of its back wall, so only bodies behind that are drawn before it.
    const corners = parts ? parts.flatMap((p) => p.corners) : footprintCorners(asset, v, pos, inset)!;
    return [{ x0: 0, x1: v.w, depth: Math.min(...corners.map((c) => c.x + c.y)) + 0.3 }];
  }
  if (parts) return sliceParts(outer, parts.map((p) => p.box), v, pos);
  const foot = { x0: outer.x0 + inset, y0: outer.y0 + inset, x1: outer.x1 - inset, y1: outer.y1 - inset };
  const k0 = foot.x0 - foot.y1; // x - y across the footprint, screen x / HALF_W
  const k1 = foot.x1 - foot.y0;
  const front = foot.x1 - foot.y1; // where the front corner is
  const kc = pos.x - pos.y;
  const columns = Math.round(k1 - k0);
  const slices: Slice[] = [];
  for (let j = 0; j < columns; j++) {
    const a = k0 + j;
    const b = a + 1;
    // The deepest front-edge point in the column: the front corner if it lies inside.
    const k = Math.max(a, Math.min(b, front));
    const depth = k <= front ? 2 * foot.y1 + k : 2 * foot.x1 - k;
    const x0 = j === 0 ? 0 : Math.round((a - kc) * HALF_W + v.anchor[0]);
    const x1 = j === columns - 1 ? v.w : Math.round((b - kc) * HALF_W + v.anchor[0]);
    // Clamp to the sprite before checking the width: a footprint can be wider on screen than
    // its sprite (a mountain squeezed to fit it), and a slice outside the sprite would read
    // the atlas beside it.
    const left = Math.max(0, Math.min(v.w, x0));
    const right = Math.max(0, Math.min(v.w, x1));
    if (right > left) slices.push({ x0: left, x1: right, depth: depth - SLICE_SLACK });
  }
  return slices;
}

/** Slices for a structure that blocks with its own boxes (structure.boxes): in each column,
 *  the deepest front-edge point of any box there (behind everything where none reaches). */
function sliceParts(outer: WorldBox, boxes: WorldBox[], v: VariantMeta, pos: Vec2): Slice[] {
  const k0 = outer.x0 - outer.y1;
  const columns = Math.round(outer.x1 - outer.y0 - k0);
  const kc = pos.x - pos.y;
  const slices: Slice[] = [];
  for (let j = 0; j < columns; j++) {
    const a = k0 + j;
    const b = a + 1;
    let depth = outer.x0 + outer.y0;
    for (const box of boxes) {
      // A box's front edge is deepest at its front corner, or the column's end nearest it.
      const k = Math.max(a, Math.min(b, box.x1 - box.y1));
      const d = boxFront(box, k) ?? boxFront(box, Math.max(a, box.x0 - box.y1)) ?? boxFront(box, Math.min(b, box.x1 - box.y0));
      if (d !== null) depth = Math.max(depth, d);
    }
    const x0 = j === 0 ? 0 : Math.round((a - kc) * HALF_W + v.anchor[0]);
    const x1 = j === columns - 1 ? v.w : Math.round((b - kc) * HALF_W + v.anchor[0]);
    const left = Math.max(0, Math.min(v.w, x0));
    const right = Math.max(0, Math.min(v.w, x1));
    if (right > left) slices.push({ x0: left, x1: right, depth: depth - SLICE_SLACK });
  }
  return slices;
}

/** Slices for a mountain: in each column, the depth of the nearest-to-the-viewer point on
 *  any of its foot circles there (behind everything where no circle reaches). */
function sliceCircles(outer: WorldBox, circles: { x: number; y: number; r: number }[], v: VariantMeta, pos: Vec2): Slice[] {
  const k0 = outer.x0 - outer.y1;
  const columns = Math.round(outer.x1 - outer.y0 - k0);
  const kc = pos.x - pos.y;
  const slices: Slice[] = [];
  for (let j = 0; j < columns; j++) {
    const a = k0 + j;
    const b = a + 1;
    let depth = outer.x0 + outer.y0;
    for (const c of circles) {
      // Along a column (x - y = k) the circle's front point is at depth (cx + cy) plus
      // sqrt(2) times the half chord; the chord is longest at the k nearest the centre.
      const ck = c.x - c.y;
      const k = Math.max(a, Math.min(b, ck));
      const d = Math.abs(k - ck) / Math.SQRT2;
      if (d < c.r) depth = Math.max(depth, c.x + c.y + Math.SQRT2 * Math.sqrt(c.r * c.r - d * d));
    }
    const x0 = j === 0 ? 0 : Math.round((a - kc) * HALF_W + v.anchor[0]);
    const x1 = j === columns - 1 ? v.w : Math.round((b - kc) * HALF_W + v.anchor[0]);
    const left = Math.max(0, Math.min(v.w, x0));
    const right = Math.max(0, Math.min(v.w, x1));
    if (right > left) slices.push({ x0: left, x1: right, depth: depth - SLICE_SLACK });
  }
  return slices;
}

/**
 * How far toward the viewer a structure reaches along one screen column (x - y = k), as a
 * depth (x + y): the front of its collision there, or null where it has none. Characters are
 * sorted against a structure with this, at their own column: a slice's depth is the deepest
 * point across its width, which near a mountain's curving side can lie in front of someone
 * standing right against the rock.
 */
export function frontDepth(prop: Prop, k: number): number | null {
  const { asset, variant: v, pos } = prop;
  const outer = footprintBox(asset, v, pos);
  if (!outer) return null;
  const circles = footCircles(asset, v, pos);
  if (circles) {
    let best: number | null = null;
    for (const c of circles) {
      const d = Math.abs(k - (c.x - c.y)) / Math.SQRT2;
      if (d < c.r) best = Math.max(best ?? -Infinity, c.x + c.y + Math.SQRT2 * Math.sqrt(c.r * c.r - d * d));
    }
    return best;
  }
  const inset = asset.meta.structure!.inset ?? 0.25;
  const parts = partBoxes(asset, v, pos);
  if (!squareYaw(v.yaw)) {
    const corners = parts ? parts.flatMap((p) => p.corners) : footprintCorners(asset, v, pos, inset)!;
    return Math.min(...corners.map((c) => c.x + c.y)) + 0.3;
  }
  if (parts) {
    let best: number | null = null;
    for (const p of parts) {
      const d = boxFront(p.box, k);
      if (d !== null) best = Math.max(best ?? -Infinity, d);
    }
    return best;
  }
  const x0 = outer.x0 + inset;
  const y0 = outer.y0 + inset;
  const x1 = outer.x1 - inset;
  const y1 = outer.y1 - inset;
  if (k < x0 - y1 || k > x1 - y0) return null;
  return k <= x1 - y1 ? 2 * y1 + k : 2 * x1 - k;
}

/** The variant of the same seed and yaw that shows a state. */
function variantFor(asset: LandscapeAsset, v: VariantMeta, state: string): VariantMeta {
  return asset.meta.variants.find((o) => o.seed === v.seed && o.yaw === v.yaw && o.state === state) ?? v;
}

/** Adds a prop's blockers to its region's map, at its place in the map's own coordinates. */
function block(ground: Ground, prop: Prop): void {
  const { map, origin } = ground;
  const m = prop.asset.meta;
  const pos = { x: prop.pos.x - origin.x, y: prop.pos.y - origin.y };
  const circles = footCircles(prop.asset, prop.variant, pos);
  const parts = circles ? null : partBoxes(prop.asset, prop.variant, pos);
  const shape = circles || parts ? null : collisionShape(prop.asset, prop.variant, pos);
  if (circles) prop.blockers = circles.map((c) => map.addObstacle(c.x, c.y, c.r));
  else if (parts) {
    prop.blockers = parts.map(({ corners, box }) => {
      if (squareYaw(prop.variant.yaw)) return map.addBox(box.x0, box.y0, box.x1, box.y1);
      // A turned box: its centre, its first side's direction, and its half sizes.
      const [c0, c1, , c3] = corners;
      const cx = (corners[0].x + corners[2].x) / 2;
      const cy = (corners[0].y + corners[2].y) / 2;
      const lu = Math.hypot(c1.x - c0.x, c1.y - c0.y);
      const lv = Math.hypot(c3.x - c0.x, c3.y - c0.y);
      return map.addTurnedBox(cx, cy, (c1.x - c0.x) / lu, (c1.y - c0.y) / lu, lu / 2, lv / 2);
    });
  }
  else if (shape?.kind === "box") prop.blockers = [map.addBox(shape.box.x0, shape.box.y0, shape.box.x1, shape.box.y1)];
  else if (shape?.kind === "turned") prop.blockers = [map.addTurnedBox(shape.x, shape.y, shape.ux, shape.uy, shape.hu, shape.hv)];
  else if (m.collision_radius && !(prop.state && m.states?.[prop.state]?.blocks_movement === false)) {
    prop.blockers = [map.addObstacle(pos.x, pos.y, m.collision_radius)];
  } else prop.blockers = [];
}

/** Changes a prop's state: its sprite and what it blocks. */
export function setState(ground: Ground, prop: Prop, state: string): void {
  if (!prop.asset.meta.states?.[state]) return;
  for (const b of prop.blockers ?? []) ground.map.removeBlocker(b);
  prop.state = state;
  prop.variant = variantFor(prop.asset, prop.variant, state);
  prop.slices = sliceStructure(prop.asset, prop.variant, prop.pos);
  block(ground, prop);
}

/** Draws a prop as another asset, in a state of it: the same place, number and yaw order, with what
 *  the new one blocks. */
export function dress(ground: Ground, prop: Prop, asset: LandscapeAsset, state: string): void {
  for (const b of prop.blockers ?? []) ground.map.removeBlocker(b);
  // Its seed and yaw are told by its number among the plain variants, whichever asset it was.
  const was = baseVariants(prop.asset.meta);
  const now = baseVariants(asset.meta);
  const first = prop.asset.meta.variants.findIndex((v) => v.seed === prop.variant.seed && v.yaw === prop.variant.yaw);
  prop.variant = variantFor(asset, asset.meta.variants[now[Math.max(0, was.indexOf(first)) % now.length]], state);
  prop.asset = asset;
  prop.state = state;
  prop.slices = sliceStructure(asset, prop.variant, prop.pos);
  block(ground, prop);
}

/** A prop the game puts down (a fixture of the player's), not yet solid: setDown makes it so. Null if there is
 *  no such asset. */
export function newProp(landscape: Landscape, assetId: string, pos: Vec2, yaw: number, region: string): Prop | null {
  const asset = assetOf(landscape, assetId);
  if (!asset) return null;
  const state = asset.meta.default_state;
  const all = asset.meta.variants.filter((v) => v.state === state);
  return { asset, variant: all.find((v) => v.yaw === yaw) ?? all[0], pos: { ...pos }, alpha: 1, region, state };
}

/** Takes a prop's blockers off the map, while it is being moved (setDown puts them back). */
export function lift(ground: Ground, prop: Prop): void {
  for (const b of prop.blockers ?? []) ground.map.removeBlocker(b);
  prop.blockers = [];
}

/** The yaws a prop can be turned to (its variants of the same seed and state). */
export function yawsOf(prop: Prop): number[] {
  const v = prop.variant;
  return [...new Set(prop.asset.meta.variants.filter((o) => o.seed === v.seed && o.state === v.state).map((o) => o.yaw))].sort((a, b) => a - b);
}

/** Sets a prop down somewhere else, at a yaw it is drawn at (its variants'): its sprite,
 *  depth slices and blockers follow. A lifted one (lift) is solid again. */
export function setDown(ground: Ground, prop: Prop, pos: Vec2, yaw = prop.variant.yaw): void {
  lift(ground, prop);
  const v = prop.variant;
  prop.variant = prop.asset.meta.variants.find((o) => o.seed === v.seed && o.state === v.state && o.yaw === yaw) ?? v;
  prop.pos = { ...pos };
  prop.slices = sliceStructure(prop.asset, prop.variant, prop.pos);
  block(ground, prop);
}

/**
 * The compiled props as sprites, at world positions (the map's own plus `ground.origin`);
 * solid ones become blockers on the map. Unknown asset ids are skipped (the compiler reports
 * them). `saved` holds states changed in earlier visits, by prop id.
 */
export function placeProps(
  ground: Ground, landscape: Landscape, data: CompiledMap, saved: Record<string, string> = {},
  /** Only the props numbered from..until (to place a map over several frames). */
  from = 0, until = Infinity,
): Prop[] {
  const props: Prop[] = [];
  const named = new Map((data.named ?? []).filter((n) => n.prop >= from && n.prop < until).map((n) => [n.prop, n]));
  for (let i = from * 4; i < Math.min(data.props.length, until * 4); i += 4) {
    const asset = assetOf(landscape, data.propAssets[data.props[i]]);
    if (!asset) continue;
    let variant = asset.meta.variants[data.props[i + 1] % asset.meta.variants.length];
    const pos = { x: data.props[i + 2] + ground.origin.x, y: data.props[i + 3] + ground.origin.y };
    const prop: Prop = { asset, variant, pos, alpha: 1, index: i / 4, region: data.id };
    const n = named.get(i / 4);
    if (n) prop.id = n.id;
    if (n?.sign) prop.sign = n.sign;
    if (n?.loot) prop.loot = n.loot;
    if (asset.meta.states) {
      const state = (n && saved[n.id]) ?? n?.state ?? asset.meta.default_state ?? variant.state;
      if (state) {
        variant = variantFor(asset, variant, state);
        prop.variant = variant;
        prop.state = state;
      }
    }
    prop.slices = sliceStructure(asset, variant, pos);
    block(ground, prop);
    props.push(prop);
  }
  return props;
}
