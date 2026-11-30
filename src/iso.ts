// 2:1 isometric projection.
//
// World space: meters on the ground plane. +x points screen down-right (SE),
// +y points screen down-left (SW). One map tile = 1 m.
//
// The character sheets were rendered at PIXELS_PER_METER with a 2:1 dimetric
// camera, so a 1 m step along a world axis moves (PPM·√2/2, PPM·√2/4) pixels.
// Using the same constant here keeps feet in sync with the ground.

export const PIXELS_PER_METER = 54.468;
export const HALF_W = (PIXELS_PER_METER * Math.SQRT2) / 2; // ≈ 38.51 px
export const HALF_H = HALF_W / 2; // ≈ 19.26 px

export interface Vec2 {
  x: number;
  y: number;
}

/** World (meters) → screen pixels at zoom 1, relative to the world origin. */
export function worldToScreen(x: number, y: number): Vec2 {
  return { x: (x - y) * HALF_W, y: (x + y) * HALF_H };
}

/** Screen pixels at zoom 1 (relative to world origin) → world meters. */
export function screenToWorld(sx: number, sy: number): Vec2 {
  const a = sx / HALF_W;
  const b = sy / HALF_H;
  return { x: (a + b) / 2, y: (b - a) / 2 };
}

/**
 * Converts a compass direction from the keys (x: right +1, y: down +1) into a
 * unit world direction. Each key or key pair maps exactly onto one of the eight
 * facings: up → n, up+right → ne, right → e, and so on. (A plain screen-space
 * conversion would put up+right between ne and e because of the 2:1 squash.)
 */
export function compassDirToWorld(kx: number, ky: number): Vec2 {
  const x = kx + ky;
  const y = ky - kx;
  const len = Math.hypot(x, y);
  return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
}

/**
 * The eight screen facings of the sprite sheets. The diagonals (se, sw, nw, ne)
 * run along the world axes; the cardinals (s, w, n, e) sit between them.
 */
export type Facing = "s" | "sw" | "w" | "nw" | "n" | "ne" | "e" | "se";

/** Facings in order of increasing world angle, starting at +x (se), 45° apart. */
export const FACINGS: readonly Facing[] = ["se", "s", "sw", "w", "nw", "n", "ne", "e"];

const SECTOR = Math.PI / 4;

/**
 * Picks the facing for a world-space direction. Near a sector boundary, keep
 * the current facing so the sprite doesn't flicker between two neighbours.
 */
export function facingFor(dx: number, dy: number, current: Facing): Facing {
  if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return current;
  const angle = Math.atan2(dy, dx);
  const cur = facingVector(current);
  const off = Math.abs(Math.atan2(cur.x * dy - cur.y * dx, cur.x * dx + cur.y * dy));
  const hysteresis = SECTOR * 0.15;
  if (off <= SECTOR / 2 + hysteresis) return current;
  const i = Math.round(angle / SECTOR);
  return FACINGS[((i % 8) + 8) % 8];
}

/** Unit world-space vector for a facing. */
export function facingVector(f: Facing): Vec2 {
  const a = FACINGS.indexOf(f) * SECTOR;
  return { x: Math.cos(a), y: Math.sin(a) };
}
