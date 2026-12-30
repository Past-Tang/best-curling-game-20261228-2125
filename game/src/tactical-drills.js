// Eighteen playable Tactical Shot Drills & Famous Last-Stone Curling Puzzles with 3-Star precision medals.

import { FAR_TEE_LINE_X, TEE_CENTER, distanceToTee } from './sheet-geometry.js';
import {
  resetGlazeGridForNewSheet,
  seedHistoricalGlazedLane,
} from './glazed-ice-lanes.js';

export const TACTICAL_SHOT_DRILLS = [
  {
    id: 1,
    title: '1. Draw the Cold Pin',
    category: 'DRAW',
    rinkIndex: 0,
    calledShotId: 'DRAW_BUTTON',
    turnDir: 1,
    goalText: 'Draw open ice to rest inside the 4-ft ring (3★ within 22 cm of button).',
    recommendedTarget: { x: FAR_TEE_LINE_X, y: 0.0, throughSpeed: 0 },
    minPointsToPass: 1,
    starThresholdsCm: [22, 52, 115],
    stones: [
      { team: 'SKERRY', x: 34.85, y: 0.96 },
      { team: 'SKERRY', x: 33.45, y: -1.12 },
    ],
    glazedPaths: [],
  },
  {
    id: 2,
    title: '2. Come-Around Center Guard',
    category: 'COME-AROUND',
    rinkIndex: 0,
    calledShotId: 'COME_AROUND',
    turnDir: -1,
    goalText: 'Curl an Out-Turn draw cleanly around the tight crimson center guard.',
    recommendedTarget: { x: 34.12, y: -0.05, throughSpeed: 0 },
    minPointsToPass: 1,
    starThresholdsCm: [28, 60, 110],
    stones: [
      { team: 'SKERRY', x: 30.18, y: -0.02 },
      { team: 'SKERRY', x: 34.62, y: 0.58 },
    ],
    glazedPaths: [
      [{ x: 25.6, y: 0.78 }, { x: 29.8, y: 0.66 }, { x: 33.6, y: 0.16 }],
    ],
  },
  {
    id: 3,
    title: '3. Glazed-Lane Port Thread',
    category: 'PORT DRAW',
    rinkIndex: 1,
    calledShotId: 'PORT_DRAW',
    turnDir: 1,
    goalText: 'Ride the fast persistent glazed lane between twin guards onto the tee.',
    recommendedTarget: { x: 34.14, y: 0.04, throughSpeed: 0 },
    minPointsToPass: 1,
    starThresholdsCm: [26, 56, 95],
    stones: [
      { team: 'SKERRY', x: 30.45, y: -0.64 },
      { team: 'SKERRY', x: 30.55, y: 0.42 },
      { team: 'SKERRY', x: 34.55, y: -0.62 },
    ],
    glazedPaths: [
      [{ x: 25.5, y: -0.42 }, { x: 30.2, y: -0.14 }, { x: 34.1, y: 0.04 }],
    ],
  },
  {
    id: 4,
    title: '4. Pinpoint Freeze on Shot Stone',
    category: 'FREEZE',
    rinkIndex: 2,
    calledShotId: 'FREEZE',
    turnDir: 1,
    goalText: 'Nestle dead-weight onto the face of Skerry’s back-four stone without moving it.',
    recommendedTarget: { x: 34.04, y: -0.08, throughSpeed: 0 },
    minPointsToPass: 1,
    starThresholdsCm: [24, 48, 88],
    stones: [
      { team: 'SKERRY', x: 34.36, y: -0.08 },
      { team: 'FJORD', x: 30.35, y: -0.12 },
    ],
    glazedPaths: [],
  },
  {
    id: 5,
    title: '5. Tap-Back Raise to Button',
    category: 'RAISE',
    rinkIndex: 3,
    calledShotId: 'TAP_RAISE',
    turnDir: 1,
    goalText: 'Promote your own yellow front-house guard straight onto the button for +2!',
    recommendedTarget: { x: 32.62, y: 0.02, throughSpeed: 1.38 },
    minPointsToPass: 2,
    starThresholdsCm: [32, 65, 115],
    stones: [
      { team: 'FJORD', x: 32.78, y: 0.02 },
      { team: 'FJORD', x: 34.58, y: -0.42 },
      { team: 'SKERRY', x: 34.72, y: 0.68 },
    ],
    glazedPaths: [
      [{ x: 25.8, y: -0.35 }, { x: 30.0, y: -0.18 }, { x: 32.7, y: 0.02 }],
    ],
  },
  {
    id: 6,
    title: '6. Hit-and-Roll Behind Corner',
    category: 'HIT & ROLL',
    rinkIndex: 0,
    calledShotId: 'HIT_AND_ROLL',
    turnDir: -1,
    goalText: 'Strike the outer crimson stone on the high edge and roll under your corner guard.',
    recommendedTarget: { x: 33.95, y: 0.86, throughSpeed: 2.05 },
    minPointsToPass: 1,
    starThresholdsCm: [48, 85, 140],
    stones: [
      { team: 'FJORD', x: 30.8, y: -0.92 },
      { team: 'SKERRY', x: 34.08, y: 0.74 },
      { team: 'SKERRY', x: 35.1, y: -1.15 },
    ],
    glazedPaths: [],
  },
  {
    id: 7,
    title: '7. Clean Double Takeout',
    category: 'DOUBLE TAKEOUT',
    rinkIndex: 4,
    calledShotId: 'DOUBLE_TAKEOUT',
    turnDir: 1,
    goalText: 'Clear both Skerry counters from the 4-ft ring and stay in the house to score +2!',
    recommendedTarget: { x: 33.76, y: -0.17, throughSpeed: 2.48 },
    minPointsToPass: 1,
    starThresholdsCm: [45, 92, 165],
    stones: [
      { team: 'SKERRY', x: 33.82, y: -0.10 },
      { team: 'SKERRY', x: 34.16, y: 0.16 },
      { team: 'FJORD', x: 34.92, y: -0.84 },
    ],
    glazedPaths: [
      [{ x: 25.5, y: -0.24 }, { x: 30.0, y: -0.21 }, { x: 33.6, y: -0.16 }],
    ],
  },
  {
    id: 8,
    title: '8. Five-Rock Legal Tick Shot',
    category: 'TICK SHOT',
    rinkIndex: 1,
    calledShotId: 'TICK_SHOT',
    turnDir: 1,
    goalText: 'Nudge the center guard sideways onto the 12-ft wing without knocking it out of bounds!',
    recommendedTarget: { x: 30.15, y: -0.21, throughSpeed: 1.48 },
    minPointsToPass: 1,
    starThresholdsCm: [55, 95, 160],
    stones: [
      { team: 'SKERRY', x: 30.32, y: -0.02 },
      { team: 'FJORD', x: 34.34, y: 0.25 },
    ],
    glazedPaths: [],
  },
  {
    id: 9,
    title: '9. Triple-Guard Labyrinth',
    category: 'COME-AROUND',
    rinkIndex: 2,
    calledShotId: 'COME_AROUND',
    turnDir: 1,
    goalText: 'Sweep an Alpine big-curl In-Turn draw past three staggered guards onto the pin.',
    recommendedTarget: { x: 34.14, y: 0.06, throughSpeed: 0 },
    minPointsToPass: 1,
    starThresholdsCm: [30, 62, 110],
    stones: [
      { team: 'SKERRY', x: 29.6, y: -0.15 },
      { team: 'SKERRY', x: 30.8, y: 0.58 },
      { team: 'FJORD', x: 31.3, y: -1.18 },
      { team: 'SKERRY', x: 34.48, y: -0.44 },
    ],
    glazedPaths: [],
  },
  {
    id: 10,
    title: '10. Heavy Peel Through Traffic',
    category: 'PEEL',
    rinkIndex: 4,
    calledShotId: 'PEEL_GUARD',
    turnDir: -1,
    goalText: 'Blast the top Skerry guard into the house pile to clear the scoring lane for +2.',
    recommendedTarget: { x: 31.15, y: -0.06, throughSpeed: 2.55 },
    minPointsToPass: 1,
    starThresholdsCm: [50, 95, 160],
    stones: [
      { team: 'SKERRY', x: 31.28, y: -0.02 },
      { team: 'SKERRY', x: 33.95, y: 0.08 },
      { team: 'FJORD', x: 34.42, y: -0.68 },
      { team: 'FJORD', x: 34.52, y: 0.78 },
    ],
    glazedPaths: [],
  },
  {
    id: 11,
    title: '11. Double-Raise Takeout for Three',
    category: 'RAISE TAKEOUT',
    rinkIndex: 2,
    calledShotId: 'TAP_RAISE',
    turnDir: 1,
    goalText: 'Drive your yellow top-12 stone into Skerry’s shot rock to count 3 yellow stones!',
    recommendedTarget: { x: 32.38, y: -0.08, throughSpeed: 1.95 },
    minPointsToPass: 2,
    starThresholdsCm: [38, 72, 130],
    stones: [
      { team: 'FJORD', x: 32.54, y: -0.06 },
      { team: 'SKERRY', x: 34.08, y: -0.04 },
      { team: 'FJORD', x: 34.44, y: -0.58 },
      { team: 'FJORD', x: 34.52, y: 0.56 },
      { team: 'SKERRY', x: 30.2, y: 0.88 },
      { team: 'SKERRY', x: 35.3, y: 1.15 },
    ],
    glazedPaths: [
      [{ x: 25.4, y: -0.46 }, { x: 29.4, y: -0.26 }, { x: 32.4, y: -0.08 }],
      [{ x: 26.0, y: 0.85 }, { x: 30.6, y: 0.72 }, { x: 34.4, y: 0.48 }],
    ],
  },
  {
    id: 12,
    title: '12. Nose Takeout for Four',
    category: 'NOSE HIT',
    rinkIndex: 3,
    calledShotId: 'NOSE_TAKEOUT',
    turnDir: 1,
    goalText: 'Stick a dead-nose takeout on Skerry’s lone counter to score a massive 4-ender!',
    recommendedTarget: { x: 34.06, y: 0.0, throughSpeed: 2.18 },
    minPointsToPass: 3,
    starThresholdsCm: [28, 60, 115],
    stones: [
      { team: 'SKERRY', x: 34.18, y: 0.0 },
      { team: 'FJORD', x: 34.55, y: -0.56 },
      { team: 'FJORD', x: 34.58, y: 0.58 },
      { team: 'FJORD', x: 33.48, y: -0.82 },
    ],
    glazedPaths: [],
  },
  {
    id: 13,
    title: '13. Out-Turn Cliffhanger Bury',
    category: 'COME-AROUND',
    rinkIndex: 5,
    calledShotId: 'COME_AROUND',
    turnDir: -1,
    goalText: 'Swing from the wide 12-ft board edge behind two stacked guards onto the button.',
    recommendedTarget: { x: 34.16, y: 0.08, throughSpeed: 0 },
    minPointsToPass: 1,
    starThresholdsCm: [26, 54, 98],
    stones: [
      { team: 'SKERRY', x: 29.95, y: 0.14 },
      { team: 'FJORD', x: 30.35, y: 0.22 },
      { team: 'SKERRY', x: 34.42, y: -0.36 },
      { team: 'SKERRY', x: 34.72, y: 0.72 },
    ],
    glazedPaths: [],
  },
  {
    id: 14,
    title: '14. Angle-Runback Extraction',
    category: 'RAISE TAKEOUT',
    rinkIndex: 5,
    calledShotId: 'DOUBLE_TAKEOUT',
    turnDir: -1,
    goalText: 'Run back your angled guard at x=31.4m into Skerry’s buried button counter!',
    recommendedTarget: { x: 31.26, y: 0.44, throughSpeed: 2.25 },
    minPointsToPass: 1,
    starThresholdsCm: [44, 86, 145],
    stones: [
      { team: 'FJORD', x: 31.42, y: 0.36 },
      { team: 'SKERRY', x: 34.12, y: -0.06 },
      { team: 'FJORD', x: 34.74, y: 0.54 },
    ],
    glazedPaths: [],
  },
  {
    id: 15,
    title: '15. Riding Opponent Glazed Track',
    category: 'GLAZED DRAW',
    rinkIndex: 4,
    calledShotId: 'DRAW_BUTTON',
    turnDir: 1,
    goalText: 'Account for Skerry’s fast glazed track (+13% carry) so you don’t slide through!',
    recommendedTarget: { x: 33.88, y: 0.02, throughSpeed: 0 },
    minPointsToPass: 1,
    starThresholdsCm: [25, 52, 95],
    stones: [
      { team: 'SKERRY', x: 34.52, y: 0.24 },
      { team: 'SKERRY', x: 30.8, y: 0.92 },
    ],
    glazedPaths: [
      [{ x: 24.5, y: -0.72 }, { x: 29.2, y: -0.45 }, { x: 34.2, y: 0.02 }],
    ],
  },
  {
    id: 16,
    title: '16. Back-Four Pocket Against Three',
    category: 'DRAW',
    rinkIndex: 1,
    calledShotId: 'PORT_DRAW',
    turnDir: -1,
    goalText: 'Squeeze through a narrow 4-ft port and stop on the back-button against three!',
    recommendedTarget: { x: 34.22, y: -0.02, throughSpeed: 0 },
    minPointsToPass: 1,
    starThresholdsCm: [24, 46, 82],
    stones: [
      { team: 'SKERRY', x: 33.62, y: -0.48 },
      { team: 'SKERRY', x: 33.66, y: 0.52 },
      { team: 'SKERRY', x: 34.86, y: 0.04 },
    ],
    glazedPaths: [
      [{ x: 25.8, y: 0.72 }, { x: 30.4, y: 0.48 }, { x: 34.2, y: 0.0 }],
    ],
  },
  {
    id: 17,
    title: '17. Extra-End Hammer Freeze',
    category: 'FREEZE',
    rinkIndex: 5,
    calledShotId: 'FREEZE',
    turnDir: 1,
    goalText: 'Out-draw two Skerry counters by freezing dead onto the tee pinhole!',
    recommendedTarget: { x: 34.08, y: 0.02, throughSpeed: 0 },
    minPointsToPass: 1,
    starThresholdsCm: [20, 42, 76],
    stones: [
      { team: 'SKERRY', x: 34.38, y: 0.16 },
      { team: 'SKERRY', x: 34.28, y: -0.52 },
      { team: 'FJORD', x: 30.25, y: -0.18 },
      { team: 'FJORD', x: 30.9, y: 0.76 },
    ],
    glazedPaths: [],
  },
  {
    id: 18,
    title: '18. Nordic Grand Slam Final Shot',
    category: 'CHAMPIONSHIP',
    rinkIndex: 5,
    calledShotId: 'COME_AROUND',
    turnDir: 1,
    goalText: 'Down by 1 in End 8: curl around two guards and tap Skerry off the pin to score +2!',
    recommendedTarget: { x: 34.05, y: -0.04, throughSpeed: 0.95 },
    minPointsToPass: 2,
    starThresholdsCm: [32, 68, 120],
    stones: [
      { team: 'SKERRY', x: 29.95, y: 0.12 },
      { team: 'SKERRY', x: 31.15, y: -0.98 },
      { team: 'SKERRY', x: 34.18, y: 0.04 },
      { team: 'FJORD', x: 34.48, y: -0.38 },
      { team: 'SKERRY', x: 35.02, y: 0.88 },
    ],
    glazedPaths: [
      [{ x: 25.4, y: -0.82 }, { x: 29.8, y: -0.52 }, { x: 34.0, y: -0.04 }],
    ],
  },
];

export function createDrillProgressState() {
  return {
    activeDrillIndex: 0,
    starsByDrillId: {},
    bestCmByDrillId: {},
    lastResultBanner: null,
  };
}

export function loadTacticalDrillIntoState(state, drillIndex) {
  const safeIdx = ((drillIndex % TACTICAL_SHOT_DRILLS.length) + TACTICAL_SHOT_DRILLS.length) % TACTICAL_SHOT_DRILLS.length;
  const drill = TACTICAL_SHOT_DRILLS[safeIdx];
  state.drillProgress.activeDrillIndex = safeIdx;
  state.drillProgress.lastResultBanner = null;
  state.activeRinkIndex = drill.rinkIndex;

  resetGlazeGridForNewSheet(state.glazeGrid);
  for (const path of drill.glazedPaths) {
    seedHistoricalGlazedLane(state.glazeGrid, path, 0.78, 'SKERRY');
  }

  state.stones = drill.stones.map((s, idx) => ({
    id: idx + 1,
    team: s.team,
    x: s.x,
    y: s.y,
    vx: 0,
    vy: 0,
    omega: 0,
    angle: (idx % 2 === 0 ? 0.45 : -0.65),
    inPlay: true,
    isDeliveredShooter: false,
    crossedFarHog: true,
    touchedAnotherStone: false,
    postContact: false,
  }));
  state.nextStoneId = state.stones.length + 1;
  state.brushTrail = [];
  state.collisionEffects = [];

  state.match.currentEnd = 8;
  state.match.hammerTeam = 'FJORD';
  state.match.stonesDeliveredInEnd = 15; // Final Hammer stone (#16 of 16)!

  state.controls.turnDir = drill.turnDir;
  state.controls.targetX = drill.recommendedTarget.x;
  state.controls.targetY = drill.recommendedTarget.y;
  state.controls.throughSpeed = drill.recommendedTarget.throughSpeed;
  state.controls.calledShotId = drill.calledShotId;
  state.controls.weightPresetId =
    drill.recommendedTarget.throughSpeed >= 2.0
      ? 'TAKEOUT'
      : drill.recommendedTarget.throughSpeed > 0.5
        ? 'CONTROL'
        : drill.recommendedTarget.x < 32.0
          ? 'GUARD'
          : 'DRAW';
  state.controls.dirty = true;
  state.isHumanTurn = true;
  state.phase = 'AIM';

  return drill;
}

export function evaluateTacticalDrillAttempt(drill, stones, houseEval) {
  const fjordWonEnd = houseEval.scoringTeam === 'FJORD' && houseEval.points >= drill.minPointsToPass;
  const fjordStones = stones
    .filter((s) => s.inPlay && s.team === 'FJORD')
    .sort((a, b) => distanceToTee(a) - distanceToTee(b));
  const bestCm = fjordStones.length > 0 ? Math.round(distanceToTee(fjordStones[0]) * 100) : 999;

  if (!fjordWonEnd) {
    return {
      passed: false,
      stars: 0,
      bestCm,
      pointsScored: houseEval.scoringTeam === 'FJORD' ? houseEval.points : 0,
      summaryText: `DRILL MISSED — Needed FJORD +${drill.minPointsToPass} (closest stone ${bestCm} cm). Press [R] to retry!`,
    };
  }

  let stars = 1;
  if (bestCm <= drill.starThresholdsCm[0]) stars = 3;
  else if (bestCm <= drill.starThresholdsCm[1]) stars = 2;

  return {
    passed: true,
    stars,
    bestCm,
    pointsScored: houseEval.points,
    summaryText: `DRILL ${drill.id} CLEARED (${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}) — FJORD +${houseEval.points} • ${bestCm} cm TO PIN!`,
  };
}
