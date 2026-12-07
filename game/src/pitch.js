// Pitch geometry and the drawing of the pitch itself: grass stripes, lines,
// boxes, spots, corner arcs and the two goals. No game state lives here —
// pitch.js only knows where things are and how to paint them.
import { CONFIG } from './config.js';

const { pitchWidth: W, pitchHeight: H, goalWidth: GW, goalDepth: GD } = CONFIG;

// The pitch rectangle sits inside the world with a margin for the stands.
export const MARGIN = 66;
export const WORLD_WIDTH = W + MARGIN * 2;
export const WORLD_HEIGHT = H + MARGIN * 2 + 46; // extra room at the top for the scoreboard

export const PITCH = {
  x: MARGIN,
  y: MARGIN + 46,
  width: W,
  height: H,
  centreX: MARGIN + W / 2,
  centreY: MARGIN + 46 + H / 2,
  goalTop: MARGIN + 46 + (H - GW) / 2,
  goalBottom: MARGIN + 46 + (H + GW) / 2,
};

export function goalLine(side) {
  // side: 'left' (home defends) or 'right' (away defends).
  return side === 'left' ? PITCH.x : PITCH.x + W;
}

export function attackingDirection(team) {
  // Home attacks to the right, away attacks to the left.
  return team === 'home' ? 1 : -1;
}

export function drawPitch(ctx, time) {
  const { x, y, width, height } = PITCH;
  // Surround: dark green apron, then the striped grass.
  ctx.fillStyle = '#0d5c26';
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e4f' : '#2a8f47';
    ctx.fillRect(x + (width / stripes) * i, y, width / stripes + 1, height);
  }
  // Subtle mowing sheen that drifts with time.
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  const sheen = (Math.sin(time * 0.0004) + 1) / 2;
  ctx.fillRect(x, y, width * sheen, height);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  // Outer boundary.
  ctx.strokeRect(x, y, width, height);
  // Halfway line and centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(x + width / 2, y);
  ctx.lineTo(x + width / 2, y + height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty areas, six-yard boxes and penalty spots, both ends.
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + width;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(bx, y + height / 2 - 155, dir * 150, 310);
    ctx.strokeRect(bx, y + height / 2 - 85, dir * 62, 170);
    ctx.beginPath();
    ctx.arc(bx + dir * 108, y + height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(bx + dir * 108, y + height / 2, 62, side === 0 ? -0.9 : Math.PI - 0.9, side === 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
  }
  // Corner arcs.
  for (const cx of [x, x + width]) {
    for (const cy of [y, y + height]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 16, cx === x ? (cy === y ? 0 : -Math.PI / 2) : (cy === y ? Math.PI / 2 : Math.PI), cx === x ? (cy === y ? Math.PI / 2 : 0) : (cy === y ? Math.PI : Math.PI / 2));
      ctx.stroke();
    }
  }
  drawGoals(ctx);
}

function drawGoals(ctx) {
  const { x, y, width, height } = PITCH;
  for (const side of [0, 1]) {
    const gx = side === 0 ? x - GD : x + width;
    const gy = y + (height - GW) / 2;
    // Net: pale mesh on a dark frame.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(gx, gy, GD, GW);
    ctx.strokeStyle = '#dfe6ee';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + (GD / 5) * i, gy);
      ctx.lineTo(gx + (GD / 5) * i, gy + GW);
      ctx.stroke();
    }
    for (let i = 1; i < 9; i++) {
      ctx.beginPath();
      ctx.moveTo(gx, gy + (GW / 9) * i);
      ctx.lineTo(gx + GD, gy + (GW / 9) * i);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.strokeRect(gx, gy, GD, GW);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(side === 0 ? x : x + width, gy, 5, 0, Math.PI * 2);
    ctx.arc(side === 0 ? x : x + width, gy + GW, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}
