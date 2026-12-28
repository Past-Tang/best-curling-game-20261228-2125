// Overhead Nordic timber curling arena, pebbled ice, brush melt trail, granite stones, caliper, and clubhouse scoreboard renderer.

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
import { predictDeliveryTrajectory } from './pebble-physics.js';
import {
  TEAMS,
  evaluateHouseCountingStones,
  getCurrentThrowingTeam,
  getRemainingStonesForTeam,
} from './match-rules.js';
import { HUD_HIT_BOXES } from './controls-hud.js';

let cachedPebblePatternCanvas = null;

function getPebblePattern(ctx) {
  if (!cachedPebblePatternCanvas) {
    const tile = document.createElement('canvas');
    tile.width = 96;
    tile.height = 96;
    const tctx = tile.getContext('2d');
    tctx.fillStyle = '#f2f8fc';
    tctx.fillRect(0, 0, 96, 96);

    // Subtle lengthwise ice-boss scraper sheen
    tctx.fillStyle = 'rgba(214, 234, 248, 0.35)';
    tctx.fillRect(0, 12, 96, 18);
    tctx.fillRect(0, 58, 96, 20);

    // Deterministic pebble droplets
    let seed = 192407;
    const nextRand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 150; i++) {
      const px = nextRand() * 96;
      const py = nextRand() * 96;
      const r = 0.55 + nextRand() * 0.95;
      tctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.75)' : 'rgba(180, 208, 228, 0.34)';
      tctx.beginPath();
      tctx.arc(px, py, r, 0, Math.PI * 2);
      tctx.fill();
    }
    cachedPebblePatternCanvas = tile;
  }
  return ctx.createPattern(cachedPebblePatternCanvas, 'repeat');
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawHammerIcon(ctx, cx, cy, scale = 1, color = '#fbbf24') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.rotate(-0.42);
  // Handle
  ctx.fillStyle = '#d97706';
  ctx.fillRect(-2.2, -2, 4.4, 15);
  // Hammer head
  ctx.fillStyle = color;
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1.2;
  roundRectPath(ctx, -9.5, -9, 19, 8.5, 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function renderNordicTimberRink(ctx, state) {
  const { logicalWidth, logicalHeight, miniSheet, rinkOuter, iceRect } = VIEWPORT_LAYOUT;

  // Deep warm Nordic timber lodge backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, 0, logicalHeight);
  bgGrad.addColorStop(0, '#1c120c');
  bgGrad.addColorStop(0.5, '#271911');
  bgGrad.addColorStop(1, '#160e09');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, logicalWidth, logicalHeight);

  // Full-Sheet 38.2m Hack-to-House Telemetry Mini-Map Strip (y: 108..140)
  renderFullSheetMiniStrip(ctx, miniSheet, state);

  // Outer Nordic Spruce Arena Frame
  const woodGrad = ctx.createLinearGradient(rinkOuter.x, rinkOuter.y, rinkOuter.x, rinkOuter.y + rinkOuter.h);
  woodGrad.addColorStop(0, '#5c3a21');
  woodGrad.addColorStop(0.08, '#7c4f2e');
  woodGrad.addColorStop(0.5, '#3b2416');
  woodGrad.addColorStop(0.92, '#7c4f2e');
  woodGrad.addColorStop(1, '#4c2f1b');

  roundRectPath(ctx, rinkOuter.x, rinkOuter.y, rinkOuter.w, rinkOuter.h, 12);
  ctx.fillStyle = woodGrad;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#b9854d';
  ctx.stroke();

  // Dark rubber rink-side walkway inside timber beams
  roundRectPath(ctx, rinkOuter.x + 10, rinkOuter.y + 10, rinkOuter.w - 20, rinkOuter.h - 20, 8);
  ctx.fillStyle = '#1f242d';
  ctx.fill();

  // Spruce kick-board lip immediately framing the ice sheet
  ctx.strokeStyle = '#d4a36a';
  ctx.lineWidth = 4;
  ctx.strokeRect(iceRect.x - 3, iceRect.y - 3, iceRect.w + 6, iceRect.h + 6);

  // Rink-board brass distance markers along top & bottom boards (never overlapping ice!)
  const camX = state.cameraLeftX;
  const boardMarkers = [
    { wx: HACK_ORIGIN.x + 0.6, label: 'DELIVERY HACK' },
    { wx: NEAR_HOG_LINE_X, label: 'NEAR HOG' },
    { wx: 18.0, label: 'MID-SHEET • 16m' },
    { wx: FAR_HOG_LINE_X, label: 'HOG LINE' },
    { wx: 30.85, label: '5-ROCK FREE GUARD ZONE' },
    { wx: FAR_TEE_LINE_X, label: 'TEE • HOUSE' },
    { wx: FAR_BACK_LINE_X, label: 'BACK' },
  ];

  ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const m of boardMarkers) {
    const sx = worldToScreen(m.wx, 0, camX).x;
    if (sx < iceRect.x + 42 || sx > iceRect.x + iceRect.w - 36) continue;
    const w = Math.max(58, ctx.measureText(m.label).width + 18);
    // Top board plaque
    roundRectPath(ctx, sx - w * 0.5, iceRect.y - 26, w, 18, 4);
    ctx.fillStyle = '#2d1c11';
    ctx.fill();
    ctx.strokeStyle = '#a47545';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#f3d5a5';
    ctx.fillText(m.label, sx, iceRect.y - 17);

    // Bottom board matching tick
    ctx.fillStyle = '#a47545';
    ctx.fillRect(sx - 1, iceRect.y + iceRect.h + 5, 2, 6);
  }

  // Bottom walkway club motto plaque
  ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'left';
  ctx.fillText('FJORD & GRANITE CURLING ARENA  •  AILSA GRANITE 19.1 KG  •  45.7M CHAMPIONSHIP PEBBLED SHEET', iceRect.x + 6, iceRect.y + iceRect.h + 19);
  ctx.textAlign = 'right';
  const fgzProtected = state.match.stonesDeliveredInEnd < 5;
  ctx.fillStyle = fgzProtected ? '#fbbf24' : '#94a3b8';
  ctx.fillText(
    fgzProtected
      ? `5-ROCK FREE GUARD RULE: ACTIVE (STONE ${Math.min(5, state.match.stonesDeliveredInEnd + 1)} OF 5)`
      : '5-ROCK FREE GUARD RULE: OPEN FOR TAKEOUTS',
    iceRect.x + iceRect.w - 6,
    iceRect.y + iceRect.h + 19
  );
}

function renderFullSheetMiniStrip(ctx, box, state) {
  roundRectPath(ctx, box.x, box.y, box.w, box.h, 6);
  ctx.fillStyle = '#141c24';
  ctx.fill();
  ctx.strokeStyle = '#6b4c30';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const padL = 112;
  const padR = 18;
  const stripX = box.x + padL;
  const stripW = box.w - padL - padR;
  const stripY = box.y + 5;
  const stripH = box.h - 10;

  ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#d4a36a';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('FULL SHEET 45m', box.x + 12, box.y + box.h * 0.5);

  // Mini ice lane
  ctx.fillStyle = '#dcecf7';
  ctx.fillRect(stripX, stripY, stripW, stripH);

  const mapX = (wx) => stripX + ((wx + 0.8) / (SHEET_BOUNDS.totalLength + 0.8)) * stripW;
  const mapY = (wy) => stripY + stripH * 0.5 + (wy / SHEET_BOUNDS.width) * stripH;

  // Hog lines on mini-map
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(mapX(NEAR_HOG_LINE_X) - 1, stripY, 2, stripH);
  ctx.fillRect(mapX(FAR_HOG_LINE_X) - 1.5, stripY, 3, stripH);

  // Mini house rings at far tee
  const hcx = mapX(FAR_TEE_LINE_X);
  const hcy = stripY + stripH * 0.5;
  ctx.fillStyle = '#1d4ed8';
  ctx.beginPath();
  ctx.arc(hcx, hcy, stripH * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(hcx, hcy, stripH * 0.27, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(hcx, hcy, stripH * 0.14, 0, Math.PI * 2);
  ctx.fill();

  // Mini brush trail
  if (state.brushTrail.length > 1) {
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    state.brushTrail.forEach((n, idx) => {
      const mx = mapX(n.x);
      const my = mapY(n.y);
      if (idx === 0) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    });
    ctx.stroke();
  }

  // Mini stones
  for (const s of state.stones) {
    if (!s.inPlay) continue;
    ctx.fillStyle = TEAMS[s.team].handleColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(mapX(s.x), mapY(s.y), 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Camera viewport bracket
  const span = getVisibleWorldSpanMeters();
  const vx0 = Math.max(stripX, mapX(state.cameraLeftX));
  const vx1 = Math.min(stripX + stripW, mapX(state.cameraLeftX + span));
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2;
  ctx.strokeRect(vx0, stripY - 1, Math.max(12, vx1 - vx0), stripH + 2);
}

export function renderPebbledIceSurface(ctx, cameraLeftX) {
  const { iceRect, pixelsPerMeter } = VIEWPORT_LAYOUT;

  ctx.save();
  ctx.beginPath();
  ctx.rect(iceRect.x, iceRect.y, iceRect.w, iceRect.h);
  ctx.clip();

  // Crisp luminous pebbled ice fill shifted seamlessly with camera
  const pattern = getPebblePattern(ctx);
  const shiftX = -((cameraLeftX * pixelsPerMeter) % 96);
  ctx.save();
  ctx.translate(iceRect.x + shiftX, iceRect.y);
  ctx.fillStyle = pattern;
  ctx.fillRect(-120, 0, iceRect.w + 240, iceRect.h);
  ctx.restore();

  // Subtle rink side-board shadow vignette for depth
  const topShadow = ctx.createLinearGradient(0, iceRect.y, 0, iceRect.y + 24);
  topShadow.addColorStop(0, 'rgba(15, 23, 42, 0.13)');
  topShadow.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = topShadow;
  ctx.fillRect(iceRect.x, iceRect.y, iceRect.w, 24);

  const botShadow = ctx.createLinearGradient(0, iceRect.y + iceRect.h - 24, 0, iceRect.y + iceRect.h);
  botShadow.addColorStop(0, 'rgba(15, 23, 42, 0)');
  botShadow.addColorStop(1, 'rgba(15, 23, 42, 0.13)');
  ctx.fillStyle = botShadow;
  ctx.fillRect(iceRect.x, iceRect.y + iceRect.h - 24, iceRect.w, 24);

  // Under-ice Nordic Curling Club stencil crests (mid-ice and subtle free-guard watermark)
  drawUnderIceClubCrest(ctx, 18.0, 0, cameraLeftX, 1.35);
  drawUnderIceClubCrest(ctx, 29.55, 0, cameraLeftX, 0.78);

  ctx.restore();
}

function drawUnderIceClubCrest(ctx, wx, wy, cameraLeftX, radiusMeters) {
  const pos = worldToScreen(wx, wy, cameraLeftX);
  const r = radiusMeters * VIEWPORT_LAYOUT.pixelsPerMeter;
  const { iceRect } = VIEWPORT_LAYOUT;
  if (pos.x + r < iceRect.x || pos.x - r > iceRect.x + iceRect.w) return;

  ctx.save();
  ctx.globalAlpha = 0.14;
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(pos.x, pos.y, r * 0.82, 0, Math.PI * 2);
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = '#1e3a8a';
  ctx.font = `800 ${Math.round(r * 0.22)}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FJORD & GRANITE', pos.x, pos.y - r * 0.12);
  ctx.font = `700 ${Math.round(r * 0.15)}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillText('NORDIC CURLING CLUB', pos.x, pos.y + r * 0.18);
  ctx.restore();
}

export function renderHouseRingsAndCreases(ctx, cameraLeftX) {
  const { iceRect, pixelsPerMeter } = VIEWPORT_LAYOUT;

  ctx.save();
  ctx.beginPath();
  ctx.rect(iceRect.x, iceRect.y, iceRect.w, iceRect.h);
  ctx.clip();

  const teePos = worldToScreen(TEE_CENTER.x, TEE_CENTER.y, cameraLeftX);
  const nearTeePos = worldToScreen(NEAR_TEE_LINE_X, 0, cameraLeftX);

  // Near house hint if camera is at delivery hack
  if (nearTeePos.x + HOUSE_RING_RADII.twelveFoot * pixelsPerMeter > iceRect.x) {
    drawConcentricHouse(ctx, nearTeePos.x, nearTeePos.y, pixelsPerMeter, 0.45);
  }

  // Primary Far House (12-ft Cobalt, 8-ft White, 4-ft Crimson, 1-ft Button)
  drawConcentricHouse(ctx, teePos.x, teePos.y, pixelsPerMeter, 0.94);

  // Center Line running full length of sheet
  ctx.strokeStyle = 'rgba(30, 58, 138, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(iceRect.x, iceRect.centerY);
  ctx.lineTo(iceRect.x + iceRect.w, iceRect.centerY);
  ctx.stroke();

  // Vertical Curling Creases: Near Tee, Near Hog, Far Hog, Far Tee, Far Back Line
  drawVerticalSheetLine(ctx, NEAR_TEE_LINE_X, cameraLeftX, '#334155', 1.6);
  drawHogLineBand(ctx, NEAR_HOG_LINE_X, cameraLeftX, 'DELIVERY HOG LINE');
  drawHogLineBand(ctx, FAR_HOG_LINE_X, cameraLeftX, 'HOG LINE');
  drawVerticalSheetLine(ctx, FAR_TEE_LINE_X, cameraLeftX, '#1e293b', 2.0);
  drawVerticalSheetLine(ctx, FAR_BACK_LINE_X, cameraLeftX, '#475569', 2.2, [8, 5]);

  // Subtle ice-painted ring labels inside the house rings (12 FT, 8 FT, 4 FT)
  if (teePos.x > iceRect.x && teePos.x < iceRect.x + iceRect.w) {
    ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.fillText('12 FT', teePos.x - 140, teePos.y - 12);
    ctx.fillStyle = 'rgba(30,58,138,0.72)';
    ctx.fillText('8 FT', teePos.x - 86, teePos.y - 12);
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillText('4 FT', teePos.x - 36, teePos.y - 12);
  }

  // Rubber Delivery Hack & Far Hack footholds
  drawHackFootholds(ctx, HACK_ORIGIN.x, cameraLeftX);
  drawHackFootholds(ctx, FAR_HACK_X, cameraLeftX);

  // Padded Nordic Backboard Bumper at x = 37.90m
  const bumperX = worldToScreen(SHEET_BOUNDS.backboardX, 0, cameraLeftX).x;
  if (bumperX <= iceRect.x + iceRect.w + 10) {
    ctx.fillStyle = '#3b2314';
    ctx.fillRect(bumperX, iceRect.y, iceRect.x + iceRect.w - bumperX + 4, iceRect.h);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(bumperX - 3, iceRect.y, 4, iceRect.h);
  }

  ctx.restore();
}

function drawConcentricHouse(ctx, cx, cy, ppm, alpha = 0.94) {
  ctx.save();
  ctx.globalAlpha = alpha;

  const r12 = HOUSE_RING_RADII.twelveFoot * ppm;
  const r8 = HOUSE_RING_RADII.eightFoot * ppm;
  const r4 = HOUSE_RING_RADII.fourFoot * ppm;
  const rBtn = HOUSE_RING_RADII.button * ppm;

  // 12-foot Cobalt Ring
  ctx.fillStyle = '#1d4ed8';
  ctx.beginPath();
  ctx.arc(cx, cy, r12, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#1e3a8a';
  ctx.stroke();

  // 8-foot Crisp White Ring
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(cx, cy, r8, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#94a3b8';
  ctx.stroke();

  // 4-foot Rich Crimson Ring
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(cx, cy, r4, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#991b1b';
  ctx.stroke();

  // 1-foot Button + Golden Pinhole Collar
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, rBtn, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#d97706';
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

function drawHogLineBand(ctx, wx, cameraLeftX, label) {
  const { iceRect } = VIEWPORT_LAYOUT;
  const sx = worldToScreen(wx, 0, cameraLeftX).x;
  if (sx < iceRect.x - 12 || sx > iceRect.x + iceRect.w + 12) return;

  ctx.save();
  ctx.fillStyle = 'rgba(190, 18, 60, 0.85)';
  ctx.fillRect(sx - 4, iceRect.y, 8, iceRect.h);
  ctx.strokeStyle = '#881337';
  ctx.lineWidth = 1;
  ctx.strokeRect(sx - 4, iceRect.y, 8, iceRect.h);

  // Ice-painted vertical hog label near top/bottom edge
  ctx.translate(sx - 11, iceRect.y + 62);
  ctx.rotate(-Math.PI * 0.5);
  ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(136, 19, 55, 0.78)';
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

export function renderSkipTargetBroomAndCurlArc(ctx, state, cameraLeftX) {
  if (state.phase !== 'AIM' || !state.plannedDelivery) return;
  const { iceRect, pixelsPerMeter } = VIEWPORT_LAYOUT;
  const delivery = state.plannedDelivery;

  const unsweptTraj = predictDeliveryTrajectory(delivery, 0.0);
  const sweptTraj = predictDeliveryTrajectory(delivery, 0.9);

  ctx.save();
  ctx.beginPath();
  ctx.rect(iceRect.x, iceRect.y, iceRect.w, iceRect.h);
  ctx.clip();

  // Shaded Sweeping Control Envelope between Unswept Curl Arc and Max-Swept Straightened Arc
  if (unsweptTraj.points.length > 2 && sweptTraj.points.length > 2) {
    ctx.fillStyle = 'rgba(14, 165, 233, 0.14)';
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

  // Straight initial line-of-delivery ray toward Skip's Ice Broom on Tee Line
  const startScr = worldToScreen(delivery.startX, delivery.startY, cameraLeftX);
  const lineBroomScr = worldToScreen(delivery.lineBroomX, delivery.lineBroomY, cameraLeftX);
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 6]);
  ctx.beginPath();
  ctx.moveTo(startScr.x, startScr.y);
  ctx.lineTo(lineBroomScr.x, lineBroomScr.y);
  ctx.stroke();

  // Max-Swept Trajectory Arc (Cyan-Aqua dashed)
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

  // Unswept Natural Curl Trajectory Arc (Warm Gold solid)
  const teamColor = TEAMS[getCurrentThrowingTeam(state.match)].handleColor;
  ctx.strokeStyle = teamColor;
  ctx.lineWidth = 3.8;
  ctx.setLineDash([]);
  ctx.beginPath();
  unsweptTraj.points.forEach((pt, idx) => {
    const sp = worldToScreen(pt.x, pt.y, cameraLeftX);
    if (idx === 0) ctx.moveTo(sp.x, sp.y);
    else ctx.lineTo(sp.x, sp.y);
  });
  ctx.stroke();

  // Swept Landing Ghost Ring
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

  // Primary Target Landing Crosshair & Skip's Target Broom
  const targetScr = worldToScreen(delivery.targetX, delivery.targetY, cameraLeftX);
  const stonePxR = STONE_RADIUS * pixelsPerMeter;

  ctx.fillStyle = 'rgba(245, 158, 11, 0.20)';
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(targetScr.x, targetScr.y, stonePxR + 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Skip's Line-of-Delivery Ice Broom Marker at Tee Line (authentic curling "ice" taken for curl)
  drawSkipBroomMarker(ctx, lineBroomScr.x, lineBroomScr.y, '#f59e0b', 'SKIP ICE LINE');
  drawCrosshairTarget(ctx, targetScr.x, targetScr.y, teamColor);

  // Standing Skip figure behind Back Line calling the shot!
  drawOverheadSkipFigure(ctx, FAR_BACK_LINE_X + 0.36, delivery.targetY * 0.45, getCurrentThrowingTeam(state.match), cameraLeftX);

  // Clean Path Legend Badges on Left Approach Ice (x: 68..258, before Hog Line so zero stone overlap!)
  drawAimEnvelopeInset(ctx, state, delivery);

  ctx.restore();
}

function drawSkipBroomMarker(ctx, x, y, color, label) {
  ctx.save();
  ctx.translate(x, y);
  // Crossed curling broom head on the tee line
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-14, -14);
  ctx.lineTo(10, 10);
  ctx.stroke();

  ctx.strokeStyle = color;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-14, -14);
  ctx.lineTo(10, 10);
  ctx.stroke();

  ctx.save();
  ctx.translate(9, 9);
  ctx.rotate(-0.78);
  roundRectPath(ctx, -11, -4, 22, 8, 2.5);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  if (label) {
    ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
    const tw = ctx.measureText(label).width + 12;
    const by = y > 412 ? 24 : -24;
    roundRectPath(ctx, -tw * 0.5, by - 8, tw, 16, 4);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, by);
  }
  ctx.restore();
}

function drawOverheadSkipFigure(ctx, wx, wy, teamId, cameraLeftX) {
  const pos = worldToScreen(wx, wy, cameraLeftX);
  const team = TEAMS[teamId];
  ctx.save();
  ctx.translate(pos.x, pos.y);
  // Skip holding broom vertically signaling target
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-22, -6);
  ctx.stroke();

  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = team.handleColor;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 9.5, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = team.handleColor;
  ctx.beginPath();
  ctx.arc(-1.5, 0, 5.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCrosshairTarget(ctx, x, y, color) {
  ctx.save();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(x - 11, y);
  ctx.lineTo(x + 11, y);
  ctx.moveTo(x, y - 11);
  ctx.lineTo(x, y + 11);
  ctx.stroke();

  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 11, y);
  ctx.lineTo(x + 11, y);
  ctx.moveTo(x, y - 11);
  ctx.lineTo(x, y + 11);
  ctx.stroke();
  ctx.restore();
}

function drawAimEnvelopeInset(ctx, state, delivery) {
  const { iceRect } = VIEWPORT_LAYOUT;
  const x = iceRect.x + 12;
  const y = iceRect.y + 12;
  const w = 198;
  const h = 114;

  roundRectPath(ctx, x, y, w, h, 8);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.fill();
  ctx.strokeStyle = '#d4a36a';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  const team = TEAMS[getCurrentThrowingTeam(state.match)];
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#fef3c7';
  ctx.fillText('HACK DELIVERY PLAN', x + 12, y + 18);

  // Mini curler & stone in hack preview
  ctx.fillStyle = '#334155';
  ctx.fillRect(x + 14, y + 34, 8, 22);
  ctx.fillStyle = team.handleColor;
  ctx.beginPath();
  ctx.arc(x + 38, y + 45, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Spin arrow
  ctx.font = '700 11.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#fde68a';
  ctx.fillText(
    delivery.turnDir > 0 ? 'IN-TURN (CW ↻)' : 'OUT-TURN (CCW ↺)',
    x + 56,
    y + 39
  );
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`${delivery.zone.label} • ${delivery.speed.toFixed(2)} m/s`, x + 56, y + 55);

  // Arc legend lines
  ctx.strokeStyle = team.handleColor;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(x + 14, y + 78);
  ctx.lineTo(x + 42, y + 78);
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 10.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('UNSWEPT NATURAL CURL', x + 50, y + 78);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.6;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(x + 14, y + 97);
  ctx.lineTo(x + 42, y + 97);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#bae6fd';
  ctx.fillText('MAX SWEPT (+2.1m LINE)', x + 50, y + 97);
}

export function renderBrushMeltTrail(ctx, brushTrail, sweeperState, activeStone, cameraLeftX) {
  const { iceRect } = VIEWPORT_LAYOUT;

  ctx.save();
  ctx.beginPath();
  ctx.rect(iceRect.x, iceRect.y, iceRect.w, iceRect.h);
  ctx.clip();

  if (brushTrail && brushTrail.length >= 2) {
    // 1. Soft frosted-ice melt corridor along the stone's curved path
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.24)';
    ctx.lineWidth = 28;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    brushTrail.forEach((node, idx) => {
      const sp = worldToScreen(node.x, node.y, cameraLeftX);
      if (idx === 0) ctx.moveTo(sp.x, sp.y);
      else ctx.lineTo(sp.x, sp.y);
    });
    ctx.stroke();

    // Inner specular ice-melt runner groove
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    brushTrail.forEach((node, idx) => {
      const sp = worldToScreen(node.x, node.y, cameraLeftX);
      if (idx === 0) ctx.moveTo(sp.x, sp.y);
      else ctx.lineTo(sp.x, sp.y);
    });
    ctx.stroke();

    // 2. Heated Pebble-Melt Sweeping Thermal Glaze & Organic Zig-Zag Brush Bristle Strokes!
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
      if (cur.scrubbing || heat > 0.1) {
        const bandWidth = 18 + heat * 11 * (0.55 + 0.45 * ageFrac);
        ctx.strokeStyle = `rgba(14, 165, 233, ${(0.18 + heat * 0.28) * (0.45 + 0.55 * ageFrac)})`;
        ctx.lineWidth = bandWidth;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();

        // Angled broom-head scrub strokes across the melted pebble film
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        const segLen = Math.hypot(dx, dy) || 1;
        const nx = -dy / segLen;
        const ny = dx / segLen;
        const ux = dx / segLen;
        const uy = dy / segLen;
        const halfSweep = 10 + heat * 6.5;
        const side = i % 2 === 0 ? 1 : -1;

        ctx.strokeStyle =
          i % 3 === 0
            ? `rgba(245, 158, 11, ${0.45 + 0.4 * ageFrac})`
            : `rgba(2, 132, 199, ${0.5 + 0.4 * ageFrac})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(
          p0.x - nx * halfSweep * side - ux * 2.5,
          p0.y - ny * halfSweep * side - uy * 2.5
        );
        ctx.lineTo(
          p1.x + nx * halfSweep * side + ux * 2.5,
          p1.y + ny * halfSweep * side + uy * 2.5
        );
        ctx.stroke();

        // Crisp center granite running-band twin tracks
        ctx.strokeStyle = 'rgba(2, 132, 199, 0.42)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(p0.x + nx * 5, p0.y + ny * 5);
        ctx.lineTo(p1.x + nx * 5, p1.y + ny * 5);
        ctx.moveTo(p0.x - nx * 5, p0.y - ny * 5);
        ctx.lineTo(p1.x - nx * 5, p1.y - ny * 5);
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.30)';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
    }
  }

  // 3. Twin Overhead Nordic Sweepers scrubbing directly ahead of the sliding shooter!
  if (activeStone && activeStone.inPlay && !activeStone.postContact) {
    const speed = Math.hypot(activeStone.vx, activeStone.vy);
    if (speed > 0.08) {
      drawTwinOverheadSweepers(ctx, activeStone, sweeperState, cameraLeftX);
      drawOverheadSkipFigure(ctx, FAR_BACK_LINE_X + 0.34, 0.0, activeStone.team, cameraLeftX);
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
  const scrubAmp = isScrubbing ? 0.15 : 0.02;
  const osc1 = Math.sin(sweeperState.strokePhase) * scrubAmp;
  const osc2 = Math.sin(sweeperState.strokePhase + Math.PI * 0.85) * scrubAmp;

  const teamInfo = TEAMS[stone.team];

  // Sweeper 1 (Lead sweeper on top/left flank of path, broom pad scrubbing right in front of stone)
  const pad1World = {
    x: stone.x + cos * 0.34 + nx * osc1,
    y: stone.y + sin * 0.34 + ny * osc1,
  };
  const body1World = {
    x: stone.x + cos * 0.24 - nx * 0.46,
    y: stone.y + sin * 0.24 - ny * 0.46,
  };

  // Sweeper 2 (Second sweeper on opposite flank, broom pad staggered +0.56m ahead)
  const pad2World = {
    x: stone.x + cos * 0.56 + nx * osc2,
    y: stone.y + sin * 0.56 + ny * osc2,
  };
  const body2World = {
    x: stone.x + cos * 0.48 + nx * 0.46,
    y: stone.y + sin * 0.48 + ny * 0.46,
  };

  drawSingleOverheadSweeper(ctx, body1World, pad1World, heading, teamInfo, isScrubbing, cameraLeftX);
  drawSingleOverheadSweeper(ctx, body2World, pad2World, heading, teamInfo, isScrubbing, cameraLeftX);

  // Live Floating Sweep Telemetry Callout Pill (positioned cleanly behind/above the sweepers, clear of house stones!)
  if (isScrubbing) {
    const stoneScr = worldToScreen(stone.x, stone.y, cameraLeftX);
    const pillW = 248;
    const pillH = 26;
    const placeAbove = stone.y > -1.25;
    const px = Math.max(VIEWPORT_LAYOUT.iceRect.x + 10, Math.min(VIEWPORT_LAYOUT.iceRect.x + VIEWPORT_LAYOUT.iceRect.w - pillW - 10, stoneScr.x - pillW - 22));
    const py = placeAbove ? stoneScr.y - 68 : stoneScr.y + 44;

    roundRectPath(ctx, px, py, pillW, pillH, 6);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.font = '800 11.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#fde68a';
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

  // Broom carbon shaft from curler torso to brush head on ice
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(body.x, body.y);
  ctx.lineTo(pad.x, pad.y);
  ctx.stroke();

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(body.x, body.y);
  ctx.lineTo(pad.x, pad.y);
  ctx.stroke();

  // Brush head pad angled perpendicular to stone travel
  ctx.save();
  ctx.translate(pad.x, pad.y);
  ctx.rotate(heading + Math.PI * 0.5);
  if (isScrubbing) {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.40)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  roundRectPath(ctx, -12, -4, 24, 8, 2.5);
  ctx.fillStyle = isScrubbing ? '#38bdf8' : teamInfo.handleColor;
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();

  // Overhead curler shoulders & wool sweater
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(heading);
  // Shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
  ctx.beginPath();
  ctx.ellipse(2, 3, 10, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  // Shoulders
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = teamInfo.handleColor;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 9.5, 12.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Head / Nordic cap
  ctx.fillStyle = teamInfo.handleColor;
  ctx.beginPath();
  ctx.arc(2, 0, 5.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

export function renderPolishedGraniteStone(ctx, stone, highlightInfo, cameraLeftX) {
  if (!stone.inPlay) return;
  const { iceRect, pixelsPerMeter } = VIEWPORT_LAYOUT;
  const pos = worldToScreen(stone.x, stone.y, cameraLeftX);
  const r = STONE_RADIUS * pixelsPerMeter;

  if (pos.x + r < iceRect.x - 10 || pos.x - r > iceRect.x + iceRect.w + 10) return;

  ctx.save();
  ctx.beginPath();
  ctx.rect(iceRect.x, iceRect.y, iceRect.w, iceRect.h);
  ctx.clip();

  const team = TEAMS[stone.team];

  // Counting / #1 Shot Stone Halo Ring
  if (highlightInfo && highlightInfo.isShotStone) {
    ctx.save();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.8;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, r + 5.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (highlightInfo && highlightInfo.isCounting) {
    ctx.save();
    ctx.strokeStyle = team.handleHighlight;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, r + 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Soft ice contact shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
  ctx.beginPath();
  ctx.arc(pos.x + 2.2, pos.y + 2.8, r, 0, Math.PI * 2);
  ctx.fill();

  // Polished dark Ailsa Granite body
  const granGrad = ctx.createRadialGradient(
    pos.x - r * 0.32,
    pos.y - r * 0.32,
    r * 0.12,
    pos.x,
    pos.y,
    r
  );
  granGrad.addColorStop(0, '#78879b');
  granGrad.addColorStop(0.55, '#3f4c5e');
  granGrad.addColorStop(1, '#1e293b');

  ctx.fillStyle = granGrad;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1.9;
  ctx.strokeStyle = '#0f172a';
  ctx.stroke();

  // Beveled striking band ring
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, r * 0.81, 0, Math.PI * 2);
  ctx.stroke();

  // Vibrant Team Colored Handle Cap (#f59e0b Fjord Gold vs #e11d48 Skerry Crimson)
  const capR = r * 0.60;
  const capGrad = ctx.createRadialGradient(
    pos.x - capR * 0.25,
    pos.y - capR * 0.25,
    1,
    pos.x,
    pos.y,
    capR
  );
  capGrad.addColorStop(0, team.handleHighlight);
  capGrad.addColorStop(0.55, team.handleColor);
  capGrad.addColorStop(1, team.handleDark);

  ctx.fillStyle = capGrad;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, capR, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = '#0f172a';
  ctx.stroke();

  // Rotating Gooseneck Handle Grip showing exact stone spin orientation
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(stone.angle || 0);
  roundRectPath(ctx, -capR * 0.72, -2.5, capR * 1.44, 5, 2.2);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  roundRectPath(ctx, -capR * 0.56, -1.5, capR * 1.12, 3, 1.5);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();
  // Directional handle neck tip on right (+x of local handle)
  ctx.fillStyle = team.handleHighlight;
  ctx.beginPath();
  ctx.arc(capR * 0.45, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

export function renderCollisionEffects(ctx, collisionEffects, stones, cameraLeftX) {
  if (!collisionEffects || collisionEffects.length === 0) return;
  const { iceRect } = VIEWPORT_LAYOUT;

  ctx.save();
  ctx.beginPath();
  ctx.rect(iceRect.x, iceRect.y, iceRect.w, iceRect.h);
  ctx.clip();

  for (const fx of collisionEffects) {
    const progress = Math.min(1, fx.age / fx.maxAge);
    const alpha = 1 - progress;
    const sp = worldToScreen(fx.x, fx.y, cameraLeftX);

    // Expanding granite acoustic shock rings
    const ringR = 14 + progress * 46;
    ctx.strokeStyle = `rgba(251, 191, 36, ${alpha * 0.92})`;
    ctx.lineWidth = 3.2 * (1 - progress * 0.5);
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.85})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, ringR * 0.62, 0, Math.PI * 2);
    ctx.stroke();

    // Radial ice-dust sparks
    for (let k = 0; k < 8; k++) {
      const ang = (k / 8) * Math.PI * 2 + 0.3;
      const r0 = 8 + progress * 18;
      const r1 = 16 + progress * 34;
      ctx.strokeStyle = `rgba(254, 240, 138, ${alpha * 0.9})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sp.x + Math.cos(ang) * r0, sp.y + Math.sin(ang) * r0);
      ctx.lineTo(sp.x + Math.cos(ang) * r1, sp.y + Math.sin(ang) * r1);
      ctx.stroke();
    }

    // Post-impact velocity deflection vectors for dramatic takeout readability
    if (fx.showVectors) {
      for (const s of stones) {
        if (!s.inPlay) continue;
        const speed = Math.hypot(s.vx, s.vy);
        if (speed < 0.25) continue;
        const sPos = worldToScreen(s.x, s.y, cameraLeftX);
        const ux = s.vx / speed;
        const uy = s.vy / speed;
        const vecLen = Math.min(82, 26 + speed * 24);
        const ex = sPos.x + ux * vecLen;
        const ey = sPos.y + uy * vecLen;

        const col = TEAMS[s.team].handleColor;
        ctx.strokeStyle = col;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(sPos.x + ux * 16, sPos.y + uy * 16);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        // Arrowhead
        const headAng = Math.atan2(uy, ux);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - Math.cos(headAng - 0.45) * 10, ey - Math.sin(headAng - 0.45) * 10);
        ctx.lineTo(ex - Math.cos(headAng + 0.45) * 10, ey - Math.sin(headAng + 0.45) * 10);
        ctx.closePath();
        ctx.fill();
      }

      // Impact telemetry pill placed cleanly above/left of impact
      const badgeW = 226;
      const badgeH = 26;
      const bx = Math.max(iceRect.x + 12, sp.x - badgeW - 36);
      const by = Math.max(iceRect.y + 12, sp.y - 78);
      roundRectPath(ctx, bx, by, badgeW, badgeH, 6);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.font = '800 11.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#fde68a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`DOUBLE TAKEOUT • ${fx.impactSpeed.toFixed(2)} m/s IMPACT`, bx + badgeW * 0.5, by + badgeH * 0.5);
    }
  }

  ctx.restore();
}

export function renderBaseballEndScoreboard(ctx, state) {
  const { scoreboard } = VIEWPORT_LAYOUT;
  const match = state.match;

  // Timber header beam
  const topGrad = ctx.createLinearGradient(0, 0, 0, scoreboard.h);
  topGrad.addColorStop(0, '#24160e');
  topGrad.addColorStop(0.5, '#311e13');
  topGrad.addColorStop(1, '#1c110a');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, scoreboard.w, scoreboard.h);

  // Brass bottom moulding bar
  ctx.fillStyle = '#b9854d';
  ctx.fillRect(0, scoreboard.h - 2.5, scoreboard.w, 2.5);

  // 1. Left Nordic Club Crest & Quick Format Toggles (x: 18..260)
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '900 19px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#fef3c7';
  ctx.fillText('FJORD & GRANITE', 22, 24);

  ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#d4a36a';
  ctx.fillText('NORDIC CURLING CLUB • EST. 1924', 22, 45);

  drawHeaderButton(
    ctx,
    HUD_HIT_BOXES.topFormatBtn,
    `${match.totalEnds}-END MATCH [F]`,
    false
  );
  drawHeaderButton(
    ctx,
    HUD_HIT_BOXES.topModeBtn,
    match.vsAi ? 'VS SKIP AI [P]' : '2P CLUB [P]',
    !match.vsAi
  );

  // 2. Center Sport-Authentic Clubhouse Baseball Scoreboard (x: 268..998, y: 6..94)
  const sbX = 268;
  const sbY = 6;
  const sbW = 730;
  const sbH = 88;

  roundRectPath(ctx, sbX, sbY, sbW, sbH, 8);
  ctx.fillStyle = '#101720';
  ctx.fill();
  ctx.strokeStyle = '#9a6e3e';
  ctx.lineWidth = 2;
  ctx.stroke();

  const endsToShow = Math.max(8, match.totalEnds);
  const colTeamX = sbX + 10;
  const colHammerX = sbX + 114;
  const endsStartX = sbX + 150;
  const endColW = Math.floor(304 / endsToShow);
  const colTotalX = endsStartX + endsToShow * endColW + 6;
  const colPipsX = colTotalX + 68;

  // Header row (y = 19)
  ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'left';
  ctx.fillText('CLUB TEAM', colTeamX + 4, sbY + 14);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fbbf24';
  ctx.fillText('H', colHammerX + 16, sbY + 14);

  for (let e = 0; e < endsToShow; e++) {
    const cx = endsStartX + e * endColW + endColW * 0.5;
    const isCur = !match.matchComplete && match.currentEnd === e + 1;
    if (isCur) {
      roundRectPath(ctx, endsStartX + e * endColW + 2, sbY + 4, endColW - 4, sbH - 8, 5);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.fillStyle = isCur ? '#fde68a' : '#94a3b8';
    ctx.fillText(String(e + 1), cx, sbY + 14);
  }

  ctx.fillStyle = '#fef3c7';
  ctx.fillText('SCORE', colTotalX + 30, sbY + 14);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('STONES REMAINING', colPipsX + 4, sbY + 14);

  // Horizontal divider
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(sbX + 8, sbY + 25);
  ctx.lineTo(sbX + sbW - 8, sbY + 25);
  ctx.stroke();

  const throwingTeam = getCurrentThrowingTeam(match);
  const rows = [
    { team: TEAMS.FJORD, y: sbY + 42 },
    { team: TEAMS.SKERRY, y: sbY + 71 },
  ];

  rows.forEach(({ team, y }) => {
    const isThrowing = !match.matchComplete && state.phase !== 'END_SUMMARY' && throwingTeam === team.id;
    if (isThrowing) {
      roundRectPath(ctx, colTeamX, y - 12, 102, 24, 5);
      ctx.fillStyle = team.badgeBg;
      ctx.fill();
      ctx.strokeStyle = team.handleColor;
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }

    // Stone badge dot
    ctx.fillStyle = team.handleColor;
    ctx.beginPath();
    ctx.arc(colTeamX + 13, y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.font = '800 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'left';
    ctx.fillText(team.name, colTeamX + 26, y + 1);

    // Hammer Icon for the team holding last-stone advantage
    if (match.hammerTeam === team.id) {
      drawHammerIcon(ctx, colHammerX + 16, y, 0.92, '#fbbf24');
    }

    // End-by-End Scores
    ctx.textAlign = 'center';
    ctx.font = '800 15.5px "Segoe UI", system-ui, sans-serif';
    for (let e = 0; e < endsToShow; e++) {
      const cx = endsStartX + e * endColW + endColW * 0.5;
      const val = e < match.endScores[team.id].length ? match.endScores[team.id][e] : null;
      if (val !== null && val !== undefined) {
        ctx.fillStyle = val > 0 ? team.handleHighlight : '#64748b';
        ctx.fillText(String(val), cx, y + 1);
      } else if (!match.matchComplete && match.currentEnd === e + 1) {
        ctx.fillStyle = '#fbbf24';
        ctx.fillText('•', cx, y + 1);
      } else {
        ctx.fillStyle = '#334155';
        ctx.fillText('–', cx, y + 1);
      }
    }

    // Total Score Box
    roundRectPath(ctx, colTotalX + 4, y - 12, 52, 24, 5);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    ctx.font = '900 18px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = team.handleHighlight;
    ctx.fillText(String(match.totals[team.id]), colTotalX + 30, y + 1);

    // Remaining Stone Pips (8 pips)
    const rem = state.phase === 'END_SUMMARY' ? 0 : getRemainingStonesForTeam(match, team.id);
    const totalPips = match.stonesPerTeam;
    const pipSpacing = totalPips <= 4 ? 24 : 19;
    for (let p = 0; p < totalPips; p++) {
      const px = colPipsX + 12 + p * pipSpacing;
      const isLeft = p < rem;
      ctx.beginPath();
      ctx.arc(px, y, 6.2, 0, Math.PI * 2);
      if (isLeft) {
        ctx.fillStyle = team.handleColor;
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(px - 3, y - 0.9, 6, 1.8);
      } else {
        ctx.fillStyle = 'rgba(51, 65, 85, 0.35)';
        ctx.fill();
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  });

  // 3. Right End, Hammer & Stone Status Box (x: 1008..1264, y: 6..94)
  const rbX = 1008;
  const rbY = 6;
  const rbW = 256;
  const rbH = 88;
  roundRectPath(ctx, rbX, rbY, rbW, rbH, 8);
  ctx.fillStyle = '#18110c';
  ctx.fill();
  ctx.strokeStyle = '#9a6e3e';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = '900 20px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#fef3c7';
  const endHeading = match.matchComplete
    ? 'FINAL SCORE'
    : `END ${match.currentEnd} OF ${match.totalEnds}`;
  ctx.fillText(endHeading, rbX + 14, rbY + 22);

  // Hammer status pill
  roundRectPath(ctx, rbX + 14, rbY + 36, 146, 22, 5);
  ctx.fillStyle = TEAMS[match.hammerTeam].handleColor;
  ctx.fill();
  ctx.font = '900 11.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#111827';
  ctx.fillText(`HAMMER: ${match.hammerTeam}`, rbX + 23, rbY + 47);

  // Stone counter + audio/help buttons
  const stoneNum = Math.min(match.totalStonesPerEnd, match.stonesDeliveredInEnd + 1);
  ctx.font = '700 12.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(
    state.phase === 'END_SUMMARY'
      ? 'HOUSE MEASURED'
      : `STONE ${stoneNum} / ${match.totalStonesPerEnd}`,
    rbX + 14,
    rbY + 74
  );

  drawHeaderButton(
    ctx,
    HUD_HIT_BOXES.topSoundBtn,
    state.audio.muted ? 'MUTE' : 'SND',
    !state.audio.muted
  );
  drawHeaderButton(ctx, HUD_HIT_BOXES.topHelpBtn, '? [H]', state.helpOpen);
}

function drawHeaderButton(ctx, box, text, highlighted) {
  roundRectPath(ctx, box.x, box.y, box.w, box.h, 5);
  ctx.fillStyle = highlighted ? '#452b14' : '#231710';
  ctx.fill();
  ctx.strokeStyle = highlighted ? '#f59e0b' : '#855f37';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  ctx.font = '800 10.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = highlighted ? '#fde68a' : '#e2e8f0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, box.x + box.w * 0.5, box.y + box.h * 0.5 + 0.5);
}

export function renderCaliperEndMeasureOverlay(ctx, state, cameraLeftX) {
  if (state.phase !== 'END_SUMMARY' && state.phase !== 'MATCH_OVER') return;
  const { iceRect, pixelsPerMeter } = VIEWPORT_LAYOUT;
  const summary = state.match.lastEndSummary;
  if (!summary) return;

  const measure = summary.measure;
  const teeScr = worldToScreen(TEE_CENTER.x, TEE_CENTER.y, cameraLeftX);

  ctx.save();
  ctx.beginPath();
  ctx.rect(iceRect.x, iceRect.y, iceRect.w, iceRect.h);
  ctx.clip();

  // Opponent Cutoff Radius Circle (shows exact threshold counting stones beat!)
  if (measure.points > 0 && measure.cutoffRadius < HOUSE_RING_RADII.twelveFoot + 0.2) {
    ctx.strokeStyle = 'rgba(225, 29, 72, 0.82)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(teeScr.x, teeScr.y, measure.cutoffRadius * pixelsPerMeter, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Radial Brass Caliper Measurement Lines from Tee Pinhole to Counting Stones & Closest Opponent Stone
  const inspectList = measure.rankedHouseStones.slice(0, Math.max(3, measure.points + 1));
  inspectList.forEach((item, idx) => {
    const sp = worldToScreen(item.stone.x, item.stone.y, cameraLeftX);
    const isCounting = measure.countingStoneIds.includes(item.id);
    const color = isCounting ? '#fbbf24' : '#fda4af';

    ctx.strokeStyle = color;
    ctx.lineWidth = isCounting ? 2.8 : 1.8;
    ctx.setLineDash(isCounting ? [] : [4, 4]);
    ctx.beginPath();
    ctx.moveTo(teeScr.x, teeScr.y);
    ctx.lineTo(sp.x, sp.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Caliper distance tag offset cleanly along radial vector
    const ang = Math.atan2(sp.y - teeScr.y, sp.x - teeScr.x);
    const labelDist = Math.max(38, item.dist * pixelsPerMeter + 28);
    const lx = teeScr.x + Math.cos(ang) * labelDist;
    const ly = teeScr.y + Math.sin(ang) * labelDist;

    const tagText = isCounting
      ? `#${idx + 1} ${item.team} (${(item.edgeDist * 100).toFixed(0)} cm)`
      : `CUTOFF (${(item.edgeDist * 100).toFixed(0)} cm)`;
    ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
    const tw = ctx.measureText(tagText).width + 14;
    roundRectPath(ctx, lx - tw * 0.5, ly - 10, tw, 20, 5);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = isCounting ? '#fde68a' : '#fecdd3';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tagText, lx, ly);
  });

  // Left-side Official Clubhouse End Summary Plaque (x: 74..524 — leaves the entire House & Calipers 100% visible!)
  const cardX = iceRect.x + 20;
  const cardY = iceRect.y + 128;
  const cardW = 430;
  const cardH = 186;

  roundRectPath(ctx, cardX, cardY, cardW, cardH, 10);
  ctx.fillStyle = 'rgba(17, 24, 39, 0.94)';
  ctx.fill();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '800 12.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#d4a36a';
  ctx.fillText(
    state.phase === 'MATCH_OVER'
      ? 'FJORD & GRANITE CHAMPIONSHIP FINAL'
      : `END ${summary.completedEnd} OFFICIAL CALIPER MEASURE`,
    cardX + 20,
    cardY + 28
  );

  let headline = 'BLANK END — NO SCORE';
  let headlineColor = '#e2e8f0';
  if (summary.points > 0) {
    headline = `${summary.scoringTeam} SCORES +${summary.points} ${summary.points === 1 ? 'POINT' : 'POINTS'}!`;
    headlineColor = TEAMS[summary.scoringTeam].handleHighlight;
  }
  ctx.font = '900 24px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = headlineColor;
  ctx.fillText(headline, cardX + 20, cardY + 64);

  ctx.font = '700 14.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(
    `MATCH SCORE:  FJORD ${state.match.totals.FJORD}  —  ${state.match.totals.SKERRY} SKERRY`,
    cardX + 20,
    cardY + 102
  );

  ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#fbbf24';
  if (state.phase === 'MATCH_OVER') {
    const champ = state.match.winnerTeam;
    ctx.fillText(`CLUB CHAMPION: TEAM ${champ}!`, cardX + 20, cardY + 130);
  } else {
    const hammerMsg =
      summary.points === 0
        ? `BLANK END RULE: ${summary.nextHammer} RETAINS HAMMER FOR END ${state.match.currentEnd + 1}`
        : `LAST-STONE HAMMER TRANSFERS TO ${summary.nextHammer} FOR END ${state.match.currentEnd + 1}`;
    ctx.fillText(hammerMsg, cardX + 20, cardY + 130);
  }

  roundRectPath(ctx, cardX + 20, cardY + 148, cardW - 40, 28, 6);
  ctx.fillStyle = '#f59e0b';
  ctx.fill();
  ctx.font = '900 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#111827';
  ctx.textAlign = 'center';
  ctx.fillText(
    state.phase === 'MATCH_OVER'
      ? 'CLICK OR PRESS [SPACE] FOR NEW CHAMPIONSHIP MATCH'
      : `CLICK OR PRESS [SPACE] TO BEGIN END ${state.match.currentEnd + 1}`,
    cardX + cardW * 0.5,
    cardY + 162
  );

  ctx.restore();
}

export function renderTacticalBottomHud(ctx, state) {
  const controls = state.controls;
  const delivery = state.plannedDelivery;
  const throwingTeam = getCurrentThrowingTeam(state.match);
  const team = TEAMS[throwingTeam];

  // Panel 1: Handle Rotation & Tactical Call (x: 20..418, y: 684..788)
  drawHudCard(ctx, 20, 684, 398, 104);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '800 11.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#d4a36a';
  ctx.fillText('CURL TURN [Q / E]', 34, 701);

  ctx.textAlign = 'right';
  ctx.fillStyle = team.handleHighlight;
  ctx.fillText(state.currentCallLabel || 'TACTICAL DRAW', 404, 701);

  drawTurnToggleButton(
    ctx,
    HUD_HIT_BOXES.inTurnBtn,
    'IN-TURN (CW ↻)',
    'CURLS DOWN / RIGHT',
    controls.turnDir > 0
  );
  drawTurnToggleButton(
    ctx,
    HUD_HIT_BOXES.outTurnBtn,
    'OUT-TURN (CCW ↺)',
    'CURLS UP / LEFT',
    controls.turnDir < 0
  );

  // Panel 2: Delivery Weight Gauge & Sweeping Thermal Meter (x: 432..878, y: 684..788)
  drawHudCard(ctx, 432, 684, 446, 104);
  ctx.textAlign = 'left';
  ctx.font = '800 11.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#d4a36a';
  ctx.fillText(
    state.phase === 'SLIDING' ? 'SWEEP FILM & GLIDE' : 'WEIGHT & SPLIT',
    454,
    701
  );

  const activeShooter = state.stones.find((s) => s.inPlay && s.isDeliveredShooter);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f8fafc';
  if (state.phase === 'SLIDING' && activeShooter) {
    const curSpd = Math.hypot(activeShooter.vx, activeShooter.vy);
    const heatPct = Math.round(state.sweeper.thermalFilm * 100);
    ctx.fillText(`SPEED ${curSpd.toFixed(2)} m/s  •  SWEEP HEAT ${heatPct}%`, 862, 701);
  } else if (delivery) {
    ctx.fillText(
      `${delivery.zone.label}  •  ${delivery.speed.toFixed(2)} m/s (${delivery.hogToHogSplitSec}s SPLIT)`,
      862,
      701
    );
  }

  // Zoned Weight Bar / Active Sweep Thermal Gauge (x: 454, y: 724, w: 408, h: 30)
  const wb = HUD_HIT_BOXES.weightBar;
  roundRectPath(ctx, wb.x, wb.y, wb.w, wb.h, 6);
  ctx.fillStyle = '#0b1118';
  ctx.fill();

  if (state.phase === 'SLIDING') {
    // Dedicated clean Sweep Thermal Bar during stone slide (zero underlying zone-label clash!)
    const fillW = wb.w * Math.min(1, state.sweeper.thermalFilm);
    if (fillW > 2) {
      const sweepGrad = ctx.createLinearGradient(wb.x, 0, wb.x + wb.w, 0);
      sweepGrad.addColorStop(0, '#0284c7');
      sweepGrad.addColorStop(0.65, '#0ea5e9');
      sweepGrad.addColorStop(1, '#f59e0b');
      roundRectPath(ctx, wb.x, wb.y, fillW, wb.h, 6);
      ctx.fillStyle = sweepGrad;
      ctx.fill();
    }
    ctx.font = '900 11.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(
      state.sweeper.thermalFilm > 0.15
        ? `BRUSH FILM ACTIVE: +${Math.max(0.4, state.sweeper.totalCarryGainMeters).toFixed(1)}m CARRY  •  -${Math.max(12, state.sweeper.curlReductionPct)}% CURL`
        : 'GLIDING UNSWEPT — HOLD [SPACE] OR MOUSE TO SWEEP!',
      wb.x + wb.w * 0.5,
      wb.y + wb.h * 0.5 + 0.5
    );
  } else {
    const segments = [
      { label: 'GUARD', frac: 0.18, color: '#0369a1' },
      { label: 'DRAW / TEE', frac: 0.24, color: '#15803d' },
      { label: 'CONTROL', frac: 0.26, color: '#b45309' },
      { label: 'TAKEOUT', frac: 0.32, color: '#be123c' },
    ];

    let accX = wb.x;
    segments.forEach((seg) => {
      const sw = wb.w * seg.frac;
      ctx.fillStyle = seg.color;
      ctx.globalAlpha = 0.76;
      ctx.fillRect(accX + 1, wb.y + 2, sw - 2, wb.h - 4);
      ctx.globalAlpha = 1;
      ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.textAlign = 'center';
      ctx.fillText(seg.label, accX + sw * 0.5, wb.y + wb.h * 0.5 + 0.5);
      accX += sw;
    });

    if (delivery) {
      const targetMarkerX = wb.x + delivery.weight01 * wb.w;
      ctx.fillStyle = '#fde047';
      ctx.fillRect(targetMarkerX - 3, wb.y - 4, 6, wb.h + 8);

      if (controls.charging) {
        const chargeX = wb.x + controls.chargeWeight01 * wb.w;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.fillRect(chargeX - 4, wb.y - 6, 8, wb.h + 12);
        ctx.strokeRect(chargeX - 4, wb.y - 6, 8, wb.h + 12);
      }
    }
  }

  ctx.strokeStyle = '#9a6e3e';
  ctx.lineWidth = 1.6;
  roundRectPath(ctx, wb.x, wb.y, wb.w, wb.h, 6);
  ctx.stroke();

  // Preset pills [1]..[4]
  HUD_HIT_BOXES.zoneButtons.forEach((zb, idx) => {
    const active = controls.weightPresetId === zb.id && state.phase === 'AIM';
    roundRectPath(ctx, zb.x, zb.y, zb.w, zb.h, 4);
    ctx.fillStyle = active ? '#452b14' : '#18222f';
    ctx.fill();
    ctx.strokeStyle = active ? '#f59e0b' : '#475569';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = active ? '#fde68a' : '#cbd5e1';
    ctx.textAlign = 'center';
    ctx.fillText(`[${idx + 1}] ${zb.id}`, zb.x + zb.w * 0.5, zb.y + zb.h * 0.5 + 0.5);
  });

  // Panel 3: Primary Action Button & Controls Legend (x: 892..1260, y: 684..788)
  drawHudCard(ctx, 892, 684, 368, 104);
  const ab = HUD_HIT_BOXES.primaryActionBtn;

  let btnLabel = 'HOLD [SPACE] / CLICK TO DELIVER';
  let btnBg = '#d97706';
  let btnFg = '#111827';

  if (state.phase === 'SLIDING') {
    if (state.isHumanTurn) {
      const sweepingNow = state.sweeper.active || state.sweeper.thermalFilm > 0.2;
      btnLabel = sweepingNow ? 'SWEEPING HARD! (RELEASE TO CURL)' : 'HOLD [SPACE] / MOUSE TO SWEEP!';
      btnBg = sweepingNow ? '#0284c7' : '#0369a1';
      btnFg = '#f8fafc';
    } else {
      btnLabel = 'SKERRY SKIP DELIVERING... [N: FAST]';
      btnBg = '#881337';
      btnFg = '#fecdd3';
    }
  } else if (state.phase === 'AI_THINKING') {
    btnLabel = `SKERRY SKIP CALLING: ${state.currentCallLabel}`;
    btnBg = '#881337';
    btnFg = '#fecdd3';
  } else if (state.phase === 'END_SUMMARY' || state.phase === 'MATCH_OVER') {
    btnLabel = state.phase === 'MATCH_OVER' ? 'NEW MATCH [SPACE]' : 'START NEXT END [SPACE]';
    btnBg = '#15803d';
    btnFg = '#f8fafc';
  } else if (controls.charging) {
    btnLabel = 'RELEASE [SPACE] / MOUSE AT GOLD NOTCH!';
    btnBg = '#f59e0b';
    btnFg = '#111827';
  }

  roundRectPath(ctx, ab.x, ab.y, ab.w, ab.h, 8);
  ctx.fillStyle = btnBg;
  ctx.fill();
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.font = '900 14.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = btnFg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(btnLabel, ab.x + ab.w * 0.5, ab.y + ab.h * 0.5);

  ctx.font = '700 10.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(
    'Mouse/WASD: Broom • Q/E: Turn • Enter: Exact Shot • R: Reset',
    892 + 184,
    770
  );

  // Rule violation / tactical referee toast banner if active
  if (state.bannerTimer > 0 && state.bannerText) {
    const bw = 540;
    const bh = 34;
    const bx = (VIEWPORT_LAYOUT.logicalWidth - bw) * 0.5;
    const by = VIEWPORT_LAYOUT.iceRect.y + 12;
    roundRectPath(ctx, bx, by, bw, bh, 8);
    ctx.fillStyle = 'rgba(127, 29, 29, 0.94)';
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '900 13.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#fef3c7';
    ctx.textAlign = 'center';
    ctx.fillText(state.bannerText, bx + bw * 0.5, by + bh * 0.5 + 0.5);
  }

  if (state.helpOpen) {
    renderRulesAndControlsModal(ctx);
  }
}

function drawHudCard(ctx, x, y, w, h) {
  roundRectPath(ctx, x, y, w, h, 10);
  ctx.fillStyle = '#121922';
  ctx.fill();
  ctx.strokeStyle = '#8c6239';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawTurnToggleButton(ctx, box, title, sub, active) {
  roundRectPath(ctx, box.x, box.y, box.w, box.h, 7);
  ctx.fillStyle = active ? '#42280e' : '#1a2430';
  ctx.fill();
  ctx.strokeStyle = active ? '#f59e0b' : '#475569';
  ctx.lineWidth = active ? 2.2 : 1.2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = active ? '#fde68a' : '#e2e8f0';
  ctx.fillText(title, box.x + box.w * 0.5, box.y + 20);

  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = active ? '#fbbf24' : '#94a3b8';
  ctx.fillText(sub, box.x + box.w * 0.5, box.y + 40);
}

function renderRulesAndControlsModal(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 15, 22, 0.78)';
  ctx.fillRect(0, 0, 1280, 800);

  const mw = 740;
  const mh = 430;
  const mx = (1280 - mw) * 0.5;
  const my = (800 - mh) * 0.5;

  roundRectPath(ctx, mx, my, mw, mh, 14);
  ctx.fillStyle = '#17202b';
  ctx.fill();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '900 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#fef3c7';
  ctx.fillText('FJORD & GRANITE — CURLING RULES & TACTICAL CONTROLS', mx + 28, my + 38);

  const lines = [
    '• AIMING & CURL: Move mouse on the ice (or WASD / Arrows) to place the target.',
    '  Press [Q / E] or Right-Click to flip IN-TURN (CW curls down) vs OUT-TURN (CCW curls up).',
    '• WEIGHT & DELIVERY: Hold & release [SPACE] or Left-Click near the Gold Notch on the weight bar,',
    '  press [1..4] to select Guard / Draw / Control / Takeout weight, or press [ENTER] for exact weight.',
    '• SWEEPING PHYSICS: Hold [SPACE / W / Left-Click] or scrub the mouse rapidly while sliding!',
    '  Warming the ice pebble film carries the stone +2.1m farther and keeps the curl ~30% straighter.',
    '• 5-ROCK FREE GUARD ZONE: Opponent guards between the Hog Line and Tee Line (outside the 12-ft house)',
    '  cannot be removed during the first 5 stones of an end — draw around them!',
    '• SCORING & HAMMER: Closest team to the button scores 1 pt per stone inside opponent\'s closest.',
    '  Scoring transfers the Hammer (last-stone advantage); a 0-0 Blank End retains the Hammer!',
  ];

  ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillStyle = line.startsWith('•') ? '#fde68a' : '#cbd5e1';
    ctx.fillText(line, mx + 28, my + 84 + i * 29);
  });

  roundRectPath(ctx, mx + 220, my + mh - 52, 300, 34, 8);
  ctx.fillStyle = '#f59e0b';
  ctx.fill();
  ctx.font = '900 13.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#111827';
  ctx.textAlign = 'center';
  ctx.fillText('CLICK OR PRESS [SPACE / H] TO RESUME', mx + mw * 0.5, my + mh - 35);

  ctx.restore();
}

export function renderCompleteCurlingFrame(ctx, state) {
  renderNordicTimberRink(ctx, state);
  renderPebbledIceSurface(ctx, state.cameraLeftX);
  renderHouseRingsAndCreases(ctx, state.cameraLeftX);

  renderSkipTargetBroomAndCurlArc(ctx, state, state.cameraLeftX);

  const activeShooter = state.stones.find((s) => s.inPlay && s.isDeliveredShooter) || null;
  renderBrushMeltTrail(ctx, state.brushTrail, state.sweeper, activeShooter, state.cameraLeftX);

  const houseEval = evaluateHouseCountingStones(state.stones);
  const shotStoneId = houseEval.countingStoneIds.length > 0 ? houseEval.countingStoneIds[0] : null;
  const countingSet = new Set(houseEval.countingStoneIds);

  for (const stone of state.stones) {
    renderPolishedGraniteStone(
      ctx,
      stone,
      {
        isShotStone: stone.id === shotStoneId,
        isCounting: countingSet.has(stone.id),
      },
      state.cameraLeftX
    );
  }

  renderCollisionEffects(ctx, state.collisionEffects, state.stones, state.cameraLeftX);
  renderCaliperEndMeasureOverlay(ctx, state, state.cameraLeftX);
  renderBaseballEndScoreboard(ctx, state);
  renderTacticalBottomHud(ctx, state);
}
