// Speed-dependent pebbled-ice friction, asymmetric curl torque, and Ailsa granite rigid-body collisions.

import {
  FAR_HOG_LINE_X,
  SHEET_BOUNDS,
  STONE_RADIUS,
  isStoneOutOfBounds,
} from './sheet-geometry.js';
import {
  computeSweepCurlStraightening,
  computeSweepDragReduction,
  recordBrushScrubTrail,
  updateSweeperPair,
} from './sweeping-brush.js';

export const PEBBLE_ICE_CONSTANTS = {
  baseFrictionDecel: 0.082,
  lowSpeedPebbleGrip: 0.21,
  curlLateralCoeff: 0.0112,
  spinDecayRate: 0.008,
  graniteRestitution: 0.93,
  tangentialFriction: 0.14,
  stopSpeedEpsilon: 0.011,
};

export function computePebbleFrictionDecel(speed, sweepThermalFilm = 0) {
  const rawDecel =
    PEBBLE_ICE_CONSTANTS.baseFrictionDecel *
    (1 + PEBBLE_ICE_CONSTANTS.lowSpeedPebbleGrip / (0.35 + speed));
  const dragReduction = computeSweepDragReduction(sweepThermalFilm);
  return rawDecel * (1 - dragReduction);
}

export function computeCurlLateralAcceleration(speed, angularSpin, sweepThermalFilm = 0) {
  if (speed < PEBBLE_ICE_CONSTANTS.stopSpeedEpsilon || Math.abs(angularSpin) < 0.02) {
    return 0;
  }
  const spinSign = Math.sign(angularSpin);
  const spinStrength = Math.min(1.15, Math.abs(angularSpin) / 1.35);
  const rawCurl =
    (PEBBLE_ICE_CONSTANTS.curlLateralCoeff * spinSign * spinStrength) /
    (0.45 + 0.65 * speed);
  const curlStraightening = computeSweepCurlStraightening(sweepThermalFilm);
  return rawCurl * (1 - curlStraightening);
}

export function applySweepingThermalFilm(stone, sweeperState) {
  if (!stone || !stone.isDeliveredShooter) return 0;
  return sweeperState ? sweeperState.thermalFilm : 0;
}

export function stepSingleStoneKinematics(stone, sweepFilm, dt) {
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed <= PEBBLE_ICE_CONSTANTS.stopSpeedEpsilon) {
    stone.vx = 0;
    stone.vy = 0;
    stone.omega = 0;
    return false;
  }

  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  // Right-hand perpendicular in overhead screen coords (+x forward toward house, +y right of curler):
  // Clockwise spin (omega > 0, IN-TURN) curls toward +y; Counter-clockwise (omega < 0, OUT-TURN) curls toward -y.
  const nx = -uy;
  const ny = ux;

  const decel = computePebbleFrictionDecel(speed, sweepFilm);
  const curlAccel = computeCurlLateralAcceleration(speed, stone.omega, sweepFilm);

  const nextSpeed = Math.max(0, speed - decel * dt);
  if (nextSpeed <= PEBBLE_ICE_CONSTANTS.stopSpeedEpsilon) {
    stone.x += stone.vx * dt * 0.5;
    stone.y += stone.vy * dt * 0.5;
    stone.vx = 0;
    stone.vy = 0;
    stone.omega = 0;
    return false;
  }

  let nvx = ux * nextSpeed + nx * curlAccel * dt;
  let nvy = uy * nextSpeed + ny * curlAccel * dt;
  // Preserve energy strictly: lateral curl bends velocity heading without adding kinetic speed.
  const bentMag = Math.hypot(nvx, nvy);
  if (bentMag > 1e-6) {
    nvx = (nvx / bentMag) * nextSpeed;
    nvy = (nvy / bentMag) * nextSpeed;
  }

  stone.vx = nvx;
  stone.vy = nvy;
  stone.x += stone.vx * dt;
  stone.y += stone.vy * dt;
  stone.angle = (stone.angle || 0) + stone.omega * dt;

  const spinDrop = PEBBLE_ICE_CONSTANTS.spinDecayRate * dt;
  if (Math.abs(stone.omega) <= spinDrop) {
    stone.omega = 0;
  } else {
    stone.omega -= Math.sign(stone.omega) * spinDrop;
  }

  if (stone.x + STONE_RADIUS >= FAR_HOG_LINE_X) {
    stone.crossedFarHog = true;
  }

  return true;
}

export function resolveGraniteStoneCollision(stoneA, stoneB) {
  const dx = stoneB.x - stoneA.x;
  const dy = stoneB.y - stoneA.y;
  const dist = Math.hypot(dx, dy);
  const minDist = STONE_RADIUS * 2;
  if (dist >= minDist || dist < 1e-7) return null;

  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = minDist - dist;
  stoneA.x -= nx * (overlap * 0.502);
  stoneA.y -= ny * (overlap * 0.502);
  stoneB.x += nx * (overlap * 0.502);
  stoneB.y += ny * (overlap * 0.502);

  // Relative velocity of B wrt A
  const rvx = stoneB.vx - stoneA.vx;
  const rvy = stoneB.vy - stoneA.vy;
  const velAlongNormal = rvx * nx + rvy * ny;
  if (velAlongNormal > 0) return null;

  const e = PEBBLE_ICE_CONSTANTS.graniteRestitution;
  // Equal-mass granite stones (19.1 kg each)
  const jNormal = -(1 + e) * velAlongNormal * 0.5;

  stoneA.vx -= jNormal * nx;
  stoneA.vy -= jNormal * ny;
  stoneB.vx += jNormal * nx;
  stoneB.vy += jNormal * ny;

  // Tangential granite running-band friction & gear-effect spin transfer
  const tx = -ny;
  const ty = nx;
  const surfaceSlip =
    rvx * tx + rvy * ty + STONE_RADIUS * ((stoneA.omega || 0) + (stoneB.omega || 0));
  const maxTangentImpulse = PEBBLE_ICE_CONSTANTS.tangentialFriction * Math.abs(jNormal);
  const jTangent = Math.max(-maxTangentImpulse, Math.min(maxTangentImpulse, -surfaceSlip * 0.22));

  stoneA.vx -= jTangent * tx;
  stoneA.vy -= jTangent * ty;
  stoneB.vx += jTangent * tx;
  stoneB.vy += jTangent * ty;

  const spinDelta = (jTangent / STONE_RADIUS) * 0.42;
  stoneA.omega = Math.max(-4.5, Math.min(4.5, (stoneA.omega || 0) - spinDelta));
  stoneB.omega = Math.max(-4.5, Math.min(4.5, (stoneB.omega || 0) - spinDelta));

  stoneA.touchedAnotherStone = true;
  stoneB.touchedAnotherStone = true;
  // Once the shooter strikes a stone, sweeping on the shooter stops (sweeping behind tee only by skip).
  if (stoneA.isDeliveredShooter || stoneB.isDeliveredShooter) {
    stoneA.postContact = true;
    stoneB.postContact = true;
  }

  return {
    x: (stoneA.x + stoneB.x) * 0.5,
    y: (stoneA.y + stoneB.y) * 0.5,
    impactSpeed: Math.abs(velAlongNormal),
    stoneAId: stoneA.id,
    stoneBId: stoneB.id,
    outVelA: { vx: stoneA.vx, vy: stoneA.vy },
    outVelB: { vx: stoneB.vx, vy: stoneB.vy },
  };
}

export function stepCurlingSheetPhysics(
  stones,
  sweeperState,
  brushTrail,
  targetSweepIntensity,
  dt,
  simTime,
  callbacks = {}
) {
  const shooter = stones.find((s) => s.inPlay && s.isDeliveredShooter) || null;
  const effectiveSweepInput = shooter && !shooter.postContact ? targetSweepIntensity : 0;
  updateSweeperPair(sweeperState, shooter, effectiveSweepInput, dt);

  let anyMoving = false;
  for (const stone of stones) {
    if (!stone.inPlay) continue;
    const film = !stone.postContact ? applySweepingThermalFilm(stone, sweeperState) : 0;
    const moving = stepSingleStoneKinematics(stone, film, dt);
    if (moving) {
      anyMoving = true;
      const outReason = isStoneOutOfBounds(stone);
      if (outReason) {
        stone.inPlay = false;
        stone.vx = 0;
        stone.vy = 0;
        stone.omega = 0;
        stone.removedReason = outReason;
        if (callbacks.onStoneOut) callbacks.onStoneOut(stone, outReason);
      }
    }
  }

  if (shooter && shooter.inPlay) {
    recordBrushScrubTrail(brushTrail, shooter, sweeperState, simTime);
  }

  // Pairwise granite collision checks
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (!a.inPlay) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (!b.inPlay) continue;
      const hit = resolveGraniteStoneCollision(a, b);
      if (hit && callbacks.onCollision) {
        callbacks.onCollision(hit, a, b);
      }
    }
  }

  return anyMoving;
}

export function predictDeliveryTrajectory(deliveryParams, sweepLevel = 0) {
  const probe = {
    x: deliveryParams.startX ?? SHEET_BOUNDS.releaseX,
    y: deliveryParams.startY ?? 0,
    vx: deliveryParams.vx,
    vy: deliveryParams.vy,
    omega: deliveryParams.omega,
    angle: 0,
  };
  const points = [{ x: probe.x, y: probe.y }];
  const dt = 0.12;
  let elapsed = 0;
  while (elapsed < 38) {
    const moving = stepSingleStoneKinematics(probe, sweepLevel, dt);
    elapsed += dt;
    if (points.length === 0 || Math.hypot(probe.x - points[points.length - 1].x, probe.y - points[points.length - 1].y) >= 0.42) {
      points.push({ x: probe.x, y: probe.y });
    }
    if (!moving) break;
    if (
      probe.x > SHEET_BOUNDS.backboardX ||
      Math.abs(probe.y) + STONE_RADIUS >= SHEET_BOUNDS.halfWidth
    ) {
      break;
    }
  }
  points.push({ x: probe.x, y: probe.y });
  return {
    points,
    finalX: probe.x,
    finalY: probe.y,
    durationSec: elapsed,
  };
}

export function restoreFreeGuardViolation(stones, preShotSnapshot, offendingStoneId) {
  for (const snap of preShotSnapshot) {
    const stone = stones.find((s) => s.id === snap.id);
    if (stone) {
      stone.x = snap.x;
      stone.y = snap.y;
      stone.vx = 0;
      stone.vy = 0;
      stone.omega = 0;
      stone.inPlay = snap.inPlay;
      stone.removedReason = null;
    }
  }
  const offender = stones.find((s) => s.id === offendingStoneId);
  if (offender) {
    offender.inPlay = false;
    offender.vx = 0;
    offender.vy = 0;
    offender.omega = 0;
    offender.removedReason = 'FGZ_VIOLATION';
  }
}
