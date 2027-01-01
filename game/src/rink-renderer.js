// Handcrafted Nordic Timber Curling Hall, sub-ice rings, melted glaze wake, planted sweepers, and split hack-to-house view.

import { sampleGlazedIce } from './sweep-ice.js';

export function drawNordicTimberHall(ctx, state) {
  const { sheet } = state, rink = sheet.rinks[state.activeRinkIndex];
  const { width, height, header, rinkDeck, iceRect } = sheet.layout;
  const g = ctx.createLinearGradient(0, 0, 0, height);
  g.addColorStop(0, rink.timberMid); g.addColorStop(0.16, rink.timberDark); g.addColorStop(0.5, '#2b1b10'); g.addColorStop(0.86, rink.timberDark); g.addColorStop(1, '#23150c');
  ctx.fillStyle = g; ctx.fillRect(0, 0, width, height);

  for (let py = 0; py < header.h; py += 26) {
    ctx.fillStyle = py % 52 === 0 ? rink.timberLight : rink.timberMid; ctx.fillRect(0, py, width, 24);
    ctx.fillStyle = 'rgba(42, 24, 12, 0.36)'; ctx.fillRect(0, py + 24, width, 2);
  }
  ctx.fillStyle = 'rgba(58, 34, 16, 0.32)';
  for (const [kx, ky] of [[84, 38], [162, 88], [1118, 42], [1210, 92]]) { ctx.beginPath(); ctx.ellipse(kx, ky, 14, 5, 0.15, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#3b2414'; ctx.fillRect(0, header.h - 4, width, 4);
  if (state.hackSplitView) { drawSplitHackAndFreezeView(ctx, state); return; }

  drawPlankedTimberBox(ctx, rinkDeck.x, rinkDeck.y, rinkDeck.w, rinkDeck.h, 12, rink);
  ctx.fillStyle = '#2d1c11'; sheet.roundRect(ctx, iceRect.x - 8, iceRect.y - 8, iceRect.w + 16, iceRect.h + 16, 4); ctx.fill();
  ctx.fillStyle = rink.bumper; ctx.fillRect(rinkDeck.x + 8, iceRect.y, 16, iceRect.h); ctx.fillRect(iceRect.x + iceRect.w + 6, iceRect.y, 16, iceRect.h);
  drawApronSpareStones(ctx, iceRect.x + 16, rinkDeck.y + 15, state);

  ctx.font = '700 11px Georgia, "Segoe UI", serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const [wx, label] of [[sheet.farHogX, 'HOG LINE'], [30.55, '5-ROCK FREE GUARD ZONE'], [sheet.teeX, 'TEE LINE · HOUSE'], [sheet.backLineX, 'BACK LINE']]) {
    const sx = sheet.toScreen(wx, 0, state.cameraLeftX).x;
    if (sx < iceRect.x + 58 || sx > iceRect.x + iceRect.w - 42) continue;
    const pw = ctx.measureText(label).width + 20;
    sheet.roundRect(ctx, sx - pw * 0.5, rinkDeck.y + 5, pw, 19, 4);
    ctx.fillStyle = '#382213'; ctx.fill(); ctx.strokeStyle = '#c89656'; ctx.lineWidth = 1.1; ctx.stroke();
    ctx.fillStyle = '#f4efe2'; ctx.fillText(label, sx, rinkDeck.y + 14.5);
  }
  ctx.font = '700 11px "Segoe UI", system-ui, sans-serif'; ctx.fillStyle = '#f4efe2'; ctx.textAlign = 'left';
  ctx.fillText(`${rink.name.toUpperCase()} (${rink.iceTempC.toFixed(1)}°C)  ·  AILSA GRANITE 19.1 KG`, iceRect.x + 4, iceRect.y + iceRect.h + 17);
  ctx.textAlign = 'right';
  const fgzLive = state.match.stonesDeliveredInEnd < 5;
  ctx.fillStyle = fgzLive ? '#fde047' : '#e7dcc8';
  ctx.fillText(fgzLive ? `5-ROCK FREE GUARD ZONE PROTECTED (STONE ${state.match.stonesDeliveredInEnd + 1}/5)` : 'FREE GUARD ZONE OPEN FOR TAKEOUTS', iceRect.x + iceRect.w - 4, iceRect.y + iceRect.h + 17);
}

export function drawPebbledIceSheet(ctx, state, customPane = null, camOverride = null) {
  const { sheet } = state, rink = sheet.rinks[state.activeRinkIndex];
  const pane = customPane || sheet.layout.iceRect, camX = camOverride !== null ? camOverride : state.cameraLeftX, ppm = pane.h / sheet.width;
  ctx.save(); ctx.beginPath(); ctx.rect(pane.x, pane.y, pane.w, pane.h); ctx.clip();
  ctx.save(); ctx.translate(pane.x - ((camX * ppm) % 96), pane.y); ctx.fillStyle = getPebblePattern(ctx, rink); ctx.fillRect(-120, 0, pane.w + 240, pane.h); ctx.restore();
  drawPersistentGlazeTracks(ctx, state, camX, customPane);

  const crest = sheet.toScreen(30.45, 0, camX, customPane);
  if (crest.x > pane.x - 90 && crest.x < pane.x + pane.w + 90) {
    const cr = 0.76 * ppm;
    ctx.save(); ctx.globalAlpha = 0.11; strokeArc(ctx, crest.x, crest.y, cr, 0, Math.PI * 2, rink.ringBlue, 2.2);
    ctx.fillStyle = rink.ringBlue; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.round(cr * 0.22)}px Georgia, serif`; ctx.fillText('FJORD & GRANITE', crest.x, crest.y - cr * 0.12);
    ctx.font = `700 ${Math.round(cr * 0.14)}px "Segoe UI", sans-serif`; ctx.fillText('CURLING CLUB', crest.x, crest.y + cr * 0.18);
    ctx.restore();
  }

  const nearTee = sheet.toScreen(sheet.nearTeeX, 0, camX, customPane);
  if (nearTee.x + sheet.rings.twelveFoot * ppm > pane.x) drawHouseRings(ctx, nearTee.x, nearTee.y, ppm, rink, sheet, 0.85);
  const farTee = sheet.toScreen(sheet.teeX, 0, camX, customPane);
  if (farTee.x - sheet.rings.twelveFoot * ppm < pane.x + pane.w) drawHouseRings(ctx, farTee.x, farTee.y, ppm, rink, sheet, 0.96);

  const midY = pane.y + pane.h * 0.5;
  strokeSeg(ctx, pane.x, midY, pane.x + pane.w, midY, 'rgba(27, 77, 126, 0.52)', 1.6);
  drawCreaseLine(ctx, sheet.nearTeeX, camX, pane, '#2c3a47', 1.6);
  drawHogBand(ctx, sheet.nearHogX, camX, pane, rink.bumper, 'NEAR HOG');
  drawHogBand(ctx, sheet.farHogX, camX, pane, rink.bumper, 'HOG LINE');
  drawCreaseLine(ctx, sheet.teeX, camX, pane, '#1e293b', 2.0);
  drawCreaseLine(ctx, sheet.backLineX, camX, pane, '#475569', 2.0, [8, 5]);

  if (farTee.x > pane.x + 60 && farTee.x < pane.x + pane.w - 30) {
    ctx.font = '800 11px "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.88)'; ctx.fillText('12 FT', farTee.x - 1.52 * ppm, midY - 13);
    ctx.fillStyle = 'rgba(27,77,126,0.82)'; ctx.fillText('8 FT', farTee.x - 0.92 * ppm, midY - 13);
    ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fillText('4 FT', farTee.x - 0.39 * ppm, midY - 13);
  }
  drawRubberHacks(ctx, sheet.hackX, camX, customPane, pane, sheet);
  drawRubberHacks(ctx, sheet.farHackX, camX, customPane, pane, sheet);

  for (const wx of [29.4, 34.14]) {
    const lp = sheet.toScreen(wx, 0, camX, customPane);
    if (lp.x < pane.x - 200 || lp.x > pane.x + pane.w + 200) continue;
    const lamp = ctx.createRadialGradient(lp.x, midY, 12, lp.x, midY, 220);
    lamp.addColorStop(0, 'rgba(255, 250, 232, 0.16)'); lamp.addColorStop(1, 'rgba(255, 250, 232, 0)');
    ctx.fillStyle = lamp; ctx.fillRect(pane.x, pane.y, pane.w, pane.h);
  }
  const edgeTop = ctx.createLinearGradient(0, pane.y, 0, pane.y + 16);
  edgeTop.addColorStop(0, 'rgba(30, 20, 12, 0.16)'); edgeTop.addColorStop(1, 'rgba(30, 20, 12, 0)');
  ctx.fillStyle = edgeTop; ctx.fillRect(pane.x, pane.y, pane.w, 16);
  ctx.restore();
}

function strokeWorldPoly(ctx, pts, sheet, camX, customPane, style, lw, dash = []) {
  ctx.strokeStyle = style; ctx.lineWidth = lw; ctx.setLineDash(dash); ctx.beginPath();
  pts.forEach((pt, idx) => { const sp = sheet.toScreen(pt.x, pt.y, camX, customPane); if (idx === 0) ctx.moveTo(sp.x, sp.y); else ctx.lineTo(sp.x, sp.y); });
  ctx.stroke(); ctx.setLineDash([]);
}

export function drawSweptGlazeWake(ctx, state, customPane = null, camOverride = null) {
  const { sheet } = state, pane = customPane || sheet.layout.iceRect;
  const camX = camOverride !== null ? camOverride : state.cameraLeftX, ppm = pane.h / sheet.width;
  ctx.save(); ctx.beginPath(); ctx.rect(pane.x, pane.y, pane.w, pane.h); ctx.clip();

  const wake = state.glazeState.wakeNodes;
  if (wake.length >= 2) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    strokeWorldPoly(ctx, wake, sheet, camX, customPane, 'rgba(116, 186, 232, 0.21)', 28);
    strokeWorldPoly(ctx, wake, sheet, camX, customPane, 'rgba(255, 255, 255, 0.62)', 13);
    const nearStart = Math.max(1, wake.length - 6);
    for (let i = 1; i < wake.length; i++) {
      const a = wake[i - 1], b = wake[i], film = Math.max(a.film, b.film);
      if (film < 0.14) continue;
      const p0 = sheet.toScreen(a.x, a.y, camX, customPane), p1 = sheet.toScreen(b.x, b.y, camX, customPane);
      const dx = p1.x - p0.x, dy = p1.y - p0.y, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
      ctx.strokeStyle = 'rgba(30, 88, 138, 0.16)'; ctx.lineWidth = 1.05; ctx.beginPath();
      ctx.moveTo(p0.x + nx * 5.4, p0.y + ny * 5.4); ctx.lineTo(p1.x + nx * 5.4, p1.y + ny * 5.4);
      ctx.moveTo(p0.x - nx * 5.4, p0.y - ny * 5.4); ctx.lineTo(p1.x - nx * 5.4, p1.y - ny * 5.4); ctx.stroke();
      if (i >= nearStart) {
        const w = 9 + film * 4, ux = dx / len, uy = dy / len;
        ctx.strokeStyle = `rgba(56, 138, 196, ${0.14 + film * 0.14})`; ctx.lineWidth = 2.2; ctx.beginPath();
        ctx.moveTo(p1.x - nx * w - ux * 2, p1.y - ny * w - uy * 2);
        ctx.quadraticCurveTo(p1.x + ux * 4, p1.y + uy * 4, p1.x + nx * w - ux * 2, p1.y + ny * w - uy * 2); ctx.stroke();
      }
    }
  }

  const showArcs = (state.phase === 'AIM' && state.isHumanTurn && state.branchComparison) || (state.phase === 'SLIDING' && state.showLiveCurlComparison && state.branchComparison);
  if (showArcs) {
    const { unswept, swept } = state.branchComparison;
    if (unswept.points.length >= 2 && swept.points.length >= 2) {
      ctx.fillStyle = 'rgba(234, 179, 8, 0.11)'; ctx.beginPath();
      unswept.points.forEach((pt, idx) => { const sp = sheet.toScreen(pt.x, pt.y, camX, customPane); if (idx === 0) ctx.moveTo(sp.x, sp.y); else ctx.lineTo(sp.x, sp.y); });
      for (let i = swept.points.length - 1; i >= 0; i--) { const sp = sheet.toScreen(swept.points[i].x, swept.points[i].y, camX, customPane); ctx.lineTo(sp.x, sp.y); }
      ctx.closePath(); ctx.fill();
    }
    if (state.phase === 'SLIDING') {
      strokeWorldPoly(ctx, unswept.points, sheet, camX, customPane, 'rgba(51, 65, 85, 0.85)', 2.8, [8, 6]);
      if (state.plannedDelivery && state.plannedDelivery.throughSpeed <= 0.05) {
        const uEnd = sheet.toScreen(unswept.finalX, unswept.finalY, camX, customPane);
        ctx.strokeStyle = 'rgba(51, 65, 85, 0.82)'; ctx.lineWidth = 2.0; ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.arc(uEnd.x, uEnd.y, sheet.stoneRadius * ppm, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        if (uEnd.x > pane.x + 80 && uEnd.x < pane.x + pane.w - 70) drawIceTag(ctx, sheet, uEnd.x, uEnd.y + (unswept.finalY >= 0 ? 26 : -26), 'UNSWEPT CURL', '#334155', '#f8fafc');
      }
      strokeWorldPoly(ctx, swept.points, sheet, camX, customPane, '#d97706', 3.2);
    } else {
      strokeWorldPoly(ctx, swept.points, sheet, camX, customPane, 'rgba(180, 83, 9, 0.52)', 2.1, [7, 6]);
      strokeWorldPoly(ctx, unswept.points, sheet, camX, customPane, '#d97706', 3.6);
    }
    if (state.plannedDelivery) {
      const tScr = sheet.toScreen(state.plannedDelivery.targetX, state.plannedDelivery.targetY, camX, customPane);
      fillDisc(ctx, tScr.x, tScr.y, sheet.stoneRadius * ppm + 3, 'rgba(234, 179, 8, 0.22)', '#b45309', 2.4);
    }
  }
  ctx.restore();
}

export function drawAsymmetricSweepers(ctx, state, customPane = null, camOverride = null) {
  const shooter = state.stones.find((s) => s.inPlay && s.isDeliveredShooter) || null;
  if (!shooter || shooter.postContact || Math.hypot(shooter.vx, shooter.vy) < 0.08) return;
  const { sheet } = state, pane = customPane || sheet.layout.iceRect, camX = camOverride !== null ? camOverride : state.cameraLeftX;
  const sweeper = state.glazeState.sweeper, team = sheet.teams[shooter.team];
  ctx.save(); ctx.beginPath(); ctx.rect(pane.x, pane.y, pane.w, pane.h); ctx.clip();

  const heading = Math.atan2(shooter.vy, shooter.vx), cos = Math.cos(heading), sin = Math.sin(heading), nx = -sin, ny = cos;
  const brushing = sweeper.active || sweeper.thermalFilm > 0.16, amp = brushing ? 0.14 : 0.02;
  const s1 = Math.sin(sweeper.phase) * amp, s2 = Math.sin(sweeper.phase + 2.4) * amp;
  drawPlantedSweeperFigure(ctx, sheet.toScreen(shooter.x + cos * 0.18 - nx * 0.56, shooter.y + sin * 0.18 - ny * 0.56, camX, customPane), sheet.toScreen(shooter.x + cos * 0.34 + nx * (s1 - 0.03), shooter.y + sin * 0.34 + ny * (s1 - 0.03), camX, customPane), heading, -1, team, brushing, sheet);
  drawPlantedSweeperFigure(ctx, sheet.toScreen(shooter.x + cos * 0.44 + nx * 0.58, shooter.y + sin * 0.44 + ny * 0.58, camX, customPane), sheet.toScreen(shooter.x + cos * 0.58 + nx * (s2 + 0.03), shooter.y + sin * 0.58 + ny * (s2 + 0.03), camX, customPane), heading, 1, team, brushing, sheet);
  if (brushing) {
    const stPos = sheet.toScreen(shooter.x, shooter.y, camX, customPane);
    drawIceTag(ctx, sheet, Math.max(pane.x + 135, Math.min(pane.x + pane.w - 150, stPos.x - 130)), shooter.y > -1.1 ? stPos.y - 76 : stPos.y + 62, `SWEEPING · +${Math.max(0.5, sweeper.carryGainMeters).toFixed(1)}m CARRY · LINE HELD`, '#1d3b2f', '#f4efe2', '#eab308');
  }
  ctx.restore();
}

export function drawSplitHackAndFreezeView(ctx, state) {
  const { sheet } = state, rink = sheet.rinks[state.activeRinkIndex];
  const { splitPanorama: sp, splitHackPane: hp, splitHousePane: fp } = sheet.layout;
  drawPlankedTimberBox(ctx, sp.x, sp.y, sp.w, sp.h, 10, rink);
  const full = { x: sp.x + 24, y: sp.y + 22, w: sp.w - 48, h: sp.h - 36 };
  ctx.fillStyle = rink.iceBase; ctx.fillRect(full.x, full.y, full.w, full.h);
  ctx.strokeStyle = '#3b2414'; ctx.lineWidth = 2; ctx.strokeRect(full.x, full.y, full.w, full.h);

  const mapX = (wx) => full.x + ((wx + 0.7) / (sheet.totalLength + 0.9)) * full.w;
  const mapY = (wy) => full.y + full.h * 0.5 + (wy / sheet.width) * full.h;
  drawHouseRings(ctx, mapX(sheet.nearTeeX), full.y + full.h * 0.5, full.h / sheet.width, rink, sheet, 0.9);
  drawHouseRings(ctx, mapX(sheet.teeX), full.y + full.h * 0.5, full.h / sheet.width, rink, sheet, 0.95);
  strokeSeg(ctx, full.x, full.y + full.h * 0.5, full.x + full.w, full.y + full.h * 0.5, 'rgba(27, 77, 126, 0.5)', 1.2);
  ctx.fillStyle = rink.bumper; ctx.fillRect(mapX(sheet.nearHogX) - 1.5, full.y, 3, full.h); ctx.fillRect(mapX(sheet.farHogX) - 1.5, full.y, 3, full.h);
  ctx.fillStyle = '#1e293b'; ctx.fillRect(mapX(sheet.hackX) - 2, full.y + full.h * 0.5 - 8, 4, 16); ctx.fillRect(mapX(sheet.farHackX) - 2, full.y + full.h * 0.5 - 8, 4, 16);

  if (state.branchComparison) {
    ctx.strokeStyle = '#d97706'; ctx.lineWidth = 2.6; ctx.beginPath();
    state.branchComparison.unswept.points.forEach((pt, idx) => { if (idx === 0) ctx.moveTo(mapX(pt.x), mapY(pt.y)); else ctx.lineTo(mapX(pt.x), mapY(pt.y)); });
    ctx.stroke();
  }
  for (const s of state.stones) if (s.inPlay) fillDisc(ctx, mapX(s.x), mapY(s.y), 4.2, sheet.teams[s.team].handle, '#0f172a', 1);

  ctx.font = '700 10.5px Georgia, serif'; ctx.fillStyle = '#f4efe2';
  ctx.textAlign = 'left'; ctx.fillText('FULL 45.72m CHAMPIONSHIP SHEET  ·  NEAR HACK & HOG LINE', full.x + 4, sp.y + 12);
  ctx.textAlign = 'right'; ctx.fillText('FAR HOG LINE  ·  FREE GUARD ZONE & 12-FT HOUSE', full.x + full.w - 4, sp.y + 12);

  drawPlankedTimberBox(ctx, hp.x, hp.y, hp.w, hp.h, 10, rink);
  const hackIce = { x: hp.x + 14, y: hp.y + 26, w: hp.w - 28, h: hp.h - 40 };
  drawPebbledIceSheet(ctx, state, hackIce, -0.45); drawHackCurlerReleaseScene(ctx, state, hackIce, -0.45);
  ctx.font = '700 11px Georgia, serif'; ctx.fillStyle = '#f4efe2'; ctx.textAlign = 'center';
  ctx.fillText('DELIVERY HACK RELEASE & HANDLE SPIN', hp.x + hp.w * 0.5, hp.y + 14);

  drawPlankedTimberBox(ctx, fp.x, fp.y, fp.w, fp.h, 10, rink);
  const houseIce = { x: fp.x + 14, y: fp.y + 26, w: fp.w - 28, h: fp.h - 40 };
  drawPebbledIceSheet(ctx, state, houseIce, 28.45); drawSweptGlazeWake(ctx, state, houseIce, 28.45);
  ctx.font = '700 11px Georgia, serif'; ctx.fillStyle = '#f4efe2'; ctx.textAlign = 'center';
  ctx.fillText('FAR GUARD ZONE & HOUSE · SKIP CALLING COME-AROUND FREEZE', fp.x + fp.w * 0.5, fp.y + 14);
}

function drawHackCurlerReleaseScene(ctx, state, hackIce, camX) {
  const { sheet, plannedDelivery: plan } = state;
  if (!plan) return;
  const team = sheet.teams[state.throwingTeam || 'FJORD'];

  ctx.save();
  ctx.beginPath();
  ctx.rect(hackIce.x, hackIce.y, hackIce.w, hackIce.h);
  ctx.clip();

  const hackPt = sheet.toScreen(0.0, 0, camX, hackIce), relPt = sheet.toScreen(2.75, 0, camX, hackIce);
  const rayPt = sheet.toScreen(4.5, Math.tan(plan.theta) * 1.75, camX, hackIce);

  strokeSeg(ctx, relPt.x, relPt.y, rayPt.x, rayPt.y, '#d97706', 4.2);
  strokeArc(ctx, relPt.x, relPt.y, 34, -0.85, 0.85, 'rgba(234, 179, 8, 0.35)', 8);
  strokeArc(ctx, relPt.x, relPt.y, 34, -0.85, -0.85 + 1.7 * Math.min(1, plan.weight01 * 1.4), '#eab308', 8);

  ctx.lineCap = 'round';
  strokeSeg(ctx, hackPt.x + 8, hackPt.y + 4, relPt.x - 42, relPt.y + 2, '#1e293b', 6.5);
  ctx.fillStyle = '#793e33';
  sheet.roundRect(ctx, relPt.x - 24, relPt.y - 34, 22, 9, 3);
  ctx.fill();
  strokeSeg(ctx, relPt.x - 38, relPt.y - 12, relPt.x - 14, relPt.y - 30, '#334155', 3);

  ctx.fillStyle = '#1e293b'; ctx.strokeStyle = team.handle; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(relPt.x - 42, relPt.y, 20, 14, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  strokeSeg(ctx, relPt.x - 24, relPt.y + 4, relPt.x - 11, relPt.y + 1, '#f4efe2', 4);
  fillDisc(ctx, relPt.x - 35, relPt.y, 8, team.handle);
  fillDisc(ctx, relPt.x, relPt.y, 15.5, '#2d3748', '#9aa6b4', 3);
  fillDisc(ctx, relPt.x, relPt.y, 9.5, team.handle);

  const cw = plan.turnDir > 0;
  strokeArc(ctx, relPt.x, relPt.y, 23, cw ? -1.1 : 1.1, cw ? 0.9 : -0.9, '#1b4d7e', 2.8, !cw);
  drawIceTag(ctx, sheet, hackIce.x + hackIce.w * 0.5, hackIce.y + hackIce.h - 26, `${cw ? 'IN-TURN (CW ↻)' : 'OUT-TURN (CCW ↺)'} · ${plan.speed.toFixed(2)} m/s (${plan.splitSec}s)`, '#1d3b2f', '#f4efe2', '#eab308');
  ctx.restore();
}

function fillDisc(ctx, x, y, r, fill, stroke = null, lw = 1) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

function strokeSeg(ctx, x0, y0, x1, y1, color, lw) {
  ctx.strokeStyle = color; ctx.lineWidth = lw;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
}

function strokeArc(ctx, x, y, r, a0, a1, color, lw, ccw = false) {
  ctx.strokeStyle = color; ctx.lineWidth = lw;
  ctx.beginPath(); ctx.arc(x, y, r, a0, a1, ccw); ctx.stroke();
}

function drawPlantedSweeperFigure(ctx, body, pad, heading, flankSign, team, brushing, sheet) {
  ctx.save();
  ctx.translate(pad.x, pad.y);
  ctx.rotate(heading + Math.PI * 0.5 + flankSign * 0.14);
  if (brushing) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath(); ctx.ellipse(0, 0, 22, 9, 0, 0, Math.PI * 2); ctx.fill();
  }
  sheet.roundRect(ctx, -17, -5.5, 34, 11, 3);
  ctx.fillStyle = '#d97706'; ctx.fill();
  ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#fef08a'; ctx.fillRect(-13, -2, 26, 4);
  ctx.restore();

  strokeSeg(ctx, body.x, body.y, pad.x, pad.y, '#1e293b', 5);
  strokeSeg(ctx, body.x, body.y, pad.x, pad.y, '#e7dcc8', 2.4);

  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(heading + flankSign * 0.48);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
  ctx.beginPath(); ctx.ellipse(2, 4, 15, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0f172a'; sheet.roundRect(ctx, -19, -5, 10, 7, 3); ctx.fill();
  ctx.fillStyle = '#1e293b'; ctx.strokeStyle = team.handle; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.ellipse(0, 0, 14, 10.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  fillDisc(ctx, 4, 0, 6.8, team.handle, '#0f172a', 1.4);
  ctx.restore();
}

function drawPersistentGlazeTracks(ctx, state, camX, customPane) {
  const { sheet, glazeState } = state;
  for (const tr of glazeState.tracks) {
    if (tr === glazeState.activeTrack || tr.nodes.length < 2) continue;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    strokeWorldPoly(ctx, tr.nodes, sheet, camX, customPane, 'rgba(120, 185, 226, 0.19)', 24);
    strokeWorldPoly(ctx, tr.nodes, sheet, camX, customPane, 'rgba(255, 255, 255, 0.68)', 10);
    ctx.restore();
  }
  void sampleGlazedIce;
}

function drawPlankedTimberBox(ctx, x, y, w, h, r, rink) {
  ctx.save();
  ctx.beginPath();
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.moveTo(x + rad, y); ctx.arcTo(x + w, y, x + w, y + h, rad); ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad); ctx.arcTo(x, y, x + w, y, rad); ctx.closePath(); ctx.clip();

  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, rink.timberLight); g.addColorStop(0.5, rink.timberMid); g.addColorStop(1, rink.timberDark);
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  for (let px = x + 64; px < x + w; px += 86) strokeSeg(ctx, px, y, px, y + h, 'rgba(46, 26, 12, 0.25)', 1);
  ctx.restore();
  ctx.strokeStyle = '#3b2313'; ctx.lineWidth = 2.5; ctx.stroke();
}

function drawApronSpareStones(ctx, startX, cy, state) {
  const { sheet } = state, out = state.stones.filter((s) => !s.inPlay);
  (out.length > 0 ? out.slice(0, 6).map((s) => s.team) : ['FJORD', 'SKERRY', 'FJORD', 'SKERRY']).forEach((teamId, idx) => {
    fillDisc(ctx, startX + idx * 18, cy, 6.2, '#2d3748');
    fillDisc(ctx, startX + idx * 18, cy, 3.6, sheet.teams[teamId].handle);
  });
}

function drawHouseRings(ctx, cx, cy, ppm, rink, sheet, alpha) {
  ctx.save(); ctx.globalAlpha = alpha;
  for (const [rad, fill, stroke, lw] of [
    [sheet.rings.twelveFoot * ppm, rink.ringBlue, '#102e4d', 2.4],
    [sheet.rings.eightFoot * ppm, rink.ringIvory, '#94a3b8', 1.4],
    [sheet.rings.fourFoot * ppm, rink.ringRed, '#6e1b16', 1.4],
    [sheet.rings.button * ppm, '#ffffff', '#c89656', 2.2],
  ]) fillDisc(ctx, cx, cy, rad, fill, stroke, lw);
  fillDisc(ctx, cx, cy, 2.8, '#0f172a');
  ctx.restore();
}

function drawCreaseLine(ctx, wx, camX, pane, color, lw, dash = []) {
  const sx = pane.x + (wx - camX) * (pane.h / 4.75);
  if (sx < pane.x - 4 || sx > pane.x + pane.w + 4) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(sx, pane.y);
  ctx.lineTo(sx, pane.y + pane.h);
  ctx.stroke();
  ctx.restore();
}

function drawHogBand(ctx, wx, camX, pane, color, label) {
  const sx = pane.x + (wx - camX) * (pane.h / 4.75);
  if (sx < pane.x - 12 || sx > pane.x + pane.w + 12) return;
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.88;
  ctx.fillRect(sx - 4.5, pane.y, 9, pane.h);
  ctx.globalAlpha = 1;
  ctx.translate(sx - 12, pane.y + 62);
  ctx.rotate(-Math.PI * 0.5);
  ctx.font = '800 10px "Segoe UI", sans-serif';
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, 0);
  ctx.restore();
}

function drawRubberHacks(ctx, wx, camX, customPane, pane, sheet) {
  const pt = sheet.toScreen(wx, 0, camX, customPane);
  if (pt.x < pane.x - 18 || pt.x > pane.x + pane.w + 18) return;
  ctx.fillStyle = '#1e293b';
  sheet.roundRect(ctx, pt.x - 7, pt.y - 23, 14, 16, 3);
  ctx.fill();
  sheet.roundRect(ctx, pt.x - 7, pt.y + 7, 14, 16, 3);
  ctx.fill();
}

function drawIceTag(ctx, sheet, cx, cy, text, bg, fg, border = null) {
  ctx.save();
  ctx.font = '800 11.5px "Segoe UI", system-ui, sans-serif';
  const tw = ctx.measureText(text).width + 18;
  sheet.roundRect(ctx, cx - tw * 0.5, cy - 12, tw, 24, 5);
  ctx.fillStyle = bg;
  ctx.fill();
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy + 0.5);
  ctx.restore();
}

function getPebblePattern(ctx, rink) {
  if (!pebbleCache.has(rink.id)) {
    const c = document.createElement('canvas');
    c.width = 96; c.height = 96;
    const g = c.getContext('2d');
    g.fillStyle = rink.iceBase;
    g.fillRect(0, 0, 96, 96);
    g.fillStyle = 'rgba(220, 236, 248, 0.34)';
    g.fillRect(0, 12, 96, 18);
    g.fillRect(0, 58, 96, 18);

    let s = 81923 + rink.id.charCodeAt(0) * 313;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < 145; i++) {
      g.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.85)' : 'rgba(170, 196, 218, 0.32)';
      g.beginPath();
      g.arc(rnd() * 96, rnd() * 96, 0.55 + rnd() * 0.9, 0, Math.PI * 2);
      g.fill();
    }
    pebbleCache.set(rink.id, c);
  }
  return ctx.createPattern(pebbleCache.get(rink.id), 'repeat');
}

const pebbleCache = new Map();
