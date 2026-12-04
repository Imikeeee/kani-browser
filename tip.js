// Kani's own hover hints. Windows draws its tooltips in a white box wherever it likes (often over the thing you
// are pointing at); these take the look's colours and sit under the thing, or above it when there is no room.
// A hint lives in the window itself (a WebContentsView over the page), so it follows the window as it moves and
// needs no screen position; Windows and macOS keep the small window of their own, like a menu.
const { BrowserWindow, WebContentsView, screen } = require('electron');
const path = require('path');

let tw = null; // the small window on Windows/macOS
let view = null; // the in-window hint on Linux
let parentWin = null; // the window the view belongs to
let ready = null;
let visible = false;
let turn = 0;
let test = false; // screenshot runs keep the hint off the screen
const overlay = process.platform === 'linux';

function dropView() {
  if (view && !view.webContents.isDestroyed()) {
    try {
      parentWin && parentWin.contentView.removeChildView(view);
    } catch {}
    try {
      view.webContents.close();
    } catch {}
  }
  view = null;
  parentWin = null;
  ready = null;
}

function make(parent) {
  if (overlay) {
    const v = new WebContentsView({ webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
    v.setBackgroundColor('#00000000');
    parent.contentView.addChildView(v);
    // Kept ready but out of sight, so the first hint is as quick as the next one.
    v.setBounds({ x: 0, y: 0, width: 1, height: 1 });
    v.setVisible(false);
    v.webContents.on('will-navigate', (e) => e.preventDefault());
    v.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    v.webContents.on('destroyed', () => {
      if (view === v) {
        view = null;
        parentWin = null;
      }
    });
    view = v;
    parentWin = parent;
    ready = v.webContents.loadFile(path.join(__dirname, 'ui', 'tip.html'));
    return;
  }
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

// Load the hint before it is first needed, so a hint opens on the same frame as the hover.
function prepare(parent) {
  if (!parent || parent.isDestroyed()) return;
  if (overlay) {
    if (!view || parentWin !== parent || view.webContents.isDestroyed()) {
      dropView();
      make(parent);
    }
    return;
  }
  if (!tw || tw.isDestroyed()) make(parent);
  else if (tw.getParentWindow() !== parent) tw.setParentWindow(parent);
}

// box: the thing being pointed at, in the UI's own points { x, y, w, h }. look: { a, b } colours. img: optional data:image URL.
// where: 'button' (under it, or above when there is no room) or 'center' (the middle of its monitor).
async function show(parent, text, box, look, img, where) {
  if (!parent || parent.isDestroyed() || !text) return;
  if (overlay) {
    if (!view || parentWin !== parent || view.webContents.isDestroyed()) {
      dropView();
      make(parent);
    }
    const mine = ++turn;
    await ready;
    if (mine !== turn || !view || view.webContents.isDestroyed()) return;
    const size = await view.webContents.executeJavaScript(`set(${JSON.stringify({ text: String(text).slice(0, 400), look, img: img || null })})`).catch(() => null);
    if (mine !== turn || !size || !view || view.webContents.isDestroyed()) return;
    const pb = parent.getContentBounds();
    const w = Math.ceil(size.w);
    const h = Math.ceil(size.h);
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
    // a tab's view is added above the last one, so bring the hint back to the top
    try {
      parent.contentView.removeChildView(view);
    } catch {}
    parent.contentView.addChildView(view);
    view.setBounds({ x: Math.round(x), y: Math.round(y), width: w, height: h });
    visible = !test;
    view.setVisible(visible);
    return;
  }
  const pb = parent.getContentBounds();
  const display = screen.getDisplayNearestPoint({ x: Math.round(pb.x + box.x), y: Math.round(pb.y + box.y) });
  if (!tw || tw.isDestroyed()) make(parent);
  else if (tw.getParentWindow() !== parent) tw.setParentWindow(parent);
  const mine = ++turn;
  await ready;
  if (mine !== turn || !tw || tw.isDestroyed()) return;
  const size = await tw.webContents.executeJavaScript(`set(${JSON.stringify({ text: String(text).slice(0, 400), look, img: img || null })})`).catch(() => null);
  if (mine !== turn || !size || !tw || tw.isDestroyed()) return;
  const area = display.workArea;
  const w = Math.ceil(size.w);
  const h = Math.ceil(size.h);
  const sx = pb.x + box.x;
  const sy = pb.y + box.y;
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

function hide() {
  turn++;
  visible = false;
  if (overlay) {
    if (view && !view.webContents.isDestroyed()) view.setVisible(false);
    return;
  }
  if (tw && !tw.isDestroyed() && tw.isVisible()) tw.hide();
}

function close() {
  turn++;
  visible = false;
  if (overlay) {
    dropView();
    return;
  }
  if (tw && !tw.isDestroyed()) tw.destroy();
  tw = null;
  ready = null;
}

const shot = async () => {
  if (overlay) {
    if (!visible || !view || view.webContents.isDestroyed()) return null;
    return (await view.webContents.capturePage()).toPNG();
  }
  if (!tw || tw.isDestroyed() || !tw.isVisible()) return null;
  return (await tw.webContents.capturePage()).toPNG();
};
module.exports = { show, hide, close, prepare, shot, setTest: (v) => (test = v) };
