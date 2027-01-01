// Official World Curling rules: Five-Rock Free Guard Zone, house biter measurement, and hammer transfer.

import { enforceSheetBoundaries } from './stone-physics.js';

export function createMatchRulesState(options = {}) {
  const totalEnds = options.totalEnds ?? 8, stonesPerTeam = options.stonesPerTeam ?? 8;
  return {
    totalEnds, stonesPerTeam, totalStonesPerEnd: stonesPerTeam * 2,
    currentEnd: 1, stonesDeliveredInEnd: 0, hammerTeam: options.hammerTeam ?? 'SKERRY',
    vsAi: options.vsAi ?? true, matchComplete: false, winnerTeam: null,
    endScores: { FJORD: new Array(totalEnds).fill(null), SKERRY: new Array(totalEnds).fill(null) },
    totals: { FJORD: 0, SKERRY: 0 }, blankEnds: [], lastEndSummary: null,
  };
}

export function getThrowingTeam(match) {
  const leadTeam = match.hammerTeam === 'FJORD' ? 'SKERRY' : 'FJORD';
  return match.stonesDeliveredInEnd % 2 === 0 ? leadTeam : match.hammerTeam;
}

export function countRemainingTeamStones(match, teamId) {
  const leadTeam = match.hammerTeam === 'FJORD' ? 'SKERRY' : 'FJORD';
  let thrown = 0;
  for (let i = 0; i < match.stonesDeliveredInEnd; i++) if ((i % 2 === 0 ? leadTeam : match.hammerTeam) === teamId) thrown++;
  return Math.max(0, match.stonesPerTeam - thrown);
}

export function isStoneBitingHouse(stone, sheet = null) {
  if (!stone || !stone.inPlay) return false;
  const teeX = sheet ? sheet.teeX : RULE_DEFAULTS.teeX;
  const r12 = sheet ? sheet.rings.twelveFoot : RULE_DEFAULTS.twelveFootR;
  const rad = sheet ? sheet.stoneRadius : RULE_DEFAULTS.stoneRadius;
  return Math.hypot(stone.x - teeX, stone.y) <= r12 + rad;
}

export function isProtectedFreeGuard(stone, sheet = null) {
  if (!stone || !stone.inPlay || isStoneBitingHouse(stone, sheet)) return false;
  const farHogX = sheet ? sheet.farHogX : RULE_DEFAULTS.farHogX, teeX = sheet ? sheet.teeX : RULE_DEFAULTS.teeX;
  const rad = sheet ? sheet.stoneRadius : RULE_DEFAULTS.stoneRadius;
  return stone.x - rad >= farHogX && stone.x - rad < teeX;
}

export function capturePreShotLayout(stones, sheet = null) {
  return stones.map((s) => ({ id: s.id, team: s.team, x: s.x, y: s.y, inPlay: s.inPlay, protectedFgz: isProtectedFreeGuard(s, sheet) }));
}

export function enforceFiveRockFreeGuardZone(match, stones, preShotSnapshot, deliveredStone, sheet = null) {
  const rad = sheet ? sheet.stoneRadius : RULE_DEFAULTS.stoneRadius, farHogX = sheet ? sheet.farHogX : RULE_DEFAULTS.farHogX;
  enforceSheetBoundaries(stones, rad, sheet || {});
  if (!deliveredStone) return { violated: false, hogged: false };

  if (deliveredStone.inPlay && deliveredStone.x - rad < farHogX && !deliveredStone.touchedAnotherStone) {
    deliveredStone.inPlay = false; deliveredStone.removedReason = 'SHORT_OF_FAR_HOG';
    return { violated: false, hogged: true, bannerText: 'HOGGED STONE — DID NOT CLEAR FAR HOG LINE' };
  }
  if (match.stonesDeliveredInEnd >= 5) return { violated: false, hogged: false };

  const removedGuard = preShotSnapshot.find((snap) => {
    if (!snap.protectedFgz || snap.team === deliveredStone.team) return false;
    const cur = stones.find((s) => s.id === snap.id);
    return !cur || !cur.inPlay;
  });

  if (removedGuard) {
    for (const snap of preShotSnapshot) {
      const s = stones.find((st) => st.id === snap.id);
      if (s) Object.assign(s, { x: snap.x, y: snap.y, vx: 0, vy: 0, omega: 0, inPlay: snap.inPlay, removedReason: null });
    }
    Object.assign(deliveredStone, { inPlay: false, vx: 0, vy: 0, removedReason: 'FGZ_VIOLATION' });
    return { violated: true, hogged: false, bannerText: '5-ROCK FREE GUARD VIOLATION — GUARD RESTORED' };
  }
  return { violated: false, hogged: false };
}

export function measureHouseCounters(stones, sheet = null) {
  const teeX = sheet ? sheet.teeX : RULE_DEFAULTS.teeX;
  const r12 = sheet ? sheet.rings.twelveFoot : RULE_DEFAULTS.twelveFootR;
  const rad = sheet ? sheet.stoneRadius : RULE_DEFAULTS.stoneRadius;

  const ranked = stones
    .filter((s) => s.inPlay && Math.hypot(s.x - teeX, s.y) <= r12 + rad)
    .map((s) => {
      const d = Math.hypot(s.x - teeX, s.y);
      return { stone: s, id: s.id, team: s.team, dist: d, biteCm: Math.max(1, Math.round((d - rad) * 100)), centerCm: Math.round(d * 100) };
    })
    .sort((a, b) => a.dist - b.dist);

  if (ranked.length === 0) return { scoringTeam: null, points: 0, countingIds: [], ranked, cutoff: null, cutoffRadius: r12 + rad };

  const leadTeam = ranked[0].team;
  const oppClosest = ranked.find((r) => r.team !== leadTeam) || null;
  const cutoffDist = oppClosest ? oppClosest.dist : Infinity;
  const counting = [];
  for (const r of ranked) {
    if (r.team === leadTeam && r.dist < cutoffDist) counting.push(r);
    else if (r.team !== leadTeam) break;
  }
  return { scoringTeam: counting.length > 0 ? leadTeam : null, points: counting.length, countingIds: counting.map((c) => c.id), ranked, cutoff: oppClosest, cutoffRadius: oppClosest ? oppClosest.dist : r12 + rad };
}

export function transferEndHammer(previousHammer, scoringTeam, points) {
  if (!scoringTeam || points <= 0) return previousHammer;
  return scoringTeam === 'FJORD' ? 'SKERRY' : 'FJORD';
}

export function scoreCompletedEnd(match, stones, sheet = null) {
  const measure = measureHouseCounters(stones, sheet);
  const idx = match.currentEnd - 1;
  while (match.endScores.FJORD.length <= idx) { match.endScores.FJORD.push(null); match.endScores.SKERRY.push(null); }

  match.endScores.FJORD[idx] = measure.scoringTeam === 'FJORD' ? measure.points : 0;
  match.endScores.SKERRY[idx] = measure.scoringTeam === 'SKERRY' ? measure.points : 0;
  if (measure.points === 0) match.blankEnds.push(match.currentEnd);

  match.totals.FJORD = match.endScores.FJORD.reduce((a, v) => a + (v ?? 0), 0);
  match.totals.SKERRY = match.endScores.SKERRY.reduce((a, v) => a + (v ?? 0), 0);

  const prevHammer = match.hammerTeam, nextHammer = transferEndHammer(prevHammer, measure.scoringTeam, measure.points);
  let finished = match.currentEnd >= match.totalEnds;
  if (finished && match.totals.FJORD === match.totals.SKERRY) {
    finished = false; match.totalEnds += 1; match.endScores.FJORD.push(null); match.endScores.SKERRY.push(null);
  }

  match.lastEndSummary = { completedEnd: match.currentEnd, scoringTeam: measure.scoringTeam, points: measure.points, previousHammer: prevHammer, nextHammer, measure };
  match.hammerTeam = nextHammer;
  if (finished) { match.matchComplete = true; match.winnerTeam = match.totals.FJORD > match.totals.SKERRY ? 'FJORD' : 'SKERRY'; }
  return match.lastEndSummary;
}

const RULE_DEFAULTS = { farHogX: 27.74, teeX: 34.14, twelveFootR: 1.829, stoneRadius: 0.154 };
