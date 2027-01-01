# Fjord & Granite — Nordic Curling Club

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/Past-Tang/best-curling-game-20261228-2125/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/Past-Tang/best-curling-game-20261228-2125/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

An original offline browser curling game built for the [make.fun `best-curling-game-20261228-2125` bounty](https://make.fun/c/best-curling-game-20261228-2125?ref=e6t2yqk1), set inside a **handcrafted Nordic Timber Curling Hall** with a **hanging cumulative club end-board**, **persistent thermal glazed sweep lanes** (swept tracks stay faster and straighter all end for both teams), **asymmetric planted sweepers**, a **multi-stone rollout Skip AI**, **18 tactical last-stone drills** (including live Five-Rock Free Guard Zone tick enforcement), and a **pivoting brass biter caliper**.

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

- `main.js` — Fixed-step 60 Hz match loop (`createMatchSession`, `stepMatchFrame`, `startCurlingGame`) and mode orchestration.
- `stone-physics.js` — Speed-dependent pebbled-ice friction, curl lateral acceleration, energy-conserving tangential spinning Ailsa granite collisions (`e = 0.93`), and boundary enforcement.
- `sweep-ice.js` — Persistent `160x32` swept-ice thermal glaze grid, continuous segment stamping, and twin-sweeper film dynamics.
- `end-rules.js` — Official World Curling Five-Rock Free Guard Zone restoration, Euclidean biter house measurement, and blank/scoring Hammer transfer.
- `delivery.js` — Exact `1/60 s` shooting-method hack release solver (`solveHackReleasePlan`) and swept vs unswept curl branch comparator.
- `skip-ai.js` — Multi-stone deterministic rollout Skip AI with Five-Rock legality and best opponent reply lookahead across 12 called shots.
- `rink-renderer.js` — Nordic Timber Curling Hall rafters, sub-ice painted house rings, wet-ice swept glaze wake, asymmetric planted sweepers, and split `45.72 m` hack-to-house view.
- `club-scoreboard.js` — Hanging dark-green & cream cumulative club end-board (`1..12 + BLK`), physical wooden Hammer peg, wool pennants, and pine skip bench rail.
- `rink-audio.js` — Procedural offline WebAudio acoustics for multi-modal granite clacks, pebbled-ice glide rumble, and broom brush strokes.
- `shot-controls.js` — Mouse and keyboard rink controls with synchronous aim latching, quick-tap broom guard, weight charging, and manual sweep scrubbing.
- `stone-art.js` — Sculpted Ailsa granite stones with broad pale-grey striking bands, gooseneck handles, collision frost/spark vectors, Skip in house, and pivoting brass biter caliper.
- `tactical-drills.js` — 18 playable tactical curling drills and last-stone puzzles with 3-star precision grading.
- `club-stats.js` — Live WCF 0–4 curler shooting percentage, draw-to-button `cm`, and Hammer/Steal telemetry.
- `capture-replays.js` — Deterministic fixed-step real-physics replay staging and double-takeout rest verification.
- `sheet-geometry.js` — World Curling sheet dimensions, 1:1 isotropic viewport projection, 6 Nordic halls, and 8 AI club skips.
