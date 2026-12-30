// Twin-sweeper pebble thermal film control, split-time stopwatch telemetry, and frosted brush trail recorder.

import {
  FAR_HOG_LINE_X,
  NEAR_HOG_LINE_X,
  NEAR_TEE_LINE_X,
} from './sheet-geometry.js';

export const SWEEP_THERMAL_CONFIG = {
  maxDragReduction: 0.185,
  maxCurlStraightening: 0.38,
  heatRiseRate: 6.2,
  heatCoolRate: 2.6,
  scrubFrequencyHz: 6.8,
  maxTrailNodes: 380,
  minRecordStepMeters: 0.068,
};

export function createSweeperPairState() {
  return {
    active: false,
    intensity: 0,
    thermalFilm: 0,
    strokePhase: 0,
    totalCarryGainMeters: 0,
    curlReductionPct: 0,
    currentCurlRateDegPerM: 0,
    stopwatchElapsedSec: 0,
    backToHogSplitSec: null,
    hogToHogSplitSec: null,
    nearTeeCrossedAt: null,
    nearHogCrossedAt: null,
    farHogCrossedAt: null,
  };
}

export function computeSweepDragReduction(thermalFilm) {
  const clamped = Math.max(0, Math.min(1, thermalFilm));
  return clamped * SWEEP_THERMAL_CONFIG.maxDragReduction;
}

export function computeSweepCurlStraightening(thermalFilm) {
  const clamped = Math.max(0, Math.min(1, thermalFilm));
  return clamped * SWEEP_THERMAL_CONFIG.maxCurlStraightening;
}

export function computeDeliveryStopwatchSplits(sweeperState, activeStone, simDt) {
  if (!activeStone || !activeStone.inPlay) return;
  const speed = Math.hypot(activeStone.vx, activeStone.vy);
  if (speed <= 0.02) return;

  sweeperState.stopwatchElapsedSec += simDt;
  const t = sweeperState.stopwatchElapsedSec;

  if (sweeperState.nearTeeCrossedAt === null && activeStone.x >= NEAR_TEE_LINE_X) {
    sweeperState.nearTeeCrossedAt = t;
  }
  if (sweeperState.nearHogCrossedAt === null && activeStone.x >= NEAR_HOG_LINE_X) {
    sweeperState.nearHogCrossedAt = t;
    const t0 = sweeperState.nearTeeCrossedAt ?? 0;
    // Scale to WCF back-line-to-hog stopwatch split (~3.4s peel .. ~4.2s draw)
    sweeperState.backToHogSplitSec = Number(Math.max(2.65, Math.min(4.85, (t - t0) * 1.38)).toFixed(2));
  }
  if (sweeperState.farHogCrossedAt === null && activeStone.x >= FAR_HOG_LINE_X) {
    sweeperState.farHogCrossedAt = t;
    if (sweeperState.nearHogCrossedAt !== null) {
      sweeperState.hogToHogSplitSec = Number(
        Math.max(8.6, Math.min(16.8, (t - sweeperState.nearHogCrossedAt) * 0.96)).toFixed(2)
      );
    }
  }
}

export function updateSweeperPair(sweeperState, activeStone, targetSweepIntensity, dt) {
  if (!activeStone || !activeStone.inPlay) {
    sweeperState.active = false;
    sweeperState.intensity = 0;
    sweeperState.thermalFilm = Math.max(0, sweeperState.thermalFilm - SWEEP_THERMAL_CONFIG.heatCoolRate * dt);
    sweeperState.curlReductionPct = Math.round(computeSweepCurlStraightening(sweeperState.thermalFilm) * 100);
    return sweeperState;
  }

  const speed = Math.hypot(activeStone.vx, activeStone.vy);
  const canSweep = speed > 0.04 && !activeStone.crossedTeeLineOpponentLock;
  const clampedTarget = canSweep ? Math.max(0, Math.min(1, targetSweepIntensity)) : 0;

  sweeperState.active = clampedTarget > 0.08;
  sweeperState.intensity = clampedTarget;

  if (clampedTarget > sweeperState.thermalFilm) {
    sweeperState.thermalFilm = Math.min(
      1,
      sweeperState.thermalFilm + (clampedTarget - sweeperState.thermalFilm) * SWEEP_THERMAL_CONFIG.heatRiseRate * dt + 0.85 * dt
    );
  } else {
    sweeperState.thermalFilm = Math.max(
      0,
      sweeperState.thermalFilm - SWEEP_THERMAL_CONFIG.heatCoolRate * dt
    );
  }

  const phaseRate = (SWEEP_THERMAL_CONFIG.scrubFrequencyHz * (0.55 + 0.75 * sweeperState.thermalFilm)) * Math.PI * 2;
  sweeperState.strokePhase = (sweeperState.strokePhase + phaseRate * dt) % (Math.PI * 2);

  const dragSaved = computeSweepDragReduction(sweeperState.thermalFilm);
  if (sweeperState.thermalFilm > 0.05 && speed > 0.05) {
    sweeperState.totalCarryGainMeters += speed * dt * dragSaved * 0.68;
  }
  sweeperState.curlReductionPct = Math.round(computeSweepCurlStraightening(sweeperState.thermalFilm) * 100);
  computeDeliveryStopwatchSplits(sweeperState, activeStone, dt);

  return sweeperState;
}

export function recordBrushScrubTrail(brushTrail, activeStone, sweeperState, simTime, localGlaze = 0) {
  if (!activeStone || !activeStone.inPlay) return;
  const speed = Math.hypot(activeStone.vx, activeStone.vy);
  if (speed < 0.03) return;

  const last = brushTrail.length > 0 ? brushTrail[brushTrail.length - 1] : null;
  const distFromLast = last ? Math.hypot(activeStone.x - last.x, activeStone.y - last.y) : 999;
  if (distFromLast < SWEEP_THERMAL_CONFIG.minRecordStepMeters) return;

  const heading = Math.atan2(activeStone.vy, activeStone.vx);
  brushTrail.push({
    x: activeStone.x,
    y: activeStone.y,
    heading,
    speed,
    sweepHeat: sweeperState.thermalFilm,
    glazeBeneath: localGlaze,
    scrubbing: sweeperState.active || sweeperState.thermalFilm > 0.14,
    zigPhase: sweeperState.strokePhase,
    team: activeStone.team,
    simTime,
  });

  if (brushTrail.length > SWEEP_THERMAL_CONFIG.maxTrailNodes) {
    brushTrail.splice(0, brushTrail.length - SWEEP_THERMAL_CONFIG.maxTrailNodes);
  }
}
