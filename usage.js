// How much of each Claude plan is left this week, per account (KS, SK), for the Claude panel. Each account's
// sign-in is read from its own Claude Code folder, here in the main process only, and sent nowhere but to
// Anthropic, which is what Claude Code and T3 do too. Only the numbers go to the UI; the sign-in never does.
const fs = require('fs');
const os = require('os');
const path = require('path');

const cache = new Map(); // home -> { at, out }

async function one(home) {
  const hit = cache.get(home);
  if (hit && Date.now() - hit.at < 60000) return hit.out;
  let out;
  try {
    const cred = JSON.parse(fs.readFileSync(path.join(home, '.credentials.json'), 'utf8')).claudeAiOauth || {};
    if (!cred.accessToken) throw new Error('none');
    const r = await fetch('https://api.anthropic.com/api/oauth/usage', {
      headers: { Authorization: 'Bearer ' + cred.accessToken, 'anthropic-beta': 'oauth-2025-04-20' },
      signal: AbortSignal.timeout(10000),
    });
    if (r.status === 401) out = { error: 'Signed out. Open Claude once on this account.' };
    else if (!r.ok) out = { error: 'Anthropic did not answer.' };
    else {
      const j = await r.json();
      out = {
        limits: (Array.isArray(j.limits) ? j.limits : []).map((l) => ({
          name: (l.scope && l.scope.model && l.scope.model.display_name) || (l.kind === 'weekly_all' ? 'All models' : l.group === 'session' ? 'This session' : String(l.kind || '')),
          left: Math.max(0, Math.min(100, 100 - (+l.percent || 0))),
          resets: l.resets_at || '',
          week: l.group === 'weekly',
        })),
      };
    }
  } catch {
    out = { error: 'No sign-in found for this account.' };
  }
  cache.set(home, { at: Date.now(), out });
  return out;
}

// accounts: [{ id, name, home, driver }] as chat.options() gives them. Antigravity asks its own CLI; Codex has no numbers here.
function usage(accounts) {
  const of = (a) => (a.driver === 'antigravity' ? antigravity() : a.driver === 'codex' ? { error: 'Kani cannot see what Codex has left.' } : one(a.home || path.join(os.homedir(), '.claude')));
  return Promise.all(accounts.map(async (a) => ({ id: a.id, name: a.name, ...(await of(a)) })));
}

// Antigravity's limits, from its own CLI: `agy -p /usage` prints one tab-separated line per limit
// (group, limit, "71%", reset time). agy asks Google itself; no sign-in is read here. Kept five minutes,
// and its log goes to one temp file so asking often leaves nothing behind.
let ag = null;
function antigravity() {
  if (ag && Date.now() - ag.at < 300000) return ag.p;
  const p = new Promise((done) => {
    const exe = path.join(process.env.LOCALAPPDATA || '', 'agy', 'bin', 'agy.exe');
    const log = path.join(os.tmpdir(), 'agy-usage.log');
    require('child_process').execFile(exe, ['-p', '/usage', '--print-timeout', '30s', '--log-file', log],
      { timeout: 40000, windowsHide: true }, (err, stdout) => {
        const short = (g) => g.replace(/\s+models?$/i, '').replace(/ and /, ' & ');
        const limits = String(stdout || '').split(/\r?\n/).map((s) => s.split('\t').map((c) => c.trim()))
          .filter((c) => c.length >= 4 && /^\d+%$/.test(c[2]))
          .map(([group, kind, pct, resets]) => {
            const weekly = /^weekly limit remaining$/i.test(kind), fiveHour = /^five hour limit remaining$/i.test(kind);
            return {
              name: weekly ? short(group) : fiveHour ? short(group) + ' 5h' : group,
              left: Math.max(0, Math.min(100, parseInt(pct, 10))),
              resets,
              week: weekly, // the 5-hour and per-model lines only show when they run low
            };
          });
        done(limits.length ? { limits } : { error: err && err.code === 'ENOENT' ? 'Antigravity CLI (agy) not found.' : 'Antigravity gave no numbers. Open agy once to sign in.' });
      });
  });
  ag = { at: Date.now(), p };
  return p;
}

module.exports = { usage, antigravity };
