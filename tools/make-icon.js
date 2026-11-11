// Draws the app icon with no dependencies: Kani's own tab strip. One wide tab, two small ones, the page.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const A = [0x3a, 0x0f, 0x15];
const C = [0xf3, 0xa6, 0xa0];
const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
// Inside a rounded rectangle? All in a 64-unit square.
const rr = (px, py, x, y, w, h, r) => {
  const dx = Math.max(x + r - px, 0, px - (x + w - r));
  const dy = Math.max(y + r - py, 0, py - (y + h - r));
  return px >= x && px <= x + w && py >= y && py <= y + h && dx * dx + dy * dy <= r * r;
};
// The colour at one point, or null outside the icon.
function at(px, py) {
  if (!rr(px, py, 0, 0, 64, 64, 15.5)) return null;
  if (!rr(px, py, 3, 3, 58, 58, 12.5)) return C;
  if (rr(px, py, 11, 17, 18, 11, 3) || rr(px, py, 11, 31, 42, 17, 4)) return C;
  if (rr(px, py, 31, 17, 10, 11, 3) || rr(px, py, 43, 17, 10, 11, 3)) return mix(A, C, 0.45);
  return A;
}

function png(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const SS = 4;
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      let inside = 0;
      const sum = [0, 0, 0];
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const c = at(((x + (sx + 0.5) / SS) / size) * 64, ((y + (sy + 0.5) / SS) / size) * 64);
          if (!c) continue;
          inside++;
          for (let k = 0; k < 3; k++) sum[k] += c[k];
        }
      }
      const o = y * (size * 4 + 1) + 1 + x * 4;
      for (let k = 0; k < 3; k++) raw[o + k] = inside ? Math.round(sum[k] / inside) : 0;
      raw[o + 3] = Math.round((inside / (SS * SS)) * 255);
    }
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let v = n;
    for (let k = 0; k < 8; k++) v = v & 1 ? 0xedb88320 ^ (v >>> 1) : v >>> 1;
    return v >>> 0;
  });
  const crc = (buf) => {
    let v = 0xffffffff;
    for (const b of buf) v = crcTable[(v ^ b) & 0xff] ^ (v >>> 8);
    return (v ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const sum = Buffer.alloc(4);
    sum.writeUInt32BE(crc(body));
    return Buffer.concat([len, body, sum]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const out = path.join(__dirname, '..', 'build');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'icon.png'), png(256));

// .ico that carries PNG images, which Windows reads directly.
const sizes = [16, 24, 32, 48, 64, 256];
const images = sizes.map(png);
const dir = Buffer.alloc(6 + 16 * sizes.length);
dir.writeUInt16LE(1, 2);
dir.writeUInt16LE(sizes.length, 4);
let offset = dir.length;
sizes.forEach((s, i) => {
  const e = 6 + i * 16;
  dir[e] = s === 256 ? 0 : s;
  dir[e + 1] = s === 256 ? 0 : s;
  dir.writeUInt16LE(1, e + 4);
  dir.writeUInt16LE(32, e + 6);
  dir.writeUInt32LE(images[i].length, e + 8);
  dir.writeUInt32LE(offset, e + 12);
  offset += images[i].length;
});
fs.writeFileSync(path.join(out, 'icon.ico'), Buffer.concat([dir, ...images]));
console.log('icon written');
