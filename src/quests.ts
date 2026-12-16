// Quests: the jobs townsfolk give. Each is a set of steps; conversations move a quest from
// step to step with the `quest` effect (talk.ts), and test where it stands with the `quest`
// and `questReady` conditions. A step may ask for kills of a kind, counted from when the
// step began. "done" is the finished step of every quest, and "failed" the end of one that
// cannot be finished because someone it needs is dead (questmarks.ts, lostTo). Standing offers (a bounty, a
// buyer for some goods) never finish: they stay listed as long as the offer holds.
// Where each quest stands is saved with what people remember (People in talk.ts), and the
// character panel lists them (the Quests tab). The overworld map marks where each wants the
// player next (questmarks.ts). The quests themselves are in data/quests.ts.

export interface QuestStep {
  /** What to do now, as the quest log says it. */
  text: string;
  /** Kill this many of a kind (defs.ts key) from the start of the step. */
  kill?: [kind: string, n: number];
  /** Bring this many of an item (rpg.ts ITEMS key): ready while the player carries them. */
  bring?: [item: string, n: number];
  /** What the count is called in the log ("Spiders slain"). */
  label?: string;
  /** Where to go, marked on the overworld map ("<map>/<spot or place id>"); without it the
   *  marks are worked out from the step (questmarks.ts): the people who answer it, or the
   *  nearest lairs of the kind to kill. */
  where?: string[];
  /** For a step that brings something a creature carries: the kind whose lairs to mark. */
  lair?: string;
  /** The maps whose lairs are meant (map ids), when the quest names where the creatures are:
   *  otherwise the nearest lairs to the giver are marked, which may be some other band. */
  lairsIn?: string[];
}

export interface QuestDef {
  title: string;
  /** Who gave it, and where they are found. */
  giver: string;
  /** A standing offer: listed apart, and never finished. */
  standing?: boolean;
  steps: Record<string, QuestStep>;
  /** How it ended, for the finished list. */
  done?: string;
  /** How it ended when it could not go on, someone it needs having died (questmarks.ts,
   *  lostTo). Must be written where that can be someone who joins the party; otherwise the
   *  log says who died. */
  failed?: string;
}

/** Where a quest stands: its step, and kills of the step's kind when the step began. */
export interface QuestState {
  /** A step of the quest, "done", or "failed": closed for good, `lost` having died. */
  step: string;
  since?: number;
  /** The clock when the step began, if it is after a kind of creature: those of it dead by
   *  then come back at once (People.wantedBack). */
  from?: number;
  lost?: string;
  /** Abandoned by the player: out of the quest log and off the map until taken up again from
   *  the almanac (or carried on in a conversation, which takes it up again). */
  dropped?: boolean;
}

/** Finished, or failed: closed for good. */
export function over(st: QuestState): boolean {
  return st.step === "done" || st.step === "failed";
}
