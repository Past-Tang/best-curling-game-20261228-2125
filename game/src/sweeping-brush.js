// Twin-sweeper pebble thermal film model and visible brush scrub trail recorder.

export const SWEEP_THERMAL_CONFIG = {
  maxDragReduction: 0.185,
  maxCurlStraightening: 0.38,
  heatRiseRate: 6.2,
  heatCoolRate: 2.6,
  scrubFrequencyHz: 6.8,
  maxTrailNodes: 360,
  minRecordStepMeters: 0.07,
};

export function createSweeperPairState() {
  return {
    active: false,
    intensity: 0,
    thermalFilm: 0,
    strokePhase: 0,
    totalCarryGainMeters: 0,
    curlReductionPct: 0,
    leadSweeperOffset: { x: 0.34, y: -0.32 },
    secondSweeperOffset: { x: 0.58, y: 0.32 },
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

export function updateSweeperPair(sweeperState, activeStone, targetSweepIntensity, dt) {
  if (!activeStone || !activeStone.inPlay) {
    sweeperState.active = false;
    sweeperState.intensity = 0;
    sweeperState.thermalFilm = Math.max(0, sweeperState.thermalFilm - SWEEP_THERMAL_CONFIG.heatCoolRate * dt);
    sweeperState.curlReductionPct = Math.round(computeSweepCurlStraightening(sweeperState.thermalFilm) * 100);
    return sweeperState;
  }

  const speed = Math.hypot(activeStone.vx, activeStone.vy);
  // In curling rules, sweeping own stone behind the tee line is restricted to one sweeper; cease when stopped.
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

  return sweeperState;
}

export function recordBrushScrubTrail(brushTrail, activeStone, sweeperState, simTime) {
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
    scrubbing: sweeperState.active || sweeperState.thermalFilm > 0.14,
    zigPhase: sweeperState.strokePhase,
    team: activeStone.team,
    simTime,
  });

  if (brushTrail.length > SWEEP_THERMAL_CONFIG.maxTrailNodes) {
    brushTrail.splice(0, brushTrail.length - SWEEP_THERMAL_CONFIG.maxTrailNodes);
  }
}
