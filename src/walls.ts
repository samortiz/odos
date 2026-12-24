// The walls of a room, a cave or a sewer: wall sections laid along the far sides of its floor.
// Rooms and caves (tools/compile.ts) have sections along their far sides only; the sewers (sewers.ts)
// are shut in all round by solid blocks. No DOM: it runs in the map workers too.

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

/** What stands in the dark round a sewer's floor: the block that shows its face (on the floor's far
 *  sides) and the low one, cut away so as not to hide the floor behind it (on its near sides). */
export interface WallBlocks {
  tall: string;
  low: string;
}

/** The most cells of dark inside a wall that are filled in rather than left as dark. */
const PIT = 60;

/** Solid walls for a floor of whole cells (sewers.ts): a block in every dark cell that touches the
 *  floor, so every side of it is shut in by something thick, and any gap is a way through. A cell with
 *  floor before it (toward +x or +y) stands tall and shows its face; one with floor only behind it is
 *  cut low. `variants` of an asset: how many it has. */
export function layBlocks(
  onFloor: (x: number, y: number) => boolean, size: number, blocksAt: (x: number, y: number) => WallBlocks, variants: (id: string) => number,
): WallPiece[] {
  // Each cell from (-1, -1) on: 0 dark, 1 floor, 2 a tall block, 3 a low one.
  const n = size + 2;
  const cells = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const [x, y] = [i - 1, j - 1];
      if (onFloor(x, y)) cells[j * n + i] = 1;
      else if (onFloor(x + 1, y) || onFloor(x, y + 1) || onFloor(x + 1, y + 1)) cells[j * n + i] = 2;
      else if (onFloor(x - 1, y) || onFloor(x, y - 1) || onFloor(x - 1, y - 1) || onFloor(x + 1, y - 1) || onFloor(x - 1, y + 1)) cells[j * n + i] = 3;
    }
  }
  // Dark left inside a thick wall would be a pit in the top of it: it is filled in.
  const seen = new Uint8Array(n * n);
  for (let k = 0; k < n * n; k++) {
    if (cells[k] || seen[k]) continue;
    const pit = [k];
    seen[k] = 1;
    for (let at = 0; at < pit.length; at++) {
      const [i, j] = [pit[at] % n, Math.floor(pit[at] / n)];
      for (const [u, v] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
        const q = v * n + u;
        if (u >= 0 && v >= 0 && u < n && v < n && !cells[q] && !seen[q]) seen[q] = 1, pit.push(q);
      }
    }
    if (pit.length <= PIT) for (const q of pit) cells[q] = 2;
  }
  const out: WallPiece[] = [];
  for (let k = 0; k < n * n; k++) {
    if (cells[k] < 2) continue;
    const [x, y] = [(k % n) - 1, Math.floor(k / n) - 1];
    const blocks = blocksAt(x, y);
    const asset = cells[k] === 2 ? blocks.tall : blocks.low;
    out.push({ asset, variant: (Math.imul(x + 7, 73) ^ Math.imul(y + 3, 151)) % variants(asset), x: x + 0.5, y: y + 0.5 });
  }
  return out;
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
