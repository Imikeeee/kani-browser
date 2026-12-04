// Kani's own hover hints. Windows draws its tooltips in a white box wherever it likes (often over the thing you
// are pointing at); these take the look's colours and sit under the thing, or above it when there is no room.
// On Linux/Wayland a window cannot choose its own place, so one full-screen click-through page carries the hint
// and puts it where it belongs inside the page. Elsewhere it is a small window of its own, like a menu.
const { BrowserWindow, screen } = require('electron');
const path = require('path');

let tw = null;
let ready = null;
let turn = 0;
let test = false; // screenshot runs keep the hint off the screen
const overlay = process.platform === 'linux';
let shownDisplay = '';

function make(parent, display) {
  if (overlay) {
    const a = parent.getContentBounds();
    tw = new BrowserWindow({
      parent, width: a.width, height: a.height,
      show: false, frame: false, transparent: true, backgroundColor: '#00000000',
      focusable: false, resizable: false, minimizable: false, maximizable: false,
      skipTaskbar: true, hasShadow: false,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
    });
  } else {
    tw = new BrowserWindow({
      parent, show: false, frame: false, transparent: true, focusable: false, resizable: false, minimizable: false, maximizable: false,
      skipTaskbar: true, hasShadow: false, width: 240, height: 40,
      ...(process.platform === 'linux' ? { type: 'tooltip' } : {}),
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
    });
  }
  tw.setIgnoreMouseEvents(true);
  tw.webContents.on('will-navigate', (e) => e.preventDefault());
  tw.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  tw.on('closed', () => {
    tw = null;
    ready = null;
    shownDisplay = '';
  });
  ready = tw.loadFile(path.join(__dirname, 'ui', 'tip.html'));
}

// box: the thing being pointed at, in the UI's own points { x, y, w, h }. look: { a, b } colours. img: optional data:image URL.
// where: 'button' (under it, or above when there is no room) or 'center' (the middle of its monitor).
async function show(parent, text, box, look, img, where) {
  if (!parent || parent.isDestroyed() || !text) return;
  const pb = parent.getContentBounds();
  // The overlay is a child the size of the parent, so a UI point goes into it unchanged: no screen position needed.
  const display = overlay
    ? screen.getDisplayMatching(parent.getBounds())
    : screen.getDisplayNearestPoint({ x: Math.round(pb.x + box.x), y: Math.round(pb.y + box.y) });
  if (overlay) {
    // A child window keeps the place it was made at when the parent moves, so make a fresh one for each hint.
    if (tw && !tw.isDestroyed()) tw.destroy();
    tw = null;
    ready = null;
    shownDisplay = display.id;
    make(parent, display);
  } else if (!tw || tw.isDestroyed()) make(parent, display);
  else if (tw.getParentWindow() !== parent) tw.setParentWindow(parent);
  const mine = ++turn;
  await ready;
  if (mine !== turn || !tw || tw.isDestroyed()) return;
  const size = await tw.webContents.executeJavaScript(`set(${JSON.stringify({ text: String(text).slice(0, 400), look, img: img || null })})`).catch(() => null);
  if (mine !== turn || !size || !tw || tw.isDestroyed()) return;
  const w = Math.ceil(size.w);
  const h = Math.ceil(size.h);
  if (overlay) {
    let x, y;
    if (where === 'center') {
      x = (pb.width - w) / 2;
      y = (pb.height - h) / 2;
    } else {
      x = box.x + box.w / 2 - w / 2;
      // under it, or above when it would run off the bottom
      y = box.y + box.h + 8;
      if (y + h > pb.height) y = box.y - h - 8;
    }
    x = Math.max(4, Math.min(x, pb.width - w - 4));
    y = Math.max(4, Math.min(y, pb.height - h - 4));
    await tw.webContents.executeJavaScript(`setAt(${Math.round(x)}, ${Math.round(y)})`).catch(() => {});
    if (test) tw.setOpacity(0);
    else if (tw.getOpacity() !== 1) tw.setOpacity(1);
    tw.showInactive();
  } else {
    const sx = pb.x + box.x;
    const sy = pb.y + box.y;
    const area = display.workArea;
    let x, y;
    if (where === 'center') {
      x = area.x + Math.max(4, Math.round((area.width - w) / 2));
      y = area.y + Math.max(4, Math.round((area.height - h) / 2));
    } else {
      x = Math.max(area.x + 4, Math.min(sx + box.w / 2 - w / 2, area.x + area.width - w - 4));
      // under it, or above when it would run off the bottom
      y = sy + box.h + 8 + h > area.y + area.height ? sy - h - 8 : sy + box.h + 8;
    }
    tw.setBounds(test ? { x: -7000, y: -7000, width: w, height: h } : { x: Math.round(x), y: Math.round(y), width: w, height: h });
    tw.showInactive();
  }
}

function hide() {
  turn++;
  if (tw && !tw.isDestroyed() && tw.isVisible()) tw.hide();
}

function close() {
  turn++;
  if (tw && !tw.isDestroyed()) tw.destroy();
  tw = null;
  ready = null;
  shownDisplay = '';
}

const shot = async () => {
  if (!tw || tw.isDestroyed() || !tw.isVisible()) return null;
  if (overlay) {
    const r = await tw.webContents.executeJavaScript('document.getElementById("t").getBoundingClientRect().toJSON()').catch(() => null);
    const img = await tw.webContents.capturePage();
    if (!r) return img.toPNG();
    const d = screen.getAllDisplays().find((x) => x.id === shownDisplay) || screen.getPrimaryDisplay();
    const sf = d.scaleFactor || 1;
    return img
      .crop({ x: Math.round(r.x * sf), y: Math.round(r.y * sf), width: Math.round(r.width * sf), height: Math.round(r.height * sf) })
      .toPNG();
  }
  return (await tw.webContents.capturePage()).toPNG();
};
module.exports = { show, hide, close, shot, setTest: (v) => (test = v) };
