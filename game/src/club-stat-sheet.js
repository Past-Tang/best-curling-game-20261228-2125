// Live Curling Club Stat Sheet: WCF 0-4 shooting percentage, draw-to-button precision, and Hammer/Steal analytics.

import { TEE_CENTER, distanceToTee, isStoneInHouse } from './sheet-geometry.js';

export function createClubStatSheet() {
  return {
    shots: [],
    completedEnds: [],
  };
}

export function scoreSingleCurlingShotWcf(
  teamId,
  wasTakeoutCall,
  deliveredStone,
  oppCountBefore,
  houseAfter,
  violatedRule
) {
  if (violatedRule) return 0;
  if (!wasTakeoutCall) {
    if (!deliveredStone || !deliveredStone.inPlay) return 1;
    const dist = distanceToTee(deliveredStone);
    if (houseAfter.scoringTeam === teamId && dist <= 0.65) return 4;
    if (dist <= 1.25) return 3;
    if (isStoneInHouse(deliveredStone) || (deliveredStone.x >= 28.5 && deliveredStone.x < 32.5)) return 3;
    return 2;
  }
  const oppCountAfter = houseAfter.rankedHouseStones.filter((r) => r.team !== teamId).length;
  if (oppCountAfter < oppCountBefore) {
    return deliveredStone && deliveredStone.inPlay && isStoneInHouse(deliveredStone) ? 4 : 3;
  }
  return deliveredStone && deliveredStone.touchedAnotherStone ? 2 : 0;
}

export function recordDeliveredShotTelemetry(statSheet, record) {
  statSheet.shots.push({
    end: record.end,
    stoneNumber: record.stoneNumber,
    team: record.team,
    callLabel: record.callLabel,
    isTakeout: Boolean(record.isTakeout),
    wcfPoints: record.wcfPoints, // 0..4 scale
    distToPinCm: record.distToPinCm,
    relPinX: record.relPinX ?? 0,
    relPinY: record.relPinY ?? 0,
    sweepCarryMeters: record.sweepCarryMeters ?? 0,
    splitTimeSec: record.splitTimeSec ?? 14.2,
  });
}

export function recordCompletedEndStats(statSheet, summary) {
  statSheet.completedEnds.push({
    end: summary.completedEnd,
    hammerTeam: summary.previousHammer,
    scoringTeam: summary.scoringTeam,
    points: summary.points,
  });
}

export function computeCurlerShootingPct(statSheet, teamId) {
  const teamShots = statSheet.shots.filter((s) => s.team === teamId);
  if (teamShots.length === 0) {
    return { overallPct: 0, drawPct: 0, takeoutPct: 0, count: 0 };
  }
  const avgPct = (arr) =>
    arr.length === 0
      ? 0
      : Math.round((arr.reduce((sum, s) => sum + s.wcfPoints, 0) / (arr.length * 4)) * 100);

  const draws = teamShots.filter((s) => !s.isTakeout);
  const hits = teamShots.filter((s) => s.isTakeout);
  return {
    overallPct: avgPct(teamShots),
    drawPct: draws.length > 0 ? avgPct(draws) : avgPct(teamShots),
    takeoutPct: hits.length > 0 ? avgPct(hits) : avgPct(teamShots),
    count: teamShots.length,
  };
}

export function computeDrawToButtonMeanCm(statSheet, teamId) {
  const validDraws = statSheet.shots.filter(
    (s) => s.team === teamId && !s.isTakeout && Number.isFinite(s.distToPinCm) && s.distToPinCm < 260
  );
  if (validDraws.length === 0) return 0;
  const mean = validDraws.reduce((acc, s) => acc + s.distToPinCm, 0) / validDraws.length;
  return Number(mean.toFixed(1));
}

export function computeHammerAndStealEfficiency(statSheet, teamId) {
  const withHammer = statSheet.completedEnds.filter((e) => e.hammerTeam === teamId);
  const withoutHammer = statSheet.completedEnds.filter((e) => e.hammerTeam !== teamId);

  const hammerConversions = withHammer.filter(
    (e) => e.scoringTeam === teamId && e.points >= 2
  ).length;
  const steals = withoutHammer.filter(
    (e) => e.scoringTeam === teamId && e.points >= 1
  ).length;

  return {
    hammerConversionPct:
      withHammer.length > 0 ? Math.round((hammerConversions / withHammer.length) * 100) : 0,
    stealEfficiencyPct:
      withoutHammer.length > 0 ? Math.round((steals / withoutHammer.length) * 100) : 0,
    totalSweepCarryMeters: Number(
      statSheet.shots
        .filter((s) => s.team === teamId)
        .reduce((acc, s) => acc + (s.sweepCarryMeters || 0), 0)
        .toFixed(1)
    ),
  };
}
