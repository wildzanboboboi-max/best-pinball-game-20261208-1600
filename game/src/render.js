// All drawing for Comet Carousel: the aurora table with its wireform ramp,
// star bumpers and comet ball, a dot-matrix style score panel on the left,
// and a mission panel on the right. Pure canvas 2D, no images or fonts to
// load, so the game plays offline from its own files.

import {
  BUMPERS, DROP_TARGETS, FIELD, FLIPPER, FONT, GAME, LANES, LANE_Y,
  PALETTE, POSTS, RAMP, SAUCER, TABLE, WALLS,
} from './config.js';

const P = PALETTE;
const fmt = (n) => n.toLocaleString('en-US');

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function star(ctx, x, y, r, points = 5) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const px = x + Math.cos(a) * rad; const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1; let ox = 0; let oy = 0;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    ox = (canvas.width - FIELD.width * scale) / 2;
    oy = (canvas.height - FIELD.height * scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function backdrop(s) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, '#0a1130'); g.addColorStop(0.55, '#0d1740'); g.addColorStop(1, '#070b1d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Aurora ribbons drifting behind the panels.
    for (let band = 0; band < 3; band += 1) {
      ctx.beginPath();
      const baseY = 60 + band * 46;
      const hue = ['rgba(123,241,168,0.10)', 'rgba(110,203,255,0.09)', 'rgba(255,110,199,0.07)'][band];
      ctx.fillStyle = hue;
      for (let x = 0; x <= FIELD.width; x += 32) {
        const y = baseY + Math.sin(x / 150 + s.time * 0.35 + band * 1.7) * 22;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.lineTo(FIELD.width, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
    }
    // Stars (fixed pattern, twinkle by time).
    ctx.fillStyle = '#cfe0ff';
    for (let i = 0; i < 90; i += 1) {
      const x = ((i * 173) % FIELD.width) + ((i * 37) % 23);
      const y = ((i * 211) % 300) + 8;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(s.time * 0.8 + i));
      ctx.globalAlpha = tw * 0.7;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  function panel(x, y, w, h, title) {
    roundRect(ctx, x, y, w, h, 14);
    ctx.fillStyle = P.panel; ctx.fill();
    ctx.strokeStyle = P.panelEdge; ctx.lineWidth = 2; ctx.stroke();
    if (title) {
      ctx.fillStyle = P.muted;
      ctx.font = `700 13px ${FONT}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillText(title, x + 16, y + 12);
    }
  }

  function leftPanel(s) {
    panel(18, 24, 324, 672, 'COMET CAROUSEL');
    ctx.fillStyle = P.gold;
    ctx.font = `900 30px ${FONT}`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText('COMET', 34, 48);
    ctx.fillStyle = P.cyan;
    ctx.fillText('CAROUSEL', 34, 82);
    ctx.fillStyle = P.muted;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText('Aurora pinball · ride the comet', 34, 118);

    // Dot-matrix score display.
    roundRect(ctx, 34, 146, 292, 92, 10);
    ctx.fillStyle = '#170d02'; ctx.fill();
    ctx.strokeStyle = P.amberDim; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = P.amber;
    ctx.font = '700 44px "Courier New", monospace';
    ctx.textAlign = 'right';
    ctx.shadowColor = P.amber; ctx.shadowBlur = 12;
    ctx.fillText(fmt(s.score), 312, 158);
    ctx.shadowBlur = 0;
    ctx.font = '700 14px "Courier New", monospace';
    ctx.fillStyle = '#c98a2e';
    ctx.fillText(`BALL ${Math.min(s.ballNumber, 9)}   x${s.multiplier}`, 312, 208);

    ctx.textAlign = 'left';
    ctx.fillStyle = P.ink;
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText(`Best  ${fmt(Math.max(s.best, s.score))}`, 34, 254);
    ctx.fillText(`Balls left  ${'●'.repeat(Math.max(0, s.ballsLeft))}${'○'.repeat(Math.max(0, GAME.ballsPerGame - s.ballsLeft))}`, 34, 278);
    if (s.ballSaveT > 0) {
      ctx.fillStyle = P.mint;
      ctx.fillText(`Ball save ${s.ballSaveT.toFixed(0)}s`, 34, 302);
    }
    if (s.multiballT > 0) {
      ctx.fillStyle = P.pink;
      ctx.fillText(`COMET SHOWER ${s.multiballT.toFixed(0)}s`, 34, 326);
    }

    // COMET letters.
    ctx.fillStyle = P.muted;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('LIGHT THE COMET', 34, 356);
    LANES.forEach((lane, i) => {
      const x = 34 + i * 58; const y = 380;
      const lit = s.comet[i];
      const isSkill = s.skillAvailable && s.skillLane === i;
      roundRect(ctx, x, y, 48, 48, 9);
      ctx.fillStyle = lit ? P.gold : '#141d45'; ctx.fill();
      ctx.strokeStyle = isSkill ? P.mint : lit ? P.gold : P.panelEdge;
      ctx.lineWidth = isSkill ? 3 : 2; ctx.stroke();
      ctx.fillStyle = lit ? '#241a02' : P.muted;
      ctx.font = `900 26px ${FONT}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(lane.letter, x + 24, y + 25);
      if (isSkill) {
        ctx.fillStyle = P.mint;
        ctx.font = `700 10px ${FONT}`;
        ctx.fillText('SKILL', x + 24, y + 58);
      }
    });
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';

    ctx.fillStyle = P.muted;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('CONTROLS', 34, 466);
    ctx.fillStyle = P.ink;
    ctx.font = `600 14px ${FONT}`;
    const lines = [
      'Z / ←  left flipper     / / →  right flipper',
      'Hold SPACE, release — launch',
      'N / ↑  nudge (3 = tilt)    P  pause',
      'M  mute    R  restart    Enter  start',
      'Touch: left / right half flips,',
      'bottom-right corner launches',
    ];
    lines.forEach((line, i) => ctx.fillText(line, 34, 490 + i * 22));
  }

  function missionText(s) {
    if (s.screen === 'title') return 'Press Enter — chase the comet';
    if (s.jackpotLit) return 'JACKPOT LIT — shoot the Aurora Ramp (left mouth)';
    if (s.multiballT > 0) return 'Comet Shower! Keep every ball alive';
    const missing = LANES.filter((_, i) => !s.comet[i]).map((l) => l.letter).join(' ');
    if (missing) return `Light ${missing} in the top lanes`;
    return 'Shoot the Aurora Ramp or the saucer';
  }

  function rightPanel(s) {
    panel(938, 24, 324, 672, 'MISSION');
    ctx.fillStyle = P.ink;
    ctx.font = `700 16px ${FONT}`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    const words = missionText(s).split(' ');
    let line = ''; let y = 52;
    for (const w of words) {
      if ((line + ' ' + w).trim().length > 30) { ctx.fillText(line.trim(), 954, y); y += 22; line = w; }
      else line += ' ' + w;
    }
    if (line.trim()) ctx.fillText(line.trim(), 954, y);

    ctx.fillStyle = P.muted;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('TABLE GUIDE', 954, 150);
    ctx.fillStyle = P.ink;
    ctx.font = `600 14px ${FONT}`;
    const guide = [
      ['Star bumpers', '100'],
      ['Slingshots', '50'],
      ['C-O-M-E-T lane', '250'],
      ['Full orbit', '750'],
      ['Aurora Ramp', '1,000'],
      ['Orbit gate target', '500'],
      ['Comet saucer', '1,500'],
      ['Jackpot (ramp, lit)', '5,000'],
      ['Skill shot lane', '1,000'],
      ['Extra ball at', '100,000'],
    ];
    guide.forEach(([name, pts], i) => {
      ctx.textAlign = 'left'; ctx.fillText(name, 954, 176 + i * 24);
      ctx.textAlign = 'right'; ctx.fillStyle = P.gold;
      ctx.fillText(pts, 1246, 176 + i * 24);
      ctx.fillStyle = P.ink;
    });
    ctx.textAlign = 'left';
    ctx.fillStyle = P.muted;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText('Scores × multiplier. COMET ×2', 954, 424);
    ctx.fillText('starts Comet Shower multiball.', 954, 444);

    ctx.fillStyle = P.muted;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('EVENT LOG', 954, 482);
    ctx.fillStyle = P.ink;
    ctx.font = `600 14px ${FONT}`;
    s.ticker.slice(0, 5).forEach((t, i) => ctx.fillText(`· ${t}`.slice(0, 38), 954, 506 + i * 22));

    if (s.tilt) {
      ctx.fillStyle = P.danger;
      ctx.font = `900 26px ${FONT}`;
      ctx.fillText('TILT!', 954, 630);
    } else if (s.nudges.length > 0) {
      ctx.fillStyle = P.amber;
      ctx.font = `700 15px ${FONT}`;
      ctx.fillText(`Tilt warnings ${s.nudges.length}/${GAME.tiltLimit}`, 954, 636);
    }
  }

  function table(s) {
    // Cabinet.
    roundRect(ctx, TABLE.left - 8, TABLE.top - 8, TABLE.right - TABLE.left + 16, TABLE.bottom - TABLE.top + 16, 26);
    ctx.fillStyle = '#1b2560'; ctx.fill();
    ctx.strokeStyle = P.tableEdge; ctx.lineWidth = 3; ctx.stroke();
    const g = ctx.createLinearGradient(0, TABLE.top, 0, TABLE.bottom);
    g.addColorStop(0, '#16225c'); g.addColorStop(0.5, '#101a3f'); g.addColorStop(1, '#0b1230');
    roundRect(ctx, TABLE.left, TABLE.top, TABLE.right - TABLE.left, TABLE.bottom - TABLE.top, 20);
    ctx.fillStyle = g; ctx.fill();

    // Playfield art: orbit rings and a comet swoosh.
    ctx.save();
    roundRect(ctx, TABLE.left, TABLE.top, TABLE.right - TABLE.left, TABLE.bottom - TABLE.top, 20);
    ctx.clip();
    ctx.strokeStyle = 'rgba(110,203,255,0.16)';
    ctx.lineWidth = 22;
    ctx.beginPath(); ctx.arc(640, 354, 292, Math.PI + 0.5, 2 * Math.PI - 0.5); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,110,199,0.10)';
    ctx.lineWidth = 34;
    ctx.beginPath(); ctx.moveTo(390, 560); ctx.bezierCurveTo(520, 420, 760, 470, 890, 300); ctx.stroke();
    ctx.fillStyle = 'rgba(255,209,102,0.20)';
    star(ctx, 640, 470, 34); ctx.fill();
    ctx.fillStyle = 'rgba(238,242,255,0.55)';
    ctx.font = `900 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('COMET CAROUSEL', 640, 516);

    // Walls and rails.
    ctx.strokeStyle = P.rail; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (const w of WALLS) {
      ctx.beginPath(); ctx.moveTo(w[0], w[1]); ctx.lineTo(w[2], w[3]); ctx.stroke();
    }
    // Lane gate.
    ctx.strokeStyle = P.gold; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(868, 240); ctx.lineTo(894, 212); ctx.stroke();
    // Posts.
    for (const p of POSTS) {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = '#dfe8ff'; ctx.fill();
      ctx.strokeStyle = P.tableEdge; ctx.lineWidth = 2; ctx.stroke();
    }

    // Rollover lanes.
    LANES.forEach((lane, i) => {
      const lit = s.comet[i];
      const flash = s.laneFlash[i] > 0;
      ctx.beginPath(); ctx.arc(lane.x, LANE_Y, 17, 0, Math.PI * 2);
      ctx.fillStyle = lit || flash ? P.gold : '#1c2960'; ctx.fill();
      ctx.strokeStyle = lit ? P.gold : P.rail; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = lit ? '#241a02' : P.muted;
      ctx.font = `900 16px ${FONT}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(lane.letter, lane.x, LANE_Y + 1);
      if (s.skillAvailable && s.skillLane === i) {
        ctx.strokeStyle = P.mint; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(lane.x, LANE_Y, 23 + Math.sin(s.time * 6) * 2, 0, Math.PI * 2); ctx.stroke();
      }
    });

    // Spinner at the left orbit.
    ctx.save();
    ctx.translate(408, 150);
    ctx.rotate(s.spinner);
    ctx.fillStyle = P.cyan;
    ctx.fillRect(-14, -3, 28, 6);
    ctx.restore();

    // Aurora Ramp wireform.
    ctx.strokeStyle = s.jackpotLit ? P.gold : P.pink;
    ctx.lineWidth = 7;
    ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = s.rampFlash > 0 || s.jackpotLit ? 14 : 4;
    ctx.beginPath();
    RAMP.path.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(238,242,255,0.65)'; ctx.lineWidth = 2;
    ctx.beginPath();
    RAMP.path.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y - 6); else ctx.lineTo(p.x, p.y - 6); });
    ctx.stroke();
    ctx.fillStyle = s.jackpotLit ? P.gold : P.pink;
    ctx.font = `900 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(s.jackpotLit ? 'JACKPOT' : 'AURORA RAMP', 640, 84);
    // Ramp mouth arrow.
    ctx.fillStyle = P.pink;
    ctx.beginPath();
    ctx.moveTo(392, 325); ctx.lineTo(414, 313); ctx.lineTo(414, 337); ctx.closePath(); ctx.fill();

    // Bumpers.
    BUMPERS.forEach((b, i) => {
      const flash = s.bumpersFlash[i] > 0;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r + (flash ? 5 : 0), 0, Math.PI * 2);
      ctx.fillStyle = flash ? '#ffffff' : b.hue; ctx.fill();
      ctx.strokeStyle = '#0b1230'; ctx.lineWidth = 3; ctx.stroke();
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.55, 0, Math.PI * 2);
      ctx.fillStyle = '#16225c'; ctx.fill();
      ctx.fillStyle = b.hue;
      star(ctx, b.x, b.y, b.r * 0.4); ctx.fill();
    });

    // Slingshots.
    const slings = [
      { pts: [[472, 488], [540, 533], [472, 563]], flash: s.slingFlash[0] },
      { pts: [[772, 488], [704, 533], [772, 563]], flash: s.slingFlash[1] },
    ];
    for (const sl of slings) {
      ctx.beginPath();
      sl.pts.forEach(([x, y], i) => { if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
      ctx.closePath();
      ctx.fillStyle = sl.flash > 0 ? '#ffffff' : P.cyan; ctx.fill();
      ctx.strokeStyle = '#0b1230'; ctx.lineWidth = 2; ctx.stroke();
    }

    // Drop targets.
    DROP_TARGETS.forEach((t, i) => {
      if (!s.drops[i]) return;
      roundRect(ctx, t.x - 5, t.y - 17, 10, 34, 3);
      ctx.fillStyle = P.mint; ctx.fill();
      ctx.strokeStyle = '#0b1230'; ctx.lineWidth = 2; ctx.stroke();
    });
    ctx.fillStyle = P.muted;
    ctx.font = `700 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('GATES', 856, 272);

    // Saucer.
    ctx.beginPath(); ctx.arc(SAUCER.x, SAUCER.y, SAUCER.r, 0, Math.PI * 2);
    ctx.fillStyle = s.saucerFlash > 0 ? P.mint : '#1c2960'; ctx.fill();
    ctx.strokeStyle = P.mint; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.arc(SAUCER.x, SAUCER.y, SAUCER.r * 0.5, 0, Math.PI * 2);
    ctx.fillStyle = '#0b1230'; ctx.fill();
    ctx.fillStyle = P.mint;
    ctx.font = `700 11px ${FONT}`;
    ctx.fillText('SAUCER', SAUCER.x, SAUCER.y + 34);

    // Inlane / outlane labels.
    ctx.fillStyle = P.muted;
    ctx.font = `700 10px ${FONT}`;
    ctx.fillText('OUT', 398, 540); ctx.fillText('IN', 458, 560);
    ctx.fillText('OUT', 844, 540); ctx.fillText('IN', 786, 560);

    // Flippers.
    const drawFlipper = (pivot, angle, side) => {
      const tipX = pivot.x + side * FLIPPER.len * Math.cos(angle);
      const tipY = pivot.y + FLIPPER.len * Math.sin(angle);
      ctx.strokeStyle = s.flipperDead ? '#5a6480' : P.gold;
      ctx.lineWidth = FLIPPER.r * 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(pivot.x, pivot.y); ctx.lineTo(tipX, tipY); ctx.stroke();
      ctx.beginPath(); ctx.arc(pivot.x, pivot.y, FLIPPER.r, 0, Math.PI * 2);
      ctx.fillStyle = '#0b1230'; ctx.fill();
    };
    drawFlipper(FLIPPER.leftPivot, s.leftAngle, 1);
    drawFlipper(FLIPPER.rightPivot, s.rightAngle, -1);

    // Plunger and charge meter.
    ctx.fillStyle = '#dfe8ff';
    ctx.fillRect(879, 652, 16, 22);
    if (s.balls.some((b) => b.mode === 'plunger')) {
      ctx.fillStyle = P.amber;
      const h = 90 * s.plungerCharge;
      ctx.fillRect(898, 660 - h, 6, h);
      ctx.strokeStyle = P.muted; ctx.lineWidth = 1;
      ctx.strokeRect(898, 570, 6, 90);
    }
    ctx.fillStyle = P.muted;
    ctx.font = `700 10px ${FONT}`;
    ctx.fillText('LAUNCH', 887, 556);

    // Balls with comet trails.
    for (const b of s.balls) {
      b.trail.forEach((t, i) => {
        ctx.globalAlpha = 0.16 * (1 - i / b.trail.length);
        ctx.beginPath(); ctx.arc(t.x, t.y, b.r * (1 - i / (b.trail.length + 2)), 0, Math.PI * 2);
        ctx.fillStyle = P.cyan; ctx.fill();
      });
      ctx.globalAlpha = 1;
      const bg = ctx.createRadialGradient(b.x - 4, b.y - 4, 2, b.x, b.y, b.r + 2);
      bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.6, '#c9d6ff'); bg.addColorStop(1, '#5f74c9');
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = bg; ctx.fill();
      ctx.strokeStyle = '#0b1230'; ctx.lineWidth = 1.5; ctx.stroke();
    }

    // Particles and score popups.
    for (const p of s.particles) {
      ctx.globalAlpha = 1 - p.t / p.life;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.colour; ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.font = `900 17px ${FONT}`;
    ctx.textAlign = 'center';
    for (const p of s.popups) {
      ctx.globalAlpha = 1 - p.t / p.life;
      ctx.fillStyle = p.colour;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // Message banner over the table.
    if (s.messageT > 0 && s.message) {
      ctx.globalAlpha = Math.min(1, s.messageT);
      roundRect(ctx, 430, 400, 420, 44, 12);
      ctx.fillStyle = 'rgba(7,11,29,0.88)'; ctx.fill();
      ctx.strokeStyle = P.gold; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = P.gold;
      ctx.font = `900 ${s.message.length > 34 ? 14 : 17}px ${FONT}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(s.message.slice(0, 46), 640, 423);
      ctx.globalAlpha = 1;
    }
  }

  function overlay(s) {
    if (s.screen === 'title') {
      ctx.fillStyle = 'rgba(7,11,29,0.62)';
      ctx.fillRect(TABLE.left, TABLE.top, TABLE.right - TABLE.left, TABLE.bottom - TABLE.top);
      ctx.textAlign = 'center';
      ctx.fillStyle = P.gold;
      ctx.font = `900 54px ${FONT}`;
      ctx.fillText('COMET', 640, 210);
      ctx.fillStyle = P.cyan;
      ctx.fillText('CAROUSEL', 640, 268);
      ctx.fillStyle = P.ink;
      ctx.font = `700 18px ${FONT}`;
      ctx.fillText('Aurora pinball — light C-O-M-E-T,', 640, 316);
      ctx.fillText('ride the ramp, start the Comet Shower', 640, 342);
      ctx.font = `600 15px ${FONT}`;
      ctx.fillStyle = P.muted;
      ctx.fillText('Z / ← and / / → flip · hold SPACE to launch · N nudges', 640, 386);
      if (Math.sin(s.time * 3) > -0.2) {
        ctx.fillStyle = P.mint;
        ctx.font = `900 22px ${FONT}`;
        ctx.fillText('PRESS ENTER', 640, 440);
      }
      ctx.fillStyle = P.muted;
      ctx.font = `600 14px ${FONT}`;
      ctx.fillText(`Best score ${fmt(s.best)} · extra ball at 100,000`, 640, 482);
    } else if (s.screen === 'paused') {
      ctx.fillStyle = 'rgba(7,11,29,0.7)';
      ctx.fillRect(TABLE.left, TABLE.top, TABLE.right - TABLE.left, TABLE.bottom - TABLE.top);
      ctx.fillStyle = P.ink;
      ctx.font = `900 40px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', 640, 340);
      ctx.font = `600 16px ${FONT}`;
      ctx.fillText('P to resume · R to restart', 640, 380);
    } else if (s.screen === 'over') {
      ctx.fillStyle = 'rgba(7,11,29,0.78)';
      ctx.fillRect(TABLE.left, TABLE.top, TABLE.right - TABLE.left, TABLE.bottom - TABLE.top);
      ctx.textAlign = 'center';
      ctx.fillStyle = P.gold;
      ctx.font = `900 42px ${FONT}`;
      ctx.fillText('GAME OVER', 640, 190);
      ctx.fillStyle = P.amber;
      ctx.font = '700 40px "Courier New", monospace';
      ctx.fillText(fmt(s.score), 640, 246);
      ctx.fillStyle = P.cyan;
      ctx.font = `900 22px ${FONT}`;
      ctx.fillText(`RANK: ${s.endRank}`, 640, 292);
      ctx.fillStyle = P.ink;
      ctx.font = `600 16px ${FONT}`;
      const rows = [
        `Best ball ${fmt(s.stats.bestBall)}`,
        `Bumper hits ${s.stats.bumpers} · ramps ${s.stats.ramps} · orbits ${s.stats.orbits}`,
        `COMET completions ${s.stats.comets} · jackpots ${s.stats.jackpots}`,
        `Best score ${fmt(s.best)}`,
      ];
      rows.forEach((r, i) => ctx.fillText(r, 640, 336 + i * 28));
      if (Math.sin(s.time * 3) > -0.2) {
        ctx.fillStyle = P.mint;
        ctx.font = `900 20px ${FONT}`;
        ctx.fillText('ENTER — PLAY AGAIN', 640, 482);
      }
    }
  }

  return {
    draw(s) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = P.bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(scale, 0, 0, scale, ox, oy);
      backdrop(s);
      leftPanel(s);
      rightPanel(s);
      table(s);
      overlay(s);
    },
  };
}
