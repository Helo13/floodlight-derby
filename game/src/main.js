// Floodlight Derby — boot and the one loop: input is read every frame, the
// world advances in fixed 1/60 s steps, and the renderer paints what is
// there. Screens: title, play, paused, full-time.
//
// ?seed=N fixes the match randomness. ?shot=title|play|goal|end (with
// &seed=N) stages that scene instead of running the loop, paints it and
// sets window.__shotReady for a screenshot.
import { MATCH_SECONDS, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_GOAL, EVENT_KICK, EVENT_OVER, EVENT_POST, EVENT_SAVE,
} from './world.js';
import {
  ACTION_CONFIRM, ACTION_KICK, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART,
  createInput,
} from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const pitchImg = new Image();
pitchImg.src = './assets/pitch.jpg';

const world = createWorld(createRandom(seed));
const audio = createAudio();

function runShot(name) {
  const scene = stageShot(name, world);
  const renderer = createRenderer(canvas, pitchImg);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, { t: 1.2, muted: false });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  if (pitchImg.complete) requestAnimationFrame(paint);
  else pitchImg.addEventListener('load', () => requestAnimationFrame(paint));
  pitchImg.addEventListener('error', () => requestAnimationFrame(paint));
}

function runGame() {
  const renderer = createRenderer(canvas, pitchImg);
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let kickQueued = false;

  function announce(message) { status.textContent = message; }

  function startGame() {
    world.reset();
    audio.unlock();
    audio.whistle(true);
    screen = SCREEN_PLAY;
    announce(`Kick off! Derby Blues vs Ember Reds. ${Math.floor(MATCH_SECONDS / 60)}-minute match, first to 3.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.whistle(true);
    const s = world.state;
    announce(`Full time. Derby Blues ${s.scoreHome}, Ember Reds ${s.scoreAway}. ${s.result === 'win' ? 'You win!' : s.result === 'draw' ? 'Draw.' : 'You lose.'}`);
  }

  function handleEvents(events) {
    if (events & EVENT_KICK) audio.kick(1);
    if (events & EVENT_POST) audio.post();
    if (events & EVENT_SAVE) audio.save();
    if (events & EVENT_GOAL) {
      audio.cheer();
      announce(world.state.banner);
    }
    if (events & EVENT_OVER) endGame();
  }

  function step() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound muted.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) {
      audio.click();
      startGame();
      return;
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock(); audio.click();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) { startGame(); return; }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
      else if (screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Playing.'); }
      return;
    }
    if (actions & ACTION_KICK) kickQueued = true;
    if (input.takePointerKick()) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) { startGame(); return; }
      kickQueued = true;
    }
    if (screen !== SCREEN_PLAY) return;
    const dir = input.direction();
    const ptr = input.pointer();
    const kick = kickQueued;
    kickQueued = false;
    const events = world.step(STEP, {
      dx: dir.x, dy: dir.y,
      sprint: input.sprint(),
      kick,
      kx: kick ? ptr.x : null,
      ky: kick ? ptr.y : null,
    });
    handleEvents(events);
  }

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    accumulator += elapsed;
    while (accumulator >= STEP) { step(); accumulator -= STEP; }
    renderer.draw(world.state, screen, {
      t: now / 1000,
      muted: audio.muted,
      pointer: screen === SCREEN_PLAY ? input.pointer() : null,
    });
    requestAnimationFrame(frame);
  }

  announce('Floodlight Derby. Press Enter or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
