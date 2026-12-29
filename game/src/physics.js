// Stone physics: glide, curl, sweeping and granite collisions.
// Pure functions over plain stone objects so the AI can simulate shots
// on cloned boards with exactly the same rules the player feels.

import { ICE, SHEET } from './config.js';

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++,
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    turn: 1, // +1 curls one way, -1 the other; set at delivery
    angle: 0, // handle rotation, purely visual
    spin: 0,
    inPlay: true,
    delivered: false,
    touchedStone: false,
    crossedHog: false,
  };
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s }));
}

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function anyMoving(stones) {
  return stones.some((s) => s.inPlay && stoneSpeed(s) > ICE.stopSpeed);
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - SHEET.teeX, stone.y - SHEET.centreY);
}

export function countsInHouse(stone) {
  return stone.inPlay && distanceToButton(stone) <= SHEET.houseRadius + SHEET.stoneRadius;
}

// Advance every stone by dt seconds. `sweepingId` is the stone being swept
// (or null); `events` collects collision impacts for sound and sparks.
export function stepStones(stones, dt, sweepingId = null, events = null) {
  for (const stone of stones) {
    if (!stone.inPlay) continue;
    const speed = stoneSpeed(stone);
    if (speed <= 0) continue;

    const swept = stone.id === sweepingId;
    const friction = ICE.friction * (swept ? ICE.sweepFrictionFactor : 1);
    const ux = stone.vx / speed;
    const uy = stone.vy / speed;

    // Curl: lateral bend that grows as the stone slows, the heart of the sport.
    const slowFactor = 0.35 + 0.65 * (1 - Math.min(speed, 420) / 420);
    const curl = ICE.curlStrength * slowFactor * (swept ? ICE.sweepCurlFactor : 1);
    // Perpendicular to travel; sign from the handle turn chosen at delivery.
    const px = -uy * stone.turn;
    const py = ux * stone.turn;

    let nvx = stone.vx + (px * curl - ux * friction) * dt;
    let nvy = stone.vy + (py * curl - uy * friction) * dt;
    const newSpeed = Math.hypot(nvx, nvy);
    if (newSpeed < ICE.stopSpeed || speed - friction * dt <= 0) {
      nvx = 0;
      nvy = 0;
    }
    stone.vx = nvx;
    stone.vy = nvy;
    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    stone.angle += stone.spin * dt;
    stone.spin *= Math.max(0, 1 - 0.25 * dt);
    if (stone.x > SHEET.hogLineX) stone.crossedHog = true;

    // Out of the sheet sideways or past the back boards: removed from play.
    if (
      stone.y < SHEET.top + 6 ||
      stone.y > SHEET.bottom - 6 ||
      stone.x > SHEET.right - 4 ||
      stone.x < SHEET.left - 30
    ) {
      stone.inPlay = false;
      stone.vx = 0;
      stone.vy = 0;
    }
  }

  collideStones(stones, events);
}

// Equal-mass elastic collisions with a little tangential grip, so take-outs
// roll out and raises nudge guards the way real granite does.
function collideStones(stones, events) {
  const diameter = SHEET.stoneRadius * 2;
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (!a.inPlay) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (!b.inPlay) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist === 0 || dist >= diameter) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      // Separate the overlap first so stones never stick together.
      const overlap = (diameter - dist) / 2;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;

      const relNormal = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (relNormal >= 0) continue;
      const impulse = (-(1 + ICE.restitution) * relNormal) / 2;
      a.vx -= impulse * nx;
      a.vy -= impulse * ny;
      b.vx += impulse * nx;
      b.vy += impulse * ny;
      // Tangential grip: a whisper of the sideways motion transfers too.
      const tx = -ny;
      const ty = nx;
      const relTangent = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty;
      const grip = relTangent * 0.06;
      a.vx += grip * tx;
      a.vy += grip * ty;
      b.vx -= grip * tx;
      b.vy -= grip * ty;

      a.touchedStone = true;
      b.touchedStone = true;
      a.spin += relTangent * 0.004;
      b.spin -= relTangent * 0.004;
      if (events) {
        events.push({
          type: 'clack',
          x: (a.x + b.x) / 2,
          y: (a.y + b.y) / 2,
          strength: Math.min(1, Math.abs(relNormal) / 320),
        });
      }
    }
  }
}

// Simulate a delivery on a clone until everything rests. Used by the AI and
// by the player's dashed aim preview (preview uses previewPath instead).
export function simulateShot(board, team, angle, speed, turn) {
  const stones = cloneStones(board);
  const shot = makeStone(team, SHEET.hackX, SHEET.centreY);
  shot.delivered = true;
  shot.turn = turn;
  shot.vx = Math.cos(angle) * speed;
  shot.vy = Math.sin(angle) * speed;
  stones.push(shot);
  const dt = 1 / 120;
  for (let t = 0; t < 30; t += dt) {
    stepStones(stones, dt);
    if (!anyMoving(stones)) break;
  }
  applyHogRule(stones, shot.id);
  return stones;
}

// A delivered stone that stops short of the hog line without touching
// another stone is removed, as in the real game.
export function applyHogRule(stones, deliveredId) {
  const stone = stones.find((s) => s.id === deliveredId);
  if (stone && stone.inPlay && !stone.crossedHog && !stone.touchedStone) {
    stone.inPlay = false;
    return true;
  }
  return false;
}

// Points along the path a delivery would take on empty ice (aim preview).
export function previewPath(angle, speed, turn) {
  const ghost = makeStone(0, SHEET.hackX, SHEET.centreY);
  ghost.turn = turn;
  ghost.vx = Math.cos(angle) * speed;
  ghost.vy = Math.sin(angle) * speed;
  const stones = [ghost];
  const points = [{ x: ghost.x, y: ghost.y }];
  const dt = 1 / 60;
  for (let t = 0; t < 30; t += dt) {
    stepStones(stones, dt);
    if (Math.round(t / dt) % 4 === 0) points.push({ x: ghost.x, y: ghost.y });
    if (!ghost.inPlay || stoneSpeed(ghost) <= 0) break;
  }
  points.push({ x: ghost.x, y: ghost.y });
  return points;
}
