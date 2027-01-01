// Unified fixed-step pebbled-ice curling kinematics and energy-conserving Ailsa granite collisions.

import { applyBroomSweepFilm, sampleGlazedIce, stampSweptGlazeTrack } from './sweep-ice.js';

export function stepPebblePhysics(stones, glazeState, sweepInput, dt, env = {}, callbacks = {}) {
  const rink = env.rink || { speedFactor: 1, curlFactor: 1, glazeRetention: 1 };
  const radius = env.stoneRadius || KINEMATICS.defaultRadius;
  const shooter = stones.find((s) => s.inPlay && s.isDeliveredShooter) || null;
  const sweepMod = glazeState
    ? applyBroomSweepFilm(glazeState.sweeper, shooter, shooter && !shooter.postContact ? sweepInput : 0, dt)
    : { film: 0, dragScale: 1, curlScale: 1 };

  let anyMoving = false;
  for (const stone of stones) {
    if (!stone.inPlay) continue;
    const prevX = stone.x, prevY = stone.y;
    const isSweptShooter = stone === shooter && !stone.postContact;
    if (integrateCurlAndGlide(stone, isSweptShooter ? sweepMod : { film: 0, dragScale: 1, curlScale: 1 }, glazeState, rink, dt, env)) {
      anyMoving = true;
      if (isSweptShooter && glazeState && env.recordGlaze !== false) {
        stampSweptGlazeTrack(glazeState, prevX, prevY, stone.x, stone.y, sweepMod.film, dt, rink.glazeRetention, true);
      }
    }
  }

  enforceSheetBoundaries(stones, radius, env, callbacks.onStoneOut);
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (!a.inPlay) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (!b.inPlay) continue;
      const impact = resolveGraniteCollision(a, b, radius);
      if (impact && callbacks.onCollision) callbacks.onCollision(impact, a, b);
    }
  }
  enforceSheetBoundaries(stones, radius, env, callbacks.onStoneOut);
  return anyMoving;
}

export function integrateCurlAndGlide(stone, sweepMod, glazeState, rink, dt, env = {}) {
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed <= KINEMATICS.stopEps) { stone.vx = 0; stone.vy = 0; stone.omega = 0; return false; }

  const glazeMod = glazeState ? sampleGlazedIce(glazeState, stone.x, stone.y) : { glaze: 0, dragScale: 1, curlScale: 1 };
  const decel = (KINEMATICS.baseDecel / Math.max(0.85, rink.speedFactor || 1)) * (1 + KINEMATICS.lowSpeedGrip / (0.35 + speed)) * sweepMod.dragScale * glazeMod.dragScale;
  const nextSpeed = Math.max(0, speed - decel * dt);
  if (nextSpeed <= KINEMATICS.stopEps) {
    stone.x += stone.vx * dt * 0.5; stone.y += stone.vy * dt * 0.5;
    stone.vx = 0; stone.vy = 0; stone.omega = 0;
    return false;
  }

  const ux = stone.vx / speed, uy = stone.vy / speed;
  let curlAccel = 0;
  if (Math.abs(stone.omega) >= 0.02) {
    const rawCurl = (KINEMATICS.curlCoeff * (rink.curlFactor || 1) * Math.sign(stone.omega) * Math.min(1.15, Math.abs(stone.omega) / 1.35)) / (0.42 + 0.68 * speed);
    curlAccel = rawCurl * sweepMod.curlScale * glazeMod.curlScale;
  }

  let nvx = ux * nextSpeed - uy * curlAccel * dt, nvy = uy * nextSpeed + ux * curlAccel * dt;
  const mag = Math.hypot(nvx, nvy);
  if (mag > 1e-7) { nvx = (nvx / mag) * nextSpeed; nvy = (nvy / mag) * nextSpeed; }

  stone.vx = nvx; stone.vy = nvy;
  stone.x += nvx * dt; stone.y += nvy * dt;
  stone.angle = (stone.angle || 0) + stone.omega * dt;
  stone.localGlaze = glazeMod.glaze;

  const spinDrop = KINEMATICS.spinDecay * dt;
  stone.omega = Math.abs(stone.omega) <= spinDrop ? 0 : stone.omega - Math.sign(stone.omega) * spinDrop;
  if (stone.x + (env.stoneRadius || KINEMATICS.defaultRadius) >= (env.farHogX || KINEMATICS.defaultFarHogX)) stone.crossedFarHog = true;
  return true;
}

export function resolveGraniteCollision(stoneA, stoneB, radius = KINEMATICS.defaultRadius) {
  const dx = stoneB.x - stoneA.x, dy = stoneB.y - stoneA.y, dist = Math.hypot(dx, dy), minDist = radius * 2;
  if (dist >= minDist || dist < 1e-7) return null;

  const nx = dx / dist, ny = dy / dist, push = (minDist - dist) * 0.501;
  stoneA.x -= nx * push; stoneA.y -= ny * push;
  stoneB.x += nx * push; stoneB.y += ny * push;

  const rvx = stoneB.vx - stoneA.vx, rvy = stoneB.vy - stoneA.vy;
  const velAlongNormal = rvx * nx + rvy * ny;
  if (velAlongNormal >= 0) return null;

  const jNormal = -(1 + KINEMATICS.restitution) * velAlongNormal * 0.5;
  stoneA.vx -= jNormal * nx; stoneA.vy -= jNormal * ny;
  stoneB.vx += jNormal * nx; stoneB.vy += jNormal * ny;

  const tx = -ny, ty = nx, omegaA = stoneA.omega || 0, omegaB = stoneB.omega || 0;
  const contactSlip = rvx * tx + rvy * ty - radius * (omegaA + omegaB);
  const maxTangent = KINEMATICS.stoneFrictionMu * jNormal;
  const jTangent = Math.max(-maxTangent, Math.min(maxTangent, -contactSlip / 6));

  stoneA.vx -= jTangent * tx; stoneA.vy -= jTangent * ty;
  stoneB.vx += jTangent * tx; stoneB.vy += jTangent * ty;

  const dOmega = -(2 * jTangent) / radius;
  stoneA.omega = Math.max(-4.5, Math.min(4.5, omegaA + dOmega));
  stoneB.omega = Math.max(-4.5, Math.min(4.5, omegaB + dOmega));

  stoneA.touchedAnotherStone = true; stoneB.touchedAnotherStone = true;
  if (stoneA.isDeliveredShooter || stoneB.isDeliveredShooter) { stoneA.postContact = true; stoneB.postContact = true; }

  return { x: (stoneA.x + stoneB.x) * 0.5, y: (stoneA.y + stoneB.y) * 0.5, impactSpeed: Math.abs(velAlongNormal), stoneAId: stoneA.id, stoneBId: stoneB.id };
}

export function enforceSheetBoundaries(stones, radius = KINEMATICS.defaultRadius, env = {}, onStoneOut = null) {
  const halfWidth = env.halfWidth || KINEMATICS.defaultHalfWidth, backLineX = env.backLineX || KINEMATICS.defaultBackLineX;
  for (const stone of stones) {
    if (!stone.inPlay) continue;
    const reason = Math.abs(stone.y) + radius >= halfWidth ? 'SIDE_BOARD' : stone.x - radius > backLineX ? 'BACK_LINE' : null;
    if (reason) {
      stone.inPlay = false; stone.vx = 0; stone.vy = 0; stone.omega = 0; stone.removedReason = reason;
      if (onStoneOut) onStoneOut(stone, reason);
    }
  }
}

const KINEMATICS = {
  baseDecel: 0.082, lowSpeedGrip: 0.21, curlCoeff: 0.0185, spinDecay: 0.007,
  restitution: 0.93, stoneFrictionMu: 0.12, stopEps: 0.011,
  defaultRadius: 0.154, defaultHalfWidth: 2.375, defaultFarHogX: 27.74, defaultBackLineX: 35.969,
};
