// Seams: where two maps meet along a shared edge (docs/maps.md).
//
// The compiler checks each shared stretch from both sides and reports where the maps disagree,
// as warnings:
//   - fields: ground material (by name), road, water (dry or wet, how deep), and what water it
//     is (its kind and name), sampled just inside each side every SAMPLE metres; runs of
//     disagreement are reported as one stretch;
//   - hills that reach the edge on one side only;
//   - solid props whose blockers cross the edge (a body would meet half a tree);
//   - prop density in a band SEAM_BAND wide either side, by stretch of DENSITY_SPAN metres, like
//     ground against like (coverAt): a shore or a field's edge running aslant over the seam, or a
//     mountain standing by it, is no disagreement;
//   - doors and spots within DOOR_GAP of the edge (a door on a seam is ambiguous).
// It also paints the seam previews: close-ups at game scale along each shared stretch, both
// maps' ground and props drawn in place, in output/maps/seams/.

import { pictureOf } from "../src/landscape";
import { worldToScreen } from "../src/iso";
import type { GameMap } from "../src/map";
import { type CompiledMap, type Edge, NO_ROAD, NO_WATER, type Pt, edgeCoords, fromEdge, nearest } from "../src/mapdata";
import { type Prop, type WorldBox, footprintBox } from "../src/props";
import type { Terrain } from "../src/terrain";

/** How far apart the fields are sampled along a seam, metres, and how far in from it: on the
 *  line itself, which both maps' fields hold (water from noise, as in a swamp, changes too fast
 *  for two samples even a metre apart to agree). A hair inside, so each map's own sample is read. */
const SAMPLE = 0.5;
const INSET = 0.01;
/** Disagreements shorter than this are not reported (a sample or two of noise), metres. */
const MIN_RUN = 1.5;
/** How far the water distance may differ either side before it counts, metres. */
const WATER_TOLERANCE = 0.6;
const DEPTH_TOLERANCE = 0.3;
/** The band either side compared for prop density, and the stretch compared at a time. */
const SEAM_BAND = 4;
const DENSITY_SPAN = 20;
/** Reported when one side has this many times the props of the other, and at least
 *  DENSITY_GAP more. */
const DENSITY_RATIO = 2.5;
const DENSITY_GAP = 8;
/** A kind of ground is compared where each side of a stretch has at least this much, m². */
const COVER_LEAST = 4;
/** Where what grows by the water changes, metres from the waterline (negative in the water):
 *  open water, lily pads, reeds, the bank, the reach of an edge rule (EDGE_REACH), dry land. */
const WATER_BELTS = [-8, -1.5, 0, 2.5, 6];
/** Solid props crossing an edge this close along it are stones of one wall, metres: it goes on
 *  across if any of them is met by one from the other side. */
const WALL_PAIR = 1.5;
/** Doors and spots this close to a shared edge are reported, metres. */
const DOOR_GAP = 1;

export interface SeamMap {
  id: string;
  data: CompiledMap;
  map: GameMap;
  props: Prop[];
}

/** A stretch of edge two maps share: along `a`'s edge `edge` from `from` to `until`. */
export interface Seam {
  a: SeamMap;
  b: SeamMap;
  edge: Edge;
  from: number;
  until: number;
}

const OPPOSITE: Record<Edge, Edge> = { nw: "se", se: "nw", ne: "sw", sw: "ne" };

/** Every shared stretch, once (from the map whose se or sw edge it is). */
export function seamsOf(maps: SeamMap[]): Seam[] {
  const byId = new Map(maps.map((m) => [m.id, m]));
  const out: Seam[] = [];
  for (const a of maps) {
    if (a.data.interior) continue;
    for (const edge of ["se", "sw"] as Edge[]) {
      for (const n of a.data.edges[edge].neighbours) {
        const b = byId.get(n.to);
        if (b) out.push({ a, b, edge, from: n.from, until: n.until });
      }
    }
  }
  return out;
}

/** A world point on a seam, `along` metres along a's edge. */
function onSeam(s: Seam, along: number): Pt {
  const p = fromEdge(s.edge, 0, along, s.a.data.size);
  return [p[0] + s.a.data.origin[0], p[1] + s.a.data.origin[1]];
}

/** The unit normal of an edge, into its map. */
function inwardOf(edge: Edge): Pt {
  return edge === "nw" ? [1, 0] : edge === "se" ? [-1, 0] : edge === "ne" ? [0, 1] : [0, -1];
}

function waterName(data: CompiledMap, id: number): string {
  if (id === NO_WATER) return "none";
  const r = data.rivers.length;
  const l = data.lakes.length;
  if (id < r) return `river ${data.rivers[id].name}`;
  if (id < r + l) return `lake ${data.lakes[id - r].name}`;
  return `swamp ${data.swamps[id - r - l]?.name ?? "?"}`;
}

/** What the ground is at a map's local point, as names, for comparing across a seam. */
function fieldsAt(m: SeamMap, x: number, y: number) {
  const f = m.map.fields;
  const road = nearest(f.road, f.n, x, y);
  const water = m.map.waterAt(x, y);
  return {
    ground: m.data.materials[nearest(f.ground, f.n, x, y)] ?? "?",
    road: road === NO_ROAD ? "none" : (m.data.materials[road] ?? "?"),
    water,
    depth: water < 0 ? m.map.depthAt(x, y) : 0,
    feature: water < 0.5 ? waterName(m.data, nearest(f.waterId, f.n, x, y)) : "none",
  };
}

/** What kind of ground a map's local point is, for what grows there: its ground and how far it is
 *  from water. Null where nothing is scattered: a road, or under a structure (`feet`). */
function coverAt(m: SeamMap, feet: WorldBox[], x: number, y: number): string | null {
  const f = m.map.fields;
  if (nearest(f.road, f.n, x, y) !== NO_ROAD) return null;
  if (feet.some((b) => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1)) return null;
  const water = m.map.waterAt(x, y);
  const belt = WATER_BELTS.filter((w) => water >= w).length;
  return `${belt} ${water < 0 ? "" : m.data.materials[nearest(f.ground, f.n, x, y)]}`;
}

/** How far a prop's blockers reach toward (positive: past) the edge line, metres past it. */
function pastEdge(p: Prop, edge: Edge, size: number): number {
  let most = -Infinity;
  for (const b of p.blockers ?? []) {
    if (b.kind === "circle") most = Math.max(most, b.r - edgeCoords(edge, b.x, b.y, size).inward);
    else if (b.kind === "box") {
      for (const [x, y] of [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]]) most = Math.max(most, -edgeCoords(edge, x, y, size).inward);
    } else {
      const [nx, ny] = inwardOf(edge);
      const reach = Math.abs(b.hu * (b.ux * nx + b.uy * ny)) + Math.abs(b.hv * (-b.uy * nx + b.ux * ny));
      most = Math.max(most, reach - edgeCoords(edge, b.x, b.y, size).inward);
    }
  }
  return most;
}

/** The warnings for every shared stretch. */
export function checkSeams(seams: Seam[]): string[] {
  const out: string[] = [];
  for (const s of seams) {
    const { a, b, edge } = s;
    const other = OPPOSITE[edge];
    const name = `seam ${a.id} ${edge} / ${b.id} ${other}`;
    const [ax, ay] = a.data.origin;
    const [bx, by] = b.data.origin;
    const [nx, ny] = inwardOf(edge);
    // Fields, sample by sample: runs of each kind of disagreement.
    const runs = new Map<string, { from: number; to: number; what: string }[]>();
    const note = (kind: string, along: number, what: string) => {
      const list = runs.get(kind) ?? [];
      const last = list[list.length - 1];
      if (last && along - last.to <= SAMPLE * 1.5 && last.what === what) last.to = along;
      else list.push({ from: along, to: along, what });
      runs.set(kind, list);
    };
    for (let along = s.from + SAMPLE / 2; along < s.until; along += SAMPLE) {
      const [wx, wy] = onSeam(s, along);
      const fa = fieldsAt(a, wx - ax + nx * INSET, wy - ay + ny * INSET);
      const fb = fieldsAt(b, wx - bx - nx * INSET, wy - by - ny * INSET);
      const wetA = fa.water < 0;
      const wetB = fb.water < 0;
      if (!wetA && !wetB && fa.ground !== fb.ground) note("ground", along, `${fa.ground} / ${fb.ground}`);
      if (fa.road !== fb.road) note("road", along, `${fa.road} / ${fb.road}`);
      if (wetA !== wetB || (Math.abs(fa.water - fb.water) > WATER_TOLERANCE && Math.min(fa.water, fb.water) < 3)) {
        note("water", along, wetA === wetB ? "shore apart" : wetA ? "wet / dry" : "dry / wet");
      } else if (wetA && Math.abs(fa.depth - fb.depth) > DEPTH_TOLERANCE) note("depth", along, "depth differs");
      const kindA = fa.feature.split(" ")[0];
      const kindB = fb.feature.split(" ")[0];
      if (wetA && wetB && fa.feature !== fb.feature) note("water kind", along, kindA === kindB ? `${fa.feature} / ${fb.feature}` : `${kindA} / ${kindB}`);
    }
    for (const [kind, list] of runs) {
      const long = list.filter((r) => r.to - r.from + SAMPLE >= MIN_RUN);
      if (!long.length) continue;
      const shown = long.slice(0, 4).map((r) => `${Math.round(r.from)}-${Math.round(r.to)} m (${r.what})`).join(", ");
      out.push(`${name}: ${kind} differs at ${shown}${long.length > 4 ? ` and ${long.length - 4} more` : ""}`);
    }
    // Hills that reach the edge on one side and not the other.
    const hillsOver = (m: SeamMap, e: Edge) =>
      m.data.hills.filter((h) => {
        const c = edgeCoords(e, h.center[0], h.center[1], m.data.size);
        const reach = e === "nw" || e === "se" ? h.radius[0] : h.radius[1];
        return c.inward < reach;
      }).map((h) => ({ x: h.center[0] + m.data.origin[0], y: h.center[1] + m.data.origin[1] }));
    const hillsA = hillsOver(a, edge);
    const hillsB = hillsOver(b, other);
    for (const h of hillsA) {
      const along = edgeCoords(edge, h.x - ax, h.y - ay, a.data.size).along;
      if (along < s.from - 10 || along > s.until + 10) continue;
      if (!hillsB.some((g) => Math.hypot(g.x - h.x, g.y - h.y) < 1)) out.push(`${name}: a hill at ${a.id} [${Math.round(h.x - ax)}, ${Math.round(h.y - ay)}] reaches the edge; draw it in ${b.id} too`);
    }
    for (const h of hillsB) {
      const along = edgeCoords(edge, h.x - ax, h.y - ay, a.data.size).along;
      if (along < s.from - 10 || along > s.until + 10) continue;
      if (!hillsA.some((g) => Math.hypot(g.x - h.x, g.y - h.y) < 1)) out.push(`${name}: a hill at ${b.id} [${Math.round(h.x - bx)}, ${Math.round(h.y - by)}] reaches the edge; draw it in ${a.id} too`);
    }
    // Solid props crossing the edge, from either side. A wall the compiler lays on one line in
    // both maps (a range's, or the rim's) crosses from both sides at once, and is meant to: a
    // crossing with one from the other side within WALL_PAIR, or joined to such a one by others
    // of its own side as close, is not reported.
    const crossers = ([[a, edge, a.data.origin], [b, other, b.data.origin]] as const).map(([m, e, o]) =>
      m.props.filter((p) => p.blockers?.length && pastEdge(p, e, m.data.size) > 0.05).map((p) => ({
        m, p, along: edgeCoords(edge, p.pos.x + o[0] - ax, p.pos.y + o[1] - ay, a.data.size).along,
      })).filter((c) => c.along >= s.from && c.along <= s.until));
    const crossing: string[] = [];
    crossers.forEach((list, side) => {
      const met = new Set(list.filter((c) => crossers[1 - side].some((d) => Math.abs(d.along - c.along) < WALL_PAIR)));
      for (const c of met) for (const d of list) if (Math.abs(d.along - c.along) < WALL_PAIR) met.add(d);  // (grows as it goes)
      for (const c of list) {
        if (met.has(c)) continue;
        crossing.push(`${c.p.asset.meta.name} in ${c.m.id} [${Math.round(c.p.pos.x)}, ${Math.round(c.p.pos.y)}]`);
      }
    });
    if (crossing.length) out.push(`${name}: ${crossing.length} solid props cross the edge: ${crossing.slice(0, 5).join(", ")}${crossing.length > 5 ? ", ..." : ""}`);
    // Prop density in the band either side, stretch by stretch: how many props each kind of ground
    // has on each side, on as much of it as the side with less has.
    const sides = ([[a, edge], [b, other]] as const).map(([m, e]) => {
      const feet = m.props.flatMap((p) => (p.asset.meta.structure && footprintBox(p.asset, p.variant, p.pos)) || []);
      const [ox, oy] = m.data.origin;
      const props = m.props.filter((p) => !p.asset.meta.structure && edgeCoords(e, p.pos.x, p.pos.y, m.data.size).inward <= SEAM_BAND)
        .map((p) => ({ along: edgeCoords(edge, p.pos.x + ox - ax, p.pos.y + oy - ay, a.data.size).along, cover: coverAt(m, feet, p.pos.x, p.pos.y) }));
      return { m, inward: inwardOf(e), feet, props };
    });
    const covers = (side: (typeof sides)[number], from: number, until: number) => {
      const out = new Map<string, { area: number; props: number }>();
      const add = (cover: string | null, area: number, props: number) => {
        if (cover === null) return;
        const c = out.get(cover) ?? { area: 0, props: 0 };
        out.set(cover, { area: c.area + area, props: c.props + props });
      };
      const [ox, oy] = side.m.data.origin;
      for (let along = from + SAMPLE / 2; along < until; along += SAMPLE) {
        const [wx, wy] = onSeam(s, along);
        for (let d = SAMPLE / 2; d < SEAM_BAND; d += SAMPLE) {
          add(coverAt(side.m, side.feet, wx - ox + side.inward[0] * d, wy - oy + side.inward[1] * d), SAMPLE * SAMPLE, 0);
        }
      }
      for (const p of side.props) if (p.along >= from && p.along < until) add(p.cover, 0, 1);
      return out;
    };
    for (let from = s.from; from < s.until - 1; from += DENSITY_SPAN) {
      const until = Math.min(s.until, from + DENSITY_SPAN);
      const [ca, cb] = sides.map((side) => covers(side, from, until));
      let na = 0;
      let nb = 0;
      for (const [cover, p] of ca) {
        const q = cb.get(cover);
        const area = Math.min(p.area, q?.area ?? 0);
        if (!q || area < COVER_LEAST) continue;
        na += (p.props * area) / p.area;
        nb += (q.props * area) / q.area;
      }
      const hi = Math.max(na, nb);
      const lo = Math.min(na, nb);
      if (hi - lo >= DENSITY_GAP && hi >= DENSITY_RATIO * Math.max(lo, 1)) {
        out.push(`${name}: props along ${Math.round(from)}-${Math.round(until)} m, on like ground: ${Math.round(na)} on ${a.id}'s side, ${Math.round(nb)} on ${b.id}'s`);
      }
    }
    // Doors and spots on the seam.
    for (const [m, e] of [[a, edge], [b, other]] as const) {
      const o = m.data.origin;
      const near = (x: number, y: number) => {
        const c = edgeCoords(e, x, y, m.data.size);
        const along = edgeCoords(edge, x + o[0] - ax, y + o[1] - ay, a.data.size).along;
        return c.inward < DOOR_GAP && along >= s.from && along <= s.until;
      };
      for (const d of m.data.doors) if (near(d.x, d.y)) out.push(`${name}: a door to ${d.to} in ${m.id} [${Math.round(d.x)}, ${Math.round(d.y)}] is on the seam`);
      for (const [spot, p] of Object.entries(m.data.spots ?? {})) if (near(p[0], p[1])) out.push(`${name}: spot ${spot} in ${m.id} is on the seam`);
    }
  }
  return out;
}

/** Close-ups along a seam: TILES across its stretch, each TILE_W by TILE_H at zoom 1. */
const TILES = 3;
const TILE_W = 720;
const TILE_H = 400;

/**
 * The seam preview: close-ups along a shared stretch, stacked, each with both maps' ground
 * (each clipped to its own diamond) and their standing props in one depth order, at world
 * positions. Terrains paint one at a time (the paint workers serve the map set up last), so
 * each side is made ready in turn. A terrain here is the compiler's, laid out at the map's own
 * (0, 0), so it is drawn moved by the map's origin.
 */
export async function seamPreview(s: Seam, terrainOf: (m: SeamMap) => Terrain): Promise<HTMLCanvasElement> {
  const canvas = document.createElement("canvas");
  canvas.width = TILE_W;
  canvas.height = TILE_H * TILES;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#16323f";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const views = Array.from({ length: TILES }, (_, k) => {
    const along = s.from + ((k + 0.5) / TILES) * (s.until - s.from);
    const [wx, wy] = onSeam(s, along);
    const c = worldToScreen(wx, wy);
    return { along, left: c.x - TILE_W / 2, top: c.y - TILE_H / 2 };
  });
  for (const m of [s.a, s.b]) {
    const terrain = terrainOf(m);
    const shift = worldToScreen(m.data.origin[0], m.data.origin[1]);
    terrain.resume();
    for (const v of views) await terrain.ready(v.left - shift.x, v.top - shift.y, TILE_W, TILE_H);
    views.forEach((v, k) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, k * TILE_H, TILE_W, TILE_H);
      ctx.clip();
      ctx.translate(0, k * TILE_H);
      // The map's own diamond, on the world's screen.
      ctx.beginPath();
      for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 1]] as Pt[]) {
        const p = worldToScreen(m.data.origin[0] + x * m.data.size, m.data.origin[1] + y * m.data.size);
        ctx.lineTo(p.x - v.left, p.y - v.top);
      }
      ctx.closePath();
      ctx.clip();
      terrain.draw(ctx, v.left - shift.x, v.top - shift.y, TILE_W, TILE_H, 1);
      ctx.restore();
    });
  }
  // Standing props of both, in one depth order, at world positions.
  const standing = [s.a, s.b].flatMap((m) =>
    m.props.filter((p) => !p.asset.meta.decor && !p.asset.meta.deck).map((p) => ({ p, x: p.pos.x + m.data.origin[0], y: p.pos.y + m.data.origin[1] })),
  );
  standing.sort((q, r) => q.x + q.y - (r.x + r.y));
  views.forEach((v, k) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, k * TILE_H, TILE_W, TILE_H);
    ctx.clip();
    for (const { p, x, y } of standing) {
      const sc = worldToScreen(x, y);
      const vr = p.variant;
      const px = Math.round(sc.x - vr.anchor[0] - v.left);
      const py = Math.round(sc.y - vr.anchor[1] - v.top) + k * TILE_H;
      if (px > TILE_W || px + vr.w < 0 || py > (k + 1) * TILE_H || py + vr.h < k * TILE_H) continue;
      const from = pictureOf(p.asset, vr)!;
      ctx.drawImage(from.image, from.x, from.y, vr.w, vr.h, px, py, vr.w, vr.h);
    }
    // The seam itself, faintly, and where along it this view is.
    const a = onSeam(s, v.along - 40);
    const b = onSeam(s, v.along + 40);
    const pa = worldToScreen(a[0], a[1]);
    const pb = worldToScreen(b[0], b[1]);
    ctx.strokeStyle = "rgba(255,255,255,0.25)";
    ctx.setLineDash([6, 10]);
    ctx.beginPath();
    ctx.moveTo(pa.x - v.left, pa.y - v.top + k * TILE_H);
    ctx.lineTo(pb.x - v.left, pb.y - v.top + k * TILE_H);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = "bold 14px monospace";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#000";
    ctx.fillStyle = "#f3ead0";
    const label = `${s.a.id} ${s.edge} ${Math.round(v.along)} m / ${s.b.id}`;
    ctx.strokeText(label, 10, k * TILE_H + 20);
    ctx.fillText(label, 10, k * TILE_H + 20);
    ctx.restore();
  });
  return canvas;
}
