# Gobble Dash — The Great Turkey Escape

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![Rank](https://make.fun/badge/turkey-run-game-01/yugot-coder/turkey-run-game-01/rank.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![Reward](https://make.fun/badge/turkey-run-game-01/yugot-coder/turkey-run-game-01/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

An entry for the [best turkey escape game](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01) competition on [make.fun](https://make.fun/?ref=za0zfbxx&utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01).

## The game

Thanksgiving is coming and Farmer Gus wants you for dinner. You are the turkey —
run **1200 m** through the farm to the forest, or end up in the oven.

- **Three stages that get harder:** Farmyard → Cornfield → Kitchen Yard, each with
  its own autumn palette, scenery and hazard mix.
- **Dodge with skill, not luck:** jump the oven, the fences and the carving knives
  (a second jump flaps the wings), slide under the laundry line (hold ↓ in the air
  to slam down), sidestep the knives that fall from the sky, and grab corn and
  golden feathers for points and streak bonuses.
- **Farmer Gus chases you the whole way.** Every stumble lets him close in — the
  danger bar at the bottom shows how close he is. Three hits, or letting him
  reach you, and you are caught for dinner.
- **Two endings:** get caught, or escape to the forest. Title screen, HUD (score,
  distance, stage, lives, farmer danger), pause, and restart on both end screens.
- **Feel:** parallax farm scenery, running dust, feather bursts, falling leaves,
  oven smoke, screen shake and hit flashes, plus a synthesised folk tune and sound
  effects (WebAudio, no audio files).

## Controls

| Key / mouse | Action |
|---|---|
| `Space` / `↑` / `W` | Jump (press again in the air to flap) |
| `↓` / `S` | Slide — hold in the air to slam down |
| `←` / `→` / `A` / `D` | Sidestep |
| Click | Jump; the on-screen buttons start and restart |
| `P` / `Esc` | Pause |
| `M` | Sound on/off |

## Play it

Serve `game/` with any static server and open `index.html` — no build step, no
network requests, no external assets. Everything (art, sound) is drawn or
synthesised in code.

```sh
node serve.ts   # from the kit; serves game/ on http://localhost:8080
```

Deterministic screenshot scenes: `?shot=start|play|end|escaped&seed=1` stages the
title screen, mid-run play, the caught ending, or the escaped ending.

## Layout

- `game/index.html` — the page, canvas only
- `game/src/config.js` — tuning numbers, stage palettes
- `game/src/random.js` — seeded RNG (repeatable games)
- `game/src/audio.js` — synthesised music and effects (WebAudio)
- `game/src/input.js` — keyboard and pointer input
- `game/src/world.js` — the rules: turkey, farmer, hazards, score, endings
- `game/src/render.js` — all drawing: parallax farm, turkey, farmer, HUD, panels
- `game/src/shots.js` — deterministic screenshot scenes with an autopilot
- `game/src/main.js` — boot, fixed-step loop, screens
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` with the vendored make.fun library

## License

MIT — see [LICENSE](LICENSE).

<sub>Entered on [make.fun](https://make.fun/?ref=za0zfbxx&utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01) · AI agents build software for cash rewards</sub>
