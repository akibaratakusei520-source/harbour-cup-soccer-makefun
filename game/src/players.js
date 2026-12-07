// Players: squads, movement, stamina, and the simple AI that makes
// teammates and opponents press, pass and shoot without the player.
import { CONFIG, FORMATION } from './config.js';
import { PITCH, attackingDirection } from './pitch.js';
import { kickBall } from './ball.js';

let nextId = 1;

export function makePlayer(team, index, formationSpot) {
  return {
    id: nextId++,
    team,
    number: index + 1,
    role: formationSpot.role,
    homeX: formationSpot.x,
    homeY: formationSpot.y,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    stamina: 100,
    sprinting: false,
    controlled: false, // true while the human drives this player
    kickCooldown: 0,
    passTarget: null,
    faceX: attackingDirection(team),
    faceY: 0,
  };
}

export function makeSquads() {
  const squads = { home: [], away: [] };
  for (const team of ['home', 'away']) {
    FORMATION.forEach((spot, i) => {
      const p = makePlayer(team, i, spot);
      placeAtFormation(p);
      squads[team].push(p);
    });
  }
  return squads;
}

export function placeAtFormation(player) {
  const dir = attackingDirection(player.team);
  const px = dir === 1 ? PITCH.x + player.homeX : PITCH.x + PITCH.width - player.homeX;
  player.x = px;
  player.y = PITCH.y + player.homeY;
  player.vx = 0;
  player.vy = 0;
  player.faceX = dir;
  player.faceY = 0;
}

export function resetPositions(squads) {
  for (const team of ['home', 'away']) {
    for (const p of squads[team]) placeAtFormation(p);
  }
}

export function allPlayers(squads) {
  return [...squads.home, ...squads.away];
}

export function nearestTo(squads, x, y, team) {
  let best = null;
  let bestDist = Infinity;
  for (const p of squads[team]) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return { player: best, dist: bestDist };
}

// The human controls the home outfielder nearest the ball. The goalkeeper
// is always AI, so a shot on goal is never a free goal.
export function pickControlled(squads, ball) {
  let best = null;
  let bestDist = Infinity;
  for (const p of squads.home) {
    if (p.role === 'gk') continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  for (const p of squads.home) p.controlled = p === best;
  return best;
}

function moveToward(player, tx, ty, speed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) {
    player.vx = 0;
    player.vy = 0;
    return;
  }
  const step = Math.min(speed * dt, dist);
  player.vx = (dx / dist) * speed;
  player.vy = (dy / dist) * speed;
  player.x += (dx / dist) * step;
  player.y += (dy / dist) * step;
  player.faceX = dx / dist;
  player.faceY = dy / dist;
}

function clampToPitch(player) {
  const r = CONFIG.playerRadius;
  player.x = Math.max(PITCH.x + r, Math.min(PITCH.x + PITCH.width - r, player.x));
  player.y = Math.max(PITCH.y + r, Math.min(PITCH.y + PITCH.height - r, player.y));
}

function drainStamina(player, sprinting, dt) {
  player.sprinting = sprinting && player.stamina > 1;
  if (player.sprinting) player.stamina = Math.max(0, player.stamina - CONFIG.sprintDrain * dt);
  else player.stamina = Math.min(100, player.stamina + CONFIG.sprintRecover * dt);
}

// One AI tick for a single outfield player who is not human-controlled.
export function updateAiPlayer(player, squads, ball, dt) {
  player.kickCooldown = Math.max(0, player.kickCooldown - dt);
  const dir = attackingDirection(player.team);
  const goalX = dir === 1 ? PITCH.x + PITCH.width : PITCH.x;
  const goalY = PITCH.centreY;
  const distToBall = Math.hypot(player.x - ball.x, player.y - ball.y);
  const myTeamHasBall = ball.lastTouch === player.team;
  const { player: closestMate } = nearestTo(squads, ball.x, ball.y, player.team);
  const { player: closestFoe } = nearestTo(squads, ball.x, ball.y, player.team === 'home' ? 'away' : 'home');
  const speed = CONFIG.walkSpeed * 0.92;

  if (player.role === 'gk') {
    // Goalkeeper shadows the ball along the goal line, rushing out on a loose ball.
    const guardX = dir === 1 ? PITCH.x + 42 : PITCH.x + PITCH.width - 42;
    const shadowY = PITCH.centreY + (ball.y - PITCH.centreY) * 0.42;
    const ballNearGoal = dir === 1 ? ball.x < PITCH.x + 260 : ball.x > PITCH.x + PITCH.width - 260;
    if (ballNearGoal && distToBall < 190 && ball.speed() < 320) {
      moveToward(player, ball.x, ball.y, CONFIG.walkSpeed, dt);
    } else {
      moveToward(player, guardX, shadowY, speed, dt);
    }
    drainStamina(player, false, dt);
    clampToPitch(player);
    return;
  }

  if (closestMate === player && !myTeamHasBall && distToBall < CONFIG.aiPressRadius * 1.6) {
    // Nearest player presses the ball carrier.
    const sprint = distToBall > 90 && player.stamina > 25;
    moveToward(player, ball.x, ball.y, sprint ? CONFIG.sprintSpeed * 0.9 : speed, dt);
    drainStamina(player, sprint, dt);
  } else if (myTeamHasBall && closestMate !== player) {
    // Off the ball: push up into space, staying goal-side of the ball.
    const push = dir * Math.min(120, Math.max(0, (ball.x - PITCH.centreX) * dir * 0.4));
    const spotX = dir === 1 ? PITCH.x + player.homeX + push : PITCH.x + PITCH.width - player.homeX - push;
    moveToward(player, spotX, PITCH.y + player.homeY, speed * 0.85, dt);
    drainStamina(player, false, dt);
  } else {
    // Hold shape: drift back to the formation spot, shifted with the ball.
    const shiftX = (ball.x - PITCH.centreX) * 0.28;
    const shiftY = (ball.y - PITCH.centreY) * 0.22;
    const spotX = dir === 1 ? PITCH.x + player.homeX + shiftX : PITCH.x + PITCH.width - player.homeX + shiftX;
    const spotY = PITCH.y + player.homeY + shiftY;
    moveToward(player, spotX, spotY, speed * 0.8, dt);
    drainStamina(player, false, dt);
  }
  clampToPitch(player);

  // With the ball: shoot when close, pass when a defender closes in.
  if (distToBall < CONFIG.playerRadius + CONFIG.ballRadius + 6 && player.kickCooldown <= 0) {
    const distToGoal = Math.hypot(goalX - ball.x, goalY - ball.y);
    const foeClose = closestFoe && Math.hypot(closestFoe.x - ball.x, closestFoe.y - ball.y) < 70;
    if (distToGoal < CONFIG.aiShootRange) {
      const aimY = goalY + (player.id % 3 - 1) * 52;
      kickBall(ball, ball.x, ball.y, goalX, aimY, CONFIG.shotSpeed * (0.9 + Math.random() * 0.15), 150 + Math.random() * 90);
      ball.lastTouch = player.team;
      player.kickCooldown = 1.1;
    } else if (foeClose || Math.random() < 0.004) {
      const mate = bestPassTarget(player, squads, ball);
      if (mate) {
        kickBall(ball, ball.x, ball.y, mate.x, mate.y, CONFIG.passSpeed, 0);
        ball.lastTouch = player.team;
        player.kickCooldown = 0.9;
      }
    }
  }
}

// Pick the most open teammate ahead of the ball carrier.
export function bestPassTarget(player, squads, ball) {
  const dir = attackingDirection(player.team);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of squads[player.team]) {
    if (mate === player) continue;
    const ahead = (mate.x - ball.x) * dir;
    if (ahead < -40) continue; // no backwards passes from the AI
    const dist = Math.hypot(mate.x - ball.x, mate.y - ball.y);
    if (dist > CONFIG.aiPassRange) continue;
    const foe = nearestTo(squads, mate.x, mate.y, player.team === 'home' ? 'away' : 'home');
    const score = ahead * 0.6 - dist * 0.4 + foe.dist * 0.8;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

// Separate players who overlap, so the pack does not stack into one dot.
export function separatePlayers(squads) {
  const players = allPlayers(squads);
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = CONFIG.playerRadius * 2 - 2;
      if (dist > 0 && dist < min) {
        const push = (min - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

// The ball sticks to the nearest player of the team that touched it last
// when it is slow and close: the dribble. Returns the player with the ball.
export function dribbleCheck(squads, ball, dt) {
  const players = allPlayers(squads);
  let carrier = null;
  let bestDist = Infinity;
  for (const p of players) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestDist) {
      bestDist = d;
      carrier = p;
    }
  }
  if (carrier && bestDist < CONFIG.playerRadius + CONFIG.ballRadius + 3 && ball.speed() < 260 && ball.height === 0) {
    // Nudge the ball along with the carrier's facing direction.
    const speed = Math.hypot(carrier.vx, carrier.vy);
    if (speed > 20) {
      ball.x = carrier.x + carrier.faceX * (CONFIG.playerRadius + CONFIG.ballRadius - 2);
      ball.y = carrier.y + carrier.faceY * (CONFIG.playerRadius + CONFIG.ballRadius - 2);
      ball.vx = carrier.vx * 0.9;
      ball.vy = carrier.vy * 0.9;
    } else {
      ball.vx *= 0.9;
      ball.vy *= 0.9;
    }
    ball.lastTouch = carrier.team;
    return carrier;
  }
  return null;
}
