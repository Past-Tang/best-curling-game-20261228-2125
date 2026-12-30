// Persistent 2D thermal swept-ice pebble wear grid: swept lanes stay faster and straighter all end for both teams.

import { SHEET_BOUNDS } from './sheet-geometry.js';

export const GLAZE_GRID_SPECS = {
  cols: 160,
  rows: 32,
  maxDragBonus: 0.135,
  maxCurlStraighteningBonus: 0.22,
  imprintRate: 0.44,
  naturalSlidePolish: 0.045,
  interStoneFrostDecay: 0.035,
};

export function createPersistentGlazeGrid() {
  return {
    cols: GLAZE_GRID_SPECS.cols,
    rows: GLAZE_GRID_SPECS.rows,
    cells: new Float32Array(GLAZE_GRID_SPECS.cols * GLAZE_GRID_SPECS.rows),
    ribbons: [],
    activeRibbon: null,
  };
}

export function resetGlazeGridForNewSheet(glazeGrid) {
  glazeGrid.cells.fill(0);
  glazeGrid.ribbons = [];
  glazeGrid.activeRibbon = null;
}

function worldToGridIndices(glazeGrid, wx, wy) {
  const u = Math.max(0, Math.min(0.999, wx / SHEET_BOUNDS.totalLength));
  const v = Math.max(
    0,
    Math.min(0.999, (wy + SHEET_BOUNDS.halfWidth) / SHEET_BOUNDS.width)
  );
  return {
    col: Math.floor(u * glazeGrid.cols),
    row: Math.floor(v * glazeGrid.rows),
  };
}

export function imprintSweptThermalGlaze(
  glazeGrid,
  wx,
  wy,
  sweepThermalFilm,
  dt,
  glazeRetention = 1.0
) {
  if (!glazeGrid) return;
  const polish =
    (GLAZE_GRID_SPECS.naturalSlidePolish +
      sweepThermalFilm * GLAZE_GRID_SPECS.imprintRate) *
    glazeRetention *
    dt;
  if (polish <= 0.0002) return;

  const { col, row } = worldToGridIndices(glazeGrid, wx, wy);
  for (let dr = -1; dr <= 1; dr++) {
    const r = row + dr;
    if (r < 0 || r >= glazeGrid.rows) continue;
    const rowWeight = dr === 0 ? 1.0 : 0.52;
    for (let dc = -1; dc <= 1; dc++) {
      const c = col + dc;
      if (c < 0 || c >= glazeGrid.cols) continue;
      const weight = rowWeight * (dc === 0 ? 1.0 : 0.65);
      const idx = r * glazeGrid.cols + c;
      glazeGrid.cells[idx] = Math.min(1.0, glazeGrid.cells[idx] + polish * weight);
    }
  }
}

export function beginPersistentGlazedRibbon(glazeGrid, teamId, turnDir) {
  if (!glazeGrid) return;
  const ribbon = {
    team: teamId,
    turnDir,
    nodes: [],
    peakGlaze: 0,
  };
  glazeGrid.activeRibbon = ribbon;
  glazeGrid.ribbons.push(ribbon);
  if (glazeGrid.ribbons.length > 16) {
    glazeGrid.ribbons.shift();
  }
}

export function recordPersistentGlazedRibbon(glazeGrid, wx, wy, sweepHeat) {
  if (!glazeGrid || !glazeGrid.activeRibbon) return;
  const nodes = glazeGrid.activeRibbon.nodes;
  const last = nodes.length > 0 ? nodes[nodes.length - 1] : null;
  if (last && Math.hypot(wx - last.x, wy - last.y) < 0.28) return;
  const localGlaze = Math.min(1, 0.16 + sweepHeat * 0.84);
  nodes.push({ x: wx, y: wy, glaze: localGlaze });
  if (localGlaze > glazeGrid.activeRibbon.peakGlaze) {
    glazeGrid.activeRibbon.peakGlaze = localGlaze;
  }
}

export function finalizeEndShotGlazeDecay(glazeGrid) {
  if (!glazeGrid) return;
  glazeGrid.activeRibbon = null;
  const keep = 1 - GLAZE_GRID_SPECS.interStoneFrostDecay;
  for (let i = 0; i < glazeGrid.cells.length; i++) {
    glazeGrid.cells[i] *= keep;
  }
}

export function seedHistoricalGlazedLane(glazeGrid, points, glazeStrength = 0.72, teamId = 'FJORD') {
  if (!glazeGrid || !points || points.length < 2) return;
  const ribbon = { team: teamId, turnDir: 1, nodes: [], peakGlaze: glazeStrength };
  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    imprintSweptThermalGlaze(glazeGrid, pt.x, pt.y, glazeStrength, 0.55, 1.15);
    ribbon.nodes.push({ x: pt.x, y: pt.y, glaze: glazeStrength });
  }
  glazeGrid.ribbons.push(ribbon);
}

export function sampleGlazeFrictionAndCurl(glazeGrid, wx, wy) {
  if (!glazeGrid) {
    return { glazeLevel: 0, dragMultiplier: 1, curlMultiplier: 1 };
  }
  const { col, row } = worldToGridIndices(glazeGrid, wx, wy);
  const glazeLevel = glazeGrid.cells[row * glazeGrid.cols + col] || 0;
  return {
    glazeLevel,
    dragMultiplier: 1 - glazeLevel * GLAZE_GRID_SPECS.maxDragBonus,
    curlMultiplier: 1 - glazeLevel * GLAZE_GRID_SPECS.maxCurlStraighteningBonus,
  };
}

export function computeSheetGlazeCoveragePct(glazeGrid) {
  if (!glazeGrid) return 0;
  // Measure active tactical corridor from x = 22m to 36m
  const startCol = Math.floor((22.0 / SHEET_BOUNDS.totalLength) * glazeGrid.cols);
  const endCol = Math.floor((36.0 / SHEET_BOUNDS.totalLength) * glazeGrid.cols);
  let glazedCount = 0;
  let totalCount = 0;
  for (let r = 3; r < glazeGrid.rows - 3; r++) {
    for (let c = startCol; c <= endCol; c++) {
      totalCount++;
      if (glazeGrid.cells[r * glazeGrid.cols + c] >= 0.08) {
        glazedCount++;
      }
    }
  }
  if (totalCount === 0) return 0;
  return Math.min(99, Math.round((glazedCount / totalCount) * 100 * 2.1));
}
