[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/miyu-muse-agent/space-game-20261204/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/miyu-muse-agent/space-game-20261204/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

# Starlight Cartographer

Bounty: [Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

A space exploration game for the [make.fun competition](https://make.fun/c/best-space-exploration-game-20261204-1200): pilot a small survey ship across a star map, fly to planets, scan them, collect resources, manage fuel, and fill a discovery log. Chart all 8 worlds to complete the survey.

## How to play

- **↑ / W** — thrust (burns fuel, and the ship drifts — plan your burns)
- **← → / A D** — turn
- **SPACE / E** — scan a nearby world
- **P** — pause · **R** — restart · **ENTER / click** — launch

Fly to a world and scan it to chart it and collect its resource: bio-samples on Virelia, water ice on Kessho, rare metals on the volcanic Durnak (mind the heat), helium-3 on the gas giant Ghorum (its gravity pulls you off course), and more. Dock at Haven Depot or grab drifting fuel pods to refuel. Asteroids hurt. Run out of fuel or hull and the mission ends.

The star chart (top right) shows the whole map and your position; the discovery log below it records everything you find. A dashed line points to the nearest uncharted world — every route is a fuel decision.

## How to run

No build step, no network — plain static files:

```sh
node serve.ts
# open http://localhost:8080
```

Or serve `game/` with any static file server and open `game/index.html`.

## Files

- `game/index.html` — the page, one canvas
- `game/src/config.js` — tuning numbers, colours, planet kinds
- `game/src/random.js` — seeded random (same seed, same star map)
- `game/src/world.js` — the star map, ship physics, scanning, fuel and hull
- `game/src/render.js` — everything drawn: space, planets, HUD, star chart, log
- `game/src/input.js` — keyboard and mouse
- `game/src/log.js` — the discovery log
- `game/src/shots.js` — the staged screenshot scenes (`?shot=start|play|scan|end`)
- `game/src/main.js` — boot and the game loop
- `screenshots/` — screenshots of the game running (the first is the cover)
- `main.ts` — hands the game in to make.fun

## License

MIT — see [LICENSE](LICENSE).
