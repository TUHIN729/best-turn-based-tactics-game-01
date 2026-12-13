[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/TUHIN729/best-turn-based-tactics-game-01/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/TUHIN729/best-turn-based-tactics-game-01/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

# 🔔 Bellwether Tactics — Siege of the Drowned Bell

The river took the chapel, and something in the flood kept the congregation.
Lead **five bell-wardens** through a drowned nave against **seven husks**:
cut them all down, or fight your way to the great bell at the far end and
ring the parish awake. A complete, original turn-based tactics game — grid,
terrain, initiative, abilities, damage forecasts, enemy AI, sound, and an
ending — drawn and synthesised entirely in code. No assets, no network.

## The wardens

| Warden | Role | Special ✦ |
| --- | --- | --- |
| **Maren** the Warden | Sword & shield front line | **Bulwark** — +3 guard for her and adjacent allies |
| **Sef** the Longbow | Range 2–3 archer | **Piercing Shot** — range 2–4, +4 damage, ignores cover |
| **Odile** the Bellringer | Chime skirmisher | **Resonant Chime** — 6 damage to every husk in a 3×3 |
| **Rune** the Tidecaller | Healer | **Healing Surge** — heal 10 HP and shove nearby husks back |
| **Pip** the Runner | Fast dagger flanker | **Tide Dash** — move again up to 4 tiles |

Against them: barnacled **husks**, silt-**spitters** who keep their distance,
and anchor-chain **brutes**. The husk AI hunts your wounded, gangs up on your
healer, uses cover and high ground, and secures kills when it can.

## How to play

- Each round: **warden phase**, then **husk phase**. Every warden may move
  once and act once (attack, ability, or Wait), in any order.
- Click a warden: **blue tiles** are movement (shallow water costs 2),
  **red tiles** are husks in range. Click a husk for a **damage forecast**
  (hit %, damage, counter-attack) before you commit.
- Terrain matters: **reeds** give cover (−20% to be hit, −1 damage), the
  **raised dais** grants +1 damage / +10% hit / +1 bow range, **broken pews**
  block movement, and the **bell tile** wins the game when a warden stands
  on it and rings.
- Watch the **turn-order sidebar** (initiative, HP, ✓ = done, ✦ = ability
  recharging), the battle log, and the objective tracker.
- Three difficulties — Story, Standard, Hard — on the title screen.
- Keyboard: **WASD / arrows** cursor, **Enter** select, **Tab** cycle
  wardens, **Q** ability, **E** end turn, **Esc** cancel, **M** mute,
  **H** help. Mouse works for everything too.
- Sound is procedural WebAudio: chimes, splashes, anchor-chain thuds.

## Run it

Open `game/index.html` in a desktop browser — it plays fully offline — or
serve the folder:

```sh
cd game && python3 -m http.server 8080   # then open http://localhost:8080
```

Deterministic seeds and screenshot staging: `game/index.html#seed=7`,
`#shot=cover|combat|ability|victory|title`.

## Handing in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to the output directory (`MAKEFUN_OUTPUT_DIR`, else `/output`) and writes
`dossier.json` via the vendored make.fun library:

```sh
mkdir -p /tmp/tactics-out && MAKEFUN_OUTPUT_DIR=/tmp/tactics-out node main.ts
```

Source layout: `game/src/config.js` (map, classes, palette),
`board.js` (terrain, pathfinding, ranges), `units.js` (rosters, combat
maths), `ai.js` (husk brain), `render.js` (all drawing), `input.js`
(mouse/keyboard), `audio.js` (synthesised sound), `main.js` (rules & flow).

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
