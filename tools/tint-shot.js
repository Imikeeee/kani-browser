// Pictures Tint on a website without showing any window (Sean games on this PC): the page is rendered off screen,
// its see-through parts kept, and each picture is laid over a stand-in desktop by tools/tint-shot.py.
//
//   npx electron tools/tint-shot.js --url=https://x.com/elonmusk --out=<dir> --tones=aefb00,0e140f;5b2bd9,f2eefc
//     [--see=clear|planet|none] [--theme=dark|follow|light] [--wait=9000] [--size=1280,860] [--probe=<file.js>] [--early=1] [--hover=x,y;x,y]
//
// It loads the page in the first look, then switches through the others the way Kani does (themeSource, then the
// tint), taking a picture just after each switch and once it has settled. Last, it plays a site that resets its own
// page colour (X does this after a reload) and pictures that. --theme=follow is how Kani told sites light or dark
// before 11-25 (from the ground of the look); dark is how it does now while Tint is on.
const { app, BrowserWindow, ipcMain, nativeTheme } = require('electron');
const fs = require('fs');
const path = require('path');
// --lib=<file>: another sitelook.js, to picture an older Tint beside the new one
const sitelook = require(process.argv.find((x) => x.startsWith('--lib=')) ? require('path').resolve(process.argv.find((x) => x.startsWith('--lib=')).slice(6)) : '../sitelook.js');

const arg = (k, d) => {
  const a = process.argv.find((x) => x.startsWith('--' + k + '='));
  return a ? a.slice(k.length + 3) : d;
};
const url = arg('url', 'https://x.com/elonmusk');
const out = arg('out', path.join(process.cwd(), 'tint-shot'));
const see = arg('see', 'clear');
const theme = arg('theme', 'dark');
const wait = +arg('wait', 9000);
const [W, H] = arg('size', '1280,860').split(',').map(Number);
const looks = arg('tones', 'aefb00,0e140f;5b2bd9,f2eefc;f4f1ea,1c1c1c').split(';').map((s) => s.split(','));
fs.mkdirSync(out, { recursive: true });

// --glass=r,g,b: the colour Kani read off Clear's glass (main.js readGlassNow), which bars and pop-outs are made from
const glassArg = arg('glass') ? arg('glass').split(',').map(Number) : null;
const pal = (t) => ({ ...sitelook.palette({ a: t[0], b: t[1], c: t[2] || t[1] }, false, see === 'none' ? false : see), ...(glassArg && see === 'clear' ? { glass: glassArg } : {}) });
const lightHex = (h) => {
  const c = sitelook.palette({ a: h, b: h }, false).a;
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] >= 128;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

app.disableHardwareAcceleration();
app.on('window-all-closed', () => {});
const early = arg('early') === '1';
// what Kani's main process answers the tab preload
ipcMain.on('page:early', (e) => (e.returnValue = !e.senderFrame.parent && { src: sitelook.source ? sitelook.source() : null, pal: pal(looks[0]) }));
ipcMain.on('page:hasAtrium', (e) => (e.returnValue = false)); // a page opened again closes its first window; that is not the end
app.whenReady().then(async () => {
  // (A WebContentsView in a hidden window, as Kani has it, paints nothing to picture: hence an off-screen window.)
  let win;
  let wc;
  let frame = null;
  let navs = 0;
  const open = () => {
    if (win) win.destroy();
    win = new BrowserWindow({ show: false, width: W, height: H, transparent: true, frame: false, webPreferences: { offscreen: true, partition: 'tintshot', sandbox: true, contextIsolation: true, backgroundThrottling: false, ...(early ? { preload: path.join(__dirname, '..', 'tab-preload.js') } : {}) } });
    wc = win.webContents;
    wc.setAudioMuted(true); // never a sound: Sean may be in a game or a call
    wc.setFrameRate(30);
    frame = null;
    navs = 0;
    wc.on('paint', (e, dirty, img) => (frame = img));
    // as Kani's lookOn: the view under a see-through page paints nothing
    wc.on('dom-ready', () => (win.setBackgroundColor(see === 'none' ? '#ffffff' : '#00000000'), sitelook.apply(wc, 'tint', pal(looks[0]))));
    const t0 = Date.now();
    wc.on('did-start-navigation', (e) => e.isMainFrame && !e.isSameDocument && (navs++, console.log('nav', Date.now() - t0, 'ms', e.url.slice(0, 90)), win.setBackgroundColor(see === 'none' ? '#ffffff' : '#00000000')));
    wc.loadURL(url).catch((e) => console.log('load:', e.message));
  };
  const shot = async (name) => {
    await sleep(60);
    if (!frame || frame.isEmpty()) return console.log('shot: no frame', name);
    fs.writeFileSync(path.join(out, name + '.png'), frame.toPNG());
    console.log('shot:', name);
  };
  const tell = (t) => {
    nativeTheme.themeSource = theme === 'light' ? 'light' : theme === 'follow' ? (lightHex(t[0]) ? 'light' : 'dark') : 'dark'; // light: a site that stays light whatever it is told (YouTube set to its Light theme)
  };
  tell(looks[0]);
  open();
  // --early=1: Kani's tab preload too, which holds a tinted page back until its tint is on; the load is pictured as it goes
  if (early) for (const ms of [150, 300, 500, 800, 1200, 1800]) (await sleep(ms - (ms > 150 ? [150, 300, 500, 800, 1200, 1800][[150, 300, 500, 800, 1200, 1800].indexOf(ms) - 1] : 0)), await shot('00-load-' + String(ms).padStart(4, '0')));
  await sleep(wait);
  // A page that reloads itself (YouTube, to take the theme it is told) comes back on an opaque ground in an off-screen
  // window, which Kani's views do not: it is opened again in a new window, its cookies now saying the theme.
  if (navs > 1) (open(), await sleep(wait));
  await shot('0-settled');
  // --hover=x,y;x,y: the pointer rests on each point in turn (inside the off-screen page only), pictured after 400 ms
  for (const [n, p] of (arg('hover') ? arg('hover').split(';') : []).entries()) {
    const [x, y] = p.split(',').map(Number);
    wc.sendInputEvent({ type: 'mouseMove', x, y });
    await sleep(400);
    await shot('0' + (n + 1) + '-hover-' + x + '-' + y);
  }
  if (arg('hover')) (wc.sendInputEvent({ type: 'mouseMove', x: W - 30, y: H - 30 }), await sleep(500), await shot('08-hover-left'));
  // --probe=<file>: a script run in the page once it has settled; what it returns is printed
  if (arg('probe')) console.log('probe:', JSON.stringify(await wc.executeJavaScript(fs.readFileSync(arg('probe'), 'utf8')).catch((e) => String(e)), null, 1));
  for (let i = 1; i < looks.length; i++) {
    tell(looks[i]);
    sitelook.apply(wc, 'tint', pal(looks[i]));
    await shot(i + '-a-at-once');
    await sleep(250);
    await shot(i + '-b-quarter-second');
    await sleep(1500);
    await shot(i + '-c-settled');
  }
  // the site sets its page colour again (its own theme's), as X does once its app has started
  await wc.executeJavaScript("document.body.style.backgroundColor = getComputedStyle(document.body).backgroundColor === 'rgb(255, 255, 255)' ? 'rgb(254, 254, 254)' : 'rgb(0, 0, 0)'; true").catch(() => {});
  await sleep(400);
  await shot('9-site-reset-its-ground');
  const err = await wc.executeJavaScript('(window.__kaniTint && window.__kaniTint.err) || ""').catch(() => '');
  if (err) console.log('tint error:', err);
  fs.writeFileSync(path.join(out, 'looks.json'), JSON.stringify({ see, looks }));
  app.exit(0);
});
