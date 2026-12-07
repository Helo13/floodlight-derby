// Floodlight Derby — tuning numbers and colours in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it
// to the window, so no rule below depends on the screen size. The painted
// pitch backdrop (assets/pitch.jpg, 1376x768) is drawn to fill the canvas;
// PITCH below is where its white boundary lines land after that scaling.
export const FIELD = { width: 1280, height: 720 };

export const PITCH = {
  left: 98, right: 1182, top: 52, bottom: 668,
  // Goal mouths: centred on y = 360, on each goal line.
  goalTop: 288, goalBottom: 432,
  centreX: 640, centreY: 360,
};

export const STEP = 1 / 60;

/** A 2-minute match, or first to 3 goals — whichever comes first. */
export const MATCH_SECONDS = 120;
export const WIN_GOALS = 3;

/** Seconds the GOAL! celebration freezes play before the next kick-off. */
export const GOAL_FREEZE = 2.6;

export const PLAYER = {
  radius: 13,
  accel: 1500,
  maxSpeed: 235,
  sprintMult: 1.45,
  staminaDrain: 32,
  staminaRegen: 13,
  // A player this close to a slow ball dribbles it (the ball sticks ahead).
  dribbleRange: 24,
  dribbleSpeed: 300,
  kickRange: 30,
};

export const BALL = {
  radius: 8,
  friction: 0.9, // per-second exponential damping of horizontal speed
  bounce: 0.62, // wall / post bounce keeps this much speed
  shotVz: 230, // a shot rises: vertical speed while z > 0
  gravity: 620,
  passSpeed: 430,
  shootSpeed: 640,
};

export const PALETTE = {
  backdrop: '#0a1f10',
  home: '#2563eb', homeDark: '#1d4ed8', homeRing: '#93c5fd',
  away: '#dc2626', awayDark: '#991b1b', awayRing: '#fca5a5',
  ball: '#ffffff', ballShadow: 'rgba(0,0,0,0.35)',
  panel: 'rgba(6, 24, 12, 0.88)',
  panelEdge: '#fbbf24',
  text: '#f8fafc', muted: '#cbd5e1', gold: '#fbbf24',
  scoreHome: '#60a5fa', scoreAway: '#f87171',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Team names shown on the scoreboard. */
export const TEAMS = {
  home: { name: 'DERBY BLUES', short: 'BLU', color: PALETTE.home },
  away: { name: 'EMBER REDS', short: 'RED', color: PALETTE.away },
};
