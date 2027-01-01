// Eighteen Tactical Shot Drills & Famous Last-Stone Puzzles with live Five-Rock FGZ enforcement on Drill 8.

import { resetEndGlaze, seedGlazedHistoryPath } from './sweep-ice.js';
import { measureHouseCounters } from './end-rules.js';

export function listTacticalDrills() {
  return DRILLS;
}

export function createDrillProgress() {
  return { activeIndex: 0, starsById: {} };
}

export function loadTacticalDrill(state, index) {
  const safe = ((index % DRILLS.length) + DRILLS.length) % DRILLS.length, drill = DRILLS[safe];
  state.drills.activeIndex = safe;
  state.activeRinkIndex = drill.rink;
  resetEndGlaze(state.glazeState);
  for (const poly of drill.glaze) seedGlazedHistoryPath(state.glazeState, poly.map(([x, y]) => ({ x, y })), 0.78, 'SKERRY');

  state.stones = drill.stones.map(([team, x, y], idx) => ({
    id: idx + 1, team, x, y, vx: 0, vy: 0, omega: 0, angle: idx % 2 === 0 ? 0.42 : -0.62,
    inPlay: true, isDeliveredShooter: false, crossedFarHog: true, touchedAnotherStone: false, postContact: false,
  }));
  state.nextStoneId = state.stones.length + 1;
  state.collisionEffects = [];
  Object.assign(state.match, { currentEnd: 8, hammerTeam: 'FJORD', stonesDeliveredInEnd: drill.stonesThrown });

  const [tx, ty, through] = drill.target;
  Object.assign(state.controls, {
    turnDir: drill.turn, targetX: tx, targetY: ty, throughSpeed: through, dirty: true,
    weightPresetId: through >= 2.0 ? 'TAKEOUT' : through > 0.5 ? 'CONTROL' : tx < 32 ? 'GUARD' : 'DRAW',
  });
  state.isHumanTurn = true;
  state.phase = 'AIM';
  return drill;
}

export function gradeCompletedDrillShot(drill, stones, deliveredStone, ruleCheck, sheet = null) {
  if (!deliveredStone || ruleCheck.violated || ruleCheck.hogged) {
    return {
      passed: false, stars: 0,
      summaryText: ruleCheck.violated ? `DRILL ${drill.id} FAILED — 5-ROCK FREE GUARD VIOLATION! PRESS [R] TO RETRY.` : `DRILL ${drill.id} MISSED — HOGGED OR OUT OF PLAY. PRESS [R] TO RETRY.`,
    };
  }
  if (drill.tickGuardId) {
    const guard = stones.find((s) => s.id === drill.tickGuardId);
    if (!guard || !guard.inPlay || Math.abs(guard.y) < 0.38) return { passed: false, stars: 0, summaryText: 'TICK MISSED — GUARD MUST STAY IN PLAY AND MOVE >= 38 CM OFF CENTER!' };
    const stars = Math.abs(guard.y) >= 0.75 ? 3 : 2;
    return { passed: true, stars, summaryText: `DRILL ${drill.id} CLEARED (${'★'.repeat(stars)}) — LEGAL 5-ROCK TICK (${Math.round(Math.abs(guard.y) * 100)} cm)!` };
  }
  const evalHouse = measureHouseCounters(stones, sheet);
  const won = evalHouse.scoringTeam === 'FJORD' && evalHouse.points >= drill.minPts;
  const fjordRocks = stones.filter((s) => s.inPlay && s.team === 'FJORD').map((s) => Math.round(Math.hypot(s.x - 34.14, s.y) * 100)).sort((a, b) => a - b);
  const bestCm = fjordRocks.length > 0 ? fjordRocks[0] : 999;
  if (!won) return { passed: false, stars: 0, summaryText: `DRILL ${drill.id} SHORT — NEEDED FJORD +${drill.minPts} (${bestCm} cm). [R] RETRY` };
  const stars = bestCm <= drill.starsCm[0] ? 3 : bestCm <= drill.starsCm[1] ? 2 : 1;
  return { passed: true, stars, summaryText: `DRILL ${drill.id} CLEARED (${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}) — FJORD +${evalHouse.points} · ${bestCm} cm!` };
}

function mkDrill(id, title, cat, rink, turn, target, starsCm, goal, stones, extra = {}) {
  return { id, title, cat, rink, turn, stonesThrown: 15, minPts: 1, starsCm, target, goal, stones, glaze: [], ...extra };
}

const S = 'SKERRY', F = 'FJORD';
const DRILLS = [
  mkDrill(1, '1. Draw the Cold Pin', 'DRAW', 0, 1, [34.14, 0, 0], [22, 52], 'Draw open ice to rest inside the 4-ft button.', [[S, 34.86, 0.96], [S, 33.44, -1.12]]),
  mkDrill(2, '2. Come-Around Guard', 'COME-AROUND', 0, -1, [34.12, -0.04, 0], [28, 58], 'Curl an Out-Turn draw around the center guard.', [[S, 30.18, -0.02], [S, 34.62, 0.58]], { glaze: [[[25.6, 0.78], [29.8, 0.66], [33.6, 0.16]]] }),
  mkDrill(3, '3. Glazed Port Thread', 'PORT DRAW', 1, 1, [34.14, 0.03, 0], [26, 56], 'Ride the fast glazed track between twin guards.', [[S, 30.45, -0.64], [S, 30.55, 0.42], [S, 34.55, -0.62]], { glaze: [[[25.5, -0.42], [30.2, -0.14], [34.1, 0.03]]] }),
  mkDrill(4, '4. Pinpoint Freeze', 'FREEZE', 2, 1, [34.04, -0.08, 0], [24, 48], 'Freeze dead-weight onto Skerry’s shot stone.', [[S, 34.36, -0.08], [F, 30.35, -0.12]]),
  mkDrill(5, '5. Tap-Back Raise', 'RAISE', 3, 1, [32.62, 0.02, 1.38], [34, 68], 'Raise your front-house stone onto the button for +2.', [[F, 32.78, 0.02], [F, 34.58, -0.42], [S, 34.72, 0.68]], { minPts: 2 }),
  mkDrill(6, '6. Corner Hit & Roll', 'HIT & ROLL', 0, -1, [33.95, 0.86, 2.05], [48, 86], 'Remove the wing stone and roll behind your corner guard.', [[F, 30.8, -0.92], [S, 34.08, 0.74], [S, 35.1, -1.15]]),
  mkDrill(7, '7. Clean Double Takeout', 'DOUBLE', 2, 1, [33.75, -0.06, 3.0], [46, 92], 'Clear both Skerry counters from the 4-ft ring.', [[S, 34.04, -0.08], [S, 34.34, 0.16], [F, 34.92, -0.92]]),
  mkDrill(8, '8. Five-Rock Legal Tick', '5-ROCK TICK', 1, 1, [30.16, -0.21, 1.46], [55, 95], 'Stone #4 (FGZ Active!): tick the center guard off center WITHOUT removing it!', [[S, 30.32, -0.02], [F, 34.32, 0.22]], { stonesThrown: 3, tickGuardId: 1 }),
  mkDrill(9, '9. Triple-Guard Maze', 'COME-AROUND', 2, 1, [34.14, 0.06, 0], [30, 62], 'Sweep an Alpine In-Turn draw past three guards.', [[S, 29.6, -0.15], [S, 30.8, 0.58], [F, 31.3, -1.18], [S, 34.48, -0.44]]),
  mkDrill(10, '10. Traffic Guard Peel', 'PEEL', 4, -1, [31.14, -0.06, 2.56], [50, 95], 'Drive the guard into the house pile to score.', [[S, 31.28, -0.02], [S, 33.95, 0.08], [F, 34.42, -0.68], [F, 34.52, 0.78]]),
  mkDrill(11, '11. Double-Raise for 3', 'RAISE HIT', 2, 1, [32.38, -0.08, 1.96], [38, 72], 'Drive your top-12 yellow stone into Skerry’s shot rock.', [[F, 32.54, -0.06], [S, 34.08, -0.04], [F, 34.44, -0.58], [F, 34.52, 0.56]], { minPts: 2 }),
  mkDrill(12, '12. Nose Hit for Four', 'NOSE HIT', 3, 1, [34.04, 0.0, 2.18], [28, 60], 'Stick a dead-nose takeout to score a 4-ender.', [[S, 34.18, 0.0], [F, 34.55, -0.56], [F, 34.58, 0.58], [F, 33.48, -0.82]], { minPts: 3 }),
  mkDrill(13, '13. Wide Cliffhanger', 'COME-AROUND', 5, -1, [34.16, 0.08, 0], [26, 54], 'Swing from the 12-ft wing behind two stacked guards.', [[S, 29.95, 0.14], [F, 30.35, 0.22], [S, 34.42, -0.36], [S, 34.72, 0.72]]),
  mkDrill(14, '14. Angle Runback', 'RUNBACK', 5, -1, [31.26, 0.44, 2.25], [44, 86], 'Run back your angled guard into Skerry’s button rock.', [[F, 31.42, 0.36], [S, 34.12, -0.06], [F, 34.74, 0.54]]),
  mkDrill(15, '15. Opponent Fast Glaze', 'GLAZE DRAW', 4, 1, [33.9, 0.02, 0], [25, 52], 'Tame Skerry’s fast glazed lane without sliding deep.', [[S, 34.52, 0.24], [S, 30.8, 0.92]], { glaze: [[[24.5, -0.72], [29.2, -0.45], [34.2, 0.02]]] }),
  mkDrill(16, '16. Back-Four Pocket', 'PORT DRAW', 1, -1, [34.22, -0.02, 0], [24, 46], 'Squeeze through a narrow 4-ft port against three.', [[S, 33.62, -0.48], [S, 33.66, 0.52], [S, 34.86, 0.04]]),
  mkDrill(17, '17. Extra-End Freeze', 'FREEZE', 5, 1, [34.08, 0.02, 0], [20, 42], 'Out-draw two counters by freezing onto the pinhole.', [[S, 34.38, 0.16], [S, 34.28, -0.52], [F, 30.25, -0.18]]),
  mkDrill(18, '18. Grand Slam Hammer', 'FINAL', 5, 1, [34.05, -0.04, 0.95], [32, 68], 'Curl around two guards and tap Skerry off the pin for +2.', [[S, 29.95, 0.12], [S, 31.15, -0.98], [S, 34.18, 0.04], [F, 34.48, -0.38]], { minPts: 2, glaze: [[[25.4, -0.82], [29.8, -0.52], [34.0, -0.04]]] }),
];
