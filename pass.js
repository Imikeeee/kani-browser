// Proton Pass. The extension is copied from Vivaldi's install (code only, no vault, no logins)
// into this app's own profile, then loaded like any Chrome extension. You sign in fresh.
const { BrowserWindow, app } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

const ID = 'ghmbeldphafepmbegfdlkpapadhbakde';
let api = null;
let ext = null;
let popup = null;
let info = { state: 'missing', version: '', error: '' };
// True while we are the one telling the extension system about tabs, so it does not echo back.
let telling = false;

const numeric = (a, b) => a.localeCompare(b, undefined, { numeric: true });
const newest = (dir) => {
  try {
    return fs.readdirSync(dir).filter((v) => fs.existsSync(path.join(dir, v, 'manifest.json'))).sort(numeric).pop() || null;
  } catch {
    return null;
  }
};

function localCopy() {
  const home = path.join(app.getPath('userData'), 'extensions', ID);
  const source = process.platform === 'win32'
    ? path.join(process.env.LOCALAPPDATA || '', 'Vivaldi', 'User Data', 'Default', 'Extensions', ID)
    : path.join(os.homedir(), '.config', 'vivaldi', 'Default', 'Extensions', ID);
  const have = newest(home);
  const theirs = newest(source);
  if (theirs && (!have || numeric(theirs, have) > 0)) {
    fs.cpSync(path.join(source, theirs), path.join(home, theirs), { recursive: true });
    fs.rmSync(path.join(home, theirs, '_metadata'), { recursive: true, force: true });
    return path.join(home, theirs);
  }
  return have ? path.join(home, have) : null;
}

let host = null;

async function init(ses, impl) {
  host = impl;
  // --nopass: run without the extension, to tell its effects apart from Kani's own.
  if (process.argv.includes('--nopass')) return;
  try {
    const { ElectronChromeExtensions } = require('electron-chrome-extensions');
    api = new ElectronChromeExtensions({
      session: ses,
      createTab: async (d) => {
        if (process.env.KANI_DEBUG) console.log('pass createTab:', JSON.stringify(d));
        return [impl.createTab(d.url, d.active), impl.getWindow()];
      },
      // An extension asking for a window gets a tab in ours; it may never close our window.
      createWindow: async (d) => {
        if (process.env.KANI_DEBUG) console.log('pass createWindow:', JSON.stringify(d));
        for (const url of [].concat(d.url || [])) impl.createTab(url, true);
        return impl.getWindow();
      },
      removeWindow: () => {},
      selectTab: (wc) => telling || impl.selectTab(wc),
      removeTab: (wc) => impl.removeTab(wc),
    });
    // After the library's preload: make `browser` the same completed API as `chrome` (see pass-preload.js).
    for (const type of ['frame', 'service-worker']) ses.registerPreloadScript({ id: 'kani-pass-' + type, type, filePath: path.join(__dirname, 'pass-preload.js') });
    if (process.env.KANI_DEBUG) ses.serviceWorkers.on('console-message', (_e, m) => console.log('pass worker:', m.level, m.message, m.sourceUrl + ':' + m.lineNumber));
    const dir = localCopy();
    if (!dir) return;
    // An extension joining the session gives every page new loaders, and a request the blocker is still holding
    // back at that moment never arrives (shield.js settle): nothing may be held when this one loads.
    if (impl.settle) await impl.settle();
    const loader = ses.extensions || ses;
    ext = await loader.loadExtension(dir, { allowFileAccess: false });
    info = { state: 'ready', version: ext.version, error: '' };
  } catch (err) {
    info = { state: 'error', version: '', error: String((err && err.message) || err) };
  }
}

const addTab = (wc, win) => {
  if (!api) return;
  telling = true;
  try {
    api.addTab(wc, win);
  } catch {}
  telling = false;
};
const selectTab = (wc) => {
  if (!api) return;
  telling = true;
  try {
    api.selectTab(wc);
  } catch {}
  telling = false;
};

// The Proton Pass panel: a small window under the top strip, gone when you click away.
function openPopup(win, test) {
  if (!ext || !win) return;
  if (popup && !popup.isDestroyed()) return popup.close();
  const b = win.getContentBounds();
  // Wide enough for the list and the item side by side. Drag any edge to resize it; the size is remembered.
  const sizeFile = path.join(app.getPath('userData'), 'pass-size.json');
  let kept = {};
  try {
    kept = JSON.parse(fs.readFileSync(sizeFile, 'utf8'));
  } catch {}
  const width = Math.max(420, Math.min(+kept.width || 720, b.width - 40));
  const height = Math.max(380, Math.min(+kept.height || 640, b.height - 70));
  popup = new BrowserWindow({
    parent: win,
    x: Math.max(b.x + 10, b.x + b.width - width - 150),
    y: b.y + 50,
    width,
    height,
    minWidth: 420,
    minHeight: 380,
    frame: false,
    resizable: true,
    maximizable: false,
    minimizable: false,
    skipTaskbar: true,
    show: false,
    backgroundColor: '#16141c',
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
  const wc = popup.webContents;
  // Links the panel opens (sign in, help pages) become ordinary tabs. Web addresses only, never a new window.
  wc.setWindowOpenHandler(({ url }) => {
    if (process.env.KANI_DEBUG) console.log('pass popup opens:', url.split('?')[0]);
    if (/^https:\/\//i.test(url) && host) host.createTab(url, true);
    return { action: 'deny' };
  });
  wc.on('will-navigate', (e, url) => url.startsWith(`chrome-extension://${ID}/`) || e.preventDefault());
  wc.on('before-input-event', (_e, input) => input.type === 'keyDown' && input.key === 'Escape' && popup && popup.close());
  popup.once('ready-to-show', () => popup.show());
  popup.on('resized', () => {
    if (!popup || popup.isDestroyed()) return;
    const [w, h] = popup.getSize();
    fs.writeFile(sizeFile, JSON.stringify({ width: w, height: h }), () => {});
  });
  popup.on('blur', () => !test && popup && !popup.isDestroyed() && !wc.isDevToolsOpened() && popup.close());
  if (test) {
    wc.on('console-message', (e) => console.log('pass popup:', e.level, e.message, e.sourceId || ''));
    wc.on('did-fail-load', (_e, code, desc, url) => console.log('pass popup failed load:', code, desc, url));
    wc.on('render-process-gone', (_e, d) => console.log('pass popup gone:', d.reason));
    wc.on('will-navigate', (_e, url) => console.log('pass popup wants to go to:', url));
    wc.on('destroyed', () => console.log('pass popup closed'));
    popup.on('close', () => console.log('pass popup close asked'));
    try {
      wc.debugger.attach('1.3');
      wc.debugger.on('message', (_e, method, p) => {
        if (method === 'Runtime.consoleAPICalled') console.log('pass popup log:', p.type, p.args.map((a) => a.value !== undefined ? JSON.stringify(a.value) : a.description || a.type).join(' ').slice(0, 400));
        if (method === 'Runtime.exceptionThrown') console.log('pass popup threw:', JSON.stringify(p.exceptionDetails.exception || p.exceptionDetails).slice(0, 600));
      });
      wc.debugger.sendCommand('Runtime.enable');
    } catch (err) {
      console.log('pass debugger failed:', String(err));
    }
    const sw = wc.session.serviceWorkers;
    console.log('pass workers running:', JSON.stringify(sw.getAllRunning()));
    // The popup hides chrome.* from outside scripts, so the extension's APIs are checked from a blank page of its own.
    const probe = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true } });
    probe.loadURL(`chrome-extension://${ID}/manifest.json`).then(async () => {
      const js = `(async () => { const out = { storage: Object.keys(chrome.storage || {}), tabsCreate: typeof (chrome.tabs || {}).create, windowsCreate: typeof (chrome.windows || {}).create };
        try { await chrome.storage.session.set({ kaniProbe: 1 }); out.session = JSON.stringify(await chrome.storage.session.get('kaniProbe')); } catch (err) { out.session = String(err); }
        return JSON.stringify(out); })()`;
      console.log('pass api:', await probe.webContents.executeJavaScript(js).catch((err) => String(err)));
      probe.destroy();
    }).catch((err) => console.log('pass api probe failed:', String(err)));
  }
  popup.on('closed', () => (popup = null));
  popup.loadURL(`chrome-extension://${ID}/popup.html`);
}

module.exports = { init, addTab, selectTab, openPopup, status: () => info, id: ID, popupWc: () => (popup && !popup.isDestroyed() ? popup.webContents : null) };
