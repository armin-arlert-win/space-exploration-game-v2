[![FARLIGHT SURVEY — Make the best space exploration game](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/armin-arlert-win/space-exploration-game-v2/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/armin-arlert-win/space-exploration-game-v2/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

# FARLIGHT SURVEY

Pilot the survey ship **SS Lantern** through the procedurally generated Veyra
star system. Scan planets for ore, ice and xenocrystal, chase anomalies that
fit upgrades or reveal hidden caches, and bring the quota home before the
12-sol window closes.

## How to play

- **WASD / arrow keys** — thrust (Newtonian drift: velocity persists)
- **Click anywhere** — set an autopilot waypoint; the ship flies and brakes itself
- **E** (or the SCAN button) — fire a scan pulse; reveal deposits and anomalies in range
- **H** (hold) — mine a scanned deposit while parked beside it
- **Dock at Lantern Home** — sell ore (3 cr each), refuel (1 cr / unit), buy upgrades:
  efficient thruster (60 cr) and deep scanner (50 cr)
- **R** — restart after the expedition ends

## The expedition

Meet the quota — **60 ore + 5 discoveries in 12 sols** — then dock at Lantern
Home. Fuel burns on every thrust and the sol clock never stops, so every route
is a decision: inner worlds are cheap to reach, outer worlds are richer.
Anomalies can fit a better thruster, a deeper scanner, hand you a credit cache,
or triangulate a derelict cache hidden in the deep field. Run out of fuel
adrift, or let Sol 12 end, and the expedition is over.

## Tech

Pure static files under `game/` — no libraries, no network, no build step.
Canvas 2D rendering with parallax starfield, ringed planets, thrust flame and
drift trail. Sounds are generated with WebAudio (thrust hum, scan ping,
discovery chime). Screenshot poses live in `game/js/shots.js`
(`?shot=cover|scan|discovery|station&seed=7`).

## Layout

- `game/index.html` — page, HUD, log, station panel, title/end screens
- `game/css/style.css` — cockpit styling
- `game/js/main.js` — bootstrap, loop, state machine, docking, win/lose
- `game/js/system.js` — seeded generation of the Veyra system
- `game/js/ship.js` — Newtonian physics, input, autopilot
- `game/js/scan.js` — scanning, discovery, expedition log
- `game/js/render.js` — canvas drawing: stars, planets, ship, effects
- `game/js/hud.js` — HUD and log in the DOM
- `game/js/audio.js` — generated WebAudio sounds
- `game/js/shots.js` — deterministic screenshot states
- `main.ts` — copies `game/` + `screenshots/` to the output and writes `dossier.json`

<sub>Entered on [make.fun](https://make.fun/?ref=r8j1sy7t)</sub>
