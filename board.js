// Shared live Agent Board state for Kani (kani-board://live).
// Linearizable single source of truth for multiplayer agent cursors, pinned findings,
// cross-agent replies, and spatial connections. Driven by real MCP tool calls (kani-mcp.js)
// and direct human interaction in the kani-board://live tab.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PALETTE = [
  '#2563eb', // Cobalt
  '#d97706', // Amber
  '#059669', // Emerald
  '#dc2626', // Vermilion
  '#7c3aed', // Violet
  '#0891b2', // Teal
  '#db2777', // Magenta
  '#4f46e5', // Indigo
  '#65a30d', // Moss
  '#ea580c', // Terracotta
];

let storeFile = null;
let saveTimer = null;
let rev = 1;
const agents = new Map(); // id -> { id, name, role, color, x, y, status, thought, tab, updatedAt }
let cards = []; // [{ id, agentId, agentName, color, kind, title, body, url, x, y, parentId, tab, createdAt, updatedAt, replies: [] }]
let edges = []; // [{ id, from, to, label, agentId, createdAt }]
const listeners = new Set(); // Set<fn(snapshot)>

const uid = (p) => p + '_' + crypto.randomBytes(4).toString('hex');
const colorFor = (id) => {
  let h = 0;
  const s = String(id || 'agent');
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length];
};
const clampStr = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const validColor = (c) => (typeof c === 'string' && /^#[0-9a-f]{3,8}$/i.test(c.trim()) ? c.trim() : '');
const cleanSteps = (list) => {
  if (!Array.isArray(list)) return [];
  let sawActive = false;
  return list.slice(0, 8).map((s) => {
    let st = ['pending', 'active', 'done', 'warn'].includes(s && s.state) ? s.state : 'pending';
    if (st === 'active') {
      if (sawActive) st = 'pending';
      else sawActive = true;
    }
    return { text: clampStr(s && s.text, 120), state: st };
  });
};

function snapshot() {
  const now = Date.now();
  // Keep agents seen in the last 30 minutes (or any agent currently marked active)
  const list = [...agents.values()].filter((a) => now - a.updatedAt < 30 * 60000);
  return { rev, agents: list, cards, edges };
}

function broadcast() {
  rev++;
  scheduleSave();
  const snap = snapshot();
  for (const fn of listeners) {
    try { fn(snap); } catch {}
  }
  return snap;
}

function scheduleSave() {
  if (!storeFile) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      const data = JSON.stringify({ rev, cards, edges, agents: [...agents.values()] }, null, 2);
      const tmp = storeFile + '.tmp';
      fs.writeFileSync(tmp, data, 'utf8');
      fs.renameSync(tmp, storeFile);
    } catch {}
  }, 250);
}

function init(userDataDir) {
  if (!userDataDir) return;
  storeFile = path.join(userDataDir, 'board.json');
  try {
    if (!fs.existsSync(storeFile)) return;
    const raw = JSON.parse(fs.readFileSync(storeFile, 'utf8'));
    if (Array.isArray(raw.cards)) cards = raw.cards;
    if (Array.isArray(raw.edges)) edges = raw.edges;
    if (Array.isArray(raw.agents)) {
      for (const a of raw.agents) if (a && a.id) agents.set(a.id, a);
    }
    if (Number.isFinite(raw.rev)) rev = raw.rev;
  } catch {}
}

function autoPlace(parentId) {
  if (parentId) {
    const p = cards.find((c) => c.id === parentId);
    if (p) {
      const siblings = cards.filter((c) => c.parentId === parentId).length;
      return { x: Math.round(p.x + 340), y: Math.round(p.y + siblings * 210 - 60) };
    }
  }
  const n = cards.length;
  const col = n % 3;
  const row = Math.floor(n / 3);
  return { x: 120 + col * 340, y: 110 + row * 230 };
}

function upsertAgent(opts = {}) {
  const id = clampStr(opts.agent || opts.agentId || opts.name || 'agent', 48) || 'agent';
  const prev = agents.get(id);
  const name = clampStr(opts.name || (prev && prev.name) || id, 48);
  const role = clampStr(opts.role !== undefined ? opts.role : (prev && prev.role) || '', 48);
  const color = validColor(opts.color) || (prev && prev.color) || colorFor(id);
  const x = Number.isFinite(opts.x) ? Math.round(opts.x) : (prev ? prev.x : 220 + (agents.size % 4) * 180);
  const y = Number.isFinite(opts.y) ? Math.round(opts.y) : (prev ? prev.y : 160 + Math.floor(agents.size / 4) * 140);
  const status = clampStr(opts.status || (prev && prev.status) || 'working', 24);
  const thought = clampStr(opts.thought !== undefined ? opts.thought : (prev && prev.thought) || '', 160);
  const tab = Number.isFinite(opts.tab) ? opts.tab : (prev ? prev.tab : null);
  const entry = { id, name, role, color, x, y, status, thought, tab, updatedAt: Date.now() };
  agents.set(id, entry);
  return entry;
}

function updateCursor(opts = {}) {
  const a = upsertAgent(opts);
  broadcast();
  return { ok: true, agent: a, rev };
}

function pinCard(opts = {}) {
  const title = clampStr(opts.title, 140);
  const body = clampStr(opts.body, 2000);
  if (!title && !body) return { error: 'Card needs a title or body.' };
  const kind = ['finding', 'hypothesis', 'question', 'link', 'note'].includes(opts.kind) ? opts.kind : 'finding';
  const url = typeof opts.url === 'string' && /^https?:\/\//i.test(opts.url.trim()) ? opts.url.trim().slice(0, 1000) : '';
  const parentId = clampStr(opts.parentId, 40) || null;
  const pos = Number.isFinite(opts.x) && Number.isFinite(opts.y) ? { x: Math.round(opts.x), y: Math.round(opts.y) } : autoPlace(parentId);
  const a = upsertAgent({
    agent: opts.agent || opts.agentId || 'You',
    name: opts.name || opts.agent || 'You',
    role: opts.role,
    color: opts.color,
    x: pos.x + 140,
    y: pos.y + 32,
    status: opts.status || 'pinned',
    thought: opts.thought || (title ? 'Pinned: ' + title.slice(0, 60) : 'Pinned a note'),
    tab: opts.tab,
  });
  const now = Date.now();
  const card = {
    id: uid('c'),
    agentId: a.id,
    agentName: a.name,
    color: a.color,
    kind,
    title: title || body.slice(0, 60),
    body,
    url,
    trace: clampStr(opts.trace, 180),
    steps: cleanSteps(opts.steps),
    x: pos.x,
    y: pos.y,
    parentId,
    tab: Number.isFinite(opts.tab) ? opts.tab : null,
    createdAt: now,
    updatedAt: now,
    replies: [],
  };
  cards.push(card);
  if (parentId && cards.some((c) => c.id === parentId)) {
    edges.push({ id: uid('e'), from: parentId, to: card.id, label: clampStr(opts.edgeLabel, 40), agentId: a.id, createdAt: now });
  }
  broadcast();
  return { ok: true, card, rev };
}

function replyCard(opts = {}) {
  const card = cards.find((c) => c.id === opts.cardId);
  if (!card) return { error: 'Card not found: ' + String(opts.cardId || '') };
  const text = clampStr(opts.text, 1200);
  if (!text) return { error: 'Reply text is required.' };
  const a = upsertAgent({
    agent: opts.agent || opts.agentId || 'You',
    name: opts.name || opts.agent || 'You',
    color: opts.color,
    x: card.x + 240,
    y: card.y + 60,
    status: 'replied',
    thought: text.slice(0, 80),
  });
  const reply = { id: uid('r'), agentId: a.id, agentName: a.name, color: a.color, text, at: Date.now() };
  card.replies.push(reply);
  card.updatedAt = reply.at;
  broadcast();
  return { ok: true, cardId: card.id, reply, rev };
}

function connectCards(opts = {}) {
  const from = cards.find((c) => c.id === opts.from);
  const to = cards.find((c) => c.id === opts.to);
  if (!from || !to) return { error: 'Both from and to card ids must exist.' };
  if (from.id === to.id) return { error: 'Cannot connect a card to itself.' };
  const label = clampStr(opts.label, 48);
  const exists = edges.find((e) => e.from === from.id && e.to === to.id && e.label === label);
  if (exists) return { ok: true, edge: exists, rev };
  const a = opts.agent ? upsertAgent({ agent: opts.agent, x: Math.round((from.x + to.x) / 2), y: Math.round((from.y + to.y) / 2), status: 'linked', thought: label || 'Connected findings' }) : null;
  const edge = {
    id: uid('e'),
    from: from.id,
    to: to.id,
    label,
    text: clampStr(opts.text, 220),
    agentId: a ? a.id : 'You',
    color: (a && a.color) || from.color || '#2d5bff',
    pulseAt: Date.now(),
    createdAt: Date.now(),
  };
  edges.push(edge);
  broadcast();
  return { ok: true, edge, rev };
}

function updateCard(opts = {}) {
  const card = cards.find((c) => c.id === opts.cardId || c.id === opts.id);
  if (!card) return { error: 'Card not found.' };
  if (typeof opts.title === 'string' && opts.title.trim()) card.title = clampStr(opts.title, 140);
  if (typeof opts.body === 'string') card.body = clampStr(opts.body, 2000);
  if (typeof opts.trace === 'string') card.trace = clampStr(opts.trace, 180);
  if (typeof opts.url === 'string' && /^https?:\/\//i.test(opts.url.trim())) card.url = opts.url.trim().slice(0, 1000);
  if (Array.isArray(opts.steps)) card.steps = cleanSteps(opts.steps);
  card.updatedAt = Date.now();
  broadcast();
  return { ok: true, card, rev };
}

function moveCard(opts = {}) {
  const card = cards.find((c) => c.id === opts.id);
  if (!card || !Number.isFinite(opts.x) || !Number.isFinite(opts.y)) return { error: 'Invalid card move.' };
  card.x = Math.round(opts.x);
  card.y = Math.round(opts.y);
  card.updatedAt = Date.now();
  broadcast();
  return { ok: true, rev };
}

function deleteCard(opts = {}) {
  const idx = cards.findIndex((c) => c.id === opts.id);
  if (idx < 0) return { error: 'Card not found.' };
  cards.splice(idx, 1);
  edges = edges.filter((e) => e.from !== opts.id && e.to !== opts.id);
  broadcast();
  return { ok: true, rev };
}

function clearBoard() {
  cards = [];
  edges = [];
  agents.clear();
  broadcast();
  return { ok: true, rev };
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

async function serve(req, opts = {}) {
  const u = new URL(req.url);
  const p = u.pathname || '/';
  const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

  if (req.method === 'GET' && p === '/api/state') return json({ ...snapshot(), look: opts.getLook ? opts.getLook() : null });
  if (req.method === 'GET' && p === '/api/stream') {
    const enc = new TextEncoder();
    let fn = null;
    let ping = null;
    const stream = new ReadableStream({
      start(ctrl) {
        const send = (snap) => {
          try { ctrl.enqueue(enc.encode('data: ' + JSON.stringify({ ...snap, look: opts.getLook ? opts.getLook() : null }) + '\n\n')); } catch {}
        };
        send(snapshot());
        fn = send;
        listeners.add(fn);
        ping = setInterval(() => {
          try { ctrl.enqueue(enc.encode(': keepalive\n\n')); } catch {}
        }, 15000);
      },
      cancel() {
        if (fn) listeners.delete(fn);
        clearInterval(ping);
      },
    });
    return new Response(stream, { headers: { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache', connection: 'keep-alive' } });
  }

  if (req.method === 'POST' && p.startsWith('/api/')) {
    let body = {};
    try { body = await req.json(); } catch {}
    if (p === '/api/pin') return json(pinCard(body));
    if (p === '/api/update') return json(updateCard(body));
    if (p === '/api/reply') return json(replyCard(body));
    if (p === '/api/move') return json(moveCard(body));
    if (p === '/api/connect') return json(connectCards(body));
    if (p === '/api/delete') return json(deleteCard(body));
    if (p === '/api/clear') return json(clearBoard());
    if (p === '/api/cursor') return json(updateCursor(body));
    if (p === '/api/open') {
      if (opts.openUrl && typeof body.url === 'string' && /^https?:\/\//i.test(body.url)) opts.openUrl(body.url);
      return json({ ok: true });
    }
    return json({ error: 'Unknown endpoint' }, 404);
  }

  // Static UI files from ui/board.*
  const fileMap = { '/': 'board.html', '/board.html': 'board.html', '/board.js': 'board.js', '/board.css': 'board.css' };
  const target = fileMap[p];
  if (!target) return new Response('Not found', { status: 404 });
  const abs = path.join(__dirname, 'ui', target);
  try {
    const content = fs.readFileSync(abs);
    return new Response(content, { headers: { 'content-type': MIME[path.extname(target)] || 'application/octet-stream', 'cache-control': 'no-store' } });
  } catch {
    return new Response('Missing board asset', { status: 404 });
  }
}

module.exports = { init, snapshot, updateCursor, pinCard, updateCard, replyCard, connectCards, moveCard, deleteCard, clearBoard, serve };
