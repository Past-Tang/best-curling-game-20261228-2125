// Exact shooting-method hack delivery solver and tactical curling Skip AI.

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
  PEBBLE_ICE_CONSTANTS,
  predictDeliveryTrajectory,
  stepSingleStoneKinematics,
} from './pebble-physics.js';
import { evaluateHouseCountingStones } from './match-rules.js';

export const WEIGHT_ZONES = [
  { id: 'GUARD', label: 'GUARD', minSpeed: 2.02, maxSpeed: 2.24, throughSpeed: 0 },
  { id: 'DRAW', label: 'DRAW / TEE', minSpeed: 2.24, maxSpeed: 2.46, throughSpeed: 0 },
  { id: 'CONTROL', label: 'CONTROL TAP', minSpeed: 2.46, maxSpeed: 2.95, throughSpeed: 1.35 },
  { id: 'TAKEOUT', label: 'PEEL TAKEOUT', minSpeed: 2.95, maxSpeed: 3.68, throughSpeed: 2.45 },
];

export const DELIVERY_SPEED_MIN = 1.96;
export const DELIVERY_SPEED_MAX = 3.68;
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

function measureProbeAtTargetX(v0, theta, omega, targetX, sweepLevel = 0) {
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
    const moving = stepSingleStoneKinematics(probe, sweepLevel, dt);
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
  sweepLevel = 0
) {
  const clampedX = Math.max(27.9, Math.min(36.3, targetX));
  const clampedY = Math.max(-2.12, Math.min(2.12, targetY));
  const omega = (turnDir >= 0 ? 1 : -1) * STANDARD_HANDLE_SPIN;

  let lo = DELIVERY_SPEED_MIN;
  let hi = DELIVERY_SPEED_MAX;
  let v0 = 2.38;

  if (throughSpeed <= 0.02) {
    // Draw / Guard / Freeze: binary search initial speed so stone comes to rest right at clampedX.
    lo = 1.85;
    hi = 2.75;
    for (let iter = 0; iter < 12; iter++) {
      const mid = (lo + hi) * 0.5;
      const res = predictDeliveryTrajectory(
        { startX: SHEET_BOUNDS.releaseX, startY: 0, vx: mid, vy: 0, omega },
        sweepLevel
      );
      if (res.finalX < clampedX) lo = mid;
      else hi = mid;
    }
    v0 = (lo + hi) * 0.5;
  } else {
    // Takeout / Control Tap: binary search initial speed so stone crosses clampedX at throughSpeed.
    lo = 2.3;
    hi = DELIVERY_SPEED_MAX;
    for (let iter = 0; iter < 11; iter++) {
      const mid = (lo + hi) * 0.5;
      const res = measureProbeAtTargetX(mid, 0, omega, clampedX, sweepLevel);
      if (!res.reached || res.speedAtTarget < throughSpeed) lo = mid;
      else hi = mid;
    }
    v0 = (lo + hi) * 0.5;
  }

  // Solve lateral launch angle theta to compensate for curl over the sheet length.
  const distDx = Math.max(10, clampedX - SHEET_BOUNDS.releaseX);
  let theta = 0;
  for (let step = 0; step < 3; step++) {
    const sample =
      throughSpeed <= 0.02
        ? (() => {
            const tr = predictDeliveryTrajectory(
              {
                startX: SHEET_BOUNDS.releaseX,
                startY: 0,
                vx: v0 * Math.cos(theta),
                vy: v0 * Math.sin(theta),
                omega,
              },
              sweepLevel
            );
            return { y: tr.finalY };
          })()
        : (() => {
            const m = measureProbeAtTargetX(v0, theta, omega, clampedX, sweepLevel);
            return { y: m.yAtTarget };
          })();
    const errY = clampedY - sample.y;
    theta += Math.atan2(errY, distDx);
    theta = Math.max(-0.14, Math.min(0.14, theta));
  }

  const lineBroomY = Math.tan(theta) * (FAR_TEE_LINE_X - SHEET_BOUNDS.releaseX);
  const hogToHogSplitSec = Number((21.95 / Math.max(1.35, v0 * 0.65)).toFixed(1));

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
    lineBroomY: Math.max(-2.25, Math.min(2.25, lineBroomY)),
    hogToHogSplitSec,
    zone: describeWeightZone(v0),
  };
}

function isPathBlockedByGuard(delivery, stones, ignoreStoneId = null) {
  const traj = predictDeliveryTrajectory(delivery, 0.15);
  for (const pt of traj.points) {
    if (pt.x < 26.5 || pt.x > delivery.targetX - 0.38) continue;
    for (const s of stones) {
      if (!s.inPlay || s.id === ignoreStoneId) continue;
      if (Math.hypot(pt.x - s.x, pt.y - s.y) < STONE_RADIUS * 2.08) {
        return true;
      }
    }
  }
  return false;
}

export function planCenterGuardCall(stones, aiTeam, rng = Math.random) {
  const yOffset = (rng() - 0.5) * 0.28;
  const turnDir = yOffset >= 0 ? -1 : 1;
  const targetX = 30.25 + (rng() - 0.5) * 0.55;
  const targetY = yOffset;
  const solved = solveHackDeliveryForTarget(targetX, targetY, turnDir, 0, 0.15);
  return {
    callLabel: 'TIGHT CENTER GUARD',
    delivery: solved,
    aiSweepPlan: 0.18,
  };
}

export function planDrawToButtonCall(stones, aiTeam, rng = Math.random) {
  const candidateTurns = [1, -1];
  const candidateSpots = [
    { x: TEE_CENTER.x - 0.08, y: 0.04 },
    { x: TEE_CENTER.x + 0.12, y: -0.24 },
    { x: TEE_CENTER.x + 0.12, y: 0.24 },
    { x: TEE_CENTER.x - 0.35, y: -0.45 },
    { x: TEE_CENTER.x - 0.35, y: 0.45 },
  ];

  for (const spot of candidateSpots) {
    for (const turnDir of candidateTurns) {
      const candidate = solveHackDeliveryForTarget(spot.x, spot.y, turnDir, 0, 0.2);
      if (!isPathBlockedByGuard(candidate, stones)) {
        return {
          callLabel: turnDir > 0 ? 'IN-TURN DRAW TO FOUR-FOOT' : 'OUT-TURN AROUND GUARD',
          delivery: candidate,
          aiSweepPlan: 0.24,
        };
      }
    }
  }

  const fallbackTurn = rng() < 0.5 ? 1 : -1;
  return {
    callLabel: 'DRAW TO BUTTON',
    delivery: solveHackDeliveryForTarget(
      TEE_CENTER.x + (rng() - 0.5) * 0.25,
      (rng() - 0.5) * 0.4,
      fallbackTurn,
      0,
      0.22
    ),
    aiSweepPlan: 0.3,
  };
}

export function planFreezeOnShotStoneCall(stones, shotStone, aiTeam) {
  const freezeX = Math.max(32.5, shotStone.x - STONE_RADIUS * 2.04);
  const freezeY = shotStone.y + (shotStone.y >= 0 ? -0.05 : 0.05);
  for (const turnDir of [1, -1]) {
    const candidate = solveHackDeliveryForTarget(freezeX, freezeY, turnDir, 0, 0.2);
    if (!isPathBlockedByGuard(candidate, stones, shotStone.id)) {
      return {
        callLabel: 'PRECISION FREEZE ON SHOT STONE',
        delivery: candidate,
        aiSweepPlan: 0.22,
      };
    }
  }
  return null;
}

export function planDoubleTakeoutCall(stones, targetStone, aiTeam) {
  // Check if a second opponent stone sits behind/beside targetStone to angle a double takeout or hit-and-roll.
  const secondTarget = stones.find(
    (s) =>
      s.inPlay &&
      s.team !== aiTeam &&
      s.id !== targetStone.id &&
      s.x >= targetStone.x - 0.15 &&
      Math.hypot(s.x - targetStone.x, s.y - targetStone.y) < 1.35
  );

  let impactY = targetStone.y;
  let throughSpeed = 2.15;
  let label = 'CLEAN TAKEOUT';

  if (secondTarget) {
    const dy = secondTarget.y - targetStone.y;
    impactY = targetStone.y - Math.sign(dy || 1) * STONE_RADIUS * 0.52;
    throughSpeed = 2.55;
    label = 'DOUBLE TAKEOUT CALL';
  } else {
    // Nose / slight inward roll toward center line
    impactY = targetStone.y + Math.sign(targetStone.y || 0.1) * STONE_RADIUS * 0.24;
    label = 'HIT AND ROLL TO CENTER';
  }

  for (const turnDir of [1, -1]) {
    const candidate = solveHackDeliveryForTarget(
      targetStone.x - STONE_RADIUS * 1.4,
      impactY,
      turnDir,
      throughSpeed,
      0.25
    );
    if (!isPathBlockedByGuard(candidate, stones, targetStone.id)) {
      return {
        callLabel: label,
        delivery: candidate,
        aiSweepPlan: 0.35,
      };
    }
  }
  return null;
}

export function selectSkipTacticalShot(match, stones, aiTeam, rng = Math.random) {
  const houseEval = evaluateHouseCountingStones(stones);
  const opponentTeam = aiTeam === 'FJORD' ? 'SKERRY' : 'FJORD';
  const aiHasHammer = match.hammerTeam === aiTeam;
  const fgzActive = match.stonesDeliveredInEnd < 5;

  const opponentHouseStones = stones
    .filter((s) => s.inPlay && s.team === opponentTeam && isStoneInHouse(s))
    .sort((a, b) => distanceToTee(a) - distanceToTee(b));

  const guardsInFgz = stones.filter(
    (s) => s.inPlay && s.x >= 28.0 && s.x < 32.3 && Math.abs(s.y) < 0.85
  );

  // Early end without hammer: put up a center guard to steal!
  if (!aiHasHammer && match.stonesDeliveredInEnd <= 3 && guardsInFgz.length === 0) {
    return applyHumanExecutionVariance(planCenterGuardCall(stones, aiTeam, rng), rng);
  }

  // Opponent sits shot stone in the house: try takeout (house stones are ALWAYS legal to hit, even during 5-rock FGZ!)
  if (opponentHouseStones.length > 0 && (!fgzActive || isStoneInHouse(opponentHouseStones[0]))) {
    const primaryThreat = opponentHouseStones[0];
    if (distanceToTee(primaryThreat) < HOUSE_RING_RADII.eightFoot + 0.15 || opponentHouseStones.length >= 2) {
      const takeoutPlan = planDoubleTakeoutCall(stones, primaryThreat, aiTeam);
      if (takeoutPlan) {
        return applyHumanExecutionVariance(takeoutPlan, rng);
      }
      const freezePlan = planFreezeOnShotStoneCall(stones, primaryThreat, aiTeam);
      if (freezePlan) {
        return applyHumanExecutionVariance(freezePlan, rng);
      }
    }
  }

  // Corner guard when holding hammer early and trailing
  if (
    aiHasHammer &&
    match.stonesDeliveredInEnd <= 2 &&
    match.totals[aiTeam] <= match.totals[opponentTeam] &&
    rng() < 0.45
  ) {
    const side = rng() < 0.5 ? -1 : 1;
    const corner = solveHackDeliveryForTarget(30.5, side * 1.05, -side, 0, 0.18);
    return applyHumanExecutionVariance(
      { callLabel: 'CORNER GUARD FOR TWO', delivery: corner, aiSweepPlan: 0.2 },
      rng
    );
  }

  // Default: draw around guards to the button / 4-ft ring
  const drawPlan = planDrawToButtonCall(stones, aiTeam, rng);
  if (houseEval.scoringTeam === aiTeam && houseEval.points >= 2 && guardsInFgz.length === 0 && match.stonesDeliveredInEnd < 12) {
    return applyHumanExecutionVariance(planCenterGuardCall(stones, aiTeam, rng), rng);
  }
  return applyHumanExecutionVariance(drawPlan, rng);
}

function applyHumanExecutionVariance(plan, rng) {
  const d = plan.delivery;
  // Subtle club-skip realistic variance (+/- 0.018 m/s weight, +/- 0.0014 rad line)
  const speedJitter = (rng() - 0.5) * 0.032;
  const angleJitter = (rng() - 0.5) * 0.0026;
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
