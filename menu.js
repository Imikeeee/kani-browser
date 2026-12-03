// Kani's own menus. Windows draws its menus in its own grey; these are drawn by Kani in the colours of the
// look you picked. Pages are native views that sit above the UI, so a menu is its own small window on top.
// One window, made once and reused. It only ever receives labels and sends back which row was picked.
const { BrowserWindow, ipcMain, screen } = require('electron');
const path = require('path');

let mw = null;
let ready = null;
let sfx = () => {}; // main says how a menu makes a sound
let cur = null; // { picks: Map(key -> fn), onClose, at: {x, y} }
let test = false;
let look = { a: '#141615', b: '#e8ece9', c: '#aefb00' };
let hex = null; // the ground and ink as plain hex, when the UI has said: the menu page works out how dense its glass must be
// Clear, on Windows: the menu is a pane of Windows' own blurred glass (acrylic) with the look as a wash over it. Any
// other time it is a solid box drawn by the page in a see-through window. Tried 11-30: Windows rounds the corners of
// an acrylic window and gives it a shadow only when the window is not made see-through (transparent: false with a
// clear background colour); a see-through window with acrylic keeps square corners, glass showing past the box.
let glass = false;

const ROLES = { cut: 'Cut', copy: 'Copy', paste: 'Paste', selectAll: 'Select all' };
const safeColour = (v) => (typeof v === 'string' && v.length < 240 && /^[#a-z0-9 ().,%+*\/\-]+$/i.test(v) ? v : null);

function setLook(l) {
  const next = { a: safeColour(l && l.a), b: safeColour(l && l.b), c: safeColour(l && l.c) };
  if (next.a && next.b && next.c) look = next;
  const six = (v) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : null);
  const t = (l && l.tones) || {};
  hex = six(t.a) && six(t.b) ? { a: t.a, b: t.b } : null;
}

// The material is given to the window as it is made: one made for the other kind goes, and the next menu makes its own.
function setGlass(on) {
  on = !!on && process.platform === 'win32';
  if (on === glass) return;
  glass = on;
  if (cur) close();
  if (mw && !mw.isDestroyed()) mw.destroy();
  mw = null;
  ready = null;
}

function make(parent) {
  const w = (mw = new BrowserWindow({
    parent,
    show: false,
    frame: false,
    ...(glass ? { transparent: false, backgroundColor: '#00000000', backgroundMaterial: 'acrylic', hasShadow: true } : { transparent: true, hasShadow: false }),
    resizable: false,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    width: 240,
    height: 120,
    webPreferences: { preload: path.join(__dirname, 'menu-preload.js'), sandbox: true, contextIsolation: true, nodeIntegration: false },
  }));
  mw.webContents.on('will-navigate', (e) => e.preventDefault());
  mw.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mw.on('blur', () => close());
  mw.on('closed', () => {
    if (mw !== w) return;
    mw = null;
    ready = null;
  });
  ready = mw.loadFile(path.join(__dirname, 'ui', 'menu.html'));
  const mine = (e) => mw && e.sender === mw.webContents;
  ipcMain.removeAllListeners('menu:size');
  ipcMain.removeAllListeners('menu:pick');
  ipcMain.removeAllListeners('menu:hover');
  ipcMain.removeAllListeners('menu:close');
  // The page says how big the menu came out; it is placed at the pointer, kept on the screen, then shown.
  ipcMain.on('menu:size', (e, w, h) => {
    if (!mine(e) || !cur) return;
    const area = screen.getDisplayNearestPoint(cur.at).workArea;
    const width = Math.max(120, Math.min(Math.ceil(w), 420));
    const height = Math.max(30, Math.min(Math.ceil(h), area.height - 16));
    const x = Math.max(area.x + 4, Math.min(cur.at.x, area.x + area.width - width - 4));
    const y = Math.max(area.y + 4, Math.min(cur.at.y, area.y + area.height - height - 4));
    // Screenshot runs keep the menu off the screen and never take the focus.
    if (test) {
      const p = test === 'screen' && mw.getParentWindow();
      const pb = p && p.getContentBounds();
      mw.setBounds(pb ? { x: pb.x + 48, y: pb.y + 56, width, height } : { x: -7000, y: -7000, width, height });
      if (!mw.isVisible()) mw.showInactive();
      return;
    }
    mw.setBounds({ x: Math.round(x), y: Math.round(y), width, height });
    if (!mw.isVisible()) mw.show();
  });
  ipcMain.on('menu:pick', (e, key) => {
    if (!mine(e) || !cur) return;
    const fn = cur.picks.get(String(key));
    sfx('menuPick');
    close(true);
    if (fn) fn();
  });
  ipcMain.on('menu:hover', (e, key) => {
    if (!mine(e) || !cur) return;
    const fn = cur.hovers.get(String(key));
    if (fn) fn();
  });
  ipcMain.on('menu:close', (e) => mine(e) && close());
}

function close(picked) {
  const was = cur;
  cur = null;
  const parent = mw && !mw.isDestroyed() ? mw.getParentWindow() : null;
  if (mw && !mw.isDestroyed() && mw.isVisible()) mw.hide();
  if (!test && picked && parent && !parent.isDestroyed()) {
    parent.focus();
    parent.webContents.focus();
  }
  if (was && was.onClose) was.onClose(!!picked);
}

// template: the same shape Electron's menus take (label, click, enabled, type: 'separator', role, submenu),
// plus hint (small text on the right), head (a quiet line that cannot be picked) and dot (a colour mark before the label).
// opts: at {x, y} in screen points (default: the pointer), target (webContents that cut/copy/paste act on), onClose.
async function popup(parent, template, opts = {}) {
  if (!parent || parent.isDestroyed()) return;
  if (cur) close();
  if (!mw || mw.isDestroyed()) make(parent);
  else if (mw.getParentWindow() !== parent) mw.setParentWindow(parent);
  sfx('menuOpen');
  const picks = new Map();
  const hovers = new Map(); // key -> what to show while the pointer rests on that row (a preview)
  const conv = (list, trail) =>
    (list || []).filter(Boolean).map((it, i) => {
      const key = trail + i;
      if (it.type === 'separator') return { sep: true };
      if (it.role && ROLES[it.role]) {
        picks.set(key, () => opts.target && !opts.target.isDestroyed() && opts.target[it.role]());
        return { key, label: ROLES[it.role] };
      }
      // a row of colour swatches: each one picks (and, rested on, previews) like a row of its own
      if (Array.isArray(it.swatches))
        return {
          key,
          swatches: it.swatches.map((s, j) => {
            const k = key + ':' + j;
            if (s.click) picks.set(k, s.click);
            if (s.hover) hovers.set(k, s.hover);
            return { key: k, label: String(s.label || '').slice(0, 30), color: /^#[0-9a-f]{3,8}$/i.test(s.color) ? s.color : '#888', on: !!s.on };
          }),
        };
      const row = { key, label: String(it.label || '').slice(0, 90), off: it.enabled === false, hint: it.hint ? String(it.hint).slice(0, 24) : '', head: !!it.head };
      // dot: a small round mark before the label (a workspace's colour); true takes the look's accent
      if (it.dot) row.dot = /^#[0-9a-f]{3,8}$/i.test(it.dot) ? it.dot : true;
      if (Array.isArray(it.submenu)) row.sub = conv(it.submenu, key + '.');
      else if (it.click) picks.set(key, it.click);
      if (it.hover) hovers.set(key, it.hover);
      return row;
    });
  let rows = conv(template, '');
  // No line first, last, or twice in a row.
  rows = rows.filter((r, i) => !r.sep || (i > 0 && i < rows.length - 1 && !rows[i - 1].sep));
  if (!rows.length) return opts.onClose && opts.onClose(false);
  cur = { picks, hovers, onClose: opts.onClose, at: opts.at || screen.getCursorScreenPoint() };
  const mine = cur;
  await ready;
  if (cur !== mine || !mw) return;
  mw.webContents.send('menu:show', { rows, look, glass, hex });
}

const shot = async () => (mw && mw.isVisible() ? (await mw.webContents.capturePage()).toPNG() : null);
const open = (key) => mw && mw.webContents.executeJavaScript(`(() => { const i = flat.findIndex((f) => f.r.label.startsWith(${JSON.stringify(key)})); if (i >= 0) go(i); })()`);
module.exports = { popup, setLook, setGlass, close, shot, open, isOpen: () => !!cur, setTest: (v) => (test = v), setSfx: (fn) => (sfx = fn) };
