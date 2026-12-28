// Main curling simulation loop, camera tracking, turn orchestration, and deterministic ?shot=... entrypoint.

import {
  SHEET_BOUNDS,
  VIEWPORT_LAYOUT,
  clampCameraLeftX,
} from './sheet-geometry.js';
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
  selectSkipTacticalShot,
  solveHackDeliveryForTarget,
  weight01ToSpeed,
} from './tactical-skip-ai.js';
import { renderCompleteCurlingFrame } from './rink-renderer.js';
import {
  createGraniteSoundscape,
  modulateStoneIceRoar,
  playEndScoringChime,
  toggleGraniteMute,
  triggerBroomScrubSwish,
  triggerGraniteCollisionClack,
  unlockGraniteAudio,
} from './granite-audio.js';
import {
  adjustSkipBroomTarget,
  attachMouseAndKeyboardControls,
  chargeHackDeliveryWeight,
  createAimAndControlsState,
  setManualSweepingIntensity,
} from './controls-hud.js';
import { applyDeterministicScreenshotStage } from './shot-staging.js';

const canvas = document.getElementById('curling-rink-canvas');
const announcer = document.getElementById('live-match-announcer');
const ctx = canvas.getContext('2d');

const state = {
  match: createCurlingMatch({ totalEnds: 8, stonesPerTeam: 8, hammerTeam: 'SKERRY', vsAi: true }),
  stones: [],
  nextStoneId: 1,
  sweeper: createSweeperPairState(),
  brushTrail: [],
  collisionEffects: [],
  controls: createAimAndControlsState(),
  audio: createGraniteSoundscape(),
  plannedDelivery: null,
  currentCallLabel: 'DRAW TO FOUR-FOOT',
  preShotSnapshot: [],
  phase: 'AIM', // 'AIM' | 'AI_THINKING' | 'SLIDING' | 'END_SUMMARY' | 'MATCH_OVER'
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

function announce(message) {
  if (announcer && announcer.textContent !== message) {
    announcer.textContent = message;
  }
}

function showBanner(text, duration = 3.2) {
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
  state.plannedDelivery = solveHackDeliveryForTarget(
    c.targetX,
    c.targetY,
    c.turnDir,
    c.throughSpeed,
    0
  );
  state.currentCallLabel = `${c.turnDir > 0 ? 'IN-TURN' : 'OUT-TURN'} ${state.plannedDelivery.zone.label}`;
  c.dirty = false;
}

function prepareNextThrow() {
  for (const s of state.stones) {
    s.isDeliveredShooter = false;
    s.postContact = false;
  }
  state.sweeper = createSweeperPairState();
  state.controls.charging = false;

  if (state.match.stonesDeliveredInEnd >= state.match.totalStonesPerEnd) {
    const summary = scoreCompletedEnd(state.match, state.stones);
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
    state.aiPlannedShot = selectSkipTacticalShot(state.match, state.stones, throwingTeam);
    state.currentCallLabel = state.aiPlannedShot.callLabel;
    state.aiThinkTimer = 0.75;
    announce(`Skerry Skip calls ${state.currentCallLabel}.`);
  }
}

function launchStoneWithDelivery(delivery, teamId) {
  state.preShotSnapshot = snapshotPreDeliveryStones(state.stones);
  state.brushTrail = [];
  state.sweeper = createSweeperPairState();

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
  const deliveredStone = state.stones.find((s) => s.isDeliveredShooter) || null;
  const ruleCheck = enforceFiveRockFreeGuardRule(
    state.match,
    state.stones,
    state.preShotSnapshot,
    deliveredStone
  );
  if (ruleCheck.bannerText) {
    showBanner(ruleCheck.bannerText, 3.4);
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
  // Smooth simulation time scale: brisk down mid-sheet, suspenseful inside the house!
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
      }
    );
    if (moving) anyMoving = true;
  }

  // Update camera to glide smoothly behind the sliding stone until locking onto the Far House view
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
  isHumanControlledTurn: () => state.isHumanTurn,
  isHelpOpen: () => state.helpOpen,
  onUserGesture: () => {
    state.stagedFreeze = false;
    unlockGraniteAudio(state.audio);
  },
  toggleHelpModal: (force) => {
    state.helpOpen = typeof force === 'boolean' ? force : !state.helpOpen;
  },
  toggleMute: () => {
    const muted = toggleGraniteMute(state.audio);
    announce(muted ? 'Audio muted.' : 'Granite audio enabled.');
  },
  toggleMatchEndsFormat: () => {
    const nextEnds = state.match.totalEnds === 8 ? 4 : 8;
    const nextStones = nextEnds === 4 ? 4 : 8;
    state.match = createCurlingMatch({
      totalEnds: nextEnds,
      stonesPerTeam: nextStones,
      hammerTeam: 'SKERRY',
      vsAi: state.match.vsAi,
    });
    state.stones = [];
    state.brushTrail = [];
    showBanner(`NEW ${nextEnds}-END MATCH (${nextStones} STONES PER TEAM)`, 2.5);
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
  resetMatch: () => {
    state.match = createCurlingMatch({
      totalEnds: state.match.totalEnds,
      stonesPerTeam: state.match.stonesPerTeam,
      hammerTeam: 'SKERRY',
      vsAi: state.match.vsAi,
    });
    state.stones = [];
    state.brushTrail = [];
    state.collisionEffects = [];
    showBanner('FRESH ICE PEBBLED — END 1 READY', 2.2);
    prepareNextThrow();
  },
  beginWeightCharge: () => {
    if (!state.plannedDelivery) recomputePlannedDelivery();
    state.controls.charging = true;
    // Start slightly below target notch so holding smoothly sweeps across the golden sweet spot!
    state.controls.chargeWeight01 = Math.max(0.05, state.plannedDelivery.weight01 - 0.24);
    state.controls.chargeDirection = 1;
  },
  releaseWeightChargeAndDeliver: () => {
    if (!state.plannedDelivery) recomputePlannedDelivery();
    const chosenW01 = state.controls.chargeWeight01;
    // Magnetic forgiveness within +/- 3.5% of the golden target notch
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
    if (state.phase === 'MATCH_OVER') {
      gameApi.resetMatch();
      return;
    }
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

function renderFrame() {
  const { scale, offsetX, offsetY, dpr } = state.renderTransform;
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#170f0a';
  ctx.fillRect(0, 0, canvas.width / dpr, canvas.height / dpr);

  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);
  renderCompleteCurlingFrame(ctx, state);
  ctx.restore();
}

// Bootstrap resize, controls, optional ?shot=... deterministic staging, and 60fps loop
window.addEventListener('resize', resizeCanvas);
resizeCanvas();
attachMouseAndKeyboardControls(canvas, gameApi);

const params = new URLSearchParams(window.location.search);
const requestedShot = params.get('shot');
if (requestedShot && applyDeterministicScreenshotStage(state, requestedShot)) {
  // Keep deterministic staged frame steady until the user moves/clicks/presses any key!
  state.stagedFreeze = true;
} else {
  prepareNextThrow();
}

// Expose read-only inspection hook for automated playtesting without altering gameplay
window.__curlingState = () => ({
  phase: state.phase,
  end: state.match.currentEnd,
  hammer: state.match.hammerTeam,
  totals: state.match.totals,
  stonesInPlay: state.stones.filter((s) => s.inPlay).length,
  houseEval: evaluateHouseCountingStones(state.stones),
});

let lastTimestamp = performance.now();
function frameLoop(now) {
  const rawDt = (now - lastTimestamp) / 1000;
  lastTimestamp = now;
  const dt = Math.max(0.001, Math.min(0.05, rawDt));
  updateSimulation(dt);
  renderFrame();
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
