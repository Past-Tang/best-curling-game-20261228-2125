// Championship Nordic & Alpine rink boards, persistent glazed sweep lanes, Skip broom, and frosted brush trail renderer.

import {
  FAR_BACK_LINE_X,
  FAR_HACK_X,
  FAR_HOG_LINE_X,
  FAR_TEE_LINE_X,
  HACK_ORIGIN,
  HOUSE_RING_RADII,
  NEAR_HOG_LINE_X,
  NEAR_TEE_LINE_X,
  SHEET_BOUNDS,
  STONE_RADIUS,
  TEE_CENTER,
  VIEWPORT_LAYOUT,
  getVisibleWorldSpanMeters,
  worldToScreen,
} from './sheet-geometry.js';
import { computeSheetGlazeCoveragePct } from './glazed-ice-lanes.js';
import { predictDeliveryTrajectory } from './pebble-physics.js';
import {
  TEAMS,
  getCurrentThrowingTeam,
  getRemainingStonesForTeam,
} from './match-rules.js';

const cachedPebbleTiles = new Map();

function getRinkPebblePattern(ctx, rink) {
  if (!cachedPebbleTiles.has(rink.id)) {
    const tile = document.createElement('canvas');
    tile.width = 96;
    tile.height = 96;
    const tctx = tile.getContext('2d');
    tctx.fillStyle = rink.palette.iceBase;
    tctx.fillRect(0, 0, 96, 96);

    tctx.fillStyle = rink.palette.iceSheen;
    tctx.fillRect(0, 10, 96, 18);
    tctx.fillRect(0, 56, 96, 20);

    let seed = 192407 + rink.id.charCodeAt(0) * 977;
    const nextRand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 165; i++) {
      const px = nextRand() * 96;
      const py = nextRand() * 96;
      const r = 0.55 + nextRand() * 0.95;
      tctx.fillStyle =
        i % 3 === 0 ? 'rgba(255,255,255,0.82)' : 'rgba(165, 198, 224, 0.34)';
      tctx.beginPath();
      tctx.arc(px, py, r, 0, Math.PI * 2);
      tctx.fill();
    }
    cachedPebbleTiles.set(rink.id, tile);
  }
  return ctx.createPattern(cachedPebbleTiles.get(rink.id), 'repeat');
}

export function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function renderChampionshipRinkBoards(ctx, state, rink) {
  const { logicalWidth, logicalHeight, miniSheet, rinkOuter, iceRect } = VIEWPORT_LAYOUT;
  const pal = rink.palette;

  const bgGrad = ctx.createLinearGradient(0, 0, 0, logicalHeight);
  bgGrad.addColorStop(0, pal.backdropTop);
  bgGrad.addColorStop(0.5, pal.backdropMid);
  bgGrad.addColorStop(1, pal.backdropBot);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, logicalWidth, logicalHeight);

  renderFullSheetTelemetryStrip(ctx, miniSheet, state, rink);

  const woodGrad = ctx.createLinearGradient(rinkOuter.x, rinkOuter.y, rinkOuter.x, rinkOuter.y + rinkOuter.h);
  woodGrad.addColorStop(0, pal.beamOuter);
  woodGrad.addColorStop(0.09, pal.beamHighlight);
  woodGrad.addColorStop(0.5, pal.backdropTop);
  woodGrad.addColorStop(0.91, pal.beamHighlight);
  woodGrad.addColorStop(1, pal.beamOuter);

  roundRectPath(ctx, rinkOuter.x, rinkOuter.y, rinkOuter.w, rinkOuter.h, 12);
  ctx.fillStyle = woodGrad;
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = pal.trimBrass;
  ctx.stroke();

  roundRectPath(ctx, rinkOuter.x + 10, rinkOuter.y + 10, rinkOuter.w - 20, rinkOuter.h - 20, 8);
  ctx.fillStyle = pal.walkway;
  ctx.fill();

  // Warm overhead arena spotlight pools along boards
  for (const spotX of [240, 560, 880, 1140]) {
    const glow = ctx.createRadialGradient(spotX, rinkOuter.y + 14, 4, spotX, rinkOuter.y + 14, 130);
    glow.addColorStop(0, 'rgba(255, 248, 220, 0.14)');
    glow.addColorStop(1, 'rgba(255, 248, 220, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(spotX - 130, rinkOuter.y + 8, 260, 44);
  }

  ctx.strokeStyle = pal.trimBrass;
  ctx.lineWidth = 3.5;
  ctx.strokeRect(iceRect.x - 3, iceRect.y - 3, iceRect.w + 6, iceRect.h + 6);

  // Rink-board distance plaques along top walkway
  const camX = state.cameraLeftX;
  const boardMarkers = [
    { wx: HACK_ORIGIN.x + 0.6, label: 'DELIVERY HACK' },
    { wx: NEAR_HOG_LINE_X, label: 'NEAR HOG' },
    { wx: FAR_HOG_LINE_X, label: 'HOG LINE • SENSOR' },
    { wx: 30.85, label: '5-ROCK FREE GUARD ZONE' },
    { wx: FAR_TEE_LINE_X, label: 'TEE • 12-FT HOUSE' },
    { wx: FAR_BACK_LINE_X, label: 'BACK' },
  ];

  ctx.font = '700 10.5px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const m of boardMarkers) {
    const sx = worldToScreen(m.wx, 0, camX).x;
    if (sx < iceRect.x + 54 || sx > iceRect.x + iceRect.w - 34) continue;
    if (state.hackSplitView && sx < iceRect.x + 350) continue;
    const w = Math.max(56, ctx.measureText(m.label).width + 18);
    roundRectPath(ctx, sx - w * 0.5, iceRect.y - 26, w, 18, 4);
    ctx.fillStyle = pal.backdropTop;
    ctx.fill();
    ctx.strokeStyle = pal.trimBrass;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.fillText(m.label, sx, iceRect.y - 17);
  }

  // Rink-side spare granite stone racks in the left/right board trays!
  drawWalkwayStoneRack(ctx, iceRect.x + 12, iceRect.y - 17, 'FJORD', getRemainingStonesForTeam(state.match, 'FJORD'));

  // Bottom walkway telemetry strip: Venue ice temp, persistent glaze %, and 5-rock FGZ rule state
  const glazePct = computeSheetGlazeCoveragePct(state.glazeGrid);
  ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.textAlign = 'left';
  ctx.fillText(
    `${rink.name.toUpperCase()} (${rink.iceTempC.toFixed(1)}°C)  •  ${rink.pebbleLabel}  •  PERSISTENT SWEPT GLAZE: ${glazePct}%`,
    iceRect.x + 6,
    iceRect.y + iceRect.h + 19
  );

  ctx.textAlign = 'right';
  const fgzProtected = state.match.stonesDeliveredInEnd < 5;
  ctx.fillStyle = fgzProtected ? '#facc15' : '#94a3b8';
  ctx.fillText(
    state.gameMode === 'DRILLS'
      ? `TACTICAL PUZZLE MODE  •  DRILL ${state.drillProgress.activeDrillIndex + 1} OF 18`
      : fgzProtected
        ? `5-ROCK FREE GUARD ZONE: PROTECTED (STONE ${state.match.stonesDeliveredInEnd + 1}/5)`
        : '5-ROCK FREE GUARD ZONE: OPEN FOR TAKEOUTS',
    iceRect.x + iceRect.w - 6,
    iceRect.y + iceRect.h + 19
  );
}

function drawWalkwayStoneRack(ctx, startX, cy, teamId, count) {
  const shown = Math.min(6, count);
  for (let i = 0; i < shown; i++) {
    const x = startX + i * 14;
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(x, cy, 5.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = TEAMS[teamId].handleColor;
    ctx.beginPath();
    ctx.arc(x, cy, 3.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function renderFullSheetTelemetryStrip(ctx, box, state, rink) {
  roundRectPath(ctx, box.x, box.y, box.w, box.h, 6);
  ctx.fillStyle = '#0e151d';
  ctx.fill();
  ctx.strokeStyle = rink.palette.trimBrass;
  ctx.lineWidth = 1.3;
  ctx.stroke();

  const padL = 132;
  const padR = 16;
  const stripX = box.x + padL;
  const stripW = box.w - padL - padR;
  const stripY = box.y + 5;
  const stripH = box.h - 10;

  ctx.font = '800 10.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = rink.palette.trimBrass;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('45.7m SHEET RADAR', box.x + 12, box.y + box.h * 0.5);

  ctx.fillStyle = '#dfeef8';
  ctx.fillRect(stripX, stripY, stripW, stripH);

  const mapX = (wx) => stripX + ((wx + 0.8) / (SHEET_BOUNDS.totalLength + 0.8)) * stripW;
  const mapY = (wy) => stripY + stripH * 0.5 + (wy / SHEET_BOUNDS.width) * stripH;

  // Persistent glazed lanes on mini radar
  if (state.glazeGrid && state.glazeGrid.ribbons.length > 0) {
    ctx.strokeStyle = 'rgba(14, 165, 233, 0.45)';
    ctx.lineWidth = 2;
    for (const rib of state.glazeGrid.ribbons) {
      if (rib.nodes.length < 2) continue;
      ctx.beginPath();
      rib.nodes.forEach((n, idx) => {
        if (idx === 0) ctx.moveTo(mapX(n.x), mapY(n.y));
        else ctx.lineTo(mapX(n.x), mapY(n.y));
      });
      ctx.stroke();
    }
  }

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(mapX(NEAR_HOG_LINE_X) - 1, stripY, 2, stripH);
  ctx.fillRect(mapX(FAR_HOG_LINE_X) - 1.5, stripY, 3, stripH);

  const hcx = mapX(FAR_TEE_LINE_X);
  const hcy = stripY + stripH * 0.5;
  ctx.fillStyle = rink.palette.houseOuter;
  ctx.beginPath();
  ctx.arc(hcx, hcy, stripH * 0.43, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(hcx, hcy, stripH * 0.27, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rink.palette.houseInner;
  ctx.beginPath();
  ctx.arc(hcx, hcy, stripH * 0.14, 0, Math.PI * 2);
  ctx.fill();

  for (const s of state.stones) {
    if (!s.inPlay) continue;
    ctx.fillStyle = TEAMS[s.team].handleColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(mapX(s.x), mapY(s.y), 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  const span = getVisibleWorldSpanMeters();
  const vx0 = Math.max(stripX, mapX(state.cameraLeftX));
  const vx1 = Math.min(stripX + stripW, mapX(state.cameraLeftX + span));
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2;
  ctx.strokeRect(vx0, stripY - 1, Math.max(12, vx1 - vx0), stripH + 2);
}

export function renderPebbledIceAndGlazedLanes(ctx, state, rink) {
  const { iceRect, pixelsPerMeter } = VIEWPORT_LAYOUT;
  const cameraLeftX = state.cameraLeftX;

  ctx.save();
  ctx.beginPath();
  ctx.rect(iceRect.x, iceRect.y, iceRect.w, iceRect.h);
  ctx.clip();

  const pattern = getRinkPebblePattern(ctx, rink);
  const shiftX = -((cameraLeftX * pixelsPerMeter) % 96);
  ctx.save();
  ctx.translate(iceRect.x + shiftX, iceRect.y);
  ctx.fillStyle = pattern;
  ctx.fillRect(-120, 0, iceRect.w + 240, iceRect.h);
  ctx.restore();

  // Persistent Glazed Swept-Ice Fast Lanes etched across the pebbled sheet!
  renderPersistentGlazedRibbons(ctx, state.glazeGrid, cameraLeftX, state.hackSplitView);

  // Under-ice Nordic Curling Club stencil crest
  drawUnderIceVenueCrest(ctx, 29.4, 0, cameraLeftX, 0.78, rink);
  drawUnderIceVenueCrest(ctx, 18.0, 0, cameraLeftX, 1.32, rink);

  const teePos = worldToScreen(TEE_CENTER.x, TEE_CENTER.y, cameraLeftX);
  const nearTeePos = worldToScreen(NEAR_TEE_LINE_X, 0, cameraLeftX);

  if (nearTeePos.x + HOUSE_RING_RADII.twelveFoot * pixelsPerMeter > iceRect.x) {
    drawConcentricHouse(ctx, nearTeePos.x, nearTeePos.y, pixelsPerMeter, rink.palette, 0.45);
  }
  drawConcentricHouse(ctx, teePos.x, teePos.y, pixelsPerMeter, rink.palette, 0.96);

  // Center Line
  ctx.strokeStyle = 'rgba(30, 58, 138, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(iceRect.x, iceRect.centerY);
  ctx.lineTo(iceRect.x + iceRect.w, iceRect.centerY);
  ctx.stroke();

  drawVerticalSheetLine(ctx, NEAR_TEE_LINE_X, cameraLeftX, '#334155', 1.6);
  drawHogLineWithSensors(ctx, NEAR_HOG_LINE_X, cameraLeftX, 'DELIVERY HOG LINE', true);
  drawHogLineWithSensors(ctx, FAR_HOG_LINE_X, cameraLeftX, 'HOG LINE', true);
  drawVerticalSheetLine(ctx, FAR_TEE_LINE_X, cameraLeftX, '#0f172a', 2.0);
  drawVerticalSheetLine(ctx, FAR_BACK_LINE_X, cameraLeftX, '#475569', 2.2, [8, 5]);

  if (teePos.x > iceRect.x && teePos.x < iceRect.x + iceRect.w) {
    ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.86)';
    ctx.fillText('12 FT', teePos.x - 141, teePos.y - 13);
    ctx.fillStyle = 'rgba(30,58,138,0.78)';
    ctx.fillText('8 FT', teePos.x - 86, teePos.y - 13);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText('4 FT', teePos.x - 36, teePos.y - 13);
  }

  drawHackFootholds(ctx, HACK_ORIGIN.x, cameraLeftX);
  drawHackFootholds(ctx, FAR_HACK_X, cameraLeftX);

  const bumperX = worldToScreen(SHEET_BOUNDS.backboardX, 0, cameraLeftX).x;
  if (bumperX <= iceRect.x + iceRect.w + 10) {
    ctx.fillStyle = '#2d1c12';
    ctx.fillRect(bumperX, iceRect.y, iceRect.x + iceRect.w - bumperX + 4, iceRect.h);
    ctx.fillStyle = rink.palette.trimBrass;
    ctx.fillRect(bumperX - 3, iceRect.y, 4, iceRect.h);
  }

  // Board shadow vignette
  const topShadow = ctx.createLinearGradient(0, iceRect.y, 0, iceRect.y + 20);
  topShadow.addColorStop(0, 'rgba(15, 23, 42, 0.14)');
  topShadow.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = topShadow;
  ctx.fillRect(iceRect.x, iceRect.y, iceRect.w, 20);

  const botShadow = ctx.createLinearGradient(0, iceRect.y + iceRect.h - 20, 0, iceRect.y + iceRect.h);
  botShadow.addColorStop(0, 'rgba(15, 23, 42, 0)');
  botShadow.addColorStop(1, 'rgba(15, 23, 42, 0.14)');
  ctx.fillStyle = botShadow;
  ctx.fillRect(iceRect.x, iceRect.y + iceRect.h - 20, iceRect.w, 20);

  ctx.restore();
}

function renderPersistentGlazedRibbons(ctx, glazeGrid, cameraLeftX, hackSplitView = false) {
  if (!glazeGrid || glazeGrid.ribbons.length === 0) return;

  let labeledOne = false;
  const minLabelScreenX = hackSplitView ? 485 : 385;
  for (const rib of glazeGrid.ribbons) {
    if (rib === glazeGrid.activeRibbon || rib.nodes.length < 2) continue;

    // Outer icy-aqua polished sheen band
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.20)';
    ctx.lineWidth = 24;
    ctx.beginPath();
    rib.nodes.forEach((pt, idx) => {
      const sp = worldToScreen(pt.x, pt.y, cameraLeftX);
      if (idx === 0) ctx.moveTo(sp.x, sp.y);
      else ctx.lineTo(sp.x, sp.y);
    });
    ctx.stroke();

    // Specular glazed fast-track core + twin runner grooves
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 9;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(2, 132, 199, 0.34)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([7, 5]);
    ctx.stroke();
    ctx.restore();

    // Subtle ice-surface glaze callout on the most prominent glazed fast-lane in the FGZ
    if (!labeledOne && rib.nodes.length >= 3) {
      const midNode = rib.nodes.find((n) => n.x >= 29.5 && n.x <= 31.4) || rib.nodes[1];
      const sp = worldToScreen(midNode.x, midNode.y, cameraLeftX);
      if (sp.x > minLabelScreenX && sp.x < 675) {
        labeledOne = true;
        ctx.save();
        ctx.font = '800 9.5px "Segoe UI", system-ui, sans-serif';
        const txt = 'GLAZED FAST LANE (+13% GLIDE)';
        const tw = ctx.measureText(txt).width + 12;
        roundRectPath(ctx, sp.x - tw * 0.5, sp.y - 22, tw, 15, 4);
        ctx.fillStyle = 'rgba(224, 242, 254, 0.88)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(2, 132, 199, 0.55)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#0369a1';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(txt, sp.x, sp.y - 14.5);
        ctx.restore();
      }
    }
  }
}

function drawUnderIceVenueCrest(ctx, wx, wy, cameraLeftX, radiusMeters, rink) {
  const pos = worldToScreen(wx, wy, cameraLeftX);
  const r = radiusMeters * VIEWPORT_LAYOUT.pixelsPerMeter;
  const { iceRect } = VIEWPORT_LAYOUT;
  if (pos.x + r < iceRect.x || pos.x - r > iceRect.x + iceRect.w) return;

  ctx.save();
  ctx.globalAlpha = 0.13;
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, r * 0.82, 0, Math.PI * 2);
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = '#1e3a8a';
  ctx.font = `800 ${Math.round(r * 0.21)}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FJORD & GRANITE', pos.x, pos.y - r * 0.13);
  ctx.font = `700 ${Math.round(r * 0.14)}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillText(rink.name.toUpperCase(), pos.x, pos.y + r * 0.17);
  ctx.restore();
}

function drawConcentricHouse(ctx, cx, cy, ppm, pal, alpha = 0.96) {
  ctx.save();
  ctx.globalAlpha = alpha;

  const r12 = HOUSE_RING_RADII.twelveFoot * ppm;
  const r8 = HOUSE_RING_RADII.eightFoot * ppm;
  const r4 = HOUSE_RING_RADII.fourFoot * ppm;
  const rBtn = HOUSE_RING_RADII.button * ppm;

  ctx.fillStyle = pal.houseOuter;
  ctx.beginPath();
  ctx.arc(cx, cy, r12, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#172554';
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, r8, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#94a3b8';
  ctx.stroke();

  ctx.fillStyle = pal.houseInner;
  ctx.beginPath();
  ctx.arc(cx, cy, r4, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#7f1d1d';
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, rBtn, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = '#eab308';
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawVerticalSheetLine(ctx, wx, cameraLeftX, color, width, dash = []) {
  const { iceRect } = VIEWPORT_LAYOUT;
  const sx = worldToScreen(wx, 0, cameraLeftX).x;
  if (sx < iceRect.x - 4 || sx > iceRect.x + iceRect.w + 4) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(sx, iceRect.y);
  ctx.lineTo(sx, iceRect.y + iceRect.h);
  ctx.stroke();
  ctx.restore();
}

function drawHogLineWithSensors(ctx, wx, cameraLeftX, label, sensorGreen = true) {
  const { iceRect } = VIEWPORT_LAYOUT;
  const sx = worldToScreen(wx, 0, cameraLeftX).x;
  if (sx < iceRect.x - 12 || sx > iceRect.x + iceRect.w + 12) return;

  ctx.save();
  ctx.fillStyle = 'rgba(190, 18, 60, 0.86)';
  ctx.fillRect(sx - 4, iceRect.y, 8, iceRect.h);
  ctx.strokeStyle = '#881337';
  ctx.lineWidth = 1;
  ctx.strokeRect(sx - 4, iceRect.y, 8, iceRect.h);

  // Optical Hog-Line Sensor pods at top & bottom boards
  for (const py of [iceRect.y + 5, iceRect.y + iceRect.h - 13]) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(sx - 7, py, 14, 8);
    ctx.fillStyle = sensorGreen ? '#22c55e' : '#ef4444';
    ctx.beginPath();
    ctx.arc(sx, py + 4, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.translate(sx - 11, iceRect.y + 68);
  ctx.rotate(-Math.PI * 0.5);
  ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(136, 19, 55, 0.82)';
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, 0);
  ctx.restore();
}

function drawHackFootholds(ctx, wx, cameraLeftX) {
  const { iceRect } = VIEWPORT_LAYOUT;
  const pos = worldToScreen(wx, 0, cameraLeftX);
  if (pos.x < iceRect.x - 20 || pos.x > iceRect.x + iceRect.w + 20) return;

  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.2;
  roundRectPath(ctx, pos.x - 7, pos.y - 22, 14, 16, 3);
  ctx.fill();
  ctx.stroke();
  roundRectPath(ctx, pos.x - 7, pos.y + 6, 14, 16, 3);
  ctx.fill();
  ctx.stroke();
}

export function renderSkipBroomAndDualCurlCorridors(ctx, state, iceEnv) {
  const { iceRect, pixelsPerMeter } = VIEWPORT_LAYOUT;
  const cameraLeftX = state.cameraLeftX;
  const delivery = state.plannedDelivery;

  // Also show faint predicted curl-to-rest target when actively sliding!
  if (state.phase === 'SLIDING' && delivery && state.isHumanTurn) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(iceRect.x, iceRect.y, iceRect.w, iceRect.h);
    ctx.clip();

    const targetScr = worldToScreen(delivery.targetX, delivery.targetY, cameraLeftX);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(targetScr.x, targetScr.y, STONE_RADIUS * pixelsPerMeter + 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Interactive Skip standing in the house tapping the broom on the called target!
    drawSkipTappingBroomInHouse(
      ctx,
      delivery.targetX,
      delivery.targetY,
      getCurrentThrowingTeam(state.match),
      state.simTime,
      cameraLeftX
    );
    ctx.restore();
  }

  if (state.phase !== 'AIM' || !delivery) return;

  const unsweptTraj = predictDeliveryTrajectory(delivery, 0.0, iceEnv);
  const sweptTraj = predictDeliveryTrajectory(delivery, 0.92, iceEnv);

  ctx.save();
  ctx.beginPath();
  ctx.rect(iceRect.x, iceRect.y, iceRect.w, iceRect.h);
  ctx.clip();

  // Optional alternate-handle comparison corridor (ghosted opposite turn)
  if (state.alternateTurnDelivery) {
    const altTraj = predictDeliveryTrajectory(state.alternateTurnDelivery, 0.0, iceEnv);
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.34)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    altTraj.points.forEach((pt, idx) => {
      const sp = worldToScreen(pt.x, pt.y, cameraLeftX);
      if (idx === 0) ctx.moveTo(sp.x, sp.y);
      else ctx.lineTo(sp.x, sp.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Shaded Sweeping Control Envelope
  if (unsweptTraj.points.length > 2 && sweptTraj.points.length > 2) {
    ctx.fillStyle = 'rgba(14, 165, 233, 0.16)';
    ctx.beginPath();
    unsweptTraj.points.forEach((pt, idx) => {
      const sp = worldToScreen(pt.x, pt.y, cameraLeftX);
      if (idx === 0) ctx.moveTo(sp.x, sp.y);
      else ctx.lineTo(sp.x, sp.y);
    });
    for (let i = sweptTraj.points.length - 1; i >= 0; i--) {
      const sp = worldToScreen(sweptTraj.points[i].x, sweptTraj.points[i].y, cameraLeftX);
      ctx.lineTo(sp.x, sp.y);
    }
    ctx.closePath();
    ctx.fill();
  }

  // Line-of-delivery ray toward Skip's Ice-Line marker
  const startScr = worldToScreen(delivery.startX, delivery.startY, cameraLeftX);
  const lineBroomScr = worldToScreen(delivery.lineBroomX, delivery.lineBroomY, cameraLeftX);
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([4, 5]);
  ctx.beginPath();
  ctx.moveTo(startScr.x, startScr.y);
  ctx.lineTo(lineBroomScr.x, lineBroomScr.y);
  ctx.stroke();

  // Max-Swept Trajectory Arc (Cyan dashed)
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 3.0;
  ctx.setLineDash([9, 6]);
  ctx.beginPath();
  sweptTraj.points.forEach((pt, idx) => {
    const sp = worldToScreen(pt.x, pt.y, cameraLeftX);
    if (idx === 0) ctx.moveTo(sp.x, sp.y);
    else ctx.lineTo(sp.x, sp.y);
  });
  ctx.stroke();

  // Unswept Natural Curl Trajectory Arc (Bold Team Gold/Red)
  const teamId = getCurrentThrowingTeam(state.match);
  const arcColor = teamId === 'FJORD' ? '#eab308' : '#ef4444';
  ctx.strokeStyle = arcColor;
  ctx.lineWidth = 3.8;
  ctx.setLineDash([]);
  ctx.beginPath();
  unsweptTraj.points.forEach((pt, idx) => {
    const sp = worldToScreen(pt.x, pt.y, cameraLeftX);
    if (idx === 0) ctx.moveTo(sp.x, sp.y);
    else ctx.lineTo(sp.x, sp.y);
  });
  ctx.stroke();

  if (delivery.throughSpeed <= 0.05) {
    const sweptEnd = worldToScreen(sweptTraj.finalX, sweptTraj.finalY, cameraLeftX);
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(sweptEnd.x, sweptEnd.y, STONE_RADIUS * pixelsPerMeter, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Skip's Ice-Line Broom & Called Target Crosshair
  drawIceLineBroom(ctx, lineBroomScr.x, lineBroomScr.y, '#eab308', 'SKIP ICE LINE');

  const targetScr = worldToScreen(delivery.targetX, delivery.targetY, cameraLeftX);
  const stonePxR = STONE_RADIUS * pixelsPerMeter;
  ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
  ctx.strokeStyle = '#ca8a04';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(targetScr.x, targetScr.y, stonePxR + 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Interactive Skip standing behind the target tapping the broom on the ice!
  drawSkipTappingBroomInHouse(
    ctx,
    delivery.targetX,
    delivery.targetY,
    teamId,
    state.simTime,
    cameraLeftX
  );

  // Split-Screen Hack Delivery Launch Window (when hackSplitView is toggled or ?shot=delivery)
  if (state.hackSplitView && state.activeDrawer === null) {
    renderHackDeliverySplitInset(ctx, state, delivery);
  } else if (state.activeDrawer === null) {
    drawCompactAimLegendCard(ctx, state, delivery, unsweptTraj);
  }

  ctx.restore();
}

function drawSkipTappingBroomInHouse(ctx, targetWX, targetWY, teamId, simTime, cameraLeftX) {
  const target = worldToScreen(targetWX, targetWY, cameraLeftX);
  const skipPos = worldToScreen(
    Math.max(FAR_BACK_LINE_X + 0.25, targetWX + 0.82),
    Math.max(-1.85, Math.min(1.85, targetWY * 0.65)),
    cameraLeftX
  );
  const team = TEAMS[teamId];
  const tapPulse = 0.5 + 0.5 * Math.sin((simTime || 0) * 6.5);

  // Pulsing broom-tap concentric ripple at target pin
  ctx.save();
  ctx.strokeStyle = `rgba(250, 204, 21, ${0.4 + tapPulse * 0.45})`;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(target.x, target.y, 7 + tapPulse * 7, 0, Math.PI * 2);
  ctx.stroke();

  // Crosshair
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(target.x - 9, target.y);
  ctx.lineTo(target.x + 9, target.y);
  ctx.moveTo(target.x, target.y - 9);
  ctx.lineTo(target.x, target.y + 9);
  ctx.stroke();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Skip figure behind back line extending broom toward house
  const angToTarget = Math.atan2(target.y - skipPos.y, target.x - skipPos.x);
  const reachX = skipPos.x + Math.cos(angToTarget) * 26;
  const reachY = skipPos.y + Math.sin(angToTarget) * 26;

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(skipPos.x, skipPos.y);
  ctx.lineTo(reachX, reachY);
  ctx.stroke();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Skip broom head
  ctx.save();
  ctx.translate(reachX, reachY);
  ctx.rotate(angToTarget + Math.PI * 0.5);
  roundRectPath(ctx, -9, -3.5, 18, 7, 2);
  ctx.fillStyle = team.handleColor;
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  // Skip shoulders & cap
  ctx.save();
  ctx.translate(skipPos.x, skipPos.y);
  ctx.rotate(angToTarget);
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = team.handleColor;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 10, 13.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = team.handleColor;
  ctx.beginPath();
  ctx.arc(2, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function drawIceLineBroom(ctx, x, y, color, label) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(-13, -13);
  ctx.lineTo(9, 9);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.save();
  ctx.translate(8, 8);
  ctx.rotate(-0.78);
  roundRectPath(ctx, -10, -3.8, 20, 7.6, 2.5);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  if (label) {
    ctx.font = '800 9.5px "Segoe UI", system-ui, sans-serif';
    const tw = ctx.measureText(label).width + 12;
    const by = y > 412 ? 23 : -23;
    roundRectPath(ctx, -tw * 0.5, by - 7.5, tw, 15, 4);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, by);
  }
  ctx.restore();
}

function drawCompactAimLegendCard(ctx, state, delivery, unsweptTraj) {
  const { iceRect } = VIEWPORT_LAYOUT;
  const x = iceRect.x + 12;
  const y = iceRect.y + 12;
  const w = 204;
  const h = 112;

  roundRectPath(ctx, x, y, w, h, 8);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
  ctx.fill();
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  const team = TEAMS[getCurrentThrowingTeam(state.match)];
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '800 11.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#fef9c3';
  ctx.fillText(`SKIP CALL: ${state.currentCallLabel}`, x + 12, y + 18);

  ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.fillText(
    `${delivery.turnDir > 0 ? 'IN-TURN (CW ↻)' : 'OUT-TURN (CCW ↺)'} • ${delivery.speed.toFixed(2)} m/s`,
    x + 12,
    y + 39
  );
  const glazeBonusPct = Math.round((unsweptTraj.meanCorridorGlaze || 0) * 100);
  ctx.fillStyle = '#7dd3fc';
  ctx.font = '700 10.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(
    `LANE GLAZE: ${glazeBonusPct}% • SPLIT ${delivery.backToHogSplitSec}s`,
    x + 12,
    y + 57
  );

  ctx.strokeStyle = team.handleColor;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(x + 12, y + 79);
  ctx.lineTo(x + 40, y + 79);
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('UNSWEPT NATURAL CURL', x + 48, y + 79);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.6;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(x + 12, y + 97);
  ctx.lineTo(x + 40, y + 97);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#bae6fd';
  ctx.fillText('MAX SWEPT (+2.1m LINE)', x + 48, y + 97);
}

function renderHackDeliverySplitInset(ctx, state, delivery) {
  const { iceRect } = VIEWPORT_LAYOUT;
  const x = iceRect.x + 10;
  const y = iceRect.y + 10;
  const w = 318;
  const h = iceRect.h - 20;

  roundRectPath(ctx, x, y, w, h, 10);
  ctx.fillStyle = '#e6f3fb';
  ctx.fill();

  ctx.save();
  roundRectPath(ctx, x, y, w, h, 10);
  ctx.clip();

  // Mini delivery lane ice lines (Hack -> Near Tee -> Near Hog Line!)
  const cy = y + h * 0.52;
  const hackPx = x + 42;
  const nearTeePx = x + 92;
  const releasePx = x + 168;
  const nearHogPx = x + 266;

  // Near 12-ft house semicircle behind delivery hack
  ctx.globalAlpha = 0.25;
  drawConcentricHouse(ctx, nearTeePx, cy, 42, { houseOuter: '#1d4ed8', houseInner: '#dc2626' }, 0.35);
  ctx.globalAlpha = 1;

  // Center delivery line
  ctx.strokeStyle = 'rgba(30, 58, 138, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, cy);
  ctx.lineTo(x + w, cy);
  ctx.stroke();

  // Near Tee & Near Hog Line with green release sensor!
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(nearTeePx, y);
  ctx.lineTo(nearTeePx, y + h);
  ctx.stroke();

  ctx.fillStyle = 'rgba(190, 18, 60, 0.86)';
  ctx.fillRect(nearHogPx - 3.5, y, 7, h);
  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.arc(nearHogPx, y + 48, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Rubber Hack footholds
  ctx.fillStyle = '#0f172a';
  roundRectPath(ctx, hackPx - 6, cy - 20, 12, 14, 3);
  ctx.fill();
  roundRectPath(ctx, hackPx - 6, cy + 6, 12, 14, 3);
  ctx.fill();

  // Outgoing delivery launch ray & curl direction indicator
  const team = TEAMS[getCurrentThrowingTeam(state.match)];
  const rayEndY = cy + Math.tan(delivery.theta) * 195 * 2.2;
  ctx.strokeStyle = team.handleColor;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(releasePx, cy);
  ctx.lineTo(x + w - 8, rayEndY);
  ctx.stroke();

  // Lunging curler pushing out of the hack with stabilizer & granite stone!
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(hackPx + 4, cy + 2);
  ctx.lineTo(releasePx - 28, cy);
  ctx.stroke();

  // Curler torso & extended delivery arm
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = team.handleColor;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(releasePx - 28, cy, 15, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(releasePx - 14, cy + 2);
  ctx.lineTo(releasePx + 4, cy);
  ctx.stroke();

  // Granite stone at release point with spin arc arrow!
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.arc(releasePx + 14, cy, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = '#0f172a';
  ctx.stroke();
  ctx.fillStyle = team.handleColor;
  ctx.beginPath();
  ctx.arc(releasePx + 14, cy, 8, 0, Math.PI * 2);
  ctx.fill();

  // Spin rotation arc around stone
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  if (delivery.turnDir > 0) {
    ctx.arc(releasePx + 14, cy, 20, -0.9, 0.9);
  } else {
    ctx.arc(releasePx + 14, cy, 20, 0.9, -0.9, true);
  }
  ctx.stroke();

  // Header & Stopwatch Telemetry Bars inside Hack Window
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.fillRect(x, y, w, 38);
  ctx.font = '900 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#fef9c3';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('DELIVERY HACK RELEASE CAM [V]', x + 12, y + 19);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.93)';
  ctx.fillRect(x, y + h - 78, w, 78);
  ctx.font = '800 11.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.fillText(
    `HANDLE: ${delivery.turnDir > 0 ? 'IN-TURN (CW ↻)' : 'OUT-TURN (CCW ↺)'}  •  ${delivery.speed.toFixed(2)} m/s`,
    x + 12,
    y + h - 58
  );
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText(
    `STOPWATCH: BACK-HOG ${delivery.backToHogSplitSec}s  |  HOG-HOG ${delivery.hogToHogSplitSec}s`,
    x + 12,
    y + h - 38
  );
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 10.2px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('SOLID = NATURAL CURL  •  DASHED = MAX SWEPT LINE', x + 12, y + h - 18);

  ctx.restore();
  roundRectPath(ctx, x, y, w, h, 10);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

export function renderFrostedBrushTrailAndSweepers(ctx, state) {
  const { iceRect } = VIEWPORT_LAYOUT;
  const cameraLeftX = state.cameraLeftX;
  const brushTrail = state.brushTrail;
  const sweeperState = state.sweeper;
  const activeStone = state.stones.find((s) => s.inPlay && s.isDeliveredShooter) || null;

  ctx.save();
  ctx.beginPath();
  ctx.rect(iceRect.x, iceRect.y, iceRect.w, iceRect.h);
  ctx.clip();

  if (brushTrail && brushTrail.length >= 2) {
    // 1. Glistening white-aqua pebble-melt glaze sheen underneath the stone's curved path
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
    ctx.lineWidth = 26;
    ctx.beginPath();
    brushTrail.forEach((node, idx) => {
      const sp = worldToScreen(node.x, node.y, cameraLeftX);
      if (idx === 0) ctx.moveTo(sp.x, sp.y);
      else ctx.lineTo(sp.x, sp.y);
    });
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = 11;
    ctx.stroke();

    // 2. Authentic feathered curling-broom scrub strokes across the melted pebble track
    for (let i = 1; i < brushTrail.length; i++) {
      const prev = brushTrail[i - 1];
      const cur = brushTrail[i];
      const p0 = worldToScreen(prev.x, prev.y, cameraLeftX);
      const p1 = worldToScreen(cur.x, cur.y, cameraLeftX);
      if (
        Math.max(p0.x, p1.x) < iceRect.x - 30 ||
        Math.min(p0.x, p1.x) > iceRect.x + iceRect.w + 30
      ) {
        continue;
      }

      const heat = Math.max(prev.sweepHeat, cur.sweepHeat);
      const ageFrac = i / brushTrail.length;
      if (cur.scrubbing || heat > 0.12) {
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        const segLen = Math.hypot(dx, dy) || 1;
        const nx = -dy / segLen;
        const ny = dx / segLen;
        const ux = dx / segLen;
        const uy = dy / segLen;
        const halfSweep = (10 + heat * 6) * (0.65 + 0.35 * ageFrac);
        const side = i % 2 === 0 ? 1 : -1;

        // Broom pad scrub arc
        ctx.strokeStyle =
          i % 3 === 0
            ? `rgba(234, 179, 8, ${0.42 + 0.38 * ageFrac})`
            : `rgba(2, 132, 199, ${0.48 + 0.38 * ageFrac})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(
          p0.x - nx * halfSweep * side - ux * 2,
          p0.y - ny * halfSweep * side - uy * 2
        );
        ctx.lineTo(
          p1.x + nx * halfSweep * side + ux * 2,
          p1.y + ny * halfSweep * side + uy * 2
        );
        ctx.stroke();

        // Twin granite running-band tracks inside the melted film
        ctx.strokeStyle = `rgba(3, 105, 161, ${0.32 + 0.25 * ageFrac})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(p0.x + nx * 4.8, p0.y + ny * 4.8);
        ctx.lineTo(p1.x + nx * 4.8, p1.y + ny * 4.8);
        ctx.moveTo(p0.x - nx * 4.8, p0.y - ny * 4.8);
        ctx.lineTo(p1.x - nx * 4.8, p1.y - ny * 4.8);
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.32)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
    }
  }

  // 3. Twin Overhead Nordic Sweepers actively scrubbing ahead of the sliding granite stone!
  if (activeStone && activeStone.inPlay && !activeStone.postContact) {
    const speed = Math.hypot(activeStone.vx, activeStone.vy);
    if (speed > 0.08) {
      drawTwinOverheadSweepers(ctx, activeStone, sweeperState, cameraLeftX);
    }
  }

  ctx.restore();
}

function drawTwinOverheadSweepers(ctx, stone, sweeperState, cameraLeftX) {
  const heading = Math.atan2(stone.vy, stone.vx);
  const cos = Math.cos(heading);
  const sin = Math.sin(heading);
  const nx = -sin;
  const ny = cos;

  const isScrubbing = sweeperState.active || sweeperState.thermalFilm > 0.16;
  const scrubAmp = isScrubbing ? 0.16 : 0.02;
  const osc1 = Math.sin(sweeperState.strokePhase) * scrubAmp;
  const osc2 = Math.sin(sweeperState.strokePhase + Math.PI * 0.85) * scrubAmp;
  const teamInfo = TEAMS[stone.team];

  const pad1World = {
    x: stone.x + cos * 0.34 + nx * osc1,
    y: stone.y + sin * 0.34 + ny * osc1,
  };
  const body1World = {
    x: stone.x + cos * 0.24 - nx * 0.48,
    y: stone.y + sin * 0.24 - ny * 0.48,
  };
  const pad2World = {
    x: stone.x + cos * 0.56 + nx * osc2,
    y: stone.y + sin * 0.56 + ny * osc2,
  };
  const body2World = {
    x: stone.x + cos * 0.48 + nx * 0.48,
    y: stone.y + sin * 0.48 + ny * 0.48,
  };

  drawSingleOverheadSweeper(ctx, body1World, pad1World, heading, teamInfo, isScrubbing, cameraLeftX);
  drawSingleOverheadSweeper(ctx, body2World, pad2World, heading, teamInfo, isScrubbing, cameraLeftX);

  if (isScrubbing) {
    const stoneScr = worldToScreen(stone.x, stone.y, cameraLeftX);
    const pillW = 252;
    const pillH = 26;
    const placeAbove = stone.y > -1.25;
    const px = Math.max(
      VIEWPORT_LAYOUT.iceRect.x + 12,
      Math.min(VIEWPORT_LAYOUT.iceRect.x + VIEWPORT_LAYOUT.iceRect.w - pillW - 12, stoneScr.x - pillW - 24)
    );
    const py = placeAbove ? stoneScr.y - 70 : stoneScr.y + 46;

    roundRectPath(ctx, px, py, pillW, pillH, 6);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.93)';
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.font = '800 11.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const gainText = Math.max(0.4, sweeperState.totalCarryGainMeters).toFixed(1);
    const curlPct = Math.max(12, sweeperState.curlReductionPct);
    ctx.fillText(`SWEEPING HARD • +${gainText}m LINE • -${curlPct}% CURL`, px + pillW * 0.5, py + pillH * 0.5);
  }
}

function drawSingleOverheadSweeper(ctx, bodyWorld, padWorld, heading, teamInfo, isScrubbing, cameraLeftX) {
  const body = worldToScreen(bodyWorld.x, bodyWorld.y, cameraLeftX);
  const pad = worldToScreen(padWorld.x, padWorld.y, cameraLeftX);

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(body.x, body.y);
  ctx.lineTo(pad.x, pad.y);
  ctx.stroke();

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2.0;
  ctx.stroke();

  ctx.save();
  ctx.translate(pad.x, pad.y);
  ctx.rotate(heading + Math.PI * 0.5);
  if (isScrubbing) {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  roundRectPath(ctx, -12.5, -4.2, 25, 8.4, 2.5);
  ctx.fillStyle = isScrubbing ? '#38bdf8' : teamInfo.handleColor;
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(heading);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
  ctx.beginPath();
  ctx.ellipse(2, 3, 10.5, 13.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = teamInfo.handleColor;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.ellipse(0, 0, 10, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = teamInfo.handleColor;
  ctx.beginPath();
  ctx.arc(2, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}
