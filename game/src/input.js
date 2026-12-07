// Keyboard and pointer input. Held keys give a steering direction; one-shot
// presses (kick, restart, mute, pause, confirm) are queued as bit flags and
// taken once by the loop, so a press between two frames is never lost.
export const ACTION_CONFIRM = 1;
export const ACTION_RESTART = 2;
export const ACTION_MUTE = 4;
export const ACTION_PAUSE = 8;
export const ACTION_KICK = 16;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);
const CONFIRM = new Set(['Enter']);
const RESTART = new Set(['KeyR']);
const MUTE = new Set(['KeyM']);
const PAUSE = new Set(['KeyP', 'Escape']);
const KICK = new Set(['Space']);

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let pointer = { x: 640, y: 360, inside: false };
  let pointerKick = false;

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code) || RIGHT.has(event.code) || UP.has(event.code)
      || DOWN.has(event.code) || SPRINT.has(event.code)) {
      held.add(event.code);
      event.preventDefault();
      return;
    }
    if (event.repeat) return;
    if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
    else if (RESTART.has(event.code)) actions |= ACTION_RESTART;
    else if (MUTE.has(event.code)) actions |= ACTION_MUTE;
    else if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
    else if (KICK.has(event.code)) { actions |= ACTION_KICK; event.preventDefault(); }
  });
  window.addEventListener('keyup', (event) => { held.delete(event.code); });
  window.addEventListener('blur', () => { held.clear(); });
  canvas.addEventListener('pointermove', (event) => {
    pointer = { ...toLogical(event), inside: true };
  });
  canvas.addEventListener('pointerdown', (event) => {
    pointer = { ...toLogical(event), inside: true };
    pointerKick = true;
  });

  return {
    direction() {
      const x = (held.has('ArrowRight') || held.has('KeyD') ? 1 : 0)
        - (held.has('ArrowLeft') || held.has('KeyA') ? 1 : 0);
      const y = (held.has('ArrowDown') || held.has('KeyS') ? 1 : 0)
        - (held.has('ArrowUp') || held.has('KeyW') ? 1 : 0);
      return { x, y };
    },
    sprint() { return held.has('ShiftLeft') || held.has('ShiftRight'); },
    pointer() { return pointer; },
    takePointerKick() { const k = pointerKick; pointerKick = false; return k; },
    takeActions() { const taken = actions; actions = 0; return taken; },
  };
}
