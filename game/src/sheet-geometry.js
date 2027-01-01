// World Curling sheet geometry, 1:1 isotropic rink projection, six Nordic halls, and eight AI club skips.

export function createSheetGeometry() {
  return SHEET_DATA;
}

export function projectWorldToRink(wx, wy, camLeftX = SHEET_DATA.layout.houseCamLeftX, pane = null) {
  if (pane) {
    const ppm = pane.h / SHEET_DATA.width;
    return {
      x: pane.x + (wx - camLeftX) * ppm,
      y: pane.y + pane.h * 0.5 + wy * ppm,
      ppm,
    };
  }
  const { iceRect, ppm } = SHEET_DATA.layout;
  return {
    x: iceRect.x + (wx - camLeftX) * ppm,
    y: iceRect.centerY + wy * ppm,
    ppm,
  };
}

export function unprojectRinkToWorld(sx, sy, camLeftX = SHEET_DATA.layout.houseCamLeftX, pane = null) {
  if (pane) {
    const ppm = pane.h / SHEET_DATA.width;
    return {
      x: camLeftX + (sx - pane.x) / ppm,
      y: (sy - (pane.y + pane.h * 0.5)) / ppm,
    };
  }
  const { iceRect, ppm } = SHEET_DATA.layout;
  return {
    x: camLeftX + (sx - iceRect.x) / ppm,
    y: (sy - iceRect.centerY) / ppm,
  };
}

export function traceRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function mkRink(id, name, iceTempC, speedFactor, curlFactor, glazeRetention, timberLight, timberMid, timberDark, bumper, boardGreen, iceBase, ringBlue, ringIvory, ringRed) {
  return { id, name, iceTempC, speedFactor, curlFactor, glazeRetention, timberLight, timberMid, timberDark, bumper, boardGreen, iceBase, ringBlue, ringIvory, ringRed };
}

function mkSkip(id, name, club, style, aggression, guardBias, jitter) {
  return { id, name, club, style, aggression, guardBias, jitter };
}

const SHEET_DATA = {
  totalLength: 38.2, width: 4.75, halfWidth: 2.375,
  hackX: 0.0, nearTeeX: 1.83, releaseX: 3.1, nearHogX: 8.23,
  farHogX: 27.74, teeX: 34.14, backLineX: 35.969, farHackX: 37.35, backboardX: 37.88,
  stoneRadius: 0.154, stoneMassKg: 19.1, fixedDt: 1 / 60,
  rings: { twelveFoot: 1.829, eightFoot: 1.219, fourFoot: 0.61, button: 0.185 },
  layout: {
    width: 1280, height: 800,
    header: { x: 0, y: 0, w: 1280, h: 128 },
    rinkDeck: { x: 26, y: 134, w: 1228, h: 548 },
    iceRect: { x: 56, y: 164, w: 1168, h: 492, centerY: 410 },
    bench: { x: 26, y: 688, w: 1228, h: 102 },
    ppm: 492 / 4.75, houseCamLeftX: 26.65,
    splitPanorama: { x: 26, y: 134, w: 1228, h: 108 },
    splitHackPane: { x: 26, y: 250, w: 418, h: 432 },
    splitHousePane: { x: 454, y: 250, w: 800, h: 432 },
  },
  teams: {
    FJORD: { id: 'FJORD', name: 'FJORD', handle: '#eab308', handleLight: '#fef08a', handleDark: '#a16207' },
    SKERRY: { id: 'SKERRY', name: 'SKERRY', handle: '#dc2626', handleLight: '#fca5a5', handleDark: '#7f1d1d' },
  },
  rinks: [
    mkRink('sunnfjord', 'Sunnfjord Timber Hall', -4.5, 1.0, 1.0, 1.0, '#b78153', '#8e5d36', '#5b3920', '#793e33', '#1d3b2f', '#f2f6fa', '#1b4d7e', '#f4f1e8', '#b8332a'),
    mkRink('tromso', 'Tromso Pine & Slate Lodge', -5.1, 1.04, 1.06, 1.15, '#9e734d', '#6e4c30', '#422c1b', '#6b342b', '#183734', '#eff5fa', '#1b4978', '#f3f1e9', '#b63128'),
    mkRink('grindelwald', 'Grindelwald Alpine Larch Hall', -4.8, 0.98, 1.14, 0.96, '#c28c5c', '#94643b', '#5e3c22', '#7d3b2e', '#233d2c', '#f3f7fa', '#1f5082', '#f5f2e9', '#bc352b'),
    mkRink('are', 'Are Birchwood Curling Barn', -4.3, 1.03, 0.95, 1.05, '#c99766', '#9c6e44', '#634327', '#7a3f34', '#1d3c30', '#f2f7fb', '#1d4e7f', '#f5f3eb', '#b8332a'),
    mkRink('lillehammer', 'Lillehammer Spruce Guild', -5.0, 1.05, 1.08, 1.18, '#ad784c', '#7f5431', '#4f321c', '#73382e', '#1b382d', '#f0f6fa', '#1a4876', '#f3f0e6', '#b33027'),
    mkRink('cortina', 'Cortina Dolomite Heritage Rink', -4.6, 1.02, 1.05, 1.1, '#b98252', '#8a5a35', '#56351d', '#823831', '#1e3a2e', '#f2f7fb', '#1b4d7e', '#f4f1e8', '#ba3229'),
  ],
  skips: [
    mkSkip('astrid', 'Astrid Lindqvist', 'Are CC', 'Come-Around Tactician', 0.4, 0.72, 0.75),
    mkSkip('soren', 'Soren Halvorsen', 'Sunnfjord CC', 'Corner-Guard Strategist', 0.52, 0.8, 0.7),
    mkSkip('freja', 'Freja Solberg', 'Tromso CC', 'Double-Takeout Hitter', 0.88, 0.35, 0.65),
    mkSkip('magnus', 'Magnus Kjeldsen', 'Trondheim CC', 'Center-Guard Architect', 0.45, 0.9, 0.6),
    mkSkip('ingrid', 'Ingrid Vestergaard', 'Harbor CC', 'Pinpoint Freeze Surgeon', 0.5, 0.65, 0.52),
    mkSkip('torstein', 'Torstein Bjerke', 'Lillehammer CC', 'Hit-and-Roll Specialist', 0.82, 0.48, 0.48),
    mkSkip('linnea', 'Linnea Sjoberg', 'Uppsala Guild', 'Glazed-Track Reader', 0.62, 0.7, 0.42),
    mkSkip('henrik', 'Henrik Dalgaard', 'Cortina Slam', 'Grandmaster Skip', 0.72, 0.76, 0.34),
  ],
};
