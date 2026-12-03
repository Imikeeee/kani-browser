// node tools/tint-layer-test.js [--lib=sitelook.js] [--shots=dir]
// Tint on a page built in layers, the way Grok on X, ChatGPT and Notion are: a chat column whose ground is a neutral
// gradient, a scroll box that fades at its ends by a gradient mask, fades laid over it, a card whose ground is drawn
// by ::before, a real picture, a brand button drawn as a gradient, a status dot and a mask icon. No network and no
// window on screen: the page is drawn off screen and judged by the pixels that come out.
// It proves, for a light site under a dark look, a dark site under a light look, and a light site under Clear:
//   - no word sits on a ground it can't be read on (4.5:1, the ink the page gives it against the pixel behind it)
//   - a real picture, a small brand gradient, a status dot and a mask icon stay as the site drew them
if (!process.versions.electron) {
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE; // set by some shells: Electron would run this file as plain Node
  const r = require('child_process').spawnSync(require('electron'), [__filename, ...process.argv.slice(2)], { stdio: 'inherit', env });
  process.exit(r.status == null ? 1 : r.status);
}
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const arg = (k, d) => {
  const a = process.argv.find((x) => x.startsWith('--' + k + '='));
  return a ? a.slice(k.length + 3) : d;
};
const sitelook = require(path.resolve(__dirname, '..', arg('lib', 'sitelook.js')));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
app.disableHardwareAcceleration();
app.on('window-all-closed', () => {});
ipcMain.on('page:early', (e) => (e.returnValue = false));
ipcMain.on('page:hasAtrium', (e) => (e.returnValue = false));

const PIC = [224, 36, 94];
const svg = (body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='16' height='16'>${body}</svg>`)}")`;
const PHOTO = svg(`<rect width='16' height='16' fill='rgb(${PIC})'/>`);
const SHAPE = svg(`<circle cx='8' cy='8' r='7'/>`);
// t: the site's own colours. g0, g1: the chat column's gradient; soft: the scroll box and the ::before card;
// fade: what the fades run out from; ink: its words.
const THEMES = {
  light: { page: '#ffffff', ink: '#0f1419', g0: '#ffffff', g1: '#eef0f3', soft: '#f7f9f9', card: '#eceff1', fade: '255,255,255' },
  dark: { page: '#000000', ink: '#e7e9ea', g0: '#16181c', g1: '#000000', soft: '#16181c', card: '#202327', fade: '0,0,0' },
};
const page = (t) => `<!doctype html><html><head><style>
html,body{margin:0;height:100%}
body{font:15px/1.4 sans-serif;background:${t.page};color:${t.ink}}
#rail{position:fixed;left:0;top:0;bottom:0;width:200px;background:${t.page};border-right:1px solid rgba(128,128,128,.3)}
#chat{position:relative;margin-left:200px;width:760px;height:760px;background:linear-gradient(180deg,${t.g0},${t.g1})}
#title{margin:0;padding:14px 20px;font-size:17px}
#scroll{height:200px;overflow:auto;background-color:${t.soft};
  -webkit-mask-image:linear-gradient(to bottom,transparent 0,#000 32px,#000 calc(100% - 32px),transparent 100%);
  mask-image:linear-gradient(to bottom,transparent 0,#000 32px,#000 calc(100% - 32px),transparent 100%)}
#scroll p{margin:0;padding:10px 20px}
.fade{position:absolute;left:0;right:0;height:56px;pointer-events:none}
#fadeTop{top:52px;background:linear-gradient(to bottom,rgba(${t.fade},1),rgba(${t.fade},0))}
#fadeBot{top:196px;background-image:linear-gradient(to top,rgb(${t.fade}),rgba(${t.fade},0))}
#card{position:relative;isolation:isolate;margin:20px;padding:16px;height:60px;border-radius:16px}
#card::before{content:'';position:absolute;inset:0;z-index:-1;border-radius:16px;background:${t.card}}
#list{position:relative;margin:20px;height:70px}
#list::after{content:'';position:absolute;left:0;right:0;top:0;height:70px;background:linear-gradient(90deg,rgba(${t.fade},.96),rgba(${t.fade},.9))}
#hero{margin:20px;width:400px;height:160px;background-image:${PHOTO};background-size:cover;color:#fff}
#avatar{display:inline-block;width:48px;height:48px;margin-left:20px;border-radius:50%;background:linear-gradient(rgba(0,0,0,.05),rgba(0,0,0,.05)),${PHOTO}}
#cta{margin-left:20px;width:160px;height:40px;border:0;border-radius:20px;color:#fff;font-weight:700;background:linear-gradient(90deg,#6d28d9,#be185d)}
#dot{display:inline-block;width:12px;height:12px;border-radius:50%;margin-left:20px;background:#00ba7c}
#icon{display:inline-block;width:24px;height:24px;margin-left:20px;background-color:${t.ink};-webkit-mask-image:${SHAPE};mask-image:${SHAPE}}
</style></head><body>
<aside id="rail"><p id="railText" style="margin:20px">Home</p></aside>
<main id="chat">
  <h2 id="title">Grok</h2>
  <div id="scroll"><p>one</p><p>two</p><p id="msg">What do you want to know?</p><p>four</p><p>five</p><p>six</p></div>
  <div class="fade" id="fadeTop"></div><div class="fade" id="fadeBot"></div>
  <div id="card"><span id="cardText">Ask anything</span></div>
  <div id="list"><span id="listText" style="position:relative;z-index:1">Recent chats</span></div>
  <div id="hero"><span id="heroText">Imagine</span></div>
  <div><span id="avatar"></span><button id="cta"><span id="ctaText">Upgrade</span></button><span id="dot"></span><i id="icon"></i></div>
</main></body></html>`;

// In the page: each part's box, the ink of its words, and what tint left on it.
const PROBE = `(() => {
  const K = window.__kaniTint;
  const out = { err: (K && K.err) || null, at: {} };
  for (const id of ['railText','title','msg','cardText','listText','heroText','ctaText','fadeTop','fadeBot','hero','avatar','cta','dot','icon','scroll','chat']) {
    const el = document.getElementById(id);
    const b = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    out.at[id] = { x: b.left, y: b.top, w: b.width, h: b.height, color: cs.color, bgi: cs.backgroundImage, bg: cs.backgroundColor, kg: el.getAttribute('data-kg') };
  }
  return out;
})()`;

const lin = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const ratio = (x, y) => (Math.max(lum(x), lum(y)) + 0.05) / (Math.min(lum(x), lum(y)) + 0.05);
const sat = (c) => (Math.max(...c) - Math.min(...c)) / 255;
const rgb = (s) => (/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)/.exec(s) || []).slice(1, 4).map(Number);
const near = (x, y, d) => x.every((v, i) => Math.abs(v - y[i]) <= d);

let pass = 0;
let fail = 0;
const check = (name, good, detail) => {
  if (good) (pass++, console.log('  PASS', name, detail ? '(' + detail + ')' : ''));
  else (fail++, console.error('  FAIL', name, '->', detail));
};

async function run(BASE, label, theme, look, backing) {
  console.log(`${label}`);
  const win = new BrowserWindow({ show: false, width: 1000, height: 800, backgroundColor: backing, webPreferences: { offscreen: true, partition: 'tintlayer', sandbox: true, contextIsolation: true, backgroundThrottling: false } });
  const wc = win.webContents;
  wc.setFrameRate(60);
  wc.on('paint', () => {});
  await wc.loadURL(BASE + theme);
  await sleep(300);
  await sitelook.apply(wc, 'tint', look);
  await sleep(700); // the frame after the marks, and settle()'s second look
  const p = await wc.executeJavaScript(PROBE);
  const img = await wc.capturePage();
  const { width, height } = img.getSize();
  const bmp = img.toBitmap();
  const [cw, ch] = win.getContentSize();
  const px = (x, y) => {
    const i = (Math.min(height - 1, Math.round((y * height) / ch)) * width + Math.min(width - 1, Math.round((x * width) / cw))) * 4;
    return [bmp[i + 2], bmp[i + 1], bmp[i]];
  };
  if (arg('shots')) fs.writeFileSync(path.join(arg('shots'), label.replace(/[^a-z0-9]+/gi, '-') + '.png'), img.toPNG());
  win.destroy();
  check('tint ran without an error', !p.err, p.err || '');
  // the ground right of the last letter, inside the same box
  const beside = (id) => px(p.at[id].x + p.at[id].w + 60, p.at[id].y + p.at[id].h / 2);
  for (const [id, what] of [['railText', 'side column'], ['title', 'gradient chat column'], ['msg', 'masked scroll box'], ['cardText', '::before card'], ['listText', '::after sheet']]) {
    const a = p.at[id];
    // a block's words: the ground at the far end of its line; an inline run: just past it
    const g = id === 'title' || id === 'msg' ? px(a.x + a.w - 40, a.y + a.h / 2) : beside(id);
    const r = ratio(rgb(a.color), g);
    check(`words in the ${what} read on their ground`, r >= 4.5, `${r.toFixed(2)}:1, ink ${rgb(a.color)} on ${g}`);
  }
  const ink = rgb(p.at.msg.color);
  for (const id of ['fadeTop', 'fadeBot']) {
    const a = p.at[id];
    const g = px(a.x + a.w - 40, a.y + (id === 'fadeTop' ? 3 : a.h - 3)); // its solid end
    const r = ratio(ink, g);
    check(`scroll fade ${id} leaves no slab the ink can't be read on`, r >= 4.5, `${r.toFixed(2)}:1 on ${g}`);
  }
  const hero = px(p.at.hero.x + p.at.hero.w - 30, p.at.hero.y + p.at.hero.h - 20);
  check('picture kept: url(...) still set', /url\(/.test(p.at.hero.bgi), p.at.hero.bgi.slice(0, 40));
  check('picture kept: its pixels', near(hero, PIC, 6), String(hero));
  check('words on the picture keep the site\'s colour', near(rgb(p.at.heroText.color), [255, 255, 255], 2), p.at.heroText.color);
  check('avatar (a gradient over a picture) keeps its picture', /url\(/.test(p.at.avatar.bgi) && near(px(p.at.avatar.x + 24, p.at.avatar.y + 24), PIC, 20), p.at.avatar.bgi.slice(0, 60));
  const cta = px(p.at.cta.x + 20, p.at.cta.y + 6);
  check('brand gradient button kept', /gradient\(/.test(p.at.cta.bgi) && sat(cta) > 0.25, `${cta} ${p.at.cta.bgi.slice(0, 30)}`);
  const cr = ratio(rgb(p.at.ctaText.color), cta);
  check('brand button words read on it', cr >= 4.5, `${cr.toFixed(2)}:1`);
  const dot = px(p.at.dot.x + 6, p.at.dot.y + 6);
  check('status dot kept', near(dot, [0, 186, 124], 8), String(dot));
  check('mask icon still sorted as an icon', /^m/.test(p.at.icon.kg || ''), String(p.at.icon.kg));
  check('masked scroll box is not sorted as an icon', !/^m/.test(p.at.scroll.kg || ''), String(p.at.scroll.kg));
}

app.whenReady().then(async () => {
  const srv = require('http').createServer((q, r) => (r.setHeader('content-type', 'text/html; charset=utf-8'), r.end(page(THEMES[q.url.slice(1)] || THEMES.light))));
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + srv.address().port + '/';
  const dark = { a: '14141a', b: 'f2eefc', c: '8ab4ff' };
  const lightLook = { a: 'f4f1ea', b: '1b1b1f', c: '7a3cff' };
  try {
    await run(BASE, 'light site, dark look', 'light', sitelook.palette(dark, false, false), '#14141a');
    await run(BASE, 'dark site, dark look', 'dark', sitelook.palette(dark, false, false), '#14141a');
    await run(BASE, 'dark site, light look', 'dark', sitelook.palette(lightLook, false, false), '#f4f1ea');
    // Clear: the page is see-through; what stands behind it here is a dark desktop
    await run(BASE, 'light site, Clear (dark look over a dark desktop)', 'light', sitelook.palette(dark, false, 'clear'), '#101014');
  } catch (e) {
    fail++;
    console.error('  FAIL run ->', (e && e.stack) || e);
  }
  console.log(`\n${pass} passed, ${fail} failed`);
  app.exit(fail ? 1 : 0);
});
