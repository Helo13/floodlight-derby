// Floodlight Derby — the match rules and state, with no drawing and no
// browser in it: 5-a-side, you (blue, home, attacking right) vs the AI
// (red, away, attacking left). step() advances one fixed step and reports
// what happened as events, so the caller can react (sounds, banners)
// without the world knowing about screens or sound. Deterministic for a
// fixed seed: the only randomness comes from the injected generator.
import { BALL, GOAL_FREEZE, MATCH_SECONDS, PITCH, PLAYER, STEP, WIN_GOALS } from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_KICK = 2;
export const EVENT_SAVE = 4;
export const EVENT_OVER = 8;
export const EVENT_POST = 16;

const FORMATION = {
  // [x, y] anchors; home attacks right, away is the mirror image.
  home: [
    [138, 360], [330, 235], [330, 485], [520, 275], [520, 445],
  ],
  away: [
    [1142, 360], [950, 235], [950, 485], [760, 275], [760, 445],
  ],
};
const ROLES = ['GK', 'DF', 'DF', 'FW', 'FW'];
const NAMES = {
  home: ['M. Alder', 'T. Flint', 'J. Okafor', 'R. Haddad', 'L. Voss'],
  away: ['K. Brandt', 'S. Marek', 'D. Iliev', 'P. Novak', 'A. Sorin'],
};

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

export function createWorld(random) {
  const players = [];
  for (const team of ['home', 'away']) {
    for (let i = 0; i < 5; i += 1) {
      players.push({
        team, role: ROLES[i], num: i + 1, name: NAMES[team][i],
        x: 0, y: 0, vx: 0, vy: 0, fx: 1, fy: 0,
        stamina: 100, anchorX: FORMATION[team][i][0], anchorY: FORMATION[team][i][1],
        controlled: false, celebrate: 0,
      });
    }
  }
  const ball = { x: PITCH.centreX, y: PITCH.centreY, vx: 0, vy: 0, z: 0, vz: 0 };
  const state = {
    players, ball,
    scoreHome: 0, scoreAway: 0,
    clock: MATCH_SECONDS, elapsed: 0,
    phase: 'play', // 'play' | 'goal' | 'over'
    goalTimer: 0, lastScorer: null,
    result: null, // 'win' | 'draw' | 'lose' once over
    banner: 'KICK OFF!', bannerTimer: 1.4,
    kickoffTeam: 'home',
    controlledIndex: 3,
    lastTouch: 'home',
    shotsHome: 0, shotsAway: 0,
    carrier: null, // the player dribbling the ball; a steal needs the lock to lapse
    carryTimer: 0,
  };

  function homePlayers() { return players.filter((p) => p.team === 'home'); }
  function awayPlayers() { return players.filter((p) => p.team === 'away'); }

  function placeFormation(kickoffTeam) {
    for (const p of players) {
      p.x = p.anchorX; p.y = p.anchorY; p.vx = 0; p.vy = 0; p.celebrate = 0;
      p.stamina = Math.max(p.stamina, 60);
    }
    // The kick-off taker starts with the ball at his feet.
    const taker = players.find((p) => p.team === kickoffTeam && p.role === 'FW');
    taker.x = PITCH.centreX + (kickoffTeam === 'home' ? -22 : 22);
    taker.y = PITCH.centreY;
    state.carrier = taker; state.carryTimer = 0.9;
    ball.x = PITCH.centreX; ball.y = PITCH.centreY;
    ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
  }

  function reset() {
    state.scoreHome = 0; state.scoreAway = 0;
    state.clock = MATCH_SECONDS; state.elapsed = 0;
    state.phase = 'play'; state.goalTimer = 0; state.lastScorer = null;
    state.result = null; state.kickoffTeam = 'home';
    state.banner = 'KICK OFF!'; state.bannerTimer = 1.4;
    state.shotsHome = 0; state.shotsAway = 0;
    state.controlledIndex = 3;
    for (const p of players) { p.stamina = 100; p.controlled = false; }
    placeFormation('home');
    players[state.controlledIndex].controlled = true;
  }

  function kickoff(team) {
    state.kickoffTeam = team;
    placeFormation(team);
    state.phase = 'play';
    state.banner = 'KICK OFF!'; state.bannerTimer = 1.2;
  }

  function endMatch() {
    state.phase = 'over';
    state.banner = '';
    state.bannerTimer = 0;
    state.result = state.scoreHome > state.scoreAway ? 'win'
      : state.scoreHome === state.scoreAway ? 'draw' : 'lose';
  }

  function nearestTo(team, x, y) {
    let best = null; let bestD = Infinity;
    for (const p of players) {
      if (p.team !== team) continue;
      const d = dist(p.x, p.y, x, y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return { player: best, dist: bestD };
  }

  function movePlayer(p, tx, ty, dt, sprint) {
    const dx = tx - p.x; const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) { p.vx *= 0.8; p.vy *= 0.8; return; }
    let speed = PLAYER.maxSpeed;
    if (sprint && p.stamina > 1) {
      speed *= PLAYER.sprintMult;
      p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
    } else {
      p.stamina = Math.min(100, p.stamina + PLAYER.staminaRegen * dt);
    }
    if (p.stamina <= 1) speed *= 0.85; // gassed players jog
    const ax = (dx / d) * PLAYER.accel; const ay = (dy / d) * PLAYER.accel;
    p.vx += ax * dt; p.vy += ay * dt;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > speed) { p.vx = (p.vx / sp) * speed; p.vy = (p.vy / sp) * speed; }
    if (sp > 20) { p.fx = p.vx / sp; p.fy = p.vy / sp; }
    p.x = clamp(p.x + p.vx * dt, PITCH.left - 26, PITCH.right + 26);
    p.y = clamp(p.y + p.vy * dt, PITCH.top - 26, PITCH.bottom + 26);
  }

  function movePlayerToward(p, dx, dy, dt, sprint) {
    // Directional control (the human player): accelerate along the stick.
    const len = Math.hypot(dx, dy);
    if (len < 0.05) { p.vx *= Math.pow(0.02, dt); p.vy *= Math.pow(0.02, dt); p.x += p.vx * dt; p.y += p.vy * dt; return; }
    let speed = PLAYER.maxSpeed;
    if (sprint && p.stamina > 1) {
      speed *= PLAYER.sprintMult;
      p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
    } else {
      p.stamina = Math.min(100, p.stamina + PLAYER.staminaRegen * dt);
    }
    if (p.stamina <= 1) speed *= 0.85;
    p.vx += (dx / len) * PLAYER.accel * dt;
    p.vy += (dy / len) * PLAYER.accel * dt;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > speed) { p.vx = (p.vx / sp) * speed; p.vy = (p.vy / sp) * speed; }
    if (sp > 20) { p.fx = p.vx / sp; p.fy = p.vy / sp; }
    p.x = clamp(p.x + p.vx * dt, PITCH.left - 26, PITCH.right + 26);
    p.y = clamp(p.y + p.vy * dt, PITCH.top - 26, PITCH.bottom + 26);
  }

  function goalTarget(team) {
    // The goal the team attacks: home shoots right, away shoots left.
    return team === 'home'
      ? { x: PITCH.right, y: PITCH.centreY }
      : { x: PITCH.left, y: PITCH.centreY };
  }

  function ownGoal(team) {
    return team === 'home'
      ? { x: PITCH.left, y: PITCH.centreY }
      : { x: PITCH.right, y: PITCH.centreY };
  }

  function doKick(p, kx, ky) {
    const b = ball;
    const d = dist(p.x, p.y, b.x, b.y);
    if (d > PLAYER.kickRange || b.z > 16) return 0;
    const goal = goalTarget(p.team);
    const distGoal = dist(b.x, b.y, goal.x, goal.y);
    const inRange = distGoal < 340;
    const aiShot = kx === null || kx === undefined;
    let tx = kx; let ty = ky;
    let speed = BALL.passSpeed; let vz = 50;
    if (inRange || tx === null || tx === undefined) {
      // Shoot: aim at the far post from the ball's angle, ball rises.
      // The AI's aim wobbles (seeded): not every red shot is on target.
      let aimY = b.y < PITCH.centreY ? PITCH.goalBottom - 14 : PITCH.goalTop + 14;
      if (aiShot) aimY += (random() - 0.5) * 70;
      tx = goal.x; ty = aimY;
      speed = BALL.shootSpeed; vz = BALL.shotVz;
      if (p.team === 'home') state.shotsHome += 1; else state.shotsAway += 1;
    } else {
      // Pass: the teammate whose direction best matches the aim.
      let bestMate = null; let bestScore = -2;
      for (const m of players) {
        if (m.team !== p.team || m === p) continue;
        const mx = m.x - b.x; const my = m.y - b.y;
        const ml = Math.hypot(mx, my) || 1;
        const ax = (tx - b.x); const ay = (ty - b.y);
        const al = Math.hypot(ax, ay) || 1;
        const score = (mx * ax + my * ay) / (ml * al) - ml / 1400;
        if (score > bestScore) { bestScore = score; bestMate = m; }
      }
      if (bestMate) { tx = bestMate.x + bestMate.vx * 0.25; ty = bestMate.y + bestMate.vy * 0.25; }
      speed = BALL.passSpeed; vz = 45;
    }
    const dx = tx - b.x; const dy = ty - b.y;
    const len = Math.hypot(dx, dy) || 1;
    b.vx = (dx / len) * speed; b.vy = (dy / len) * speed; b.vz = vz;
    state.lastTouch = p.team;
    state.carrier = null; state.carryTimer = 0; // a kick frees the ball
    return EVENT_KICK;
  }

  function aiFor(p, dt) {
    const b = ball;
    const ballSpeed = Math.hypot(b.vx, b.vy);
    if (p.role === 'GK') {
      const goal = ownGoal(p.team);
      const gx = goal.x + (p.team === 'home' ? 26 : -26);
      const gy = clamp(b.y, PITCH.goalTop + 24, PITCH.goalBottom - 24);
      // Rush out when a fast ball is coming at the goal.
      const incoming = p.team === 'home' ? b.vx < -240 : b.vx > 240;
      if (incoming && dist(b.x, b.y, goal.x, goal.y) < 320) {
        movePlayer(p, b.x, b.y, dt, false);
      } else {
        movePlayer(p, gx, gy, dt, false);
      }
      return;
    }
    const { player: chaser } = nearestTo(p.team, b.x, b.y);
    if (chaser === p) {
      if (dist(p.x, p.y, b.x, b.y) < PLAYER.dribbleRange && ballSpeed < PLAYER.dribbleSpeed && b.z < 14) {
        // Has the ball: drive at the goal (at jogging pace, not a sprint —
        // a sprinting carrier would score undefended in seconds), shoot when close.
        const goal = goalTarget(p.team);
        if (dist(b.x, b.y, goal.x, goal.y) < 220) {
          doKick(p, null, null);
        } else {
          const gx = goal.x; const gy = goal.y + (b.y < PITCH.centreY ? 40 : -40);
          movePlayer(p, (p.x + gx) / 2 + (gx - p.x) * 0.2, (p.y + gy) / 2, dt, false);
        }
      } else {
        // Chase the ball, cutting off its path well ahead — and sprint,
        // so a defender can actually catch a carrier from behind.
        movePlayer(p, b.x + b.vx * 0.35, b.y + b.vy * 0.35, dt, true);
      }
      return;
    }
    // Support: hold a shifted formation spot, marking the nearest opponent.
    const shift = (b.x - PITCH.centreX) * 0.22;
    let tx = clamp(p.anchorX + shift, PITCH.left + 10, PITCH.right - 10);
    let ty = p.anchorY + (b.y - PITCH.centreY) * 0.18;
    const opp = nearestTo(p.team === 'home' ? 'away' : 'home', p.anchorX, p.anchorY).player;
    if (opp && dist(opp.x, opp.y, b.x, b.y) < 260) { tx = opp.x; ty = opp.y; }
    movePlayer(p, tx, ty, dt, false);
  }

  function dribble(p, dt) {
    const b = ball;
    if (b.z > 14) return;
    const d = dist(p.x, p.y, b.x, b.y);
    const ballSpeed = Math.hypot(b.vx, b.vy);
    if (ballSpeed >= PLAYER.dribbleSpeed) { if (state.carrier === p) state.carrier = null; return; }
    if (d >= PLAYER.dribbleRange) return;
    // Possession lock: a carrier keeps the ball for a short while after
    // gaining it, so a touch alone never steals it at kick-off.
    if (state.carrier && state.carrier !== p && state.carryTimer > 0) return;
    if (state.carrier !== p) { state.carrier = p; state.carryTimer = 0.8; }
    // The ball sticks just ahead of the carrier's feet.
    const fx = Math.hypot(p.vx, p.vy) > 20 ? p.fx : (p.team === 'home' ? 1 : -1);
    const fy = Math.hypot(p.vx, p.vy) > 20 ? p.fy : 0;
    b.x = p.x + fx * 17; b.y = p.y + fy * 17;
    b.vx = p.vx * 1.02; b.vy = p.vy * 1.02;
    state.lastTouch = p.team;
  }

  function stepBall(dt) {
    const b = ball;
    let events = 0;
    b.x += b.vx * dt; b.y += b.vy * dt;
    const damp = Math.exp(-BALL.friction * dt);
    b.vx *= damp; b.vy *= damp;
    if (b.z > 0 || b.vz !== 0) {
      b.z += b.vz * dt; b.vz -= BALL.gravity * dt;
      if (b.z <= 0) { b.z = 0; if (b.vz < -140) b.vz = -b.vz * 0.3; else b.vz = 0; }
    }
    // Top / bottom walls bounce.
    if (b.y - BALL.radius < PITCH.top) { b.y = PITCH.top + BALL.radius; b.vy = Math.abs(b.vy) * BALL.bounce; }
    if (b.y + BALL.radius > PITCH.bottom) { b.y = PITCH.bottom - BALL.radius; b.vy = -Math.abs(b.vy) * BALL.bounce; }
    // Goal posts: small circles at each mouth corner.
    for (const gx of [PITCH.left, PITCH.right]) {
      for (const gy of [PITCH.goalTop, PITCH.goalBottom]) {
        const dx = b.x - gx; const dy = b.y - gy;
        const d = Math.hypot(dx, dy);
        if (d < BALL.radius + 6 && d > 0.01) {
          const nx = dx / d; const ny = dy / d;
          const dot = b.vx * nx + b.vy * ny;
          if (dot < 0) {
            b.vx -= 2 * dot * nx; b.vy -= 2 * dot * ny;
            b.vx *= BALL.bounce; b.vy *= BALL.bounce;
            events |= EVENT_POST;
          }
          b.x = gx + nx * (BALL.radius + 6); b.y = gy + ny * (BALL.radius + 6);
        }
      }
    }
    // Goal lines: inside the mouth is a goal, outside it the wall bounces.
    if (b.x - BALL.radius < PITCH.left) {
      if (b.y > PITCH.goalTop && b.y < PITCH.goalBottom) return EVENT_GOAL | 2; // away scores (left goal)
      b.x = PITCH.left + BALL.radius; b.vx = Math.abs(b.vx) * BALL.bounce;
    }
    if (b.x + BALL.radius > PITCH.right) {
      if (b.y > PITCH.goalTop && b.y < PITCH.goalBottom) return EVENT_GOAL | 1; // home scores (right goal)
      b.x = PITCH.right - BALL.radius; b.vx = -Math.abs(b.vx) * BALL.bounce;
    }
    return events;
  }

  function onGoal(scorer) {
    if (scorer === 'home') state.scoreHome += 1; else state.scoreAway += 1;
    state.lastScorer = scorer;
    state.phase = 'goal';
    state.goalTimer = GOAL_FREEZE;
    state.banner = scorer === 'home' ? 'GOAL! DERBY BLUES!' : 'GOAL! EMBER REDS';
    state.bannerTimer = GOAL_FREEZE;
    // Scorers celebrate, the conceding side drops their heads.
    for (const p of players) p.celebrate = p.team === scorer ? 1 : 0;
  }

  function step(dt, input, opts = {}) {
    let events = 0;
    if (state.bannerTimer > 0) state.bannerTimer -= dt;
    if (state.phase === 'over') return 0;
    if (state.phase === 'goal') {
      state.goalTimer -= dt;
      // Celebration hops: small seeded drift while the crowd roars.
      for (const p of players) {
        p.x += (random() - 0.5) * 6 * dt * (p.celebrate ? 8 : 1);
      }
      if (state.goalTimer <= 0) {
        for (const p of players) p.celebrate = 0;
        const done = state.scoreHome >= WIN_GOALS || state.scoreAway >= WIN_GOALS || state.clock <= 0;
        if (done) { endMatch(); return EVENT_OVER; }
        kickoff(state.lastScorer === 'home' ? 'away' : 'home');
      }
      return 0;
    }
    // --- play ---
    state.elapsed += dt;
    state.clock = Math.max(0, state.clock - dt);
    if (state.carryTimer > 0) state.carryTimer -= dt;
    // Controlled player: nearest blue to the ball (with hysteresis).
    const cur = players[state.controlledIndex];
    const { player: near, dist: nearD } = nearestTo('home', ball.x, ball.y);
    const curD = dist(cur.x, cur.y, ball.x, ball.y);
    if (near !== cur && nearD + 40 < curD) {
      cur.controlled = false;
      state.controlledIndex = players.indexOf(near);
      near.controlled = true;
    }
    const controlled = players[state.controlledIndex];
    if (input) {
      movePlayerToward(controlled, input.dx || 0, input.dy || 0, dt, !!input.sprint);
      if (input.kick) events |= doKick(controlled, input.kx ?? null, input.ky ?? null);
    }
    for (const p of players) {
      if (p === controlled) continue;
      aiFor(p, dt);
    }
    // Goalkeeper save: a GK close to a fast incoming ball parries it wide.
    for (const p of players) {
      if (p.role !== 'GK') continue;
      const goal = ownGoal(p.team);
      const incoming = p.team === 'home' ? ball.vx < -240 : ball.vx > 240;
      if (incoming && dist(p.x, p.y, ball.x, ball.y) < 60 && ball.z < 70
        && dist(ball.x, ball.y, goal.x, goal.y) < 190) {
        ball.vy = (ball.y < PITCH.centreY ? -1 : 1) * (260 + random() * 120);
        ball.vx = (p.team === 'home' ? 1 : -1) * (240 + random() * 120);
        ball.vz = 120;
        events |= EVENT_SAVE;
      }
    }
    for (const p of players) dribble(p, dt);
    const ballEvents = stepBall(dt);
    if (ballEvents & EVENT_GOAL) {
      const scorer = (ballEvents & 2) ? 'away' : 'home';
      onGoal(scorer);
      events |= EVENT_GOAL;
      if (state.clock <= 0) { /* full-time lands after the celebration */ }
    }
    if (ballEvents & EVENT_POST) events |= EVENT_POST;
    // Full time blows the moment the clock hits zero (a goal scored on the
    // same step still counts — onGoal ran first, above).
    if (state.clock <= 0 && state.phase === 'play') {
      endMatch();
      events |= EVENT_OVER;
    }
    return events;
  }

  /** Put the world into a named screenshot scene (title / play / goal / end). */
  function stage(name) {
    reset();
    if (name === 'title') {
      state.banner = ''; state.bannerTimer = 0; // panel sits high; no banner over it
      return { screen: 'title' };
    }
    if (name === 'play') {
      // Simulate ~24 s of real play with a simple autopilot so the frame is
      // what a genuine mid-match moment looks like (seeded: repeatable).
      let t = 0;
      while (t < 24 && state.phase !== 'over') {
        const c = players[state.controlledIndex];
        const dx = ball.x - c.x; const dy = ball.y - c.y;
        const len = Math.hypot(dx, dy) || 1;
        const kick = dist(c.x, c.y, ball.x, ball.y) < PLAYER.kickRange && random() < 0.5;
        step(STEP, { dx: dx / len, dy: dy / len, sprint: false, kick, kx: null, ky: null });
        t += STEP;
      }
      state.scoreHome = 1; state.scoreAway = 0;
      state.clock = 72; // 1:12 left, second half of a 2-minute match
      state.shotsHome = 3; state.shotsAway = 1;
      state.phase = 'play'; state.goalTimer = 0; state.lastScorer = null;
      state.banner = ''; state.bannerTimer = 0;
      return { screen: 'play' };
    }
    if (name === 'goal') {
      state.scoreHome = 2; state.scoreAway = 1;
      state.clock = 41;
      state.shotsHome = 4; state.shotsAway = 2;
      ball.x = PITCH.right - 14; ball.y = PITCH.centreY - 30;
      ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
      for (const p of players) {
        p.celebrate = p.team === 'home' ? 1 : 0;
        if (p.team === 'home') { p.x = clamp(ball.x - 60 - p.num * 26, 300, 1150); p.y = 300 + p.num * 28; }
      }
      state.phase = 'goal'; state.goalTimer = GOAL_FREEZE; state.lastScorer = 'home';
      state.banner = 'GOAL! DERBY BLUES!'; state.bannerTimer = GOAL_FREEZE;
      return { screen: 'play' };
    }
    // end
    state.scoreHome = 2; state.scoreAway = 1;
    state.clock = 0; state.elapsed = MATCH_SECONDS;
    state.shotsHome = 5; state.shotsAway = 3;
    ball.x = 640; ball.y = 580; ball.vx = 0; ball.vy = 0; // below the result panel, in view
    endMatch();
    return { screen: 'over' };
  }

  reset();
  return { state, players, ball, reset, step, stage, nearestTo };
}
