// Keyboard, mouse and touch input. Held state (flippers, plunger) is read
// every step; one-shot presses (confirm, pause, nudge, mute, restart) are
// queued as flags the loop takes once, so a press between frames is never
// lost and never counted twice.

const LEFT = new Set(['KeyZ', 'ArrowLeft', 'KeyA', 'ShiftLeft']);
const RIGHT = new Set(['Slash', 'ArrowRight', 'KeyD', 'ShiftRight']);
const PLUNGER = new Set(['Space', 'ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Enter', 'Space']);
const PAUSE = new Set(['KeyP', 'Escape']);
const NUDGE = new Set(['KeyN', 'ArrowUp', 'KeyW']);

export function createInput(target) {
  const held = { left: false, right: false, plunger: false };
  const touch = { left: false, right: false, plunger: false };
  let queued = { confirm: false, pause: false, nudge: false, mute: false, restart: false, plungerReleased: false };

  window.addEventListener('keydown', (event) => {
    let used = true;
    if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (PLUNGER.has(event.code)) {
      held.plunger = true;
      if (!event.repeat) queued.confirm = true;
    } else if (CONFIRM.has(event.code)) { if (!event.repeat) queued.confirm = true; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) queued.pause = true; }
    else if (NUDGE.has(event.code)) { if (!event.repeat) queued.nudge = true; }
    else if (event.code === 'KeyM') { if (!event.repeat) queued.mute = true; }
    else if (event.code === 'KeyR') { if (!event.repeat) queued.restart = true; }
    else used = false;
    if (used) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
    else if (PLUNGER.has(event.code)) {
      held.plunger = false;
      queued.plungerReleased = true;
    }
  });
  window.addEventListener('blur', () => {
    held.left = false; held.right = false; held.plunger = false;
    touch.left = false; touch.right = false; touch.plunger = false;
  });

  // Pointer: left half of the screen is the left flipper, right half the
  // right flipper; a press low on the right edge charges the plunger.
  const pointers = new Map();
  const applyPointers = () => {
    touch.left = false; touch.right = false; touch.plunger = false;
    for (const p of pointers.values()) {
      if (p.x > window.innerWidth * 0.86 && p.y > window.innerHeight * 0.7) touch.plunger = true;
      else if (p.x < window.innerWidth / 2) touch.left = true;
      else touch.right = true;
    }
  };
  target.addEventListener('pointerdown', (event) => {
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    applyPointers();
    queued.confirm = true;
  });
  target.addEventListener('pointermove', (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    applyPointers();
  });
  const release = (event) => {
    if (pointers.delete(event.pointerId)) {
      applyPointers();
      if (!touch.plunger) queued.plungerReleased = true;
    }
  };
  target.addEventListener('pointerup', release);
  target.addEventListener('pointercancel', release);

  return {
    read() {
      const out = {
        left: held.left || touch.left,
        right: held.right || touch.right,
        plunger: held.plunger || touch.plunger,
        ...queued,
      };
      queued = { confirm: false, pause: false, nudge: false, mute: false, restart: false, plungerReleased: false };
      return out;
    },
  };
}

export const IDLE_INPUT = {
  left: false, right: false, plunger: false, plungerReleased: false,
  confirm: false, pause: false, nudge: false, mute: false, restart: false,
};
