// The live view (main.js agentPip): pictures of the tab a model is working in, with its cursor and a ring laid over
// them. Messages in: look (the tones), tab (which tab, or why none), frame (a picture), act (what the model is doing:
// state, label, x, y, rect in the page's own pixels, vw and vh the page's size in them).
const $ = (s) => document.querySelector(s);
const stage = $('#stage');
const world = $('#world');
const pic = $('#pic');
const ctx = pic.getContext('2d');
const ring = $('#ring');
const cur = $('#cur');
const scan = $('#scan');

const ICON = {
  looking: '<path d="M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8s-2.4 4.5-6.5 4.5S1.5 8 1.5 8z"/><circle cx="8" cy="8" r="2"/>',
  clicking: '<path d="M3.5 2.5l9.5 3.9-4 1.4-1.5 4z"/>',
  typing: '<rect x="1.5" y="4" width="13" height="8.5" rx="1.8"/><path d="M4.3 7h.01M6.8 7h.01M9.2 7h.01M11.7 7h.01M5 10h6"/>',
  thinking: '<path d="M7 2.2l1.3 3.5L11.8 7 8.3 8.3 7 11.8 5.7 8.3 2.2 7l3.5-1.3z"/><path d="M12.3 10.6l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5z"/>',
  idle: '<circle cx="8" cy="8" r="3.2"/>',
};
const WORD = { looking: 'Looking', clicking: 'Clicking', typing: 'Typing', thinking: 'Thinking', idle: 'Idle' };
const svg = (k) => '<svg viewBox="0 0 16 16">' + (ICON[k] || ICON.idle) + '</svg>';
const WHY = {
  none: 'No tab to show yet. It appears here when a model opens or uses one.',
  gone: 'That tab was closed. The next tab a model uses shows here.',
  kept: 'This tab is private or one of Kani’s own, so it is not shown.',
};

let tab = { id: 0, why: 'none' };
let state = 'idle';
let iw = 0; // the picture's own size
let ih = 0;
let fw = 0; // its size fitted into the stage, before zoom
let fh = 0;
let z = 1;
let tx = 0;
let ty = 0;
let follow = true;
let at = null; // where the cursor is, as parts of the page: { x, y } from 0 to 1
let box = null; // the ring, the same way: { x, y, w, h }
let had = false; // a picture of this tab has come

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Lays the picture into the stage: whole at zoom 1, and zoomed in it stays on the cursor (Follow) or where it was
// dragged to. The cursor and ring are placed in the picture's own space, so they move and zoom with it.
function layout(still) {
  const sw = stage.clientWidth;
  const sh = stage.clientHeight;
  if (!iw || !ih || !sw || !sh) return;
  const s0 = Math.min(sw / iw, sh / ih);
  fw = iw * s0;
  fh = ih * s0;
  world.style.width = fw + 'px';
  world.style.height = fh + 'px';
  if (follow && at && z > 1) (tx = sw / 2 - at.x * fw * z), (ty = sh / 2 - at.y * fh * z);
  const W = fw * z;
  const H = fh * z;
  tx = W <= sw ? (sw - W) / 2 : clamp(tx, sw - W, 0);
  ty = H <= sh ? (sh - H) / 2 : clamp(ty, sh - H, 0);
  if (still) {
    stage.classList.add('still');
    clearTimeout(layout.t);
    layout.t = setTimeout(() => stage.classList.remove('still'), 120);
  }
  world.style.transform = `translate(${tx}px, ${ty}px) scale(${z})`;
  document.documentElement.style.setProperty('--inv', String(1 / z));
  stage.classList.toggle('pan', z > 1);
  $('#fit').textContent = z === 1 ? 'Fit' : Math.round(z * 100) + '%';
  $('#out').disabled = z <= 1;
  $('#in').disabled = z >= 6;
  place();
  want();
}
function place() {
  if (at && fw) {
    cur.style.transform = `translate(${at.x * fw}px, ${at.y * fh}px)`;
    // the words keep clear of the edges of what is in sight
    const sx = at.x * fw * z + tx;
    const sy = at.y * fh * z + ty;
    cur.classList.toggle('left', sx > stage.clientWidth - 130);
    cur.classList.toggle('up', sy > stage.clientHeight - 54);
  }
  if (box && fw) {
    const pad = 3 / z;
    Object.assign(ring.style, { left: box.x * fw - pad + 'px', top: box.y * fh - pad + 'px', width: box.w * fw + pad * 2 + 'px', height: box.h * fh + pad * 2 + 'px' });
  }
}
// main is told how wide a picture is worth sending: the stage in real pixels, times the zoom
let wantT = 0;
function want() {
  clearTimeout(wantT);
  wantT = setTimeout(() => window.pip.do({ do: 'want', w: Math.round(stage.clientWidth * devicePixelRatio * Math.min(z, 3)) }), 250);
}

function zoomTo(nz, px, py) {
  nz = clamp(Math.round(nz * 100) / 100, 1, 6);
  if (nz === z) return;
  // the point under the pointer (or the middle) stays where it is
  const cx = px == null ? stage.clientWidth / 2 : px;
  const cy = py == null ? stage.clientHeight / 2 : py;
  tx = cx - ((cx - tx) / z) * nz;
  ty = cy - ((cy - ty) / z) * nz;
  z = nz;
  layout();
}
function setFollow(on) {
  follow = on;
  $('#follow').classList.toggle('on', on);
  $('#follow').setAttribute('aria-pressed', String(on));
  if (on) layout();
}

function draw() {
  document.body.className = [state, had ? '' : 'blank', had && tab.id && !tab.shown && !tab.mine ? 'stale' : ''].filter(Boolean).join(' ');
  $('#ico').innerHTML = svg(state);
  $('#curico').innerHTML = svg(state);
  $('#curword').textContent = WORD[state] || '';
  let host = '';
  try {
    host = tab.url ? new URL(tab.url).host.replace(/^www\./, '') || 'this PC' : '';
  } catch {}
  $('#place').textContent = host;
  $('.who').title = tab.id ? (tab.title || host) + '\nDrag to move' : 'Drag to move';
  $('#empty').textContent = tab.id ? (tab.shown || tab.mine ? 'Waiting for the first picture of this tab.' : 'This tab is in the background. Jump to tab to watch it.') : tab.why === 'off' ? `This tab is on ${tab.off}, which is kept off limits to models.` : WHY[tab.why] || WHY.none;
  const note = $('#note');
  note.hidden = !document.body.classList.contains('stale');
  note.textContent = 'In the background: this is the last picture. Jump to tab to watch it.';
  $('#jump').disabled = !tab.id;
}

let rippleT = 0;
function act(ev) {
  if (ev.fresh) {
    had = false;
    at = box = null;
    cur.classList.remove('on');
    ring.classList.remove('on');
  }
  state = WORD[ev.state] ? ev.state : 'idle';
  $('#label').textContent = ev.label || (state === 'idle' ? 'Idle' : WORD[state]);
  clearTimeout(rippleT);
  const live = state !== 'thinking' && state !== 'idle';
  if (state === 'looking') {
    scan.classList.remove('go');
    void scan.offsetWidth;
    scan.classList.add('go');
  }
  const sized = ev.vw > 0 && ev.vh > 0;
  if (sized && ev.x != null && ev.y != null) {
    const first = !at;
    at = { x: clamp(ev.x / ev.vw, 0, 1), y: clamp(ev.y / ev.vh, 0, 1) };
    // the first time it appears where it is; after that it glides
    cur.classList.toggle('jump', first);
    if (first) void cur.offsetWidth;
    cur.classList.add('on');
    if (state === 'clicking') rippleT = setTimeout(ripple, first ? 80 : 520);
  }
  if (sized && ev.rect) {
    const first = !ring.classList.contains('on');
    box = { x: ev.rect.x / ev.vw, y: ev.rect.y / ev.vh, w: ev.rect.w / ev.vw, h: ev.rect.h / ev.vh };
    ring.classList.toggle('jump', first);
    if (first) void ring.offsetWidth;
    ring.classList.add('on');
  } else if (live || state === 'idle') {
    // a new step with nothing to ring (a scroll, a read), or a long quiet: the old ring would be round the wrong thing
    ring.classList.remove('on');
    box = null;
  }
  if (state === 'idle') cur.classList.remove('on');
  else if (at) cur.classList.add('on');
  draw();
  layout();
  requestAnimationFrame(() => (cur.classList.remove('jump'), ring.classList.remove('jump')));
}
function ripple() {
  if (!at || !fw) return;
  for (const cls of ['ripple', 'ripple b']) {
    const r = document.createElement('div');
    r.className = cls;
    r.style.left = at.x * fw + 'px';
    r.style.top = at.y * fh + 'px';
    world.append(r);
    setTimeout(() => r.remove(), 800);
  }
}

// Each picture is drawn when it has been read; one that comes while another is being read waits, and only the
// newest of those is kept.
let reading = false;
let next = null;
async function frame(jpg) {
  if (reading) return void (next = jpg);
  reading = true;
  try {
    const bmp = await createImageBitmap(new Blob([jpg], { type: 'image/jpeg' }));
    const resized = bmp.width !== pic.width || bmp.height !== pic.height;
    if (resized) (pic.width = bmp.width), (pic.height = bmp.height);
    const shape = !iw || Math.abs(bmp.width / bmp.height - iw / ih) > 0.002;
    ctx.drawImage(bmp, 0, 0);
    bmp.close();
    iw = pic.width;
    ih = pic.height;
    if (!had) (had = true), draw(), layout(true);
    else if (shape) layout(true);
  } catch {}
  reading = false;
  if (next) {
    const n = next;
    next = null;
    frame(n);
  }
}

window.pip.on((m) => {
  if (m.t === 'look') {
    const six = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
    for (const k of ['a', 'b', 'c']) if (six(m[k])) document.documentElement.style.setProperty('--' + k, m[k]);
    document.documentElement.classList.toggle('glass', !!m.glass);
    if (m.glass) document.documentElement.style.setProperty('--wash', (six(m.a) && six(m.b) ? washFor(m.a, m.b) : 86) + '%');
  } else if (m.t === 'tab') {
    if (!m.id) (had = false), (at = box = null), cur.classList.remove('on'), ring.classList.remove('on'), (state = 'idle'), ($('#label').textContent = 'Live view');
    tab = m;
    draw();
  } else if (m.t === 'frame') frame(m.jpg);
  else if (m.t === 'act') act(m);
});

$('#out').onclick = () => zoomTo(z / 1.25);
$('#in').onclick = () => zoomTo(z * 1.25);
$('#fit').onclick = () => zoomTo(1);
$('#follow').onclick = () => setFollow(!follow);
$('#jump').onclick = () => window.pip.do({ do: 'jump' });
$('#stop').onclick = () => window.pip.do({ do: 'stop' });
$('#close').onclick = () => window.pip.do({ do: 'close' });
stage.addEventListener('dblclick', () => zoomTo(z === 1 ? 2 : 1));
// the wheel zooms on the pointer; dragging a zoomed picture moves it. Either one means he is looking for himself,
// so Follow lets go.
stage.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const r = stage.getBoundingClientRect();
    if (follow && e.deltaY < 0) setFollow(false);
    zoomTo(z * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX - r.left, e.clientY - r.top);
  },
  { passive: false },
);
stage.addEventListener('pointerdown', (e) => {
  if (z <= 1 || e.button !== 0) return;
  const from = { x: e.clientX, y: e.clientY, tx, ty };
  let moved = false;
  stage.setPointerCapture(e.pointerId);
  const move = (m) => {
    if (!moved && Math.hypot(m.clientX - from.x, m.clientY - from.y) < 3) return;
    if (!moved) (moved = true), stage.classList.add('panning'), follow && setFollow(false);
    tx = from.tx + m.clientX - from.x;
    ty = from.ty + m.clientY - from.y;
    layout();
  };
  const up = () => {
    stage.classList.remove('panning');
    stage.removeEventListener('pointermove', move);
    stage.removeEventListener('pointerup', up);
    stage.removeEventListener('pointercancel', up);
  };
  stage.addEventListener('pointermove', move);
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', up);
});
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.key === 'Escape') window.pip.do({ do: 'close' });
  else if (e.key === '+' || e.key === '=') zoomTo(z * 1.25);
  else if (e.key === '-') zoomTo(z / 1.25);
  else if (e.key === '0') zoomTo(1);
  else if (e.key === 'f' || e.key === 'F') setFollow(!follow);
  else if (e.key === 'j' || e.key === 'J') window.pip.do({ do: 'jump' });
  else if (z > 1 && e.key.startsWith('Arrow')) {
    if (follow) setFollow(false);
    const d = 60;
    if (e.key === 'ArrowLeft') tx += d;
    if (e.key === 'ArrowRight') tx -= d;
    if (e.key === 'ArrowUp') ty += d;
    if (e.key === 'ArrowDown') ty -= d;
    layout();
  }
});
new ResizeObserver(() => layout(true)).observe(stage);
setFollow(true);
draw();
