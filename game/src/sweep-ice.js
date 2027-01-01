// Persistent swept-ice thermal glaze grid, continuous segment stamping, and twin-sweeper film dynamics.

function freshSweeper() {
  return { active: false, intensity: 0, thermalFilm: 0, phase: 0, carryGainMeters: 0, curlHoldPct: 0, elapsedSec: 0, backToHogSec: null, hogToHogSec: null, tNearTee: null, tNearHog: null };
}

export function createGlazedSweepState() {
  return { cols: SWEEP_PARAMS.cols, rows: SWEEP_PARAMS.rows, cells: new Float32Array(SWEEP_PARAMS.cols * SWEEP_PARAMS.rows), tracks: [], activeTrack: null, wakeNodes: [], sweeper: freshSweeper() };
}

export function resetEndGlaze(glazeState) {
  glazeState.cells.fill(0); glazeState.tracks = []; glazeState.activeTrack = null; glazeState.wakeNodes = [];
}

export function prepareShotSweepWake(glazeState, teamId) {
  glazeState.wakeNodes = [];
  const track = { team: teamId, nodes: [] };
  glazeState.activeTrack = track;
  glazeState.tracks.push(track);
  if (glazeState.tracks.length > 14) glazeState.tracks.shift();
  glazeState.sweeper = freshSweeper();
}

export function applyBroomSweepFilm(sweeper, activeStone, sweepCommand, dt) {
  if (!activeStone || !activeStone.inPlay) {
    sweeper.active = false; sweeper.intensity = 0;
    sweeper.thermalFilm = Math.max(0, sweeper.thermalFilm - SWEEP_PARAMS.heatCoolRate * dt);
    sweeper.curlHoldPct = Math.round(sweeper.thermalFilm * SWEEP_PARAMS.maxFilmCurlCut * 100);
    return { film: 0, dragScale: 1, curlScale: 1 };
  }

  const speed = Math.hypot(activeStone.vx, activeStone.vy);
  const legalToSweep = speed > 0.035 && !activeStone.postContact;
  const target = legalToSweep ? Math.max(0, Math.min(1, sweepCommand)) : 0;
  sweeper.active = target > 0.08; sweeper.intensity = target;
  sweeper.thermalFilm = target > sweeper.thermalFilm
    ? Math.min(1, sweeper.thermalFilm + (target - sweeper.thermalFilm) * SWEEP_PARAMS.heatRiseRate * dt + 0.9 * dt)
    : Math.max(0, sweeper.thermalFilm - SWEEP_PARAMS.heatCoolRate * dt);

  sweeper.phase = (sweeper.phase + SWEEP_PARAMS.scrubHz * (0.6 + 0.7 * sweeper.thermalFilm) * Math.PI * 2 * dt) % (Math.PI * 2);
  const film = legalToSweep ? sweeper.thermalFilm : 0;
  const dragCut = film * SWEEP_PARAMS.maxFilmDragCut, curlCut = film * SWEEP_PARAMS.maxFilmCurlCut;
  if (film > 0.05 && speed > 0.05) sweeper.carryGainMeters += speed * dt * dragCut * 0.66;
  sweeper.curlHoldPct = Math.round(curlCut * 100);

  sweeper.elapsedSec += dt;
  if (sweeper.tNearTee === null && activeStone.x >= 1.83) sweeper.tNearTee = sweeper.elapsedSec;
  if (sweeper.tNearHog === null && activeStone.x >= 8.23) {
    sweeper.tNearHog = sweeper.elapsedSec;
    sweeper.backToHogSec = Number(Math.max(2.6, Math.min(4.8, (sweeper.elapsedSec - (sweeper.tNearTee ?? 0)) * 1.38)).toFixed(2));
  }
  if (sweeper.hogToHogSec === null && activeStone.x >= 27.74 && sweeper.tNearHog !== null) {
    sweeper.hogToHogSec = Number(Math.max(8.5, Math.min(16.6, (sweeper.elapsedSec - sweeper.tNearHog) * 0.96)).toFixed(2));
  }
  return { film, dragScale: 1 - dragCut, curlScale: 1 - curlCut };
}

export function sampleGlazedIce(glazeState, wx, wy) {
  if (!glazeState) return { glaze: 0, dragScale: 1, curlScale: 1 };
  const u = Math.max(0, Math.min(0.999, wx / SWEEP_PARAMS.sheetLen));
  const v = Math.max(0, Math.min(0.999, (wy + SWEEP_PARAMS.halfWidth) / SWEEP_PARAMS.sheetWidth));
  const glaze = glazeState.cells[Math.floor(v * glazeState.rows) * glazeState.cols + Math.floor(u * glazeState.cols)] || 0;
  return { glaze, dragScale: 1 - glaze * SWEEP_PARAMS.maxGlazeDragCut, curlScale: 1 - glaze * SWEEP_PARAMS.maxGlazeCurlCut };
}

export function stampSweptGlazeTrack(glazeState, x0, y0, x1, y1, film, dt, retention = 1.0, recordWake = true) {
  if (!glazeState) return;
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.1));
  const perStep = ((0.04 + film * 0.46) * retention * dt) / steps;

  for (let s = 1; s <= steps; s++) {
    const t = s / steps, wx = x0 + (x1 - x0) * t, wy = y0 + (y1 - y0) * t;
    const col = Math.floor(Math.max(0, Math.min(0.999, wx / SWEEP_PARAMS.sheetLen)) * glazeState.cols);
    const row = Math.floor(Math.max(0, Math.min(0.999, (wy + SWEEP_PARAMS.halfWidth) / SWEEP_PARAMS.sheetWidth)) * glazeState.rows);
    for (let dr = -1; dr <= 1; dr++) {
      const r = row + dr;
      if (r < 0 || r >= glazeState.rows) continue;
      for (let dc = -1; dc <= 1; dc++) {
        const c = col + dc;
        if (c < 0 || c >= glazeState.cols) continue;
        const idx = r * glazeState.cols + c;
        glazeState.cells[idx] = Math.min(1.0, glazeState.cells[idx] + perStep * (dr === 0 ? 1.0 : 0.5) * (dc === 0 ? 1.0 : 0.65));
      }
    }
  }

  if (!recordWake) return;
  const wake = glazeState.wakeNodes, last = wake.length > 0 ? wake[wake.length - 1] : null;
  if (!last || Math.hypot(x1 - last.x, y1 - last.y) >= 0.085) {
    wake.push({ x: x1, y: y1, film, phase: glazeState.sweeper.phase });
    if (wake.length > 340) wake.shift();
  }
  if (film > 0.18 && glazeState.activeTrack && x1 >= 20.0) {
    const tNodes = glazeState.activeTrack.nodes, tLast = tNodes.length > 0 ? tNodes[tNodes.length - 1] : null;
    if (!tLast || Math.hypot(x1 - tLast.x, y1 - tLast.y) >= 0.28) tNodes.push({ x: x1, y: y1, film });
  }
}

export function seedGlazedHistoryPath(glazeState, points, filmStrength = 0.76, teamId = 'FJORD') {
  if (!glazeState || !points || points.length < 2) return;
  const track = { team: teamId, nodes: [] };
  for (let i = 1; i < points.length; i++) {
    stampSweptGlazeTrack(glazeState, points[i - 1].x, points[i - 1].y, points[i].x, points[i].y, filmStrength, 0.45, 1.1, false);
    track.nodes.push({ x: points[i - 1].x, y: points[i - 1].y, film: filmStrength });
  }
  track.nodes.push({ x: points[points.length - 1].x, y: points[points.length - 1].y, film: filmStrength });
  glazeState.tracks.push(track);
}

const SWEEP_PARAMS = {
  cols: 160, rows: 32, sheetLen: 38.2, sheetWidth: 4.75, halfWidth: 2.375,
  maxFilmDragCut: 0.195, maxFilmCurlCut: 0.44, maxGlazeDragCut: 0.125, maxGlazeCurlCut: 0.21,
  heatRiseRate: 6.5, heatCoolRate: 2.8, scrubHz: 6.4,
};
