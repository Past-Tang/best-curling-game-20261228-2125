// Championship Yellow & Olympic Red Ailsa granite stones, impact shockwaves, 3-star drill rings, and brass calipers.

import {
  HOUSE_RING_RADII,
  STONE_RADIUS,
  TEE_CENTER,
  VIEWPORT_LAYOUT,
  worldToScreen,
} from './sheet-geometry.js';
import { TEAMS } from './match-rules.js';
import { TACTICAL_SHOT_DRILLS } from './tactical-drills.js';
import { roundRectPath } from './rink-ice-renderer.js';

export function renderAilsaGraniteStone(ctx, stone, highlightInfo, cameraLeftX) {
  if (!stone.inPlay) return;
  const { iceRect, pixelsPerMeter } = VIEWPORT_LAYOUT;
  if (highlightInfo && highlightInfo.hideUnderLeftInset) {
    const testX = worldToScreen(stone.x, stone.y, cameraLeftX).x;
    if (testX < iceRect.x + 332) return;
  }

  const pos = worldToScreen(stone.x, stone.y, cameraLeftX);
  const r = STONE_RADIUS * pixelsPerMeter;
  if (pos.x + r < iceRect.x - 10 || pos.x - r > iceRect.x + iceRect.w + 10) return;

  ctx.save();
  ctx.beginPath();
  ctx.rect(iceRect.x, iceRect.y, iceRect.w, iceRect.h);
  ctx.clip();

  const team = TEAMS[stone.team];

  if (highlightInfo && highlightInfo.isShotStone) {
    ctx.save();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3.0;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, r + 5.8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (highlightInfo && highlightInfo.isCounting) {
    ctx.save();
    ctx.strokeStyle = team.handleHighlight;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, r + 4.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Soft ice contact drop shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
  ctx.beginPath();
  ctx.arc(pos.x + 2.3, pos.y + 3.0, r + 0.5, 0, Math.PI * 2);
  ctx.fill();

  // Polished silver-charcoal Ailsa Granite body
  const granGrad = ctx.createRadialGradient(
    pos.x - r * 0.34,
    pos.y - r * 0.34,
    r * 0.1,
    pos.x,
    pos.y,
    r
  );
  granGrad.addColorStop(0, '#aebdcb');
  granGrad.addColorStop(0.45, '#596778');
  granGrad.addColorStop(1, '#202b38');

  ctx.fillStyle = granGrad;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2.0;
  ctx.strokeStyle = '#0f172a';
  ctx.stroke();

  // Crisp granite striking-band rim
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, r * 0.84, 0, Math.PI * 2);
  ctx.stroke();

  // High-contrast Championship Yellow (#facc15) vs Olympic Red (#ef4444) top disc
  const capR = r * 0.67;
  const capGrad = ctx.createRadialGradient(
    pos.x - capR * 0.28,
    pos.y - capR * 0.28,
    1,
    pos.x,
    pos.y,
    capR
  );
  capGrad.addColorStop(0, team.handleHighlight);
  capGrad.addColorStop(0.5, team.handleColor);
  capGrad.addColorStop(1, team.handleDark);

  ctx.fillStyle = capGrad;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, capR, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = '#0f172a';
  ctx.stroke();

  // Rotating Gooseneck Handle Bar showing spin direction
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(stone.angle || 0);
  roundRectPath(ctx, -capR * 0.74, -2.7, capR * 1.48, 5.4, 2.4);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  roundRectPath(ctx, -capR * 0.58, -1.6, capR * 1.16, 3.2, 1.6);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.fillStyle = team.handleColor;
  ctx.beginPath();
  ctx.arc(capR * 0.45, 0, 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

export function renderDrillMedalTargetRings(ctx, state) {
  if (state.gameMode !== 'DRILLS') return;
  const drill = TACTICAL_SHOT_DRILLS[state.drillProgress.activeDrillIndex];
  if (!drill) return;

  const { iceRect, pixelsPerMeter } = VIEWPORT_LAYOUT;
  const tee = worldToScreen(TEE_CENTER.x, TEE_CENTER.y, state.cameraLeftX);

  ctx.save();
  ctx.beginPath();
  ctx.rect(iceRect.x, iceRect.y, iceRect.w, iceRect.h);
  ctx.clip();

  const r3 = (drill.starThresholdsCm[0] / 100) * pixelsPerMeter;
  const r2 = (drill.starThresholdsCm[1] / 100) * pixelsPerMeter;

  ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.arc(tee.x, tee.y, r3, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(tee.x, tee.y, r2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Crisp 3-star zone tag placed cleanly at top of 8-ft/12-ft ring clear of Skip Ice-Line badge
  const badgeText = `3★ MEDAL ZONE (<${drill.starThresholdsCm[0]} cm TO PIN)`;
  ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
  const tw = ctx.measureText(badgeText).width + 14;
  const badgeY = tee.y - 126;
  roundRectPath(ctx, tee.x - tw * 0.5, badgeY - 8.5, tw, 17, 4);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#fef08a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, tee.x, badgeY);

  ctx.restore();
}

export function renderGraniteImpactShockwaves(ctx, collisionEffects, stones, cameraLeftX) {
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

    const ringR = 14 + progress * 46;
    ctx.strokeStyle = `rgba(250, 204, 21, ${alpha * 0.94})`;
    ctx.lineWidth = 3.2 * (1 - progress * 0.5);
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.85})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, ringR * 0.62, 0, Math.PI * 2);
    ctx.stroke();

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

    if (fx.showVectors) {
      for (const s of stones) {
        if (!s.inPlay) continue;
        const speed = Math.hypot(s.vx, s.vy);
        if (speed < 0.25) continue;
        const sPos = worldToScreen(s.x, s.y, cameraLeftX);
        const ux = s.vx / speed;
        const uy = s.vy / speed;
        const vecLen = Math.min(84, 26 + speed * 24);
        const ex = sPos.x + ux * vecLen;
        const ey = sPos.y + uy * vecLen;

        const col = TEAMS[s.team].handleColor;
        ctx.strokeStyle = col;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(sPos.x + ux * 16, sPos.y + uy * 16);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        const headAng = Math.atan2(uy, ux);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - Math.cos(headAng - 0.45) * 10, ey - Math.sin(headAng - 0.45) * 10);
        ctx.lineTo(ex - Math.cos(headAng + 0.45) * 10, ey - Math.sin(headAng + 0.45) * 10);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  ctx.restore();
}

export function renderBrassEndMeasureCalipers(ctx, state) {
  if (state.phase !== 'END_SUMMARY' && state.phase !== 'MATCH_OVER') return;
  const { iceRect, pixelsPerMeter } = VIEWPORT_LAYOUT;
  const summary = state.match.lastEndSummary;
  if (!summary) return;

  const measure = summary.measure;
  const teeScr = worldToScreen(TEE_CENTER.x, TEE_CENTER.y, state.cameraLeftX);

  ctx.save();
  ctx.beginPath();
  ctx.rect(iceRect.x, iceRect.y, iceRect.w, iceRect.h);
  ctx.clip();

  if (measure.points > 0 && measure.cutoffRadius < HOUSE_RING_RADII.twelveFoot + 0.2) {
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.88)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(teeScr.x, teeScr.y, measure.cutoffRadius * pixelsPerMeter, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const inspectList = measure.rankedHouseStones.slice(0, Math.max(3, measure.points + 1));
  inspectList.forEach((item, idx) => {
    const sp = worldToScreen(item.stone.x, item.stone.y, state.cameraLeftX);
    const isCounting = measure.countingStoneIds.includes(item.id);
    const color = isCounting ? '#facc15' : '#fca5a5';

    ctx.strokeStyle = color;
    ctx.lineWidth = isCounting ? 2.8 : 1.8;
    ctx.setLineDash(isCounting ? [] : [4, 4]);
    ctx.beginPath();
    ctx.moveTo(teeScr.x, teeScr.y);
    ctx.lineTo(sp.x, sp.y);
    ctx.stroke();
    ctx.setLineDash([]);

    const ang = Math.atan2(sp.y - teeScr.y, sp.x - teeScr.x);
    const labelDist = Math.max(40, item.dist * pixelsPerMeter + 28);
    const lx = teeScr.x + Math.cos(ang) * labelDist;
    const ly = teeScr.y + Math.sin(ang) * labelDist;

    const tagText = isCounting
      ? `#${idx + 1} ${item.team} (${(item.edgeDist * 100).toFixed(0)} cm)`
      : `CUTOFF (${(item.edgeDist * 100).toFixed(0)} cm)`;
    ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
    const tw = ctx.measureText(tagText).width + 14;
    roundRectPath(ctx, lx - tw * 0.5, ly - 10, tw, 20, 5);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.93)';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = isCounting ? '#fef08a' : '#fecaca';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tagText, lx, ly);
  });

  // Show left End Summary Plaque when the Stat Sheet drawer is not open
  if (state.activeDrawer === null) {
    const cardX = iceRect.x + 18;
    const cardY = iceRect.y + 126;
    const cardW = 436;
    const cardH = 186;

    roundRectPath(ctx, cardX, cardY, cardW, cardH, 10);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    ctx.fill();
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#d4a36a';
    ctx.fillText(
      state.phase === 'MATCH_OVER'
        ? 'FJORD & GRANITE CHAMPIONSHIP FINAL'
        : `END ${summary.completedEnd} OFFICIAL CALIPER MEASURE`,
      cardX + 20,
      cardY + 26
    );

    const headline =
      summary.points > 0
        ? `${summary.scoringTeam} SCORES +${summary.points} ${summary.points === 1 ? 'POINT' : 'POINTS'}!`
        : 'BLANK END — 0 TO 0';
    ctx.font = '900 24px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle =
      summary.points > 0 ? TEAMS[summary.scoringTeam].handleHighlight : '#e2e8f0';
    ctx.fillText(headline, cardX + 20, cardY + 62);

    ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(
      `SCORE: FJORD ${state.match.totals.FJORD} — ${state.match.totals.SKERRY} SKERRY  •  [TAB / 3] VIEW STAT SHEET`,
      cardX + 20,
      cardY + 99
    );

    ctx.font = '700 12.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#facc15';
    ctx.fillText(
      state.phase === 'MATCH_OVER'
        ? `CHAMPION: TEAM ${state.match.winnerTeam}!`
        : summary.points === 0
          ? `BLANK END: ${summary.nextHammer} RETAINS HAMMER FOR END ${state.match.currentEnd + 1}`
          : `HAMMER TRANSFERS TO ${summary.nextHammer} FOR END ${state.match.currentEnd + 1}`,
      cardX + 20,
      cardY + 127
    );

    roundRectPath(ctx, cardX + 20, cardY + 146, cardW - 40, 28, 6);
    ctx.fillStyle = '#eab308';
    ctx.fill();
    ctx.font = '900 12.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#111827';
    ctx.textAlign = 'center';
    ctx.fillText(
      state.phase === 'MATCH_OVER'
        ? 'CLICK OR PRESS [SPACE] FOR NEW MATCH'
        : `CLICK OR PRESS [SPACE] TO BEGIN END ${state.match.currentEnd + 1}`,
      cardX + cardW * 0.5,
      cardY + 160
    );
  }

  ctx.restore();
}
