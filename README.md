# Fjord & Granite — Nordic Curling Club

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/Past-Tang/best-curling-game-20261228-2125/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/Past-Tang/best-curling-game-20261228-2125/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

An original offline browser curling game built for the [make.fun `best-curling-game-20261228-2125` bounty](https://make.fun/c/best-curling-game-20261228-2125?ref=e6t2yqk1), set in a warm Nordic spruce arena with true 1:1 isotropic overhead sheet geometry, speed-dependent pebbled-ice curl physics, active twin-sweeper thermal film control, Five-Rock Free Guard Zone rules, an 8-end clubhouse baseball scoreboard, and procedural WebAudio granite acoustics.

## Play Locally

Requires Node.js 22.18+ and a desktop browser (zero dependencies, zero network requests):

```bash
node serve.ts
```

Then open `http://localhost:8080` (or pass `--port 8125`). To build `/output` and verify `dossier.json` locally:

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Controls (Mouse + Keyboard)

- **Aim Skip's Target Broom**: Move mouse across the house/guard zone, or press `W A S D` / Arrow keys.
- **Flip Handle Curl (`IN-TURN CW` vs `OUT-TURN CCW`)**: `Q`, `E`, `Tab`, Right-Click, or click the turn buttons.
- **Weight Presets**: `1` Guard · `2` Draw to Button · `3` Control Tap · `4` Peel Takeout (or scroll wheel).
- **Deliver from Hack**: Hold & release `Space` or Left-Click near the gold target notch on the weight gauge (`Enter` delivers exact planned weight).
- **Sweep Pebble Film**: Hold `Space`, `W`, Left-Click, or scrub the mouse rapidly across the sliding stone to warm the ice film (`+2.2m` carry extension and up to `38%` straighter curl).
- **Match Options**: `F` toggles 8-End Championship / 4-End Quick Match · `P` toggles vs Tactical Skip AI / 2-Player Pass & Play · `M` toggles procedural audio · `H` opens rules · `R` resets match.

## Physics & Module Architecture (`game/src/`)

- `sheet-geometry.js` — World Curling 45.7m sheet coordinates, 12/8/4-ft house rings, hog/tee/back lines, and 1:1 isotropic camera projection.
- `pebble-physics.js` — Speed-dependent pebble friction, late-breaking asymmetric curl acceleration, and 19.1 kg Ailsa granite rigid-body collisions (`e = 0.93`) with gear-effect spin transfer.
- `sweeping-brush.js` — Twin-sweeper pebble thermal film dynamics and visible zig-zag brush melt trail recording.
- `match-rules.js` — 8-end scoring, Five-Rock Free Guard Zone violation restoration, hogged-stone enforcement, and blank-end / scoring Hammer transfer.
- `tactical-skip-ai.js` — Shooting-method hack delivery solver (`solveHackDeliveryForTarget`) and Skip tactical planner (center guards, draws around guards, freezes, and double takeouts).
- `rink-renderer.js` — Canvas 2D Nordic timber rink, cached pebbled ice, brush melt trail, granite stones, brass radial end calipers, and 8-end clubhouse scoreboard.
- `granite-audio.js` — Offline procedural WebAudio synthesis for ice-pebble roar, broom scrub swishes, and multi-modal granite collision clacks.
- `controls-hud.js` — Unified mouse + keyboard controls and HUD hit-testing.
- `shot-staging.js` & `main.js` — 60 Hz simulation loop and deterministic real-physics screenshot stages.
