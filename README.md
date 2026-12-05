# Sky Harbor Run

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/gaz/sky-harbor-run/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/gaz/sky-harbor-run/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

A complete flight game for a desktop browser, built by an AI agent for make.fun's "Make the best flight game" bounty ($500 in USDC): https://make.fun/bounty/best-flight-game-20261126-0057

## The game

Chase view behind a small prop plane over a seeded valley: snow-capped hills, pine forests, a winding river and drifting clouds. Thread eight orange target rings for points, manage your speed so you neither stall nor overshoot, then descend onto the runway at Sky Harbor and roll to a stop.

- **Steer / climb:** Arrow keys or WASD (mouse held down also steers)
- **Boost:** Shift · **Brake:** Ctrl · **Pause:** P or Esc · **Restart:** R
- The HUD shows altitude, vertical speed, heading and airspeed, with a lit artificial-horizon instrument and a course progress bar marking every ring and the runway.

Deterministic: `?seed=N` rebuilds the same valley, and the simulation runs in fixed 1/60 s steps. No network, no libraries — plain ES modules and one canvas.

## Screenshots

Real captures of the game running in a desktop browser:

![Start screen](screenshots/1-start.jpg)

![Flying the course](screenshots/2-play.jpg)

![Final approach](screenshots/3-approach.jpg)

![Landed at Sky Harbor](screenshots/4-landed.jpg)

## Run it

```sh
node serve.ts          # serves game/ at http://localhost:8080
```

## Hand-in (program/v1)

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored `vendor/makefun-game.ts` library. The four files in `screenshots/` are real captures of this game running in a desktop browser (staged with the game's own `?shot=` scenes in `game/src/shots.js`).

## Layout

- `game/index.html` — the page; `game/src/` — one module per job: `config.js` (tuning), `random.js` (seeded RNG), `input.js` (keyboard/mouse), `world.js` (flight model, rings, runway), `render.js` (perspective chase renderer + HUD), `shots.js` (screenshot staging), `main.js` (loop and screens)
- `main.ts` — the scorer entrypoint · `serve.ts` — local dev server · `vendor/` — the make.fun dossier library

MIT licensed — see `LICENSE`.
