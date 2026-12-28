// Mouse + keyboard curling controls: Skip target broom, in-turn/out-turn curl, weight charge, and brush scrubbing.

import {
  FAR_TEE_LINE_X,
  SHEET_BOUNDS,
  VIEWPORT_LAYOUT,
  screenToWorld,
} from './sheet-geometry.js';

export const HUD_HIT_BOXES = {
  inTurnBtn: { x: 34, y: 718, w: 180, h: 56 },
  outTurnBtn: { x: 224, y: 718, w: 180, h: 56 },
  weightBar: { x: 454, y: 724, w: 408, h: 32 },
  zoneButtons: [
    { id: 'GUARD', x: 454, y: 760, w: 96, h: 22, targetX: 30.35, throughSpeed: 0 },
    { id: 'DRAW', x: 558, y: 760, w: 96, h: 22, targetX: 34.14, throughSpeed: 0 },
    { id: 'CONTROL', x: 662, y: 760, w: 96, h: 22, targetX: 33.9, throughSpeed: 1.35 },
    { id: 'TAKEOUT', x: 766, y: 760, w: 96, h: 22, targetX: 34.14, throughSpeed: 2.45 },
  ],
  primaryActionBtn: { x: 904, y: 698, w: 338, h: 56 },
  topFormatBtn: { x: 22, y: 64, w: 112, h: 26 },
  topModeBtn: { x: 140, y: 64, w: 112, h: 26 },
  topSoundBtn: { x: 1164, y: 68, w: 46, h: 24 },
  topHelpBtn: { x: 1216, y: 68, w: 44, h: 24 },
};

export function createAimAndControlsState() {
  return {
    targetX: FAR_TEE_LINE_X,
    targetY: 0.0,
    turnDir: 1, // +1 = IN-TURN (CW), -1 = OUT-TURN (CCW)
    throughSpeed: 0, // 0 = Stop/Draw/Guard at target, >0 = Takeout through target
    weightPresetId: 'DRAW',
    charging: false,
    chargeWeight01: 0.34,
    chargeDirection: 1,
    lockedTargetWeight01: 0.34,
    keysDown: new Set(),
    pointerDown: false,
    pointerLogicalX: 640,
    pointerLogicalY: 412,
    mouseScrubBoost: 0,
    manualSweepIntensity: 0,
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

export function selectWeightPreset(controls, presetId) {
  const found = HUD_HIT_BOXES.zoneButtons.find((z) => z.id === presetId);
  if (!found) return;
  controls.weightPresetId = found.id;
  controls.throughSpeed = found.throughSpeed;
  if (found.id === 'GUARD' && controls.targetX > 32.3) {
    controls.targetX = 30.4;
  } else if (found.id === 'DRAW' && controls.targetX < 32.2) {
    controls.targetX = FAR_TEE_LINE_X;
  }
  controls.dirty = true;
}

export function chargeHackDeliveryWeight(controls, idealWeight01, dt) {
  if (!controls.charging) {
    controls.chargeWeight01 = idealWeight01;
    controls.lockedTargetWeight01 = idealWeight01;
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
    desired = 0.92;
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
        controls.mouseScrubBoost = Math.min(1, controls.mouseScrubBoost + pixelMove / 55);
      }
      return;
    }

    if (phase === 'AIM' && api.isHumanControlledTurn() && !controls.charging) {
      const ice = VIEWPORT_LAYOUT.iceRect;
      if (pt.x >= ice.x && pt.x <= ice.x + ice.w && pt.y >= ice.y && pt.y <= ice.y + ice.h) {
        const worldPt = screenToWorld(pt.x, pt.y, api.getCameraLeftX());
        if (worldPt.x >= 27.9 && worldPt.x <= 36.15) {
          controls.targetX = worldPt.x;
          controls.targetY = Math.max(-2.1, Math.min(2.1, worldPt.y));
          if (controls.throughSpeed === 0) {
            controls.weightPresetId = worldPt.x < 32.3 ? 'GUARD' : 'DRAW';
          }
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

    // Top bar buttons
    if (insideBox(pt.x, pt.y, HUD_HIT_BOXES.topFormatBtn)) {
      api.toggleMatchEndsFormat();
      return;
    }
    if (insideBox(pt.x, pt.y, HUD_HIT_BOXES.topModeBtn)) {
      api.toggleOpponentMode();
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
      if (insideBox(pt.x, pt.y, HUD_HIT_BOXES.inTurnBtn)) {
        toggleHandleTurnDirection(controls, 1);
        return;
      }
      if (insideBox(pt.x, pt.y, HUD_HIT_BOXES.outTurnBtn)) {
        toggleHandleTurnDirection(controls, -1);
        return;
      }
      for (const zb of HUD_HIT_BOXES.zoneButtons) {
        if (insideBox(pt.x, pt.y, zb)) {
          selectWeightPreset(controls, zb.id);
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
          const worldPt = screenToWorld(pt.x, pt.y, api.getCameraLeftX());
          if (worldPt.x >= 27.9 && worldPt.x <= 36.15) {
            controls.targetX = worldPt.x;
            controls.targetY = Math.max(-2.1, Math.min(2.1, worldPt.y));
            controls.dirty = true;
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
      const step = evt.deltaY > 0 ? -0.45 : 0.45;
      adjustSkipBroomTarget(controls, step, 0);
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
      api.resetMatch();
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
      if (evt.code === 'KeyQ' || evt.code === 'KeyE' || evt.code === 'Tab') {
        evt.preventDefault();
        toggleHandleTurnDirection(controls);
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
