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
    handleColor: '#f59e0b',
    handleHighlight: '#fde68a',
    handleDark: '#b45309',
    badgeBg: '#452708',
  },
  SKERRY: {
    id: 'SKERRY',
    name: 'SKERRY',
    clubTitle: 'SKERRY CRIMSON',
    handleColor: '#e11d48',
    handleHighlight: '#fda4af',
    handleDark: '#881337',
    badgeBg: '#430d1b',
  },
};

export function createCurlingMatch(options = {}) {
  const totalEnds = options.totalEnds ?? 8;
  const stonesPerTeam = options.stonesPerTeam ?? 8;
  const hammerTeam = options.hammerTeam ?? 'FJORD';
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
    ruleBanner: null,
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

export function getCurledRoleName(stoneIndexForTeam, stonesPerTeam) {
  if (stonesPerTeam <= 4) {
    const labels = ['LEAD', 'SECOND', 'VICE-SKIP', 'SKIP'];
    return labels[Math.min(labels.length - 1, stoneIndexForTeam)];
  }
  const pairIndex = Math.floor(stoneIndexForTeam / 2);
  const roles = ['LEAD', 'SECOND', 'VICE-SKIP', 'SKIP'];
  const num = (stoneIndexForTeam % 2) + 1;
  return `${roles[Math.min(3, pairIndex)]} #${num}`;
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

  // Check hog-line rule first: a stone coming to rest short of the far hog line without touching a stone is removed.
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
      bannerText: 'HOGGED STONE — REMOVED SHORT OF FAR HOG LINE',
    };
  }

  // Five-Rock Rule applies during the first 5 stones of each end (indices 0..4 before increment, or <= 5 after).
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
      bannerText: '5-ROCK FREE GUARD VIOLATION — GUARD RESTORED',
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
  // Blank end (0 points): hammer stays with the team that held it (classic curling blank-end strategy).
  if (!scoringTeam || pointsScored <= 0) {
    return previousHammerTeam;
  }
  // Scoring 1+ points transfers last-stone hammer advantage to the opponent.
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
    // Tied after final end -> Extra End!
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
