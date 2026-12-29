// Granite & Glass — Curling Club: match flow and state machine.
// Title -> aim -> charge weight -> deliver -> sweep -> rival replies,
// eight ends of it, hammer passing to whoever did not score.

import { DIFFICULTIES, ICE, MATCH, SHEET, TEAMS, weightLabel } from './config.js';
import { anyMoving, applyHogRule, makeStone, previewPath, stepStones, stoneSpeed } from './physics.js';
import { isExtraEnd, lyingShot, newMatch, recordEnd, scoreEnd } from './scoring.js';
import { aiWantsSweep, chooseAiShot } from './ai.js';
import { SoundBank } from './audio.js';
import { InputTracker } from './input.js';
import { DIFFICULTY_BUTTONS, TITLE_BUTTONS, drawScene } from './render.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');
const sound = new SoundBank();
const input = new InputTracker(canvas, () => sound.unlock());

const params = new URLSearchParams(window.location.search);
const shotMode = params.get('shot');

const state = {
  phase: 'title',
  time: 0,
  match: newMatch(MATCH.ends),
  stones: [],
  stonesLeft: [MATCH.stonesPerEnd, MATCH.stonesPerEnd],
  turnTeam: 0,
  aimAngle: 0,
  aimTarget: { x: SHEET.teeX, y: SHEET.centreY },
  turnChoice: 1,
  charge: 0,
  chargeDirection: 1,
  displaySpeed: 270,
  previewPoints: [],
  activeStoneId: null,
  activeShotKind: 'draw',
  sweeping: false,
  sweepEffort: 0,
  trail: [],
  particles: [],
  lying: { team: -1, points: 0 },
  countingIds: [],
  lastEndResult: null,
  endedEnd: 0,
  difficultyIndex: 1,
  difficulties: DIFFICULTIES,
  helpOpen: false,
  muted: false,
  fastForward: false,
  aiTimer: 0,
  aiShot: null,
  message: 'Welcome to the club.',
  hint: 'Enter: start · H: help',
  shotMode: Boolean(shotMode),
};

function setMessage(message, hint) {
  state.message = message;
  if (hint !== undefined) state.hint = hint;
  statusEl.textContent = message;
}

function placeStone(team, x, y, angle = 0.4) {
  const stone = makeStone(team, x, y);
  stone.delivered = true;
  stone.crossedHog = true;
  stone.angle = angle;
  state.stones.push(stone);
  return stone;
}

function refreshLying() {
  state.lying = lyingShot(state.stones);
}

function startMatch() {
  state.match = newMatch(MATCH.ends);
  state.helpOpen = false;
  startEnd();
  sound.click();
}

function startEnd() {
  state.stones = [];
  state.stonesLeft = [MATCH.stonesPerEnd, MATCH.stonesPerEnd];
  state.trail = [];
  state.particles = [];
  state.countingIds = [];
  state.lastEndResult = null;
  // The hammer team throws last, so the other team leads off.
  state.turnTeam = 1 - state.match.hammer;
  refreshLying();
  beginTurn();
}

function beginTurn() {
  state.activeStoneId = null;
  state.sweeping = false;
  state.sweepEffort = 0;
  if (state.turnTeam === 0) {
    state.phase = 'aim';
    state.aimAngle = -0.045 * state.turnChoice;
    state.displaySpeed = 270;
    state.charge = 0;
    const hammerNote = state.stonesLeft[0] === 1 && state.match.hammer === 0 ? ' Last stone — the hammer is yours.' : '';
    setMessage(`Your stone.${hammerNote} Aim with the mouse.`, 'Hold mouse/Space: weight · A/D: turn · release: deliver');
  } else {
    state.phase = 'aiThink';
    state.aiTimer = state.fastForward ? 0.35 : 1.0;
    state.aiShot = null;
    setMessage('Wren studies the house…', 'F: fast-forward · H: help');
  }
}

function deliver(team, angle, speed, turn, kind, label) {
  const stone = makeStone(team, SHEET.hackX, SHEET.centreY);
  stone.delivered = true;
  stone.turn = turn;
  stone.spin = turn * 0.55;
  stone.angle = turn > 0 ? -0.5 : 0.5;
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  state.stones.push(stone);
  state.stonesLeft[team] -= 1;
  state.activeStoneId = stone.id;
  state.activeShotKind = kind;
  state.phase = 'slide';
  state.sweeping = false;
  state.sweepEffort = 0;
  sound.release();
  if (team === 0) {
    setMessage(`${label} away! Hold to sweep it home.`, 'Hold mouse/Space/S: sweep · sweeping = farther + straighter');
  } else {
    setMessage(`Wren plays the ${label.toLowerCase()}.`, 'F: fast-forward');
  }
}

function finishDelivery() {
  const removed = applyHogRule(state.stones, state.activeStoneId);
  state.sweeping = false;
  sound.setRumble(0);
  sound.setBrush(false, 0);
  refreshLying();
  if (removed) {
    setMessage('Short of the hog line — stone removed.', '');
  }
  state.activeStoneId = null;

  const thrown = MATCH.stonesPerEnd * 2 - state.stonesLeft[0] - state.stonesLeft[1];
  if (thrown >= MATCH.stonesPerEnd * 2) {
    finishEnd();
    return;
  }
  state.turnTeam = 1 - state.turnTeam;
  beginTurn();
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  state.lastEndResult = result;
  state.endedEnd = state.match.end;
  state.countingIds = result.countingIds;
  recordEnd(state.match, result);
  refreshLying();
  sound.score(result.points, result.team === 0);
  if (state.match.finished) {
    state.phase = 'matchEnd';
    setMessage(
      state.match.winner === 0 ? 'You win the club cup!' : 'Wren wins the club cup.',
      'Enter/click: rematch · R: restart',
    );
  } else {
    state.phase = 'endScore';
    const extra = isExtraEnd(state.match) ? ' Extra end coming — tied match!' : '';
    setMessage(
      result.team === -1
        ? `Blank end. Hammer stays with ${TEAMS[state.match.hammer].name}.${extra}`
        : `${TEAMS[result.team].name} scores ${result.points}. Hammer to ${TEAMS[state.match.hammer].name}.${extra}`,
      'Enter/click: next end',
    );
  }
}

function updateAim(dt) {
  if (input.mouse.moved && input.mouse.x > SHEET.hackX + 30) {
    const angle = Math.atan2(input.mouse.y - SHEET.centreY, input.mouse.x - SHEET.hackX);
    state.aimAngle = Math.max(-0.34, Math.min(0.34, angle));
  }
  if (input.isDown('ArrowLeft')) state.aimAngle -= 0.16 * dt;
  if (input.isDown('ArrowRight')) state.aimAngle += 0.16 * dt;
  state.aimAngle = Math.max(-0.34, Math.min(0.34, state.aimAngle));
  if (input.wasPressed('KeyA') || input.wasPressed('KeyQ')) {
    state.turnChoice = -1;
    sound.click();
  }
  if (input.wasPressed('KeyD') || input.wasPressed('KeyE')) {
    state.turnChoice = 1;
    sound.click();
  }
  if (input.isDown('ArrowUp')) state.displaySpeed = Math.min(ICE.maxDeliverySpeed, state.displaySpeed + 130 * dt);
  if (input.isDown('ArrowDown')) state.displaySpeed = Math.max(ICE.minDeliverySpeed, state.displaySpeed - 130 * dt);

  const holding = input.mouse.down || input.isDown('Space');
  if (state.phase === 'aim' && holding) {
    state.phase = 'charge';
    state.charge = 0;
    state.chargeDirection = 1;
    setMessage('Charging weight… release to deliver!', 'GUARD · DRAW · HIT · PEEL');
  }
  if (state.phase === 'charge') {
    state.charge += state.chargeDirection * dt / 1.45;
    if (state.charge >= 1) {
      state.charge = 1;
      state.chargeDirection = -1;
    }
    if (state.charge <= 0) {
      state.charge = 0;
      state.chargeDirection = 1;
    }
    state.displaySpeed =
      ICE.minDeliverySpeed + state.charge * (ICE.maxDeliverySpeed - ICE.minDeliverySpeed);
    if (!holding) {
      const label = weightLabel(state.displaySpeed);
      deliver(0, state.aimAngle, state.displaySpeed, state.turnChoice, label.toLowerCase(), label);
      return;
    }
  }
  state.previewPoints = previewPath(state.aimAngle, state.displaySpeed, state.turnChoice);
  const reach = SHEET.teeX - SHEET.hackX;
  state.aimTarget = {
    x: SHEET.teeX,
    y: SHEET.centreY + Math.tan(state.aimAngle) * reach,
  };
}

function updateSlide(dt) {
  const stone = state.stones.find((s) => s.id === state.activeStoneId);
  let sweeping = false;
  if (stone && stone.inPlay && stoneSpeed(stone) > 12) {
    if (state.turnTeam === 0) sweeping = input.sweepHeld();
    else sweeping = aiWantsSweep(stone, state.activeShotKind);
  }
  state.sweeping = sweeping;
  state.sweepEffort = Math.max(0, Math.min(1, state.sweepEffort + (sweeping ? dt * 2.4 : -dt * 3)));

  const events = [];
  const steps = Math.max(1, Math.round(dt / (1 / 240)));
  const sub = dt / steps;
  for (let i = 0; i < steps; i++) {
    stepStones(state.stones, sub, sweeping && stone ? stone.id : null, events);
  }
  for (const event of events) {
    sound.clack(event.strength);
    spawnSparks(event.x, event.y, 4 + Math.round(event.strength * 10));
  }
  if (sweeping && stone && stone.inPlay) {
    state.trail.push({
      x: stone.x + stone.vx * 0.06,
      y: stone.y + stone.vy * 0.06,
      angle: Math.atan2(stone.vy, stone.vx),
      life: 1,
    });
    if (state.trail.length > 220) state.trail.splice(0, state.trail.length - 220);
    spawnSparks(stone.x + 26, stone.y, 2);
  }
  const fastest = Math.max(0, ...state.stones.filter((s) => s.inPlay).map(stoneSpeed));
  sound.setRumble(fastest);
  sound.setBrush(sweeping, state.sweepEffort);
  refreshLying();

  if (!anyMoving(state.stones)) finishDelivery();
}

function spawnSparks(x, y, count) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 130,
      vy: (Math.random() - 0.5) * 130,
      r: 1 + Math.random() * 2.4,
      life: 0.5 + Math.random() * 0.5,
    });
  }
}

function updateAi(dt) {
  if (!state.aiShot) {
    state.aiShot = chooseAiShot(
      state.stones,
      {
        hasHammer: state.match.hammer === 1,
        stonesLeft: state.stonesLeft[1],
      },
      DIFFICULTIES[state.difficultyIndex],
    );
    setMessage(`Wren calls the ${state.aiShot.label.toLowerCase()}…`, 'F: fast-forward');
  }
  state.aiTimer -= dt;
  if (state.aiTimer <= 0) {
    const shot = state.aiShot;
    state.aiShot = null;
    state.displaySpeed = shot.speed;
    state.turnChoice = shot.turn;
    deliver(1, shot.angle, shot.speed, shot.turn, shot.kind, shot.label);
  }
}

function clickedButton(btn) {
  return (
    input.wasPressed('MouseDown') &&
    input.mouse.x >= btn.x &&
    input.mouse.x <= btn.x + btn.w &&
    input.mouse.y >= btn.y &&
    input.mouse.y <= btn.y + btn.h
  );
}

function handleGlobalKeys() {
  if (input.wasPressed('KeyH')) state.helpOpen = !state.helpOpen;
  if (input.wasPressed('KeyM')) {
    state.muted = !state.muted;
    sound.setMuted(state.muted);
  }
  if (input.wasPressed('KeyF')) state.fastForward = !state.fastForward;
  if (input.wasPressed('KeyR') && state.phase !== 'title') {
    state.phase = 'title';
    setupTitleBoard();
    setMessage('Back to the clubhouse.', 'Enter: start · 1/2/3: difficulty');
  }
}

function update(dt) {
  state.time += dt;
  handleGlobalKeys();
  for (const mark of state.trail) if (!state.shotMode) mark.life -= dt * 0.16;
  state.trail = state.trail.filter((m) => m.life > 0);
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt * 1.6;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  if (state.shotMode) return;
  if (state.helpOpen) {
    if (input.wasPressed('MouseDown')) state.helpOpen = false;
    return;
  }

  switch (state.phase) {
    case 'title': {
      for (const btn of DIFFICULTY_BUTTONS) {
        if (clickedButton(btn)) {
          state.difficultyIndex = btn.index;
          sound.click();
        }
      }
      if (input.wasPressed('Digit1')) state.difficultyIndex = 0;
      if (input.wasPressed('Digit2')) state.difficultyIndex = 1;
      if (input.wasPressed('Digit3')) state.difficultyIndex = 2;
      if (input.wasPressed('Enter') || TITLE_BUTTONS.some(clickedButton)) startMatch();
      break;
    }
    case 'aim':
    case 'charge':
      updateAim(dt);
      break;
    case 'slide':
      updateSlide(dt * (state.fastForward && state.turnTeam === 1 ? 2.3 : 1));
      break;
    case 'aiThink':
      updateAi(dt);
      break;
    case 'endScore':
      if (input.wasPressed('Enter') || input.wasPressed('MouseDown')) startEnd();
      break;
    case 'matchEnd':
      if (input.wasPressed('Enter') || input.wasPressed('MouseDown')) startMatch();
      break;
    default:
      break;
  }
}

// Decorative stones behind the title panel, so the rink is alive at once.
function setupTitleBoard() {
  state.stones = [];
  placeStone(0, SHEET.teeX - 18, SHEET.centreY - 26, 0.4);
  placeStone(1, SHEET.teeX + 38, SHEET.centreY + 30, -0.7);
  placeStone(0, 598, SHEET.centreY - 58, 1.1);
  placeStone(1, 640, SHEET.centreY + 74, 0.2);
  state.stonesLeft = [MATCH.stonesPerEnd, MATCH.stonesPerEnd];
  state.match = newMatch(MATCH.ends);
  state.countingIds = [];
  refreshLying();
}

// Frozen, honest scenes of the real game for screenshots (?shot=cover…).
// Same renderer, same stones, same scoreboard — only the clock is held.
function setupShotScene(name) {
  state.phase = 'slide';
  state.match = newMatch(MATCH.ends);
  state.stones = [];
  state.trail = [];
  if (name === 'aim') {
    state.phase = 'aim';
    state.match.end = 2;
    state.match.hammer = 1;
    state.match.scores = [[2], [0]];
    state.match.totals = [2, 0];
    state.turnTeam = 0;
    state.stonesLeft = [6, 6];
    placeStone(1, SHEET.teeX - 8, SHEET.centreY + 14, -0.5);
    placeStone(0, 606, SHEET.centreY - 44, 0.8);
    placeStone(1, 668, SHEET.centreY + 66, 0.1);
    placeStone(0, SHEET.teeX + 58, SHEET.centreY - 52, 1.4);
    state.aimAngle = 0.045;
    state.turnChoice = -1;
    state.displaySpeed = 264;
    state.previewPoints = previewPath(state.aimAngle, state.displaySpeed, state.turnChoice);
    state.aimTarget = { x: SHEET.teeX, y: SHEET.centreY + Math.tan(state.aimAngle) * (SHEET.teeX - SHEET.hackX) };
    setMessage('Your stone. Aim with the mouse — the dashed line is the curl.', 'Hold mouse/Space: weight · A/D: turn');
  } else if (name === 'sweep') {
    state.match.end = 6;
    state.match.hammer = 1;
    state.match.scores = [[0, 2, 0, 1, 1], [2, 0, 3, 0, 1]];
    state.match.totals = [4, 6];
    state.turnTeam = 0;
    state.stonesLeft = [2, 3];
    placeStone(1, SHEET.teeX - 12, SHEET.centreY - 18, -0.4);
    placeStone(1, SHEET.teeX + 44, SHEET.centreY + 40, 0.9);
    placeStone(0, SHEET.teeX - 64, SHEET.centreY + 54, 0.3);
    placeStone(0, 612, SHEET.centreY - 70, 1.2);
    placeStone(1, 584, SHEET.centreY + 18, -1.0);
    const active = placeStone(0, 632, SHEET.centreY + 108, -0.3);
    active.vx = 168;
    active.vy = -42;
    state.activeStoneId = active.id;
    state.sweeping = true;
    state.displaySpeed = 292;
    for (let i = 0; i < 26; i++) {
      state.trail.push({ x: 632 - i * 13, y: SHEET.centreY + 108 + i * 3.2 + Math.sin(i * 0.6) * 3, angle: -0.24, life: 1 - i * 0.028 });
    }
    setMessage('DRAW away! Hold to sweep it home.', 'Hold mouse/Space/S: sweep · farther + straighter');
  } else if (name === 'score') {
    state.phase = 'endScore';
    state.match.end = 6;
    state.match.hammer = 1;
    state.match.scores = [[2, 0, 3, 0, 2], [0, 2, 0, 3, 0]];
    state.match.totals = [7, 5];
    state.endedEnd = 5;
    state.turnTeam = 1;
    state.stonesLeft = [0, 0];
    const a = placeStone(0, SHEET.teeX - 10, SHEET.centreY - 8, 0.4);
    const b = placeStone(0, SHEET.teeX + 30, SHEET.centreY + 34, -0.8);
    placeStone(1, SHEET.teeX - 58, SHEET.centreY + 48, 0.7);
    placeStone(1, 620, SHEET.centreY - 66, 1.3);
    placeStone(0, 588, SHEET.centreY + 82, 0.1);
    placeStone(1, SHEET.teeX + 76, SHEET.centreY - 30, -1.2);
    state.countingIds = [a.id, b.id];
    state.lastEndResult = { team: 0, points: 2, countingIds: state.countingIds, shotTeam: 0 };
    state.displaySpeed = 278;
    setMessage('YOU scores 2. Hammer to WREN.', 'Enter/click: next end');
  } else {
    // cover: mid-end, your stone sliding with the brushes on it.
    state.match.end = 4;
    state.match.hammer = 0;
    state.match.scores = [[2, 0, 3], [0, 2, 1]];
    state.match.totals = [5, 3];
    state.turnTeam = 0;
    state.stonesLeft = [3, 4];
    placeStone(0, SHEET.teeX - 16, SHEET.centreY - 30, 0.5);
    placeStone(1, SHEET.teeX + 14, SHEET.centreY + 8, -0.6);
    placeStone(0, SHEET.teeX + 52, SHEET.centreY + 58, 1.0);
    placeStone(1, 612, SHEET.centreY - 62, 0.2);
    placeStone(0, 588, SHEET.centreY + 76, -1.1);
    placeStone(1, 700, SHEET.centreY - 96, 0.9);
    const active = placeStone(0, 516, SHEET.centreY - 34, -0.35);
    active.vx = 196;
    active.vy = 14;
    state.activeStoneId = active.id;
    state.sweeping = true;
    state.displaySpeed = 284;
    for (let i = 0; i < 30; i++) {
      state.trail.push({
        x: 516 - i * 12.5,
        y: SHEET.centreY - 34 - i * 1.1 + Math.sin(i * 0.7) * 3,
        angle: 0.06,
        life: 1 - i * 0.026,
      });
    }
    setMessage('DRAW away! Hold to sweep it home.', 'Hold mouse/Space/S: sweep · farther + straighter');
  }
  refreshLying();
}

if (shotMode) setupShotScene(shotMode);
else {
  setupTitleBoard();
  setMessage('Welcome to Granite & Glass. Eight ends against Wren.', 'Enter/click: start · 1/2/3: difficulty · H: help');
}

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  update(dt);
  drawScene(ctx, state);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
