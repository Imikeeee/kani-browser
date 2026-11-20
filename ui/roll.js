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
  function roll(want) {
    const kind = pick(['deep', 'deep', 'pale', 'pale', 'bold', 'bold']);
    const H = rnd(0, 360);
    let g = kind === 'deep' ? { L: rnd(0.15, 0.27), C: rnd(0.02, 0.085), H }
      : kind === 'pale' ? { L: rnd(0.9, 0.96), C: rnd(0.012, 0.05), H }
      : Math.random() < 0.55 ? { L: rnd(0.3, 0.44), C: rnd(0.15, 0.26), H } : { L: rnd(0.8, 0.9), C: rnd(0.13, 0.21), H };
    const dark = g.L < 0.6;
    // The ink keeps a trace of the ground's hue, so the two belong together.
    let b = { L: dark ? rnd(0.93, 0.975) : rnd(0.15, 0.23), C: kind === 'bold' ? rnd(0.02, 0.06) : rnd(0.012, 0.04), H: H + pick([0, 0, 20, -20]) };
    // If the ink does not reach 7:1, the ground moves away from it.
    for (let i = 0; i < 40 && ratio(hex(b), hex(g)) < 7.2; i++) g = { ...g, L: g.L + (dark ? -0.01 : 0.01) };
    b = clear(b, g, 7.2, dark);

    const [how, steps] = pick(WAYS);
    const cH = H + pick(steps);
    // The accent takes the opposite end of lightness from the ground: analogous hues need that jump to be seen at all.
    let c = dark ? { L: rnd(0.74, 0.87), C: rnd(0.13, 0.2), H: cH } : { L: rnd(0.42, 0.56), C: rnd(0.14, 0.22), H: cH };
    if (kind === 'bold' && Math.random() < 0.4) c = { L: dark ? 0.95 : 0.2, C: rnd(0.03, 0.07), H: cH };
    c = clear(c, g, 4.6, dark);

    const p = { a: hex(g), b: hex(b), c: hex(c), dark };
    // Sometimes a surface tone (d) a step from the ground, and a quiet ink (e) on the harmony's other leg.
    const r = Math.random();
    const n = want >= 2 && want <= 5 ? want : r > 0.72 ? 5 : r > 0.45 ? 4 : 3;
    if (n >= 4) {
      const d = { L: g.L + (dark ? 0.05 : -0.045), C: g.C * 1.08, H: H + pick([0, 0, 10, -10]) };
      p.d = hex(d);
      if (n === 5) {
        const eH = steps.length > 1 && how !== 'analogous' ? H + steps.find((s) => turn(H + s) !== turn(cH)) : (H + cH) / 2 + (Math.abs(cH - H) > 100 ? 90 : 0);
        p.e = hex(clear({ L: dark ? 0.74 : 0.46, C: rnd(0.06, 0.11), H: eH }, d, 4.6, dark));
      }
    }
    let ga = nameOf(g);
    let ca = nameOf(c);
    if (ga === ca) ca = NAMES[dark ? 'bright' : 'mid'][(Math.round(turn(c.H) / 30) + 1) % 12];
    p.name = ga + ' and ' + ca.toLowerCase();
    // Two tones: no accent of its own, the ink is the accent.
    if (n === 2) {
      delete p.c;
      p.name = ga + ' and ' + nameOf(b).toLowerCase();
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
  return { roll, ratio, onto, lch, hex };
})();
if (typeof module !== 'undefined') module.exports = Roll;
