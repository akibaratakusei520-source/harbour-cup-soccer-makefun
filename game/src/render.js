// Rendering: players in readable kits, the crowd in the stands, the
// scoreboard and clock, and the title / goal / full-time overlays. All
// drawing is canvas shapes — no images, no fonts fetched from anywhere.
import { CONFIG } from './config.js';
import { PITCH, WORLD_WIDTH, WORLD_HEIGHT, drawPitch } from './pitch.js';
import { drawBall } from './ball.js';

function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function drawCrowd(ctx, time, excitement) {
  // Four stands of coloured dots around the pitch; on a goal they jump.
  const stands = [
    { x: PITCH.x, y: 8, w: PITCH.width, h: 34, rows: 2 },
    { x: PITCH.x, y: PITCH.y + PITCH.height + 10, w: PITCH.width, h: 34, rows: 2 },
    { x: 8, y: PITCH.y, w: 34, h: PITCH.height, rows: 2 },
    { x: PITCH.x + PITCH.width + 10, y: PITCH.y, w: 34, h: PITCH.height, rows: 2 },
  ];
  const palette = ['#ffd23e', '#e4572e', '#ffffff', '#7ec8ff', '#ff9ec6', '#9dffb0'];
  for (const stand of stands) {
    ctx.fillStyle = '#0a3d1e';
    ctx.fillRect(stand.x, stand.y, stand.w, stand.h);
    const horizontal = stand.w > stand.h;
    const count = horizontal ? Math.floor(stand.w / 18) : Math.floor(stand.h / 18);
    for (let r = 0; r < stand.rows; r++) {
      for (let i = 0; i < count; i++) {
        const seed = (i * 37 + r * 91) % palette.length;
        // Deterministic pseudo-random per dot, so the crowd does not shimmer.
        const jitter = ((i * 7919 + r * 104729) % 100) / 100;
        const jump = excitement > 0 ? Math.abs(Math.sin(time * 0.012 + i * 0.9 + r)) * 7 * excitement : 0;
        const cx = horizontal
          ? stand.x + 9 + i * 18 + jitter * 6
          : stand.x + 8 + r * 14 + jitter * 4;
        const cy = horizontal
          ? stand.y + 9 + r * 14 - jump + jitter * 4
          : stand.y + 9 + i * 18 - jump + jitter * 4;
        // The side stands leave the goal mouth clear for the nets.
        if (!horizontal && cy > PITCH.goalTop - 8 && cy < PITCH.goalBottom + 8) continue;
        ctx.fillStyle = palette[seed];
        ctx.beginPath();
        ctx.arc(cx, cy, 3.4, 0, Math.PI * 2);
        ctx.fill();
        // Head above the body dot.
        ctx.fillStyle = '#f2c89b';
        ctx.beginPath();
        ctx.arc(cx, cy - 4.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

export function drawPlayer(ctx, player, time) {
  const team = CONFIG[player.team];
  const r = CONFIG.playerRadius;
  // Drop shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + r * 0.75, r * 0.9, r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: shirt circle with trim ring, shorts block below.
  ctx.fillStyle = team.shorts;
  ctx.beginPath();
  ctx.arc(player.x, player.y + r * 0.55, r * 0.72, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(player.x, player.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(player.x, player.y, r - 1, 0, Math.PI * 2);
  ctx.stroke();
  // Shirt number, big enough to read at a glance.
  ctx.fillStyle = team.trim === '#ffffff' ? '#1d1d24' : team.trim;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 0.5);
  // Facing tick so direction of play reads.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(player.x + player.faceX * (r - 3), player.y + player.faceY * (r - 3));
  ctx.lineTo(player.x + player.faceX * (r + 5), player.y + player.faceY * (r + 5));
  ctx.stroke();
  // Controlled player: pulsing ring + stamina bar.
  if (player.controlled) {
    const pulse = 1 + Math.sin(time * 0.006) * 0.12;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, (r + 7) * pulse, 0, Math.PI * 2);
    ctx.stroke();
    // Stamina bar under the player.
    const barW = 34;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(player.x - barW / 2, player.y + r + 9, barW, 5);
    ctx.fillStyle = player.stamina > 30 ? '#7CFC00' : '#ff5a3c';
    ctx.fillRect(player.x - barW / 2, player.y + r + 9, barW * (player.stamina / 100), 5);
  }
  // Goalkeeper wears a distinct sash.
  if (player.role === 'gk') {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(player.x - r * 0.6, player.y + r * 0.6);
    ctx.lineTo(player.x + r * 0.6, player.y - r * 0.6);
    ctx.stroke();
  }
}

export function drawScoreboard(ctx, state) {
  const home = CONFIG.home;
  const away = CONFIG.away;
  const boardW = 640;
  const boardH = 40;
  const bx = (WORLD_WIDTH - boardW) / 2;
  const by = 6;
  ctx.fillStyle = 'rgba(8,20,14,0.88)';
  ctx.beginPath();
  ctx.roundRect(bx, by, boardW, boardH, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Home chip.
  ctx.fillStyle = home.shirt;
  ctx.beginPath();
  ctx.roundRect(bx + 10, by + 8, 26, 24, 4);
  ctx.fill();
  ctx.fillStyle = home.trim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(home.short, bx + 23, by + 21);
  // Away chip.
  ctx.fillStyle = away.shirt;
  ctx.beginPath();
  ctx.roundRect(bx + boardW - 36, by + 8, 26, 24, 4);
  ctx.fill();
  ctx.fillStyle = away.trim === '#ffffff' ? '#1d1d24' : away.trim;
  ctx.fillText(away.short, bx + boardW - 23, by + 21);
  // Team names + score + clock, spaced so nothing overlaps.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(home.name, bx + 46, by + 21);
  ctx.textAlign = 'right';
  ctx.fillText(away.name, bx + boardW - 46, by + 21);
  ctx.textAlign = 'center';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`${state.scoreHome} - ${state.scoreAway}`, WORLD_WIDTH / 2 - 70, by + 21);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText(formatClock(state.clock), WORLD_WIDTH / 2 + 70, by + 21);
  // Match label under the clock side.
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('2:00 match · first to the whistle', 10, WORLD_HEIGHT - 8);
  ctx.textAlign = 'right';
  ctx.fillText('WASD / arrows move · SPACE shoot · X pass · SHIFT sprint · click to move', WORLD_WIDTH - 10, WORLD_HEIGHT - 8);
}

function drawOverlayPanel(ctx, title, lines, accent) {
  const panelW = 560;
  const panelH = 210 + lines.length * 26;
  const px = (WORLD_WIDTH - panelW) / 2;
  const py = (WORLD_HEIGHT - panelH) / 2;
  ctx.fillStyle = 'rgba(6,18,12,0.82)';
  ctx.beginPath();
  ctx.roundRect(px, py, panelW, panelH, 14);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(title, WORLD_WIDTH / 2, py + 62);
  ctx.fillStyle = '#ffffff';
  ctx.font = '19px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillText(line, WORLD_WIDTH / 2, py + 122 + i * 26);
  });
}

export function drawOverlays(ctx, state) {
  if (state.phase === 'title') {
    drawOverlayPanel(ctx, 'HARBOUR CUP', [
      'Harbour Lights  vs  Mountain Foxes',
      'A 2-minute derby under the lights.',
      'Move with WASD or arrows — shoot with SPACE,',
      'pass with X, sprint with SHIFT, or click to move.',
      'Press ENTER or click to kick off.',
    ], '#ffd23e');
  } else if (state.phase === 'goal') {
    const scorer = state.goalTeam === 'home' ? CONFIG.home : CONFIG.away;
    drawOverlayPanel(ctx, 'GOAL!', [
      `${scorer.name} score — ${state.scoreHome} : ${state.scoreAway}`,
      state.goalText || 'The crowd is on its feet.',
      'Kick-off resumes in a moment…',
    ], scorer.shirt);
  } else if (state.phase === 'fulltime') {
    const winner =
      state.scoreHome > state.scoreAway ? CONFIG.home.name :
      state.scoreAway > state.scoreHome ? CONFIG.away.name : null;
    drawOverlayPanel(ctx, 'FULL TIME', [
      `Harbour Lights ${state.scoreHome} — ${state.scoreAway} Mountain Foxes`,
      winner ? `${winner} take the Harbour Cup!` : 'Honours even — a draw under the lights.',
      'Press ENTER or click to play again.',
    ], '#ffffff');
  }
}

export function drawGame(ctx, state, squads, ball, time) {
  const excitement = state.phase === 'goal' ? 1 : state.phase === 'fulltime' ? 0.6 : 0;
  drawPitch(ctx, time);
  // Crowd after the pitch: the pitch paints its own apron over the whole
  // world, so the stands must go on top of it.
  drawCrowd(ctx, time, excitement);
  // Players and ball on top of the pitch.
  const players = [...squads.home, ...squads.away];
  // Sort by y so lower players overlap upper ones, like depth.
  players.sort((a, b) => a.y - b.y);
  for (const p of players) drawPlayer(ctx, p, time);
  drawBall(ctx, ball);
  drawScoreboard(ctx, state);
  drawOverlays(ctx, state);
}
