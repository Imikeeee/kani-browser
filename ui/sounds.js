// Kani's sounds, made on the spot with Web Audio: no files. Each is short and quiet and says what happened:
// up for something opening, down for closing, a knock for a tile landing, a note of its own for every look.
const Sound = (() => {
  let ctx = null;
  let out = null;
  let room = null; // a soft reverb the instruments can send to
  let level = 0.6;
  let lag = 0; // seconds from now at which the sound being made starts: the loop pad plays a little ahead, on time
  let held = null; // the bass note that is sounding
  const ready = () => {
    if (!level) return false;
    if (!ctx) {
      ctx = new AudioContext();
      out = ctx.createGain();
      // a gentle limiter, so a full loop never clips
      const lim = ctx.createDynamicsCompressor();
      lim.threshold.value = -10;
      lim.ratio.value = 6;
      out.connect(lim).connect(ctx.destination);
      // the room: two seconds of fading stereo noise as an impulse
      const len = Math.floor(ctx.sampleRate * 2.2);
      const ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
      }
      room = ctx.createConvolver();
      room.buffer = ir;
      const back = ctx.createGain();
      back.gain.value = 0.42;
      room.connect(back).connect(out);
    }
    if (ctx.state === 'suspended') ctx.resume();
    out.gain.value = level * 0.5;
    return true;
  };
  // One note: starts at f, may glide to `to`, fades out over dur seconds.
  // Where a sound goes: left or right (pan -1..1) and how much of it into the room (wet 0..1).
  const route = (node, pan, wet) => {
    let end = node;
    if (pan) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      end = node.connect(p);
    }
    end.connect(out);
    if (wet) {
      const w = ctx.createGain();
      w.gain.value = wet;
      end.connect(w).connect(room);
    }
  };
  const note = (f, dur, { to, glide, type = 'triangle', gain = 0.5, at = 0, lp, lpTo, pan = 0, wet = 0, attack = 0.006 } = {}) => {
    const t = ctx.currentTime + lag + at;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + (glide || dur));
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (lp) {
      // a filter that closes as the note dies: plucked strings and soft bass
      const fl = ctx.createBiquadFilter();
      fl.type = 'lowpass';
      fl.frequency.setValueAtTime(lp, t);
      if (lpTo) fl.frequency.exponentialRampToValueAtTime(lpTo, t + dur);
      o.connect(fl).connect(g);
    } else o.connect(g);
    route(g, pan, wet);
    o.start(t);
    o.stop(t + dur + 0.02);
    return g;
  };
  // A bell: one sine wobbled by another at a non-whole ratio; the wobble dies faster than the note.
  const fm = (f, dur, { ratio = 3.5, depth = 2, gain = 0.3, pan = 0, wet = 0 } = {}) => {
    const t = ctx.currentTime + lag;
    const c = ctx.createOscillator();
    const m = ctx.createOscillator();
    const mg = ctx.createGain();
    const g = ctx.createGain();
    c.frequency.value = f;
    m.frequency.value = f * ratio;
    mg.gain.setValueAtTime(f * depth, t);
    mg.gain.exponentialRampToValueAtTime(f * 0.01, t + dur * 0.6);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    m.connect(mg).connect(c.frequency);
    c.connect(g);
    route(g, pan, wet);
    c.start(t);
    m.start(t);
    c.stop(t + dur + 0.05);
    m.stop(t + dur + 0.05);
  };
  // A burst of noise through a filter: knocks, ticks and the whoosh of sent mail.
  const noise = (dur, { f = 800, to, q = 2, gain = 0.5, at = 0, kind = 'bandpass', pan = 0, wet = 0 } = {}) => {
    const t = ctx.currentTime + lag + at;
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
    src.connect(fl).connect(g);
    route(g, pan, wet);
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
    // The small ones, for everything else you touch.
    tap: () => noise(0.018, { f: 1800, q: 3, gain: 0.22 }),
    step: () => note(1175, 0.035, { type: 'sine', gain: 0.12 }),
    barOpen: () => (note(523, 0.07, { type: 'sine', gain: 0.3 }), note(784, 0.12, { type: 'sine', gain: 0.25, at: 0.04 })),
    barClose: () => note(784, 0.08, { type: 'sine', to: 523, gain: 0.2 }),
    overOpen: () => (noise(0.16, { f: 2500, to: 400, q: 1, gain: 0.3 }), note(440, 0.16, { type: 'sine', to: 294, gain: 0.25 })),
    overClose: () => (noise(0.14, { f: 400, to: 2500, q: 1, gain: 0.3 }), note(294, 0.14, { type: 'sine', to: 440, gain: 0.25 })),
    findOpen: () => note(988, 0.07, { type: 'sine', gain: 0.25 }),
    none: () => note(233, 0.08, { type: 'sine', gain: 0.25 }),
    lift: () => (noise(0.03, { f: 1200, q: 4, gain: 0.3 }), note(300, 0.06, { type: 'sine', to: 420, gain: 0.2 })),
    drop: () => (noise(0.04, { f: 600, q: 5, gain: 0.5 }), note(260, 0.07, { type: 'sine', to: 170, gain: 0.35 })),
    // A slider sings as it moves: v is 0..1 along the track.
    slide: (v) => note(330 * 2 ** ((v || 0) * 2), 0.05, { type: 'sine', gain: 0.14 }),
    menuOpen: () => noise(0.03, { f: 3000, q: 2, gain: 0.25 }),
    menuPick: () => note(880, 0.05, { type: 'sine', gain: 0.22 }),
    downStart: () => note(587, 0.12, { type: 'sine', to: 392, gain: 0.3 }),
    downDone: () => (note(523, 0.1, { gain: 0.3 }), note(659, 0.1, { gain: 0.3, at: 0.08 }), note(784, 0.3, { gain: 0.3, at: 0.16 })),
    ask: () => (note(740, 0.12, { type: 'sine', gain: 0.3 }), note(932, 0.2, { type: 'sine', gain: 0.3, at: 0.12 })),
    sweep: () => noise(0.4, { f: 4000, to: 200, q: 0.8, gain: 0.45 }),
    back: () => note(494, 0.07, { type: 'sine', to: 415, gain: 0.25 }),
    forward: () => note(415, 0.07, { type: 'sine', to: 494, gain: 0.25 }),
    reload: () => (note(440, 0.05, { type: 'sine', gain: 0.2 }), note(440, 0.07, { type: 'sine', gain: 0.2, at: 0.07 })),
    // The loop pad on home: five notes of the scale (row 0 is the highest) and a knock on the bottom row.
    pad: (row) => (row >= 5 ? (noise(0.05, { f: 420, q: 4, gain: 0.7 }), note(120, 0.1, { type: 'sine', to: 70, gain: 0.6 })) : (note(pitch(4 - row) , 0.3, { gain: 0.32 }), note(pitch(4 - row) * 2, 0.18, { type: 'sine', gain: 0.08 }))),
    // Loop pad instruments. f is the note's pitch; the drums ignore it.
    bell: (f) => (fm(f, 1.1, { ratio: 3.51, depth: 1.4, gain: 0.2, pan: 0.3, wet: 0.35 }), note(f * 2, 0.4, { type: 'sine', gain: 0.035, pan: 0.3, wet: 0.25 })),
    // an electric piano: each sine bent by another at its own pitch, bright when struck and mellow as it rings
    keys: (f) => (fm(f, 1.3, { ratio: 1, depth: 0.75, gain: 0.15, pan: -0.15, wet: 0.2 }), fm(f * 1.004, 1, { ratio: 1, depth: 0.35, gain: 0.07, pan: 0.2, wet: 0.2 }), fm(f, 0.1, { ratio: 14, depth: 0.3, gain: 0.025 })),
    pluck: (f) => (note(f, 0.34, { type: 'sawtooth', gain: 0.13, lp: 3800, lpTo: f * 1.1, pan: -0.35, wet: 0.28 }), note(f * 0.998, 0.34, { type: 'square', gain: 0.04, lp: 2200, lpTo: f, pan: -0.35, wet: 0.2 })),
    // the bass plays one note at a time: a new one cuts the last off, so low notes never pile up into mud
    bass: (f) => {
      const t = ctx.currentTime + lag;
      if (held) for (const g of held) (g.gain.cancelAndHoldAtTime(t), g.gain.setTargetAtTime(0.0001, t, 0.012));
      held = [note(f, 0.7, { type: 'sine', gain: 0.46 }), note(f, 0.5, { type: 'sawtooth', gain: 0.2, lp: 900, lpTo: 170 }), note(f * 2, 0.3, { type: 'triangle', gain: 0.09, lp: 1400, lpTo: 300 })];
    },
    clap: () => [0, 0.011, 0.022].forEach((at) => noise(0.02, { f: 1400, q: 1.4, gain: 0.42, at, wet: 0.3 })) || noise(0.16, { f: 1300, q: 1.2, gain: 0.3, at: 0.033, wet: 0.35 }),
    hat: () => noise(0.045, { f: 7500, q: 0.7, gain: 0.17 + Math.random() * 0.08, kind: 'highpass', pan: 0.25 }),
    // the pitch drops fast at the start, which is the thump, then the low note rings out
    kick: () => (note(165, 0.34, { type: 'sine', to: 46, glide: 0.08, gain: 0.95 }), noise(0.012, { f: 2000, q: 1, gain: 0.25 })),
    nope: () => (note(196, 0.09, { type: 'square', gain: 0.15 }), note(165, 0.14, { type: 'square', gain: 0.15, at: 0.1 })),
  };
  return {
    setLevel: (v) => (level = Math.max(0, Math.min(100, v ?? 60)) / 100),
    // Test hook: plays one without swallowing errors.
    raw: (name, arg) => (ready(), (lag = 0), S[name](arg), ctx.state),
    names: () => Object.keys(S),
    // late: seconds from now (the loop pad gives each step its exact time, so a slow timer does not shake the beat)
    play: (name, arg, late = 0) => {
      try {
        lag = late > 0 ? late : 0;
        if (S[name] && ready()) S[name](arg);
      } catch {}
      lag = 0;
    },
  };
})();
