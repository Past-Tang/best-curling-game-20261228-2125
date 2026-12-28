// Deterministic real-physics staging for ?shot=cover, ?shot=aim, ?shot=takeout, and ?shot=scoring.

import {
  FAR_TEE_LINE_X,
  VIEWPORT_LAYOUT,
} from './sheet-geometry.js';
import { stepCurlingSheetPhysics } from './pebble-physics.js';
import { createSweeperPairState } from './sweeping-brush.js';
import { scoreCompletedEnd } from './match-rules.js';
import { solveHackDeliveryForTarget } from './tactical-skip-ai.js';

export const STAGE_PRESETS = ['cover', 'aim', 'takeout', 'scoring'];

function makeStationaryStone(id, team, x, y, angle = 0.4) {
  return {
    id,
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    omega: 0,
    angle,
    inPlay: true,
    isDeliveredShooter: false,
    crossedFarHog: true,
    touchedAnotherStone: false,
    postContact: false,
  };
}

function populateMidMatchScoreboard(match, currentEnd, fjordScores, skerryScores, hammerTeam, deliveredCount) {
  match.currentEnd = currentEnd;
  match.hammerTeam = hammerTeam;
  match.stonesDeliveredInEnd = deliveredCount;
  match.matchComplete = false;
  for (let i = 0; i < match.totalEnds; i++) {
    match.endScores.FJORD[i] = i < fjordScores.length ? fjordScores[i] : null;
    match.endScores.SKERRY[i] = i < skerryScores.length ? skerryScores[i] : null;
  }
  match.totals.FJORD = fjordScores.reduce((a, b) => a + b, 0);
  match.totals.SKERRY = skerryScores.reduce((a, b) => a + b, 0);
}

export function applyDeterministicScreenshotStage(state, shotName) {
  const cleanName = String(shotName || '').toLowerCase();
  if (!STAGE_PRESETS.includes(cleanName)) return false;

  state.helpOpen = false;
  state.bannerTimer = 0;
  state.collisionEffects = [];
  state.brushTrail = [];
  state.sweeper = createSweeperPairState();
  state.cameraLeftX = VIEWPORT_LAYOUT.houseCameraLeftX;

  if (cleanName === 'cover') {
    // COVER (768x480): End 6 of 8, Score 4 - 3, FJORD holds Hammer, 6 stones in guards & house,
    // active Fjord Gold IN-TURN draw curving wide around a Skerry center guard with glowing swept brush trail & twin sweepers!
    populateMidMatchScoreboard(state.match, 6, [1, 0, 2, 0, 1], [0, 2, 0, 1, 0], 'FJORD', 13);

    state.stones = [
      makeStationaryStone(1, 'SKERRY', 29.95, 0.22, 0.35),   // Skerry center guard (shooter curls cleanly ABOVE it!)
      makeStationaryStone(2, 'FJORD', 30.85, -1.48, -0.8),   // Fjord high corner guard
      makeStationaryStone(3, 'SKERRY', 31.45, 1.12, 1.15),   // Skerry low guard
      makeStationaryStone(4, 'SKERRY', 34.26, 0.38, -0.4),   // Skerry #1 shot stone in 4-ft ring
      makeStationaryStone(5, 'FJORD', 34.88, -0.62, 0.9),    // Fjord backing stone in 8-ft ring
      makeStationaryStone(6, 'SKERRY', 35.12, 1.16, -1.2),   // Skerry outer 12-ft stone
    ];

    // Solve an IN-TURN (CW) draw that starts high (y < -0.65 at hog line) and curls down toward the button!
    const drawCall = solveHackDeliveryForTarget(34.22, -0.04, 1, 0, 0.62);
    const shooter = {
      id: 14,
      team: 'FJORD',
      x: drawCall.startX,
      y: drawCall.startY,
      vx: drawCall.vx,
      vy: drawCall.vy,
      omega: drawCall.omega,
      angle: 0,
      inPlay: true,
      isDeliveredShooter: true,
      crossedFarHog: false,
      touchedAnotherStone: false,
      postContact: false,
    };
    state.stones.push(shooter);
    state.phase = 'SLIDING';
    state.isHumanTurn = true;
    state.currentCallLabel = 'IN-TURN SWEEP TO BUTTON';
    state.plannedDelivery = drawCall;

    // Advance real physics until the swept stone curves into the 8-ft/4-ft house (x = 33.12m) at ~0.72 m/s!
    const dt = 0.03;
    let t = 0;
    while (t < 34 && shooter.x < 33.12 && Math.hypot(shooter.vx, shooter.vy) > 0.15) {
      const sweepCmd = shooter.x > 24.5 ? 0.96 : 0.48;
      stepCurlingSheetPhysics(state.stones, state.sweeper, state.brushTrail, sweepCmd, dt, t);
      t += dt;
    }
    state.cameraLeftX = VIEWPORT_LAYOUT.houseCameraLeftX;
    return true;
  }

  if (cleanName === 'aim') {
    // THUMB 1: Skip tactical broom call & wide dual unswept/swept curl envelope curving around a tight center guard!
    populateMidMatchScoreboard(state.match, 4, [1, 0, 2], [0, 2, 0], 'FJORD', 9);
    state.stones = [
      makeStationaryStone(1, 'SKERRY', 30.20, -0.04, 0.2),   // Tight center guard blocking direct center draw
      makeStationaryStone(2, 'FJORD', 31.15, -1.24, -0.7),   // High corner guard
      makeStationaryStone(3, 'SKERRY', 33.90, -0.34, 1.05),  // Skerry stone in upper 4-ft
      makeStationaryStone(4, 'FJORD', 34.82, 0.78, -0.5),    // Fjord stone in lower 8-ft
    ];
    state.controls.turnDir = -1; // OUT-TURN (CCW) aimed wide below (y ~ +1.1m) curling sharply UP around the center guard!
    state.controls.targetX = FAR_TEE_LINE_X + 0.06;
    state.controls.targetY = 0.02;
    state.controls.throughSpeed = 0;
    state.controls.weightPresetId = 'DRAW';
    state.plannedDelivery = solveHackDeliveryForTarget(
      state.controls.targetX,
      state.controls.targetY,
      state.controls.turnDir,
      0,
      0
    );
    state.currentCallLabel = 'OUT-TURN AROUND GUARD';
    state.phase = 'AIM';
    state.isHumanTurn = true;
    state.cameraLeftX = VIEWPORT_LAYOUT.houseCameraLeftX;
    return true;
  }

  if (cleanName === 'takeout') {
    // THUMB 2: High-weight Peel/Double Takeout granite impact blasting two opponent stones from the 4-ft ring!
    populateMidMatchScoreboard(state.match, 7, [1, 0, 2, 0, 1, 2], [0, 2, 0, 1, 0, 0], 'SKERRY', 12);
    state.stones = [
      makeStationaryStone(1, 'FJORD', 30.55, -1.28, 0.6),
      makeStationaryStone(2, 'SKERRY', 33.76, -0.10, 0.2),   // Front Skerry stone in 4-ft ring
      makeStationaryStone(3, 'SKERRY', 34.08, 0.14, -0.9),   // Second Skerry stone angled behind for double takeout!
      makeStationaryStone(4, 'FJORD', 34.96, -0.86, 0.4),
    ];

    const peelCall = solveHackDeliveryForTarget(33.72, -0.18, 1, 2.48, 0.72);
    const shooter = {
      id: 13,
      team: 'FJORD',
      x: peelCall.startX,
      y: peelCall.startY,
      vx: peelCall.vx,
      vy: peelCall.vy,
      omega: peelCall.omega,
      angle: 0,
      inPlay: true,
      isDeliveredShooter: true,
      crossedFarHog: false,
      touchedAnotherStone: false,
      postContact: false,
    };
    state.stones.push(shooter);
    state.phase = 'SLIDING';
    state.isHumanTurn = true;
    state.currentCallLabel = 'DOUBLE TAKEOUT IMPACT';
    state.plannedDelivery = peelCall;

    let firstCollisionTime = null;
    const dt = 0.015;
    let t = 0;
    while (t < 32) {
      const sweepCmd = !shooter.postContact ? 0.88 : 0.0;
      stepCurlingSheetPhysics(state.stones, state.sweeper, state.brushTrail, sweepCmd, dt, t, {
        onCollision: (hit) => {
          if (firstCollisionTime === null) firstCollisionTime = t;
          state.collisionEffects.push({
            x: hit.x,
            y: hit.y,
            impactSpeed: hit.impactSpeed,
            age: 0.16,
            maxAge: 0.9,
            showVectors: state.collisionEffects.length === 0,
          });
        },
      });
      t += dt;
      if (firstCollisionTime !== null && t - firstCollisionTime >= 0.30) {
        break;
      }
    }
    state.cameraLeftX = VIEWPORT_LAYOUT.houseCameraLeftX;
    return true;
  }

  if (cleanName === 'scoring') {
    // THUMB 3: End-complete brass radial caliper measurement highlighting FJORD +2 counting stones & Hammer transfer!
    populateMidMatchScoreboard(state.match, 6, [1, 0, 2, 0, 1], [0, 2, 0, 1, 0], 'FJORD', 16);
    state.stones = [
      makeStationaryStone(1, 'FJORD', 34.18, -0.21, 0.55),  // #1 Shot Stone (22 cm from button!)
      makeStationaryStone(2, 'FJORD', 33.74, 0.39, -0.35),  // #2 Counting Stone (56 cm from button!)
      makeStationaryStone(3, 'SKERRY', 34.68, -0.71, 1.1),  // Closest Skerry Cutoff Stone (89 cm from button!)
      makeStationaryStone(4, 'FJORD', 35.18, 0.62, -0.8),   // 3rd Fjord stone outside cutoff
      makeStationaryStone(5, 'SKERRY', 33.12, -1.02, 0.25), // Outer 12-ft Skerry stone
      makeStationaryStone(6, 'SKERRY', 30.65, 0.44, -0.6),  // Remaining FGZ guard
    ];
    scoreCompletedEnd(state.match, state.stones);
    state.phase = 'END_SUMMARY';
    state.cameraLeftX = VIEWPORT_LAYOUT.houseCameraLeftX;
    return true;
  }

  return false;
}
