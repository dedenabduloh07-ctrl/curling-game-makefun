// All drawing: the sheet from above, house, stones, brush trail,
// scoreboard with end / hammer / score, and every screen overlay.

import { MATCH, SHEET, STAGE, TEAMS, WEIGHT_ZONES, weightLabel } from './config.js';

export const TITLE_BUTTONS = [
  { id: 'start', x: 330, y: 500, w: 320, h: 58, label: 'STEP ONTO THE ICE' },
];
export const DIFFICULTY_BUTTONS = [0, 1, 2].map((i) => ({
  id: 'difficulty-' + i,
  index: i,
  x: 250 + i * 168,
  y: 428,
  w: 156,
  h: 46,
}));

// Deterministic pebble texture so the ice looks the same every frame.
const PEBBLES = [];
{
  let seed = 1234567;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let i = 0; i < 900; i++) {
    PEBBLES.push({
      x: SHEET.left + rand() * (SHEET.right - SHEET.left),
      y: SHEET.top + rand() * (SHEET.bottom - SHEET.top),
      r: 0.8 + rand() * 1.9,
      a: 0.05 + rand() * 0.13,
    });
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, colour, align = 'left', weight = 700, font = 'Georgia, serif') {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function drawScene(ctx, state) {
  drawRoom(ctx, state);
  drawSheet(ctx, state);
  drawBrushTrail(ctx, state);
  drawAimGuide(ctx, state);
  for (const stone of state.stones) if (stone.inPlay) drawStone(ctx, stone, state);
  if (state.phase === 'aim' || state.phase === 'charge') {
    drawStone(ctx, { id: -1, team: 0, x: SHEET.hackX, y: SHEET.centreY, angle: state.turnChoice > 0 ? -0.5 : 0.5 }, state);
  }
  drawSweepers(ctx, state);
  drawParticles(ctx, state);
  drawTopBar(ctx, state);
  drawScoreboard(ctx, state);
  drawBottomBar(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'endScore') drawEndOverlay(ctx, state);
  if (state.phase === 'matchEnd') drawMatchEnd(ctx, state);
  if (state.helpOpen) drawHelp(ctx, state);
}

function drawRoom(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, STAGE.height);
  grad.addColorStop(0, '#12242e');
  grad.addColorStop(0.55, '#0d1b24');
  grad.addColorStop(1, '#08141c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  // Warm club lamps glowing over the boards.
  for (const lx of [180, 492, 804, 1116]) {
    const glow = ctx.createRadialGradient(lx, 30, 4, lx, 30, 190);
    glow.addColorStop(0, 'rgba(255,196,110,0.35)');
    glow.addColorStop(1, 'rgba(255,196,110,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lx - 190, 0, 380, 220);
  }
  void state;
}

function drawSheet(ctx, state) {
  const { left, right, top, bottom } = SHEET;
  // Wooden boards around the ice.
  ctx.fillStyle = '#5a3d26';
  roundRect(ctx, left - 16, top - 16, right - left + 32, bottom - top + 32, 18);
  ctx.fill();
  ctx.fillStyle = '#6f4c2f';
  roundRect(ctx, left - 10, top - 10, right - left + 20, bottom - top + 20, 14);
  ctx.fill();
  // Club name carved into the near boards, clear of the HUD.
  text(ctx, 'EST. ON A FROZEN MOUNTAIN LAKE', (left + right) / 2, bottom + 9, 11, 'rgba(232,201,143,0.85)', 'center', 600, 'Verdana, sans-serif');

  // Ice.
  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, '#e9f4f8');
  ice.addColorStop(0.5, '#d9ecf4');
  ice.addColorStop(1, '#cfe6f1');
  ctx.fillStyle = ice;
  ctx.fillRect(left, top, right - left, bottom - top);
  for (const p of PEBBLES) {
    ctx.fillStyle = `rgba(255,255,255,${p.a + 0.12})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Faint skate scuffs along the centre lane.
  ctx.strokeStyle = 'rgba(150,190,210,0.18)';
  ctx.lineWidth = 7;
  for (const off of [-46, -18, 22, 52]) {
    ctx.beginPath();
    ctx.moveTo(left + 30, SHEET.centreY + off);
    ctx.bezierCurveTo(360, SHEET.centreY + off * 0.6, 620, SHEET.centreY + off * 1.2, right - 40, SHEET.centreY + off * 0.4);
    ctx.stroke();
  }

  drawHouse(ctx);
  drawSheetLines(ctx, state);
}

function drawHouse(ctx) {
  const cx = SHEET.teeX;
  const cy = SHEET.centreY;
  const rings = [
    [SHEET.houseRadius, '#2e6fb7'],
    [79, '#f4f9fb'],
    [42, '#d63b2f'],
    [15, '#f4f9fb'],
  ];
  for (const [r, colour] of rings) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,80,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.fillStyle = '#173d6e';
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawSheetLines(ctx, state) {
  const { left, right, top, bottom, centreY } = SHEET;
  ctx.lineWidth = 2.5;
  // Centre line.
  ctx.strokeStyle = 'rgba(46,111,183,0.55)';
  ctx.beginPath();
  ctx.moveTo(left, centreY);
  ctx.lineTo(right, centreY);
  ctx.stroke();
  // Hog line (must cross it), tee line, back line.
  const lines = [
    [SHEET.hogLineX, '#d63b2f', 'HOG LINE'],
    [SHEET.teeX, 'rgba(46,111,183,0.7)', 'TEE'],
    [SHEET.backLineX, 'rgba(46,111,183,0.7)', 'BACK LINE'],
  ];
  for (const [x, colour, label] of lines) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = x === SHEET.hogLineX ? 5 : 3;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.stroke();
    text(ctx, label, x, top + 16, 11, 'rgba(23,61,110,0.75)', 'center', 700, 'Verdana, sans-serif');
  }
  // Sidelines.
  ctx.strokeStyle = 'rgba(46,111,183,0.6)';
  ctx.lineWidth = 3;
  ctx.strokeRect(left, top, right - left, bottom - top);
  // The hack: delivery foothold.
  ctx.fillStyle = '#33424e';
  roundRect(ctx, SHEET.hackX - 26, centreY - 30, 12, 24, 4);
  ctx.fill();
  roundRect(ctx, SHEET.hackX - 26, centreY + 6, 12, 24, 4);
  ctx.fill();
  text(ctx, 'HACK', SHEET.hackX - 20, centreY + 52, 11, 'rgba(23,61,110,0.75)', 'center', 700, 'Verdana, sans-serif');
  void state;
}

// Polished streaks the brushes leave: the visible brush trail.
function drawBrushTrail(ctx, state) {
  for (const mark of state.trail) {
    const alpha = Math.max(0, mark.life) * 0.85;
    if (alpha <= 0.01) continue;
    ctx.save();
    ctx.translate(mark.x, mark.y);
    ctx.rotate(mark.angle);
    const grad = ctx.createLinearGradient(-34, 0, 34, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.5, `rgba(140,220,255,${alpha})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 30, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawAimGuide(ctx, state) {
  if (state.phase !== 'aim' && state.phase !== 'charge') return;
  const points = state.previewPoints || [];
  if (points.length < 2) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(23,61,110,0.75)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 9]);
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (const p of points.slice(1)) ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.setLineDash([]);
  const end = points[points.length - 1];
  ctx.strokeStyle = TEAMS[0].handle;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(end.x, end.y, SHEET.stoneRadius + 5, 0, Math.PI * 2);
  ctx.stroke();
  // Broom target where the skip holds the brush.
  if (state.aimTarget) {
    const t = state.aimTarget;
    ctx.strokeStyle = '#173d6e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(t.x, t.y - 26);
    ctx.lineTo(t.x, t.y + 16);
    ctx.stroke();
    ctx.fillStyle = TEAMS[0].handle;
    roundRect(ctx, t.x - 16, t.y + 14, 32, 10, 4);
    ctx.fill();
  }
  ctx.restore();
}

export function drawStone(ctx, stone, state) {
  const team = TEAMS[stone.team];
  const r = SHEET.stoneRadius;
  const counting = state.countingIds && state.countingIds.includes(stone.id);
  ctx.save();
  if (counting) {
    ctx.strokeStyle = 'rgba(255,196,64,0.95)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, r + 7 + Math.sin(state.time * 5) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Shadow, granite body, polished band.
  ctx.fillStyle = 'rgba(30,60,90,0.28)';
  ctx.beginPath();
  ctx.ellipse(stone.x + 3, stone.y + 5, r, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(stone.x - 6, stone.y - 7, 3, stone.x, stone.y, r + 2);
  body.addColorStop(0, '#f2f4f6');
  body.addColorStop(0.55, '#b9c2ca');
  body.addColorStop(1, '#77828d');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,55,70,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r - 4, Math.PI * 1.05, Math.PI * 1.55);
  ctx.stroke();
  // Coloured handle: cap, stem and grip, rotated by the stone's spin.
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.angle);
  ctx.fillStyle = team.handleDark;
  ctx.beginPath();
  ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.handle;
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.handleDark;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, 0);
  ctx.lineTo(9, 0);
  ctx.stroke();
  ctx.strokeStyle = team.handleLight;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-7, -2);
  ctx.lineTo(8, -2);
  ctx.stroke();
  ctx.restore();
}

// Two brushes working in front of the sliding stone while sweeping.
function drawSweepers(ctx, state) {
  if (!state.sweeping) return;
  const stone = state.stones.find((s) => s.id === state.activeStoneId);
  if (!stone || !stone.inPlay) return;
  const speed = Math.hypot(stone.vx, stone.vy);
  const ux = speed > 1 ? stone.vx / speed : 1;
  const uy = speed > 1 ? stone.vy / speed : 0;
  const wiggle = Math.sin(state.time * 26) * 7;
  for (const side of [-1, 1]) {
    const bx = stone.x + ux * 34 - uy * side * 20 + ux * wiggle * side;
    const by = stone.y + uy * 34 + ux * side * 20 + uy * wiggle * side;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(Math.atan2(uy, ux) + side * 0.5);
    // Shaft reaching back toward the sweeper.
    ctx.strokeStyle = '#8a5a33';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-58, side * 30);
    ctx.stroke();
    // Brush head with bristles.
    ctx.fillStyle = state.turnTeam === 0 ? TEAMS[0].handle : TEAMS[1].handle;
    roundRect(ctx, -8, -20, 16, 40, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.6;
    for (let i = -16; i <= 16; i += 5) {
      ctx.beginPath();
      ctx.moveTo(6, i);
      ctx.lineTo(15, i + (i % 2 === 0 ? 2 : -2));
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.font = '800 19px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.strokeText('SWEEP!', stone.x, stone.y - 52);
  ctx.fillStyle = '#0f4c81';
  ctx.fillText('SWEEP!', stone.x, stone.y - 52);
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.fillStyle = `rgba(255,255,255,${Math.max(0, p.life) * 0.9})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTopBar(ctx, state) {
  text(ctx, 'GRANITE & GLASS', 38, 32, 27, '#f3e3bd', 'left', 800);
  text(ctx, 'CURLING CLUB', 40, 54, 13, '#9fb6c4', 'left', 700, 'Verdana, sans-serif');
  const match = state.match;
  const endLabel = match.end > match.endsTotal ? `EXTRA END ${match.end - match.endsTotal}` : `END ${match.end} OF ${match.endsTotal}`;
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  roundRect(ctx, 430, 12, 300, 44, 12);
  ctx.fill();
  text(ctx, endLabel, 580, 34, 24, '#ffffff', 'center', 800, 'Verdana, sans-serif');
  const hammerTeam = TEAMS[match.hammer];
  ctx.fillStyle = hammerTeam.banner;
  roundRect(ctx, 748, 12, 196, 44, 12);
  ctx.fill();
  drawHammerIcon(ctx, 778, 34, '#ffd166');
  text(ctx, `HAMMER: ${hammerTeam.name}`, 858, 34, 18, '#ffffff', 'center', 800, 'Verdana, sans-serif');
  text(ctx, state.muted ? 'M: SOUND OFF' : 'M: SOUND ON', 1242, 26, 12, '#9fb6c4', 'right', 700, 'Verdana, sans-serif');
  text(ctx, 'H: HELP', 1242, 46, 12, '#9fb6c4', 'right', 700, 'Verdana, sans-serif');
}

function drawHammerIcon(ctx, x, y, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.fillStyle = colour;
  roundRect(ctx, -13, -13, 26, 11, 3);
  ctx.fill();
  ctx.fillStyle = '#c98d4b';
  roundRect(ctx, -3, -3, 6, 20, 3);
  ctx.fill();
  ctx.restore();
}

function drawScoreboard(ctx, state) {
  const x = 964;
  const y = 74;
  const w = 280;
  const h = 572;
  ctx.fillStyle = '#10222e';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,201,143,0.5)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 16);
  ctx.stroke();
  text(ctx, 'SCOREBOARD', x + w / 2, y + 30, 21, '#e8c98f', 'center', 800, 'Verdana, sans-serif');

  const match = state.match;
  for (let team = 0; team < 2; team++) {
    const ty = y + 56 + team * 104;
    const info = TEAMS[team];
    ctx.fillStyle = team === state.turnTeam && state.phase !== 'title' ? 'rgba(255,255,255,0.13)' : 'rgba(255,255,255,0.05)';
    roundRect(ctx, x + 14, ty, w - 28, 94, 12);
    ctx.fill();
    ctx.fillStyle = info.handle;
    ctx.beginPath();
    ctx.arc(x + 42, ty + 32, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8edf0';
    ctx.beginPath();
    ctx.arc(x + 42, ty + 32, 8, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, info.name, x + 66, ty + 26, 24, '#ffffff', 'left', 800, 'Verdana, sans-serif');
    text(ctx, info.club, x + 66, ty + 50, 12, '#9fb6c4', 'left', 600, 'Verdana, sans-serif');
    text(ctx, String(match.totals[team]), x + w - 34, ty + 36, 46, '#ffd166', 'right', 800, 'Verdana, sans-serif');
    if (match.hammer === team) {
      drawHammerIcon(ctx, x + 40, ty + 74, '#ffd166');
      text(ctx, 'HAMMER', x + 58, ty + 74, 14, '#ffd166', 'left', 800, 'Verdana, sans-serif');
    }
    // Stones still to throw this end.
    const left = state.stonesLeft[team];
    for (let i = 0; i < MATCH.stonesPerEnd; i++) {
      ctx.fillStyle = i < left ? info.handle : 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.arc(x + 150 + i * 14, ty + 74, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Per-end grid, the way a club scoreboard tells the story.
  const gy = y + 282;
  text(ctx, 'END BY END', x + 18, gy, 13, '#9fb6c4', 'left', 700, 'Verdana, sans-serif');
  const cols = Math.max(match.endsTotal, match.scores[0].length, match.end);
  const cellW = Math.min(27, (w - 70) / cols);
  for (let e = 0; e < cols; e++) {
    const cx = x + 58 + e * cellW + cellW / 2;
    text(ctx, String(e + 1), cx, gy + 24, 12, e + 1 === match.end ? '#ffd166' : '#9fb6c4', 'center', 700, 'Verdana, sans-serif');
    for (let team = 0; team < 2; team++) {
      const value = match.scores[team][e];
      text(ctx, value === undefined ? '·' : String(value), cx, gy + 48 + team * 24, 15, '#ffffff', 'center', 700, 'Verdana, sans-serif');
    }
  }
  text(ctx, TEAMS[0].name, x + 18, gy + 48, 12, TEAMS[0].handleLight, 'left', 800, 'Verdana, sans-serif');
  text(ctx, TEAMS[1].name, x + 18, gy + 72, 12, TEAMS[1].handleLight, 'left', 800, 'Verdana, sans-serif');

  // Live lying shot.
  const ly = gy + 108;
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  roundRect(ctx, x + 14, ly, w - 28, 58, 12);
  ctx.fill();
  if (state.lying.team === -1) {
    text(ctx, 'HOUSE IS EMPTY', x + w / 2, ly + 29, 16, '#cfe0ea', 'center', 700, 'Verdana, sans-serif');
  } else {
    const info = TEAMS[state.lying.team];
    text(ctx, `${info.name} LYING ${state.lying.points}`, x + w / 2, ly + 29, 19, info.handleLight, 'center', 800, 'Verdana, sans-serif');
  }

  drawPowerMeter(ctx, state, x + 18, ly + 76, w - 36);
}

function drawPowerMeter(ctx, state, x, y, w) {
  text(ctx, 'WEIGHT', x, y, 13, '#9fb6c4', 'left', 700, 'Verdana, sans-serif');
  const speed = state.displaySpeed;
  text(ctx, `${weightLabel(speed)}  ${Math.round(speed)}`, x + w, y, 15, '#ffffff', 'right', 800, 'Verdana, sans-serif');
  const barY = y + 16;
  const min = 140;
  const max = 545;
  let cursor = x;
  for (const zone of WEIGHT_ZONES) {
    const zoneW = ((zone.upTo - (cursor === x ? min : WEIGHT_ZONES[WEIGHT_ZONES.indexOf(zone) - 1].upTo)) / (max - min)) * w;
    ctx.fillStyle = zone.colour;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(cursor, barY, zoneW, 16);
    ctx.globalAlpha = 1;
    text(ctx, zone.label, cursor + zoneW / 2, barY + 30, 10, '#9fb6c4', 'center', 700, 'Verdana, sans-serif');
    cursor += zoneW;
  }
  const fill = Math.max(0, Math.min(1, (speed - min) / (max - min)));
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + fill * w - 2, barY - 4, 4, 24);
  // Turn indicator: which way the handle will curl the stone.
  const turnY = barY + 58;
  text(ctx, 'TURN', x, turnY, 13, '#9fb6c4', 'left', 700, 'Verdana, sans-serif');
  const turnLabel = state.turnChoice > 0 ? 'IN-TURN  ↷ curls down' : 'OUT-TURN  ↶ curls up';
  text(ctx, turnLabel, x + w, turnY, 14, '#ffd166', 'right', 800, 'Verdana, sans-serif');
}

function drawBottomBar(ctx, state) {
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  roundRect(ctx, 36, 662, 1208, 46, 12);
  ctx.fill();
  text(ctx, state.message, 56, 685, 19, '#ffffff', 'left', 700, 'Verdana, sans-serif');
  text(ctx, state.hint, 1224, 685, 13, '#9fb6c4', 'right', 600, 'Verdana, sans-serif');
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8,22,32,0.88)';
  roundRect(ctx, x, y, w, h, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,201,143,0.65)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 20);
  ctx.stroke();
}

function drawTitle(ctx, state) {
  panel(ctx, 190, 120, 604, 470);
  text(ctx, 'GRANITE & GLASS', 492, 190, 52, '#f3e3bd', 'center', 800);
  text(ctx, 'C U R L I N G   C L U B', 492, 232, 20, '#9fd0e8', 'center', 700, 'Verdana, sans-serif');
  text(ctx, 'Eight ends against Wren. Draw, guard, freeze, take out —', 492, 282, 17, '#e6f0f5', 'center', 600, 'Verdana, sans-serif');
  text(ctx, 'and sweep like the last stone depends on it. It does.', 492, 306, 17, '#e6f0f5', 'center', 600, 'Verdana, sans-serif');
  text(ctx, 'Mouse aims · hold & release sets weight · hold to sweep', 492, 348, 15, '#ffd166', 'center', 700, 'Verdana, sans-serif');
  text(ctx, '←/→ aim · A/D turn · Space charge & sweep · H help', 492, 374, 14, '#9fb6c4', 'center', 600, 'Verdana, sans-serif');
  for (const btn of DIFFICULTY_BUTTONS) {
    const diff = state.difficulties[btn.index];
    const selected = state.difficultyIndex === btn.index;
    ctx.fillStyle = selected ? '#c73a22' : 'rgba(255,255,255,0.1)';
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 12);
    ctx.fill();
    text(ctx, diff.label, btn.x + btn.w / 2, btn.y + btn.h / 2, 15, '#ffffff', 'center', 800, 'Verdana, sans-serif');
  }
  text(ctx, state.difficulties[state.difficultyIndex].blurb, 492, 486, 13, '#9fb6c4', 'center', 600, 'Verdana, sans-serif');
  for (const btn of TITLE_BUTTONS) {
    ctx.fillStyle = '#e8c98f';
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 14);
    ctx.fill();
    text(ctx, btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2, 19, '#17303f', 'center', 800, 'Verdana, sans-serif');
  }
}

function drawEndOverlay(ctx, state) {
  const result = state.lastEndResult;
  if (!result) return;
  panel(ctx, 196, 210, 452, 250);
  text(ctx, `END ${state.endedEnd} COMPLETE`, 422, 262, 30, '#f3e3bd', 'center', 800, 'Verdana, sans-serif');
  if (result.team === -1) {
    text(ctx, 'Blank end — no score.', 422, 316, 21, '#ffffff', 'center', 700, 'Verdana, sans-serif');
    text(ctx, `${TEAMS[state.match.hammer].name} keeps the hammer.`, 422, 350, 17, '#ffd166', 'center', 700, 'Verdana, sans-serif');
  } else {
    const info = TEAMS[result.team];
    text(ctx, `${info.name} scores ${result.points}`, 422, 316, 30, info.handleLight, 'center', 800, 'Verdana, sans-serif');
    text(ctx, `Hammer passes to ${TEAMS[state.match.hammer].name}.`, 422, 354, 17, '#ffd166', 'center', 700, 'Verdana, sans-serif');
  }
  text(ctx, `YOU ${state.match.totals[0]}  —  ${state.match.totals[1]} WREN`, 422, 396, 22, '#ffffff', 'center', 800, 'Verdana, sans-serif');
  text(ctx, 'Click or press Enter for the next end', 422, 432, 14, '#9fb6c4', 'center', 600, 'Verdana, sans-serif');
}

function drawMatchEnd(ctx, state) {
  panel(ctx, 222, 170, 540, 360);
  const winner = TEAMS[state.match.winner];
  text(ctx, state.match.winner === 0 ? '🏆 CLUB CHAMPION' : 'WREN TAKES THE CLUB CUP', 492, 238, 34, '#f3e3bd', 'center', 800, 'Verdana, sans-serif');
  text(ctx, `${winner.name} wins ${state.match.totals[state.match.winner]} — ${state.match.totals[1 - state.match.winner]}`, 492, 292, 26, winner.handleLight, 'center', 800, 'Verdana, sans-serif');
  text(ctx, state.match.winner === 0 ? 'The granite remembers a steady hand.' : 'Shake hands, sweep the sheet, run it back.', 492, 334, 16, '#e6f0f5', 'center', 600, 'Verdana, sans-serif');
  text(ctx, 'Press Enter or click for a rematch', 492, 402, 17, '#ffd166', 'center', 700, 'Verdana, sans-serif');
  text(ctx, 'R restarts · 1/2/3 changes difficulty on the title screen', 492, 436, 13, '#9fb6c4', 'center', 600, 'Verdana, sans-serif');
}

function drawHelp(ctx, state) {
  panel(ctx, 172, 96, 640, 520);
  text(ctx, 'HOW TO PLAY', 492, 142, 32, '#f3e3bd', 'center', 800, 'Verdana, sans-serif');
  const rows = [
    ['Aim', 'Mouse, or ← / →. The dashed line is the curl you will get.'],
    ['Turn', 'A / D (or Q / E) flips in-turn and out-turn.'],
    ['Weight', 'Hold mouse or Space to charge, release to deliver.'],
    ['', 'GUARD stops short · DRAW reaches the house · HIT / PEEL removes.'],
    ['Sweep', 'Hold mouse / Space / S while your stone slides:'],
    ['', 'brushing polishes the ice, so it runs farther and straighter.'],
    ['Scoring', 'Closest stone to the button scores; one point per stone'],
    ['', 'nearer than the rival’s best. Only house stones count.'],
    ['Hammer', 'Last stone of the end. Score and you give it away;'],
    ['', 'blank the end and you keep it.'],
    ['Rules', 'A stone stopping short of the hog line untouched is removed.'],
    ['Keys', 'H help · M mute · F fast-forward AI · R restart match.'],
  ];
  rows.forEach(([head, body], i) => {
    const y = 192 + i * 34;
    if (head) text(ctx, head, 222, y, 16, '#ffd166', 'left', 800, 'Verdana, sans-serif');
    text(ctx, body, 330, y, 15, '#e6f0f5', 'left', 600, 'Verdana, sans-serif');
  });
  text(ctx, 'Press H or click to close', 492, 590, 14, '#9fb6c4', 'center', 600, 'Verdana, sans-serif');
  void state;
}
