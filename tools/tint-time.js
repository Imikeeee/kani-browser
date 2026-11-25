// Times what Tint costs, with no window shown and no sound: how long a page takes to show (Tint on, held back as
// Kani holds it, against Tint off), how long Tint's first pass over the page takes, and how much the page stutters
// while it is scrolled and hovered.
//
//   npx electron tools/tint-time.js [--urls=a,b] [--wait=8000] [--lib=<older sitelook.js>]
//
// Each site is loaded once to warm the cache, then off, then tinted. Printed per run: fcp (first words or picture
// on screen; a held-back page counts from when it shows), dcl (the site's scripts read in), tint (Tint's first pass,
// ms), scroll and hover: total ms of long tasks (over 50 ms) and the longest gap between frames.
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const arg = (k, d) => {
  const a = process.argv.find((x) => x.startsWith('--' + k + '='));
  return a ? a.slice(k.length + 3) : d;
};
const sitelook = require(arg('lib') ? path.resolve(arg('lib')) : '../sitelook.js');
const urls = arg('urls', 'https://x.com/elonmusk,https://www.youtube.com/results?search_query=lofi,https://en.wikipedia.org/wiki/Electron,https://www.reddit.com/r/pics/').split(',');
const wait = +arg('wait', 8000);
const [W, H] = [1280, 860];
const pal = sitelook.palette({ a: '5b2bd9', b: 'f2eefc', c: 'f2eefc' }, false, 'clear');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

app.disableHardwareAcceleration();
app.on('window-all-closed', () => {});
let hold = false;
// as Kani's main process answers the tab preload; --hold=1 the way it did before 11-25 (held back, tinted at dom-ready only)
ipcMain.on('page:early', (e) => (e.returnValue = hold && !e.senderFrame.parent ? (arg('hold') ? true : { src: sitelook.source ? sitelook.source() : null, pal }) : false));
ipcMain.on('page:hasAtrium', (e) => (e.returnValue = false));

// in the page: frames and long tasks from now on
const watchJs = `(() => {
  const s = (window.__tt = { long: 0, n: 0, gap: 0, last: performance.now(), on: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) (s.long += e.duration), s.n++; }).observe({ type: 'longtask' });
  const f = (t) => { if (!s.on) return; s.gap = Math.max(s.gap, t - s.last); s.last = t; requestAnimationFrame(f); };
  requestAnimationFrame(f);
  return true;
})()`;
const readJs = `(() => {
  const s = window.__tt; s.on = false;
  return { long: Math.round(s.long), n: s.n, gap: Math.round(s.gap) };
})()`;

async function run(url, tint) {
  hold = tint;
  const win = new BrowserWindow({ show: false, width: W, height: H, transparent: true, frame: false, webPreferences: { offscreen: true, partition: 'tinttime', sandbox: true, contextIsolation: true, backgroundThrottling: false, preload: path.join(__dirname, '..', 'tab-preload.js') } });
  const wc = win.webContents;
  wc.setAudioMuted(true); // never a sound
  wc.setFrameRate(60);
  wc.on('paint', () => {});
  if (arg('trace')) wc.on('console-message', (e) => /KDBG/.test(e.message) && console.log(e.message));
  win.setBackgroundColor(tint ? '#00000000' : '#ffffff');
  let tintMs = null;
  // as Kani: the tint goes on at dom-ready
  wc.on('dom-ready', async () => {
    if (!tint) return;
    await wc.executeJavaScript('window.__t0 = performance.now(); true').catch(() => {});
    await sitelook.apply(wc, 'tint', pal).catch(() => {});
    tintMs = await wc.executeJavaScript('Math.round(performance.now() - window.__t0)').catch(() => null);
  });
  wc.loadURL(url).catch(() => {});
  await sleep(wait);
  const load = await wc
    .executeJavaScript(`(() => {
      const n = performance.getEntriesByType('navigation')[0] || {};
      const p = performance.getEntriesByType('paint').find((e) => e.name === 'first-contentful-paint');
      return { fcp: p ? Math.round(p.startTime) : null, dcl: Math.round(n.domContentLoadedEventEnd || 0), els: document.getElementsByTagName('*').length };
    })()`)
    .catch((e) => ({ err: String(e) }));
  // scroll: 24 notches down over 3.6 s
  await wc.executeJavaScript(watchJs).catch(() => {});
  for (let i = 0; i < 24; i++) (wc.sendInputEvent({ type: 'mouseWheel', x: W / 2, y: H / 2, deltaX: 0, deltaY: -120, canScroll: true }), await sleep(150));
  await sleep(800);
  const scroll = await wc.executeJavaScript(readJs).catch(() => null);
  // hover: the pointer crosses the page in 40 steps over 4 s
  await wc.executeJavaScript(watchJs).catch(() => {});
  for (let i = 0; i < 40; i++) (wc.sendInputEvent({ type: 'mouseMove', x: 40 + ((i * 97) % (W - 80)), y: 120 + ((i * 53) % (H - 200)) }), await sleep(100));
  await sleep(800);
  const hover = await wc.executeJavaScript(readJs).catch(() => null);
  const err = tint ? await wc.executeJavaScript('(window.__kaniTint && window.__kaniTint.err) || ""').catch(() => '') : '';
  win.destroy();
  return { ...load, tint: tintMs, scroll, hover, ...(err ? { err } : {}) };
}

app.whenReady().then(async () => {
  for (const url of urls) {
    await run(url, false); // warms the cache
    const off = await run(url, false);
    const on = await run(url, true);
    const f = (r) => `fcp ${r.fcp} dcl ${r.dcl} els ${r.els}${r.tint != null ? ' tint ' + r.tint : ''} | scroll long ${r.scroll && r.scroll.long}ms/${r.scroll && r.scroll.n} gap ${r.scroll && r.scroll.gap} | hover long ${r.hover && r.hover.long}ms/${r.hover && r.hover.n} gap ${r.hover && r.hover.gap}${r.err ? ' ERR ' + r.err.slice(0, 120) : ''}`;
    console.log('\n' + url + '\n  off : ' + f(off) + '\n  tint: ' + f(on));
  }
  app.exit(0);
});
