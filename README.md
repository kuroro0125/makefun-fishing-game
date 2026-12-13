# TIDEBELL HARBOR

[![make.fun bounty](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/kuroro0125/makefun-fishing-game/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/kuroro0125/makefun-fishing-game/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)

Entered in [Make the best fishing game](https://make.fun/bounty/best-fishing-game-20261213-1200) on make.fun.

**Scope:** 24 fish species in 5 rarity tiers across 4 habitats, each with
its own silhouette · 6 fishing spots to unlock · 6 rods · 8 baits · 16
harbor contracts (3 active per day) · 8 upgrades · 5 weathers × 4 times of
day driving the bite table · a bell-toll timing mechanic · a collection
log/journal with best-weight records · saved progression (coins, gear,
spots, log, records) · day cycle into the night with end-of-day summary ·
free fishing mode · procedural WebAudio · keyboard, mouse and touch.

You keep the bell-buoy harbor. Cast from the pier, read the shadow under
the bobber, and strike on the bite — hook as the buoy bell tolls for a
PERFECT TOLL bonus — then fight the fish on a tension line: reel to gain
line, ease off before it snaps. Sell the catch, fill the log, finish the
day's contracts, and spend the coins on rods, bait and new water before
the light goes.

## Play

Open `game/index.html` in a desktop browser — static files, no network.

- **SPACE / click / touch button** — hold to charge the cast, release to
  cast; press on the bite to hook; hold to reel, release to ease tension.
- **1–4** — shop, collection log, contracts, spots. **Esc** closes/pauses.
  **M** mutes.
- `?shot=title|cast|fight|catch|log|shop` renders engineered scenes of the
  real game; `?selftest=1` runs the logic self-tests in the browser.

## Structure

`game/js/data/` declarative content (species by habitat, spots, rods,
baits, contracts, upgrades, weather, ranks) · `game/js/systems/` pure
logic (rng, bite table, cast, fight simulation, economy, day cycle, save,
self-tests) · `game/js/ui/` canvas scene, fish art, HUD, panels, audio,
toasts · `game/js/main.js` orchestration. `main.ts` builds the hand-in
(game/, screenshots/, dossier.json) with `vendor/makefun-game.ts`.
