// Wren, the club rival. She reads the board, imagines candidate shots —
// draws, guards, freezes and take-outs — simulates each one with the real
// physics, and plays the line that leaves her lying best. Difficulty only
// changes how true her hand is, never what she can see.

import { SHEET, speedForDistance } from './config.js';
import { countsInHouse, distanceToButton, simulateShot } from './physics.js';
import { scoreEnd } from './scoring.js';

const AI_TEAM = 1;

function gaussian() {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// How good a resting board is for Wren: points first, then stones buried
// in the house, guards in the centre lane, and the opponent kept out.
export function evaluateBoard(stones, context) {
  const result = scoreEnd(stones);
  let value = 0;
  if (result.team === AI_TEAM) value += result.points * 120;
  if (result.team === 0) value -= result.points * 120;
  // With hammer and the last stone, converting matters more than stealing.
  if (context.hasHammer && context.stonesLeft <= 1 && result.team === AI_TEAM) value += 40;
  if (!context.hasHammer && result.team === AI_TEAM) value += 25; // a steal

  for (const stone of stones) {
    if (!stone.inPlay) continue;
    const dist = distanceToButton(stone);
    const mine = stone.team === AI_TEAM;
    if (countsInHouse(stone)) {
      value += (mine ? 1 : -1) * Math.max(0, 135 - dist) * 0.22;
    }
    // A centre guard in front of the house is worth real money.
    const inGuardLane =
      stone.x > SHEET.hogLineX + 70 &&
      stone.x < SHEET.teeX - SHEET.houseRadius - 6 &&
      Math.abs(stone.y - SHEET.centreY) < 78;
    if (inGuardLane) value += mine ? 14 : -10;
  }
  return value;
}

function angleTo(x, y) {
  return Math.atan2(y - SHEET.centreY, x - SHEET.hackX);
}

function drawCandidates(targets, kind, label) {
  const shots = [];
  for (const target of targets) {
    const dist = Math.hypot(target.x - SHEET.hackX, target.y - SHEET.centreY);
    const baseSpeed = speedForDistance(dist);
    const baseAngle = angleTo(target.x, target.y);
    for (const turn of [1, -1]) {
      for (const offset of [-0.055, -0.028, 0, 0.028, 0.055]) {
        for (const factor of [0.985, 1.02]) {
          shots.push({
            kind,
            label,
            angle: baseAngle + offset,
            speed: baseSpeed * factor,
            turn,
          });
        }
      }
    }
  }
  return shots;
}

function takeoutCandidates(board) {
  const shots = [];
  const targets = board
    .filter((s) => s.team === 0 && countsInHouse(s))
    .sort((a, b) => distanceToButton(a) - distanceToButton(b))
    .slice(0, 3);
  for (const target of targets) {
    const baseAngle = angleTo(target.x, target.y);
    for (const speed of [372, 448, 510]) {
      for (const offset of [-0.018, 0, 0.018]) {
        shots.push({
          kind: 'takeout',
          label: speed > 470 ? 'PEEL' : 'TAKE-OUT',
          angle: baseAngle + offset,
          speed,
          turn: target.y >= SHEET.centreY ? 1 : -1,
        });
      }
    }
    // Freeze: draw in tight against the shot stone and hide behind it.
    shots.push(
      ...drawCandidates(
        [{ x: target.x - 38, y: target.y }],
        'freeze',
        'FREEZE',
      ).slice(0, 10),
    );
  }
  return shots;
}

export function chooseAiShot(board, context, difficulty) {
  const candidates = [
    ...drawCandidates(
      [
        { x: SHEET.teeX, y: SHEET.centreY },
        { x: SHEET.teeX - 34, y: SHEET.centreY - 52 },
        { x: SHEET.teeX - 34, y: SHEET.centreY + 52 },
        { x: SHEET.teeX + 42, y: SHEET.centreY },
      ],
      'draw',
      'DRAW',
    ),
    ...drawCandidates(
      [
        { x: 566, y: SHEET.centreY },
        { x: 590, y: SHEET.centreY - 58 },
        { x: 590, y: SHEET.centreY + 58 },
      ],
      'guard',
      'GUARD',
    ),
    ...takeoutCandidates(board),
  ];

  let best = null;
  for (const shot of candidates) {
    const resting = simulateShot(board, AI_TEAM, shot.angle, shot.speed, shot.turn);
    // Small taste for the shot she meant to play, so equal boards still
    // produce a recognisable plan rather than a coin flip.
    const taste = shot.kind === 'guard' && context.stonesLeft > 4 ? 6 : 0;
    const value = evaluateBoard(resting, context) + taste + Math.random() * 2.5;
    if (!best || value > best.value) best = { ...shot, value };
  }

  // Her hand is not a robot's: difficulty is execution error.
  best.angle += gaussian() * difficulty.aiAngleError;
  best.speed *= 1 + gaussian() * difficulty.aiSpeedError;
  return best;
}

// Wren sweeps when her stone looks light for the house, and eases off
// when it is travelling heavy. Called while her stone slides.
export function aiWantsSweep(stone, shotKind) {
  if (!stone || shotKind === 'takeout') return false;
  const speed = Math.hypot(stone.vx, stone.vy);
  const remaining = Math.max(0, SHEET.teeX - 60 - stone.x);
  const needed = speedForDistance(remaining);
  return stone.x > SHEET.hogLineX - 40 && speed < needed * 1.04;
}
