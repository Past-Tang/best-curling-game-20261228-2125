// Authentic World Curling sheet dimensions (meters) and 1:1 isotropic overhead projection.

export const SHEET_BOUNDS = {
  totalLength: 38.2,
  width: 4.75,
  halfWidth: 2.375,
  releaseX: 3.1,
  backboardX: 37.9,
};

export const HOUSE_RING_RADII = {
  twelveFoot: 1.829,
  eightFoot: 1.219,
  fourFoot: 0.61,
  button: 0.19,
};

export const HACK_ORIGIN = { x: 0.0, y: 0.0 };
export const NEAR_TEE_LINE_X = 1.83;
export const NEAR_HOG_LINE_X = 8.23;
export const HOG_LINE_Y = 27.74;
export const FAR_HOG_LINE_X = 27.74;
export const TEE_LINE_Y = 34.14;
export const FAR_TEE_LINE_X = 34.14;
export const BACK_LINE_Y = 35.969;
export const FAR_BACK_LINE_X = 35.969;
export const FAR_HACK_X = 37.35;

export const TEE_CENTER = { x: FAR_TEE_LINE_X, y: 0.0 };
export const STONE_RADIUS = 0.152;
export const STONE_MASS_KG = 19.1;

export const VIEWPORT_LAYOUT = {
  logicalWidth: 1280,
  logicalHeight: 800,
  scoreboard: { x: 0, y: 0, w: 1280, h: 102 },
  miniSheet: { x: 24, y: 108, w: 1232, h: 32 },
  rinkOuter: { x: 20, y: 146, w: 1240, h: 530 },
  iceRect: { x: 56, y: 192, w: 1168, h: 440, centerY: 412 },
  hudDeck: { x: 20, y: 684, w: 1240, h: 104 },
  pixelsPerMeter: 440 / 4.75,
  houseCameraLeftX: 25.35,
};

export function distanceToTee(stone) {
  return Math.hypot(stone.x - TEE_CENTER.x, stone.y - TEE_CENTER.y);
}

export function isStoneInHouse(stone) {
  if (!stone.inPlay) return false;
  return distanceToTee(stone) <= HOUSE_RING_RADII.twelveFoot + STONE_RADIUS;
}

export function isStoneInFreeGuardZone(stone) {
  if (!stone.inPlay) return false;
  if (isStoneInHouse(stone)) return false;
  return (
    stone.x + STONE_RADIUS >= FAR_HOG_LINE_X &&
    stone.x - STONE_RADIUS <= FAR_TEE_LINE_X
  );
}

export function isStoneOutOfBounds(stone) {
  if (Math.abs(stone.y) + STONE_RADIUS >= SHEET_BOUNDS.halfWidth) {
    return 'SIDE_BOARD';
  }
  if (stone.x - STONE_RADIUS > FAR_BACK_LINE_X) {
    return 'BACK_LINE';
  }
  return null;
}

export function getVisibleWorldSpanMeters() {
  return VIEWPORT_LAYOUT.iceRect.w / VIEWPORT_LAYOUT.pixelsPerMeter;
}

export function clampCameraLeftX(desiredLeftX) {
  const span = getVisibleWorldSpanMeters();
  const minLeft = -0.75;
  const maxLeft = VIEWPORT_LAYOUT.houseCameraLeftX;
  return Math.max(minLeft, Math.min(maxLeft, Math.min(desiredLeftX, SHEET_BOUNDS.totalLength - span + 0.35)));
}

export function worldToScreen(wx, wy, cameraLeftX = VIEWPORT_LAYOUT.houseCameraLeftX) {
  const ppm = VIEWPORT_LAYOUT.pixelsPerMeter;
  return {
    x: VIEWPORT_LAYOUT.iceRect.x + (wx - cameraLeftX) * ppm,
    y: VIEWPORT_LAYOUT.iceRect.centerY + wy * ppm,
  };
}

export function screenToWorld(sx, sy, cameraLeftX = VIEWPORT_LAYOUT.houseCameraLeftX) {
  const ppm = VIEWPORT_LAYOUT.pixelsPerMeter;
  return {
    x: cameraLeftX + (sx - VIEWPORT_LAYOUT.iceRect.x) / ppm,
    y: (sy - VIEWPORT_LAYOUT.iceRect.centerY) / ppm,
  };
}

export function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}
