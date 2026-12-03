// Glass (Clear): how dense the look's wash over Windows' glass has to be for the ink to read at 7.5:1 on it, worked
// out for the worst that could lie behind (white behind a dark look, black behind a light one). Windows' glass
// never lets that much through, so what you get reads better than this. Shared by the menus and the ask box.
function washFor(a, b) {
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const A = rgb(a);
  const ink = lum(rgb(b));
  const behind = lum(A) < ink ? 1 : 0;
  for (let t = 60; t < 100; t++) {
    const on = lum(A.map((v) => (v * t + behind * (100 - t)) / 100));
    if ((Math.max(on, ink) + 0.05) / (Math.min(on, ink) + 0.05) >= 7.5) return t;
  }
  // a look whose own ink does not reach that on its own ground: no glass, the box reads as the look itself does
  return 100;
}
