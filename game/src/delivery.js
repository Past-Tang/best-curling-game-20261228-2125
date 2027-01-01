// Exact fixed-step hack release solver, full-sheet shot simulator, and swept vs unswept branch comparator.

import { integrateCurlAndGlide, stepPebblePhysics } from './stone-physics.js';
import { applyBroomSweepFilm } from './sweep-ice.js';

function dummySweeper() {
  return { active: false, intensity: 0, thermalFilm: 0, phase: 0, carryGainMeters: 0, curlHoldPct: 0, elapsedSec: 0, backToHogSec: null, hogToHogSec: null, tNearTee: null, tNearHog: null };
}

export function solveHackReleasePlan(targetX, targetY, turnDir = 1, throughSpeed = 0, plannedSweep = 0, env = {}) {
  const clampedX = Math.max(28.0, Math.min(36.2, targetX)), clampedY = Math.max(-2.1, Math.min(2.1, targetY));
  const omega = (turnDir >= 0 ? 1 : -1) * DELIVERY_BOUNDS.handleSpin;

  let lo = throughSpeed <= 0.02 ? 1.84 : 2.26, hi = throughSpeed <= 0.02 ? 2.78 : DELIVERY_BOUNDS.maxSpeed;
  const iters = throughSpeed <= 0.02 ? 13 : 12;
  for (let iter = 0; iter < iters; iter++) {
    const mid = (lo + hi) * 0.5;
    if (throughSpeed <= 0.02) {
      if (simulateSingleStonePath(mid, 0, omega, plannedSweep, env, false).finalX < clampedX) lo = mid; else hi = mid;
    } else {
      const cross = sampleCrossingAtX(mid, 0, omega, clampedX, plannedSweep, env);
      if (!cross.reached || cross.speed < throughSpeed) lo = mid; else hi = mid;
    }
  }
  let v0 = (lo + hi) * 0.5, theta = 0;
  const dxSpan = Math.max(10, clampedX - DELIVERY_BOUNDS.releaseX);

  for (let step = 0; step < 4; step++) {
    const ySample = throughSpeed <= 0.02
      ? simulateSingleStonePath(v0, theta, omega, plannedSweep, env, false).finalY
      : sampleCrossingAtX(v0, theta, omega, clampedX, plannedSweep, env).y;
    theta = Math.max(-0.15, Math.min(0.15, theta + Math.atan2(clampedY - ySample, dxSpan)));
  }

  if (throughSpeed <= 0.02) {
    for (let p = 0; p < 2; p++) {
      const check = simulateSingleStonePath(v0, theta, omega, plannedSweep, env, false);
      v0 = Math.max(DELIVERY_BOUNDS.minSpeed, Math.min(DELIVERY_BOUNDS.maxSpeed, v0 + (clampedX - check.finalX) * 0.038));
      const check2 = simulateSingleStonePath(v0, theta, omega, plannedSweep, env, false);
      theta = Math.max(-0.15, Math.min(0.15, theta + Math.atan2(clampedY - check2.finalY, dxSpan)));
    }
  }

  const weight01 = Math.max(0, Math.min(1, (v0 - DELIVERY_BOUNDS.minSpeed) / (DELIVERY_BOUNDS.maxSpeed - DELIVERY_BOUNDS.minSpeed)));
  return {
    startX: DELIVERY_BOUNDS.releaseX, startY: 0, speed: v0, weight01, theta,
    vx: v0 * Math.cos(theta), vy: v0 * Math.sin(theta), omega, turnDir: turnDir >= 0 ? 1 : -1,
    targetX: clampedX, targetY: clampedY, throughSpeed, plannedSweep,
    lineBroomX: DELIVERY_BOUNDS.teeX, lineBroomY: Math.max(-2.25, Math.min(2.25, Math.tan(theta) * (DELIVERY_BOUNDS.teeX - DELIVERY_BOUNDS.releaseX))),
    splitSec: Number((21.95 / Math.max(1.35, v0 * 0.65)).toFixed(1)),
    backHogSec: Number((9.15 / Math.max(1.85, v0)).toFixed(2)),
    zoneLabel: classifyWeightLabel(v0),
  };
}

export function weight01ToReleaseSpeed(weight01) {
  return DELIVERY_BOUNDS.minSpeed + Math.max(0, Math.min(1, weight01)) * (DELIVERY_BOUNDS.maxSpeed - DELIVERY_BOUNDS.minSpeed);
}

export function classifyWeightLabel(speed) {
  return speed < 2.23 ? 'GUARD' : speed < 2.49 ? 'DRAW / TEE' : speed < 2.96 ? 'CONTROL RAISE' : 'HEAVY TAKEOUT';
}

export function simulateSingleStonePath(speed, theta, omega, sweepInput = 0, env = {}, recordPoints = true) {
  const dt = DELIVERY_BOUNDS.fixedDt, rink = env.rink || { speedFactor: 1, curlFactor: 1 }, glazeState = env.glazeState || null;
  const probe = { x: DELIVERY_BOUNDS.releaseX, y: 0, vx: speed * Math.cos(theta), vy: speed * Math.sin(theta), omega, angle: 0, inPlay: true, postContact: false };
  const sweeper = dummySweeper();
  const points = recordPoints ? [{ x: probe.x, y: probe.y }] : [];

  for (let t = 0; t < 38; t += dt) {
    const cmd = typeof sweepInput === 'function' ? sweepInput(probe, t) : sweepInput;
    const moving = integrateCurlAndGlide(probe, applyBroomSweepFilm(sweeper, probe, cmd, dt), glazeState, rink, dt, env);
    if (recordPoints) {
      const last = points[points.length - 1];
      if (Math.hypot(probe.x - last.x, probe.y - last.y) >= 0.34) points.push({ x: probe.x, y: probe.y });
    }
    if (!moving || probe.x > 37.9 || Math.abs(probe.y) + 0.154 >= 2.375) break;
  }
  if (recordPoints) points.push({ x: probe.x, y: probe.y });
  return { points, finalX: probe.x, finalY: probe.y, carryGainMeters: sweeper.carryGainMeters };
}

export function compareSweptAndUnsweptPaths(plan, env = {}, sweptLevel = 0.95) {
  return {
    unswept: simulateSingleStonePath(plan.speed, plan.theta, plan.omega, 0, env, true),
    swept: simulateSingleStonePath(plan.speed, plan.theta, plan.omega, (probe) => (probe.x >= 18.5 ? sweptLevel : 0), env, true),
  };
}

export function simulateFixedStepShot(existingStones, plan, teamId, sweepLevel = 0.2, env = {}) {
  const dt = DELIVERY_BOUNDS.fixedDt, clones = existingStones.map((s) => ({ ...s }));
  const shooter = { id: 999, team: teamId, x: plan.startX ?? DELIVERY_BOUNDS.releaseX, y: plan.startY ?? 0, vx: plan.vx, vy: plan.vy, omega: plan.omega, angle: 0, inPlay: true, isDeliveredShooter: true, crossedFarHog: false, touchedAnotherStone: false, postContact: false };
  clones.push(shooter);
  const simEnv = { ...env, recordGlaze: false };
  const dummyGlaze = env.glazeState ? { cols: env.glazeState.cols, rows: env.glazeState.rows, cells: env.glazeState.cells, sweeper: dummySweeper() } : null;
  for (let t = 0; t < 38; t += dt) if (!stepPebblePhysics(clones, dummyGlaze, sweepLevel, dt, simEnv)) break;
  return { stones: clones, shooter };
}

function sampleCrossingAtX(speed, theta, omega, targetX, sweepLevel, env) {
  const dt = DELIVERY_BOUNDS.fixedDt, rink = env.rink || { speedFactor: 1, curlFactor: 1 }, glazeState = env.glazeState || null;
  const probe = { x: DELIVERY_BOUNDS.releaseX, y: 0, vx: speed * Math.cos(theta), vy: speed * Math.sin(theta), omega, angle: 0, inPlay: true, postContact: false };
  const sweeper = dummySweeper();
  for (let t = 0; t < 38; t += dt) {
    const prevX = probe.x, prevY = probe.y, prevSpd = Math.hypot(probe.vx, probe.vy);
    const moving = integrateCurlAndGlide(probe, applyBroomSweepFilm(sweeper, probe, sweepLevel, dt), glazeState, rink, dt, env);
    if (probe.x >= targetX) {
      const frac = Math.max(0, Math.min(1, (targetX - prevX) / Math.max(1e-6, probe.x - prevX)));
      return { reached: true, y: prevY + (probe.y - prevY) * frac, speed: prevSpd + (Math.hypot(probe.vx, probe.vy) - prevSpd) * frac };
    }
    if (!moving) break;
  }
  return { reached: false, y: probe.y, speed: 0 };
}

const DELIVERY_BOUNDS = { releaseX: 3.1, teeX: 34.14, minSpeed: 1.94, maxSpeed: 3.74, handleSpin: 1.45, fixedDt: 1 / 60 };
