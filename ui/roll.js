// Roll: a new look made with colour theory, worked out in OKLCH (lightness, chroma, hue) so the steps are even
// to the eye. The ground is deep, pale or bold; the ink is pushed until it reads on it at 7:1 or more; the
// accent sits on a real harmony from the ground's hue. Gives the same shape as a preset in pairs.js.
const Roll = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];
  const turn = (h) => ((h % 360) + 360) % 360;

  // OKLCH to linear sRGB.
  const lin = ({ L, C, H }) => {
    const a = C * Math.cos((H * Math.PI) / 180);
    const b = C * Math.sin((H * Math.PI) / 180);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  };
  const inside = (c) => lin(c).every((v) => v >= -0.0005 && v <= 1.0005);
  // A colour the screen cannot show keeps its lightness and hue and gives up chroma until it can.
  const fit = (c) => {
    if (inside(c)) return c;
    let lo = 0;
    let hi = c.C;
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) / 2;
      if (inside({ ...c, C: mid })) lo = mid;
      else hi = mid;
    }
    return { ...c, C: lo };
  };
  const hex = (c) => '#' + lin(fit(c)).map((v) => {
    const x = Math.max(0, Math.min(1, v));
    return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)).toString(16).padStart(2, '0');
  }).join('');
  // WCAG contrast, measured on the hex that is really shown.
  const lum = (h) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (x, y) => {
    const [hi, lo] = [lum(x), lum(y)].sort((p, q) => q - p);
    return (hi + 0.05) / (lo + 0.05);
  };
  // Moves a colour's lightness away from the ground until it reads on it at the asked ratio.
  const clear = (c, ground, want, up) => {
    c = { ...c };
    ground = typeof ground === 'string' ? ground : hex(ground);
    for (let i = 0; i < 80 && ratio(hex(c), ground) < want; i++) c.L = Math.max(0.04, Math.min(0.995, c.L + (up ? 0.012 : -0.012)));
    return c;
  };

  // The most colour the screen can show at a lightness and hue: the top edge of Look's colour pad.
  const room = (L, H) => fit({ L, C: 0.4, H }).C;
  // Light bends hue. A colour lifted towards white does not keep its hue: it leans to the nearer of the two light
  // hues (yellow at 95, cyan at 205), so a lit red goes coral and peach, a lit blue goes electric, a lit green goes
  // mint or amber. Pushed down it leans the other way (reds to wine, blues to violet). Hues half way between (green
  // at 150, magenta at 330) stay put, and the lean is a smooth arch between, so no two neighbours part ways.
  // by: how hard, -1 (deep shade) to 1 (full light); 16 degrees at the most.
  const LIT = [[330, 95], [150, 95], [150, 205], [330, 205]]; // [the hue that stays, the light hue it leans to]
  const bend = (H, by) => {
    const t = turn(H);
    for (const [still, to] of LIT) {
      const span = ((to - still + 540) % 360) - 180; // the signed way round from still to the light hue
      const far = ((t - still + 540) % 360) - 180;
      if (far * span < 0 || Math.abs(far) > Math.abs(span)) continue;
      return turn(t + Math.sign(span) * 16 * Math.max(-1, Math.min(1, by)) * Math.sin((Math.PI * far) / span));
    }
    return t;
  };
  // How hard a colour of this lightness is bent: nothing at a mid tone, all of it near white.
  const lit = (L) => Math.max(-0.6, Math.min(1, (L - 0.58) / 0.36));

  // Names, by hue (twelve steps round the wheel from pink-red) and by how deep, mid, bright or pale the colour is.
  const NAMES = {
    deep: ['Wine', 'Oxblood', 'Tobacco', 'Bronze', 'Olive', 'Pine', 'Spruce', 'Petrol', 'Navy', 'Midnight', 'Aubergine', 'Plum'],
    mid: ['Raspberry', 'Brick', 'Rust', 'Ochre', 'Moss', 'Fern', 'Teal', 'Lagoon', 'Denim', 'Cobalt', 'Violet', 'Magenta'],
    bright: ['Flamingo', 'Coral', 'Tangerine', 'Amber', 'Citron', 'Jade', 'Aqua', 'Cyan', 'Sky', 'Cornflower', 'Lavender', 'Orchid'],
    pale: ['Blush', 'Shell', 'Peach', 'Butter', 'Pear', 'Mint', 'Seafoam', 'Ice', 'Mist', 'Periwinkle', 'Lilac', 'Rose'],
  };
  const nameOf = (c) => {
    c = fit(c);
    const warm = turn(c.H) < 130 || turn(c.H) > 330;
    if (c.C < 0.022) return c.L < 0.35 ? (warm ? 'Soot' : 'Graphite') : c.L < 0.7 ? (warm ? 'Stone' : 'Slate') : warm ? 'Bone' : 'Chalk';
    const tier = c.L < 0.45 ? 'deep' : c.L < 0.7 ? 'mid' : c.C < 0.1 ? 'pale' : 'bright';
    return NAMES[tier][Math.round(turn(c.H) / 30) % 12];
  };

  const WAYS = [['complementary', [180]], ['split-complementary', [150, 210]], ['triadic', [120, 240]], ['analogous', [32, -32]]];

  // want: how many tones (2 to 5); anything else lets the roll choose 3, 4 or 5.
  // Hues that hold a lot of colour at their best lightness: what a bold ground or an accent is picked from, so a
  // roll lands on signal orange, Klein blue or acid, not on beige or khaki.
  const VIVID = [28, 40, 55, 128, 150, 185, 225, 264, 290, 325, 355];
  // Dark yellows and greens (55 to 125) go olive and brown: a ground or accent there steps out of that band.
  const unmud = (h, dark) => {
    const t = turn(h);
    return dark && t > 55 && t < 125 ? (t < 90 ? 45 : 140) : t;
  };
  function roll(want) {
    // Curated moods: deep ink (dark neutral), paper (crisp light), deep (rich dark jewel), soft (calm tinted light).
    // Avoids radioactive max-chroma neon backgrounds so every roll across 2–5 tones is genuinely pleasant to browse in.
    const kind = pick(['ink', 'ink', 'ink', 'paper', 'paper', 'deep', 'deep', 'deep', 'soft', 'soft']);
    let H = rnd(0, 360);
    let g;
    if (kind === 'ink') g = { L: rnd(0.14, 0.19), C: rnd(0.008, 0.028), H };
    else if (kind === 'paper') g = { L: rnd(0.95, 0.98), C: rnd(0.006, 0.02), H };
    else if (kind === 'deep') g = { L: rnd(0.17, 0.24), C: rnd(0.045, 0.085), H: (H = unmud(H, true)) };
    else g = { L: rnd(0.91, 0.955), C: rnd(0.022, 0.045), H: (H = unmud(H, false)) };
    g = fit(g);
    const dark = g.L < 0.66;
    // The ink is near white or near black with a trace of the ground's hue, so the two belong together.
    let b = { L: dark ? rnd(0.93, 0.97) : rnd(0.15, 0.21), C: rnd(0.008, 0.025), H: H + pick([0, 0, 18, -18]) };
    // If the ink does not reach 7.5:1, the ground moves away from it.
    for (let i = 0; i < 40 && ratio(hex(b), hex(g)) < 7.5; i++) g = { ...g, L: g.L + (dark ? -0.01 : 0.01) };
    b = clear(b, g, 7.5, dark);
    // the trace of colour in the ink leans with its light (a warm white to cream, a cool one to ice), then is measured again
    b = clear({ ...b, H: bend(b.H, lit(b.L)) }, g, 7.5, dark);

    // The accent: on a near-neutral ground any vivid hue goes; on a coloured one, a harmony from its hue.
    const neutral = g.C < 0.035;
    const [how, steps] = neutral ? ['one colour on neutral', [0]] : pick(WAYS);
    let cH = neutral ? pick(VIVID) + rnd(-8, 8) : H + pick(steps);
    if (!dark) cH = turn(cH) > 55 && turn(cH) < 125 ? (turn(cH) < 90 ? 40 : 150) : cH;
    // Tasteful, punchy chroma (vibrant without looking garish) at a lightness that reads cleanly on the ground.
    let c = fit(dark ? { L: rnd(0.72, 0.84), C: rnd(0.16, 0.23), H: cH } : { L: rnd(0.46, 0.56), C: rnd(0.15, 0.21), H: cH });
    c = clear(c, g, 4.8, dark);
    // The accent's hue leans with the light it ended at, and takes a little more of the colour that hue has room
    // for; then it is measured again, because a new hue at the same lightness is not quite as bright.
    const cB = bend(c.H, lit(c.L));
    c = clear(fit({ ...c, H: cB, C: Math.max(c.C, Math.min(room(c.L, cB), c.C * 1.08)) }), g, 4.8, dark);

    const p = { a: hex(g), b: hex(b), c: hex(c), dark };
    // Sometimes a surface tone (d) a clear step from the ground, and a quiet ink (e): the ink turned towards the
    // ground, not a new colour, so secondary words stay calm.
    const r = Math.random();
    const n = want >= 2 && want <= 4 ? want : r > 0.55 ? 4 : r > 0.25 ? 3 : 2;
    if (n >= 4) {
      // The surface is the ground a step lifted (on paper, a step shaded), and its hue leans with that step: a
      // lifted wine goes rosewood, a lifted navy goes petrol. A step of lightness alone looked chalky.
      let d = fit({ L: g.L + (dark ? 0.075 : -0.06), C: Math.min(0.09, g.C * 1.12 + 0.008), H: bend(g.H, dark ? 0.6 : -0.6) });
      // it comes back towards the ground if the ink would not read on it
      for (let i = 0; i < 12 && ratio(hex(b), hex(d)) < 4.6; i++) d = fit({ ...d, L: d.L + (dark ? -0.012 : 0.012) });
      p.d = hex(d);
    }
    let ga = nameOf(g);
    let ba = nameOf(b);
    let ca = nameOf(c);
    if (ga === ca) ca = NAMES[dark ? 'bright' : 'mid'][(Math.round(turn(c.H) / 30) + 1) % 12];
    // Two tones: no accent of its own, the ink is the accent.
    if (n === 2) {
      delete p.c;
      p.name = ga + ' and ' + ba.toLowerCase();
    } else if (n === 3) {
      p.name = ga + ', ' + ba.toLowerCase() + ' and ' + ca.toLowerCase();
    } else {
      const da = nameOf(lch(p.d));
      const parts = [ga, da !== ga ? da.toLowerCase() : null, ba.toLowerCase(), ca.toLowerCase()].filter(Boolean);
      p.name = parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1];
    }
    p.how = how;
    p.id = Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
    return p;
  }
  // A hex colour as OKLCH.
  const lch = (h) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return { L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, C: Math.hypot(A, B), H: turn((Math.atan2(B, A) * 180) / Math.PI) };
  };
  // A colour from outside (a site's own) as the accent on a ground: its hue and chroma stay, and only its
  // lightness moves, away from the ground, until what is written on it can be read.
  const onto = (h, ground) => hex(clear(lch(h), ground, 4.6, lum(ground) < 0.2));
  return { roll, ratio, onto, lch, hex, room, clear, unmud, bend };
})();
if (typeof module !== 'undefined') module.exports = Roll;
