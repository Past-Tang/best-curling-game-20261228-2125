// Fjord & Granite — Nordic Timber Hall Curling: main fixed-step simulation loop and module orchestrator.

import { stepPebblePhysics } from './stone-physics.js';
import { createGlazedSweepState, prepareShotSweepWake, resetEndGlaze } from './sweep-ice.js';
import { capturePreShotLayout, createMatchRulesState, enforceFiveRockFreeGuardZone, getThrowingTeam, measureHouseCounters, scoreCompletedEnd } from './end-rules.js';
import { compareSweptAndUnsweptPaths, solveHackReleasePlan, weight01ToReleaseSpeed } from './delivery.js';
import { chooseSkipTacticalShot, listCalledShotPresets } from './skip-ai.js';
import { drawAsymmetricSweepers, drawNordicTimberHall, drawPebbledIceSheet, drawSweptGlazeWake } from './rink-renderer.js';
import { drawHangingClubEndBoard, drawOptionalBenchModal, drawSkipBenchRail } from './club-scoreboard.js';
import { createGraniteAudio, modulatePebbleGlideRumble, playBroomBrushStroke, playEndBellChime, playGraniteCollisionClack, playSkipBroomTap, toggleGraniteMute, unlockGraniteAudio } from './rink-audio.js';
import { beginHackWeightCharge, bindRinkControls, computeManualSweepLevel, createControlsState, getBenchHitBoxes, releaseChargedStone, stepWeightChargeMeter } from './shot-controls.js';
import { drawAilsaGraniteStone, drawBrassBiterCaliper, drawCollisionFrostSparks, drawSkipInHouse } from './stone-art.js';
import { createDrillProgress, gradeCompletedDrillShot, listTacticalDrills, loadTacticalDrill } from './tactical-drills.js';
import { createClubStatSheet, recordEndTelemetry, recordShotAccuracyWcf, summarizeTeamTelemetry } from './club-stats.js';
import { stageDeterministicCapture } from './capture-replays.js';
import { createSheetGeometry, projectWorldToRink, traceRoundedRect, unprojectRinkToWorld } from './sheet-geometry.js';

export function createMatchSession() {
  const sheet = { ...createSheetGeometry(), toScreen: projectWorldToRink, toWorld: unprojectRinkToWorld, roundRect: traceRoundedRect };
  const state = {
    sheet, benchBoxes: getBenchHitBoxes(), gameMode: 'TOUR', activeDrawer: null,
    hackSplitView: false, showLiveCurlComparison: false, activeRinkIndex: 0, activeSkipIndex: 0,
    match: createMatchRulesState({ totalEnds: 8, stonesPerTeam: 8, hammerTeam: 'SKERRY', vsAi: true }),
    glazeState: createGlazedSweepState(), drills: createDrillProgress(), statSheet: createClubStatSheet(),
    stones: [], nextStoneId: 1, collisionEffects: [], controls: createControlsState(), audio: createGraniteAudio(),
    plannedDelivery: null, branchComparison: null, currentCallLabel: 'COME-AROUND DRAW', throwingTeam: 'FJORD',
    preShotSnapshot: [], oppHouseBefore: 0, phase: 'AIM', isHumanTurn: true, aiThinkTimer: 0, aiPlannedShot: null,
    cameraLeftX: sheet.layout.houseCamLeftX, simAccumulator: 0, bannerText: '', bannerTimer: 0,
    helpOpen: false, stagedFreeze: false, doubleTakeoutVerified: null,
    transform: { scale: 1, offsetX: 0, offsetY: 0, dpr: 1 },
    getEnv: () => ({
      sheet, rink: sheet.rinks[state.activeRinkIndex], glazeState: state.glazeState,
      stoneRadius: sheet.stoneRadius, halfWidth: sheet.halfWidth, farHogX: sheet.farHogX, backLineX: sheet.backLineX,
    }),
  };
  return state;
}

export function stepMatchFrame(state, dt, announceFn) {
  if (state.helpOpen || state.stagedFreeze) return;
  if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);
  for (let i = state.collisionEffects.length - 1; i >= 0; i--) {
    state.collisionEffects[i].age += dt;
    if (state.collisionEffects[i].age >= state.collisionEffects[i].maxAge) state.collisionEffects.splice(i, 1);
  }

  if (state.phase === 'AIM' && state.isHumanTurn) {
    const keys = state.controls.keysDown;
    let dx = 0, dy = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1.6 * dt;
    if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1.6 * dt;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 2.0 * dt;
    if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 2.0 * dt;
    if (dx !== 0 || dy !== 0) {
      state.controls.targetX = Math.max(28.1, Math.min(36.05, state.controls.targetX + dx));
      state.controls.targetY = Math.max(-2.08, Math.min(2.08, state.controls.targetY + dy));
      state.controls.dirty = true;
    }
    if (state.controls.dirty || !state.plannedDelivery) recomputeAimPlan(state);
    stepWeightChargeMeter(state.controls, state.plannedDelivery ? state.plannedDelivery.weight01 : 0.34, dt);
    return;
  }

  if (state.phase === 'AI_THINKING') {
    state.aiThinkTimer -= dt;
    if (state.aiThinkTimer <= 0 && state.aiPlannedShot) launchDelivery(state, state.aiPlannedShot.plan, getThrowingTeam(state.match));
    return;
  }
  if (state.phase === 'SLIDING') advanceFixedStepSlide(state, dt, false, announceFn);
}

export function startCurlingGame() {
  const canvas = document.getElementById('curling-rink-canvas');
  const announcer = document.getElementById('live-match-announcer');
  const ctx = canvas.getContext('2d');
  const state = createMatchSession();

  const announce = (msg) => { if (announcer && announcer.textContent !== msg) announcer.textContent = msg; };
  const showBanner = (txt, dur = 3.2) => { state.bannerText = txt; state.bannerTimer = dur; announce(txt); };

  const resize = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const vw = window.innerWidth, vh = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(vw * dpr));
    canvas.height = Math.max(1, Math.floor(vh * dpr));
    const scale = Math.min(vw / state.sheet.layout.width, vh / state.sheet.layout.height);
    state.transform = { scale, offsetX: (vw - state.sheet.layout.width * scale) * 0.5, offsetY: (vh - state.sheet.layout.height * scale) * 0.5, dpr };
  };
  window.addEventListener('resize', resize);
  resize();

  bindRinkControls(canvas, buildControlApi(state, announce, showBanner));

  const shotParam = new URLSearchParams(window.location.search).get('shot');
  if (shotParam && stageDeterministicCapture(state, shotParam)) state.stagedFreeze = true;
  else prepareTurn(state, announce);

  window.__curlingState = () => ({
    mode: state.gameMode, drawer: state.activeDrawer, splitView: state.hackSplitView,
    rink: state.sheet.rinks[state.activeRinkIndex].id, skip: state.sheet.skips[state.activeSkipIndex].id,
    phase: state.phase, end: state.match.currentEnd, hammer: state.match.hammerTeam, totals: state.match.totals,
    stonesInPlay: state.stones.filter((s) => s.inPlay).length, shotsLogged: state.statSheet.shots.length,
    doubleTakeoutVerified: state.doubleTakeoutVerified, houseEval: measureHouseCounters(state.stones, state.sheet),
  });

  let prevNow = performance.now();
  const tick = (now) => {
    const dt = Math.max(0.001, Math.min(0.05, (now - prevNow) / 1000));
    prevNow = now;
    stepMatchFrame(state, dt, announce);
    renderArenaFrame(ctx, canvas, state);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function recomputeAimPlan(state) {
  const c = state.controls, env = state.getEnv();
  state.plannedDelivery = solveHackReleasePlan(c.targetX, c.targetY, c.turnDir, c.throughSpeed, c.throughSpeed <= 0.02 ? 0.22 : 0.25, env);
  state.branchComparison = compareSweptAndUnsweptPaths(state.plannedDelivery, env, 0.94);
  state.throwingTeam = getThrowingTeam(state.match);
  c.dirty = false;
}

function prepareTurn(state, announce) {
  const { sheet, match, controls, audio } = state;
  for (const s of state.stones) { s.isDeliveredShooter = false; s.postContact = false; }
  controls.charging = false; state.showLiveCurlComparison = false; state.simAccumulator = 0;

  if (state.gameMode === 'DRILLS') { state.isHumanTurn = true; state.phase = 'AIM'; recomputeAimPlan(state); return; }
  if (match.stonesDeliveredInEnd >= match.totalStonesPerEnd) {
    const sum = scoreCompletedEnd(match, state.stones, sheet);
    recordEndTelemetry(state.statSheet, sum); playEndBellChime(audio, sum.points);
    state.phase = match.matchComplete ? 'MATCH_OVER' : 'END_SUMMARY';
    state.cameraLeftX = sheet.layout.houseCamLeftX;
    announce(sum.points > 0 ? `End ${sum.completedEnd}: ${sum.scoringTeam} scores ${sum.points}.` : `End ${sum.completedEnd} blanked. ${sum.nextHammer} retains hammer.`);
    return;
  }

  const team = getThrowingTeam(match);
  state.throwingTeam = team; state.isHumanTurn = !match.vsAi || team === 'FJORD'; state.cameraLeftX = sheet.layout.houseCamLeftX;
  if (state.isHumanTurn) {
    state.phase = 'AIM'; recomputeAimPlan(state); announce(`${team} to deliver stone ${match.stonesDeliveredInEnd + 1}.`);
  } else {
    state.phase = 'AI_THINKING';
    const skip = sheet.skips[state.activeSkipIndex];
    state.aiPlannedShot = chooseSkipTacticalShot(match, state.stones, team, state.getEnv(), skip);
    state.currentCallLabel = state.aiPlannedShot.callLabel; state.aiThinkTimer = 0.68;
    announce(`Skip ${skip.name} calls ${state.currentCallLabel}.`);
  }
}

function launchDelivery(state, plan, teamId) {
  const { sheet } = state;
  state.activeDrawer = null;
  state.preShotSnapshot = capturePreShotLayout(state.stones, sheet);
  state.oppHouseBefore = measureHouseCounters(state.stones, sheet).ranked.filter((r) => r.team !== teamId).length;
  prepareShotSweepWake(state.glazeState, teamId);
  state.plannedDelivery = plan;
  state.branchComparison = plan.throughSpeed <= 0.05 ? compareSweptAndUnsweptPaths(plan, state.getEnv(), 0.94) : null;
  state.showLiveCurlComparison = Boolean(state.isHumanTurn && plan.throughSpeed <= 0.05);

  const stone = {
    id: state.nextStoneId++, team: teamId, x: plan.startX ?? sheet.releaseX, y: plan.startY ?? 0,
    vx: plan.vx, vy: plan.vy, omega: plan.omega, angle: 0,
    inPlay: true, isDeliveredShooter: true, crossedFarHog: false, touchedAnotherStone: false, postContact: false,
  };
  state.stones.push(stone); state.phase = 'SLIDING'; state.controls.charging = false; state.simAccumulator = 0;
  if (!state.hackSplitView) state.cameraLeftX = Math.max(-0.5, Math.min(sheet.layout.houseCamLeftX, stone.x - 1.8));
}

function advanceFixedStepSlide(state, wallDt, fastForward, announce) {
  const { sheet, audio, glazeState } = state;
  const shooter = state.stones.find((s) => s.inPlay && s.isDeliveredShooter) || null;
  state.simAccumulator += wallDt * (fastForward ? 20.0 : shooter && shooter.x >= 26.2 ? 2.55 : 4.3);

  const sweepCmd = state.isHumanTurn ? computeManualSweepLevel(state.controls, wallDt) : state.aiPlannedShot ? state.aiPlannedShot.aiSweepPlan : 0.22;
  const env = state.getEnv();
  let anyMoving = true, steps = 0;
  while (state.simAccumulator >= sheet.fixedDt && steps < 90) {
    state.simAccumulator -= sheet.fixedDt; steps++;
    anyMoving = stepPebblePhysics(state.stones, glazeState, sweepCmd, sheet.fixedDt, env, {
      onCollision: (hit) => {
        state.showLiveCurlComparison = false; playGraniteCollisionClack(audio, hit.impactSpeed);
        state.collisionEffects.push({ x: hit.x, y: hit.y, impactSpeed: hit.impactSpeed, age: 0, maxAge: 0.68, showVectors: hit.impactSpeed > 1.35 });
      },
    });
    if (!anyMoving) break;
  }

  if (shooter && shooter.inPlay && !state.hackSplitView) {
    const { iceRect, ppm, houseCamLeftX } = sheet.layout;
    const desired = Math.max(-0.5, Math.min(houseCamLeftX, Math.min(shooter.x - 2.4, sheet.totalLength - iceRect.w / ppm + 0.3)));
    const k = 1 - Math.exp(-wallDt * 6.5);
    state.cameraLeftX += (desired - state.cameraLeftX) * k;
    if (shooter.x > 26.8) state.cameraLeftX += (houseCamLeftX - state.cameraLeftX) * k;
    const spd = Math.hypot(shooter.vx, shooter.vy);
    modulatePebbleGlideRumble(audio, spd, glazeState.sweeper.thermalFilm);
    if (glazeState.sweeper.active && spd > 0.14 && !fastForward) playBroomBrushStroke(audio, glazeState.sweeper.thermalFilm);
  }
  if (!anyMoving) settleSlide(state, announce);
}

function settleSlide(state, announce) {
  const { sheet, match, audio, glazeState } = state;
  modulatePebbleGlideRumble(audio, 0, 0);
  const delivered = state.stones.find((s) => s.isDeliveredShooter) || null;
  const team = delivered ? delivered.team : getThrowingTeam(match);
  const rule = enforceFiveRockFreeGuardZone(match, state.stones, state.preShotSnapshot, delivered, sheet);
  if (rule.bannerText) { state.bannerText = rule.bannerText; state.bannerTimer = 3.4; announce(rule.bannerText); }

  recordShotAccuracyWcf(state.statSheet, {
    end: match.currentEnd, stoneNum: match.stonesDeliveredInEnd + 1, team,
    callLabel: state.currentCallLabel, wasTakeout: (state.plannedDelivery ? state.plannedDelivery.throughSpeed : 0) > 1.0,
    deliveredStone: delivered, oppBefore: state.oppHouseBefore, stonesAfter: state.stones,
    violated: rule.violated || rule.hogged, carryMeters: glazeState.sweeper.carryGainMeters,
    splitSec: glazeState.sweeper.hogToHogSec || (state.plannedDelivery ? state.plannedDelivery.splitSec : 14.2), sheet,
  });

  if (state.gameMode === 'DRILLS') {
    const drills = listTacticalDrills(), drill = drills[state.drills.activeIndex];
    const res = gradeCompletedDrillShot(drill, state.stones, delivered, rule, sheet);
    if (res.stars > (state.drills.starsById[drill.id] || 0)) state.drills.starsById[drill.id] = res.stars;
    state.bannerText = res.summaryText; state.bannerTimer = 4.6; announce(res.summaryText);
    playEndBellChime(audio, res.stars);
    loadTacticalDrill(state, res.passed ? (state.drills.activeIndex + 1) % drills.length : state.drills.activeIndex);
    recomputeAimPlan(state);
    return;
  }
  match.stonesDeliveredInEnd += 1;
  prepareTurn(state, announce);
}

function buildControlApi(state, announce, showBanner) {
  const { sheet, controls, audio } = state;
  return {
    getControls: () => controls, getPhase: () => state.phase, getTransform: () => state.transform,
    getDrawer: () => state.activeDrawer, isHumanTurn: () => state.isHumanTurn, isHelpOpen: () => state.helpOpen,
    onUserGesture: () => { state.stagedFreeze = false; unlockGraniteAudio(audio); },
    onBroomTap: () => playSkipBroomTap(audio),
    toggleHelp: (f) => { state.helpOpen = typeof f === 'boolean' ? f : !state.helpOpen; },
    toggleMute: () => announce(toggleGraniteMute(audio) ? 'Audio muted.' : 'Granite audio enabled.'),
    toggleSplitView: () => { state.hackSplitView = !state.hackSplitView; state.cameraLeftX = sheet.layout.houseCamLeftX; },
    toggleDrawer: (n) => { state.activeDrawer = !n || state.activeDrawer === n ? null : n; },
    switchToTourOrCycleRink: () => {
      if (state.gameMode !== 'TOUR') { state.gameMode = 'TOUR'; state.activeDrawer = null; apiReset(state, announce, showBanner); }
      else { state.activeRinkIndex = (state.activeRinkIndex + 1) % sheet.rinks.length; controls.dirty = true; showBanner(`HALL: ${sheet.rinks[state.activeRinkIndex].name.toUpperCase()}`); }
    },
    cycleRink: (step) => { state.activeRinkIndex = (state.activeRinkIndex + step) % sheet.rinks.length; controls.dirty = true; showBanner(`HALL: ${sheet.rinks[state.activeRinkIndex].name.toUpperCase()}`); },
    cycleSkip: (step) => { state.activeSkipIndex = (state.activeSkipIndex + step) % sheet.skips.length; showBanner(`OPPONENT SKIP: ${sheet.skips[state.activeSkipIndex].name.toUpperCase()}`); },
    selectDrill: (idx) => { state.gameMode = 'DRILLS'; state.activeDrawer = null; const d = loadTacticalDrill(state, idx); recomputeAimPlan(state); playSkipBroomTap(audio); showBanner(`DRILL ${d.id}/18: ${d.title.toUpperCase()}`); },
    cycleCalledShot: (step) => {
      const pr = listCalledShotPresets();
      controls.calledShotIndex = ((controls.calledShotIndex + step) % pr.length + pr.length) % pr.length;
      const p = pr[controls.calledShotIndex];
      Object.assign(controls, { calledShotId: p.id, targetX: p.x, targetY: p.y, throughSpeed: p.through, weightPresetId: p.through >= 2.0 ? 'TAKEOUT' : p.through > 0.5 ? 'CONTROL' : p.x < 32 ? 'GUARD' : 'DRAW' });
      state.currentCallLabel = p.label; recomputeAimPlan(state); playSkipBroomTap(audio);
    },
    selectWeightZone: (zb) => {
      if (!zb) return;
      controls.weightPresetId = zb.id; controls.throughSpeed = zb.through;
      if (zb.id === 'GUARD' && controls.targetX > 32.3) controls.targetX = zb.targetX;
      else if (zb.id === 'DRAW' && controls.targetX < 32.2) controls.targetX = zb.targetX;
      state.currentCallLabel = { GUARD: 'CENTER GUARD', DRAW: 'DRAW TO BUTTON', CONTROL: 'TAP-BACK RAISE', TAKEOUT: 'DOUBLE TAKEOUT' }[zb.id];
      recomputeAimPlan(state); playSkipBroomTap(audio);
    },
    previewWeightOnBar: (w01) => {
      recomputeAimPlan(state);
      const speed = weight01ToReleaseSpeed(w01), base = state.plannedDelivery;
      launchDelivery(state, { ...base, speed, weight01: w01, vx: speed * Math.cos(base.theta), vy: speed * Math.sin(base.theta) }, getThrowingTeam(state.match));
    },
    updateAimFromScreenPoint: (sx, sy, playTap) => {
      const hp = sheet.layout.splitHousePane;
      const pane = state.hackSplitView ? { x: hp.x + 14, y: hp.y + 26, w: hp.w - 28, h: hp.h - 40 } : sheet.layout.iceRect;
      if (sx < pane.x || sx > pane.x + pane.w || sy < pane.y || sy > pane.y + pane.h) return false;
      const wpt = sheet.toWorld(sx, sy, state.hackSplitView ? 28.45 : state.cameraLeftX, state.hackSplitView ? pane : null);
      if (wpt.x < 27.9 || wpt.x > 36.15) return false;
      controls.targetX = wpt.x; controls.targetY = Math.max(-2.08, Math.min(2.08, wpt.y));
      recomputeAimPlan(state); if (playTap) playSkipBroomTap(audio); return true;
    },
    startSyncedCharge: (fromIce) => { recomputeAimPlan(state); beginHackWeightCharge(controls, state.plannedDelivery, fromIce); },
    finishChargeRelease: () => { const p = releaseChargedStone(controls); if (p) launchDelivery(state, p, getThrowingTeam(state.match)); },
    deliverExactPlan: () => { recomputeAimPlan(state); launchDelivery(state, state.plannedDelivery, getThrowingTeam(state.match)); },
    fastForwardAi: () => {
      if (state.phase === 'AI_THINKING' && state.aiPlannedShot) launchDelivery(state, state.aiPlannedShot.plan, getThrowingTeam(state.match));
      for (let g = 0; state.phase === 'SLIDING' && !state.isHumanTurn && g < 140; g++) advanceFixedStepSlide(state, 0.05, true, announce);
    },
    toggleEndsFormat: () => {
      state.gameMode = 'TOUR'; state.activeDrawer = null;
      const ends = state.match.totalEnds === 8 ? 4 : 8;
      state.match = createMatchRulesState({ totalEnds: ends, stonesPerTeam: ends, hammerTeam: 'SKERRY', vsAi: state.match.vsAi });
      resetEndGlaze(state.glazeState); state.stones = []; showBanner(`NEW ${ends}-END CLUB MATCH`); prepareTurn(state, announce);
    },
    toggleTwoPlayer: () => {
      state.match.vsAi = !state.match.vsAi;
      showBanner(state.match.vsAi ? 'MODE: VS CLUB SKIP AI' : 'MODE: 2-PLAYER PASS & PLAY');
      if (!state.match.vsAi && state.phase === 'AI_THINKING') { state.isHumanTurn = true; state.phase = 'AIM'; recomputeAimPlan(state); }
    },
    resetOrRetry: () => apiReset(state, announce, showBanner),
    advanceEnd: () => {
      state.activeDrawer = null;
      if (state.phase === 'MATCH_OVER') { apiReset(state, announce, showBanner); return; }
      resetEndGlaze(state.glazeState); state.match.currentEnd += 1; state.match.stonesDeliveredInEnd = 0;
      state.stones = []; state.collisionEffects = []; prepareTurn(state, announce);
    },
  };
}

function apiReset(state, announce, showBanner) {
  if (state.gameMode === 'DRILLS') {
    loadTacticalDrill(state, state.drills.activeIndex);
    recomputeAimPlan(state);
    showBanner('DRILL RESET — READY IN THE HACK', 2.0);
    return;
  }
  state.match = createMatchRulesState({ totalEnds: state.match.totalEnds, stonesPerTeam: state.match.stonesPerTeam, hammerTeam: 'SKERRY', vsAi: state.match.vsAi });
  resetEndGlaze(state.glazeState); state.statSheet = createClubStatSheet(); state.stones = []; state.collisionEffects = [];
  showBanner('FRESH PEBBLED SHEET — END 1 READY', 2.2);
  prepareTurn(state, announce);
}

function renderArenaFrame(ctx, canvas, state) {
  const { scale, offsetX, offsetY, dpr } = state.transform;
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#24170f';
  ctx.fillRect(0, 0, canvas.width / dpr, canvas.height / dpr);
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);

  drawNordicTimberHall(ctx, state);
  const houseEval = measureHouseCounters(state.stones, state.sheet);
  const shotId = houseEval.countingIds.length > 0 ? houseEval.countingIds[0] : null;

  if (state.hackSplitView) {
    const hp = state.sheet.layout.splitHousePane;
    const houseIce = { x: hp.x + 14, y: hp.y + 26, w: hp.w - 28, h: hp.h - 40 }, rightCamX = 28.45;
    drawAsymmetricSweepers(ctx, state, houseIce, rightCamX);
    for (const s of state.stones) drawAilsaGraniteStone(ctx, s, { isShotStone: s.id === shotId }, rightCamX, houseIce, state.sheet);
    if (state.plannedDelivery && (state.phase === 'AIM' || state.phase === 'SLIDING')) {
      drawSkipInHouse(ctx, state.plannedDelivery.targetX, state.plannedDelivery.targetY, state.throwingTeam, rightCamX, houseIce, state.sheet, true);
    }
    drawCollisionFrostSparks(ctx, state, houseIce, rightCamX);
  } else {
    drawPebbledIceSheet(ctx, state);
    drawSweptGlazeWake(ctx, state);
    drawAsymmetricSweepers(ctx, state);
    for (const s of state.stones) drawAilsaGraniteStone(ctx, s, { isShotStone: s.id === shotId }, state.cameraLeftX, null, state.sheet);
    if (state.plannedDelivery && (state.phase === 'AIM' || (state.phase === 'SLIDING' && state.showLiveCurlComparison))) {
      drawSkipInHouse(ctx, state.plannedDelivery.targetX, state.plannedDelivery.targetY, state.throwingTeam, state.cameraLeftX, null, state.sheet, false);
    }
    drawCollisionFrostSparks(ctx, state);
    drawBrassBiterCaliper(ctx, state);
  }

  drawHangingClubEndBoard(ctx, state);
  drawSkipBenchRail(ctx, state);
  drawOptionalBenchModal(ctx, state, listTacticalDrills(), summarizeTeamTelemetry);
  ctx.restore();
}

if (typeof document !== 'undefined') {
  startCurlingGame();
}
