// Comet Carousel — every tuning number, table coordinate and colour in one
// place. The logical field is 1280x720: a portrait pinball table in the
// middle (x 360..920) with a score panel on the left and a mission panel on
// the right, so a screenshot reads like a real machine's backglass.

export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const SUBSTEPS = 4;

export const TABLE = {
  left: 360, right: 920, top: 24, bottom: 696,
  wallL: 374, wallR: 906,          // inner faces of the outer walls
  laneDividerX: 868,               // shooter-lane divider
  plungerX: 887, plungerY: 646,    // where a fresh ball rests
  drainY: 688,
};

export const BALL = { r: 11, gravity: 920, maxSpeed: 1450, restitution: 0.42 };

export const FLIPPER = {
  len: 80, r: 9,
  leftPivot: { x: 532, y: 638 }, rightPivot: { x: 712, y: 638 },
  rest: 0.56,        // radians below horizontal at rest
  active: -0.52,     // radians above horizontal when flipped
  speed: 24,         // rad/s toward the target angle
  power: 1.0,
};

export const PLUNGER = { minV: 620, maxV: 1240, chargeSeconds: 1.15 };

export const SCORE = {
  bumper: 100, sling: 50, post: 10, rollover: 250, cometComplete: 2000,
  orbit: 750, ramp: 1000, jackpot: 5000, dropTarget: 500, bankComplete: 1500,
  saucer: 1500, inlane: 100, outlane: 250, skillShot: 1000, spinner: 25,
  bonusPerLight: 100,
};

export const GAME = {
  ballsPerGame: 3, ballSaveSeconds: 8, extraBallAt: 100000,
  cometForMultiball: 2, multiballSeconds: 30, tiltLimit: 3, tiltWindow: 4,
  maxMultiplier: 5,
};

// Pop bumpers: three star cores in a triangle under the rollover lanes.
export const BUMPERS = [
  { x: 522, y: 216, r: 27, hue: '#ffd166' },
  { x: 622, y: 172, r: 27, hue: '#7bf1a8' },
  { x: 722, y: 216, r: 27, hue: '#6ecbff' },
];

// COMET rollover lanes across the top, left to right.
export const LANES = [
  { letter: 'C', x: 462 }, { letter: 'O', x: 542 }, { letter: 'M', x: 622 },
  { letter: 'E', x: 702 }, { letter: 'T', x: 782 },
];
export const LANE_Y = 104;

// Drop-target bank on the right wall ("orbit gates").
export const DROP_TARGETS = [
  { x: 856, y: 296 }, { x: 856, y: 338 }, { x: 856, y: 380 },
];

export const SAUCER = { x: 622, y: 308, r: 17, holdSeconds: 0.85 };

// The Aurora Ramp: enter at the mouth on the left, ride the wireform across
// the top, drop into the right inlane. Path points the ball follows.
export const RAMP = {
  mouth: { x: 415, y: 325, r: 24 },
  path: [
    { x: 412, y: 330 }, { x: 404, y: 258 }, { x: 420, y: 182 },
    { x: 478, y: 128 }, { x: 580, y: 104 }, { x: 690, y: 104 },
    { x: 786, y: 140 }, { x: 832, y: 214 }, { x: 842, y: 300 },
    { x: 838, y: 392 }, { x: 826, y: 468 },
  ],
  speed: 760,
  exitV: { x: -60, y: 240 },
};

// Static wall segments [x1,y1,x2,y2] the ball bounces off. The top arc is a
// polyline; the shooter lane is open at the top so a launched ball curves
// into the orbit and down through the rollover lanes.
function arcPoints(cx, cy, r, a0, a1, n) {
  const pts = [];
  for (let i = 0; i <= n; i += 1) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}
const arc = arcPoints(640, 354, 318, Math.PI + 0.578, 2 * Math.PI - 0.578, 16);
export const WALLS = [];
for (let i = 0; i + 1 < arc.length; i += 1) WALLS.push([...arc[i], ...arc[i + 1]]);
WALLS.push(
  [374, 180, 374, 470],              // left wall
  [906, 180, 906, 664],              // shooter lane outer wall
  [868, 240, 868, 664],              // shooter lane divider
  [868, 664, 906, 664],              // plunger floor
  [374, 468, 398, 536],              // left outer guide (outlane floor)
  [438, 585, 500, 628],              // left inlane guide to the flipper
  [868, 468, 846, 536],              // right outer guide
  [806, 585, 744, 628],              // right inlane guide
  // inlane/outlane dividers (posts are circles, added in world.js)
  [426, 498, 426, 540],              // left outlane divider
  [818, 498, 818, 540],              // right outlane divider
  // slingshot triangles above the flippers; their vertical edges leave a
  // ball-width inlane channel between divider and sling
  [472, 488, 540, 533], [540, 533, 472, 563], [472, 563, 472, 488],
  [772, 488, 704, 533], [704, 533, 772, 563], [772, 563, 772, 488],
  // rollover lane dividers
  [502, 74, 502, 122], [582, 64, 582, 116], [662, 64, 662, 116], [742, 74, 742, 122],
  // ramp mouth post (below the mouth, so a shot can enter above it)
  [440, 345, 440, 385],
);
// One-way gate at the top of the shooter lane: solid only to a ball falling
// back down (vy > 0), so a launched ball passes up and out freely.
export const LANE_GATE = [868, 240, 894, 212];

export const POSTS = [
  { x: 426, y: 496, r: 7 }, { x: 818, y: 496, r: 7 },
  { x: 470, y: 430, r: 7 }, { x: 774, y: 430, r: 7 },
  { x: 622, y: 392, r: 7 },
  { x: 502, y: 130, r: 5 }, { x: 582, y: 124, r: 5 },
  { x: 662, y: 124, r: 5 }, { x: 742, y: 130, r: 5 },
];

export const PALETTE = {
  bg: '#070b1d', panel: '#0d1430', panelEdge: '#2b3a7a',
  table: '#101a3f', tableEdge: '#3d5bff', rail: '#9db4ff',
  ink: '#eef2ff', muted: '#93a4d8', amber: '#ffb340', amberDim: '#7a5210',
  pink: '#ff6ec7', mint: '#7bf1a8', cyan: '#6ecbff', gold: '#ffd166',
  danger: '#ff5d5d',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const BEST_KEY = 'comet-carousel.best';
