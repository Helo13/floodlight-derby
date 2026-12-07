// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred. The
// painted pitch backdrop is drawn first; players, ball, goals, scoreboard
// and clock are overlays so the game state is always readable.
import { BALL, FIELD, FONT, PALETTE, PITCH, TEAMS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas, pitchImg) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width; canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  function text(value, x, y, size, color, align = 'left', weight = '') {
    const key = `${weight}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px ${FONT}`.trim());
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath(); context.arc(x, y, r, 0, Math.PI * 2); context.fill();
  }

  function drawPitch() {
    if (pitchImg && pitchImg.complete && pitchImg.naturalWidth > 0) {
      context.drawImage(pitchImg, 0, 0, FIELD.width, FIELD.height);
    } else {
      context.fillStyle = '#2f7d32';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    // Floodlight glow in the corners, over the painted backdrop.
    const glow = context.createRadialGradient(60, 30, 10, 60, 30, 260);
    glow.addColorStop(0, 'rgba(255, 244, 200, 0.20)');
    glow.addColorStop(1, 'rgba(255, 244, 200, 0)');
    context.fillStyle = glow;
    context.fillRect(0, 0, 320, 300);
    const glow2 = context.createRadialGradient(1220, 30, 10, 1220, 30, 260);
    glow2.addColorStop(0, 'rgba(255, 244, 200, 0.20)');
    glow2.addColorStop(1, 'rgba(255, 244, 200, 0)');
    context.fillStyle = glow2;
    context.fillRect(960, 0, 320, 300);
  }

  function drawGoal(x, facing) {
    // Net frame standing on the goal line, over the painted net.
    const top = PITCH.goalTop; const bottom = PITCH.goalBottom;
    const depth = 26 * facing;
    context.strokeStyle = 'rgba(255,255,255,0.95)';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(x, top); context.lineTo(x, bottom);
    context.stroke();
    context.lineWidth = 2;
    context.strokeStyle = 'rgba(255,255,255,0.55)';
    context.beginPath();
    context.moveTo(x, top); context.lineTo(x + depth, top - 6);
    context.moveTo(x, bottom); context.lineTo(x + depth, bottom + 6);
    context.moveTo(x + depth, top - 6); context.lineTo(x + depth, bottom + 6);
    context.stroke();
    // Net mesh.
    context.strokeStyle = 'rgba(255,255,255,0.28)';
    context.lineWidth = 1;
    for (let y = top + 14; y < bottom; y += 14) {
      context.beginPath(); context.moveTo(x, y); context.lineTo(x + depth, y + (y < 360 ? -3 : 3)); context.stroke();
    }
    // Posts.
    circle(x, top, 5, '#ffffff');
    circle(x, bottom, 5, '#ffffff');
  }

  function drawPlayer(p, t) {
    const bob = p.celebrate ? Math.abs(Math.sin(t * 9 + p.num * 1.3)) * -7 : 0;
    const x = p.x; const y = p.y + bob;
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.beginPath(); context.ellipse(p.x, p.y + 11, 13, 5, 0, 0, Math.PI * 2); context.fill();
    const base = p.team === 'home' ? PALETTE.home : PALETTE.away;
    const dark = p.team === 'home' ? PALETTE.homeDark : PALETTE.awayDark;
    const ring = p.team === 'home' ? PALETTE.homeRing : PALETTE.awayRing;
    circle(x, y, 14, dark);
    circle(x, y, 12.5, base);
    context.strokeStyle = ring; context.lineWidth = 1.5;
    context.beginPath(); context.arc(x, y, 12.5, 0, Math.PI * 2); context.stroke();
    // Facing tick.
    context.strokeStyle = '#ffffff'; context.lineWidth = 2.5;
    context.beginPath(); context.moveTo(x, y); context.lineTo(x + p.fx * 12, y + p.fy * 12); context.stroke();
    text(String(p.num), x, y + 5, 14, '#ffffff', 'center', 'bold');
    if (p.role === 'GK') text('GK', x, y - 20, 10, '#ffffff', 'center', 'bold');
    if (p.controlled) {
      context.strokeStyle = PALETTE.gold; context.lineWidth = 3;
      context.beginPath(); context.arc(x, y, 18.5, 0, Math.PI * 2); context.stroke();
      // Stamina bar over the controlled player.
      const w = 30;
      context.fillStyle = 'rgba(0,0,0,0.55)';
      context.fillRect(x - w / 2, y - 30, w, 5);
      context.fillStyle = p.stamina > 25 ? '#4ade80' : '#f87171';
      context.fillRect(x - w / 2, y - 30, (w * p.stamina) / 100, 5);
    }
  }

  function drawBall(b) {
    const groundY = b.y;
    const airY = b.y - b.z;
    context.fillStyle = PALETTE.ballShadow;
    context.beginPath(); context.ellipse(b.x, groundY + 7, 9 - Math.min(5, b.z / 30), 4, 0, 0, Math.PI * 2); context.fill();
    circle(b.x, airY, BALL.radius, '#ffffff');
    context.strokeStyle = '#94a3b8'; context.lineWidth = 1;
    context.beginPath(); context.arc(b.x, airY, BALL.radius, 0, Math.PI * 2); context.stroke();
    context.fillStyle = '#1e293b';
    context.beginPath(); context.arc(b.x - 2, airY - 2, 2.6, 0, Math.PI * 2); context.fill();
    context.beginPath(); context.arc(b.x + 3.5, airY + 3, 1.6, 0, Math.PI * 2); context.fill();
  }

  function drawScoreboard(state) {
    const w = 430; const h = 46;
    const x = (FIELD.width - w) / 2; const y = 6;
    context.fillStyle = 'rgba(2, 20, 10, 0.82)';
    context.beginPath(); context.roundRect(x, y, w, h, 10); context.fill();
    context.strokeStyle = 'rgba(251, 191, 36, 0.7)'; context.lineWidth = 1.5;
    context.beginPath(); context.roundRect(x, y, w, h, 10); context.stroke();
    text('BLU', x + 18, y + 31, 22, PALETTE.scoreHome, 'left', 'bold');
    text(`${state.scoreHome} – ${state.scoreAway}`, FIELD.width / 2 - 52, y + 31, 24, '#ffffff', 'center', 'bold');
    text('RED', x + w - 18, y + 31, 22, PALETTE.scoreAway, 'right', 'bold');
    text(fmtClock(state.clock), FIELD.width / 2 + 78, y + 31, 22, PALETTE.gold, 'center', 'bold');
    text('2:00 · FIRST TO 3', FIELD.width / 2, y + h + 16, 11, 'rgba(255,255,255,0.75)', 'center');
  }

  function drawAim(state, pointer) {
    if (!pointer || !pointer.inside) return;
    const c = state.players[state.controlledIndex];
    if (!c || state.phase !== 'play') return;
    const d = Math.hypot(c.x - state.ball.x, c.y - state.ball.y);
    if (d > 34) return;
    context.strokeStyle = 'rgba(255,255,255,0.65)';
    context.lineWidth = 2;
    context.setLineDash([6, 6]);
    context.beginPath();
    context.moveTo(state.ball.x, state.ball.y);
    context.lineTo(pointer.x, pointer.y);
    context.stroke();
    context.setLineDash([]);
    circle(pointer.x, pointer.y, 5, 'rgba(255,255,255,0.8)');
  }

  function drawPanel(title, lines, prompt, accent, yOffset = 0) {
    const width = 640;
    const height = 150 + lines.length * 32;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2 + yOffset;
    context.fillStyle = PALETTE.panel;
    context.beginPath(); context.roundRect(x, y, width, height, 16); context.fill();
    context.strokeStyle = accent || PALETTE.panelEdge; context.lineWidth = 2.5;
    context.beginPath(); context.roundRect(x, y, width, height, 16); context.stroke();
    text(title, FIELD.width / 2, y + 66, 46, '#ffffff', 'center', 'bold');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 112 + i * 32, 20, PALETTE.muted, 'center');
    }
    if (prompt) text(prompt, FIELD.width / 2, y + height - 28, 20, PALETTE.gold, 'center', 'bold');
  }

  function drawBanner(state) {
    if (!state.banner || state.bannerTimer <= 0) return;
    const isGoal = state.phase === 'goal';
    text(state.banner, FIELD.width / 2, 168, isGoal ? 62 : 44,
      isGoal ? PALETTE.gold : '#ffffff', 'center', 'bold');
    if (isGoal) {
      text('THE CROWD ROARS!', FIELD.width / 2, 204, 20, '#ffffff', 'center', 'bold');
    }
  }

  function drawHudFooter(state, muted) {
    text('Move  WASD / Arrows · Sprint  Shift · Pass / Shoot  Space or Click (aim with mouse) · Restart  R · Mute  M · Pause  P',
      FIELD.width / 2, FIELD.height - 12, 13, 'rgba(255,255,255,0.8)', 'center');
    text(muted ? 'MUTED (M)' : 'SOUND ON (M)', FIELD.width - 14, FIELD.height - 12, 12,
      'rgba(255,255,255,0.6)', 'right');
  }

  function draw(state, screen, extras = {}) {
    const t = extras.t || 0;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawPitch();
    drawGoal(PITCH.left, -1);
    drawGoal(PITCH.right, 1);
    // Away players first so the controlled blue ring reads on top.
    for (const p of state.players) if (p.team === 'away') drawPlayer(p, t);
    for (const p of state.players) if (p.team === 'home') drawPlayer(p, t);
    drawBall(state.ball);
    drawAim(state, extras.pointer);
    drawScoreboard(state);
    drawBanner(state);
    if (screen === SCREEN_TITLE) {
      // Panel sits high so the kick-off ball at centre stays in view below it.
      drawPanel('FLOODLIGHT DERBY', [
        'Derby Blues (blue, you) vs Ember Reds (red, AI).',
        'First to 3 goals — or the best score after 2 minutes — wins.',
        'Move the gold-ringed Blue. Space or click passes & shoots.',
      ], 'Press Enter or click to kick off', PALETTE.gold, -130);
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['Take a breath. The floodlights will wait.'], 'Press P to resume · R to restart');
    } else if (screen === SCREEN_OVER) {
      const win = state.result === 'win';
      const draw = state.result === 'draw';
      const title = win ? 'FULL TIME — YOU WIN!' : draw ? 'FULL TIME — DRAW' : 'FULL TIME — YOU LOSE';
      const line = win
        ? 'The Derby Blues take the derby under the lights.'
        : draw ? 'Honours even under the floodlights.'
          : 'The Ember Reds take this one. Run it back.';
      drawPanel(title, [
        `Derby Blues ${state.scoreHome} – ${state.scoreAway} Ember Reds`,
        line,
        `Shots: Blues ${state.shotsHome} · Reds ${state.shotsAway}`,
      ], 'Press R or Enter to play again', win ? '#4ade80' : draw ? PALETTE.gold : '#f87171');
    }
    drawHudFooter(state, !!extras.muted);
  }

  return { draw, resize };
}
