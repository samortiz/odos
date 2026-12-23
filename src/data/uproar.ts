// A town up in arms (src/uproar.ts, docs/people.md, When the town turns): how townsfolk fight,
// by rank (how strong and how hardy) and by what they fight with. They draw no weapon: the
// villager sheets strike bare-handed (`attack`) or throw a spell (`cast`).

import type { AttackDef, MonsterSpell } from "../defs";

/** How someone fights: the watch, old soldiers and smiths are `fighter`s. */
export type TownRank = "fighter" | "folk" | "child";
/** What they fight with: a knife, a cudgel or staff, a blade, or a spell. */
export type TownArm = "dagger" | "staff" | "sword" | "magic";

export const TOWN_RANKS: Record<TownRank, {
  /** Their health, in peace and war (about that of someone hired: data/hiring.ts). */
  hp: number;
  /** Times the arm's damage and spell power. */
  harm: number;
  /** How far off they notice the player while the town is up, metres. */
  sight: number;
  /** Below this share of health they break off and run (0: never). */
  flees: number;
}> = {
  fighter: { hp: 130, harm: 1.6, sight: 12, flees: 0 },
  folk: { hp: 70, harm: 1, sight: 8, flees: 0.25 },
  child: { hp: 40, harm: 0.5, sight: 6, flees: 0.5 },
};

const blow = (damage: [number, number], cooldown: number, knockback: number, kind: AttackDef["kind"], range = 0.7): AttackDef => ({
  state: "attack", hitFrame: 3, range, arc: 90, damage, cooldown, knockback, kind,
});

export const TOWN_ARMS: Record<TownArm, { attack: AttackDef; spells?: MonsterSpell[] }> = {
  dagger: { attack: blow([3, 6], 0.5, 0.5, "pierce") },
  staff: { attack: blow([4, 8], 0.9, 1.6, "crush", 0.9) },
  sword: { attack: blow([5, 9], 0.8, 1, "cut", 0.8) },
  magic: {
    attack: blow([2, 4], 0.8, 0.5, "crush"),
    spells: [
      { spell: "spark", every: [3, 5], range: 7 },
      { spell: "mend", every: [9, 12], range: 8, power: 0.6 },
    ],
  },
};

/** Who fights with what, for those whose file does not say (`fights.arm`), by a share each,
 *  chosen once per person (by id). Fighters who are not told carry a sword. */
export const TOWN_MIX: [TownArm, number][] = [["dagger", 0.35], ["staff", 0.3], ["sword", 0.2], ["magic", 0.15]];

export const TOWN_WRATH = {
  /** A second blow on the same person within this many seconds of the first is a cry for help. */
  remember: 180,
  /** One blow taking this share of their health is a cry for help at once. */
  bigBlow: 0.25,
  /** How far a cry for help carries, metres, beyond those of the town in the live maps (who all
   *  hear it); the town's fighters hear it from further. */
  hearing: 30,
  fighterHearing: 60,
  /** Those of the town further than this from the cry, metres, stay out of it. */
  townReach: 100,
  /** A sleeper this near the cry wakes to it, metres. */
  wakes: 12,
  /** Seconds with none of the town fighting before it goes back about its business. */
  calm: 40,
  /** Someone whose opinion of the player is this low or lower attacks on sight and calls the town. */
  onSight: -60,
  /** Called that way, those whose opinion is this low or lower join in (a cry for help after a
   *  blow brings everyone). */
  joins: -15,
  /** Opinion lost by each who takes up arms against the player. */
  joinOpinion: -10,
  /** Opinion lost, per blow, by someone hit while fighting the player (in place of the usual for
   *  a blow, and nobody else minds it). */
  armedHit: -4,
  /** How far they follow the player from where they took up arms, metres (but the town fights
   *  as one: none gives up while another still fights near). */
  leash: 40,
  /** Share of health a second they mend going back after a fight. */
  mends: 0.004,
};
