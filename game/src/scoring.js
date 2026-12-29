// Curling scoring and match bookkeeping.
// Only stones touching the house count. The team with the closest stone
// scores one point for each of its stones nearer the button than the
// opponent's best. A blank end scores nothing and the hammer stays put.

import { countsInHouse, distanceToButton } from './physics.js';

export function scoreEnd(stones) {
  const counting = stones
    .filter(countsInHouse)
    .map((stone) => ({ stone, dist: distanceToButton(stone) }))
    .sort((a, b) => a.dist - b.dist);

  if (counting.length === 0) {
    return { team: -1, points: 0, countingIds: [], shotTeam: -1 };
  }
  const shotTeam = counting[0].stone.team;
  let points = 0;
  const countingIds = [];
  for (const entry of counting) {
    if (entry.stone.team !== shotTeam) break;
    points += 1;
    countingIds.push(entry.stone.id);
  }
  return { team: shotTeam, points, countingIds, shotTeam };
}

// Who is lying shot right now, and how many they would score if the end
// stopped here. Drives the live "LYING" readout on the scoreboard.
export function lyingShot(stones) {
  const result = scoreEnd(stones);
  return { team: result.shotTeam, points: result.points };
}

export function newMatch(endsTotal) {
  return {
    end: 1,
    endsTotal,
    hammer: 0, // team index holding last stone this end; player starts with it
    scores: [[], []], // per-end points, indexed by team
    totals: [0, 0],
    finished: false,
    winner: -1,
  };
}

// Record a finished end, pass the hammer to the team that did not score
// (blank end: hammer stays), and decide whether the match is over.
export function recordEnd(match, result) {
  for (let team = 0; team < 2; team++) {
    const pts = result.team === team ? result.points : 0;
    match.scores[team].push(pts);
    match.totals[team] += pts;
  }
  if (result.team !== -1) match.hammer = 1 - result.team;

  const regulationDone = match.end >= match.endsTotal;
  if (regulationDone && match.totals[0] !== match.totals[1]) {
    match.finished = true;
    match.winner = match.totals[0] > match.totals[1] ? 0 : 1;
  } else {
    match.end += 1; // next end, or an extra end to break a tie
  }
  return match;
}

export function isExtraEnd(match) {
  return match.end > match.endsTotal;
}
