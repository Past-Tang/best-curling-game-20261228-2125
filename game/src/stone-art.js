// Sculpted Ailsa granite stones with broad striking bands, gooseneck handles, collision sparks, and brass biter calipers.

import { measureHouseCounters } from './end-rules.js';

function disc(ctx, x, y, r, fill, stroke = null, lw = 1) {
  ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

export function drawAilsaGraniteStone(ctx, stone, highlight, camLeftX, customPane, sheet) {
  if (!stone.inPlay) return;
  const pane = customPane || sheet.layout.iceRect, pt = sheet.toScreen(stone.x, stone.y, camLeftX, customPane), r = sheet.stoneRadius * pt.ppm;
  if (pt.x + r < pane.x - 12 || pt.x - r > pane.x + pane.w + 12) return;
  const team = sheet.teams[stone.team];

  ctx.save(); ctx.beginPath(); ctx.rect(pane.x, pane.y, pane.w, pane.h); ctx.clip();
  if (highlight && highlight.isShotStone) {
    ctx.strokeStyle = '#eab308'; ctx.lineWidth = 2.6; ctx.setLineDash([5, 3]);
    ctx.beginPath(); ctx.arc(pt.x, pt.y, r + 5.5, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  }
  disc(ctx, pt.x + 2.4, pt.y + 3.2, r + 0.6, 'rgba(15, 23, 42, 0.34)');
  disc(ctx, pt.x, pt.y, r, '#9aa6b4', '#111827', 1.9);

  const domeR = r * 0.82, g = ctx.createRadialGradient(pt.x - domeR * 0.35, pt.y - domeR * 0.35, 1, pt.x, pt.y, domeR);
  g.addColorStop(0, '#647282'); g.addColorStop(0.55, '#333d49'); g.addColorStop(1, '#1a212b');
  disc(ctx, pt.x, pt.y, domeR, g);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(pt.x, pt.y, domeR * 0.9, -2.5, -1.1); ctx.stroke();

  const capR = r * 0.60;
  disc(ctx, pt.x, pt.y, capR, team.handle, '#111827', 1.4);
  ctx.save(); ctx.translate(pt.x, pt.y); ctx.rotate(stone.angle || 0);
  sheet.roundRect(ctx, -capR * 0.8, -3.1, capR * 1.6, 6.2, 2.8); ctx.fillStyle = '#111827'; ctx.fill();
  sheet.roundRect(ctx, -capR * 0.65, -2.0, capR * 1.3, 4.0, 2.0); ctx.fillStyle = team.handleLight; ctx.fill();
  disc(ctx, capR * 0.48, 0, 2.4, team.handleDark);
  ctx.restore(); ctx.restore();
}

export function drawCollisionFrostSparks(ctx, state, customPane = null, camOverride = null) {
  const { sheet, collisionEffects, stones } = state;
  if (!collisionEffects || collisionEffects.length === 0) return;
  const pane = customPane || sheet.layout.iceRect, camX = camOverride !== null ? camOverride : state.cameraLeftX;
  ctx.save(); ctx.beginPath(); ctx.rect(pane.x, pane.y, pane.w, pane.h); ctx.clip();

  for (const fx of collisionEffects) {
    const prog = Math.min(1, fx.age / fx.maxAge), alpha = 1 - prog;
    const sp = sheet.toScreen(fx.x, fx.y, camX, customPane), ringR = 16 + prog * 48;
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.92})`; ctx.lineWidth = 3.4 * (1 - prog * 0.45);
    ctx.beginPath(); ctx.arc(sp.x, sp.y, ringR, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = `rgba(234, 179, 8, ${alpha * 0.9})`; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(sp.x, sp.y, ringR * 0.62, 0, Math.PI * 2); ctx.stroke();
    for (let k = 0; k < 10; k++) {
      const ang = (k / 10) * Math.PI * 2 + 0.22, r0 = 8 + prog * 18, r1 = 18 + prog * 38;
      ctx.strokeStyle = `rgba(255, 250, 220, ${alpha * 0.92})`; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(sp.x + Math.cos(ang) * r0, sp.y + Math.sin(ang) * r0); ctx.lineTo(sp.x + Math.cos(ang) * r1, sp.y + Math.sin(ang) * r1); ctx.stroke();
    }
  }

  if (collisionEffects.some((f) => f.showVectors)) {
    for (const s of stones) {
      if (!s.inPlay) continue;
      const spd = Math.hypot(s.vx, s.vy);
      if (spd < 0.28) continue;
      const pos = sheet.toScreen(s.x, s.y, camX, customPane), ux = s.vx / spd, uy = s.vy / spd, len = Math.min(115, 36 + spd * 30);
      const ex = pos.x + ux * len, ey = pos.y + uy * len, col = sheet.teams[s.team].handle, ang = Math.atan2(uy, ux);
      ctx.strokeStyle = '#111827'; ctx.lineWidth = 6.2; ctx.beginPath(); ctx.moveTo(pos.x + ux * 17, pos.y + uy * 17); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = 3.8; ctx.stroke();
      ctx.fillStyle = col; ctx.strokeStyle = '#111827'; ctx.lineWidth = 1.5; ctx.beginPath();
      ctx.moveTo(ex + ux * 4, ey + uy * 4); ctx.lineTo(ex - Math.cos(ang - 0.5) * 13, ey - Math.sin(ang - 0.5) * 13); ctx.lineTo(ex - Math.cos(ang + 0.5) * 13, ey - Math.sin(ang + 0.5) * 13);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    const fp = sheet.toScreen(collisionEffects[0].x, collisionEffects[0].y, camX, customPane);
    const bx = Math.max(pane.x + 150, fp.x - 185), by = Math.max(pane.y + 34, fp.y - 96);
    sheet.roundRect(ctx, bx - 122, by - 14, 244, 28, 6); ctx.fillStyle = '#1d3b2f'; ctx.fill(); ctx.strokeStyle = '#eab308'; ctx.lineWidth = 2; ctx.stroke();
    ctx.font = '900 12px "Segoe UI", sans-serif'; ctx.fillStyle = '#f4efe2'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('DOUBLE TAKEOUT · 2 RED CLEARED', bx, by + 0.5);
  }
  ctx.restore();
}

export function drawSkipInHouse(ctx, targetWX, targetWY, teamId, camLeftX, customPane, sheet, standInRings = false) {
  const pane = customPane || sheet.layout.iceRect, target = sheet.toScreen(targetWX, targetWY, camLeftX, customPane);
  const skip = sheet.toScreen(standInRings ? targetWX + 0.72 : Math.max(sheet.backLineX + 0.22, targetWX + 0.92), standInRings ? targetWY - 0.42 : targetWY * 0.55, camLeftX, customPane);
  const team = sheet.teams[teamId], ang = Math.atan2(target.y - skip.y, target.x - skip.x);

  ctx.save(); ctx.beginPath(); ctx.rect(pane.x, pane.y, pane.w, pane.h); ctx.clip();
  ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 4.2; ctx.beginPath(); ctx.moveTo(skip.x, skip.y); ctx.lineTo(target.x, target.y); ctx.stroke();
  ctx.strokeStyle = '#d6b377'; ctx.lineWidth = 2.0; ctx.stroke();

  ctx.save(); ctx.translate(target.x, target.y); ctx.rotate(ang + Math.PI * 0.5);
  sheet.roundRect(ctx, -12, -4, 24, 8, 2.5); ctx.fillStyle = team.handle; ctx.fill(); ctx.strokeStyle = '#111827'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.restore();

  ctx.save(); ctx.translate(skip.x, skip.y); ctx.rotate(ang);
  ctx.fillStyle = '#1e293b'; ctx.strokeStyle = team.handle; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.ellipse(0, 0, 11, 14.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  disc(ctx, 2.5, 0, 6.4, team.handle, '#111827', 1.3);
  ctx.restore(); ctx.restore();
}

export function drawBrassBiterCaliper(ctx, state) {
  if (state.phase !== 'END_SUMMARY' && state.phase !== 'MATCH_OVER') return;
  const { sheet, match } = state, summary = match.lastEndSummary;
  if (!summary) return;
  const pane = sheet.layout.iceRect, camX = state.cameraLeftX, tee = sheet.toScreen(sheet.teeX, 0, camX);
  const measure = summary.measure || measureHouseCounters(state.stones, sheet);

  ctx.save(); ctx.beginPath(); ctx.rect(pane.x, pane.y, pane.w, pane.h); ctx.clip();
  if (measure.points > 0 && measure.cutoff) {
    ctx.strokeStyle = 'rgba(184, 51, 42, 0.88)'; ctx.lineWidth = 2.4; ctx.setLineDash([8, 5]);
    ctx.beginPath(); ctx.arc(tee.x, tee.y, measure.cutoffRadius * tee.ppm, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  }
  disc(ctx, tee.x, tee.y, 7, '#b45309', '#451a03', 1.8);

  measure.ranked.slice(0, Math.max(3, measure.points + 1)).forEach((item, idx) => {
    const sp = sheet.toScreen(item.stone.x, item.stone.y, camX), isCounter = measure.countingIds.includes(item.id);
    const ang = Math.atan2(sp.y - tee.y, sp.x - tee.x);
    ctx.strokeStyle = isCounter ? '#d97706' : '#b8332a'; ctx.lineWidth = isCounter ? 4.2 : 2.2; ctx.setLineDash(isCounter ? [] : [5, 4]);
    ctx.beginPath(); ctx.moveTo(tee.x, tee.y); ctx.lineTo(sp.x, sp.y); ctx.stroke(); ctx.setLineDash([]);
    if (isCounter) { ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(tee.x, tee.y); ctx.lineTo(sp.x, sp.y); ctx.stroke(); }

    const jawDist = Math.max(12, item.dist * tee.ppm - sheet.stoneRadius * tee.ppm);
    ctx.save(); ctx.translate(tee.x + Math.cos(ang) * jawDist, tee.y + Math.sin(ang) * jawDist); ctx.rotate(ang);
    ctx.fillStyle = isCounter ? '#facc15' : '#fca5a5'; ctx.fillRect(-2, -8, 4, 16); ctx.restore();

    const tagR = Math.max(46, item.dist * tee.ppm + 34), lx = tee.x + Math.cos(ang) * tagR, ly = tee.y + Math.sin(ang) * tagR;
    const label = isCounter ? `#${idx + 1} · ${item.biteCm} cm` : `CUTOFF · ${item.biteCm} cm`;
    ctx.font = '900 12px "Segoe UI", sans-serif';
    const tw = ctx.measureText(label).width + 18;
    sheet.roundRect(ctx, lx - tw * 0.5, ly - 12, tw, 24, 5);
    ctx.fillStyle = isCounter ? '#1d3b2f' : '#450a0a'; ctx.fill(); ctx.strokeStyle = isCounter ? '#eab308' : '#f87171'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = '#f4efe2'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, lx, ly + 0.5);
  });

  if (state.activeDrawer === null) {
    const px = pane.x + 26, py = pane.y + 30;
    sheet.roundRect(ctx, px, py, 356, 114, 8); ctx.fillStyle = '#1d3b2f'; ctx.fill(); ctx.strokeStyle = '#d6b377'; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = '800 11.5px Georgia, serif'; ctx.fillStyle = '#d6b377'; ctx.fillText(`END ${summary.completedEnd} OFFICIAL BRASS CALIPER`, px + 18, py + 24);
    ctx.font = '900 26px Georgia, "Segoe UI", serif'; ctx.fillStyle = '#fef08a'; ctx.fillText(summary.points > 0 ? `${summary.scoringTeam} SCORES +${summary.points}` : 'BLANK END · 0 – 0', px + 18, py + 58);
    ctx.font = '800 13.5px "Segoe UI", sans-serif'; ctx.fillStyle = '#f4efe2'; ctx.fillText(`NEXT HAMMER: ${summary.nextHammer}`, px + 18, py + 91);
  }
  ctx.restore();
}
