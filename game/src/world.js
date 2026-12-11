// The Comet Carousel simulation: ball physics, flippers, the plunger, pop
// bumpers, slingshots, COMET rollover lanes, the Aurora Ramp, a saucer, a
// drop-target bank, orbits, ball save, nudge/tilt and Comet Shower
// multiball. Fixed 1/60 s steps with 4 physics substeps, fully seeded, so
// the same seed and inputs always play the same game.

import {
  BALL, BUMPERS, DROP_TARGETS, FLIPPER, GAME, LANES, LANE_GATE, LANE_Y,
  PLUNGER, POSTS, RAMP, SAUCER, SCORE, SUBSTEPS, TABLE, WALLS,
} from './config.js';
import { createRandom } from './random.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);

function closestOnSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1; const dy = y2 - y1;
  const len2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / len2, 0, 1);
  return { x: x1 + dx * t, y: y1 + dy * t, t };
}

function newBall(x, y, vx, vy) {
  return {
    x, y, vx, vy, r: BALL.r, mode: 'free', // free | plunger | ramp | saucer
    rampT: 0, saucerT: 0, laneCd: 0, orbitCd: 0, trail: [],
  };
}

export function createWorld(seed = 1) {
  const rng = createRandom(seed);
  const s = {
    screen: 'title', // title | play | paused | over
    time: 0,
    score: 0, best: 0, ballNumber: 1, ballsLeft: GAME.ballsPerGame,
    multiplier: 1, comet: [false, false, false, false, false], cometCount: 0,
    skillLane: rng.int(0, 4), skillAvailable: false,
    drops: DROP_TARGETS.map(() => true), bankResetT: 0,
    balls: [], plungerCharge: 0, plungerHeld: false,
    ballSaveT: 0, ballSaveUsed: false, multiballT: 0, jackpotLit: false, extraBallGiven: false,
    tilt: false, nudges: [], flipperDead: false,
    leftAngle: FLIPPER.rest, rightAngle: FLIPPER.rest,
    leftVel: 0, rightVel: 0, leftHeld: false, rightHeld: false,
    bumpersFlash: BUMPERS.map(() => 0), slingFlash: [0, 0],
    laneFlash: LANES.map(() => 0), rampFlash: 0, saucerFlash: 0,
    spinner: 0, spinnerV: 0,
    particles: [], popups: [], ticker: [],
    stats: { bumpers: 0, ramps: 0, orbits: 0, comets: 0, jackpots: 0, drains: 0, bestBall: 0 },
    ballScore: 0, bonus: 0, message: '', messageT: 0,
    events: [], demo: false, demoT: 0, endRank: '',
  };

  function say(text, seconds = 2.2) { s.message = text; s.messageT = seconds; }
  function tick(text) {
    s.ticker.unshift(text);
    if (s.ticker.length > 5) s.ticker.pop();
  }
  function popup(x, y, text, colour = '#ffd166') {
    s.popups.push({ x, y, text, colour, t: 0, life: 1.1 });
  }
  function burst(x, y, colour, n = 10, speed = 160) {
    for (let i = 0; i < n; i += 1) {
      const a = rng.next() * Math.PI * 2;
      const v = speed * (0.35 + rng.next() * 0.65);
      s.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
        t: 0, life: 0.4 + rng.next() * 0.5, colour, r: 2 + rng.next() * 2.5,
      });
    }
  }
  function award(points, x, y, label) {
    const gained = points * s.multiplier;
    s.score += gained; s.ballScore += gained;
    if (x !== undefined) popup(x, y, `+${gained.toLocaleString('en-US')}`);
    if (label) tick(label);
    if (!s.extraBallGiven && s.score >= GAME.extraBallAt) {
      s.extraBallGiven = true; s.ballsLeft += 1;
      say('EXTRA BALL!', 2.6); s.events.push('extraball'); tick('Extra ball at 100,000');
    }
    return gained;
  }

  function serveBall() {
    s.balls = [newBall(TABLE.plungerX, TABLE.plungerY, 0, 0)];
    s.balls[0].mode = 'plunger';
    s.plungerCharge = 0; s.skillAvailable = true;
    s.skillLane = rng.int(0, 4);
    s.ballSaveT = 0; s.ballScore = 0; s.tilt = false; s.flipperDead = false; s.nudges = [];
    say(`BALL ${s.ballNumber} — HOLD SPACE, RELEASE TO LAUNCH`, 3);
  }

  function startGame() {
    s.score = 0; s.ballNumber = 1; s.ballsLeft = GAME.ballsPerGame;
    s.multiplier = 1; s.comet = [false, false, false, false, false]; s.cometCount = 0;
    s.drops = DROP_TARGETS.map(() => true);
    s.extraBallGiven = false; s.multiballT = 0; s.jackpotLit = false; s.ballSaveUsed = false;
    s.stats = { bumpers: 0, ramps: 0, orbits: 0, comets: 0, jackpots: 0, drains: 0, bestBall: 0 };
    s.ticker = []; s.popups = []; s.particles = [];
    s.screen = 'play'; s.demo = false;
    serveBall();
    tick('New game — light C-O-M-E-T');
  }

  function endBall() {
    const lights = s.comet.filter(Boolean).length + s.drops.filter((d) => !d).length;
    s.bonus = lights * SCORE.bonusPerLight * s.multiplier;
    s.score += s.bonus;
    s.stats.bestBall = Math.max(s.stats.bestBall, s.ballScore + s.bonus);
    s.events.push('drain');
    if (s.ballsLeft > 1) {
      s.ballsLeft -= 1; s.ballNumber += 1;
      tick(`Bonus +${s.bonus.toLocaleString('en-US')} — ball ${s.ballNumber} up`);
      s.multiplier = 1; s.ballSaveUsed = false;
      serveBall();
    } else {
      s.screen = 'over';
      s.best = Math.max(s.best, s.score);
      s.endRank = s.score >= 200000 ? 'SUPERNOVA' : s.score >= 100000 ? 'AURORA LEGEND'
        : s.score >= 50000 ? 'ORBIT ACE' : s.score >= 25000 ? 'COMET CHASER' : 'STARGAZER';
      s.events.push('gameover');
    }
  }

  function drainBall(ball) {
    s.balls = s.balls.filter((b) => b !== ball);
    if (s.screen === 'title') return; // attract mode just respawns
    s.stats.drains += 1;
    burst(ball.x, Math.min(ball.y, 680), '#ff5d5d', 12, 120);
    if (s.ballSaveT > 0 && !s.ballSaveUsed && s.balls.length === 0) {
      s.ballSaveUsed = true; s.ballSaveT = 0;
      s.events.push('ballsave');
      say('BALL SAVED!', 2);
      tick('Ball save — back to the plunger');
      serveBall();
      return;
    }
    if (s.balls.length === 0) endBall();
    else tick(`${s.balls.length} ball${s.balls.length > 1 ? 's' : ''} still in play`);
  }

  function startMultiball() {
    s.multiballT = GAME.multiballSeconds;
    s.jackpotLit = true;
    s.balls.push(newBall(SAUCER.x, SAUCER.y, -260, -420));
    s.balls.push(newBall(SAUCER.x, SAUCER.y, 280, -380));
    say('COMET SHOWER — MULTIBALL!', 3.2);
    s.events.push('multiball');
    burst(SAUCER.x, SAUCER.y, '#ff6ec7', 30, 260);
  }

  function completeComet() {
    s.cometCount += 1; s.stats.comets += 1;
    award(SCORE.cometComplete, 622, 140, 'C-O-M-E-T complete!');
    s.multiplier = Math.min(GAME.maxMultiplier, s.multiplier + 1);
    s.comet = [false, false, false, false, false];
    s.events.push('comet');
    burst(622, 110, '#ffd166', 24, 220);
    if (s.cometCount >= GAME.cometForMultiball && s.multiballT <= 0) {
      s.cometCount = 0;
      startMultiball();
    } else {
      say(`COMET LIT — MULTIPLIER x${s.multiplier}`, 2.4);
    }
  }

  // --- collision helpers -------------------------------------------------
  function collideSegment(ball, x1, y1, x2, y2, restitution = BALL.restitution, kick = 0) {
    const c = closestOnSegment(ball.x, ball.y, x1, y1, x2, y2);
    const dx = ball.x - c.x; const dy = ball.y - c.y;
    const d2 = dx * dx + dy * dy;
    if (d2 >= ball.r * ball.r || d2 === 0) return false;
    const d = Math.sqrt(d2);
    const nx = dx / d; const ny = dy / d;
    ball.x = c.x + nx * ball.r; ball.y = c.y + ny * ball.r;
    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) {
      ball.vx -= (1 + restitution) * vn * nx;
      ball.vy -= (1 + restitution) * vn * ny;
    }
    if (kick > 0) { ball.vx += nx * kick; ball.vy += ny * kick; }
    return true;
  }

  function collideCircle(ball, cx, cy, cr, restitution = 0.55, kick = 0) {
    const dx = ball.x - cx; const dy = ball.y - cy;
    const rr = ball.r + cr;
    const d2 = dx * dx + dy * dy;
    if (d2 >= rr * rr || d2 === 0) return false;
    const d = Math.sqrt(d2);
    const nx = dx / d; const ny = dy / d;
    ball.x = cx + nx * rr; ball.y = cy + ny * rr;
    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) {
      ball.vx -= (1 + restitution) * vn * nx;
      ball.vy -= (1 + restitution) * vn * ny;
    }
    if (kick > 0) { ball.vx += nx * kick; ball.vy += ny * kick; }
    return true;
  }

  function flipperTip(pivot, angle, side) {
    return { x: pivot.x + side * FLIPPER.len * Math.cos(angle), y: pivot.y + FLIPPER.len * Math.sin(angle) };
  }

  function collideFlipper(ball, pivot, angle, angularVel, side) {
    const tip = flipperTip(pivot, angle, side);
    const c = closestOnSegment(ball.x, ball.y, pivot.x, pivot.y, tip.x, tip.y);
    const dx = ball.x - c.x; const dy = ball.y - c.y;
    const rr = ball.r + FLIPPER.r;
    const d2 = dx * dx + dy * dy;
    if (d2 >= rr * rr || d2 === 0) return;
    const d = Math.sqrt(d2);
    const nx = dx / d; const ny = dy / d;
    ball.x = c.x + nx * rr; ball.y = c.y + ny * rr;
    // Surface velocity of the flipper at the contact point (omega x r).
    const rx = c.x - pivot.x; const ry = c.y - pivot.y;
    const svx = -angularVel * side * ry * FLIPPER.power;
    const svy = angularVel * side * rx * FLIPPER.power;
    // An active flip (omega < 0 lifts both flippers) launches the ball:
    // shots from near the tip fly faster and wider than shots off the base,
    // which is what makes flipper timing aim the ball.
    if (angularVel < -4 && ny < -0.15) {
      const along = clamp(c.t, 0, 1);
      const power = 0.55 + 0.8 * along;
      ball.vy = -(640 * power + 260);
      ball.vx = ball.vx * 0.2 + side * (120 + 300 * along) + svx * 0.25;
      s.events.push('flipperHit');
      return;
    }
    const rvx = ball.vx - svx; const rvy = ball.vy - svy;
    const vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      ball.vx = rvx - 1.45 * vn * nx + svx;
      ball.vy = rvy - 1.45 * vn * ny + svy;
    }
  }

  function rampPoint(t) {
    const pts = RAMP.path;
    const total = pts.length - 1;
    const f = clamp(t, 0, 1) * total;
    const i = Math.min(total - 1, Math.floor(f));
    const u = f - i;
    return {
      x: pts[i].x + (pts[i + 1].x - pts[i].x) * u,
      y: pts[i].y + (pts[i + 1].y - pts[i].y) * u,
    };
  }
  let rampLength = 0;
  for (let i = 0; i + 1 < RAMP.path.length; i += 1) {
    rampLength += Math.hypot(RAMP.path[i + 1].x - RAMP.path[i].x, RAMP.path[i + 1].y - RAMP.path[i].y);
  }

  function stepBall(ball, dt) {
    if (ball.mode === 'plunger') {
      ball.x = TABLE.plungerX; ball.y = TABLE.plungerY; ball.vx = 0; ball.vy = 0;
      return;
    }
    if (ball.mode === 'saucer') {
      ball.saucerT -= dt;
      ball.x = SAUCER.x; ball.y = SAUCER.y; ball.vx = 0; ball.vy = 0;
      if (ball.saucerT <= 0) {
        ball.mode = 'free';
        ball.vx = -380 + rng.range(-60, 60); ball.vy = -480;
        ball.saucerCd = 1.2; // cannot be recaptured on the way out
        s.events.push('saucerEject');
      }
      return;
    }
    if (ball.mode === 'ramp') {
      ball.rampT += (RAMP.speed * dt) / rampLength;
      const p = rampPoint(ball.rampT);
      ball.x = p.x; ball.y = p.y;
      if (ball.rampT >= 1) {
        ball.mode = 'free';
        ball.vx = RAMP.exitV.x; ball.vy = RAMP.exitV.y;
      }
      return;
    }

    ball.vy += BALL.gravity * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.laneCd = Math.max(0, ball.laneCd - dt);
    ball.orbitCd = Math.max(0, ball.orbitCd - dt);

    for (const w of WALLS) collideSegment(ball, w[0], w[1], w[2], w[3]);
    if (ball.vy > 0) collideSegment(ball, LANE_GATE[0], LANE_GATE[1], LANE_GATE[2], LANE_GATE[3]);
    ball.hitCd = Math.max(0, (ball.hitCd || 0) - dt);
    for (const p of POSTS) {
      if (collideCircle(ball, p.x, p.y, p.r, 0.6) && ball.hitCd <= 0) {
        ball.hitCd = 0.12;
        award(SCORE.post);
      }
    }
    BUMPERS.forEach((b, i) => {
      if (collideCircle(ball, b.x, b.y, b.r, 0.5, 330 * rng.range(0.92, 1.08)) && ball.hitCd <= 0) {
        ball.hitCd = 0.12;
        ball.vx += rng.range(-35, 35); // seeded jitter: no two seeds play alike
        s.bumpersFlash[i] = 0.25; s.stats.bumpers += 1;
        award(SCORE.bumper, b.x, b.y - 34);
        burst(b.x, b.y, b.hue, 8, 150);
        s.events.push('bumper');
      }
    });
    // Slingshots: the two angled faces above the flippers kick the ball away.
    if (collideSegment(ball, 472, 488, 540, 533, 0.4, 300)) {
      s.slingFlash[0] = 0.2; award(SCORE.sling, 500, 493); s.events.push('sling');
    }
    if (collideSegment(ball, 772, 488, 704, 533, 0.4, 300)) {
      s.slingFlash[1] = 0.2; award(SCORE.sling, 744, 493); s.events.push('sling');
    }
    collideFlipper(ball, FLIPPER.leftPivot, s.leftAngle, s.leftVel, 1);
    collideFlipper(ball, FLIPPER.rightPivot, s.rightAngle, s.rightVel, -1);

    // Drop targets on the right wall.
    DROP_TARGETS.forEach((t, i) => {
      if (!s.drops[i]) return;
      if (collideSegment(ball, t.x, t.y - 16, t.x, t.y + 16, 0.5, 120)) {
        s.drops[i] = false;
        award(SCORE.dropTarget, t.x - 30, t.y, `Orbit gate ${i + 1} down`);
        burst(t.x, t.y, '#6ecbff', 10, 140);
        s.events.push('drop');
        if (s.drops.every((d) => !d)) {
          award(SCORE.bankComplete, 800, 330, 'Gate bank complete!');
          s.multiplier = Math.min(GAME.maxMultiplier, s.multiplier + 1);
          s.bankResetT = 3;
          say(`GATES DOWN — MULTIPLIER x${s.multiplier}`, 2.2);
        }
      }
    });

    // COMET rollover lanes.
    if (ball.laneCd <= 0 && Math.abs(ball.y - LANE_Y) < 16) {
      LANES.forEach((lane, i) => {
        if (Math.abs(ball.x - lane.x) < 30) {
          ball.laneCd = 0.6;
          s.laneFlash[i] = 0.3;
          if (s.skillAvailable && i === s.skillLane) {
            s.skillAvailable = false;
            award(SCORE.skillShot, lane.x, 150, 'Skill shot!');
            say('SKILL SHOT!', 2);
            s.events.push('skill');
          }
          if (!s.comet[i]) {
            s.comet[i] = true;
            award(SCORE.rollover, lane.x, 150, `${lane.letter} lit`);
            s.events.push('lane');
            if (s.comet.every(Boolean)) completeComet();
          } else {
            award(SCORE.rollover, lane.x, 150);
          }
        }
      });
    }

    // Orbits: a fast pass along the top arc on either side.
    if (ball.orbitCd <= 0 && ball.y < 170) {
      const speed = Math.hypot(ball.vx, ball.vy);
      if (speed > 380 && (ball.x < 440 || ball.x > 820)) {
        ball.orbitCd = 1.2; s.stats.orbits += 1;
        award(SCORE.orbit, ball.x, 190, 'Full orbit!');
        s.spinnerV = 14;
        s.events.push('orbit');
      }
    }
    s.spinnerCd = Math.max(0, (s.spinnerCd || 0) - dt);
    if (s.spinnerV > 0.5 && ball.y < 200 && ball.x < 470 && s.spinnerCd <= 0) {
      s.spinnerCd = 0.12; // one tick per spinner blade pass, not per substep
      award(SCORE.spinner);
    }

    // Aurora Ramp entry.
    if (dist2(ball.x, ball.y, RAMP.mouth.x, RAMP.mouth.y) < RAMP.mouth.r * RAMP.mouth.r
      && ball.vx < -120 && ball.vy < 160) {
      ball.mode = 'ramp'; ball.rampT = 0;
      s.stats.ramps += 1; s.rampFlash = 0.6;
      if (s.jackpotLit) {
        s.stats.jackpots += 1;
        award(SCORE.jackpot, 622, 220, 'JACKPOT!');
        say('JACKPOT!', 2.4);
        s.events.push('jackpot');
        burst(622, 180, '#ffd166', 36, 300);
        if (s.multiballT <= 0) s.jackpotLit = false;
      } else {
        award(SCORE.ramp, 430, 300, 'Aurora Ramp!');
        s.events.push('ramp');
      }
      return;
    }

    // Saucer capture.
    ball.saucerCd = Math.max(0, (ball.saucerCd || 0) - dt);
    const saucerSpeed = Math.hypot(ball.vx, ball.vy);
    if (ball.saucerCd <= 0 && dist2(ball.x, ball.y, SAUCER.x, SAUCER.y) < 15 * 15 && saucerSpeed < 650) {
      ball.mode = 'saucer'; ball.saucerT = SAUCER.holdSeconds;
      s.saucerFlash = 0.5;
      award(SCORE.saucer, SAUCER.x, SAUCER.y - 30, 'Comet saucer!');
      s.events.push('saucer');
      burst(SAUCER.x, SAUCER.y, '#7bf1a8', 14, 170);
      return;
    }

    // Inlane / outlane sensors near the bottom guides.
    if (ball.y > 560 && ball.y < 600) {
      if (ball.x > 424 && ball.x < 470 && ball.laneCd <= 0) { ball.laneCd = 0.8; award(SCORE.inlane, 447, 545, 'Inlane'); }
      if (ball.x > 774 && ball.x < 820 && ball.laneCd <= 0) { ball.laneCd = 0.8; award(SCORE.inlane, 797, 545, 'Inlane'); }
      if (ball.x < 420 && ball.laneCd <= 0) { ball.laneCd = 0.8; award(SCORE.outlane, 400, 545, 'Outlane'); }
      if (ball.x > 824 && ball.x < 860 && ball.laneCd <= 0) { ball.laneCd = 0.8; award(SCORE.outlane, 842, 545, 'Outlane'); }
    }

    const sp = Math.hypot(ball.vx, ball.vy);
    if (sp > BALL.maxSpeed) { ball.vx *= BALL.maxSpeed / sp; ball.vy *= BALL.maxSpeed / sp; }

    // Anti-stuck: a ball that settles somewhere it cannot rest (not in a
    // flipper cradle near the bottom) gets a gentle table-shake loose.
    if (sp < 18 && ball.y < 600) {
      ball.stuckT = (ball.stuckT || 0) + dt;
      if (ball.stuckT > 2.2) {
        ball.stuckT = 0;
        ball.vx += ball.x < 622 ? 130 : -130;
        ball.vy += 90;
      }
    } else {
      ball.stuckT = 0;
    }

    if (ball.y > TABLE.drainY) drainBall(ball);
  }

  function updateFlippers(dt, input) {
    const move = (angle, held, side) => {
      const target = held && !s.flipperDead ? FLIPPER.active : FLIPPER.rest;
      const delta = clamp(target - angle, -FLIPPER.speed * dt, FLIPPER.speed * dt);
      return { angle: angle + delta, vel: dt > 0 ? delta / dt : 0, side };
    };
    const l = move(s.leftAngle, input.left, 1);
    const r = move(s.rightAngle, input.right, -1);
    if (input.left && !s.leftHeld && !s.flipperDead) s.events.push('flipper');
    if (input.right && !s.rightHeld && !s.flipperDead) s.events.push('flipper');
    s.leftAngle = l.angle; s.leftVel = l.vel;
    s.rightAngle = r.angle; s.rightVel = r.vel;
    s.leftHeld = input.left; s.rightHeld = input.right;
  }

  function aiInput() {
    // Attract/demo flipper brain: flip when a ball is falling into a
    // flipper's reach, launch when a ball waits on the plunger.
    const input = {
      left: false, right: false, plunger: false, plungerReleased: false,
      confirm: false, pause: false, nudge: false, mute: false, restart: false,
    };
    for (const b of s.balls) {
      if (b.mode === 'plunger') {
        s.demoT += 1 / 60;
        input.plunger = s.demoT < 0.75;
        input.plungerReleased = s.demoT >= 0.75 && s.demoT < 0.8;
        if (s.demoT >= 0.8) s.demoT = 0;
      }
      if (b.mode !== 'free') continue;
      if (b.vy > 60 && b.y > 545 && b.y < 660) {
        if (b.x > 470 && b.x < 625) input.left = true;
        if (b.x > 620 && b.x < 775) input.right = true;
      }
    }
    return input;
  }

  function step(dt, rawInput) {
    s.events = [];
    s.time += dt;
    s.messageT = Math.max(0, s.messageT - dt);
    s.bumpersFlash = s.bumpersFlash.map((v) => Math.max(0, v - dt));
    s.slingFlash = s.slingFlash.map((v) => Math.max(0, v - dt));
    s.laneFlash = s.laneFlash.map((v) => Math.max(0, v - dt));
    s.rampFlash = Math.max(0, s.rampFlash - dt);
    s.saucerFlash = Math.max(0, s.saucerFlash - dt);
    s.spinnerV = Math.max(0, s.spinnerV - dt * 6);
    s.spinner += s.spinnerV * dt;
    for (const p of s.particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; }
    s.particles = s.particles.filter((p) => p.t < p.life);
    for (const p of s.popups) { p.t += dt; p.y -= 42 * dt; }
    s.popups = s.popups.filter((p) => p.t < p.life);

    const input = s.demo ? aiInput() : rawInput;

    if (s.screen === 'title') {
      if (rawInput.confirm) { startGame(); return; }
      // Attract mode: a demo ball plays itself behind the title.
      if (s.balls.length === 0) {
        s.balls = [newBall(622, 260, 240, -120)];
        s.demo = true;
      }
      updateFlippers(dt, input);
      for (let i = 0; i < SUBSTEPS; i += 1) {
        for (const b of [...s.balls]) stepBall(b, dt / SUBSTEPS);
      }
      if (s.balls.length === 0) s.balls = [newBall(622, 260, -220, -80)];
      s.score = 0; s.ballScore = 0;
      return;
    }
    if (s.screen === 'over') {
      if (rawInput.confirm || rawInput.restart) startGame();
      return;
    }
    if (rawInput.pause) {
      s.screen = s.screen === 'paused' ? 'play' : 'paused';
      s.events.push('pause');
    }
    if (s.screen === 'paused') return;
    if (rawInput.restart) { startGame(); return; }

    // Plunger charge and launch.
    const waiting = s.balls.find((b) => b.mode === 'plunger');
    if (waiting) {
      if (input.plunger) {
        s.plungerCharge = clamp(s.plungerCharge + dt / PLUNGER.chargeSeconds, 0, 1);
        s.plungerHeld = true;
      } else if (s.plungerHeld || input.plungerReleased) {
        const v = PLUNGER.minV + (PLUNGER.maxV - PLUNGER.minV) * s.plungerCharge;
        waiting.mode = 'free';
        waiting.vx = 0; waiting.vy = -v;
        if (!s.ballSaveUsed) s.ballSaveT = GAME.ballSaveSeconds;
        s.plungerHeld = false; s.plungerCharge = 0;
        s.events.push('launch');
        tick('Ball launched');
      }
    }

    if (input.nudge && !s.tilt) {
      const now = s.time;
      s.nudges = s.nudges.filter((t) => now - t < GAME.tiltWindow);
      s.nudges.push(now);
      for (const b of s.balls) if (b.mode === 'free') b.vx += (rng.next() < 0.5 ? -1 : 1) * 90;
      s.events.push('nudge');
      if (s.nudges.length >= GAME.tiltLimit) {
        s.tilt = true; s.flipperDead = true;
        say('TILT!', 2.4); s.events.push('tilt');
        tick('TILT — flippers dead');
      } else {
        say(`NUDGE — WARNING ${s.nudges.length}/${GAME.tiltLimit}`, 1.2);
      }
    }

    s.ballSaveT = Math.max(0, s.ballSaveT - dt);
    if (s.multiballT > 0) {
      s.multiballT -= dt;
      if (s.multiballT <= 0 && s.balls.length <= 1) s.jackpotLit = false;
    }
    if (s.bankResetT > 0) {
      s.bankResetT -= dt;
      if (s.bankResetT <= 0) s.drops = DROP_TARGETS.map(() => true);
    }

    updateFlippers(dt, input);
    for (let i = 0; i < SUBSTEPS; i += 1) {
      for (const b of [...s.balls]) stepBall(b, dt / SUBSTEPS);
    }
    for (const b of s.balls) {
      b.trail.unshift({ x: b.x, y: b.y });
      if (b.trail.length > 9) b.trail.pop();
    }
    // A weak launch that falls back into the lane returns to the plunger.
    for (const b of s.balls) {
      if (b.mode === 'free' && b.x > TABLE.laneDividerX + 6 && b.y > 620 && Math.abs(b.vy) < 60) {
        b.mode = 'plunger'; b.x = TABLE.plungerX; b.y = TABLE.plungerY; b.vx = 0; b.vy = 0;
        s.skillAvailable = true;
      }
    }
  }

  return {
    state: s,
    step,
    startGame,
    // Staging hooks for deterministic screenshot scenes (shots.js).
    _test: {
      setScreen(screen) { s.screen = screen; },
      serveBall,
      placeBall(i, x, y, vx, vy) {
        while (s.balls.length <= i) s.balls.push(newBall(x, y, vx, vy));
        const b = s.balls[i];
        b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.mode = 'free';
        return b;
      },
      setScore(v) { s.score = v; },
      lightComet(n) { for (let i = 0; i < n; i += 1) s.comet[i] = true; },
      setMultiplier(v) { s.multiplier = v; },
      startMultiball,
      finishGame(score) {
        s.score = score; s.ballsLeft = 1; s.balls = [];
        s.stats = { bumpers: 38, ramps: 6, orbits: 9, comets: 2, jackpots: 1, drains: 3, bestBall: Math.round(score * 0.42) };
        s.message = ''; s.messageT = 0;
        endBall();
      },
    },
  };
}
