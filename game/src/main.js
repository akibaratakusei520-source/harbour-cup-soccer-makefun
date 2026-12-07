// Harbour Cup — entry point. Owns the match state machine (title → playing
// → goal → playing … → full time), the frame loop, the human-controlled
// player, and the ?shot= presets used for the screenshots.
import { CONFIG } from './config.js';
import { PITCH, WORLD_WIDTH, WORLD_HEIGHT, attackingDirection } from './pitch.js';
import { makeBall, updateBall, checkGoal, kickBall } from './ball.js';
import { makeSquads, resetPositions, allPlayers, pickControlled, updateAiPlayer, separatePlayers, dribbleCheck, bestPassTarget, nearestTo } from './players.js';
import { makeInput, readMove, consumeShoot, consumePass, consumeEnter } from './input.js';
import { drawGame } from './render.js';
import { unlockAudio, playKick, playPass, playWhistle, playCheer, playClick, updateCrowdSound } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

// Fixed logical resolution; CSS scales it to the window.
canvas.width = WORLD_WIDTH;
canvas.height = WORLD_HEIGHT;

const input = makeInput(canvas);
const squads = makeSquads();
const ball = makeBall();

const state = {
  phase: 'title', // 'title' | 'playing' | 'goal' | 'fulltime'
  scoreHome: 0,
  scoreAway: 0,
  clock: CONFIG.matchSeconds,
  goalTeam: null,
  goalText: '',
  goalTimer: 0,
  time: 0,
  controlled: null,
  shotMode: null,
};

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

function kickoff() {
  resetPositions(squads);
  ball.x = PITCH.centreX;
  ball.y = PITCH.centreY;
  ball.vx = 0;
  ball.vy = 0;
  ball.height = 0;
  ball.heightVelocity = 0;
  ball.lastTouch = null;
  state.controlled = pickControlled(squads, ball);
}

function startMatch() {
  state.scoreHome = 0;
  state.scoreAway = 0;
  state.clock = CONFIG.matchSeconds;
  state.phase = 'playing';
  kickoff();
  playWhistle(1);
  setStatus('Kick-off! Harbour Lights against Mountain Foxes.');
}

function onGoal(scoringTeam) {
  if (scoringTeam === 'home') state.scoreHome++;
  else state.scoreAway++;
  state.goalTeam = scoringTeam;
  state.phase = 'goal';
  state.goalTimer = 3.2;
  state.goalText = scoringTeam === 'home'
    ? 'The Harbour Lights end finds the net!'
    : 'The Foxes strike at the far post!';
  playCheer();
  setStatus(`Goal! ${scoringTeam === 'home' ? CONFIG.home.name : CONFIG.away.name} score. ${state.scoreHome} - ${state.scoreAway}.`);
}

function endMatch() {
  state.phase = 'fulltime';
  playWhistle(3);
  const winner = state.scoreHome > state.scoreAway ? CONFIG.home.name
    : state.scoreAway > state.scoreHome ? CONFIG.away.name : 'Nobody';
  setStatus(`Full time: Harbour Lights ${state.scoreHome}, Mountain Foxes ${state.scoreAway}. ${winner} win.`);
}

function tryShoot(player) {
  const dist = Math.hypot(player.x - ball.x, player.y - ball.y);
  if (dist > CONFIG.playerRadius + CONFIG.ballRadius + 10 || ball.height > 4) return;
  const dir = attackingDirection(player.team);
  const goalX = dir === 1 ? PITCH.x + PITCH.width : PITCH.x;
  const aimY = PITCH.centreY + (Math.random() - 0.5) * 110;
  kickBall(ball, ball.x, ball.y, goalX, aimY, CONFIG.shotSpeed, 170 + Math.random() * 90);
  ball.lastTouch = player.team;
  player.kickCooldown = 0.9;
  playKick(1);
}

function tryPass(player) {
  const dist = Math.hypot(player.x - ball.x, player.y - ball.y);
  if (dist > CONFIG.playerRadius + CONFIG.ballRadius + 10 || ball.height > 4) return;
  const mate = bestPassTarget(player, squads, ball);
  if (!mate) return;
  kickBall(ball, ball.x, ball.y, mate.x, mate.y, CONFIG.passSpeed, 0);
  ball.lastTouch = player.team;
  player.kickCooldown = 0.7;
  playPass();
}

// The human drives the controlled player: keys, or a mouse click target.
function updateControlled(dt) {
  const player = state.controlled;
  if (!player) return;
  player.kickCooldown = Math.max(0, player.kickCooldown - dt);
  const move = readMove(input);
  let tx = null;
  let ty = null;
  if (move.x !== 0 || move.y !== 0) {
    tx = player.x + move.x;
    ty = player.y + move.y;
    input.mouseTarget = null; // keys override a click target
  } else if (input.mouseTarget) {
    const d = Math.hypot(input.mouseTarget.x - player.x, input.mouseTarget.y - player.y);
    if (d < 12) input.mouseTarget = null;
    else {
      tx = input.mouseTarget.x;
      ty = input.mouseTarget.y;
    }
  }
  if (tx !== null) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const dist = Math.hypot(dx, dy);
    const sprint = move.sprint && player.stamina > 1;
    const speed = sprint ? CONFIG.sprintSpeed : CONFIG.walkSpeed;
    const step = Math.min(speed * dt, dist);
    player.vx = (dx / dist) * speed;
    player.vy = (dy / dist) * speed;
    player.x += (dx / dist) * step;
    player.y += (dy / dist) * step;
    player.faceX = dx / dist;
    player.faceY = dy / dist;
    player.sprinting = sprint;
    player.stamina = sprint
      ? Math.max(0, player.stamina - CONFIG.sprintDrain * dt)
      : Math.min(100, player.stamina + CONFIG.sprintRecover * dt);
  } else {
    player.vx = 0;
    player.vy = 0;
    player.stamina = Math.min(100, player.stamina + CONFIG.sprintRecover * dt);
  }
  player.x = Math.max(PITCH.x + CONFIG.playerRadius, Math.min(PITCH.x + PITCH.width - CONFIG.playerRadius, player.x));
  player.y = Math.max(PITCH.y + CONFIG.playerRadius, Math.min(PITCH.y + PITCH.height - CONFIG.playerRadius, player.y));
  if (consumeShoot(input)) tryShoot(player);
  if (consumePass(input)) tryPass(player);
}

function updatePlaying(dt) {
  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    endMatch();
    return;
  }
  updateControlled(dt);
  for (const p of allPlayers(squads)) {
    if (!p.controlled) updateAiPlayer(p, squads, ball, dt);
  }
  separatePlayers(squads);
  dribbleCheck(squads, ball, dt);
  updateBall(ball, dt);
  // The human switches to whoever is nearest the ball.
  state.controlled = pickControlled(squads, ball);
  const scorer = checkGoal(ball);
  if (scorer) onGoal(scorer);
}

function update(dt) {
  state.time += dt * 1000;
  updateCrowdSound(performance.now());
  if (state.phase === 'playing') {
    updatePlaying(dt);
  } else if (state.phase === 'goal') {
    state.goalTimer -= dt;
    updateBall(ball, dt); // the ball settles in the net
    if (state.goalTimer <= 0) {
      if (state.clock <= 0) endMatch();
      else {
        state.phase = 'playing';
        kickoff();
      }
    }
  }
  // Enter / click starts or restarts from the title and full-time screens.
  if ((state.phase === 'title' || state.phase === 'fulltime') && (consumeEnter(input) || input.mouseTarget)) {
    input.mouseTarget = null;
    unlockAudio();
    playClick();
    startMatch();
  }
}

function frame(now) {
  const dt = Math.min((now - (frame.last ?? now)) / 1000, 0.05);
  frame.last = now;
  update(dt);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGame(ctx, state, squads, ball, state.time);
  requestAnimationFrame(frame);
}

// ---- Screenshot presets: ?shot=1..4 renders a fixed moment of the game ----
// These are renders of the game's own code, used to take the screenshots.
function applyShotPreset(mode) {
  state.shotMode = mode;
  if (mode === 1) {
    // Kick-off: title screen over the lined-up teams.
    state.phase = 'title';
    kickoff();
  } else if (mode === 2) {
    // Mid-play: ball moving up the wing, players spread, one chase on.
    state.phase = 'playing';
    state.clock = 87;
    kickoff();
    ball.x = PITCH.centreX + 180;
    ball.y = PITCH.centreY - 120;
    ball.vx = 300;
    ball.vy = -60;
    ball.lastTouch = 'home';
    squads.home[4].x = ball.x - 40;
    squads.home[4].y = ball.y + 30;
    squads.away[1].x = ball.x + 90;
    squads.away[1].y = ball.y - 40;
    squads.away[3].x = ball.x + 160;
    squads.away[3].y = ball.y + 120;
    state.controlled = pickControlled(squads, ball);
  } else if (mode === 3) {
    // Just after a goal: 1-0, crowd up, GOAL! banner, ball in the net.
    state.phase = 'goal';
    state.scoreHome = 1;
    state.scoreAway = 0;
    state.goalTeam = 'home';
    state.goalText = 'The Harbour Lights end finds the net!';
    state.goalTimer = 99;
    state.clock = 64;
    kickoff();
    ball.x = PITCH.x + PITCH.width + 12;
    ball.y = PITCH.centreY + 10;
    ball.vx = 0;
    ball.vy = 0;
    squads.home[4].x = PITCH.x + PITCH.width - 130;
    squads.home[4].y = PITCH.centreY - 60;
    squads.home[3].x = PITCH.x + PITCH.width - 220;
    squads.home[3].y = PITCH.centreY + 90;
  } else if (mode === 4) {
    // Full time: 2-1, the final whistle, restart prompt.
    state.phase = 'fulltime';
    state.scoreHome = 2;
    state.scoreAway = 1;
    state.clock = 0;
    kickoff();
    ball.x = PITCH.centreX - 60;
    ball.y = PITCH.centreY + 40;
  }
}

const params = new URLSearchParams(window.location.search);
const shot = Number(params.get('shot') || 0);
if (shot >= 1 && shot <= 4) {
  applyShotPreset(shot);
} else {
  kickoff();
  state.controlled = pickControlled(squads, ball);
}
setStatus('Harbour Cup: Harbour Lights against Mountain Foxes. Press Enter to kick off.');

// Audio unlocks on the first gesture anywhere on the page.
window.addEventListener('pointerdown', unlockAudio, { once: true });
window.addEventListener('keydown', unlockAudio, { once: true });

requestAnimationFrame(frame);
