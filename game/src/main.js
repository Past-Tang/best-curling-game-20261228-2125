// Main curling simulation loop: 8-End Championship Tour, 6 Rinks, 8 AI Skips, 18 Shot Drills, and Club Stat Sheet.

import {
  SHEET_BOUNDS,
  TEE_CENTER,
  VIEWPORT_LAYOUT,
  clampCameraLeftX,
  distanceToTee,
} from './sheet-geometry.js';
import {
  beginPersistentGlazedRibbon,
  computeSheetGlazeCoveragePct,
  createPersistentGlazeGrid,
  finalizeEndShotGlazeDecay,
  resetGlazeGridForNewSheet,
} from './glazed-ice-lanes.js';
import { stepCurlingSheetPhysics } from './pebble-physics.js';
import { createSweeperPairState } from './sweeping-brush.js';
import {
  createCurlingMatch,
  enforceFiveRockFreeGuardRule,
  evaluateHouseCountingStones,
  getCurrentThrowingTeam,
  scoreCompletedEnd,
  snapshotPreDeliveryStones,
} from './match-rules.js';
import {
  CHAMPIONSHIP_RINKS,
  CLUB_AI_SKIPS,
  getRinkByIndex,
  getSkipByIndex,
} from './rinks-and-skips.js';
import {
  getCalledShotById,
  selectSkipTacticalShot,
  solveHackDeliveryForTarget,
  weight01ToSpeed,
} from './tactical-skip-ai.js';
import {
  TACTICAL_SHOT_DRILLS,
  createDrillProgressState,
  evaluateTacticalDrillAttempt,
  loadTacticalDrillIntoState,
} from './tactical-drills.js';
import {
  createClubStatSheet,
  recordCompletedEndStats,
  recordDeliveredShotTelemetry,
  scoreSingleCurlingShotWcf,
} from './club-stat-sheet.js';
import {
  createGraniteSoundscape,
  modulateStoneIceRoar,
  playEndScoringChime,
  toggleGraniteMute,
  triggerBroomScrubSwish,
  triggerGraniteCollisionClack,
  triggerSkipBroomTap,
  unlockGraniteAudio,
} from './granite-audio.js';
import {
  adjustSkipBroomTarget,
  attachMouseAndKeyboardControls,
  chargeHackDeliveryWeight,
  createAimAndControlsState,
  setManualSweepingIntensity,
} from './controls-hud.js';
import {
  renderAilsaGraniteStone,
  renderBrassEndMeasureCalipers,
  renderDrillMedalTargetRings,
  renderGraniteImpactShockwaves,
} from './granite-stone-renderer.js';
import {
  renderClubStatSheetDrawer,
  renderClubhouseScoreboardHeader,
  renderHelpRulesOverlay,
  renderStopwatchAndControlsDeck,
  renderTourAndDrillsDrawer,
} from './clubhouse-hud-renderer.js';
import {
  renderChampionshipRinkBoards,
  renderFrostedBrushTrailAndSweepers,
  renderPebbledIceAndGlazedLanes,
  renderSkipBroomAndDualCurlCorridors,
} from './rink-ice-renderer.js';
import { applyDeterministicScreenshotStage } from './shot-staging.js';

const canvas = document.getElementById('curling-rink-canvas');
const announcer = document.getElementById('live-match-announcer');
const ctx = canvas.getContext('2d');

const state = {
  gameMode: 'TOUR', // 'TOUR' | 'DRILLS'
  activeDrawer: null, // null | 'DRILLS' | 'STATS'
  hackSplitView: false,
  activeRinkIndex: 0,
  activeSkipIndex: 0,
  match: createCurlingMatch({ totalEnds: 8, stonesPerTeam: 8, hammerTeam: 'SKERRY', vsAi: true }),
  glazeGrid: createPersistentGlazeGrid(),
  drillProgress: createDrillProgressState(),
  statSheet: createClubStatSheet(),
  stones: [],
  nextStoneId: 1,
  sweeper: createSweeperPairState(),
  brushTrail: [],
  collisionEffects: [],
  controls: createAimAndControlsState(),
  audio: createGraniteSoundscape(),
  plannedDelivery: null,
  alternateTurnDelivery: null,
  currentCallLabel: 'DRAW TO BUTTON',
  preShotSnapshot: [],
  oppHouseCountBeforeShot: 0,
  phase: 'AIM',
  isHumanTurn: true,
  aiThinkTimer: 0,
  aiPlannedShot: null,
  cameraLeftX: VIEWPORT_LAYOUT.houseCameraLeftX,
  simTime: 0,
  bannerText: '',
  bannerTimer: 0,
  helpOpen: false,
  stagedFreeze: false,
  renderTransform: { scale: 1, offsetX: 0, offsetY: 0, dpr: 1 },
};

function getCurrentIceEnv() {
  return {
    glazeGrid: state.glazeGrid,
    rink: getRinkByIndex(state.activeRinkIndex),
  };
}

function announce(message) {
  if (announcer && announcer.textContent !== message) {
    announcer.textContent = message;
  }
}

function showBanner(text, duration = 3.4) {
  state.bannerText = text;
  state.bannerTimer = duration;
  announce(text);
}

function resizeCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  canvas.width = Math.max(1, Math.floor(vw * dpr));
  canvas.height = Math.max(1, Math.floor(vh * dpr));

  const scale = Math.min(
    vw / VIEWPORT_LAYOUT.logicalWidth,
    vh / VIEWPORT_LAYOUT.logicalHeight
  );
  const offsetX = (vw - VIEWPORT_LAYOUT.logicalWidth * scale) * 0.5;
  const offsetY = (vh - VIEWPORT_LAYOUT.logicalHeight * scale) * 0.5;
  state.renderTransform = { scale, offsetX, offsetY, dpr };
}

function recomputePlannedDelivery() {
  const c = state.controls;
  const iceEnv = getCurrentIceEnv();
  state.plannedDelivery = solveHackDeliveryForTarget(
    c.targetX,
    c.targetY,
    c.turnDir,
    c.throughSpeed,
    0,
    iceEnv
  );
  state.alternateTurnDelivery = solveHackDeliveryForTarget(
    c.targetX,
    c.targetY,
    -c.turnDir,
    c.throughSpeed,
    0,
    iceEnv
  );
  const preset = getCalledShotById(c.calledShotId);
  state.currentCallLabel = preset ? preset.label : state.plannedDelivery.zone.label;
  c.dirty = false;
}

function prepareNextThrow() {
  for (const s of state.stones) {
    s.isDeliveredShooter = false;
    s.postContact = false;
  }
  state.sweeper = createSweeperPairState();
  state.controls.charging = false;

  if (state.gameMode === 'DRILLS') {
    state.isHumanTurn = true;
    state.phase = 'AIM';
    recomputePlannedDelivery();
    return;
  }

  if (state.match.stonesDeliveredInEnd >= state.match.totalStonesPerEnd) {
    const summary = scoreCompletedEnd(state.match, state.stones);
    recordCompletedEndStats(state.statSheet, summary);
    playEndScoringChime(state.audio, summary.points);
    state.phase = state.match.matchComplete ? 'MATCH_OVER' : 'END_SUMMARY';
    state.cameraLeftX = VIEWPORT_LAYOUT.houseCameraLeftX;
    announce(
      summary.points > 0
        ? `End ${summary.completedEnd} complete: ${summary.scoringTeam} scores ${summary.points}.`
        : `End ${summary.completedEnd} blanked. ${summary.nextHammer} retains hammer.`
    );
    return;
  }

  const throwingTeam = getCurrentThrowingTeam(state.match);
  state.isHumanTurn = !state.match.vsAi || throwingTeam === 'FJORD';
  state.cameraLeftX = VIEWPORT_LAYOUT.houseCameraLeftX;

  if (state.isHumanTurn) {
    state.phase = 'AIM';
    recomputePlannedDelivery();
    announce(`${throwingTeam} turn to deliver stone ${state.match.stonesDeliveredInEnd + 1}.`);
  } else {
    state.phase = 'AI_THINKING';
    const skipProfile = getSkipByIndex(state.activeSkipIndex);
    state.aiPlannedShot = selectSkipTacticalShot(
      state.match,
      state.stones,
      throwingTeam,
      getCurrentIceEnv(),
      skipProfile
    );
    state.currentCallLabel = state.aiPlannedShot.callLabel;
    state.aiThinkTimer = 0.72;
    announce(`Skip ${skipProfile.name} calls ${state.currentCallLabel}.`);
  }
}

function launchStoneWithDelivery(delivery, teamId) {
  state.activeDrawer = null;
  state.preShotSnapshot = snapshotPreDeliveryStones(state.stones);
  const beforeEval = evaluateHouseCountingStones(state.stones);
  state.oppHouseCountBeforeShot = beforeEval.rankedHouseStones.filter((r) => r.team !== teamId).length;
  state.brushTrail = [];
  state.sweeper = createSweeperPairState();
  beginPersistentGlazedRibbon(state.glazeGrid, teamId, delivery.turnDir);

  const stone = {
    id: state.nextStoneId++,
    team: teamId,
    x: delivery.startX ?? SHEET_BOUNDS.releaseX,
    y: delivery.startY ?? 0,
    vx: delivery.vx,
    vy: delivery.vy,
    omega: delivery.omega,
    angle: 0,
    inPlay: true,
    isDeliveredShooter: true,
    crossedFarHog: false,
    touchedAnotherStone: false,
    postContact: false,
  };

  state.stones.push(stone);
  state.phase = 'SLIDING';
  state.controls.charging = false;
  state.cameraLeftX = clampCameraLeftX(stone.x - 1.8);
}

function settleCompletedSlide() {
  modulateStoneIceRoar(state.audio, 0, 0);
  finalizeEndShotGlazeDecay(state.glazeGrid);

  const deliveredStone = state.stones.find((s) => s.isDeliveredShooter) || null;
  const shooterTeam = deliveredStone ? deliveredStone.team : getCurrentThrowingTeam(state.match);
  const ruleCheck = enforceFiveRockFreeGuardRule(
    state.match,
    state.stones,
    state.preShotSnapshot,
    deliveredStone
  );
  if (ruleCheck.bannerText) {
    showBanner(ruleCheck.bannerText, 3.5);
  }

  const houseAfter = evaluateHouseCountingStones(state.stones);
  const wasTakeout = (state.plannedDelivery ? state.plannedDelivery.throughSpeed : 0) > 1.0;
  const wcfPts = scoreSingleCurlingShotWcf(
    shooterTeam,
    wasTakeout,
    deliveredStone,
    state.oppHouseCountBeforeShot,
    houseAfter,
    ruleCheck.violated || ruleCheck.hogged
  );
  const distCm =
    deliveredStone && deliveredStone.inPlay
      ? Math.min(999, Math.round(distanceToTee(deliveredStone) * 100))
      : 999;

  recordDeliveredShotTelemetry(state.statSheet, {
    end: state.match.currentEnd,
    stoneNumber: state.match.stonesDeliveredInEnd + 1,
    team: shooterTeam,
    callLabel: state.currentCallLabel,
    isTakeout: wasTakeout,
    wcfPoints: wcfPts,
    distToPinCm: distCm,
    relPinX: deliveredStone && deliveredStone.inPlay ? deliveredStone.x - TEE_CENTER.x : 2.0,
    relPinY: deliveredStone && deliveredStone.inPlay ? deliveredStone.y - TEE_CENTER.y : 2.0,
    sweepCarryMeters: Number(state.sweeper.totalCarryGainMeters.toFixed(1)),
    splitTimeSec:
      state.sweeper.hogToHogSplitSec ??
      (state.plannedDelivery ? state.plannedDelivery.hogToHogSplitSec : 14.2),
  });

  if (state.gameMode === 'DRILLS') {
    const drill = TACTICAL_SHOT_DRILLS[state.drillProgress.activeDrillIndex];
    const verdict = evaluateTacticalDrillAttempt(drill, state.stones, houseAfter);
    const prevBest = state.drillProgress.starsByDrillId[drill.id] || 0;
    if (verdict.stars > prevBest) {
      state.drillProgress.starsByDrillId[drill.id] = verdict.stars;
    }
    showBanner(verdict.summaryText, 5.0);
    playEndScoringChime(state.audio, verdict.stars);
    state.cameraLeftX = VIEWPORT_LAYOUT.houseCameraLeftX;
    // Automatically advance to next drill on 2+ stars after inspecting, or press R to retry!
    if (verdict.passed) {
      const nextIdx = (state.drillProgress.activeDrillIndex + 1) % TACTICAL_SHOT_DRILLS.length;
      loadTacticalDrillIntoState(state, nextIdx);
    } else {
      loadTacticalDrillIntoState(state, state.drillProgress.activeDrillIndex);
    }
    recomputePlannedDelivery();
    return;
  }

  state.match.stonesDeliveredInEnd += 1;
  prepareNextThrow();
}

function updateAimKeyboardInput(dt) {
  const keys = state.controls.keysDown;
  let dx = 0;
  let dy = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1.65 * dt;
  if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1.65 * dt;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 2.1 * dt;
  if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 2.1 * dt;
  if (dx !== 0 || dy !== 0) {
    adjustSkipBroomTarget(state.controls, dx, dy);
  }
  if (state.controls.dirty || !state.plannedDelivery) {
    recomputePlannedDelivery();
  }
  chargeHackDeliveryWeight(
    state.controls,
    state.plannedDelivery ? state.plannedDelivery.weight01 : 0.35,
    dt
  );
}

function stepSlidingSimulation(wallDt, fastForward = false) {
  const shooter = state.stones.find((s) => s.inPlay && s.isDeliveredShooter) || null;
  const inHouseZone = shooter && shooter.x >= 26.2;
  const timeScale = fastForward ? 18.0 : inHouseZone ? 2.55 : 4.25;
  const simDtTotal = wallDt * timeScale;
  const subSteps = fastForward ? 16 : 6;
  const subDt = simDtTotal / subSteps;

  let sweepInput = 0;
  if (state.isHumanTurn) {
    sweepInput = setManualSweepingIntensity(state.controls, wallDt);
  } else if (state.aiPlannedShot) {
    sweepInput = state.aiPlannedShot.aiSweepPlan ?? 0.24;
  }

  const iceEnv = getCurrentIceEnv();
  let anyMoving = false;
  for (let i = 0; i < subSteps; i++) {
    state.simTime += subDt;
    const moving = stepCurlingSheetPhysics(
      state.stones,
      state.sweeper,
      state.brushTrail,
      sweepInput,
      subDt,
      state.simTime,
      {
        onCollision: (hit) => {
          triggerGraniteCollisionClack(state.audio, hit.impactSpeed);
          state.collisionEffects.push({
            x: hit.x,
            y: hit.y,
            impactSpeed: hit.impactSpeed,
            age: 0,
            maxAge: 0.65,
            showVectors: hit.impactSpeed > 1.35,
          });
        },
      },
      iceEnv
    );
    if (moving) anyMoving = true;
  }

  if (shooter && shooter.inPlay) {
    const desiredLeft = clampCameraLeftX(shooter.x - 2.65);
    const lerp = 1 - Math.exp(-wallDt * 6.5);
    state.cameraLeftX += (desiredLeft - state.cameraLeftX) * lerp;
    if (shooter.x > 27.0) {
      state.cameraLeftX += (VIEWPORT_LAYOUT.houseCameraLeftX - state.cameraLeftX) * lerp;
    }

    const spd = Math.hypot(shooter.vx, shooter.vy);
    modulateStoneIceRoar(state.audio, spd, state.sweeper.thermalFilm);
    if (state.sweeper.active && spd > 0.15 && !fastForward) {
      triggerBroomScrubSwish(state.audio, state.sweeper.thermalFilm);
    }
  } else {
    const lerp = 1 - Math.exp(-wallDt * 6.0);
    state.cameraLeftX += (VIEWPORT_LAYOUT.houseCameraLeftX - state.cameraLeftX) * lerp;
  }

  if (!anyMoving) {
    settleCompletedSlide();
  }
}

const gameApi = {
  getControls: () => state.controls,
  getPhase: () => state.phase,
  getCameraLeftX: () => state.cameraLeftX,
  getRenderTransform: () => state.renderTransform,
  getActiveDrawer: () => state.activeDrawer,
  isHackSplitView: () => state.hackSplitView,
  isHumanControlledTurn: () => state.isHumanTurn,
  isHelpOpen: () => state.helpOpen,
  onUserGesture: () => {
    state.stagedFreeze = false;
    unlockGraniteAudio(state.audio);
  },
  onSkipBroomTap: () => {
    triggerSkipBroomTap(state.audio);
  },
  toggleHelpModal: (force) => {
    state.helpOpen = typeof force === 'boolean' ? force : !state.helpOpen;
  },
  toggleMute: () => {
    const muted = toggleGraniteMute(state.audio);
    announce(muted ? 'Audio muted.' : 'Granite audio enabled.');
  },
  toggleHackSplitView: () => {
    state.hackSplitView = !state.hackSplitView;
  },
  toggleDrawer: (drawerName) => {
    if (!drawerName || state.activeDrawer === drawerName) {
      state.activeDrawer = null;
      return;
    }
    state.activeDrawer = drawerName;
  },
  switchToTourMode: () => {
    state.activeDrawer = null;
    if (state.gameMode !== 'TOUR') {
      state.gameMode = 'TOUR';
      gameApi.resetOrRetryCurrent();
    }
  },
  cycleRink: (step = 1) => {
    state.activeRinkIndex = (state.activeRinkIndex + step) % CHAMPIONSHIP_RINKS.length;
    const rink = getRinkByIndex(state.activeRinkIndex);
    state.controls.dirty = true;
    showBanner(`RINK SELECTED: ${rink.name.toUpperCase()} (${rink.pebbleLabel})`, 2.6);
  },
  cycleSkip: (step = 1) => {
    state.activeSkipIndex = (state.activeSkipIndex + step) % CLUB_AI_SKIPS.length;
    const sk = getSkipByIndex(state.activeSkipIndex);
    showBanner(`OPPONENT SKIP: ${sk.name.toUpperCase()} — ${sk.title.toUpperCase()}`, 2.6);
  },
  selectTacticalDrill: (drillIndex) => {
    state.gameMode = 'DRILLS';
    const drill = loadTacticalDrillIntoState(state, drillIndex);
    recomputePlannedDelivery();
    triggerSkipBroomTap(state.audio);
    showBanner(`DRILL ${drill.id}/18: ${drill.title.toUpperCase()}`, 2.8);
  },
  toggleMatchEndsFormat: () => {
    state.gameMode = 'TOUR';
    state.activeDrawer = null;
    const nextEnds = state.match.totalEnds === 8 ? 4 : 8;
    const nextStones = nextEnds === 4 ? 4 : 8;
    state.match = createCurlingMatch({
      totalEnds: nextEnds,
      stonesPerTeam: nextStones,
      hammerTeam: 'SKERRY',
      vsAi: state.match.vsAi,
    });
    resetGlazeGridForNewSheet(state.glazeGrid);
    state.stones = [];
    state.brushTrail = [];
    showBanner(`NEW ${nextEnds}-END TOUR MATCH (${nextStones} STONES PER TEAM)`, 2.5);
    prepareNextThrow();
  },
  toggleOpponentMode: () => {
    state.match.vsAi = !state.match.vsAi;
    showBanner(
      state.match.vsAi ? 'MODE: VS TACTICAL SKIP AI' : 'MODE: 2-PLAYER CLUBHOUSE PASS & PLAY',
      2.4
    );
    if (state.phase === 'AI_THINKING' && !state.match.vsAi) {
      state.isHumanTurn = true;
      state.phase = 'AIM';
      recomputePlannedDelivery();
    }
  },
  resetOrRetryCurrent: () => {
    if (state.gameMode === 'DRILLS') {
      loadTacticalDrillIntoState(state, state.drillProgress.activeDrillIndex);
      recomputePlannedDelivery();
      showBanner('DRILL RESET — READY IN THE HACK', 2.0);
      return;
    }
    state.match = createCurlingMatch({
      totalEnds: state.match.totalEnds,
      stonesPerTeam: state.match.stonesPerTeam,
      hammerTeam: 'SKERRY',
      vsAi: state.match.vsAi,
    });
    resetGlazeGridForNewSheet(state.glazeGrid);
    state.statSheet = createClubStatSheet();
    state.stones = [];
    state.brushTrail = [];
    state.collisionEffects = [];
    showBanner('FRESH PEBBLED SHEET — END 1 READY', 2.2);
    prepareNextThrow();
  },
  beginWeightCharge: () => {
    if (!state.plannedDelivery) recomputePlannedDelivery();
    state.controls.charging = true;
    state.controls.chargeWeight01 = Math.max(0.05, state.plannedDelivery.weight01 - 0.24);
    state.controls.chargeDirection = 1;
  },
  releaseWeightChargeAndDeliver: () => {
    if (!state.plannedDelivery) recomputePlannedDelivery();
    const chosenW01 = state.controls.chargeWeight01;
    const snappedW01 =
      Math.abs(chosenW01 - state.plannedDelivery.weight01) < 0.035
        ? state.plannedDelivery.weight01
        : chosenW01;
    gameApi.deliverAtExplicitWeight01(snappedW01);
  },
  deliverPlannedShotExact: () => {
    if (!state.plannedDelivery) recomputePlannedDelivery();
    launchStoneWithDelivery(state.plannedDelivery, getCurrentThrowingTeam(state.match));
  },
  deliverAtExplicitWeight01: (weight01) => {
    if (!state.plannedDelivery) recomputePlannedDelivery();
    const speed = weight01ToSpeed(weight01);
    const theta = state.plannedDelivery.theta;
    const customDelivery = {
      ...state.plannedDelivery,
      speed,
      weight01,
      vx: speed * Math.cos(theta),
      vy: speed * Math.sin(theta),
    };
    launchStoneWithDelivery(customDelivery, getCurrentThrowingTeam(state.match));
  },
  fastForwardAiSlide: () => {
    if (state.phase === 'AI_THINKING' && state.aiPlannedShot) {
      launchStoneWithDelivery(state.aiPlannedShot.delivery, getCurrentThrowingTeam(state.match));
    }
    let guard = 0;
    while (state.phase === 'SLIDING' && !state.isHumanTurn && guard < 120) {
      stepSlidingSimulation(0.05, true);
      guard++;
    }
  },
  advanceFromSummary: () => {
    state.activeDrawer = null;
    if (state.phase === 'MATCH_OVER') {
      gameApi.resetOrRetryCurrent();
      return;
    }
    // New end starts on freshly scraped/pebbled sheet (or carries light frost reset)
    resetGlazeGridForNewSheet(state.glazeGrid);
    state.match.currentEnd += 1;
    state.match.stonesDeliveredInEnd = 0;
    state.stones = [];
    state.brushTrail = [];
    state.collisionEffects = [];
    prepareNextThrow();
  },
};

function updateSimulation(dt) {
  if (state.helpOpen || state.stagedFreeze) return;

  state.simTime += dt;
  if (state.bannerTimer > 0) {
    state.bannerTimer = Math.max(0, state.bannerTimer - dt);
  }
  for (let i = state.collisionEffects.length - 1; i >= 0; i--) {
    state.collisionEffects[i].age += dt;
    if (state.collisionEffects[i].age >= state.collisionEffects[i].maxAge) {
      state.collisionEffects.splice(i, 1);
    }
  }

  if (state.phase === 'AIM' && state.isHumanTurn) {
    updateAimKeyboardInput(dt);
  } else if (state.phase === 'AI_THINKING') {
    state.aiThinkTimer -= dt;
    if (state.aiThinkTimer <= 0 && state.aiPlannedShot) {
      launchStoneWithDelivery(state.aiPlannedShot.delivery, getCurrentThrowingTeam(state.match));
    }
  } else if (state.phase === 'SLIDING') {
    stepSlidingSimulation(dt, false);
  }
}

function renderCompleteFrame() {
  const { scale, offsetX, offsetY, dpr } = state.renderTransform;
  const rink = getRinkByIndex(state.activeRinkIndex);
  const skipProfile = getSkipByIndex(state.activeSkipIndex);
  const iceEnv = { glazeGrid: state.glazeGrid, rink };

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = rink.palette.backdropBot;
  ctx.fillRect(0, 0, canvas.width / dpr, canvas.height / dpr);

  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);

  renderChampionshipRinkBoards(ctx, state, rink);
  renderPebbledIceAndGlazedLanes(ctx, state, rink);
  renderDrillMedalTargetRings(ctx, state);
  renderSkipBroomAndDualCurlCorridors(ctx, state, iceEnv);
  renderFrostedBrushTrailAndSweepers(ctx, state);

  const houseEval = evaluateHouseCountingStones(state.stones);
  const shotStoneId = houseEval.countingStoneIds.length > 0 ? houseEval.countingStoneIds[0] : null;
  const countingSet = new Set(houseEval.countingStoneIds);
  const hideLeftStones = state.hackSplitView && state.phase === 'AIM' && state.activeDrawer === null;

  for (const stone of state.stones) {
    renderAilsaGraniteStone(
      ctx,
      stone,
      {
        isShotStone: stone.id === shotStoneId,
        isCounting: countingSet.has(stone.id),
        hideUnderLeftInset: hideLeftStones,
      },
      state.cameraLeftX
    );
  }

  renderGraniteImpactShockwaves(ctx, state.collisionEffects, state.stones, state.cameraLeftX);
  renderBrassEndMeasureCalipers(ctx, state);
  renderTourAndDrillsDrawer(ctx, state);
  renderClubStatSheetDrawer(ctx, state);
  renderClubhouseScoreboardHeader(ctx, state, rink, skipProfile);
  renderStopwatchAndControlsDeck(ctx, state, rink);
  renderHelpRulesOverlay(ctx, state);

  ctx.restore();
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();
attachMouseAndKeyboardControls(canvas, gameApi);

const params = new URLSearchParams(window.location.search);
const requestedShot = params.get('shot');
if (requestedShot && applyDeterministicScreenshotStage(state, requestedShot)) {
  state.stagedFreeze = true;
} else {
  prepareNextThrow();
}

window.__curlingState = () => ({
  mode: state.gameMode,
  drawer: state.activeDrawer,
  rink: getRinkByIndex(state.activeRinkIndex).id,
  skip: getSkipByIndex(state.activeSkipIndex).id,
  phase: state.phase,
  end: state.match.currentEnd,
  hammer: state.match.hammerTeam,
  totals: state.match.totals,
  stonesInPlay: state.stones.filter((s) => s.inPlay).length,
  glazePct: computeSheetGlazeCoveragePct(state.glazeGrid),
  shotsLogged: state.statSheet.shots.length,
  houseEval: evaluateHouseCountingStones(state.stones),
});

let lastTimestamp = performance.now();
function frameLoop(now) {
  const rawDt = (now - lastTimestamp) / 1000;
  lastTimestamp = now;
  const dt = Math.max(0.001, Math.min(0.05, rawDt));
  updateSimulation(dt);
  renderCompleteFrame();
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
