// Kani's sounds, made on the spot with Web Audio: no files. Each is short and quiet and says what happened:
// up for something opening, down for closing, a knock for a tile landing, a note of its own for every look.
const Sound = (() => {
  let ctx = null;
  let out = null;
  let level = 0.6;
  const ready = () => {
    if (!level) return false;
    if (!ctx) {
      ctx = new AudioContext();
      out = ctx.createGain();
      out.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    out.gain.value = level * 0.5;
    return true;
  };
  // One note: starts at f, may glide to `to`, fades out over dur seconds.
  const note = (f, dur, { to, type = 'triangle', gain = 0.5, at = 0 } = {}) => {
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.02);
  };
  // A burst of noise through a filter: knocks, ticks and the whoosh of sent mail.
  const noise = (dur, { f = 800, to, q = 2, gain = 0.5, at = 0, kind = 'bandpass' } = {}) => {
    const t = ctx.currentTime + at;
    const n = Math.ceil(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const fl = ctx.createBiquadFilter();
    fl.type = kind;
    fl.Q.value = q;
    fl.frequency.setValueAtTime(f, t);
    if (to) fl.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(fl).connect(g).connect(out);
    src.start(t);
  };
  // A pentatonic scale, so any two notes that meet sound fine together.
  const SCALE = [0, 2, 4, 7, 9];
  const pitch = (i) => 392 * 2 ** ((SCALE[i % 5] + 12 * (Math.floor(i / 5) % 2)) / 12);
  const S = {
    tabOpen: () => (note(659, 0.09, { gain: 0.35 }), note(880, 0.14, { gain: 0.35, at: 0.06 })),
    tabClose: () => note(660, 0.13, { to: 392, gain: 0.3 }),
    tabSwitch: () => noise(0.025, { f: 2400, q: 4, gain: 0.25 }),
    tile: () => (noise(0.05, { f: 520, q: 5, gain: 0.8 }), note(150, 0.09, { type: 'sine', to: 90, gain: 0.6 })),
    untile: () => (noise(0.04, { f: 900, q: 5, gain: 0.5 }), note(220, 0.08, { type: 'sine', to: 300, gain: 0.3 })),
    panelOpen: () => note(330, 0.11, { type: 'sine', to: 520, gain: 0.4 }),
    panelClose: () => note(520, 0.09, { type: 'sine', to: 330, gain: 0.3 }),
    saved: () => (note(1047, 0.22, { type: 'sine', gain: 0.35 }), note(1568, 0.4, { type: 'sine', gain: 0.3, at: 0.08 })),
    unsaved: () => note(784, 0.16, { type: 'sine', to: 523, gain: 0.3 }),
    look: (i) => (note(pitch(i), 0.35, { gain: 0.4 }), note(pitch(i) * 1.5, 0.45, { type: 'sine', gain: 0.2, at: 0.05 })),
    sent: () => (noise(0.32, { f: 500, to: 5000, q: 1.2, gain: 0.5 }), note(880, 0.3, { type: 'sine', gain: 0.25, at: 0.22 })),
    nope: () => (note(196, 0.09, { type: 'square', gain: 0.15 }), note(165, 0.14, { type: 'square', gain: 0.15, at: 0.1 })),
  };
  return {
    setLevel: (v) => (level = Math.max(0, Math.min(100, v ?? 60)) / 100),
    // Test hook: plays one without swallowing errors.
    raw: (name, arg) => (ready(), S[name](arg), ctx.state),
    play: (name, arg) => {
      try {
        if (S[name] && ready()) S[name](arg);
      } catch {}
    },
  };
})();
