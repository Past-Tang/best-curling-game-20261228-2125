// Twelve Skip called shots, glaze-aware shooting-method hack solver, and eight-personality Skip AI.

import {
  FAR_TEE_LINE_X,
  HOUSE_RING_RADII,
  SHEET_BOUNDS,
  STONE_RADIUS,
  TEE_CENTER,
  distanceToTee,
  isStoneInHouse,
} from './sheet-geometry.js';
import {
  predictDeliveryTrajectory,
  stepSingleStoneKinematics,
} from './pebble-physics.js';
import { evaluateHouseCountingStones } from './match-rules.js';

export const SKIP_CALLED_SHOTS = [
  { id: 'CENTER_GUARD', label: 'CENTER GUARD', defaultX: 30.25, defaultY: 0.0, throughSpeed: 0 },
  { id: 'CORNER_GUARD', label: 'CORNER GUARD', defaultX: 30.65, defaultY: -1.08, throughSpeed: 0 },
  { id: 'DRAW_BUTTON', label: 'DRAW TO BUTTON', defaultX: FAR_TEE_LINE_X, defaultY: 0.0, throughSpeed: 0 },
  { id: 'COME_AROUND', label: 'COME-AROUND DRAW', defaultX: 34.12, defaultY: 0.04, throughSpeed: 0 },
  { id: 'PORT_DRAW', label: 'GLAZED PORT DRAW', defaultX: 34.14, defaultY: 0.0, throughSpeed: 0 },
  { id: 'FREEZE', label: 'PINPOINT FREEZE', defaultX: 33.96, defaultY: 0.0, throughSpeed: 0 },
  { id: 'TAP_RAISE', label: 'TAP-BACK RAISE', defaultX: 33.2, defaultY: 0.0, throughSpeed: 1.42 },
  { id: 'TICK_SHOT', label: '5-ROCK TICK SHOT', defaultX: 30.3, defaultY: -0.18, throughSpeed: 1.48 },
  { id: 'HIT_AND_ROLL', label: 'HIT AND ROLL', defaultX: 34.0, defaultY: 0.45, throughSpeed: 2.08 },
  { id: 'NOSE_TAKEOUT', label: 'NOSE TAKEOUT', defaultX: 34.1, defaultY: 0.0, throughSpeed: 2.18 },
  { id: 'DOUBLE_TAKEOUT', label: 'DOUBLE TAKEOUT', defaultX: 33.85, defaultY: -0.14, throughSpeed: 2.48 },
  { id: 'PEEL_GUARD', label: 'HEAVY GUARD PEEL', defaultX: 30.6, defaultY: 0.0, throughSpeed: 2.62 },
];

export const WEIGHT_ZONES = [
  { id: 'GUARD', label: 'GUARD', minSpeed: 2.02, maxSpeed: 2.24, throughSpeed: 0 },
  { id: 'DRAW', label: 'DRAW / TEE', minSpeed: 2.24, maxSpeed: 2.48, throughSpeed: 0 },
  { id: 'CONTROL', label: 'CONTROL RAISE', minSpeed: 2.48, maxSpeed: 2.95, throughSpeed: 1.42 },
  { id: 'TAKEOUT', label: 'PEEL TAKEOUT', minSpeed: 2.95, maxSpeed: 3.72, throughSpeed: 2.48 },
];

export const DELIVERY_SPEED_MIN = 1.94;
export const DELIVERY_SPEED_MAX = 3.72;
export const STANDARD_HANDLE_SPIN = 1.45;

export function speedToWeight01(speed) {
  return Math.max(
    0,
    Math.min(1, (speed - DELIVERY_SPEED_MIN) / (DELIVERY_SPEED_MAX - DELIVERY_SPEED_MIN))
  );
}

export function weight01ToSpeed(weight01) {
  const t = Math.max(0, Math.min(1, weight01));
  return DELIVERY_SPEED_MIN + t * (DELIVERY_SPEED_MAX - DELIVERY_SPEED_MIN);
}

export function describeWeightZone(speed) {
  for (const zone of WEIGHT_ZONES) {
    if (speed <= zone.maxSpeed) return zone;
  }
  return WEIGHT_ZONES[WEIGHT_ZONES.length - 1];
}

export function getCalledShotById(calledShotId) {
  return SKIP_CALLED_SHOTS.find((s) => s.id === calledShotId) || SKIP_CALLED_SHOTS[2];
}

function measureProbeAtTargetX(v0, theta, omega, targetX, sweepLevel = 0, iceEnv = null) {
  const probe = {
    x: SHEET_BOUNDS.releaseX,
    y: 0,
    vx: v0 * Math.cos(theta),
    vy: v0 * Math.sin(theta),
    omega,
    angle: 0,
  };
  const dt = 0.08;
  let prevX = probe.x;
  let prevY = probe.y;
  let prevSpeed = v0;
  let elapsed = 0;

  while (elapsed < 40) {
    prevX = probe.x;
    prevY = probe.y;
    prevSpeed = Math.hypot(probe.vx, probe.vy);
    const moving = stepSingleStoneKinematics(probe, sweepLevel, dt, iceEnv);
    elapsed += dt;

    if (probe.x >= targetX) {
      const span = Math.max(1e-6, probe.x - prevX);
      const frac = Math.max(0, Math.min(1, (targetX - prevX) / span));
      const curSpeed = Math.hypot(probe.vx, probe.vy);
      return {
        reached: true,
        finalX: probe.x,
        yAtTarget: prevY + (probe.y - prevY) * frac,
        speedAtTarget: prevSpeed + (curSpeed - prevSpeed) * frac,
      };
    }
    if (!moving) break;
  }

  return {
    reached: false,
    finalX: probe.x,
    yAtTarget: probe.y,
    speedAtTarget: 0,
  };
}

export function solveHackDeliveryForTarget(
  targetX,
  targetY,
  turnDir = 1,
  throughSpeed = 0,
  sweepLevel = 0,
  iceEnv = null
) {
  const clampedX = Math.max(27.9, Math.min(36.3, targetX));
  const clampedY = Math.max(-2.12, Math.min(2.12, targetY));
  const omega = (turnDir >= 0 ? 1 : -1) * STANDARD_HANDLE_SPIN;

  let lo = DELIVERY_SPEED_MIN;
  let hi = DELIVERY_SPEED_MAX;
  let v0 = 2.38;

  if (throughSpeed <= 0.02) {
    lo = 1.82;
    hi = 2.78;
    for (let iter = 0; iter < 12; iter++) {
      const mid = (lo + hi) * 0.5;
      const res = predictDeliveryTrajectory(
        { startX: SHEET_BOUNDS.releaseX, startY: 0, vx: mid, vy: 0, omega },
        sweepLevel,
        iceEnv
      );
      if (res.finalX < clampedX) lo = mid;
      else hi = mid;
    }
    v0 = (lo + hi) * 0.5;
  } else {
    lo = 2.25;
    hi = DELIVERY_SPEED_MAX;
    for (let iter = 0; iter < 11; iter++) {
      const mid = (lo + hi) * 0.5;
      const res = measureProbeAtTargetX(mid, 0, omega, clampedX, sweepLevel, iceEnv);
      if (!res.reached || res.speedAtTarget < throughSpeed) lo = mid;
      else hi = mid;
    }
    v0 = (lo + hi) * 0.5;
  }

  const distDx = Math.max(10, clampedX - SHEET_BOUNDS.releaseX);
  let theta = 0;
  for (let step = 0; step < 4; step++) {
    const sampleY =
      throughSpeed <= 0.02
        ? predictDeliveryTrajectory(
            {
              startX: SHEET_BOUNDS.releaseX,
              startY: 0,
              vx: v0 * Math.cos(theta),
              vy: v0 * Math.sin(theta),
              omega,
            },
            sweepLevel,
            iceEnv
          ).finalY
        : measureProbeAtTargetX(v0, theta, omega, clampedX, sweepLevel, iceEnv).yAtTarget;
    const errY = clampedY - sampleY;
    theta += Math.atan2(errY, distDx);
    theta = Math.max(-0.15, Math.min(0.15, theta));
  }

  // Re-verify final distance with angled velocity on glazed ice
  if (throughSpeed <= 0.02) {
    const check = predictDeliveryTrajectory(
      {
        startX: SHEET_BOUNDS.releaseX,
        startY: 0,
        vx: v0 * Math.cos(theta),
        vy: v0 * Math.sin(theta),
        omega,
      },
      sweepLevel,
      iceEnv
    );
    const dxErr = clampedX - check.finalX;
    if (Math.abs(dxErr) > 0.06) {
      v0 = Math.max(DELIVERY_SPEED_MIN, Math.min(DELIVERY_SPEED_MAX, v0 + dxErr * 0.036));
    }
  }

  const lineBroomY = Math.tan(theta) * (FAR_TEE_LINE_X - SHEET_BOUNDS.releaseX);
  const hogToHogSplitSec = Number((21.95 / Math.max(1.35, v0 * 0.65)).toFixed(2));
  const backToHogSplitSec = Number((9.15 / Math.max(1.85, v0)).toFixed(2));

  return {
    startX: SHEET_BOUNDS.releaseX,
    startY: 0,
    speed: v0,
    weight01: speedToWeight01(v0),
    theta,
    vx: v0 * Math.cos(theta),
    vy: v0 * Math.sin(theta),
    omega,
    turnDir: turnDir >= 0 ? 1 : -1,
    targetX: clampedX,
    targetY: clampedY,
    throughSpeed,
    lineBroomX: FAR_TEE_LINE_X,
    lineBroomY: Math.max(-2.26, Math.min(2.26, lineBroomY)),
    hogToHogSplitSec,
    backToHogSplitSec,
    zone: describeWeightZone(v0),
  };
}

function isPathBlockedByGuard(delivery, stones, iceEnv, ignoreStoneId = null) {
  const traj = predictDeliveryTrajectory(delivery, 0.16, iceEnv);
  for (const pt of traj.points) {
    if (pt.x < 26.5 || pt.x > delivery.targetX - 0.4) continue;
    for (const s of stones) {
      if (!s.inPlay || s.id === ignoreStoneId) continue;
      if (Math.hypot(pt.x - s.x, pt.y - s.y) < STONE_RADIUS * 2.08) {
        return true;
      }
    }
  }
  return false;
}

export function planCenterGuardCall(stones, aiTeam, iceEnv, rng = Math.random) {
  const yOffset = (rng() - 0.5) * 0.24;
  const turnDir = yOffset >= 0 ? -1 : 1;
  const targetX = 30.2 + (rng() - 0.5) * 0.5;
  return {
    calledShotId: 'CENTER_GUARD',
    callLabel: 'TIGHT CENTER GUARD',
    delivery: solveHackDeliveryForTarget(targetX, yOffset, turnDir, 0, 0.16, iceEnv),
    aiSweepPlan: 0.18,
  };
}

export function planDrawToButtonCall(stones, aiTeam, iceEnv, rng = Math.random) {
  const candidateTurns = [1, -1];
  const candidateSpots = [
    { x: TEE_CENTER.x - 0.06, y: 0.03 },
    { x: TEE_CENTER.x + 0.1, y: -0.22 },
    { x: TEE_CENTER.x + 0.1, y: 0.22 },
    { x: TEE_CENTER.x - 0.34, y: -0.46 },
    { x: TEE_CENTER.x - 0.34, y: 0.46 },
  ];

  for (const spot of candidateSpots) {
    for (const turnDir of candidateTurns) {
      const candidate = solveHackDeliveryForTarget(spot.x, spot.y, turnDir, 0, 0.2, iceEnv);
      if (!isPathBlockedByGuard(candidate, stones, iceEnv)) {
        return {
          calledShotId: 'COME_AROUND',
          callLabel: turnDir > 0 ? 'IN-TURN COME-AROUND' : 'OUT-TURN COME-AROUND',
          delivery: candidate,
          aiSweepPlan: 0.24,
        };
      }
    }
  }

  const fallbackTurn = rng() < 0.5 ? 1 : -1;
  return {
    calledShotId: 'DRAW_BUTTON',
    callLabel: 'DRAW TO BUTTON',
    delivery: solveHackDeliveryForTarget(
      TEE_CENTER.x + (rng() - 0.5) * 0.2,
      (rng() - 0.5) * 0.35,
      fallbackTurn,
      0,
      0.22,
      iceEnv
    ),
    aiSweepPlan: 0.28,
  };
}

export function planFreezeOnShotStoneCall(stones, shotStone, aiTeam, iceEnv) {
  const freezeX = Math.max(32.5, shotStone.x - STONE_RADIUS * 2.04);
  const freezeY = shotStone.y + (shotStone.y >= 0 ? -0.04 : 0.04);
  for (const turnDir of [1, -1]) {
    const candidate = solveHackDeliveryForTarget(freezeX, freezeY, turnDir, 0, 0.2, iceEnv);
    if (!isPathBlockedByGuard(candidate, stones, iceEnv, shotStone.id)) {
      return {
        calledShotId: 'FREEZE',
        callLabel: 'PINPOINT FREEZE ON SHOT',
        delivery: candidate,
        aiSweepPlan: 0.22,
      };
    }
  }
  return null;
}

export function planDoubleTakeoutCall(stones, targetStone, aiTeam, iceEnv) {
  const secondTarget = stones.find(
    (s) =>
      s.inPlay &&
      s.team !== aiTeam &&
      s.id !== targetStone.id &&
      s.x >= targetStone.x - 0.15 &&
      Math.hypot(s.x - targetStone.x, s.y - targetStone.y) < 1.35
  );

  let impactY = targetStone.y;
  let throughSpeed = 2.16;
  let label = 'HIT AND ROLL';
  let calledShotId = 'HIT_AND_ROLL';

  if (secondTarget) {
    const dy = secondTarget.y - targetStone.y;
    impactY = targetStone.y - Math.sign(dy || 1) * STONE_RADIUS * 0.52;
    throughSpeed = 2.52;
    label = 'DOUBLE TAKEOUT';
    calledShotId = 'DOUBLE_TAKEOUT';
  } else {
    impactY = targetStone.y + Math.sign(targetStone.y || 0.1) * STONE_RADIUS * 0.24;
  }

  for (const turnDir of [1, -1]) {
    const candidate = solveHackDeliveryForTarget(
      targetStone.x - STONE_RADIUS * 1.4,
      impactY,
      turnDir,
      throughSpeed,
      0.25,
      iceEnv
    );
    if (!isPathBlockedByGuard(candidate, stones, iceEnv, targetStone.id)) {
      return {
        calledShotId,
        callLabel: label,
        delivery: candidate,
        aiSweepPlan: 0.35,
      };
    }
  }
  return null;
}

export function selectSkipTacticalShot(
  match,
  stones,
  aiTeam,
  iceEnv = null,
  skipProfile = null,
  rng = Math.random
) {
  const houseEval = evaluateHouseCountingStones(stones);
  const opponentTeam = aiTeam === 'FJORD' ? 'SKERRY' : 'FJORD';
  const aiHasHammer = match.hammerTeam === aiTeam;
  const aggression = skipProfile ? skipProfile.aggression : 0.6;
  const guardBias = skipProfile ? skipProfile.guardBias : 0.65;
  const freezeBias = skipProfile ? skipProfile.freezeBias : 0.6;
  const jitterScale = skipProfile ? skipProfile.jitterScale : 0.75;

  const opponentHouseStones = stones
    .filter((s) => s.inPlay && s.team === opponentTeam && isStoneInHouse(s))
    .sort((a, b) => distanceToTee(a) - distanceToTee(b));

  const guardsInFgz = stones.filter(
    (s) => s.inPlay && s.x >= 28.0 && s.x < 32.3 && Math.abs(s.y) < 0.85
  );

  if (!aiHasHammer && match.stonesDeliveredInEnd <= 3 && guardsInFgz.length === 0 && rng() < guardBias) {
    return applySkipExecutionVariance(planCenterGuardCall(stones, aiTeam, iceEnv, rng), jitterScale, rng);
  }

  if (opponentHouseStones.length > 0) {
    const primaryThreat = opponentHouseStones[0];
    if (
      distanceToTee(primaryThreat) < HOUSE_RING_RADII.eightFoot + 0.2 ||
      opponentHouseStones.length >= 2
    ) {
      if (rng() < freezeBias * 0.55 && opponentHouseStones.length === 1) {
        const freezePlan = planFreezeOnShotStoneCall(stones, primaryThreat, aiTeam, iceEnv);
        if (freezePlan) {
          return applySkipExecutionVariance(freezePlan, jitterScale, rng);
        }
      }
      if (rng() < 0.35 + aggression * 0.65) {
        const takeoutPlan = planDoubleTakeoutCall(stones, primaryThreat, aiTeam, iceEnv);
        if (takeoutPlan) {
          return applySkipExecutionVariance(takeoutPlan, jitterScale, rng);
        }
      }
      const fallbackFreeze = planFreezeOnShotStoneCall(stones, primaryThreat, aiTeam, iceEnv);
      if (fallbackFreeze) {
        return applySkipExecutionVariance(fallbackFreeze, jitterScale, rng);
      }
    }
  }

  if (aiHasHammer && match.stonesDeliveredInEnd <= 2 && rng() < guardBias * 0.6) {
    const side = rng() < 0.5 ? -1 : 1;
    const corner = solveHackDeliveryForTarget(30.55, side * 1.06, -side, 0, 0.18, iceEnv);
    return applySkipExecutionVariance(
      { calledShotId: 'CORNER_GUARD', callLabel: 'CORNER GUARD', delivery: corner, aiSweepPlan: 0.2 },
      jitterScale,
      rng
    );
  }

  const drawPlan = planDrawToButtonCall(stones, aiTeam, iceEnv, rng);
  if (houseEval.scoringTeam === aiTeam && houseEval.points >= 2 && guardsInFgz.length === 0 && match.stonesDeliveredInEnd < 12) {
    return applySkipExecutionVariance(planCenterGuardCall(stones, aiTeam, iceEnv, rng), jitterScale, rng);
  }
  return applySkipExecutionVariance(drawPlan, jitterScale, rng);
}

function applySkipExecutionVariance(plan, jitterScale, rng) {
  const d = plan.delivery;
  const speedJitter = (rng() - 0.5) * 0.03 * jitterScale;
  const angleJitter = (rng() - 0.5) * 0.0025 * jitterScale;
  const speed = Math.max(DELIVERY_SPEED_MIN, Math.min(DELIVERY_SPEED_MAX, d.speed + speedJitter));
  const theta = d.theta + angleJitter;
  return {
    ...plan,
    delivery: {
      ...d,
      speed,
      theta,
      vx: speed * Math.cos(theta),
      vy: speed * Math.sin(theta),
    },
  };
}
