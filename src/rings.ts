// The rock rings: walking into the middle of one with a waystone in the bag takes the player, and the
// party, to the ring that stone belongs to. With several stones the player is asked which; a stone does
// nothing in its own ring. The rings and stones are in data/waystones.ts.

import { ROCK_RINGS, type RockRing } from "./data/waystones";
import type { Game } from "./game";
import { ITEMS } from "./rpg";

/** How near the middle of a ring its stones take hold, metres: on the bare earth, well inside them. */
const RING_REACH = 1.8;

export class Rings {
  /** The ring the player stands in, once it has been noticed: it does nothing more until they step out. */
  private inside: RockRing | null = null;
  /** Just put here by a load (a ring's own, a save, a wand): a ring underfoot waits until it is left. */
  private landed = true;

  constructor(private readonly g: Game) {}

  /** A map has been loaded with the player in it. */
  arrived(): void {
    this.landed = true;
  }

  /** The ring whose middle the player is on. */
  private here(): RockRing | null {
    const { region, player } = this.g;
    return ROCK_RINGS.find((r) => {
      if (r.map !== region.id) return false;
      const at = region.spots[r.ring];
      return !!at && Math.hypot(player.pos.x - at[0], player.pos.y - at[1]) < RING_REACH;
    }) ?? null;
  }

  update(): void {
    if (this.g.transition || !this.g.player.alive) return;
    const ring = this.here();
    const entered = ring !== this.inside && !this.landed;
    this.inside = ring;
    this.landed = false;
    if (ring && entered) this.enter(ring);
  }

  private enter(ring: RockRing): void {
    const held = ROCK_RINGS.filter((r) => this.g.hero.count(r.stone) > 0);
    const ways = held.filter((r) => r !== ring);
    if (!ways.length) {
      this.g.note({ text: held.length ? `The ${ITEMS[ring.stone].name} lies warm and still: this is its own ring` : "The rocks hum, too low to be sure of. Nothing happens", color: "#e8e0c8" });
      return;
    }
    if (this.g.player.mount) {
      this.g.note({ text: "Get down from the horse first (X)", color: "#e8e0c8" });
      return;
    }
    if (ways.length === 1) return this.go(ways[0]);
    this.g.playerPath = null;
    this.g.ask.show("The rock ring", "", "The waystones stir in your bag, each pulling its own way.", [
      ...ways.map((r) => ({ text: `Go to the ${r.name} ring.`, hint: r.where, do: () => this.go(r) })),
      { text: "Stay here." },
    ]);
  }

  private go(to: RockRing): void {
    const at = this.g.world.index.places[to.map]?.spots[to.ring];
    if (!at) return;
    this.g.playerPath = null;
    this.g.mouseHeld = false;
    this.g.changeMap(to.map, { x: at[0], y: at[1] }, () => this.g.note({ text: `The rock ring ${to.where}`, color: "#f3ead0" }));
  }
}
