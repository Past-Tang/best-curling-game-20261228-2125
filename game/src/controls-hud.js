// Mouse + keyboard curling controls: Skip target broom, 12 called shots, weight charge, sweeping, and Tour/Drill/Stats tabs.

import {
  FAR_TEE_LINE_X,
  VIEWPORT_LAYOUT,
  screenToWorld,
} from './sheet-geometry.js';
import { SKIP_CALLED_SHOTS } from './tactical-skip-ai.js';

export const HUD_HIT_BOXES = {
  tabTourBtn: { x: 18, y: 64, w: 68, h: 25 },
  tabDrillsBtn: { x: 92, y: 64, w: 80, h: 25 },
  tabStatsBtn: { x: 178, y: 64, w: 82, h: 25 },
  topHackCamBtn: { x: 1166, y: 35, w: 86, h: 22 },
  topSoundBtn: { x: 1166, y: 64, w: 42, h: 24 },
  topHelpBtn: { x: 1212, y: 64, w: 40, h: 24 },

  calledShotBtn: { x: 196, y: 690, w: 210, h: 21 },
  inTurnBtn: { x: 34, y: 718, w: 180, h: 56 },
  outTurnBtn: { x: 224, y: 718, w: 180, h: 56 },
  weightBar: { x: 454, y: 724, w: 408, h: 30 },
  zoneButtons: [
    { id: 'GUARD', x: 454, y: 760, w: 96, h: 22, targetX: 30.35, throughSpeed: 0 },
    { id: 'DRAW', x: 558, y: 760, w: 96, h: 22, targetX: 34.14, throughSpeed: 0 },
    { id: 'CONTROL', x: 662, y: 760, w: 96, h: 22, targetX: 33.4, throughSpeed: 1.42 },
    { id: 'TAKEOUT', x: 766, y: 760, w: 96, h: 22, targetX: 34.1, throughSpeed: 2.48 },
  ],
  primaryActionBtn: { x: 904, y: 698, w: 338, h: 56 },

  drawerCloseBtn: { x: 484, y: 208, w: 90, h: 23 },
  cycleRinkBtn: { x: 78, y: 242, w: 244, h: 25 },
  cycleSkipBtn: { x: 330, y: 242, w: 244, h: 25 },
};

export function createAimAndControlsState() {
  return {
    targetX: FAR_TEE_LINE_X,
    targetY: 0.0,
    turnDir: 1,
    throughSpeed: 0,
    calledShotId: 'DRAW_BUTTON',
    calledShotIndex: 2,
    weightPresetId: 'DRAW',
    charging: false,
    chargeWeight01: 0.34,
    chargeDirection: 1,
    keysDown: new Set(),
    pointerDown: false,
    pointerLogicalX: 640,
    pointerLogicalY: 412,
    mouseScrubBoost: 0,
    manualSweepIntensity: 0,
    dirty: true,
  };
}

export function adjustSkipBroomTarget(controls, dxMeters, dyMeters) {
  controls.targetX = Math.max(28.1, Math.min(36.05, controls.targetX + dxMeters));
  controls.targetY = Math.max(-2.1, Math.min(2.1, controls.targetY + dyMeters));
  controls.dirty = true;
}

export function toggleHandleTurnDirection(controls, explicitTurn = null) {
  controls.turnDir = explicitTurn !== null ? explicitTurn : -controls.turnDir;
  controls.dirty = true;
}

export function cycleCalledShotPreset(controls, step = 1) {
  const len = SKIP_CALLED_SHOTS.length;
  controls.calledShotIndex = ((controls.calledShotIndex + step) % len + len) % len;
  const preset = SKIP_CALLED_SHOTS[controls.calledShotIndex];
  controls.calledShotId = preset.id;
  controls.targetX = preset.defaultX;
  controls.targetY = preset.defaultY;
  controls.throughSpeed = preset.throughSpeed;
  controls.weightPresetId =
    preset.throughSpeed >= 2.0
      ? 'TAKEOUT'
      : preset.throughSpeed > 0.5
        ? 'CONTROL'
        : preset.defaultX < 32.0
          ? 'GUARD'
          : 'DRAW';
  controls.dirty = true;
  return preset;
}

export function selectWeightPreset(controls, presetId) {
  const found = HUD_HIT_BOXES.zoneButtons.find((z) => z.id === presetId);
  if (!found) return;
  controls.weightPresetId = found.id;
  controls.throughSpeed = found.throughSpeed;
  if (found.id === 'GUARD' && controls.targetX > 32.3) {
    controls.targetX = 30.4;
    controls.calledShotId = 'CENTER_GUARD';
  } else if (found.id === 'DRAW' && controls.targetX < 32.2) {
    controls.targetX = FAR_TEE_LINE_X;
    controls.calledShotId = 'DRAW_BUTTON';
  } else if (found.id === 'CONTROL') {
    controls.calledShotId = 'TAP_RAISE';
  } else if (found.id === 'TAKEOUT') {
    controls.calledShotId = 'DOUBLE_TAKEOUT';
  }
  controls.dirty = true;
}

export function chargeHackDeliveryWeight(controls, idealWeight01, dt) {
  if (!controls.charging) {
    controls.chargeWeight01 = idealWeight01;
    return controls.chargeWeight01;
  }
  const rate = 0.72;
  controls.chargeWeight01 += controls.chargeDirection * rate * dt;
  if (controls.chargeWeight01 >= 1.0) {
    controls.chargeWeight01 = 1.0;
    controls.chargeDirection = -1;
  } else if (controls.chargeWeight01 <= 0.04) {
    controls.chargeWeight01 = 0.04;
    controls.chargeDirection = 1;
  }
  return controls.chargeWeight01;
}

export function setManualSweepingIntensity(controls, dt) {
  const keySweep =
    controls.keysDown.has('Space') ||
    controls.keysDown.has('KeyW') ||
    controls.keysDown.has('ArrowUp');
  const mouseHoldSweep = controls.pointerDown;
  controls.mouseScrubBoost = Math.max(0, controls.mouseScrubBoost - 2.4 * dt);

  let desired = 0;
  if (keySweep || mouseHoldSweep) {
    desired = 0.94;
  }
  if (controls.mouseScrubBoost > 0.05) {
    desired = Math.max(desired, Math.min(1, controls.mouseScrubBoost));
  }
  controls.manualSweepIntensity = desired;
  return desired;
}

function insideBox(px, py, box) {
  return px >= box.x && px <= box.x + box.w && py >= box.y && py <= box.y + box.h;
}

export function clientToLogicalCoords(canvas, clientX, clientY, renderTransform) {
  const rect = canvas.getBoundingClientRect();
  const cssX = clientX - rect.left;
  const cssY = clientY - rect.top;
  return {
    x: (cssX - renderTransform.offsetX) / renderTransform.scale,
    y: (cssY - renderTransform.offsetY) / renderTransform.scale,
  };
}

export function attachMouseAndKeyboardControls(canvas, api) {
  const controls = api.getControls();

  const onPointerMove = (evt) => {
    const pt = clientToLogicalCoords(canvas, evt.clientX, evt.clientY, api.getRenderTransform());
    const dx = pt.x - controls.pointerLogicalX;
    const dy = pt.y - controls.pointerLogicalY;
    controls.pointerLogicalX = pt.x;
    controls.pointerLogicalY = pt.y;

    const phase = api.getPhase();
    if (phase === 'SLIDING' && api.isHumanControlledTurn()) {
      const pixelMove = Math.hypot(dx, dy);
      if (pixelMove > 4) {
        controls.mouseScrubBoost = Math.min(1, controls.mouseScrubBoost + pixelMove / 52);
      }
      return;
    }

    if (phase === 'AIM' && api.isHumanControlledTurn() && !controls.charging) {
      const ice = VIEWPORT_LAYOUT.iceRect;
      const minAimPx = api.getActiveDrawer() !== null ? 592 : api.isHackSplitView() ? 380 : ice.x;
      if (pt.x >= minAimPx && pt.x <= ice.x + ice.w && pt.y >= ice.y && pt.y <= ice.y + ice.h) {
        const worldPt = screenToWorld(pt.x, pt.y, api.getCameraLeftX());
        if (worldPt.x >= 27.9 && worldPt.x <= 36.15) {
          controls.targetX = worldPt.x;
          controls.targetY = Math.max(-2.1, Math.min(2.1, worldPt.y));
          controls.dirty = true;
        }
      }
    }
  };

  const onPointerDown = (evt) => {
    if (evt.button === 2) {
      evt.preventDefault();
      if (api.getPhase() === 'AIM' && api.isHumanControlledTurn()) {
        toggleHandleTurnDirection(controls);
        api.onSkipBroomTap();
      }
      return;
    }
    if (evt.button !== 0) return;

    api.onUserGesture();
    const pt = clientToLogicalCoords(canvas, evt.clientX, evt.clientY, api.getRenderTransform());
    controls.pointerLogicalX = pt.x;
    controls.pointerLogicalY = pt.y;

    if (api.isHelpOpen()) {
      api.toggleHelpModal(false);
      return;
    }

    // Top bar mode tabs & buttons
    if (insideBox(pt.x, pt.y, HUD_HIT_BOXES.tabTourBtn)) {
      api.switchToTourMode();
      return;
    }
    if (insideBox(pt.x, pt.y, HUD_HIT_BOXES.tabDrillsBtn)) {
      api.toggleDrawer('DRILLS');
      return;
    }
    if (insideBox(pt.x, pt.y, HUD_HIT_BOXES.tabStatsBtn)) {
      api.toggleDrawer('STATS');
      return;
    }
    if (insideBox(pt.x, pt.y, HUD_HIT_BOXES.topHackCamBtn)) {
      api.toggleHackSplitView();
      return;
    }
    if (insideBox(pt.x, pt.y, HUD_HIT_BOXES.topSoundBtn)) {
      api.toggleMute();
      return;
    }
    if (insideBox(pt.x, pt.y, HUD_HIT_BOXES.topHelpBtn)) {
      api.toggleHelpModal();
      return;
    }

    // Left Drawer interactions (18 Drills / Rink & Skip selector / Stat Sheet)
    const drawer = api.getActiveDrawer();
    if (drawer !== null && insideBox(pt.x, pt.y, { x: 64, y: 198, w: 524, h: 428 })) {
      if (insideBox(pt.x, pt.y, HUD_HIT_BOXES.drawerCloseBtn)) {
        api.toggleDrawer(null);
        return;
      }
      if (drawer === 'DRILLS') {
        if (insideBox(pt.x, pt.y, HUD_HIT_BOXES.cycleRinkBtn)) {
          api.cycleRink(1);
          return;
        }
        if (insideBox(pt.x, pt.y, HUD_HIT_BOXES.cycleSkipBtn)) {
          api.cycleSkip(1);
          return;
        }
        // Check 3x6 drill grid clicks
        const gridX = 78;
        const gridY = 278;
        for (let idx = 0; idx < 18; idx++) {
          const col = idx % 3;
          const row = Math.floor(idx / 3);
          const cell = { x: gridX + col * 168, y: gridY + row * 45, w: 160, h: 40 };
          if (insideBox(pt.x, pt.y, cell)) {
            api.selectTacticalDrill(idx);
            return;
          }
        }
      }
      return;
    }

    const phase = api.getPhase();
    if (phase === 'END_SUMMARY' || phase === 'MATCH_OVER') {
      api.advanceFromSummary();
      return;
    }

    if (phase === 'SLIDING') {
      controls.pointerDown = true;
      return;
    }

    if (phase === 'AIM' && api.isHumanControlledTurn()) {
      if (insideBox(pt.x, pt.y, HUD_HIT_BOXES.calledShotBtn)) {
        const dir = pt.x < HUD_HIT_BOXES.calledShotBtn.x + HUD_HIT_BOXES.calledShotBtn.w * 0.5 ? -1 : 1;
        cycleCalledShotPreset(controls, dir);
        api.onSkipBroomTap();
        return;
      }
      if (insideBox(pt.x, pt.y, HUD_HIT_BOXES.inTurnBtn)) {
        toggleHandleTurnDirection(controls, 1);
        api.onSkipBroomTap();
        return;
      }
      if (insideBox(pt.x, pt.y, HUD_HIT_BOXES.outTurnBtn)) {
        toggleHandleTurnDirection(controls, -1);
        api.onSkipBroomTap();
        return;
      }
      for (const zb of HUD_HIT_BOXES.zoneButtons) {
        if (insideBox(pt.x, pt.y, zb)) {
          selectWeightPreset(controls, zb.id);
          api.onSkipBroomTap();
          return;
        }
      }
      if (insideBox(pt.x, pt.y, HUD_HIT_BOXES.weightBar)) {
        const w01 = (pt.x - HUD_HIT_BOXES.weightBar.x) / HUD_HIT_BOXES.weightBar.w;
        api.deliverAtExplicitWeight01(Math.max(0.05, Math.min(0.99, w01)));
        return;
      }
      if (insideBox(pt.x, pt.y, HUD_HIT_BOXES.primaryActionBtn) || insideBox(pt.x, pt.y, VIEWPORT_LAYOUT.iceRect)) {
        if (insideBox(pt.x, pt.y, VIEWPORT_LAYOUT.iceRect)) {
          const minAimPx = api.getActiveDrawer() !== null ? 592 : api.isHackSplitView() ? 380 : VIEWPORT_LAYOUT.iceRect.x;
          if (pt.x >= minAimPx) {
            const worldPt = screenToWorld(pt.x, pt.y, api.getCameraLeftX());
            if (worldPt.x >= 27.9 && worldPt.x <= 36.15) {
              controls.targetX = worldPt.x;
              controls.targetY = Math.max(-2.1, Math.min(2.1, worldPt.y));
              controls.dirty = true;
            }
          }
        }
        controls.pointerDown = true;
        api.beginWeightCharge();
      }
    }
  };

  const onPointerUp = () => {
    controls.pointerDown = false;
    if (controls.charging && api.getPhase() === 'AIM' && api.isHumanControlledTurn()) {
      api.releaseWeightChargeAndDeliver();
    }
  };

  const onWheel = (evt) => {
    if (api.getPhase() === 'AIM' && api.isHumanControlledTurn()) {
      evt.preventDefault();
      adjustSkipBroomTarget(controls, evt.deltaY > 0 ? -0.45 : 0.45, 0);
    }
  };

  const onKeyDown = (evt) => {
    api.onUserGesture();
    controls.keysDown.add(evt.code);

    if (evt.code === 'KeyH' || (evt.key === '?' && !evt.ctrlKey)) {
      api.toggleHelpModal();
      return;
    }
    if (api.isHelpOpen() && (evt.code === 'Escape' || evt.code === 'Space' || evt.code === 'Enter')) {
      evt.preventDefault();
      api.toggleHelpModal(false);
      return;
    }
    if (evt.code === 'Tab') {
      evt.preventDefault();
      api.toggleDrawer(api.getActiveDrawer() === 'STATS' ? null : 'STATS');
      return;
    }
    if (evt.code === 'KeyG') {
      api.toggleDrawer(api.getActiveDrawer() === 'DRILLS' ? null : 'DRILLS');
      return;
    }
    if (evt.code === 'KeyV') {
      api.toggleHackSplitView();
      return;
    }
    if (evt.code === 'KeyK') {
      api.cycleRink(1);
      return;
    }
    if (evt.code === 'KeyL') {
      api.cycleSkip(1);
      return;
    }
    if (evt.code === 'KeyM') {
      api.toggleMute();
      return;
    }
    if (evt.code === 'KeyF') {
      api.toggleMatchEndsFormat();
      return;
    }
    if (evt.code === 'KeyP') {
      api.toggleOpponentMode();
      return;
    }
    if (evt.code === 'KeyR') {
      api.resetOrRetryCurrent();
      return;
    }

    const phase = api.getPhase();
    if (phase === 'END_SUMMARY' || phase === 'MATCH_OVER') {
      if (evt.code === 'Space' || evt.code === 'Enter') {
        evt.preventDefault();
        api.advanceFromSummary();
      }
      return;
    }

    if (phase === 'AIM' && api.isHumanControlledTurn()) {
      if (evt.code === 'KeyQ' || evt.code === 'KeyE') {
        evt.preventDefault();
        toggleHandleTurnDirection(controls);
        api.onSkipBroomTap();
      } else if (evt.code === 'KeyC') {
        cycleCalledShotPreset(controls, 1);
        api.onSkipBroomTap();
      } else if (evt.code === 'Digit1') {
        selectWeightPreset(controls, 'GUARD');
      } else if (evt.code === 'Digit2') {
        selectWeightPreset(controls, 'DRAW');
      } else if (evt.code === 'Digit3') {
        selectWeightPreset(controls, 'CONTROL');
      } else if (evt.code === 'Digit4') {
        selectWeightPreset(controls, 'TAKEOUT');
      } else if (evt.code === 'Enter') {
        evt.preventDefault();
        api.deliverPlannedShotExact();
      } else if (evt.code === 'Space' && !evt.repeat) {
        evt.preventDefault();
        api.beginWeightCharge();
      }
    } else if (phase === 'SLIDING' || phase === 'AI_THINKING') {
      if (evt.code === 'Space') {
        evt.preventDefault();
      }
      if (evt.code === 'KeyN' && !api.isHumanControlledTurn()) {
        api.fastForwardAiSlide();
      }
    }
  };

  const onKeyUp = (evt) => {
    controls.keysDown.delete(evt.code);
    if (evt.code === 'Space' && controls.charging && api.getPhase() === 'AIM' && api.isHumanControlledTurn()) {
      api.releaseWeightChargeAndDeliver();
    }
  };

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
}
