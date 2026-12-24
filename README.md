# Odos

An isometric action RPG in TypeScript and Canvas 2D (no engine), built with Vite. Its character
and landscape art is made by `sprite_generator/`, a separate Python and Blender pipeline.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # typecheck + production build into dist/, to be served under /odos/
npm run typecheck
npm run maps       # compile maps/*.toml into public/assets/maps/ (previews in output/maps/)
```

## Controls

`CONTROLS` in `src/menu.ts` is the in-game list (H shows it, the Esc menu's Help too).

| Input | Action |
|---|---|
| WASD / arrows | move (Shift: walk) |
| Left click | move; attack an enemy (hold to repeat); a peaceful animal: walk to it (a bird on the wing, with a bow or a charged staff or wand: shoot it); a person: walk up and talk; a gate: open or shut; a chest: open it; a bed: sleep (from 19:00, no foe within 18 m); a plant, tree or log: forage; with a trade's tool: fish deep water, cut a tree, butcher and skin a carcass; a pile: pick it up; a signpost: read it |
| Right click | swing toward the pointer, at anything, animals too (hold to repeat); with a bow or a charged staff or wand, shoot at it (at a flying creature: point at the creature itself, not the ground under it). Never sets you moving; a swing on the run doesn't slow you |
| Space / J | swing at the nearest enemy in reach (else an animal); with a bow or charged staff or wand, shoot toward the pointer; while fishing, strike |
| F / Tab | draw / sheathe. Drawn, the ground shows your reach: the swing's cone, or the line of a shot or of a spell in hand, red where it would land |
| Q | take up the next main-hand weapon or tool in your Equip squares (the hand, left of the hotbar, shows it; click it to choose) |
| Click the arrows | left of the hotbar, with a bow in hand: choose which of your equipped arrows to shoot |
| Ctrl+click, Ctrl+drag | in the bag: split a stack in half (into an open chest or a companion's kit; dragged, where you drop it). The right-click menu has it too |
| C | sneak (noticed from half as far; running, 1.5× as far). A bow can be drawn and loosed crouched |
| X | dismount (click a riding horse to mount, once taught) |
| 1 – 8 | use a hotbar square: eat, drink, or cast (spot spells fly at the pointer; creature spells take whoever is under it). In a conversation, 1 – 9 answer |
| Click a spell | on the hotbar: a targeted spell stays ready, cast by each left click on a target, until you click it again, press Esc or right click |
| E, L, M | the book at Person (your bag), Messages (every line that has shown over your head), Map (click a place to travel; wheel or + / − zooms, more names showing as it does; drag to look about; right-click puts in a pin of your own to name). Almanac, Quests, Party and Cooking open from the corner icons. The open tab's key or Esc closes it. ↑ / ↓ go up and down an almanac list |
| Wheel, + / − | zoom (0.75× to 2×) |
| Esc | menu (pauses): resume, save to one of eight named slots, load, new game, help. Closes the book, a waiting spell or a conversation first. The game opens with it (Continue or Play, Load, New game, Help) |
| H | show or hide the controls on screen |
| G | debug overlay (walkable tiles, aggro and leash rings, path) |

## Documentation

| Doc | Covers |
|---|---|
| [docs/architecture.md](docs/architecture.md) | source layout, loading, movement, saves |
| [docs/player.md](docs/player.md) | the book, HUD, hotbar, bag, gear and looks, chests, time of day, almanac |
| [docs/skills.md](docs/skills.md) | skills, trades (fishing, woodcutting, butchery, foraging), riding |
| [docs/combat.md](docs/combat.md) | damage, ailments, monster tricks, creature AI, where creatures live |
| [docs/magic.md](docs/magic.md) | schools, spells, ME, staffs and wands |
| [docs/cooking.md](docs/cooking.md) | cooking, brewing, the seeded lore |
| [docs/people.md](docs/people.md) | conversations, memory, people's days, shops, gifts, inns |
| [docs/quests.md](docs/quests.md) | quests, quest marks, writing quests |
| [docs/party.md](docs/party.md) | companions |
| [docs/world.md](docs/world.md) | the towns, their people and quests |
| [docs/maps.md](docs/maps.md) | map file format and the compiler |
| [maps/MAPMAKING.md](maps/MAPMAKING.md) | the rules for making maps, towns, interiors, spawns |
| [sprite_generator/README.md](sprite_generator/README.md) | the art pipeline |
| [docs/company.md](docs/company.md) | the player's buildings and company |
| [docs/design/odos_todo.md](docs/design/odos_todo.md) | the work list |

Character art: `public/assets/characters/`, landscape: `public/assets/landscape/` (both built by
`sprite_generator/`). Motion: Universal Animation Library by Quaternius (CC0).
