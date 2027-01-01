// Deterministic fixed-step real-physics staging for the four zero-modal gameplay screenshots.

import { stepPebblePhysics } from './stone-physics.js';
import { prepareShotSweepWake, resetEndGlaze, seedGlazedHistoryPath } from './sweep-ice.js';
import { scoreCompletedEnd } from './end-rules.js';
import { compareSweptAndUnsweptPaths, solveHackReleasePlan } from './delivery.js';

export function stageDeterministicCapture(state, shotKey) {
  const key = String(shotKey || '').toLowerCase();
  if (!['cover', 'takeout', 'freeze', 'measure'].includes(key)) return false;

  const { sheet } = state;
  state.helpOpen = false;
  state.activeDrawer = null;
  state.hackSplitView = false;
  state.showLiveCurlComparison = false;
  state.bannerTimer = 0;
  state.gameMode = 'TOUR';
  state.collisionEffects = [];
  resetEndGlaze(state.glazeState);
  state.cameraLeftX = sheet.layout.houseCamLeftX;

  if (key === 'cover') {
    state.activeRinkIndex = 0;
    state.activeSkipIndex = 0;
    setScoreboardHistory(state.match, 6, [1, 0, 2, 0, 2], [0, 2, 0, 2, 0], 'FJORD', 15);
    seedGlazedHistoryPath(state.glazeState, [{ x: 26.8, y: 0.96 }, { x: 30.2, y: 0.84 }, { x: 34.1, y: 0.35 }], 0.74, 'SKERRY');
    seedGlazedHistoryPath(state.glazeState, [{ x: 26.8, y: -1.24 }, { x: 30.8, y: -1.04 }, { x: 34.7, y: -0.62 }], 0.7, 'FJORD');

    state.stones = [
      stationaryStone(1, 'SKERRY', 29.92, 0.16, 0.35),
      stationaryStone(2, 'FJORD', 30.78, -1.42, -0.75),
      stationaryStone(3, 'SKERRY', 31.42, 1.18, 1.1),
      stationaryStone(4, 'SKERRY', 34.26, 0.35, -0.4),
      stationaryStone(5, 'FJORD', 34.86, -0.58, 0.88),
      stationaryStone(6, 'FJORD', 33.42, 0.94, 0.22),
      stationaryStone(7, 'SKERRY', 35.14, 1.12, -1.18),
    ];

    const env = state.getEnv();
    const drawPlan = solveHackReleasePlan(34.12, -0.02, 1, 0, (probe) => (probe.x >= 18.5 ? 0.96 : 0), env);
    state.plannedDelivery = drawPlan;
    state.branchComparison = compareSweptAndUnsweptPaths(drawPlan, env, 0.96);
    state.showLiveCurlComparison = true;
    state.currentCallLabel = 'COME-AROUND DRAW';

    prepareShotSweepWake(state.glazeState, 'FJORD');
    const shooter = makeShooter(16, 'FJORD', drawPlan);
    state.stones.push(shooter);
    state.phase = 'SLIDING';
    state.isHumanTurn = true;

    for (let ticks = 0; ticks < 2400 && shooter.x < 32.54 && Math.hypot(shooter.vx, shooter.vy) > 0.14; ticks++) {
      stepPebblePhysics(state.stones, state.glazeState, shooter.x >= 18.5 ? 0.96 : 0, sheet.fixedDt, env);
    }
    return true;
  }

  if (key === 'takeout') {
    state.activeRinkIndex = 2;
    state.activeSkipIndex = 2;
    setScoreboardHistory(state.match, 7, [1, 0, 2, 0, 2, 1], [0, 2, 0, 2, 0, 0], 'FJORD', 13);
    state.stones = [
      stationaryStone(1, 'FJORD', 30.45, -1.32, 0.55),
      stationaryStone(2, 'SKERRY', 34.04, -0.08, 0.2),
      stationaryStone(3, 'SKERRY', 34.34, 0.16, -0.85),
      stationaryStone(4, 'FJORD', 34.92, -0.92, 0.42),
    ];

    const env = state.getEnv();
    const hitPlan = solveHackReleasePlan(33.75, -0.06, 1, 3.0, 0.85, env);
    state.plannedDelivery = hitPlan;
    state.branchComparison = null;
    state.currentCallLabel = 'DOUBLE TAKEOUT';

    prepareShotSweepWake(state.glazeState, 'FJORD');
    const shooter = makeShooter(14, 'FJORD', hitPlan);
    state.stones.push(shooter);
    state.phase = 'SLIDING';
    state.isHumanTurn = true;

    let hitCount = 0, afterSecond = -1;
    for (let ticks = 0; ticks < 1800; ticks++) {
      stepPebblePhysics(state.stones, state.glazeState, shooter.postContact ? 0 : 0.85, sheet.fixedDt, env, {
        onCollision: (imp) => {
          hitCount++;
          state.collisionEffects.push({ x: imp.x, y: imp.y, impactSpeed: imp.impactSpeed, age: hitCount === 1 ? 0.16 : 0.06, maxAge: 0.75, showVectors: true });
          if (hitCount === 2) afterSecond = 0;
        },
      });
      if (afterSecond >= 0 && ++afterSecond >= 7) break;
    }
    state.doubleTakeoutVerified = verifyDoubleTakeoutClears(state.stones, env);
    return true;
  }

  if (key === 'freeze') {
    state.activeRinkIndex = 1;
    state.activeSkipIndex = 4;
    state.hackSplitView = true;
    setScoreboardHistory(state.match, 5, [1, 0, 2, 0], [0, 2, 0, 1], 'FJORD', 11);
    seedGlazedHistoryPath(state.glazeState, [{ x: 28.8, y: 0.82 }, { x: 31.4, y: 0.64 }, { x: 34.0, y: 0.18 }], 0.76, 'FJORD');
    state.stones = [
      stationaryStone(1, 'SKERRY', 30.38, 0.02, 0.25),
      stationaryStone(2, 'FJORD', 31.22, -1.18, -0.7),
      stationaryStone(3, 'SKERRY', 34.34, -0.06, 1.05),
      stationaryStone(4, 'FJORD', 34.82, 0.78, -0.5),
      stationaryStone(5, 'SKERRY', 35.08, -0.96, 0.35),
    ];

    const env = state.getEnv();
    Object.assign(state.controls, { turnDir: -1, targetX: 34.03, targetY: -0.06, throughSpeed: 0, weightPresetId: 'DRAW' });
    state.plannedDelivery = solveHackReleasePlan(34.03, -0.06, -1, 0, 0, env);
    state.branchComparison = compareSweptAndUnsweptPaths(state.plannedDelivery, env, 0.88);
    state.currentCallLabel = 'COME-AROUND FREEZE';
    state.phase = 'AIM';
    state.isHumanTurn = true;
    return true;
  }

  state.activeRinkIndex = 5;
  state.activeSkipIndex = 7;
  setScoreboardHistory(state.match, 6, [1, 0, 2, 0, 2], [0, 2, 0, 2, 0], 'FJORD', 16);
  state.stones = [
    stationaryStone(1, 'FJORD', 34.29, -0.152, 0.55),
    stationaryStone(2, 'FJORD', 33.78, 0.338, -0.35),
    stationaryStone(3, 'SKERRY', 34.57, 0.365, 1.1),
    stationaryStone(4, 'FJORD', 35.12, -0.78, -0.8),
    stationaryStone(5, 'SKERRY', 33.15, -1.04, 0.25),
    stationaryStone(6, 'SKERRY', 30.62, 0.48, -0.6),
  ];
  scoreCompletedEnd(state.match, state.stones, sheet);
  state.phase = 'END_SUMMARY';
  return true;
}

export function verifyDoubleTakeoutClears(stonesSnapshot, env) {
  const clones = stonesSnapshot.map((s) => ({ ...s }));
  for (let steps = 0; steps < 1800; steps++) {
    if (!stepPebblePhysics(clones, null, 0, 1 / 60, { ...env, recordGlaze: false })) break;
  }
  const red2 = clones.find((s) => s.id === 2), red3 = clones.find((s) => s.id === 3), shooter = clones.find((s) => s.id === 14);
  return {
    bothRedsCleared: Boolean(red2 && !red2.inPlay && red3 && !red3.inPlay),
    shooterStayedInHouse: Boolean(shooter && shooter.inPlay && Math.hypot(shooter.x - 34.14, shooter.y) <= 1.829 + 0.154),
  };
}

function stationaryStone(id, team, x, y, angle) {
  return { id, team, x, y, vx: 0, vy: 0, omega: 0, angle, inPlay: true, isDeliveredShooter: false, crossedFarHog: true, touchedAnotherStone: false, postContact: false };
}

function makeShooter(id, team, plan) {
  return { id, team, x: plan.startX, y: plan.startY, vx: plan.vx, vy: plan.vy, omega: plan.omega, angle: 0, inPlay: true, isDeliveredShooter: true, crossedFarHog: false, touchedAnotherStone: false, postContact: false };
}

function setScoreboardHistory(match, end, fScores, sScores, hammer, thrown) {
  match.currentEnd = end;
  match.hammerTeam = hammer;
  match.stonesDeliveredInEnd = thrown;
  match.matchComplete = false;
  match.blankEnds = [];
  for (let i = 0; i < match.totalEnds; i++) {
    const fv = i < fScores.length ? fScores[i] : null, sv = i < sScores.length ? sScores[i] : null;
    match.endScores.FJORD[i] = fv;
    match.endScores.SKERRY[i] = sv;
    if (fv === 0 && sv === 0) match.blankEnds.push(i + 1);
  }
  match.totals.FJORD = fScores.reduce((a, b) => a + b, 0);
  match.totals.SKERRY = sScores.reduce((a, b) => a + b, 0);
}
