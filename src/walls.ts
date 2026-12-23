// The walls of a room, a cave or a sewer: wall sections laid along the far sides of its floor.
// Shared by the map compiler (tools/compile.ts) and the sewer generator (sewers.ts), so both kinds
// of interior look the same. No DOM: it runs in the map workers too.

import { type Pt, insidePolygon } from "./mapdata";

/** A wall section to place: an asset by id, one of its variants, and where (metres). */
export interface WallPiece {
  asset: string;
  variant: number;
  x: number;
  y: number;
}

/** What the walls need to know of a wall asset: its variants' yaws. Undefined: no such asset. */
export type WallVariants = (id: string) => { yaw: number }[] | undefined;

/** An interior's walls: a section every metre along every edge between floor and dark whose
 *  dark lies on the far side (north-west or north-east of the floor), just outside the floor: round
 *  its outline and round each pillar of rock (hole) in it. The near sides stay open, so no
 *  wall ever hides the floor it stands by.
 *
 *  `wallAt` names the wall asset at a point (one all through, or by part of a floor). `onFloor` can
 *  be given where the caller has a quicker test than the outlines. */
export function layWalls(
  floor: Pt[], holes: Pt[][], wallAt: (x: number, y: number) => string, variants: WallVariants, where: string, errors: string[],
  onFloor: (x: number, y: number) => boolean = (x, y) => insidePolygon(x, y, floor) && !holes.some((h) => insidePolygon(x, y, h)),
): WallPiece[] {
  return [floor, ...holes].flatMap((ring) => layWallRing(ring, onFloor, wallAt, variants, where, errors));
}

function layWallRing(
  ring: Pt[], onFloor: (x: number, y: number) => boolean, wallAt: (x: number, y: number) => string, variants: WallVariants, where: string, errors: string[],
): WallPiece[] {
  // Each edge's normal out into the dark, and whether it is a far side (facing north-west or
  // north-east, away from the viewer).
  const sides = ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const dir: Pt = [(b[0] - a[0]) / (len || 1), (b[1] - a[1]) / (len || 1)];
    let n: Pt = [-dir[1], dir[0]];
    const mid: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (onFloor(mid[0] + n[0] * 0.1, mid[1] + n[1] * 0.1)) n = [-n[0], -n[1]];
    return { a, b, len, dir, n, far: len >= 0.5 && (n[0] <= -0.5 || n[1] <= -0.5) };
  });
  const out: WallPiece[] = [];
  sides.forEach(({ a, len, dir, n, far }, i) => {
    if (!far) return; // a near side: left open
    const yaw = Math.abs(dir[0]) >= Math.abs(dir[1]) ? 0 : 90;
    const count = Math.max(1, Math.round(len));
    const step = len / count;
    // Past an end where the floor goes on (the jamb of a doorway, the corner of a pillar) no
    // section may reach out into the way.
    const goesOn = (at: number) => onFloor(a[0] + dir[0] * at - n[0] * 0.2, a[1] + dir[1] * at - n[1] * 0.2) && onFloor(a[0] + dir[0] * at + n[0] * 0.2, a[1] + dir[1] * at + n[1] * 0.2);
    const half = Math.min(0.5, len / 2);
    const [least, most] = [goesOn(-0.2) ? half : -Infinity, goesOn(len + 0.2) ? len - half : Infinity];
    const alongs = Array.from({ length: count }, (_, k) => Math.max(least, Math.min(most, (k + 0.5) * step)));
    // Where this side meets the next far side, one more section reaching just past the
    // corner closes it.
    if (sides[(i + 1) % sides.length].far && most === Infinity) alongs.push(len - 0.22);
    alongs.forEach((along, k) => {
      const x = a[0] + dir[0] * along + n[0] * 0.14;
      const y = a[1] + dir[1] * along + n[1] * 0.14;
      const asset = wallAt(x, y);
      const options = (variants(asset) ?? []).map((v, q) => ({ v, q })).filter(({ v }) => Math.round(v.yaw) === yaw);
      if (!options.length) {
        const message = `${where}: wall asset ${asset} has no variant at yaw ${yaw}`;
        if (!errors.includes(message)) errors.push(message);
        return;
      }
      out.push({ asset, variant: options[(i * 3 + k) % options.length].q, x, y });
    });
  });
  return out;
}
