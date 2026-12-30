// Eight-end curling match state, Five-Rock Free Guard Zone enforcement, house scoring, and hammer rules.

import {
  FAR_HOG_LINE_X,
  HOUSE_RING_RADII,
  STONE_RADIUS,
  distanceToTee,
  isStoneInFreeGuardZone,
  isStoneInHouse,
} from './sheet-geometry.js';
import { restoreFreeGuardViolation } from './pebble-physics.js';

export const TEAMS = {
  FJORD: {
    id: 'FJORD',
    name: 'FJORD',
    clubTitle: 'FJORD GOLD',
    handleColor: '#facc15',
    handleHighlight: '#fef9c3',
    handleDark: '#ca8a04',
    badgeBg: '#422c06',
  },
  SKERRY: {
    id: 'SKERRY',
    name: 'SKERRY',
    clubTitle: 'SKERRY RED',
    handleColor: '#ef4444',
    handleHighlight: '#fecaca',
    handleDark: '#991b1b',
    badgeBg: '#450a11',
  },
};

export function createCurlingMatch(options = {}) {
  const totalEnds = options.totalEnds ?? 8;
  const stonesPerTeam = options.stonesPerTeam ?? 8;
  const hammerTeam = options.hammerTeam ?? 'SKERRY';
  return {
    totalEnds,
    stonesPerTeam,
    totalStonesPerEnd: stonesPerTeam * 2,
    currentEnd: 1,
    stonesDeliveredInEnd: 0,
    hammerTeam,
    vsAi: options.vsAi ?? true,
    matchComplete: false,
    winnerTeam: null,
    endScores: {
      FJORD: new Array(totalEnds).fill(null),
      SKERRY: new Array(totalEnds).fill(null),
    },
    totals: {
      FJORD: 0,
      SKERRY: 0,
    },
    lastEndSummary: null,
  };
}

export function getNonHammerTeam(hammerTeam) {
  return hammerTeam === 'FJORD' ? 'SKERRY' : 'FJORD';
}

export function getCurrentThrowingTeam(match) {
  const leadTeam = getNonHammerTeam(match.hammerTeam);
  return match.stonesDeliveredInEnd % 2 === 0 ? leadTeam : match.hammerTeam;
}

export function getRemainingStonesForTeam(match, teamId) {
  const leadTeam = getNonHammerTeam(match.hammerTeam);
  let delivered = 0;
  for (let i = 0; i < match.stonesDeliveredInEnd; i++) {
    const t = i % 2 === 0 ? leadTeam : match.hammerTeam;
    if (t === teamId) delivered++;
  }
  return Math.max(0, match.stonesPerTeam - delivered);
}

export function snapshotPreDeliveryStones(stones) {
  return stones.map((s) => ({
    id: s.id,
    team: s.team,
    x: s.x,
    y: s.y,
    inPlay: s.inPlay,
    wasProtectedFgzGuard: isStoneInFreeGuardZone(s),
  }));
}

export function enforceFiveRockFreeGuardRule(match, stones, preShotSnapshot, deliveredStone) {
  if (!deliveredStone) return { violated: false, hogged: false };

  if (deliveredStone.removedReason === 'HOG_RELEASE_FAULT') {
    return {
      violated: true,
      hogged: true,
      bannerText: 'HOG-LINE SENSOR VIOLATION — RELEASED PAST DELIVERY HOG LINE',
    };
  }

  if (
    deliveredStone.inPlay &&
    deliveredStone.x + STONE_RADIUS < FAR_HOG_LINE_X &&
    !deliveredStone.touchedAnotherStone
  ) {
    deliveredStone.inPlay = false;
    deliveredStone.removedReason = 'SHORT_OF_HOG';
    return {
      violated: false,
      hogged: true,
      bannerText: 'HOGGED STONE — CAME TO REST SHORT OF FAR HOG LINE',
    };
  }

  if (match.stonesDeliveredInEnd >= 5) {
    return { violated: false, hogged: false };
  }

  const shooterTeam = deliveredStone.team;
  const knockedOutGuard = preShotSnapshot.find((snap) => {
    if (!snap.wasProtectedFgzGuard || snap.team === shooterTeam) return false;
    const current = stones.find((s) => s.id === snap.id);
    return !current || !current.inPlay;
  });

  if (knockedOutGuard) {
    restoreFreeGuardViolation(stones, preShotSnapshot, deliveredStone.id);
    return {
      violated: true,
      hogged: false,
      bannerText: '5-ROCK FREE GUARD ZONE VIOLATION — GUARD RESTORED',
    };
  }

  return { violated: false, hogged: false };
}

export function evaluateHouseCountingStones(stones) {
  const inHouse = stones
    .filter((s) => s.inPlay && isStoneInHouse(s))
    .map((s) => ({
      stone: s,
      id: s.id,
      team: s.team,
      dist: distanceToTee(s),
      edgeDist: Math.max(0, distanceToTee(s) - STONE_RADIUS),
    }))
    .sort((a, b) => a.dist - b.dist);

  if (inHouse.length === 0) {
    return {
      scoringTeam: null,
      points: 0,
      countingStoneIds: [],
      rankedHouseStones: [],
      cutoffStone: null,
      cutoffRadius: HOUSE_RING_RADII.twelveFoot + STONE_RADIUS,
    };
  }

  const leadTeam = inHouse[0].team;
  const opponentBest = inHouse.find((entry) => entry.team !== leadTeam) || null;
  const cutoffDist = opponentBest ? opponentBest.dist : Infinity;

  const counting = [];
  for (const entry of inHouse) {
    if (entry.team === leadTeam && entry.dist < cutoffDist) {
      counting.push(entry);
    } else if (entry.team !== leadTeam) {
      break;
    }
  }

  return {
    scoringTeam: counting.length > 0 ? leadTeam : null,
    points: counting.length,
    countingStoneIds: counting.map((c) => c.id),
    rankedHouseStones: inHouse,
    cutoffStone: opponentBest,
    cutoffRadius: opponentBest
      ? opponentBest.dist
      : HOUSE_RING_RADII.twelveFoot + STONE_RADIUS,
  };
}

export function assignHammerForNextEnd(previousHammerTeam, scoringTeam, pointsScored) {
  if (!scoringTeam || pointsScored <= 0) {
    return previousHammerTeam;
  }
  return getNonHammerTeam(scoringTeam);
}

export function scoreCompletedEnd(match, stones) {
  const measure = evaluateHouseCountingStones(stones);
  const endIndex = match.currentEnd - 1;

  while (match.endScores.FJORD.length <= endIndex) {
    match.endScores.FJORD.push(null);
    match.endScores.SKERRY.push(null);
  }

  const fjordPts = measure.scoringTeam === 'FJORD' ? measure.points : 0;
  const skerryPts = measure.scoringTeam === 'SKERRY' ? measure.points : 0;

  match.endScores.FJORD[endIndex] = fjordPts;
  match.endScores.SKERRY[endIndex] = skerryPts;

  match.totals.FJORD = match.endScores.FJORD.reduce((acc, v) => acc + (v ?? 0), 0);
  match.totals.SKERRY = match.endScores.SKERRY.reduce((acc, v) => acc + (v ?? 0), 0);

  const prevHammer = match.hammerTeam;
  const nextHammer = assignHammerForNextEnd(prevHammer, measure.scoringTeam, measure.points);

  let isOver = match.currentEnd >= match.totalEnds;
  let extraEndAdded = false;
  if (isOver && match.totals.FJORD === match.totals.SKERRY) {
    isOver = false;
    extraEndAdded = true;
    match.totalEnds += 1;
    match.endScores.FJORD.push(null);
    match.endScores.SKERRY.push(null);
  }

  match.lastEndSummary = {
    completedEnd: match.currentEnd,
    scoringTeam: measure.scoringTeam,
    points: measure.points,
    fjordPts,
    skerryPts,
    previousHammer: prevHammer,
    nextHammer,
    measure,
    extraEndAdded,
  };

  match.hammerTeam = nextHammer;
  if (isOver) {
    match.matchComplete = true;
    match.winnerTeam = match.totals.FJORD > match.totals.SKERRY ? 'FJORD' : 'SKERRY';
  }

  return match.lastEndSummary;
}
