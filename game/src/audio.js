// Synthesised pinball sounds with WebAudio: solenoid clacks, bumper pings,
// chime arpeggios and a little fanfare. No audio files, nothing to load.
// The context starts on the first user gesture; screenshot scenes stay mute.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.32;
    master.connect(ctx.destination);
    return true;
  }

  function tone(freq, dur, type = 'square', vol = 0.5, slideTo = null, delay = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain); gain.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol = 0.3, delay = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    src.connect(gain); gain.connect(master);
    src.start(t0);
  }

  const arpeggio = (notes, step = 0.07, type = 'triangle', vol = 0.45) => {
    notes.forEach((n, i) => tone(n, 0.16, type, vol, null, i * step));
  };

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    play(event) {
      if (!ctx || muted) return;
      switch (event) {
        case 'flipper': noise(0.03, 0.22); tone(180, 0.04, 'square', 0.18, 90); break;
        case 'flipperHit': tone(320, 0.05, 'square', 0.2, 160); break;
        case 'bumper': tone(880, 0.09, 'square', 0.32, 660); noise(0.02, 0.12); break;
        case 'sling': tone(240, 0.07, 'sawtooth', 0.28, 140); break;
        case 'lane': tone(660, 0.1, 'triangle', 0.4); break;
        case 'skill': arpeggio([880, 1174, 1568]); break;
        case 'comet': arpeggio([523, 659, 784, 1046, 1318], 0.08); break;
        case 'orbit': tone(440, 0.22, 'sine', 0.35, 990); break;
        case 'ramp': arpeggio([392, 523, 659, 784], 0.06); break;
        case 'jackpot': arpeggio([523, 659, 784, 1046, 784, 1046, 1318, 1568], 0.07, 'square', 0.3); break;
        case 'drop': tone(520, 0.08, 'square', 0.3, 300); break;
        case 'saucer': tone(300, 0.18, 'sine', 0.4, 720); break;
        case 'saucerEject': tone(720, 0.12, 'sine', 0.3, 300); break;
        case 'launch': noise(0.12, 0.25); tone(160, 0.18, 'sawtooth', 0.22, 520); break;
        case 'drain': tone(400, 0.4, 'sawtooth', 0.3, 60); break;
        case 'ballsave': arpeggio([659, 784, 1046]); break;
        case 'multiball': arpeggio([392, 523, 659, 784, 1046, 1318], 0.06, 'square', 0.28); break;
        case 'extraball': arpeggio([784, 1046, 1318, 1568], 0.08); break;
        case 'nudge': noise(0.06, 0.3); break;
        case 'tilt': tone(140, 0.5, 'sawtooth', 0.35, 70); break;
        case 'pause': tone(440, 0.08, 'sine', 0.25); break;
        case 'gameover': arpeggio([659, 523, 440, 349], 0.14, 'triangle', 0.4); break;
        default: break;
      }
    },
  };
}
