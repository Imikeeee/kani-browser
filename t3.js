// Kani's Claude panel talking through T3 Code (PLANS.md, "Claude in Kani"): T3's projects and chats, and messages
// sent into a chat, so a chat started in Kani is the same chat in T3 and the other way round. It uses T3's own
// command line (t3 thread list, show, send, start) and reads the project list from T3's store, read-only.
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const HOME = path.join(os.homedir(), '.t3');
const CLI = path.join(HOME, 'bin', 't3.cmd');
const ID = /^[\w:.%-]{1,200}$/;

// Runs the t3 command with arguments that are only ids and flags; a message always goes in on stdin.
function cli(args, input) {
  return new Promise((done) => {
    if (!fs.existsSync(CLI) || args.some((a) => !ID.test(String(a)))) return done({ code: -1, out: '' });
    const p = spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `"${CLI}" ${args.join(' ')}`], { windowsHide: true, windowsVerbatimArguments: true });
    let out = '';
    p.stdout.on('data', (c) => (out += c));
    const t = setTimeout(() => p.kill(), 60000);
    p.on('error', () => (clearTimeout(t), done({ code: -1, out })));
    p.on('close', (code) => (clearTimeout(t), done({ code, out })));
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

async function threads(project) {
  const list = json(await cli(['thread', 'list', '--project', project, '--json'])) || [];
  return list
    .filter((t) => !t.parentThreadId)
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
    .map((t) => ({ id: t.threadId, title: t.title, status: t.status, model: t.model, at: t.updatedAt }));
}

async function show(thread) {
  const j = json(await cli(['thread', 'show', thread, '--messages', '40', '--json']));
  if (!j || !j.thread) return { error: 'That chat could not be read.' };
  const by = runs(thread);
  return {
    title: j.thread.title,
    busy: !!j.thread.activeRunId || j.thread.status === 'running',
    link: j.thread.link,
    messages: (j.messages || []).filter((m) => m.role === 'user' || m.role === 'assistant').map((m) => ({ who: m.role === 'user' ? 'me' : 'claude', text: String(m.text || ''), by: (m.role === 'user' && by.get(m.runId)) || null })),
  };
}

async function send(thread, text) {
  const r = await cli(['thread', 'send', thread, '-', '--json'], text);
  return r.code === 0 ? { ok: true } : { error: 'T3 did not take the message.' };
}

async function start(project, text, provider, model) {
  const args = ['thread', 'start', project, '-', '--json'];
  if (provider && model) args.push('--provider', provider, '--model', model);
  const j = json(await cli(args, text));
  const id = j && (j.threadId || (j.thread && j.thread.threadId));
  return id ? { id } : { error: 'T3 could not start the chat.' };
}

module.exports = { projects, threads, show, send, start };
