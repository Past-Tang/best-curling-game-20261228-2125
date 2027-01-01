// Live Curling Club Stat Sheet: WCF 0-4 shooting percentage, draw-to-button precision, and end conversion telemetry.

import { isStoneBitingHouse, measureHouseCounters } from './end-rules.js';

export function createClubStatSheet() {
  return { shots: [], ends: [] };
}

export function recordShotAccuracyWcf(statSheet, { end, stoneNum, team, callLabel, wasTakeout, deliveredStone, oppBefore, stonesAfter, violated, carryMeters, splitSec, sheet }) {
  const after = measureHouseCounters(stonesAfter, sheet), teeX = sheet ? sheet.teeX : 34.14;
  let wcf = 0;
  if (!violated) {
    if (!wasTakeout) {
      if (deliveredStone && deliveredStone.inPlay) {
        const d = Math.hypot(deliveredStone.x - teeX, deliveredStone.y);
        wcf = after.scoringTeam === team && d <= 0.65 ? 4 : (d <= 1.25 || (deliveredStone.x >= 28.4 && deliveredStone.x < 32.4) || isStoneBitingHouse(deliveredStone, sheet)) ? 3 : 2;
      } else wcf = 1;
    } else {
      const oppAfter = after.ranked.filter((r) => r.team !== team).length;
      wcf = oppAfter < oppBefore ? (deliveredStone && deliveredStone.inPlay && isStoneBitingHouse(deliveredStone, sheet) ? 4 : 3) : (deliveredStone && deliveredStone.touchedAnotherStone ? 2 : 0);
    }
  }
  const pinCm = deliveredStone && deliveredStone.inPlay ? Math.min(999, Math.round(Math.hypot(deliveredStone.x - teeX, deliveredStone.y) * 100)) : 999;
  statSheet.shots.push({
    end, stoneNum, team, callLabel, wasTakeout, wcf, pinCm,
    relX: deliveredStone && deliveredStone.inPlay ? deliveredStone.x - teeX : 2.1,
    relY: deliveredStone && deliveredStone.inPlay ? deliveredStone.y : 2.1,
    carryMeters: Number((carryMeters || 0).toFixed(1)), splitSec: Number((splitSec || 14.2).toFixed(2)),
  });
}

export function recordEndTelemetry(statSheet, summary) {
  statSheet.ends.push({ end: summary.completedEnd, hammer: summary.previousHammer, scorer: summary.scoringTeam, points: summary.points });
}

export function summarizeTeamTelemetry(statSheet, teamId) {
  const list = statSheet.shots.filter((s) => s.team === teamId);
  const pctOf = (arr) => arr.length === 0 ? 0 : Math.round((arr.reduce((a, s) => a + s.wcf, 0) / (arr.length * 4)) * 100);
  const draws = list.filter((s) => !s.wasTakeout), hits = list.filter((s) => s.wasTakeout), inHouse = draws.filter((s) => s.pinCm < 240);
  const withH = statSheet.ends.filter((e) => e.hammer === teamId), noH = statSheet.ends.filter((e) => e.hammer !== teamId);
  return {
    overallPct: pctOf(list), drawPct: draws.length > 0 ? pctOf(draws) : pctOf(list), takeoutPct: hits.length > 0 ? pctOf(hits) : pctOf(list),
    meanCm: inHouse.length > 0 ? Number((inHouse.reduce((a, s) => a + s.pinCm, 0) / inHouse.length).toFixed(1)) : 0,
    hammerConv: withH.length > 0 ? Math.round((withH.filter((e) => e.scorer === teamId && e.points >= 2).length / withH.length) * 100) : 0,
    stealPct: noH.length > 0 ? Math.round((noH.filter((e) => e.scorer === teamId && e.points >= 1).length / noH.length) * 100) : 0,
    carryTotal: Number(list.reduce((a, s) => a + s.carryMeters, 0).toFixed(1)),
  };
}
