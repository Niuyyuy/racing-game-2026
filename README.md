[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Niuyyuy/racing-game-2026/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Niuyyuy/racing-game-2026/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

# Ashfall Circuit

A top-down 2D racing game for the [make.fun best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000). Three laps of a volcano road against three rivals — brake early for the hairpin at T2, drift the sweeper, and mind the ash off the racing line: it eats your grip.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any static server). No network requests, no build step.

- **Arrows / WASD** — accelerate, brake/reverse, steer
- **R** — restart the race · **P** — pause · **M** — mute · **Enter** — start
- Touch: drag left/right to steer, upper half of the screen to accelerate

## The race

- 3 laps, 4 cars — you start at the back of the grid
- Lap counter, speed readout (km/h), lap/best/total times, live position, lap progress bar
- Countdown start with lights, drift with skid marks and dust, off-track scrape slows you down
- Rivals drive the racing line at their own pace; the field stays close

## Screenshots

Staged scenes for captures: `game/index.html?shot=title` (title + track overview), `?shot=start` (grid, lights), `?shot=race` (lap 2, drifting through the sweeper), `?shot=finish` (results).

## Files

- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `game/src/config.js` — tuning and constants
- `game/src/track.js` — the circuit spline and geometry
- `game/src/car.js` — player physics, drift, rivals, lap counting
- `game/src/input.js` — keyboard, mouse, touch
- `game/src/audio.js` — synthesised engine, skid, countdown and finish sounds (WebAudio, no files)
- `game/src/render.js` — canvas drawing: track, cars, particles, HUD, title/finish screens
- `game/src/shots.js` — deterministic staged scenes for screenshots
- `game/src/main.js` — the game loop and race state machine
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
