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

// accounts: [{ id, name, home }] as chat.options() gives them
function usage(accounts) {
  return Promise.all(accounts.map(async (a) => ({ id: a.id, name: a.name, ...(await one(a.home || path.join(os.homedir(), '.claude'))) })));
}

module.exports = { usage };
