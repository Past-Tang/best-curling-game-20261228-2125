# Fjord & Granite — Nordic Curling Club

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/Past-Tang/best-curling-game-20261228-2125/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/Past-Tang/best-curling-game-20261228-2125/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

An original offline browser curling game built for the [make.fun `best-curling-game-20261228-2125` bounty](https://make.fun/c/best-curling-game-20261228-2125?ref=e6t2yqk1), featuring **persistent thermal glazed sweep lanes** (swept tracks stay faster and straighter all end for both teams), **6 Nordic & Alpine championship rinks**, **8 named AI Club Skips**, **12 called shots**, **18 tactical last-stone drills** with 3-star precision medals, a live **split-time stopwatch**, and a **WCF 0–4 Club Stat Sheet**.

## Play Locally

Requires Node.js 22.18+ and a desktop browser (zero dependencies, zero network requests):

```bash
node serve.ts
```

Open `http://localhost:8080` (or pass `--port 8125`). To build `/output` and verify `dossier.json`:

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Controls (Mouse + Keyboard)

- **Aim Skip's Target Broom**: Move mouse across the house/guard zone, or press `W A S D` / Arrow keys.
- **12 Skip Called Shots & Dual Handle Curl**: `C` cycles called shots · `Q` / `E` or Right-Click flips `IN-TURN (CW)` vs `OUT-TURN (CCW)` · `V` toggles Split Hack Release Cam.
- **Weight & Hack Release**: `1` Guard · `2` Draw · `3` Control Raise · `4` Peel Takeout · Hold & release `Space` or Left-Click at the Gold Notch (`Enter` delivers exact planned weight).
- **Sweep Persistent Thermal Glaze**: Hold `Space`, `W`, Left-Click, or scrub mouse rapidly while sliding (`+2.2m` carry extension, up to `38%` curl straightening, and lasting glazed fast-lanes on the sheet).
- **Modes & Analytics**: Top tabs switch between **Tour** (`K` cycles 6 rinks, `L` cycles 8 AI Skips, `F` 4/8 ends, `P` 2P pass-and-play), **18 Drills** (`G`), and **Club Stat Sheet** (`Tab`) · `M` audio · `H` rules · `R` retry/reset.

## Module Architecture (`game/src/`)

- `sheet-geometry.js` — World Curling 45.7m sheet coordinates, 12/8/4-ft house rings, hog/tee/back lines, and 1:1 isotropic viewport projection.
- `glazed-ice-lanes.js` — Persistent 2D thermal swept-ice pebble wear grid (`160x32`) shared by both teams across each end.
- `pebble-physics.js` — Speed-dependent pebble friction, glazed-lane modulation, asymmetric curl torque, hog-line release check, and 19.1 kg Ailsa granite collisions (`e = 0.93`).
- `sweeping-brush.js` — Twin-sweeper thermal film dynamics, back-to-hog / hog-to-hog split-time stopwatch, and frosted broom-scrub trail recorder.
- `match-rules.js` — 8-end scoring, Five-Rock Free Guard Zone restoration, and blank-end / scoring Hammer transfer.
- `rinks-and-skips.js` — 6 Nordic & Alpine venues with distinct ice speed/curl/glaze physics and 8 named AI Skips.
- `tactical-skip-ai.js` — 12 called shots, glaze-aware shooting-method hack solver (`solveHackDeliveryForTarget`), and Skip AI shot tree.
- `tactical-drills.js` — 18 playable tactical shot drills and famous last-stone puzzles with 3-star precision scoring.
- `club-stat-sheet.js` — Live WCF 0–4 curler shooting percentage, draw-to-button `cm`, scatter telemetry, and Hammer/Steal efficiency.
- `rink-ice-renderer.js`, `granite-stone-renderer.js`, `clubhouse-hud-renderer.js` — Modular Canvas 2D arena, granite, caliper, drawer, and stopwatch HUD renderers.
- `granite-audio.js`, `controls-hud.js`, `shot-staging.js`, `main.js` — Procedural WebAudio acoustics, unified mouse + keyboard controls, deterministic stages, and 60 Hz game loop.
