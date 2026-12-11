// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints the result. The best score is
// kept in this browser only.
//
// ?seed=N fixes the random pattern. ?shot=title|play|multiball|end (with
// &seed=N) stages that scene through the real simulation, paints it and
// sets window.__shotReady so a screenshot tool can capture it.

import { BEST_KEY, STEP } from './config.js';
import { createWorld } from './world.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') || '7', 10) || 7;
const shot = params.get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas);

try {
  world.state.best = Number.parseInt(window.localStorage.getItem(BEST_KEY) || '0', 10) || 0;
} catch { world.state.best = 0; }

function saveBest() {
  try { window.localStorage.setItem(BEST_KEY, String(world.state.best)); } catch { /* private mode */ }
}

if (shot) {
  stageShot(world, shot);
  renderer.draw(world.state);
  renderer.draw(world.state);
  window.__shotReady = true;
} else {
  let last = performance.now();
  let acc = 0;
  let lastScore = -1;
  const frame = (now) => {
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (acc >= STEP) {
      const read = input.read();
      if (read.confirm || read.left || read.right || read.plunger) audio.unlock();
      if (read.mute) audio.toggleMute();
      world.step(STEP, read);
      for (const event of world.state.events) audio.play(event);
      if (world.state.screen === 'over') saveBest();
      acc -= STEP;
    }
    renderer.draw(world.state);
    if (world.state.score !== lastScore) {
      lastScore = world.state.score;
      status.textContent = `Score ${lastScore}, ball ${world.state.ballNumber}`;
    }
    window.requestAnimationFrame(frame);
  };
  window.requestAnimationFrame(frame);
}
