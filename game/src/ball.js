// The ball: position, velocity, height (for shots that rise) and the rules
// for what happens when it crosses a goal line or the touchline.
import { CONFIG } from './config.js';
import { PITCH } from './pitch.js';

export function makeBall() {
  return {
    x: PITCH.centreX,
    y: PITCH.centreY,
    vx: 0,
    vy: 0,
    height: 0, // 0 = on the grass; rises on a shot, then falls back
    heightVelocity: 0,
    spin: 0,
    lastTouch: null, // 'home' | 'away' | null
    speed() {
      return Math.hypot(this.vx, this.vy);
    },
  };
}

export function kickBall(ball, fromX, fromY, targetX, targetY, speed, lift) {
  const dx = targetX - fromX;
  const dy = targetY - fromY;
  const dist = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  ball.heightVelocity = lift || 0;
  if (ball.heightVelocity > 0) ball.height = 2;
}

export function updateBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const decay = Math.pow(CONFIG.ballFriction, dt);
  ball.vx *= decay;
  ball.vy *= decay;
  if (ball.speed() < CONFIG.ballStopSpeed) {
    ball.vx = 0;
    ball.vy = 0;
  }
  // Height: a shot rises, gravity pulls it back to the grass.
  if (ball.height > 0 || ball.heightVelocity !== 0) {
    ball.height += ball.heightVelocity * dt;
    ball.heightVelocity -= 260 * dt;
    if (ball.height <= 0) {
      ball.height = 0;
      ball.heightVelocity = 0;
    }
  }
  ball.spin += ball.speed() * dt * 0.02;
  // Keep the ball inside the pitch except through a goal mouth.
  const r = CONFIG.ballRadius;
  const inGoalMouth = ball.y > PITCH.goalTop && ball.y < PITCH.goalBottom;
  if (ball.y < PITCH.y + r) { ball.y = PITCH.y + r; ball.vy = Math.abs(ball.vy) * 0.55; }
  if (ball.y > PITCH.y + PITCH.height - r) { ball.y = PITCH.y + PITCH.height - r; ball.vy = -Math.abs(ball.vy) * 0.55; }
  if (!inGoalMouth) {
    if (ball.x < PITCH.x + r) { ball.x = PITCH.x + r; ball.vx = Math.abs(ball.vx) * 0.55; }
    if (ball.x > PITCH.x + PITCH.width - r) { ball.x = PITCH.x + PITCH.width - r; ball.vx = -Math.abs(ball.vx) * 0.55; }
  }
}

// Returns 'home' or 'away' when the ball has fully crossed a goal line
// inside the goal mouth, otherwise null.
export function checkGoal(ball) {
  const r = CONFIG.ballRadius;
  if (ball.y > PITCH.goalTop && ball.y < PITCH.goalBottom) {
    if (ball.x < PITCH.x - r) return 'away'; // ball in the left goal: away scores
    if (ball.x > PITCH.x + PITCH.width + r) return 'home';
  }
  return null;
}

export function drawBall(ctx, ball) {
  const shadowScale = 1 - Math.min(ball.height / 90, 0.45);
  // Shadow stays on the grass; the ball lifts above it on a shot.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, CONFIG.ballRadius * shadowScale, CONFIG.ballRadius * 0.55 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - ball.height;
  const radius = CONFIG.ballRadius * (1 + ball.height / 220);
  // Classic panelled ball, drawn from scratch.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#22242a';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Rotating pentagon + seams so the ball reads at speed.
  ctx.fillStyle = '#22242a';
  ctx.save();
  ctx.translate(ball.x, by);
  ctx.rotate(ball.spin);
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(a) * radius * 0.45;
    const py = Math.sin(a) * radius * 0.45;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(34,36,42,0.55)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * radius * 0.45, Math.sin(a) * radius * 0.45);
    ctx.lineTo(Math.cos(a) * radius * 0.95, Math.sin(a) * radius * 0.95);
    ctx.stroke();
  }
  ctx.restore();
}
