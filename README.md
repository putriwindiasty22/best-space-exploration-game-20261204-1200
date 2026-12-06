# Vela Drift — Survey of the Kestrel Reach

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/putriwindiasty22/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/putriwindiasty22/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

An entry for [make.fun's best space exploration game bounty](https://make.fun/c/best-space-exploration-game-20261204-1200) — a complete, original 2D space exploration game that runs offline in a desktop browser from static files. Try make.fun yourself: https://make.fun/?ref=j9d1a2d9

## The game

The survey skiff **SSV Lantern** has one tank of fuel, twelve sols, and seven worlds nobody has charted. Fly out from Meridian Anchorage, scan every world in the Kestrel Reach, and bring the survey home before the clock — or the rocks — end the run.

- **Fly:** `W`/`↑` thrust, `S`/`↓` brake, `A`/`D` turn — or click a world (or open space) and the skiff flies itself there.
- **Survey:** press `E` (or the SCAN button) near a world to chart it. Each survey costs fuel and writes itself into the Survey Log.
- **Manage the run:** thrust burns fuel, scans cost fuel, the asteroid belt costs hull. Dock at Meridian Anchorage to refuel and repair. Signal caches drifting in the Reach pay credits.
- **Win or lose:** chart all seven worlds to complete the survey. Run out of hull in the belt, or let twelve sols pass, and the mission ends where it stands.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests: `game/index.html` plus its ES modules under `game/src/`, styled by `game/style.css`. Sounds are synthesized live with WebAudio — there are no audio files to fetch.

## Screenshots

The four shots in `screenshots/` are real renders of the game's own code in a headless browser, staged by `game/src/shots.js` (`?shot=start|play|survey|end&seed=N` plays the rules forward with the same autopilot a player gets, stopping the moment a survey lands). `1-start.jpg` is the title screen, `2-play.jpg` the second survey, `3-survey.jpg` the fourth survey on another seed, and `4-end.jpg` the completed survey.

## Tips for a good run

- Scan the nearest world first (Threnody is close), then ride the autopilot — click a world and the Lantern flies itself there.
- Never fly a straight line through the belt: the asteroids are the only thing that can kill you.
- Fuel below a quarter means head home: the Anchorage refuels and repairs while you hold station.

## Layout

- `game/index.html` — the page and the ship's console (HUD, log, minimap, overlays)
- `game/style.css` — the console's look
- `game/src/config.js` — every tuning number in one place
- `game/src/random.js` — the seeded generator that builds the Reach
- `game/src/world.js` — the sector, the mission state, and one fixed step of it
- `game/src/ship.js` — steering and the autopilot
- `game/src/scan.js` — what a scan can do from where the ship is
- `game/src/render.js` — painting the Reach, the ship, and the HUD
- `game/src/input.js` — keyboard and click-to-fly
- `game/src/audio.js` — synthesized sound, no audio files
- `game/src/shots.js` — the staged screenshot scenes (`?shot=start|play|end`)
- `game/src/main.js` — boot and the one game loop
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see [LICENSE](LICENSE).
