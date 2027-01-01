// Deterministic multi-stone rollout Skip AI with Five-Rock FGZ legality and best-reply lookahead.

import { simulateFixedStepShot, solveHackReleasePlan } from './delivery.js';
import { capturePreShotLayout, enforceFiveRockFreeGuardZone, measureHouseCounters } from './end-rules.js';

export function chooseSkipTacticalShot(match, stones, aiTeam, env = {}, skipProfile = null, rng = Math.random) {
  const oppTeam = aiTeam === 'FJORD' ? 'SKERRY' : 'FJORD';
  const aggression = skipProfile ? skipProfile.aggression : 0.6;
  const guardBias = skipProfile ? skipProfile.guardBias : 0.65;
  const jitter = skipProfile ? skipProfile.jitter : 0.55;

  const candidates = buildCandidateCalls(match, stones, aiTeam, oppTeam, env, aggression, guardBias);
  const preSnap = capturePreShotLayout(stones, env.sheet);
  let bestChoice = null, bestNetScore = -1e9;

  for (const cand of candidates) {
    const sim = simulateFixedStepShot(stones, cand.plan, aiTeam, cand.sweep, env);
    const rule = enforceFiveRockFreeGuardZone(match, sim.stones, preSnap, sim.shooter, env.sheet);
    if (rule.violated || rule.hogged) continue;

    const immediateVal = evaluateEndPosition(sim.stones, aiTeam, match.hammerTeam, env.sheet);
    const replyLoss = match.stonesDeliveredInEnd + 1 >= match.totalStonesPerEnd
      ? 0 : rolloutBestOpponentReply(sim.stones, oppTeam, match.hammerTeam, match.stonesDeliveredInEnd + 1, env);
    const styleBonus = (cand.kind === 'HIT' ? aggression * 0.35 : 0) + (cand.kind === 'GUARD' ? guardBias * 0.3 : 0);
    const netScore = immediateVal * 0.35 + (immediateVal - replyLoss) * 0.65 + styleBonus;
    if (netScore > bestNetScore) { bestNetScore = netScore; bestChoice = cand; }
  }

  if (!bestChoice) bestChoice = { callLabel: 'DRAW TO BUTTON', plan: solveHackReleasePlan(34.14, 0.0, 1, 0, 0.22, env), sweep: 0.22 };
  const p = bestChoice.plan;
  const spd = Math.max(1.94, Math.min(3.74, p.speed + (rng() - 0.5) * 0.026 * jitter));
  const th = p.theta + (rng() - 0.5) * 0.0022 * jitter;
  return { callLabel: bestChoice.callLabel, aiSweepPlan: bestChoice.sweep, plan: { ...p, speed: spd, theta: th, vx: spd * Math.cos(th), vy: spd * Math.sin(th) } };
}

export function evaluateEndPosition(stones, perspectiveTeam, hammerTeam, sheet = null) {
  const measure = measureHouseCounters(stones, sheet);
  const sign = measure.scoringTeam === perspectiveTeam ? 1 : measure.scoringTeam === null ? 0 : -1;
  let value = sign * measure.points * 2.2;
  const guards = stones.filter((s) => s.inPlay && s.x >= 28.0 && s.x <= 32.4 && Math.abs(s.y) <= 1.25);

  for (const r of measure.ranked) {
    const teamSign = r.team === perspectiveTeam ? 1 : -1;
    const shielded = guards.some((g) => Math.abs(g.y - r.stone.y) < 0.26 && g.x < r.stone.x - 0.5);
    value += teamSign * (Math.max(0, 1.85 - r.dist) * 0.55 + (shielded ? 0.42 : 0));
  }
  if (hammerTeam !== perspectiveTeam && guards.some((g) => Math.abs(g.y) < 0.45)) value += 0.28;
  return value;
}

export function rolloutBestOpponentReply(stonesAfterAi, opponentTeam, hammerTeam, nextDeliveredCount, env = {}) {
  const aiTeam = opponentTeam === 'FJORD' ? 'SKERRY' : 'FJORD';
  const baseEvalForAi = evaluateEndPosition(stonesAfterAi, aiTeam, hammerTeam, env.sheet);
  const replyProbes = [solveHackReleasePlan(34.12, 0.0, 1, 0, 0.22, env), solveHackReleasePlan(34.12, 0.0, -1, 0, 0.22, env)];

  const aiCounters = stonesAfterAi
    .filter((s) => s.inPlay && s.team === aiTeam && Math.hypot(s.x - 34.14, s.y) < 1.95)
    .sort((a, b) => Math.hypot(a.x - 34.14, a.y) - Math.hypot(b.x - 34.14, b.y));
  if (aiCounters.length > 0) replyProbes.push(solveHackReleasePlan(aiCounters[0].x - 0.2, aiCounters[0].y, 1, 2.25, 0.25, env));

  const pseudoMatch = { stonesDeliveredInEnd: nextDeliveredCount, totalStonesPerEnd: 16, hammerTeam };
  const snap = capturePreShotLayout(stonesAfterAi, env.sheet);
  let worstForAi = baseEvalForAi;
  for (const probe of replyProbes) {
    const sim = simulateFixedStepShot(stonesAfterAi, probe, opponentTeam, 0.22, env);
    const rule = enforceFiveRockFreeGuardZone(pseudoMatch, sim.stones, snap, sim.shooter, env.sheet);
    if (!rule.violated && !rule.hogged) worstForAi = Math.min(worstForAi, evaluateEndPosition(sim.stones, aiTeam, hammerTeam, env.sheet));
  }
  return Math.max(0, baseEvalForAi - worstForAi);
}

export function listCalledShotPresets() {
  return CALLED_SHOTS;
}

function buildCandidateCalls(match, stones, aiTeam, oppTeam, env, aggression, guardBias) {
  const list = [];
  for (const turnDir of [1, -1]) {
    list.push({ kind: 'DRAW', callLabel: turnDir > 0 ? 'IN-TURN DRAW TO BUTTON' : 'OUT-TURN COME-AROUND', plan: solveHackReleasePlan(34.12, turnDir > 0 ? -0.05 : 0.05, turnDir, 0, 0.22, env), sweep: 0.22 });
    list.push({ kind: 'DRAW', callLabel: 'COME-AROUND FOUR-FOOT', plan: solveHackReleasePlan(33.92, turnDir * -0.28, turnDir, 0, 0.25, env), sweep: 0.25 });
  }
  if (match.stonesDeliveredInEnd <= 4 && guardBias > 0.4) {
    list.push({ kind: 'GUARD', callLabel: 'TIGHT CENTER GUARD', plan: solveHackReleasePlan(30.25, 0.0, 1, 0, 0.16, env), sweep: 0.16 });
    list.push({ kind: 'GUARD', callLabel: 'CORNER GUARD', plan: solveHackReleasePlan(30.6, -1.04, 1, 0, 0.16, env), sweep: 0.16 });
  }

  const oppInHouse = stones
    .filter((s) => s.inPlay && s.team === oppTeam && Math.hypot(s.x - 34.14, s.y) <= 1.98)
    .sort((a, b) => Math.hypot(a.x - 34.14, a.y) - Math.hypot(b.x - 34.14, b.y));
  for (const target of oppInHouse.slice(0, 2)) {
    list.push({ kind: 'FREEZE', callLabel: 'COME-AROUND FREEZE', plan: solveHackReleasePlan(Math.max(32.5, target.x - 0.315), target.y, target.y >= 0 ? -1 : 1, 0, 0.2, env), sweep: 0.2 });
    const second = oppInHouse.find((s) => s.id !== target.id && s.x >= target.x - 0.1 && Math.hypot(s.x - target.x, s.y - target.y) < 1.35);
    if (second) {
      list.push({ kind: 'HIT', callLabel: 'DOUBLE TAKEOUT', plan: solveHackReleasePlan(target.x - 0.21, target.y - Math.sign(second.y - target.y || 1) * 0.085, 1, 2.52, 0.32, env), sweep: 0.32 });
    }
    if (aggression >= 0.35) {
      list.push({ kind: 'HIT', callLabel: 'HIT AND ROLL', plan: solveHackReleasePlan(target.x - 0.21, target.y + Math.sign(target.y || 0.1) * 0.04, target.y >= 0 ? 1 : -1, 2.18, 0.28, env), sweep: 0.28 });
    }
  }
  return list;
}

function mkCall(id, label, x, y, through = 0) {
  return { id, label, x, y, through };
}

const CALLED_SHOTS = [
  mkCall('COME_AROUND', 'COME-AROUND DRAW', 34.12, 0.04),
  mkCall('DRAW_BUTTON', 'DRAW TO BUTTON', 34.14, 0.0),
  mkCall('CENTER_GUARD', 'CENTER GUARD', 30.2, 0.0),
  mkCall('CORNER_GUARD', 'CORNER GUARD', 30.6, -1.08),
  mkCall('FREEZE', 'COME-AROUND FREEZE', 33.96, 0.0),
  mkCall('TAP_RAISE', 'TAP-BACK RAISE', 33.1, 0.0, 1.42),
  mkCall('TICK_SHOT', '5-ROCK LEGAL TICK', 30.25, -0.18, 1.48),
  mkCall('HIT_AND_ROLL', 'HIT AND ROLL', 34.0, 0.42, 2.08),
  mkCall('NOSE_TAKEOUT', 'NOSE TAKEOUT', 34.1, 0.0, 2.2),
  mkCall('DOUBLE_TAKEOUT', 'DOUBLE TAKEOUT', 33.84, -0.14, 2.52),
  mkCall('PEEL_GUARD', 'HEAVY GUARD PEEL', 30.5, 0.0, 2.65),
  mkCall('PORT_DRAW', 'GLAZED PORT DRAW', 34.14, 0.0),
];
