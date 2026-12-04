// Kani's own hover hints. Windows draws its tooltips in a white box wherever it likes (often over the thing you
// are pointing at); these take the look's colours and sit under the thing, or above it when there is no room.
// Like menus, a hint is a small window of its own, because pages are native views that sit above the UI.
// It never takes the focus and the pointer goes straight through it.
const { BrowserWindow, screen } = require('electron');
const path = require('path');

let tw = null;
let ready = null;
let turn = 0;
let test = false; // screenshot runs keep the hint off the screen

function make(parent) {
  tw = new BrowserWindow({
    parent, show: false, frame: false, transparent: true, focusable: false, resizable: false, minimizable: false, maximizable: false,
    skipTaskbar: true, hasShadow: false, width: 240, height: 40,
    ...(process.platform === 'linux' ? { type: 'tooltip' } : {}),
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
  tw.setIgnoreMouseEvents(true);
  tw.webContents.on('will-navigate', (e) => e.preventDefault());
  tw.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  tw.on('closed', () => {
    tw = null;
    ready = null;
  });
  ready = tw.loadFile(path.join(__dirname, 'ui', 'tip.html'));
}

// box: the thing being pointed at, in screen points { x, y, w, h }. look: { a, b } colours. img: optional data:image URL.
async function show(parent, text, box, look, img) {
  if (!parent || parent.isDestroyed() || !text) return;
  const mine = ++turn;
  if (!tw || tw.isDestroyed()) make(parent);
  else if (tw.getParentWindow() !== parent) tw.setParentWindow(parent);
  await ready;
  if (mine !== turn || !tw || tw.isDestroyed()) return;
  const size = await tw.webContents.executeJavaScript(`set(${JSON.stringify({ text: String(text).slice(0, 400), look, img: img || null })})`).catch(() => null);
  if (mine !== turn || !size || !tw || tw.isDestroyed()) return;
  const area = screen.getDisplayNearestPoint({ x: Math.round(box.x), y: Math.round(box.y) }).workArea;
  const w = Math.ceil(size.w);
  const h = Math.ceil(size.h);
  const x = Math.max(area.x + 4, Math.min(box.x + box.w / 2 - w / 2, area.x + area.width - w - 4));
  // under it, or above when it would run off the bottom
  const y = box.y + box.h + 8 + h > area.y + area.height ? box.y - h - 8 : box.y + box.h + 8;
  tw.setBounds(test ? { x: -7000, y: -7000, width: w, height: h } : { x: Math.round(x), y: Math.round(y), width: w, height: h });
  tw.showInactive();
}

function hide() {
  turn++;
  if (tw && !tw.isDestroyed() && tw.isVisible()) tw.hide();
}

const shot = async () => (tw && !tw.isDestroyed() && tw.isVisible() ? (await tw.webContents.capturePage()).toPNG() : null);
module.exports = { show, hide, shot, setTest: (v) => (test = v) };
