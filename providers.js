// AI providers for Kani: the endpoints and keys the panel and its tasks can talk to. This is the part that is not
// Claude: any OpenAI-compatible server (DeepSeek, OpenRouter, Groq, Ollama, LM Studio, llama.cpp, vLLM) and the
// OpenCode that is already on this PC. Keys are kept in the profile, encrypted with the OS keyring when there is one,
// and are never sent to the pages or the UI: the UI only learns whether a key is there.
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { safeStorage } = require('electron');
const { execFile } = require('child_process');

// Presets the wizard shows. baseUrl is exactly what goes before /chat/completions and /models.
const PRESETS = [
  {
    id: 'deepseek',
    name: 'DeepSeek',
    kind: 'openai',
    baseUrl: 'https://api.deepseek.com/v1',
    needsKey: true,
    context: 128000,
    image: false,
    models: ['deepseek-chat', 'deepseek-reasoner'],
    hint: 'DeepSeek’s own API. Get a key at platform.deepseek.com.',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    kind: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1',
    needsKey: true,
    context: 128000,
    image: true,
    models: [],
    hint: 'One key for many models, DeepSeek among them. openrouter.ai/keys.',
  },
  {
    id: 'groq',
    name: 'Groq',
    kind: 'openai',
    baseUrl: 'https://api.groq.com/openai/v1',
    needsKey: true,
    context: 128000,
    image: false,
    models: [],
    hint: 'Very fast open models. console.groq.com/keys.',
  },
  {
    id: 'ollama',
    name: 'Ollama',
    kind: 'openai',
    baseUrl: 'http://127.0.0.1:11434/v1',
    needsKey: false,
    local: true,
    context: 32768,
    image: true,
    models: [],
    hint: 'A model already pulled in Ollama. Ollama must be running.',
  },
  {
    id: 'lmstudio',
    name: 'LM Studio',
    kind: 'openai',
    baseUrl: 'http://127.0.0.1:1234/v1',
    needsKey: false,
    local: true,
    context: 32768,
    image: true,
    models: [],
    hint: 'LM Studio’s local server, started in its Developer tab.',
  },
  {
    id: 'llamacpp',
    name: 'llama.cpp',
    kind: 'openai',
    baseUrl: 'http://127.0.0.1:8080/v1',
    needsKey: false,
    local: true,
    context: 32768,
    image: false,
    models: [],
    hint: 'llama-server with --port 8080.',
  },
  {
    id: 'vllm',
    name: 'vLLM',
    kind: 'openai',
    baseUrl: 'http://127.0.0.1:8000/v1',
    needsKey: false,
    local: true,
    context: 32768,
    image: false,
    models: [],
    hint: 'vLLM’s OpenAI-compatible server.',
  },
  {
    id: 'custom',
    name: 'Custom',
    kind: 'openai',
    baseUrl: '',
    needsKey: true,
    context: 128000,
    image: false,
    models: [],
    hint: 'Any OpenAI-compatible endpoint: the base URL ends before /chat/completions.',
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    kind: 'opencode',
    baseUrl: '',
    needsKey: false,
    local: true,
    context: 200000,
    image: true,
    models: [],
    hint: 'Uses the OpenCode already installed here: its models, its sign-in, and only Kani’s browser tools.',
  },
];

let FILE = '';
let cache = null;

const init = (file) => {
  FILE = file;
  cache = null;
};

function load() {
  if (cache) return cache;
  let raw = {};
  try {
    raw = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch {}
  cache = { providers: Array.isArray(raw.providers) ? raw.providers.filter((p) => p && typeof p === 'object') : [] };
  return cache;
}

function save() {
  const dir = path.dirname(FILE);
  try {
    fs.mkdirSync(dir, { recursive: true });
  } catch {}
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify({ version: 1, providers: load().providers }, null, 1), { mode: 0o600 });
  fs.renameSync(tmp, FILE);
}

// The OS keyring when it is there (KDE Wallet, GNOME Keyring); otherwise a plain key in a file only the user can read.
function enc(text) {
  const s = String(text || '');
  if (!s) return {};
  try {
    if (safeStorage && safeStorage.isEncryptionAvailable()) return { keyEnc: safeStorage.encryptString(s).toString('base64') };
  } catch {}
  return { key: s };
}
function dec(p) {
  if (!p) return '';
  if (p.keyEnc) {
    try {
      return safeStorage.decryptString(Buffer.from(p.keyEnc, 'base64'));
    } catch {}
  }
  return String(p.key || '');
}

const now = () => new Date().toISOString();
const clean = (v, n = 400) => String(v == null ? '' : v).trim().slice(0, n);
const one = (v) => v && typeof v === 'object';
const safeHeaders = (h) => {
  const out = {};
  for (const [k, v] of Object.entries(one(h) ? h : {})) {
    const name = clean(k, 80);
    if (!name || !/^[\w-]+$/.test(name)) continue;
    out[name] = clean(v, 400);
  }
  return out;
};
const safeModels = (list) => [...new Set((Array.isArray(list) ? list : []).map((m) => clean(m, 120)).filter((m) => /^[\w./:#@+-]{1,120}$/.test(m)))];

function publicOne(p) {
  return {
    id: p.id,
    name: p.name,
    kind: p.kind,
    baseUrl: p.baseUrl || '',
    model: p.model || '',
    models: Array.isArray(p.models) ? p.models : [],
    context: Number(p.context) || 0,
    image: !!p.image,
    local: !!p.local,
    needsKey: !!p.needsKey,
    hasKey: !!dec(p),
    note: p.note || '',
    createdAt: p.createdAt || '',
    updatedAt: p.updatedAt || '',
  };
}

function list() {
  return load().providers.map(publicOne);
}
function presets() {
  return PRESETS.map((p) => ({ ...p, models: [...(p.models || [])] }));
}
function raw(id) {
  return load().providers.find((p) => p.id === id) || null;
}
function get(id) {
  const p = raw(id);
  if (!p) return null;
  return { ...publicOne(p), key: dec(p), headers: one(p.headers) ? { ...p.headers } : {} };
}
function active(id) {
  return raw(id);
}

function add(input) {
  const i = one(input) ? input : {};
  const preset = PRESETS.find((p) => p.id === clean(i.preset, 40)) || null;
  const kind = clean(i.kind, 20) === 'opencode' ? 'opencode' : 'openai';
  const baseUrl = clean(i.baseUrl, 500).replace(/\/+$/, '');
  const name = clean(i.name, 40) || (preset && preset.name) || 'AI';
  if (kind === 'openai' && !/^https?:\/\//i.test(baseUrl)) return { error: 'The base URL must start with http:// or https://.' };
  const id = 'p_' + crypto.randomBytes(5).toString('hex');
  const models = safeModels(i.models);
  const p = {
    id,
    name,
    kind,
    baseUrl,
    model: clean(i.model, 120) || models[0] || '',
    models,
    context: Math.max(0, Math.min(2_000_000, Number(i.context) || (preset && preset.context) || 128000)),
    image: i.image == null ? !!(preset && preset.image) : !!i.image,
    local: i.local == null ? !!((preset && preset.local) || /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])/i.test(baseUrl)) : !!i.local,
    needsKey: i.needsKey == null ? !!(preset && preset.needsKey) : !!i.needsKey,
    headers: safeHeaders(i.headers),
    note: clean(i.note, 200),
    ...enc(i.key || i.apiKey),
    createdAt: now(),
    updatedAt: now(),
  };
  load().providers.push(p);
  save();
  return { provider: publicOne(p) };
}

function update(id, input) {
  const p = raw(id);
  if (!p) return { error: 'No such provider.' };
  const i = one(input) ? input : {};
  if ('name' in i) p.name = clean(i.name, 40) || p.name;
  if ('baseUrl' in i) {
    const u = clean(i.baseUrl, 500).replace(/\/+$/, '');
    if (p.kind === 'openai' && u && !/^https?:\/\//i.test(u)) return { error: 'The base URL must start with http:// or https://.' };
    p.baseUrl = u;
  }
  if ('model' in i) p.model = clean(i.model, 120);
  if ('models' in i) p.models = safeModels(i.models);
  if ('context' in i) p.context = Math.max(0, Math.min(2_000_000, Number(i.context) || 0));
  if ('image' in i) p.image = !!i.image;
  if ('local' in i) p.local = !!i.local;
  if ('needsKey' in i) p.needsKey = !!i.needsKey;
  if ('headers' in i) p.headers = safeHeaders(i.headers);
  if ('note' in i) p.note = clean(i.note, 200);
  // A key given as '' (or null) clears it; leaving the field out keeps the one there.
  if ('key' in i || 'apiKey' in i) {
    const k = i.key != null ? i.key : i.apiKey;
    delete p.key;
    delete p.keyEnc;
    Object.assign(p, enc(k));
  }
  p.updatedAt = now();
  save();
  return { provider: publicOne(p) };
}

function remove(id) {
  const list = load().providers;
  const i = list.findIndex((p) => p.id === id);
  if (i < 0) return { error: 'No such provider.' };
  list.splice(i, 1);
  save();
  return { ok: true };
}

const headersOf = (p) => ({
  'content-type': 'application/json',
  ...(p.key ? { authorization: 'Bearer ' + p.key } : {}),
  ...(one(p.headers) ? p.headers : {}),
});
const urlOf = (p, tail) => String(p.baseUrl || '').replace(/\/+$/, '') + tail;

async function getJson(url, headers, ms = 20000) {
  const res = await fetch(url, { method: 'GET', headers, signal: AbortSignal.timeout(ms) });
  const text = await res.text();
  let body = null;
  try {
    body = JSON.parse(text);
  } catch {}
  if (!res.ok) {
    const why = (body && (body.error?.message || body.error || body.message)) || text.slice(0, 300) || res.statusText;
    throw new Error(res.status + ' ' + why);
  }
  return body;
}
async function postJson(url, headers, body, ms = 30000) {
  const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {}
  if (!res.ok) {
    const why = (data && (data.error?.message || data.error || data.message)) || text.slice(0, 300) || res.statusText;
    throw new Error(res.status + ' ' + why);
  }
  return data;
}
const idsOf = (body) => {
  const arr = Array.isArray(body && body.data) ? body.data : Array.isArray(body && body.models) ? body.models : [];
  return safeModels(arr.map((m) => (typeof m === 'string' ? m : m && (m.id || m.name || m.model))));
};

const OPENCODE = () => {
  const own = path.join(os.homedir(), '.opencode', 'bin', 'opencode');
  try {
    if (fs.existsSync(own)) return own;
  } catch {}
  return 'opencode';
};

function opencodeModels(ms = 25000) {
  return new Promise((done) => {
    execFile(OPENCODE(), ['models'], { timeout: ms, maxBuffer: 4e6, windowsHide: true }, (err, stdout, stderr) => {
      if (err) return done({ error: String((stderr || err.message || '').trim().split('\n').pop() || 'OpenCode did not answer.').slice(0, 300) });
      const models = safeModels(String(stdout || '').split(/\r?\n/));
      done({ models });
    });
  });
}

// A provider object from what the wizard has typed, before it is saved. An existing id keeps its stored key unless
// the form gives a new one (an empty key clears it).
function fromInput(input) {
  const i = one(input) ? input : {};
  const preset = PRESETS.find((p) => p.id === clean(i.preset, 40)) || null;
  const stored = i.id ? raw(i.id) : null;
  const kind = clean(i.kind, 20) === 'opencode' ? 'opencode' : 'openai';
  return {
    id: clean(i.id, 40) || 'draft',
    name: clean(i.name, 40) || (preset && preset.name) || 'AI',
    kind,
    baseUrl: clean(i.baseUrl, 500).replace(/\/+$/, ''),
    model: clean(i.model, 120),
    models: safeModels(i.models),
    context: Math.max(0, Math.min(2_000_000, Number(i.context) || (preset && preset.context) || 128000)),
    image: i.image == null ? !!(preset && preset.image) : !!i.image,
    headers: safeHeaders(i.headers),
    key: 'key' in i || 'apiKey' in i ? String(i.key != null ? i.key : i.apiKey || '') : stored ? dec(stored) : '',
  };
}

async function modelsOf(p) {
  if (!p) return { error: 'No such provider.' };
  if (p.kind === 'opencode') {
    const r = await opencodeModels();
    if (r.error) return r;
    return { models: r.models };
  }
  try {
    const body = await getJson(urlOf(p, '/models'), headersOf(p));
    return { models: idsOf(body) };
  } catch (e) {
    return { error: String(e.message || e).slice(0, 400) };
  }
}

async function testOf(p) {
  if (!p) return { ok: false, error: 'No such provider.' };
  if (p.kind === 'opencode') {
    const r = await opencodeModels();
    if (r.error) return { ok: false, error: r.error };
    if (!r.models.length) return { ok: false, error: 'OpenCode is installed, but it lists no models. Sign in with `opencode auth login`.' };
    const model = p.model || r.models[0];
    return { ok: true, models: r.models, model, note: r.models.includes(model) ? '' : 'That model is not in OpenCode’s list.' };
  }
  if (!p.baseUrl) return { ok: false, error: 'No base URL.' };
  try {
    const body = await getJson(urlOf(p, '/models'), headersOf(p));
    const list = idsOf(body);
    return { ok: true, models: list, note: list.length ? '' : 'Connected, but it lists no models.' };
  } catch (e1) {
    // Some servers (and some keys) have no /models: a one-token chat is the real test.
    try {
      await postJson(urlOf(p, '/chat/completions'), headersOf(p), { model: p.model || undefined, messages: [{ role: 'user', content: 'hi' }], max_tokens: 1 });
      return { ok: true, models: p.models || [], note: 'Chat works; this server does not list its models.' };
    } catch (e2) {
      return { ok: false, error: String((e2 && e2.message) || (e1 && e1.message) || e1).slice(0, 400) };
    }
  }
}

const models = (id) => (get(id) ? modelsOf(get(id)) : { error: 'No such provider.' });
const test = (id) => (get(id) ? testOf(get(id)) : { ok: false, error: 'No such provider.' });
const modelsDraft = (input) => modelsOf(fromInput(input));
const testDraft = (input) => testOf(fromInput(input));

module.exports = { init, list, presets, get, raw, active, add, update, remove, models, test, modelsDraft, testDraft, headersOf, urlOf, OPENCODE };
