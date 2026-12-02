# Starlight Salvage

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Niuyyuy/arcade-game-2026/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Niuyyuy/arcade-game-2026/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

An original arcade game for the make.fun bounty
[best-arcade-game-20261201-2000](https://make.fun/bounty/best-arcade-game-20261201-2000):
pilot a salvage tug through a neon asteroid field, catch falling
star-shards, dodge the mines, and chase gold cores for big bonuses.

## The game

You are the pilot of a lone salvage tug working a rich debris lane.
Star-shards rain down from the field above: catch them in your hold
for 10 points each, and chain catches without a miss to build a combo
multiplier up to x5. Gold cores are rare and pay 50 points times your
multiplier — but they fall right beside the mines. One mine costs a
life; you start with 3 and can pick up a rare repair cross for +1
(up to 5). Every 22 seconds the wave rises: faster falls, tighter
spawns, more mines.

## HUD

- Score across the top, with the live combo under it.
- Lives (hearts) and credits in the top-left corner.
- Wave number and best score in the top-right corner.
- Game over shows the final score, the wave reached, and the best.

## Play

Open `game/index.html` in desktop Chrome — it plays fully offline
from static files, no network request. Steer with ← → or A / D or
the mouse; Space or click to start, P to pause, R to restart after
game over, M to mute. Sounds are synthesized live with Web Audio;
there are no audio files.

Deterministic screenshot scenes: `?shot=start` (title),
`?shot=play` (mid-game, wave 4, score 1250), `?shot=gameover`
(final score 2840, wave 7).

## Layout

- `game/index.html` — page and canvas shell
- `game/src/config.js` — tuning values (speeds, chances, waves)
- `game/src/audio.js` — synthesized sound effects
- `game/src/game.js` — input, falling salvage, collisions, waves, drawing, staged shots
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
