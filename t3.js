// Kani's Claude panel talking through T3 Code (PLANS.md, "Claude in Kani"): T3's projects and chats, and messages
// sent into a chat, so a chat started in Kani is the same chat in T3 and the other way round. It uses T3's own
// command line (t3 thread list, show, send, start) and reads the project list from T3's store, read-only.
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const HOME = path.join(os.homedir(), '.t3');
const CLI = path.join(HOME, 'bin', 't3.cmd');
const ID = /^[\w:.%=-]{1,200}$/; // = for --option id=value

// Runs the t3 command with arguments that are only ids and flags; a message always goes in on stdin.
function cli(args, input) {
  return new Promise((done) => {
    if (!fs.existsSync(CLI) || args.some((a) => !ID.test(String(a)))) return done({ code: -1, out: '' });
    const p = spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `"${CLI}" ${args.join(' ')}`], { windowsHide: true, windowsVerbatimArguments: true });
    let out = '';
    let err = '';
    p.stdout.on('data', (c) => (out += c));
    p.stderr.on('data', (c) => (err = (err + c).slice(-2000)));
    const t = setTimeout(() => p.kill(), 60000);
    p.on('error', () => (clearTimeout(t), done({ code: -1, out, err })));
    p.on('close', (code) => (clearTimeout(t), done({ code, out, err })));
    p.stdin.end(input || '');
  });
}
const json = (r) => {
  try {
    return JSON.parse(r.out);
  } catch {
    return null;
  }
};

function projects() {
  try {
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync(path.join(HOME, 'userdata', 'statev2.sqlite'), { readOnly: true });
    try {
      const list = db
        .prepare('select project_id, title, workspace_root from projection_projects where deleted_at is null and archived_at is null order by updated_at desc')
        .all()
        .map((r) => ({ id: r.project_id, title: r.title, root: r.workspace_root, count: 0 }));
      // How many chats each has, counted as T3's sidebar counts them: open ones, not the chats a chat started.
      // T3 keeps them in orchestration_v2_projection_threads (projection_threads is the old, empty table).
      try {
        const n = new Map(
          db
            .prepare("select project_id, count(*) n from orchestration_v2_projection_threads where deleted_at is null and archived_at is null and json_extract(payload_json, '$.settledAt') is null and json_extract(payload_json, '$.lineage.parentThreadId') is null group by project_id")
            .all()
            .map((r) => [r.project_id, r.n]),
        );
        for (const p of list) p.count = n.get(p.id) || 0;
      } catch {}
      return list;
    } finally {
      db.close();
    }
  } catch {
    return [];
  }
}

// Which account, model and effort each run of a chat used, from T3's store, read-only: run id -> { acct, model, effort }
function runs(thread) {
  const out = new Map();
  try {
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync(path.join(HOME, 'userdata', 'statev2.sqlite'), { readOnly: true });
    try {
      for (const r of db.prepare('select run_id, payload_json from orchestration_v2_projection_runs where thread_id = ?').all(thread)) {
        try {
          const p = JSON.parse(r.payload_json);
          const m = p.modelSelection || {};
          const effort = ((m.options || []).find((o) => o.id === 'effort') || {}).value || '';
          out.set(r.run_id, { acct: m.instanceId || p.providerInstanceId || '', model: m.model || '', effort: String(effort) });
        } catch {}
      }
    } finally {
      db.close();
    }
  } catch {}
  return out;
}

// What a chat is stopped on until Sean answers in T3: a command, file change or file read it asked leave for (a chat
// that is not on Full access), or a question. T3's command line can neither answer one nor start a chat on Full
// access (checked 12-03: thread start / send / show / list only), so Kani says so and sends him to T3.
// thread id -> { kind: 'command' | 'file-change' | 'file-read' | 'user_input', n, since, what }, read-only.
const ASKS = { command: 'run a command', 'file-change': 'change a file', 'file-read': 'read a file', user_input: 'ask you a question' };
function pending(thread) {
  const out = new Map();
  try {
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync(path.join(HOME, 'userdata', 'statev2.sqlite'), { readOnly: true });
    try {
      const rows = thread
        ? db.prepare("select thread_id, kind, created_at, payload_json from orchestration_v2_projection_runtime_requests where status = 'pending' and thread_id = ? order by created_at").all(thread)
        : db.prepare("select thread_id, kind, created_at, payload_json from orchestration_v2_projection_runtime_requests where status = 'pending' order by created_at").all();
      for (const r of rows) {
        const has = out.get(r.thread_id);
        if (has) {
          has.n++;
          continue;
        }
        const w = { kind: r.kind, n: 1, since: Date.parse(r.created_at) || 0, wants: ASKS[r.kind] || 'go on', what: '' };
        out.set(r.thread_id, w);
        if (!thread) continue;
        // what it asks leave for: the step of the same call (T3 keeps the command or tool beside its request)
        try {
          const call = (JSON.parse(r.payload_json).nativeRequestRef || {}).nativeId;
          const item = call && db.prepare("select type, payload_json from orchestration_v2_projection_turn_items where thread_id = ? and type != 'approval_request' and json_extract(payload_json, '$.nativeItemRef.nativeId') = ? limit 1").get(thread, call);
          const s = item && step(item.type, JSON.parse(item.payload_json));
          if (s && s.k === 'tool') w.what = cut([s.what, s.text].filter(Boolean).join(' '), 200);
        } catch {}
      }
    } finally {
      db.close();
    }
  } catch {}
  return out;
}

async function threads(project) {
  const list = json(await cli(['thread', 'list', '--project', project, '--json'])) || [];
  const asks = pending();
  return list
    .filter((t) => !t.parentThreadId)
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
    .map((t) => ({ id: t.threadId, title: t.title, status: t.status, waiting: asks.has(t.threadId), model: t.model, at: Date.parse(t.updatedAt) || 0 })); // T3 gives the time as text (it showed NaN h ago)
}

async function show(thread) {
  const j = json(await cli(['thread', 'show', thread, '--messages', '40', '--json']));
  if (!j || !j.thread) return { error: 'That chat could not be read.' };
  const by = runs(thread);
  return {
    title: j.thread.title,
    busy: !!j.thread.activeRunId || j.thread.status === 'running',
    link: j.thread.link,
    // 'full-access' asks for nothing; any other mode may stop to ask (waiting says when it has)
    mode: j.thread.runtimeMode || '',
    waiting: pending(thread).get(thread) || (j.thread.pendingRequestCount ? { kind: '', n: j.thread.pendingRequestCount, since: 0, wants: 'go on', what: '' } : null),
    lane: (() => {
      const l = lane(thread);
      if (l) for (const s of l) if (s.k === 'me') s.by = by.get(s.run) || null;
      return l;
    })(),
    messages: (j.messages || []).filter((m) => m.role === 'user' || m.role === 'assistant').map((m) => ({ who: m.role === 'user' ? 'me' : 'claude', text: String(m.text || ''), by: (m.role === 'user' && by.get(m.runId)) || null })),
  };
}

// Pictures the lane may show: a T3 attachment, a picture Claude looked at, or one it put in its answer. Only paths
// that came out of a chat this way are served (kani-img://f/<n>), never any file on the PC.
const pics = new Map();
const PIC = /\.(png|jpe?g|gif|webp|bmp)$/i;
function pic(file) {
  file = String(file || '').replace(/^\/([a-z])\//i, '$1:/');
  if (!PIC.test(file) || !path.isAbsolute(file)) return null;
  for (const [k, v] of pics) if (v === file) return 'kani-img://f/' + k;
  if (pics.size > 2000) pics.clear();
  const k = String(pics.size + 1);
  pics.set(k, file);
  return 'kani-img://f/' + k;
}
const picFile = (k) => pics.get(String(k)) || null;
// ![alt](C:/path.png) in a message becomes a picture under it, taken out of the words
function picsOut(text) {
  const out = [];
  text = String(text || '').replace(/!\[[^\]]*\]\(<?([^)>]+)>?\)/g, (x, p) => {
    const u = pic(decodeURI(p.trim()));
    return u ? (out.push(u), '') : x;
  });
  return { text: text.trim(), pics: out };
}
const cut = (s, n) => ((s = String(s || '')), s.length > n ? s.slice(0, n) + '…' : s);
const base = (f) => String(f || '').split(/[\\/]/).pop();

// One step of the chat as the lane shows it, or null to leave it out.
function step(t, p) {
  const st = p.status || '';
  if (t === 'user_message') {
    const att = (p.context && p.context.records) || [];
    const files = att.filter((r) => r.kind === 'image' && r.attachmentId).map((r) => pic(path.join(HOME, 'userdata', 'attachments', r.attachmentId + '.' + (String(r.mimeType).split('/')[1] || 'png').replace('jpeg', 'jpg')))).filter(Boolean);
    return { k: 'me', text: String(p.text || ''), pics: files };
  }
  if (t === 'assistant_message') return { k: 'claude', ...picsOut(p.text) };
  if (t === 'reasoning') return p.text ? { k: 'think', text: cut(p.text, 6000), st } : null;
  if (t === 'command_execution') return { k: 'tool', what: 'Ran', text: cut(String(p.input || '').split('\n')[0], 200), more: cut(p.input, 3000), out: cut(p.output, 3000), st };
  if (t === 'file_change') return { k: 'tool', what: 'Edited', text: base(p.fileName), more: cut(p.diffStr, 4000), st };
  if (t === 'web_search') return { k: 'tool', what: 'Searched', text: cut((p.patterns || []).join(', '), 200), st };
  if (t === 'dynamic_tool') {
    const n = String(p.toolName || '').replace(/^mcp__[\w-]+?__/, '');
    const i = p.input || {};
    if (n === 'Read') {
      const u = pic(i.file_path);
      return { k: 'tool', what: u ? 'Looked at' : 'Read', text: base(i.file_path), pics: u ? [u] : [], st };
    }
    const arg = i.pattern || i.file_path || i.skill || i.query || i.description || i.url || i.title || i.label || '';
    return { k: 'tool', what: n.replace(/^t3_/, '').replace(/_/g, ' '), text: cut(typeof arg === 'string' ? arg : '', 160), more: cut(JSON.stringify(i, null, 1), 3000), st };
  }
  if (t === 'subagent') {
    const r = picsOut(p.result);
    return { k: 'helper', title: p.title || 'Helper', st, text: r.text ? cut(r.text, 8000) : '', pics: r.pics, prompt: cut(p.prompt, 3000) };
  }
  if (t === 'notification') return p.summary ? { k: 'event', text: p.summary } : null;
  if (t === 'compaction') return { k: 'event', text: 'Context compacted' };
  if (t === 'error') return { k: 'event', text: (p.title ? p.title + ': ' : '') + ((p.failure && p.failure.message) || '') };
  if (t === 'run_interrupt_result' || t === 'system_notice') return { k: 'event', text: p.message || p.title || '' };
  if (t === 'approval_request') return st === 'waiting' ? { k: 'event', text: 'Waiting for your approval in T3' } : null;
  if (t === 'user_input_request') return { k: 'event', text: (p.questions || []).map((q) => q.question + ' ' + ((p.questionAnswer && p.questionAnswer.answers && p.questionAnswer.answers[q.question]) || '…')).join('\n') };
  return null;
}

// Everything in a chat in order, from T3's store, read-only: what T3 shows in its own lane.
function lane(thread, limit = 400) {
  try {
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync(path.join(HOME, 'userdata', 'statev2.sqlite'), { readOnly: true });
    try {
      const rows = db.prepare('select turn_item_id, type, run_id, payload_json from orchestration_v2_projection_turn_items where thread_id = ? and parent_item_id is null order by ordinal desc limit ?').all(thread, limit).reverse();
      const out = [];
      for (const r of rows) {
        try {
          const s = step(r.type, JSON.parse(r.payload_json));
          if (s) out.push(Object.assign(s, { id: r.turn_item_id, run: r.run_id }));
        } catch {}
      }
      return out;
    } finally {
      db.close();
    }
  } catch {
    return null;
  }
}

async function send(thread, text) {
  const r = await cli(['thread', 'send', thread, '-', '--json'], text);
  return r.code === 0 ? { ok: true } : { error: 'T3 did not take the message.' };
}

// option: the model's reasoning as T3 takes it, e.g. effort=high (Claude) or reasoningEffort=high (Codex); '' for none
async function start(project, text, provider, model, option) {
  const args = ['thread', 'start', project, '-', '--json'];
  if (provider && model) args.push('--provider', provider, '--model', model);
  if (provider && model && option) args.push('--option', option);
  const j = json(await cli(args, text));
  const id = j && (j.threadId || (j.thread && j.thread.threadId));
  return id ? { id } : { error: 'T3 could not start the chat.' };
}

// Which reasoning option a model takes and its levels, asked of T3 itself. T3 checks the project first, so these ask
// in Kani chats (locked), and every ask carries a made-up option, level or model: T3 turns it down before any chat
// starts, and the refusal names the option, then its levels. NEVER send a real value here: that starts a real chat.
// { option: 'thought_level', levels: ['low', 'medium', 'high'] }, { gone: true } for a model T3 does not run, or null.
const probeProject = () => (projects().find((p) => /[\\/]kani-chats[\\/]?$/i.test(p.root || '')) || {}).id || '';
async function levels(provider, model) {
  const where = probeProject();
  if (!where) return null;
  const ask = async (opt) => (await cli(['thread', 'start', where, '-', '--json', '--provider', provider, '--model', model, '--option', opt], 'kani probe')).err;
  const first = await ask('kani_probe=x');
  if (/is not advertised/.test(first)) return { gone: true };
  const named = /supported options: ([\w, -]+)/.exec(first);
  const option = named && named[1].split(/,\s*/).find((o) => /effort|thought|reason/i.test(o));
  if (!option) return named ? { option: '', levels: [] } : null;
  const one = /must be one of: ([\w, -]+)/.exec(await ask(option + '=kani_probe'));
  return one ? { option, levels: one[1].split(/,\s*/).filter((l) => /^[a-z]+$/.test(l) && !/think|code/.test(l)) } : null;
}

// The models an account really runs, as far as T3 names them when asked for one it does not have (it lists the
// first several; levels() then checks each model Kani knows of).
async function models(provider) {
  const where = probeProject();
  if (!where) return [];
  const r = await cli(['thread', 'start', where, '-', '--json', '--provider', provider, '--model', 'kani-probe', '--option', 'kani_probe=x'], 'kani probe');
  const m = /Advertised models: ([\w., -]+?)(?: and \d+ more)?[;.]\s/.exec(r.err || '');
  return m ? m[1].split(/,\s*/).filter((s) => /^[\w.-]{1,80}$/.test(s)) : [];
}

module.exports = { projects, threads, show, send, start, picFile, levels, models };
