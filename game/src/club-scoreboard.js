// Hanging dark-green & cream cumulative curling club end-board, hammer peg, wool pennants, and pine skip bench rail.

import { countRemainingTeamStones, getThrowingTeam } from './end-rules.js';

function fillRound(ctx, sheet, x, y, w, h, r, fill, stroke = null, lw = 1.5) {
  sheet.roundRect(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

function disc(ctx, x, y, r, fill, stroke = null) {
  ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
}

function putText(ctx, txt, x, y, font, color, align = 'center') {
  ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(txt, x, y);
}

export function drawHangingClubEndBoard(ctx, state) {
  const { sheet, match } = state, rink = sheet.rinks[state.activeRinkIndex], skip = sheet.skips[state.activeSkipIndex];
  for (const ix of [266, 1014]) { ctx.fillStyle = '#1c1917'; ctx.fillRect(ix - 5, 0, 10, 18); disc(ctx, ix, 11, 2.5, '#a8a29e'); }

  drawWoolClubPennant(ctx, sheet, 18, 12, 176, 104, rink.boardGreen, [
    ['FJORD & GRANITE', `700 15.5px ${FG}`, '#f4efe2', 28],
    ['NORDIC CURLING HALL', `700 10px ${FU}`, '#eab308', 49],
    [`VS ${skip.name.toUpperCase()}`, `700 10.5px ${FU}`, '#e7dcc8', 72],
    [skip.club.toUpperCase(), `700 9.5px ${FU}`, '#cbd5e1', 90],
  ]);

  const stoneNum = Math.min(match.totalStonesPerEnd, match.stonesDeliveredInEnd + 1);
  const endTitle = state.gameMode === 'DRILLS' ? `DRILL ${state.drills.activeIndex + 1} / 18` : match.matchComplete ? 'FINAL END' : `END ${match.currentEnd} OF ${match.totalEnds}`;
  drawCarvedEndPlaque(ctx, state, 1086, 12, 176, 104, endTitle, stoneNum);

  const bx = 206, by = 8, bw = 868, bh = 112;
  fillRound(ctx, sheet, bx, by, bw, bh, 8, '#5c3a20');
  fillRound(ctx, sheet, bx + 5, by + 5, bw - 10, bh - 10, 5, rink.boardGreen, '#d6b377', 1.8);

  const throwing = getThrowingTeam(match);
  for (const { team, cy, pipY } of [{ team: sheet.teams.FJORD, cy: by + 31, pipY: by + 48 }, { team: sheet.teams.SKERRY, cy: by + 81, pipY: by + 98 }]) {
    if (!match.matchComplete && state.phase !== 'END_SUMMARY' && throwing === team.id) {
      fillRound(ctx, sheet, bx + 12, cy - 15, 148, 37, 4, 'rgba(244, 239, 226, 0.12)', team.handle, 1.5);
    }
    disc(ctx, bx + 26, cy - 2, 8.5, '#2d3748');
    disc(ctx, bx + 26, cy - 2, 5.2, team.handle);
    putText(ctx, team.name, bx + 41, cy - 1, `800 19px ${FGU}`, '#f4efe2', 'left');
    const rem = state.phase === 'END_SUMMARY' ? 0 : countRemainingTeamStones(match, team.id);
    for (let p = 0; p < match.stonesPerTeam; p++) {
      disc(ctx, bx + 24 + p * 16.5, pipY, 4.8, p < rem ? team.handle : 'rgba(244, 239, 226, 0.15)', p < rem ? '#0f172a' : null);
    }
  }

  ctx.strokeStyle = 'rgba(244, 239, 226, 0.22)'; ctx.lineWidth = 1; ctx.beginPath();
  ctx.moveTo(bx + 162, by + 10); ctx.lineTo(bx + 162, by + bh - 10);
  ctx.moveTo(bx + 232, by + 10); ctx.lineTo(bx + 232, by + bh - 10); ctx.stroke();

  drawHammerPeg(ctx, bx + 197, by + 35, match.hammerTeam === 'FJORD', sheet);
  drawHammerPeg(ctx, bx + 197, by + 84, match.hammerTeam === 'SKERRY', sheet);

  const railX = bx + 244, colW = 35, railMidY = by + 56;
  fillRound(ctx, sheet, railX - 4, railMidY - 12, colW * 13 + 8, 24, 4, '#132820');
  for (let n = 1; n <= 12; n++) putText(ctx, String(n), railX + (n - 0.5) * colW, railMidY + 0.5, `800 13.5px ${FG}`, '#f4efe2');
  putText(ctx, 'BLK', railX + 12.5 * colW, railMidY + 0.5, `800 10px ${FU}`, '#d6b377');

  let cumF = 0, cumS = 0, blankStack = 0;
  for (let e = 0; e < match.endScores.FJORD.length; e++) {
    const fp = match.endScores.FJORD[e], sp = match.endScores.SKERRY[e];
    if (fp === null && sp === null) continue;
    if ((fp || 0) > 0) { cumF += fp; hangCumulativeEndTile(ctx, railX + (Math.min(12, cumF) - 0.5) * colW, by + 26, e + 1, '#fef08a', sheet); }
    else if ((sp || 0) > 0) { cumS += sp; hangCumulativeEndTile(ctx, railX + (Math.min(12, cumS) - 0.5) * colW, by + 86, e + 1, '#fecaca', sheet); }
    else hangCumulativeEndTile(ctx, railX + 12.5 * colW, blankStack++ % 2 === 0 ? by + 26 : by + 86, e + 1, '#e7dcc8', sheet);
  }
  if (!match.matchComplete && state.phase !== 'END_SUMMARY') putText(ctx, `PLAYING END ${match.currentEnd}`, railX + 6 * colW, by + 102, `800 10px ${FU}`, '#eab308');

  const scoreBoxX = bx + 712;
  ctx.strokeStyle = 'rgba(244, 239, 226, 0.24)'; ctx.beginPath(); ctx.moveTo(scoreBoxX - 8, by + 10); ctx.lineTo(scoreBoxX - 8, by + bh - 10); ctx.stroke();
  drawLargeScoreSlate(ctx, sheet, scoreBoxX, by + 11, 142, 42, match.totals.FJORD, '#fef08a');
  drawLargeScoreSlate(ctx, sheet, scoreBoxX, by + 59, 142, 42, match.totals.SKERRY, '#fca5a5');
}

export function hangCumulativeEndTile(ctx, cx, cy, endNum, bgTint, sheet) {
  fillRound(ctx, sheet, cx - 12, cy - 11, 24, 22, 3.5, bgTint, '#3b2414', 1.3);
  disc(ctx, cx, cy - 7, 1.7, '#5c3a20');
  putText(ctx, String(endNum), cx, cy + 2.5, `900 12.5px ${FG}`, '#1c1917');
}

export function drawHammerPeg(ctx, cx, cy, hasHammer, sheet) {
  disc(ctx, cx, cy - 8, 3.2, '#0f172a');
  if (!hasHammer) {
    ctx.strokeStyle = 'rgba(244, 239, 226, 0.18)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(cx, cy + 2, 11, 0, Math.PI * 2); ctx.stroke();
    return;
  }
  ctx.save(); ctx.translate(cx, cy - 2); ctx.rotate(-0.35);
  fillRound(ctx, sheet, -2.8, -3, 5.6, 20, 2, '#b45309');
  fillRound(ctx, sheet, -13, -11, 26, 10.5, 2.5, '#facc15', '#451a03', 1.5);
  ctx.restore();
  putText(ctx, 'HAMMER', cx, cy + 17, `900 9.5px ${FU}`, '#fde047');
}

export function drawSkipBenchRail(ctx, state) {
  const { sheet, controls, benchBoxes: boxes, plannedDelivery: plan } = state;
  const rink = sheet.rinks[state.activeRinkIndex], sweeper = state.glazeState.sweeper;
  for (const [x, w] of [[26, 372], [410, 460], [882, 372]]) fillRound(ctx, sheet, x, 688, w, 102, 9, '#362113', rink.timberLight, 2);

  putText(ctx, 'HANDLE TURN [Q/E]', 40, 705, `800 11px ${FG}`, '#f4efe2', 'left');
  const cs = boxes.calledShotBtn;
  fillRound(ctx, sheet, cs.x, cs.y, cs.w, cs.h, 4, rink.boardGreen, '#d6b377', 1.2);
  putText(ctx, `◀ ${state.currentCallLabel} ▶`, cs.x + cs.w * 0.5, cs.y + cs.h * 0.5 + 0.5, `800 10px ${FU}`, '#fef08a');
  drawBenchTurnLever(ctx, sheet, boxes.inTurnBtn, 'IN-TURN (CW ↻)', 'CURLS DOWN / RIGHT', controls.turnDir > 0);
  drawBenchTurnLever(ctx, sheet, boxes.outTurnBtn, 'OUT-TURN (CCW ↺)', 'CURLS UP / LEFT', controls.turnDir < 0);

  const shooter = state.stones.find((s) => s.inPlay && s.isDeliveredShooter);
  if (state.phase === 'SLIDING' && shooter) {
    putText(ctx, `GLIDE ${Math.hypot(shooter.vx, shooter.vy).toFixed(2)} m/s  ·  SPLIT ${sweeper.hogToHogSec || (plan ? plan.splitSec : 14.2)}s`, 424, 705, `800 11px ${FG}`, '#f4efe2', 'left');
    putText(ctx, `FILM HEAT ${Math.round(sweeper.thermalFilm * 100)}%`, 856, 705, `800 11px ${FG}`, '#fef08a', 'right');
  } else if (state.phase === 'END_SUMMARY' || state.phase === 'MATCH_OVER') {
    const sum = state.match.lastEndSummary;
    putText(ctx, `OFFICIAL MEASURE: ${sum && sum.points > 0 ? `${sum.scoringTeam} SCORES +${sum.points}` : 'BLANK END'}`, 424, 705, `800 11px ${FG}`, '#f4efe2', 'left');
    putText(ctx, `NEXT HAMMER: ${sum ? sum.nextHammer : state.match.hammerTeam}`, 856, 705, `800 11px ${FG}`, '#fef08a', 'right');
  } else if (plan) {
    putText(ctx, `WEIGHT & SPLIT  ·  ${plan.zoneLabel}`, 424, 705, `800 11px ${FG}`, '#f4efe2', 'left');
    putText(ctx, `${plan.speed.toFixed(2)} m/s  (${plan.splitSec}s HOG-TO-HOG)`, 856, 705, `800 11px ${FG}`, '#fef08a', 'right');
  }

  const wb = boxes.weightBar;
  fillRound(ctx, sheet, wb.x, wb.y, wb.w, wb.h, 5, '#1f140d');
  if (state.phase === 'SLIDING') {
    const fillW = wb.w * Math.min(1, sweeper.thermalFilm);
    if (fillW > 2) fillRound(ctx, sheet, wb.x, wb.y, fillW, wb.h, 5, '#1d6f8a');
    putText(ctx, sweeper.thermalFilm > 0.15 ? `SWEEPING · +${Math.max(0.4, sweeper.carryGainMeters).toFixed(1)}m CARRY · -${Math.max(12, sweeper.curlHoldPct)}% CURL` : 'GLIDING UNSWEPT — HOLD [SPACE] OR SCRUB MOUSE TO SWEEP', wb.x + wb.w * 0.5, wb.y + wb.h * 0.5 + 0.5, `800 11.5px ${FU}`, '#f4efe2');
  } else {
    let ax = wb.x;
    for (const [lbl, frac, col] of [['GUARD', 0.18, '#24557a'], ['DRAW / TEE', 0.24, '#1d5c42'], ['RAISE', 0.26, '#9a581c'], ['TAKEOUT', 0.32, '#992b24']]) {
      const zw = wb.w * frac;
      ctx.fillStyle = col; ctx.fillRect(ax + 1, wb.y + 2, zw - 2, wb.h - 4);
      putText(ctx, lbl, ax + zw * 0.5, wb.y + wb.h * 0.5 + 0.5, `800 10px ${FU}`, '#f4efe2');
      ax += zw;
    }
    if (plan) {
      ctx.fillStyle = '#fef08a'; ctx.fillRect(wb.x + plan.weight01 * wb.w - 3, wb.y - 3, 6, wb.h + 6);
      if (controls.charging) {
        const cx = wb.x + controls.chargeWeight01 * wb.w;
        ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#1c1917'; ctx.lineWidth = 2;
        ctx.fillRect(cx - 4, wb.y - 5, 8, wb.h + 10); ctx.strokeRect(cx - 4, wb.y - 5, 8, wb.h + 10);
      }
    }
  }
  ctx.strokeStyle = '#d6b377'; ctx.lineWidth = 1.5; sheet.roundRect(ctx, wb.x, wb.y, wb.w, wb.h, 5); ctx.stroke();
  boxes.zoneButtons.forEach((zb, idx) => drawSmallWoodBtn(ctx, sheet, zb, `[${idx + 1}] ${zb.id}`, controls.weightPresetId === zb.id && state.phase === 'AIM'));

  const ab = boxes.primaryActionBtn;
  let actLabel = 'HOLD [SPACE] / CLICK TO DELIVER', actBg = '#ca8a04', actFg = '#1c1917';
  if (state.phase === 'SLIDING') {
    actLabel = state.isHumanTurn ? (sweeper.active || sweeper.thermalFilm > 0.2 ? 'SWEEPING HARD! (RELEASE TO CURL)' : 'HOLD [SPACE] / MOUSE TO SWEEP!') : 'OPPONENT DELIVERING... [N: SKIP]';
    actBg = state.isHumanTurn ? '#1d5c42' : '#793e33'; actFg = '#f4efe2';
  } else if (state.phase === 'AI_THINKING') { actLabel = `SKIP CALL: ${state.currentCallLabel}`; actBg = '#793e33'; actFg = '#f4efe2'; }
  else if (state.phase === 'END_SUMMARY' || state.phase === 'MATCH_OVER') { actLabel = state.phase === 'MATCH_OVER' ? 'NEW MATCH [SPACE]' : 'NEXT END [SPACE]'; actBg = '#1d5c42'; actFg = '#f4efe2'; }
  else if (controls.charging) { actLabel = 'RELEASE AT GOLD WEIGHT MARK!'; actBg = '#eab308'; }

  fillRound(ctx, sheet, ab.x, ab.y, ab.w, ab.h, 7, actBg, '#f4efe2', 1.6);
  putText(ctx, actLabel, ab.x + ab.w * 0.5, ab.y + ab.h * 0.5 + 0.5, `900 13.5px ${FU}`, actFg);

  drawSmallWoodBtn(ctx, sheet, boxes.benchSplitBtn, 'SPLIT [V]', state.hackSplitView);
  drawSmallWoodBtn(ctx, sheet, boxes.benchDrillsBtn, 'DRILLS [G]', state.activeDrawer === 'DRILLS');
  drawSmallWoodBtn(ctx, sheet, boxes.benchStatsBtn, 'STATS [TAB]', state.activeDrawer === 'STATS');
  drawSmallWoodBtn(ctx, sheet, boxes.benchTourBtn, 'RINKS [K]', false);

  if (state.bannerTimer > 0 && state.bannerText) {
    ctx.font = `800 13px ${FU}`;
    const tw = Math.max(420, ctx.measureText(state.bannerText).width + 44);
    fillRound(ctx, sheet, (1280 - tw) * 0.5, 174, tw, 32, 6, '#1d3b2f', '#eab308', 2);
    putText(ctx, state.bannerText, 640, 190.5, `800 13px ${FU}`, '#f4efe2');
  }
}

export function drawOptionalBenchModal(ctx, state, drillList, statsSummaryFn) {
  const { sheet, benchBoxes: boxes } = state;
  if (state.activeDrawer === 'DRILLS') {
    drawModalFrame(ctx, sheet, 64, 196, 524, 432, '18 TACTICAL DRILLS & 6-RINK TOUR', boxes.drawerCloseBtn);
    drawSmallWoodBtn(ctx, sheet, boxes.cycleRinkBtn, `RINK: ${sheet.rinks[state.activeRinkIndex].name.toUpperCase()} ▸`, false);
    drawSmallWoodBtn(ctx, sheet, boxes.cycleSkipBtn, `SKIP: ${sheet.skips[state.activeSkipIndex].name.toUpperCase()} ▸`, false);
    drillList.forEach((d, idx) => {
      const cx = 78 + (idx % 3) * 168, cy = 278 + Math.floor(idx / 3) * 45;
      const sel = state.gameMode === 'DRILLS' && state.drills.activeIndex === idx, stars = state.drills.starsById[d.id] || 0;
      fillRound(ctx, sheet, cx, cy, 160, 40, 5, sel ? '#4a3214' : '#182b24', sel ? '#eab308' : '#5c7368', sel ? 2 : 1);
      putText(ctx, d.title.slice(0, 21), cx + 7, cy + 14, `800 10px ${FU}`, '#f4efe2', 'left');
      putText(ctx, d.cat, cx + 7, cy + 29, `800 10px ${FU}`, '#d6b377', 'left');
      putText(ctx, `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`, cx + 153, cy + 29, `800 10px ${FU}`, '#eab308', 'right');
    });
    putText(ctx, drillList[state.drills.activeIndex].goal, 80, 588, `800 11.5px ${FU}`, '#fef08a', 'left');
  } else if (state.activeDrawer === 'STATS') {
    drawModalFrame(ctx, sheet, 64, 196, 524, 432, 'CLUB STAT SHEET (WCF 0-4 TELEMETRY)', boxes.drawerCloseBtn);
    const f = statsSummaryFn(state.statSheet, 'FJORD'), s = statsSummaryFn(state.statSheet, 'SKERRY');
    [
      ['OVERALL SHOOTING %', `${f.overallPct}%`, `${s.overallPct}%`], ['DRAW & FREEZE %', `${f.drawPct}%`, `${s.drawPct}%`],
      ['TAKEOUT & PEEL %', `${f.takeoutPct}%`, `${s.takeoutPct}%`], ['MEAN DRAW TO PIN', `${f.meanCm} cm`, `${s.meanCm} cm`],
      ['HAMMER / STEAL %', `${f.hammerConv}% / ${f.stealPct}%`, `${s.hammerConv}% / ${s.stealPct}%`], ['TOTAL SWEPT CARRY', `+${f.carryTotal} m`, `+${s.carryTotal} m`],
    ].forEach(([lbl, fv, sv], i) => {
      const ry = 262 + i * 54;
      putText(ctx, lbl, 86, ry, `800 11px ${FG}`, '#d6b377', 'left');
      putText(ctx, `FJORD: ${fv}`, 86, ry + 20, `800 14px ${FU}`, '#fef08a', 'left');
      putText(ctx, `SKERRY: ${sv}`, 564, ry + 20, `800 14px ${FU}`, '#fca5a5', 'right');
    });
  }
  if (state.helpOpen) {
    ctx.fillStyle = 'rgba(18, 12, 8, 0.78)'; ctx.fillRect(0, 0, 1280, 800);
    drawModalFrame(ctx, sheet, 280, 190, 720, 390, 'FJORD & GRANITE — CURLING RULES & CONTROLS', null);
    [
      '• AIM & CURL: Move mouse on ice (or WASD/Arrows). [Q/E] or Right-Click flips In-Turn / Out-Turn.',
      '• DELIVER: Hold & release [SPACE] or Left-Click on DELIVER button (or Double-Click / [ENTER]).',
      '• SWEEPING: Hold [SPACE / W / Left-Click] or scrub mouse while sliding to hold line & add +2.1m carry.',
      '• 5-ROCK FREE GUARD ZONE: Opponent guards outside the house cannot be removed on stones 1 to 5.',
      '• BENCH MODES: [V] Split Hack Cam · [G] 18 Tactical Drills · [TAB] Club Stat Sheet · [K] 6 Rinks · [R] Reset.',
    ].forEach((l, i) => putText(ctx, l, 306, 260 + i * 52, `600 14px ${FU}`, '#f4efe2', 'left'));
  }
}

function drawWoolClubPennant(ctx, sheet, x, y, w, h, green, lines) {
  fillRound(ctx, sheet, x, y, w, h, 7, green, '#d6b377', 2);
  for (const [txt, font, col, dy] of lines) putText(ctx, txt, x + w * 0.5, y + dy, font, col);
}

function drawCarvedEndPlaque(ctx, state, x, y, w, h, endTitle, stoneNum) {
  const { sheet, benchBoxes } = state;
  fillRound(ctx, sheet, x, y, w, h, 7, '#382213', '#d6b377', 2);
  putText(ctx, endTitle, x + w * 0.5, y + 26, `900 19px ${FG}`, '#f4efe2');
  putText(ctx, state.phase === 'END_SUMMARY' ? 'OFFICIAL MEASURE' : `STONE ${stoneNum} OF ${state.match.totalStonesPerEnd}`, x + w * 0.5, y + 54, `800 12.5px ${FU}`, '#fef08a');
  putText(ctx, `${state.match.totalEnds}-END [F]`, x + 12, y + 92, `700 10.5px ${FU}`, '#e7dcc8', 'left');
  drawSmallWoodBtn(ctx, sheet, benchBoxes.topSoundBtn, state.audio.muted ? 'MUTE' : 'SND', !state.audio.muted);
  drawSmallWoodBtn(ctx, sheet, benchBoxes.topHelpBtn, '? [H]', state.helpOpen);
}

function drawLargeScoreSlate(ctx, sheet, x, y, w, h, score, digitColor) {
  fillRound(ctx, sheet, x, y, w, h, 6, '#12261e', 'rgba(214, 179, 119, 0.55)', 1.4);
  putText(ctx, 'SCORE', x + 12, y + h * 0.5, `800 10px ${FG}`, '#d6b377', 'left');
  putText(ctx, String(score), x + w - 16, y + h * 0.5 + 2, `900 38px ${FGU}`, digitColor, 'right');
}

function drawBenchTurnLever(ctx, sheet, box, title, sub, active) {
  fillRound(ctx, sheet, box.x, box.y, box.w, box.h, 6, active ? '#1d3b2f' : '#26170d', active ? '#eab308' : '#78553a', active ? 2.2 : 1.2);
  putText(ctx, title, box.x + box.w * 0.5, box.y + 20, `800 12px ${FU}`, active ? '#fef08a' : '#e7dcc8');
  putText(ctx, sub, box.x + box.w * 0.5, box.y + 40, `700 9.5px ${FU}`, active ? '#d6b377' : '#a89988');
}

function drawSmallWoodBtn(ctx, sheet, box, text, active) {
  fillRound(ctx, sheet, box.x, box.y, box.w, box.h, 4, active ? '#1d3b2f' : '#26170d', active ? '#eab308' : '#855f3c', 1.2);
  putText(ctx, text, box.x + box.w * 0.5, box.y + box.h * 0.5 + 0.5, `800 9.8px ${FU}`, active ? '#fef08a' : '#f4efe2');
}

function drawModalFrame(ctx, sheet, x, y, w, h, title, closeBox) {
  fillRound(ctx, sheet, x, y, w, h, 10, '#152921', '#d6b377', 2.4);
  putText(ctx, title, x + 18, y + 22, `900 14.5px ${FG}`, '#f4efe2', 'left');
  if (closeBox) drawSmallWoodBtn(ctx, sheet, closeBox, 'CLOSE ✕', true);
}

const FG = 'Georgia, serif', FU = '"Segoe UI", sans-serif', FGU = 'Georgia, "Segoe UI", serif';
