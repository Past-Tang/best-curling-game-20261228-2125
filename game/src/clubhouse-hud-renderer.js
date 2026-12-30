// Clubhouse 8-end baseball scoreboard, split-time stopwatch HUD, 6-Rink/8-Skip/18-Drill drawer, and Club Stat Sheet.

import { VIEWPORT_LAYOUT } from './sheet-geometry.js';
import { computeSheetGlazeCoveragePct } from './glazed-ice-lanes.js';
import {
  TEAMS,
  getCurrentThrowingTeam,
  getRemainingStonesForTeam,
} from './match-rules.js';
import { CHAMPIONSHIP_RINKS, CLUB_AI_SKIPS } from './rinks-and-skips.js';
import { TACTICAL_SHOT_DRILLS } from './tactical-drills.js';
import {
  computeCurlerShootingPct,
  computeDrawToButtonMeanCm,
  computeHammerAndStealEfficiency,
} from './club-stat-sheet.js';
import { roundRectPath } from './rink-ice-renderer.js';
import { HUD_HIT_BOXES } from './controls-hud.js';

function drawHammerIcon(ctx, cx, cy, scale = 1, color = '#facc15') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.rotate(-0.42);
  ctx.fillStyle = '#d97706';
  ctx.fillRect(-2.2, -2, 4.4, 15);
  ctx.fillStyle = color;
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1.2;
  roundRectPath(ctx, -9.5, -9, 19, 8.5, 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function renderClubhouseScoreboardHeader(ctx, state, rink, skipProfile) {
  const { scoreboard } = VIEWPORT_LAYOUT;
  const match = state.match;

  const topGrad = ctx.createLinearGradient(0, 0, 0, scoreboard.h);
  topGrad.addColorStop(0, '#20140d');
  topGrad.addColorStop(0.5, '#2c1c12');
  topGrad.addColorStop(1, '#170e09');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, scoreboard.w, scoreboard.h);

  ctx.fillStyle = rink.palette.trimBrass;
  ctx.fillRect(0, scoreboard.h - 2.5, scoreboard.w, 2.5);

  // Left Club Crest & 3 Mode Tabs (TOUR | 18 DRILLS | STAT SHEET)
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '900 18.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#fef9c3';
  ctx.fillText('FJORD & GRANITE', 18, 22);

  ctx.font = '700 10.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = rink.palette.trimBrass;
  ctx.fillText(`VS SKIP ${skipProfile.name.toUpperCase()}`, 18, 43);

  drawHeaderPill(
    ctx,
    HUD_HIT_BOXES.tabTourBtn,
    'TOUR',
    state.gameMode === 'TOUR' && state.activeDrawer !== 'STATS' && state.activeDrawer !== 'DRILLS'
  );
  drawHeaderPill(
    ctx,
    HUD_HIT_BOXES.tabDrillsBtn,
    '18 DRILLS',
    state.gameMode === 'DRILLS' || state.activeDrawer === 'DRILLS'
  );
  drawHeaderPill(
    ctx,
    HUD_HIT_BOXES.tabStatsBtn,
    'STAT SHEET',
    state.activeDrawer === 'STATS'
  );

  // Center 8-End Clubhouse Baseball Scoreboard (x: 268..998, y: 6..94)
  const sbX = 268;
  const sbY = 6;
  const sbW = 730;
  const sbH = 88;

  roundRectPath(ctx, sbX, sbY, sbW, sbH, 8);
  ctx.fillStyle = '#0f1620';
  ctx.fill();
  ctx.strokeStyle = rink.palette.trimBrass;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  const endsToShow = Math.max(8, match.totalEnds);
  const colTeamX = sbX + 10;
  const colHammerX = sbX + 114;
  const endsStartX = sbX + 150;
  const endColW = Math.floor(304 / endsToShow);
  const colTotalX = endsStartX + endsToShow * endColW + 6;
  const colPipsX = colTotalX + 68;

  ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'left';
  ctx.fillText('CLUB TEAM', colTeamX + 4, sbY + 14);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#facc15';
  ctx.fillText('H', colHammerX + 16, sbY + 14);

  for (let e = 0; e < endsToShow; e++) {
    const cx = endsStartX + e * endColW + endColW * 0.5;
    const isCur = !match.matchComplete && match.currentEnd === e + 1;
    if (isCur) {
      roundRectPath(ctx, endsStartX + e * endColW + 2, sbY + 4, endColW - 4, sbH - 8, 5);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.fillStyle = isCur ? '#fef08a' : '#94a3b8';
    ctx.fillText(String(e + 1), cx, sbY + 14);
  }

  ctx.fillStyle = '#fef9c3';
  ctx.fillText('SCORE', colTotalX + 30, sbY + 14);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('STONES REMAINING', colPipsX + 4, sbY + 14);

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
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    ctx.fillStyle = team.handleColor;
    ctx.beginPath();
    ctx.arc(colTeamX + 13, y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.font = '800 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'left';
    ctx.fillText(team.name, colTeamX + 26, y + 1);

    if (match.hammerTeam === team.id) {
      drawHammerIcon(ctx, colHammerX + 16, y, 0.94, '#facc15');
    }

    ctx.textAlign = 'center';
    ctx.font = '800 15.5px "Segoe UI", system-ui, sans-serif';
    for (let e = 0; e < endsToShow; e++) {
      const cx = endsStartX + e * endColW + endColW * 0.5;
      const val = e < match.endScores[team.id].length ? match.endScores[team.id][e] : null;
      if (val !== null && val !== undefined) {
        ctx.fillStyle = val > 0 ? team.handleHighlight : '#64748b';
        ctx.fillText(String(val), cx, y + 1);
      } else if (!match.matchComplete && match.currentEnd === e + 1) {
        ctx.fillStyle = '#facc15';
        ctx.fillText('•', cx, y + 1);
      } else {
        ctx.fillStyle = '#334155';
        ctx.fillText('–', cx, y + 1);
      }
    }

    roundRectPath(ctx, colTotalX + 4, y - 12, 52, 24, 5);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    ctx.font = '900 18px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = team.handleHighlight;
    ctx.fillText(String(match.totals[team.id]), colTotalX + 30, y + 1);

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
        ctx.fillStyle = '#ffffff';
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

  // Right End, Hammer & Utility Box (x: 1008..1264, y: 6..94)
  const rbX = 1008;
  const rbY = 6;
  const rbW = 256;
  const rbH = 88;
  roundRectPath(ctx, rbX, rbY, rbW, rbH, 8);
  ctx.fillStyle = '#150f0b';
  ctx.fill();
  ctx.strokeStyle = rink.palette.trimBrass;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = '900 19px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#fef9c3';
  const endHeading =
    state.gameMode === 'DRILLS'
      ? `DRILL ${state.drillProgress.activeDrillIndex + 1} / 18`
      : match.matchComplete
        ? 'FINAL SCORE'
        : `END ${match.currentEnd} OF ${match.totalEnds}`;
  ctx.fillText(endHeading, rbX + 12, rbY + 21);

  roundRectPath(ctx, rbX + 12, rbY + 35, 146, 22, 5);
  ctx.fillStyle = TEAMS[match.hammerTeam].handleColor;
  ctx.fill();
  ctx.font = '900 11.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#111827';
  ctx.fillText(`HAMMER: ${match.hammerTeam}`, rbX + 20, rbY + 46);

  drawHeaderPill(ctx, HUD_HIT_BOXES.topHackCamBtn, 'HACK [V]', state.hackSplitView);

  const stoneNum = Math.min(match.totalStonesPerEnd, match.stonesDeliveredInEnd + 1);
  ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.textAlign = 'left';
  ctx.fillText(
    state.phase === 'END_SUMMARY'
      ? 'HOUSE MEASURED'
      : `STONE ${stoneNum} / ${match.totalStonesPerEnd}`,
    rbX + 12,
    rbY + 74
  );

  drawHeaderPill(ctx, HUD_HIT_BOXES.topSoundBtn, state.audio.muted ? 'MUTE' : 'SND', !state.audio.muted);
  drawHeaderPill(ctx, HUD_HIT_BOXES.topHelpBtn, '? [H]', state.helpOpen);
}

function drawHeaderPill(ctx, box, text, active) {
  roundRectPath(ctx, box.x, box.y, box.w, box.h, 5);
  ctx.fillStyle = active ? '#4a300a' : '#1e1611';
  ctx.fill();
  ctx.strokeStyle = active ? '#facc15' : '#855f37';
  ctx.lineWidth = active ? 1.7 : 1.2;
  ctx.stroke();

  ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = active ? '#fef08a' : '#e2e8f0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, box.x + box.w * 0.5, box.y + box.h * 0.5 + 0.5);
}

export function renderStopwatchAndControlsDeck(ctx, state, rink) {
  const controls = state.controls;
  const delivery = state.plannedDelivery;

  // Card 1: Skip Called-Shot Cycler & Handle Turn (x: 20..418, y: 684..788)
  drawDeckCard(ctx, 20, 684, 398, 104, rink.palette.trimBrass);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = rink.palette.trimBrass;
  ctx.fillText('CALLED SHOT [C]', 34, 700);

  // Clickable Called-Shot Selector Pill on top-right of Card 1
  const csBox = HUD_HIT_BOXES.calledShotBtn;
  roundRectPath(ctx, csBox.x, csBox.y, csBox.w, csBox.h, 5);
  ctx.fillStyle = '#1e293b';
  ctx.fill();
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.font = '800 10.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#fef08a';
  ctx.textAlign = 'center';
  ctx.fillText(`◀ ${state.currentCallLabel} ▶`, csBox.x + csBox.w * 0.5, csBox.y + csBox.h * 0.5 + 0.5);

  drawTurnButton(
    ctx,
    HUD_HIT_BOXES.inTurnBtn,
    'IN-TURN (CW ↻)',
    'CURLS DOWN / RIGHT',
    controls.turnDir > 0
  );
  drawTurnButton(
    ctx,
    HUD_HIT_BOXES.outTurnBtn,
    'OUT-TURN (CCW ↺)',
    'CURLS UP / LEFT',
    controls.turnDir < 0
  );

  // Card 2: Digital Split-Time Stopwatch & Weight / Sweep Gauge (x: 432..878, y: 684..788)
  drawDeckCard(ctx, 432, 684, 446, 104, rink.palette.trimBrass);
  const activeShooter = state.stones.find((s) => s.inPlay && s.isDeliveredShooter);

  ctx.textAlign = 'left';
  ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#38bdf8';

  if (state.phase === 'SLIDING' && activeShooter) {
    const bSplit = state.sweeper.backToHogSplitSec
      ? `${state.sweeper.backToHogSplitSec.toFixed(2)}s`
      : `${(state.sweeper.stopwatchElapsedSec * 0.42).toFixed(2)}s`;
    const hSplit = state.sweeper.hogToHogSplitSec
      ? `${state.sweeper.hogToHogSplitSec.toFixed(2)}s`
      : `${(delivery ? delivery.hogToHogSplitSec : 14.1).toFixed(2)}s`;
    ctx.fillText(`STOPWATCH ${bSplit} / ${hSplit}`, 450, 700);

    const curSpd = Math.hypot(activeShooter.vx, activeShooter.vy);
    const curlRate = state.sweeper.currentCurlRateDegPerM || 0;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fef9c3';
    ctx.fillText(
      `${curSpd.toFixed(2)} m/s • CURL ${curlRate.toFixed(1)}°/m • HEAT ${Math.round(state.sweeper.thermalFilm * 100)}%`,
      864,
      700
    );
  } else if (state.phase === 'END_SUMMARY' || state.phase === 'MATCH_OVER') {
    const sum = state.match.lastEndSummary;
    const resTxt = sum && sum.points > 0 ? `${sum.scoringTeam} SCORES +${sum.points}` : 'BLANK END (0 - 0)';
    ctx.fillText(`OFFICIAL MEASURE: ${resTxt}`, 450, 700);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fef9c3';
    ctx.fillText(`NEXT HAMMER: ${sum ? sum.nextHammer : state.match.hammerTeam}`, 864, 700);
  } else if (delivery) {
    ctx.fillText(
      `STOPWATCH ${delivery.backToHogSplitSec}s / ${delivery.hogToHogSplitSec}s`,
      450,
      700
    );
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fef9c3';
    ctx.fillText(
      `${delivery.zone.label} • ${delivery.speed.toFixed(2)} m/s`,
      864,
      700
    );
  }

  const wb = HUD_HIT_BOXES.weightBar;
  roundRectPath(ctx, wb.x, wb.y, wb.w, wb.h, 6);
  ctx.fillStyle = '#090f16';
  ctx.fill();

  if (state.phase === 'SLIDING') {
    const fillW = wb.w * Math.min(1, state.sweeper.thermalFilm);
    if (fillW > 2) {
      const sweepGrad = ctx.createLinearGradient(wb.x, 0, wb.x + wb.w, 0);
      sweepGrad.addColorStop(0, '#0284c7');
      sweepGrad.addColorStop(0.65, '#0ea5e9');
      sweepGrad.addColorStop(1, '#eab308');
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
        : 'GLIDING UNSWEPT — HOLD [SPACE] OR SCRUB MOUSE TO SWEEP!',
      wb.x + wb.w * 0.5,
      wb.y + wb.h * 0.5 + 0.5
    );
  } else {
    const segments = [
      { label: 'GUARD', frac: 0.18, color: '#0369a1' },
      { label: 'DRAW / TEE', frac: 0.24, color: '#15803d' },
      { label: 'RAISE', frac: 0.26, color: '#b45309' },
      { label: 'TAKEOUT', frac: 0.32, color: '#be123c' },
    ];
    let accX = wb.x;
    segments.forEach((seg) => {
      const sw = wb.w * seg.frac;
      ctx.fillStyle = seg.color;
      ctx.globalAlpha = 0.78;
      ctx.fillRect(accX + 1, wb.y + 2, sw - 2, wb.h - 4);
      ctx.globalAlpha = 1;
      ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(seg.label, accX + sw * 0.5, wb.y + wb.h * 0.5 + 0.5);
      accX += sw;
    });

    if (delivery) {
      const targetMarkerX = wb.x + delivery.weight01 * wb.w;
      ctx.fillStyle = '#fef08a';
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

  ctx.strokeStyle = rink.palette.trimBrass;
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, wb.x, wb.y, wb.w, wb.h, 6);
  ctx.stroke();

  HUD_HIT_BOXES.zoneButtons.forEach((zb, idx) => {
    const active = controls.weightPresetId === zb.id && state.phase === 'AIM';
    roundRectPath(ctx, zb.x, zb.y, zb.w, zb.h, 4);
    ctx.fillStyle = active ? '#4a300a' : '#16202c';
    ctx.fill();
    ctx.strokeStyle = active ? '#facc15' : '#475569';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.font = '800 9.8px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = active ? '#fef08a' : '#cbd5e1';
    ctx.textAlign = 'center';
    ctx.fillText(`[${idx + 1}] ${zb.id}`, zb.x + zb.w * 0.5, zb.y + zb.h * 0.5 + 0.5);
  });

  // Card 3: Primary Action Button & Shortcut Legend (x: 892..1260, y: 684..788)
  drawDeckCard(ctx, 892, 684, 368, 104, rink.palette.trimBrass);
  const ab = HUD_HIT_BOXES.primaryActionBtn;

  let btnLabel = 'HOLD [SPACE] / CLICK TO DELIVER';
  let btnBg = '#eab308';
  let btnFg = '#111827';

  if (state.phase === 'SLIDING') {
    if (state.isHumanTurn) {
      const sweepingNow = state.sweeper.active || state.sweeper.thermalFilm > 0.2;
      btnLabel = sweepingNow ? 'SWEEPING HARD! (RELEASE TO CURL)' : 'HOLD [SPACE] / MOUSE TO SWEEP!';
      btnBg = sweepingNow ? '#0284c7' : '#0369a1';
      btnFg = '#f8fafc';
    } else {
      btnLabel = 'SKIP DELIVERING... [N: FAST-FWD]';
      btnBg = '#991b1b';
      btnFg = '#fecaca';
    }
  } else if (state.phase === 'AI_THINKING') {
    btnLabel = `SKIP CALL: ${state.currentCallLabel}`;
    btnBg = '#991b1b';
    btnFg = '#fecaca';
  } else if (state.phase === 'END_SUMMARY' || state.phase === 'MATCH_OVER') {
    btnLabel = state.phase === 'MATCH_OVER' ? 'NEW MATCH [SPACE]' : 'START NEXT END [SPACE]';
    btnBg = '#15803d';
    btnFg = '#f8fafc';
  } else if (controls.charging) {
    btnLabel = 'RELEASE [SPACE] / MOUSE AT NOTCH!';
    btnBg = '#facc15';
    btnFg = '#111827';
  }

  roundRectPath(ctx, ab.x, ab.y, ab.w, ab.h, 8);
  ctx.fillStyle = btnBg;
  ctx.fill();
  ctx.strokeStyle = '#fef9c3';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.font = '900 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = btnFg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(btnLabel, ab.x + ab.w * 0.5, ab.y + ab.h * 0.5);

  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(
    'Mouse/WASD: Broom • Q/E: Turn • C: Shot • Tab: Stats • R: Retry',
    892 + 184,
    770
  );

  if (state.bannerTimer > 0 && state.bannerText) {
    const bw = 590;
    const bh = 34;
    const bx = (VIEWPORT_LAYOUT.logicalWidth - bw) * 0.5;
    const by = VIEWPORT_LAYOUT.iceRect.y + 10;
    roundRectPath(ctx, bx, by, bw, bh, 8);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '900 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#fef9c3';
    ctx.textAlign = 'center';
    ctx.fillText(state.bannerText, bx + bw * 0.5, by + bh * 0.5 + 0.5);
  }
}

function drawDeckCard(ctx, x, y, w, h, borderCol) {
  roundRectPath(ctx, x, y, w, h, 10);
  ctx.fillStyle = '#101720';
  ctx.fill();
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 1.8;
  ctx.stroke();
}

function drawTurnButton(ctx, box, title, sub, active) {
  roundRectPath(ctx, box.x, box.y, box.w, box.h, 7);
  ctx.fillStyle = active ? '#422c06' : '#18222e';
  ctx.fill();
  ctx.strokeStyle = active ? '#facc15' : '#475569';
  ctx.lineWidth = active ? 2.2 : 1.2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 12.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = active ? '#fef08a' : '#e2e8f0';
  ctx.fillText(title, box.x + box.w * 0.5, box.y + 20);

  ctx.font = '700 9.8px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = active ? '#facc15' : '#94a3b8';
  ctx.fillText(sub, box.x + box.w * 0.5, box.y + 39);
}

export function renderTourAndDrillsDrawer(ctx, state) {
  if (state.activeDrawer !== 'DRILLS') return;
  const x = 64;
  const y = 198;
  const w = 524;
  const h = 428;

  roundRectPath(ctx, x, y, w, h, 10);
  ctx.fillStyle = 'rgba(13, 20, 30, 0.95)';
  ctx.fill();
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Top Tour Selector Row: 6 Championship Rinks & 8 Named AI Skips
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '900 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#fef9c3';
  ctx.fillText('18 TACTICAL SHOT DRILLS  &  6-RINK / 8-SKIP TOUR', x + 16, y + 20);

  drawDrawerButton(ctx, HUD_HIT_BOXES.drawerCloseBtn, 'PLAY ICE ✕', true);

  const rink = CHAMPIONSHIP_RINKS[state.activeRinkIndex];
  const skip = CLUB_AI_SKIPS[state.activeSkipIndex];

  drawDrawerButton(
    ctx,
    HUD_HIT_BOXES.cycleRinkBtn,
    `RINK (${state.activeRinkIndex + 1}/6): ${rink.name.toUpperCase()} ▸`,
    false
  );
  drawDrawerButton(
    ctx,
    HUD_HIT_BOXES.cycleSkipBtn,
    `SKIP (${state.activeSkipIndex + 1}/8): ${skip.name.toUpperCase()} (${skip.elo}) ▸`,
    false
  );

  // 18-Drill 3x6 Grid (x: 78..574, y: 278..542)
  const cols = 3;
  const cellW = 160;
  const cellH = 40;
  const gridX = x + 14;
  const gridY = y + 80;

  TACTICAL_SHOT_DRILLS.forEach((drill, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = gridX + col * (cellW + 8);
    const cy = gridY + row * (cellH + 5);
    const isSel = state.drillProgress.activeDrillIndex === idx && state.gameMode === 'DRILLS';
    const stars = state.drillProgress.starsByDrillId[drill.id] || 0;

    roundRectPath(ctx, cx, cy, cellW, cellH, 6);
    ctx.fillStyle = isSel ? '#422c06' : '#182434';
    ctx.fill();
    ctx.strokeStyle = isSel ? '#facc15' : stars > 0 ? '#eab308' : '#334155';
    ctx.lineWidth = isSel ? 2.0 : 1.1;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = '800 10.2px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = isSel ? '#fef9c3' : '#f1f5f9';
    const shortTitle = drill.title.length > 22 ? `${drill.title.slice(0, 21)}…` : drill.title;
    ctx.fillText(shortTitle, cx + 8, cy + 14);

    ctx.font = '700 9.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(drill.category, cx + 8, cy + 29);

    ctx.textAlign = 'right';
    ctx.font = '900 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = stars > 0 ? '#facc15' : '#475569';
    ctx.fillText(`${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`, cx + cellW - 7, cy + 29);
  });

  // Selected Drill Briefing Footer inside Drawer
  const curDrill = TACTICAL_SHOT_DRILLS[state.drillProgress.activeDrillIndex];
  const footY = y + 356;
  roundRectPath(ctx, x + 14, footY, w - 28, 58, 7);
  ctx.fillStyle = '#091019';
  ctx.fill();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = '800 11.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#fef08a';
  ctx.fillText(`ACTIVE PUZZLE: ${curDrill.title.toUpperCase()}`, x + 24, footY + 18);
  ctx.font = '700 10.8px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(curDrill.goalText, x + 24, footY + 40);
}

export function renderClubStatSheetDrawer(ctx, state) {
  if (state.activeDrawer !== 'STATS') return;
  const x = 64;
  const y = 198;
  const w = 524;
  const h = 428;

  roundRectPath(ctx, x, y, w, h, 10);
  ctx.fillStyle = 'rgba(13, 20, 30, 0.95)';
  ctx.fill();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '900 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#fef9c3';
  ctx.fillText('FJORD & GRANITE — OFFICIAL CLUB STAT SHEET', x + 18, y + 22);
  drawDrawerButton(ctx, HUD_HIT_BOXES.drawerCloseBtn, 'CLOSE [TAB]', false);

  const fjordPct = computeCurlerShootingPct(state.statSheet, 'FJORD');
  const skerryPct = computeCurlerShootingPct(state.statSheet, 'SKERRY');
  const fjordCm = computeDrawToButtonMeanCm(state.statSheet, 'FJORD');
  const skerryCm = computeDrawToButtonMeanCm(state.statSheet, 'SKERRY');
  const fjordEff = computeHammerAndStealEfficiency(state.statSheet, 'FJORD');
  const skerryEff = computeHammerAndStealEfficiency(state.statSheet, 'SKERRY');
  const glazePct = computeSheetGlazeCoveragePct(state.glazeGrid);

  // Team Accuracy Comparison Bars (x + 18..x + 332)
  const rows = [
    { label: 'OVERALL SHOOTING % (WCF 0-4)', f: `${fjordPct.overallPct}%`, s: `${skerryPct.overallPct}%`, fv: fjordPct.overallPct / 100 },
    { label: 'DRAW & FREEZE PRECISION', f: `${fjordPct.drawPct}%`, s: `${skerryPct.drawPct}%`, fv: fjordPct.drawPct / 100 },
    { label: 'TAKEOUT & PEEL EXECUTION', f: `${fjordPct.takeoutPct}%`, s: `${skerryPct.takeoutPct}%`, fv: fjordPct.takeoutPct / 100 },
    { label: 'MEAN DRAW-TO-BUTTON DIST', f: `${fjordCm} cm`, s: `${skerryCm} cm`, fv: Math.max(0.15, 1 - fjordCm / 150) },
    { label: 'HAMMER CONVERSION / STEAL %', f: `${fjordEff.hammerConversionPct}% / ${fjordEff.stealEfficiencyPct}%`, s: `${skerryEff.hammerConversionPct}% / ${skerryEff.stealEfficiencyPct}%`, fv: 0.72 },
  ];

  rows.forEach((r, idx) => {
    const ry = y + 60 + idx * 46;
    ctx.font = '800 10.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'left';
    ctx.fillText(r.label, x + 18, ry);

    ctx.fillStyle = '#fef08a';
    ctx.fillText(`FJORD: ${r.f}`, x + 18, ry + 18);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fca5a5';
    ctx.fillText(`SKERRY: ${r.s}`, x + 330, ry + 18);

    roundRectPath(ctx, x + 18, ry + 28, 312, 7, 3.5);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    roundRectPath(ctx, x + 18, ry + 28, Math.max(12, 312 * r.fv), 7, 3.5);
    ctx.fillStyle = '#facc15';
    ctx.fill();
  });

  // Right Mini Shot-Scatter Bullseye Target (x + 354..x + 506, y + 56..y + 240)
  const tcx = x + 430;
  const tcy = y + 148;
  const tr = 70;
  ctx.fillStyle = '#1d4ed8';
  ctx.beginPath();
  ctx.arc(tcx, tcy, tr, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(tcx, tcy, tr * 0.66, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(tcx, tcy, tr * 0.33, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(tcx, tcy, 8, 0, Math.PI * 2);
  ctx.fill();

  for (const sh of state.statSheet.shots.slice(-14)) {
    const px = tcx + Math.max(-tr + 5, Math.min(tr - 5, (sh.relPinX / 1.83) * tr));
    const py = tcy + Math.max(-tr + 5, Math.min(tr - 5, (sh.relPinY / 1.83) * tr));
    ctx.fillStyle = TEAMS[sh.team].handleColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(px, py, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#bae6fd';
  ctx.textAlign = 'center';
  ctx.fillText('SHOT LANDING SCATTER', tcx, y + 236);
  ctx.fillStyle = '#fde047';
  ctx.fillText(`SWEPT CARRY: +${fjordEff.totalSweepCarryMeters}m`, tcx, y + 254);
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText(`SHEET GLAZE: ${glazePct}%`, tcx, y + 271);

  // Recent Shot-by-Shot Scorecard Log at bottom of Stat Sheet
  const logY = y + 294;
  roundRectPath(ctx, x + 16, logY, w - 32, 120, 7);
  ctx.fillStyle = '#091019';
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = '800 10.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('RECENT DELIVERED SHOT TELEMETRY (END • CALL • SPLIT • PIN • WCF)', x + 26, logY + 17);

  const recent = state.statSheet.shots.slice(-4);
  recent.forEach((sh, i) => {
    const ly = logY + 39 + i * 21;
    ctx.fillStyle = TEAMS[sh.team].handleHighlight;
    ctx.font = '700 10.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      `E${sh.end} #${sh.stoneNumber} ${sh.team.padEnd(6, ' ')}  ${sh.callLabel.slice(0, 18).padEnd(18, ' ')}  ${sh.splitTimeSec.toFixed(2)}s   ${String(sh.distToPinCm).padStart(3, ' ')} cm   ${sh.wcfPoints}/4 (${sh.wcfPoints * 25}%)`,
      x + 26,
      ly
    );
  });
}

function drawDrawerButton(ctx, box, label, highlight) {
  roundRectPath(ctx, box.x, box.y, box.w, box.h, 5);
  ctx.fillStyle = highlight ? '#eab308' : '#1e293b';
  ctx.fill();
  ctx.strokeStyle = highlight ? '#fef9c3' : '#64748b';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = highlight ? '#111827' : '#f1f5f9';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, box.x + box.w * 0.5, box.y + box.h * 0.5 + 0.5);
}

export function renderHelpRulesOverlay(ctx, state) {
  if (!state.helpOpen) return;
  ctx.save();
  ctx.fillStyle = 'rgba(10, 15, 22, 0.80)';
  ctx.fillRect(0, 0, 1280, 800);

  const mw = 760;
  const mh = 446;
  const mx = (1280 - mw) * 0.5;
  const my = (800 - mh) * 0.5;

  roundRectPath(ctx, mx, my, mw, mh, 14);
  ctx.fillStyle = '#151f2b';
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '900 21px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#fef9c3';
  ctx.fillText('FJORD & GRANITE — GLAZED ICE PHYSICS, DRILLS & CONTROLS', mx + 28, my + 36);

  const lines = [
    '• PERSISTENT GLAZED SWEEP LANES: Sweeping melts pebble tops into lasting fast-lanes on the ice.',
    '  Glazed tracks stay up to +13.5% faster and 22% straighter all end for BOTH teams!',
    '• SKIP BROOM & 12 CALLED SHOTS: Move mouse on ice (or WASD/Arrows). Press [C] to cycle called shots,',
    '  [Q / E] or Right-Click to flip IN-TURN (CW) vs OUT-TURN (CCW), and [V] for Split Hack Release Cam.',
    '• WEIGHT & SWEEPING: Hold & release [SPACE / Left-Click] at the Gold Notch (or [ENTER] for exact weight).',
    '  While sliding, hold [SPACE / W / Left-Click] or scrub the mouse rapidly to sweep!',
    '• 3 COMPLETE MODES: Click [TOUR] (8-End Match across 6 Rinks vs 8 AI Skips), [18 DRILLS] (18 Tactical',
    '  Last-Stone Puzzles with 3★ medals), or [STAT SHEET] / [TAB] (Live WCF Shooting % & Scatter Telemetry).',
    '• OFFICIAL RULES: 5-Rock Free Guard Zone protection, Hog-Line sensor check, and Blank-End Hammer retention.',
  ];

  ctx.font = '600 13.8px "Segoe UI", system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillStyle = line.startsWith('•') ? '#fef08a' : '#cbd5e1';
    ctx.fillText(line, mx + 28, my + 82 + i * 31);
  });

  roundRectPath(ctx, mx + 230, my + mh - 50, 300, 34, 8);
  ctx.fillStyle = '#eab308';
  ctx.fill();
  ctx.font = '900 13.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#111827';
  ctx.textAlign = 'center';
  ctx.fillText('CLICK OR PRESS [SPACE / H] TO RESUME', mx + mw * 0.5, my + mh - 33);
  ctx.restore();
}
