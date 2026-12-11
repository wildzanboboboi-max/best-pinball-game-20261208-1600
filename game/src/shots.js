// Deterministic screenshot scenes (?shot=title|play|multiball|end&seed=N).
// Each scene drives the real simulation: balls are placed, then physics,
// flippers (driven by the same timing a player uses) and scoring produce
// the frame, so every screenshot is a genuine game state and the same seed
// always renders the same frame.

import { STEP } from './config.js';
import { IDLE_INPUT } from './input.js';

function run(world, seconds, inputFn) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    world.step(STEP, inputFn ? inputFn(world.state, i) : IDLE_INPUT);
  }
}

// Player-style flipper timing: flip when a falling ball is in reach.
function autoFlip(s) {
  const input = { ...IDLE_INPUT };
  for (const b of s.balls) {
    if (b.mode !== 'free') continue;
    if (b.vy > 60 && b.y > 545 && b.y < 660) {
      if (b.x > 470 && b.x < 625) input.left = true;
      if (b.x > 620 && b.x < 775) input.right = true;
    }
  }
  return input;
}

export function stageShot(world, shot) {
  const s = world.state;
  if (shot === 'title') {
    // Attract mode runs itself behind the title overlay.
    run(world, 2.5);
    return;
  }
  world.startGame();
  if (shot === 'play') {
    // Mid-ball: two COMET letters lit, ball ricocheting in the bumpers.
    world._test.lightComet(2);
    world._test.setScore(18450);
    world._test.placeBall(0, 622, 300, 180, -520);
    run(world, 1.1, autoFlip);
    world._test.placeBall(0, 560, 250, 320, -140);
    run(world, 0.55, autoFlip);
    s.messageT = 0; // the launch banner has done its job by mid-ball
    return;
  }
  if (shot === 'multiball') {
    world._test.lightComet(4);
    world._test.setScore(47200);
    world._test.setMultiplier(3);
    world._test.placeBall(0, 640, 420, -160, -300);
    world._test.startMultiball();
    run(world, 1.4, autoFlip);
    return;
  }
  if (shot === 'end') {
    world._test.finishGame(86400);
    run(world, 0.4);
  }
}
