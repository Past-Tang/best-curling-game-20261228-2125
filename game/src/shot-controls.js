// Keyboard and mouse rink controls with synchronous aim latching, intentional charge threshold, and scrubbing.

import { weight01ToReleaseSpeed } from './delivery.js';

export function getBenchHitBoxes() {
  return BENCH_BOXES;
}

export function createControlsState() {
  return {
    targetX: 34.14, targetY: 0.0, turnDir: 1, throughSpeed: 0,
    calledShotId: 'COME_AROUND', calledShotIndex: 0, weightPresetId: 'DRAW',
    charging: false, chargeStartedAtMs: 0, chargeFromIce: false, chargeWeight01: 0.34, chargeDir: 1,
    latchedPlan: null, keysDown: new Set(), pointerDown: false, pointerX: 640, pointerY: 410,
    scrubBoost: 0, manualSweep: 0, dirty: true,
  };
}

export function beginHackWeightCharge(controls, plan, fromIce = false) {
  controls.latchedPlan = { ...plan };
  controls.charging = true;
  controls.chargeFromIce = fromIce;
  controls.chargeStartedAtMs = performance.now();
  controls.chargeWeight01 = Math.max(0.12, plan.weight01 - 0.18);
  controls.chargeDir = 1;
}

export function stepWeightChargeMeter(controls, idealWeight01, dt) {
  if (!controls.charging) {
    controls.chargeWeight01 = idealWeight01;
    return idealWeight01;
  }
  controls.chargeWeight01 += controls.chargeDir * 0.68 * dt;
  if (controls.chargeWeight01 >= 1.0) { controls.chargeWeight01 = 1.0; controls.chargeDir = -1; }
  else if (controls.chargeWeight01 <= 0.1) { controls.chargeWeight01 = 0.1; controls.chargeDir = 1; }
  return controls.chargeWeight01;
}

export function releaseChargedStone(controls) {
  if (!controls.charging || !controls.latchedPlan) return null;
  const wasIceTap = controls.chargeFromIce && performance.now() - controls.chargeStartedAtMs < 115;
  const basePlan = controls.latchedPlan, weight01 = controls.chargeWeight01;
  controls.charging = false;
  controls.latchedPlan = null;
  if (wasIceTap) return null;
  const speed = weight01ToReleaseSpeed(weight01);
  return { ...basePlan, speed, weight01, vx: speed * Math.cos(basePlan.theta), vy: speed * Math.sin(basePlan.theta) };
}

export function computeManualSweepLevel(controls, dt) {
  const keyHeld = controls.keysDown.has('Space') || controls.keysDown.has('KeyW') || controls.keysDown.has('ArrowUp');
  controls.scrubBoost = Math.max(0, controls.scrubBoost - 2.3 * dt);
  let level = keyHeld || controls.pointerDown ? 0.95 : 0;
  if (controls.scrubBoost > 0.05) level = Math.max(level, Math.min(1, controls.scrubBoost));
  controls.manualSweep = level;
  return level;
}

function hitBox(px, py, box) {
  return px >= box.x && px <= box.x + box.w && py >= box.y && py <= box.y + box.h;
}

function toLogicalPoint(canvas, clientX, clientY, xform) {
  const rect = canvas.getBoundingClientRect();
  return { x: (clientX - rect.left - xform.offsetX) / xform.scale, y: (clientY - rect.top - xform.offsetY) / xform.scale };
}

export function bindRinkControls(canvas, api) {
  const controls = api.getControls();

  canvas.addEventListener('pointermove', (evt) => {
    const pt = toLogicalPoint(canvas, evt.clientX, evt.clientY, api.getTransform());
    const movePx = Math.hypot(pt.x - controls.pointerX, pt.y - controls.pointerY);
    controls.pointerX = pt.x; controls.pointerY = pt.y;
    if (api.getPhase() === 'SLIDING' && api.isHumanTurn()) {
      if (movePx > 4) controls.scrubBoost = Math.min(1, controls.scrubBoost + movePx / 50);
      return;
    }
    if (api.getPhase() === 'AIM' && api.isHumanTurn() && !controls.charging && api.getDrawer() === null) {
      api.updateAimFromScreenPoint(pt.x, pt.y, false);
    }
  });

  canvas.addEventListener('pointerdown', (evt) => {
    if (evt.button === 2) {
      evt.preventDefault();
      if (api.getPhase() === 'AIM' && api.isHumanTurn()) {
        controls.turnDir = -controls.turnDir; controls.dirty = true; api.onBroomTap();
      }
      return;
    }
    if (evt.button !== 0) return;
    api.onUserGesture();
    const pt = toLogicalPoint(canvas, evt.clientX, evt.clientY, api.getTransform());
    controls.pointerX = pt.x; controls.pointerY = pt.y;
    if (api.isHelpOpen()) { api.toggleHelp(false); return; }

    for (const [box, fn] of [
      [BENCH_BOXES.topSoundBtn, () => api.toggleMute()],
      [BENCH_BOXES.topHelpBtn, () => api.toggleHelp()],
      [BENCH_BOXES.benchSplitBtn, () => api.toggleSplitView()],
      [BENCH_BOXES.benchDrillsBtn, () => api.toggleDrawer('DRILLS')],
      [BENCH_BOXES.benchStatsBtn, () => api.toggleDrawer('STATS')],
      [BENCH_BOXES.benchTourBtn, () => api.switchToTourOrCycleRink()],
    ]) {
      if (hitBox(pt.x, pt.y, box)) { fn(); return; }
    }

    const drawer = api.getDrawer();
    if (drawer !== null && hitBox(pt.x, pt.y, { x: 64, y: 196, w: 524, h: 432 })) {
      if (hitBox(pt.x, pt.y, BENCH_BOXES.drawerCloseBtn)) { api.toggleDrawer(null); return; }
      if (drawer === 'DRILLS') {
        if (hitBox(pt.x, pt.y, BENCH_BOXES.cycleRinkBtn)) { api.cycleRink(1); return; }
        if (hitBox(pt.x, pt.y, BENCH_BOXES.cycleSkipBtn)) { api.cycleSkip(1); return; }
        for (let idx = 0; idx < 18; idx++) {
          if (hitBox(pt.x, pt.y, { x: 78 + (idx % 3) * 168, y: 278 + Math.floor(idx / 3) * 45, w: 160, h: 40 })) {
            api.selectDrill(idx); return;
          }
        }
      }
      return;
    }

    const phase = api.getPhase();
    if (phase === 'END_SUMMARY' || phase === 'MATCH_OVER') { api.advanceEnd(); return; }
    if (phase === 'SLIDING') { controls.pointerDown = true; return; }
    if (phase === 'AIM' && api.isHumanTurn()) {
      if (hitBox(pt.x, pt.y, BENCH_BOXES.calledShotBtn)) {
        api.cycleCalledShot(pt.x < BENCH_BOXES.calledShotBtn.x + BENCH_BOXES.calledShotBtn.w * 0.5 ? -1 : 1);
        return;
      }
      if (hitBox(pt.x, pt.y, BENCH_BOXES.inTurnBtn)) { controls.turnDir = 1; controls.dirty = true; api.onBroomTap(); return; }
      if (hitBox(pt.x, pt.y, BENCH_BOXES.outTurnBtn)) { controls.turnDir = -1; controls.dirty = true; api.onBroomTap(); return; }
      for (const zb of BENCH_BOXES.zoneButtons) if (hitBox(pt.x, pt.y, zb)) { api.selectWeightZone(zb); return; }
      if (hitBox(pt.x, pt.y, BENCH_BOXES.weightBar)) {
        api.previewWeightOnBar(Math.max(0.12, Math.min(0.98, (pt.x - BENCH_BOXES.weightBar.x) / BENCH_BOXES.weightBar.w)));
        return;
      }
      if (hitBox(pt.x, pt.y, BENCH_BOXES.primaryActionBtn)) { controls.pointerDown = true; api.startSyncedCharge(false); return; }
      if (api.updateAimFromScreenPoint(pt.x, pt.y, true)) { controls.pointerDown = true; api.startSyncedCharge(true); }
    }
  });

  canvas.addEventListener('dblclick', (evt) => {
    const pt = toLogicalPoint(canvas, evt.clientX, evt.clientY, api.getTransform());
    if (api.getPhase() === 'AIM' && api.isHumanTurn() && api.getDrawer() === null && api.updateAimFromScreenPoint(pt.x, pt.y, true)) {
      controls.charging = false; api.deliverExactPlan();
    }
  });

  window.addEventListener('pointerup', () => {
    controls.pointerDown = false;
    if (controls.charging && api.getPhase() === 'AIM' && api.isHumanTurn()) api.finishChargeRelease();
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (evt) => {
    if (api.getPhase() === 'AIM' && api.isHumanTurn()) {
      evt.preventDefault();
      controls.targetX = Math.max(28.1, Math.min(36.05, controls.targetX + (evt.deltaY > 0 ? -0.42 : 0.42)));
      controls.dirty = true;
    }
  }, { passive: false });

  window.addEventListener('keydown', (evt) => {
    api.onUserGesture();
    controls.keysDown.add(evt.code);
    if (evt.code === 'KeyH' || (evt.key === '?' && !evt.ctrlKey)) { api.toggleHelp(); return; }
    if (api.isHelpOpen() && ['Escape', 'Space', 'Enter'].includes(evt.code)) { evt.preventDefault(); api.toggleHelp(false); return; }
    if (evt.code === 'Tab') { evt.preventDefault(); api.toggleDrawer(api.getDrawer() === 'STATS' ? null : 'STATS'); return; }
    const direct = {
      KeyG: () => api.toggleDrawer(api.getDrawer() === 'DRILLS' ? null : 'DRILLS'),
      KeyV: () => api.toggleSplitView(), KeyK: () => api.cycleRink(1), KeyL: () => api.cycleSkip(1),
      KeyM: () => api.toggleMute(), KeyF: () => api.toggleEndsFormat(), KeyP: () => api.toggleTwoPlayer(), KeyR: () => api.resetOrRetry(),
    }[evt.code];
    if (direct) { direct(); return; }

    const phase = api.getPhase();
    if (phase === 'END_SUMMARY' || phase === 'MATCH_OVER') {
      if (evt.code === 'Space' || evt.code === 'Enter') { evt.preventDefault(); api.advanceEnd(); }
      return;
    }
    if (phase === 'AIM' && api.isHumanTurn()) {
      if (evt.code === 'KeyQ' || evt.code === 'KeyE') { evt.preventDefault(); controls.turnDir = -controls.turnDir; controls.dirty = true; api.onBroomTap(); }
      else if (evt.code === 'KeyC') api.cycleCalledShot(1);
      else if (evt.code >= 'Digit1' && evt.code <= 'Digit4') api.selectWeightZone(BENCH_BOXES.zoneButtons[Number(evt.code.slice(-1)) - 1]);
      else if (evt.code === 'Enter') { evt.preventDefault(); api.deliverExactPlan(); }
      else if (evt.code === 'Space' && !evt.repeat) { evt.preventDefault(); api.startSyncedCharge(false); }
    } else if (phase === 'SLIDING' || phase === 'AI_THINKING') {
      if (evt.code === 'Space') evt.preventDefault();
      if (evt.code === 'KeyN' && !api.isHumanTurn()) api.fastForwardAi();
    }
  });

  window.addEventListener('keyup', (evt) => {
    controls.keysDown.delete(evt.code);
    if (evt.code === 'Space' && controls.charging && api.getPhase() === 'AIM' && api.isHumanTurn()) api.finishChargeRelease();
  });
}

function box(x, y, w, h) {
  return { x, y, w, h };
}

const BENCH_BOXES = {
  topSoundBtn: box(1172, 92, 42, 24),
  topHelpBtn: box(1218, 92, 38, 24),
  calledShotBtn: box(178, 694, 208, 22),
  inTurnBtn: box(38, 722, 170, 58),
  outTurnBtn: box(216, 722, 170, 58),
  weightBar: box(424, 724, 432, 28),
  zoneButtons: [
    { id: 'GUARD', ...box(424, 758, 102, 22), targetX: 30.35, through: 0 },
    { id: 'DRAW', ...box(534, 758, 102, 22), targetX: 34.14, through: 0 },
    { id: 'CONTROL', ...box(644, 758, 102, 22), targetX: 33.3, through: 1.42 },
    { id: 'TAKEOUT', ...box(754, 758, 102, 22), targetX: 34.1, through: 2.48 },
  ],
  primaryActionBtn: box(894, 696, 346, 54),
  benchSplitBtn: box(894, 756, 82, 24),
  benchDrillsBtn: box(982, 756, 82, 24),
  benchStatsBtn: box(1070, 756, 82, 24),
  benchTourBtn: box(1158, 756, 82, 24),
  drawerCloseBtn: box(484, 208, 90, 24),
  cycleRinkBtn: box(78, 242, 244, 25),
  cycleSkipBtn: box(330, 242, 244, 25),
};
