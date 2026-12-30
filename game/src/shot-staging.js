// Deterministic real-physics staging for ?shot=cover, ?shot=delivery, ?shot=drills, and ?shot=stats.

import {
  FAR_TEE_LINE_X,
  VIEWPORT_LAYOUT,
} from './sheet-geometry.js';
import {
  beginPersistentGlazedRibbon,
  resetGlazeGridForNewSheet,
  seedHistoricalGlazedLane,
} from './glazed-ice-lanes.js';
import { stepCurlingSheetPhysics } from './pebble-physics.js';
import { createSweeperPairState } from './sweeping-brush.js';
import { scoreCompletedEnd } from './match-rules.js';
import { CHAMPIONSHIP_RINKS } from './rinks-and-skips.js';
import { solveHackDeliveryForTarget } from './tactical-skip-ai.js';
import { loadTacticalDrillIntoState } from './tactical-drills.js';
import {
  createClubStatSheet,
  recordCompletedEndStats,
  recordDeliveredShotTelemetry,
} from './club-stat-sheet.js';

export const STAGE_PRESETS = ['cover', 'delivery', 'drills', 'stats'];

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
  state.activeDrawer = null;
  state.hackSplitView = false;
  state.gameMode = 'TOUR';
  state.collisionEffects = [];
  state.brushTrail = [];
  state.sweeper = createSweeperPairState();
  resetGlazeGridForNewSheet(state.glazeGrid);
  state.cameraLeftX = VIEWPORT_LAYOUT.houseCameraLeftX;

  if (cleanName === 'cover') {
    // COVER (768x480): Sunnfjord Timber Lodge vs Skip Astrid Lindqvist, End 6 of 8 (5-4), FJORD Hammer,
    // 2 persistent glazed sweep lanes + 7 stones in guards & house + 8th sliding Fjord stone actively swept into 4-ft!
    state.activeRinkIndex = 0; // Sunnfjord Timber Lodge
    state.activeSkipIndex = 0; // Astrid Lindqvist
    const rink = CHAMPIONSHIP_RINKS[state.activeRinkIndex];
    const iceEnv = { glazeGrid: state.glazeGrid, rink };

    populateMidMatchScoreboard(state.match, 6, [1, 0, 2, 0, 2], [0, 2, 0, 2, 0], 'FJORD', 15);

    // Seed 2 persistent glazed fast-lanes from earlier swept stones in End 6
    seedHistoricalGlazedLane(
      state.glazeGrid,
      [
        { x: 25.4, y: 0.92 },
        { x: 28.4, y: 0.86 },
        { x: 31.2, y: 0.72 },
        { x: 34.1, y: 0.36 },
      ],
      0.78,
      'SKERRY'
    );
    seedHistoricalGlazedLane(
      state.glazeGrid,
      [
        { x: 25.5, y: -1.18 },
        { x: 28.6, y: -1.08 },
        { x: 31.6, y: -0.84 },
        { x: 34.7, y: -0.58 },
      ],
      0.72,
      'FJORD'
    );

    state.stones = [
      makeStationaryStone(1, 'SKERRY', 29.85, 0.24, 0.35),   // Skerry center guard
      makeStationaryStone(2, 'FJORD', 30.75, -1.46, -0.8),   // Fjord high corner guard
      makeStationaryStone(3, 'SKERRY', 31.35, 1.16, 1.15),   // Skerry low corner guard
      makeStationaryStone(4, 'SKERRY', 34.24, 0.34, -0.4),   // Skerry #1 shot stone on 4-ft
      makeStationaryStone(5, 'FJORD', 34.86, -0.58, 0.9),    // Fjord backing stone on 8-ft
      makeStationaryStone(6, 'FJORD', 33.42, 0.88, 0.25),    // Fjord front-8 stone
      makeStationaryStone(7, 'SKERRY', 35.16, 1.12, -1.2),   // Skerry back-12 stone
    ];

    const drawCall = solveHackDeliveryForTarget(34.12, -0.04, 1, 0, 0.62, iceEnv);
    const shooter = {
      id: 15,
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
    state.currentCallLabel = 'COME-AROUND DRAW';
    state.plannedDelivery = drawCall;
    beginPersistentGlazedRibbon(state.glazeGrid, 'FJORD', 1);

    const dt = 0.03;
    let t = 0;
    while (t < 34 && shooter.x < 33.24 && Math.hypot(shooter.vx, shooter.vy) > 0.15) {
      const sweepCmd = shooter.x > 24.4 ? 0.96 : 0.48;
      stepCurlingSheetPhysics(state.stones, state.sweeper, state.brushTrail, sweepCmd, dt, t, {}, iceEnv);
      t += dt;
    }
    state.simTime = 1.25;
    state.cameraLeftX = VIEWPORT_LAYOUT.houseCameraLeftX;
    return true;
  }

  if (cleanName === 'delivery') {
    // THUMB 1: Tromso Aurora Dome (Arctic emerald-teal palette) + Split Hack Release Cam + Dual Curl Corridors!
    state.activeRinkIndex = 1; // Tromso Aurora Dome
    state.activeSkipIndex = 2; // Freja Solberg
    state.hackSplitView = true;
    const rink = CHAMPIONSHIP_RINKS[state.activeRinkIndex];
    const iceEnv = { glazeGrid: state.glazeGrid, rink };

    populateMidMatchScoreboard(state.match, 4, [2, 0, 1], [0, 2, 0], 'FJORD', 9);
    seedHistoricalGlazedLane(
      state.glazeGrid,
      [
        { x: 25.6, y: 0.78 },
        { x: 29.6, y: 0.68 },
        { x: 33.8, y: 0.12 },
      ],
      0.8,
      'FJORD'
    );

    state.stones = [
      makeStationaryStone(1, 'SKERRY', 31.15, -0.04, 0.2),   // Tight center guard visible clear of hack inset
      makeStationaryStone(2, 'FJORD', 32.05, -1.26, -0.7),   // High corner guard
      makeStationaryStone(3, 'SKERRY', 33.92, -0.34, 1.05),  // Skerry stone in upper 4-ft
      makeStationaryStone(4, 'FJORD', 34.82, 0.76, -0.5),    // Fjord stone in lower 8-ft
      makeStationaryStone(5, 'SKERRY', 35.15, -0.92, 0.4),
    ];

    state.controls.turnDir = -1; // OUT-TURN (CCW) curving sharply up around the center guard
    state.controls.targetX = FAR_TEE_LINE_X + 0.05;
    state.controls.targetY = 0.02;
    state.controls.throughSpeed = 0;
    state.controls.calledShotId = 'COME_AROUND';
    state.controls.weightPresetId = 'DRAW';
    state.plannedDelivery = solveHackDeliveryForTarget(
      state.controls.targetX,
      state.controls.targetY,
      -1,
      0,
      0,
      iceEnv
    );
    state.alternateTurnDelivery = solveHackDeliveryForTarget(
      state.controls.targetX,
      state.controls.targetY,
      1,
      0,
      0,
      iceEnv
    );
    state.currentCallLabel = 'COME-AROUND DRAW';
    state.phase = 'AIM';
    state.isHumanTurn = true;
    state.simTime = 0.8;
    state.cameraLeftX = VIEWPORT_LAYOUT.houseCameraLeftX;
    return true;
  }

  if (cleanName === 'drills') {
    // THUMB 2: 18 Tactical Shot Drills & 6-Rink / 8-Skip Tour Drawer alongside Live Drill #11 Puzzle House!
    state.gameMode = 'DRILLS';
    state.activeSkipIndex = 4; // Ingrid Vestergaard
    state.drillProgress.starsByDrillId = {
      1: 3, 2: 3, 3: 2, 4: 3, 5: 3, 6: 2, 7: 3, 8: 2, 9: 3, 10: 3,
    };
    loadTacticalDrillIntoState(state, 10); // Drill #11: Double-Raise Takeout for Three (Grindelwald Glacier Hall)
    const rink = CHAMPIONSHIP_RINKS[state.activeRinkIndex];
    const iceEnv = { glazeGrid: state.glazeGrid, rink };

    state.plannedDelivery = solveHackDeliveryForTarget(
      state.controls.targetX,
      state.controls.targetY,
      state.controls.turnDir,
      state.controls.throughSpeed,
      0,
      iceEnv
    );
    state.alternateTurnDelivery = null;
    state.currentCallLabel = 'TAP-BACK RAISE';
    state.activeDrawer = 'DRILLS';
    state.simTime = 0.5;
    state.cameraLeftX = VIEWPORT_LAYOUT.houseCameraLeftX;
    return true;
  }

  if (cleanName === 'stats') {
    // THUMB 3: Cortina Dolomite Grand Rink — End 7 Brass Calipers (+3 PTS!) + Official Club Stat Sheet Drawer!
    state.activeRinkIndex = 5; // Cortina Dolomite Grand Rink
    state.activeSkipIndex = 7; // Henrik Dalgaard
    populateMidMatchScoreboard(state.match, 7, [1, 0, 2, 0, 2, 0], [0, 2, 0, 2, 0, 1], 'FJORD', 16);

    seedHistoricalGlazedLane(
      state.glazeGrid,
      [
        { x: 26.0, y: -0.65 },
        { x: 30.2, y: -0.42 },
        { x: 34.1, y: -0.1 },
      ],
      0.84,
      'FJORD'
    );
    seedHistoricalGlazedLane(
      state.glazeGrid,
      [
        { x: 26.2, y: 0.72 },
        { x: 30.5, y: 0.54 },
        { x: 34.3, y: 0.25 },
      ],
      0.76,
      'SKERRY'
    );

    state.stones = [
      makeStationaryStone(1, 'FJORD', 34.19, -0.20, 0.55),   // #1 Fjord (7 cm from button edge!)
      makeStationaryStone(2, 'FJORD', 33.80, 0.34, -0.35),   // #2 Fjord (32 cm)
      makeStationaryStone(3, 'FJORD', 34.56, 0.52, 0.75),    // #3 Fjord (54 cm)
      makeStationaryStone(4, 'SKERRY', 34.82, -0.72, 1.1),   // Skerry Cutoff Stone (84 cm)
      makeStationaryStone(5, 'SKERRY', 33.18, -1.04, 0.25),  // Outer 12-ft Skerry
      makeStationaryStone(6, 'FJORD', 35.34, -0.24, -0.8),
    ];

    const summary = scoreCompletedEnd(state.match, state.stones);
    state.statSheet = createClubStatSheet();

    const sampleHistory = [
      { end: 5, stoneNumber: 13, team: 'FJORD', callLabel: 'COME-AROUND DRAW', isTakeout: false, wcfPoints: 4, distToPinCm: 18, relPinX: 0.12, relPinY: -0.14, sweepCarryMeters: 2.1, splitTimeSec: 14.18 },
      { end: 5, stoneNumber: 14, team: 'SKERRY', callLabel: 'DOUBLE TAKEOUT', isTakeout: true, wcfPoints: 3, distToPinCm: 64, relPinX: -0.45, relPinY: 0.44, sweepCarryMeters: 1.2, splitTimeSec: 9.42 },
      { end: 5, stoneNumber: 15, team: 'FJORD', callLabel: 'PINPOINT FREEZE', isTakeout: false, wcfPoints: 4, distToPinCm: 22, relPinX: -0.18, relPinY: 0.12, sweepCarryMeters: 1.9, splitTimeSec: 14.26 },
      { end: 6, stoneNumber: 11, team: 'SKERRY', callLabel: 'HIT AND ROLL', isTakeout: true, wcfPoints: 3, distToPinCm: 48, relPinX: 0.34, relPinY: 0.32, sweepCarryMeters: 1.4, splitTimeSec: 10.15 },
      { end: 6, stoneNumber: 12, team: 'FJORD', callLabel: 'GLAZED PORT DRAW', isTakeout: false, wcfPoints: 3, distToPinCm: 35, relPinX: 0.26, relPinY: -0.22, sweepCarryMeters: 2.4, splitTimeSec: 14.44 },
      { end: 6, stoneNumber: 16, team: 'SKERRY', callLabel: 'DRAW TO BUTTON', isTakeout: false, wcfPoints: 4, distToPinCm: 19, relPinX: 0.08, relPinY: -0.17, sweepCarryMeters: 1.7, splitTimeSec: 14.12 },
      { end: 7, stoneNumber: 13, team: 'FJORD', callLabel: 'DOUBLE TAKEOUT', isTakeout: true, wcfPoints: 4, distToPinCm: 54, relPinX: 0.42, relPinY: 0.52, sweepCarryMeters: 2.6, splitTimeSec: 9.18 },
      { end: 7, stoneNumber: 14, team: 'SKERRY', callLabel: 'PINPOINT FREEZE', isTakeout: false, wcfPoints: 2, distToPinCm: 84, relPinX: 0.68, relPinY: -0.72, sweepCarryMeters: 1.1, splitTimeSec: 13.86 },
      { end: 7, stoneNumber: 15, team: 'FJORD', callLabel: 'TAP-BACK RAISE', isTakeout: true, wcfPoints: 4, distToPinCm: 32, relPinX: -0.34, relPinY: 0.34, sweepCarryMeters: 3.1, splitTimeSec: 11.24 },
      { end: 7, stoneNumber: 16, team: 'FJORD', callLabel: 'COME-AROUND DRAW', isTakeout: false, wcfPoints: 4, distToPinCm: 7, relPinX: 0.05, relPinY: -0.20, sweepCarryMeters: 3.3, splitTimeSec: 14.22 },
    ];
    for (const rec of sampleHistory) {
      recordDeliveredShotTelemetry(state.statSheet, rec);
    }
    recordCompletedEndStats(state.statSheet, { completedEnd: 1, previousHammer: 'SKERRY', scoringTeam: 'FJORD', points: 1 });
    recordCompletedEndStats(state.statSheet, { completedEnd: 2, previousHammer: 'SKERRY', scoringTeam: 'SKERRY', points: 2 });
    recordCompletedEndStats(state.statSheet, { completedEnd: 3, previousHammer: 'FJORD', scoringTeam: 'FJORD', points: 2 });
    recordCompletedEndStats(state.statSheet, { completedEnd: 4, previousHammer: 'SKERRY', scoringTeam: 'SKERRY', points: 2 });
    recordCompletedEndStats(state.statSheet, { completedEnd: 5, previousHammer: 'FJORD', scoringTeam: 'FJORD', points: 2 });
    recordCompletedEndStats(state.statSheet, { completedEnd: 6, previousHammer: 'SKERRY', scoringTeam: 'SKERRY', points: 1 });
    recordCompletedEndStats(state.statSheet, summary);

    state.phase = 'END_SUMMARY';
    state.activeDrawer = 'STATS';
    state.cameraLeftX = VIEWPORT_LAYOUT.houseCameraLeftX;
    return true;
  }

  return false;
}
