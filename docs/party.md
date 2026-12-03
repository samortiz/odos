# Party (`src/party.ts`)

Some people travel with you. Nobody joins unasked: they offer, or you ask, and they come only if
you agree there (the `join` effect). Some come for good, some until a quest is done. In the
Millbrook Arms, Tom (Maud's son) joins for Annot's horn quest and goes home after (later, if he
likes you, for the company), and Rafe the sellsword hires out for 12 copper a day and a fifth of the
coin.

- **Following and fighting** (`CompanionBrain` in `ai.ts`): a few steps behind, through exits and
  doors; they fight whatever is hostile near you or them, or what you attack, and sneak when you do.
  A member cut down lies until no foe is near, then rises at a third of their health (and minds it).
- **Gear**: drawn on the explorer's sheet in their own colours (`companion.look`: hair, skin, cape)
  and worn gear, fighting with its stats like you (a `Hero` kit in `People.kits`). They eat and
  drink from their bags when hurt, a potion in a fight, and use cures when ailing.
- **The Party tab** (P): each member's health, mood, terms, what you owe and what they ask.
  **Gear & bag** shows their kit beside your bag (within 6 m): click your item to give one (Shift:
  the stack), theirs to take back, drag within their kit to change what they wear; better gear is
  put on at once. **Part ways** (after a yes/no) sends them home, to be found there again.
- **Mood** is their opinion of you. Wanted gear, provisions, wages paid and fights won raise it;
  taking things back (their own far more than lent things), late wages, refused requests and being
  cut down lower it. Below −10 they grumble; at −30 they leave with their kit. Leave owing them and
  they want paying before anything else.
- **Dues**: an unpaid (a day) and unhappy (below −10) member comes to you once no foe is within
  15 m and nothing else is open, and starts the conversation at their `dues` node ("Rafe wants a
  word"): pay (what the purse holds), promise (`wait`: a day's grace for a little goodwill, more each
  time), or let them go. Within 8 of leaving they give a last warning (`dues_last`), even in grace.
  Walking off costs 3 and they ask again in 45 s. Paying in full clears it. A conversation someone
  else starts waits for held keys to be released (`startTalk(npc, from)`).
- **Pay and loot**: wages fall due every `DAY` (300 s of play, half a game day); a member on a share
  claims their cut of every kill's coin. Pay from the tab or in conversation; each day late sours
  them more. A greedy member asks for loot that suits them better than what they wear: Give or
  Refuse in the tab (lapses after two minutes, counted as a refusal).

## Writing a companion

Give the person a `companion` definition (looks, level, kit, wage, share, greed, pride, and lines
for each occasion), `looks: { kind: "adventurer" }` and a day; use the `join`, `leave`, `pay` and
`wait` effects and the `party`, `room` and `owed` conditions in their conversation. Anyone with a
wage or share needs a `dues` node. `npm run maps` checks that anyone who joins has a companion
definition, real kit, and a `dues` node where needed.
