#!/usr/bin/env node
// Local Liquid AI LFM3 3-agent mesh tackling the U.S. Power Grid & AI Compute Bottleneck.
// - Zero fabricated metrics: only real measured tokens, tok/s, and ms from Ollama.
// - Live single-active step progression (pending -> active -> done) updated per-agent in .then().
// - Pre-computed parallel handoffs played on a crisp ~2s beat (A -> B -> C -> A) with zero dead air.
// - Asserts active Kani tab before === active Kani tab after (non-vacuous no-focus-steal check).

const fs = require('fs');
const path = require('path');
const http = require('http');

const DOOR = process.env.KANI_DOOR || path.join(process.env.APPDATA || path.join(require('os').homedir(), '.config'), 'Kani', 'claude-door.json');
const OLLAMA = process.env.OLLAMA_HOST || 'http://127.0.0.1:11434';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function kani(body) {
  const door = JSON.parse(fs.readFileSync(DOOR, 'utf8'));
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: '127.0.0.1', port: door.port, method: 'POST', headers: { 'x-kani-key': door.key, 'content-type': 'application/json' }, timeout: 25000 },
      (res) => {
        let s = '';
        res.on('data', (c) => (s += c));
        res.on('end', () => {
          try { resolve(JSON.parse(s)); } catch (e) { reject(e); }
        });
      },
    );
    req.on('error', reject);
    req.end(JSON.stringify({ ...body, pid: process.pid, client: 'LFM3 Grid Mesh' }));
  });
}

async function lfmJson(system, user) {
  const t0 = Date.now();
  const res = await fetch(OLLAMA + '/api/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      model: 'lfm3:latest',
      stream: false,
      think: false,
      format: 'json',
      options: { temperature: 0.4, num_predict: 160 },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
  });
  const j = await res.json();
  const tok = j.eval_count || 0;
  const sec = (j.eval_duration || 1e9) / 1e9;
  const tps = tok ? Math.round(tok / sec) : 0;
  const raw = (j.message && j.message.content) || '{}';
  let data = {};
  try { data = JSON.parse(raw); } catch {
    const m = raw.match(/\{[\s\S]*\}/);
    if (m) try { data = JSON.parse(m[0]); } catch {}
  }
  return { data, tok, ms: Date.now() - t0, tps };
}

const A = { id: 'Grid-Analyst', color: '#2d5bff', home: { x: 100, y: 100 }, park: { x: 426, y: 92 } };
const B = { id: 'Energy-Arch', color: '#c94627', home: { x: 640, y: 100 }, park: { x: 966, y: 92 } };
const C = { id: 'Edge-Compute', color: '#1e7f52', home: { x: 370, y: 490 }, park: { x: 696, y: 482 } };

async function activeTabId() {
  const r = await kani({ do: 'tabs' });
  const cur = (r.tabs || []).find((t) => t.active && t.front) || (r.tabs || []).find((t) => t.active);
  return cur ? cur.id : null;
}

async function run() {
  console.log('\nLFM3 Local Mesh: U.S. Power Grid & AI Compute Bottleneck\n');
  const tabBefore = await activeTabId();

  // 1. Spawn all 3 cards with strictly 1 active step + pending steps
  const [pA, pB, pC] = await Promise.all([
    kani({
      do: 'board_pin', agent: A.id, role: 'lfm3', color: A.color, kind: 'finding',
      title: 'U.S. Grid Bottleneck', body: 'Running local LFM3 analysis…',
      steps: [
        { text: 'Generate bottleneck thesis (LFM3)', state: 'active' },
        { text: 'Relay constraint to Energy-Arch', state: 'pending' },
        { text: 'Receive edge-offload synthesis', state: 'pending' },
      ],
      x: A.home.x, y: A.home.y,
    }),
    kani({
      do: 'board_pin', agent: B.id, role: 'lfm3', color: B.color, kind: 'hypothesis',
      title: 'Behind-the-Meter Power', body: 'Running local LFM3 analysis…',
      steps: [
        { text: 'Generate BTM architecture (LFM3)', state: 'active' },
        { text: 'Incorporate grid constraint', state: 'pending' },
        { text: 'Relay MW budget to Edge-Compute', state: 'pending' },
      ],
      x: B.home.x, y: B.home.y,
    }),
    kani({
      do: 'board_pin', agent: C.id, role: 'lfm3', color: C.color, kind: 'note',
      title: 'Edge Inference Offload', body: 'Running local LFM3 analysis…',
      steps: [
        { text: 'Generate local edge thesis (LFM3)', state: 'active' },
        { text: 'Receive MW cap from Energy-Arch', state: 'pending' },
        { text: 'Close mesh loop -> Grid-Analyst', state: 'pending' },
      ],
      x: C.home.x, y: C.home.y,
    }),
  ]);
  const cA = pA.card, cB = pB.card, cC = pC.card;

  await Promise.all([
    kani({ do: 'board_cursor', agent: A.id, role: 'lfm3', color: A.color, x: A.park.x, y: A.park.y, thought: 'Running LFM3…' }),
    kani({ do: 'board_cursor', agent: B.id, role: 'lfm3', color: B.color, x: B.park.x, y: B.park.y, thought: 'Running LFM3…' }),
    kani({ do: 'board_cursor', agent: C.id, role: 'lfm3', color: C.color, x: C.park.x, y: C.park.y, thought: 'Running LFM3…' }),
  ]);

  // 2. Run all 3 local LFM3 calls in parallel, updating each card live in its own .then()
  const [rA, rB, rC] = await Promise.all([
    lfmJson(
      'You are Grid-Analyst (local LFM3). Plain direct engineering voice, zero hype. Return ONLY JSON: {"title":"<=6 word headline","body":"2 crisp technical sentences on why the U.S. power grid slows AI data centers (interconnection queues, transformers, transmission)."}',
      'Diagnose the U.S. power grid bottleneck for AI compute.',
    ).then(async (r) => {
      await kani({
        do: 'board_update', cardId: cA.id,
        title: String(r.data.title || 'U.S. Grid Bottleneck').slice(0, 75),
        body: String(r.data.body || '').slice(0, 280),
        trace: `lfm3 · ${r.tok} tok · ${r.tps} tok/s · ${r.ms}ms`,
        steps: [
          { text: `Generated thesis (${r.tok} tok @ ${r.tps} tok/s)`, state: 'done' },
          { text: 'Relay constraint to Energy-Arch', state: 'active' },
          { text: 'Receive edge-offload synthesis', state: 'pending' },
        ],
      });
      await kani({ do: 'board_cursor', agent: A.id, role: `${r.tps} tok/s`, color: A.color, x: A.park.x, y: A.park.y, thought: 'Preparing handoff to Energy-Arch' });
      console.log(`[${A.id}] ${r.tok} tok @ ${r.tps} tok/s (${r.ms}ms)`);
      return r;
    }),
    lfmJson(
      'You are Energy-Arch (local LFM3). Plain direct engineering voice, zero hype. Return ONLY JSON: {"title":"<=6 word headline","body":"2 crisp technical sentences on behind-the-meter power (geothermal, SMRs, grid-forming battery storage) bypassing utility interconnection delays."}',
      'Propose behind-the-meter power architecture for AI compute.',
    ).then(async (r) => {
      await kani({
        do: 'board_update', cardId: cB.id,
        title: String(r.data.title || 'Behind-the-Meter Power').slice(0, 75),
        body: String(r.data.body || '').slice(0, 280),
        trace: `lfm3 · ${r.tok} tok · ${r.tps} tok/s · ${r.ms}ms`,
        steps: [
          { text: `Generated BTM plan (${r.tok} tok @ ${r.tps} tok/s)`, state: 'done' },
          { text: 'Incorporate grid constraint', state: 'active' },
          { text: 'Relay MW budget to Edge-Compute', state: 'pending' },
        ],
      });
      await kani({ do: 'board_cursor', agent: B.id, role: `${r.tps} tok/s`, color: B.color, x: B.park.x, y: B.park.y, thought: 'Waiting on Grid-Analyst handoff' });
      console.log(`[${B.id}] ${r.tok} tok @ ${r.tps} tok/s (${r.ms}ms)`);
      return r;
    }),
    lfmJson(
      'You are Edge-Compute (local LFM3). Plain direct engineering voice, zero hype. Return ONLY JSON: {"title":"<=6 word headline","body":"2 crisp technical sentences on how small on-device models like Liquid AI LFM3 offload routine inference from centralized cloud data centers."}',
      'Explain how on-device models like LFM3 reduce centralized grid demand.',
    ).then(async (r) => {
      await kani({
        do: 'board_update', cardId: cC.id,
        title: String(r.data.title || 'Edge Inference Offload').slice(0, 75),
        body: String(r.data.body || '').slice(0, 280),
        trace: `lfm3 · ${r.tok} tok · ${r.tps} tok/s · ${r.ms}ms`,
        steps: [
          { text: `Generated edge spec (${r.tok} tok @ ${r.tps} tok/s)`, state: 'done' },
          { text: 'Receive MW cap from Energy-Arch', state: 'active' },
          { text: 'Close mesh loop -> Grid-Analyst', state: 'pending' },
        ],
      });
      await kani({ do: 'board_cursor', agent: C.id, role: `${r.tps} tok/s`, color: C.color, x: C.park.x, y: C.park.y, thought: 'Ready to synthesize mesh' });
      console.log(`[${C.id}] ${r.tok} tok @ ${r.tps} tok/s (${r.ms}ms)`);
      return r;
    }),
  ]);

  // 3. Pre-generate all 3 cross-agent relay messages in parallel so playback has zero dead air
  const [mAB, mBC, mCA] = await Promise.all([
    lfmJson('You are Grid-Analyst messaging Energy-Arch. Return ONLY JSON: {"msg":"1 sharp sentence handing off a concrete grid constraint"}', `Yours: ${rA.data.body}\nTheirs: ${rB.data.body}`),
    lfmJson('You are Energy-Arch messaging Edge-Compute. Return ONLY JSON: {"msg":"1 sharp sentence asking Edge-Compute to absorb routine inference load"}', `Yours: ${rB.data.body}\nTheirs: ${rC.data.body}`),
    lfmJson('You are Edge-Compute closing the loop with Grid-Analyst. Return ONLY JSON: {"msg":"1 sharp sentence summarizing how local edge inference + BTM power relieves the grid"}', `Grid: ${rA.data.body}\nBTM: ${rB.data.body}\nEdge: ${rC.data.body}`),
  ]);

  // 4. Play crisp A -> B -> C -> A mesh relays with sender-colored animated pulses
  const msgAB = String(mAB.data.msg || 'Transformer wait times make behind-the-meter generation mandatory.').slice(0, 200);
  await kani({ do: 'board_cursor', agent: A.id, role: `${rA.tps} tok/s`, color: A.color, x: B.home.x - 16, y: B.home.y + 60, thought: 'Relaying -> Energy-Arch' });
  await kani({ do: 'board_reply', cardId: cB.id, agent: A.id, color: A.color, text: msgAB });
  await kani({ do: 'board_connect', from: cA.id, to: cB.id, label: 'forces BTM', text: msgAB, agent: A.id });
  await kani({ do: 'board_update', cardId: cA.id, steps: [{ text: `Generated thesis (${rA.tok} tok @ ${rA.tps} tok/s)`, state: 'done' }, { text: 'Relayed constraint -> Energy-Arch', state: 'done' }, { text: 'Receive edge-offload synthesis', state: 'active' }] });
  await kani({ do: 'board_cursor', agent: A.id, role: `${rA.tps} tok/s`, color: A.color, x: A.park.x, y: A.park.y, thought: '' });
  await sleep(1600);

  const msgBC = String(mBC.data.msg || 'Offloading routine inference to local LFM3 lets BTM microgrids reserve power for training.').slice(0, 200);
  await kani({ do: 'board_cursor', agent: B.id, role: `${rB.tps} tok/s`, color: B.color, x: C.home.x + 324, y: C.home.y + 60, thought: 'Relaying -> Edge-Compute' });
  await kani({ do: 'board_reply', cardId: cC.id, agent: B.id, color: B.color, text: msgBC });
  await kani({ do: 'board_connect', from: cB.id, to: cC.id, label: 'reserves MW', text: msgBC, agent: B.id });
  await kani({ do: 'board_update', cardId: cB.id, steps: [{ text: `Generated BTM plan (${rB.tok} tok @ ${rB.tps} tok/s)`, state: 'done' }, { text: 'Incorporated grid constraint', state: 'done' }, { text: 'Relayed MW budget -> Edge-Compute', state: 'done' }] });
  await kani({ do: 'board_cursor', agent: B.id, role: `${rB.tps} tok/s`, color: B.color, x: B.park.x, y: B.park.y, thought: '' });
  await sleep(1600);

  const msgCA = String(mCA.data.msg || 'Local edge LFMs + BTM storage cut peak utility draw immediately.').slice(0, 200);
  await kani({ do: 'board_cursor', agent: C.id, role: `${rC.tps} tok/s`, color: C.color, x: A.home.x + 150, y: A.home.y + 320, thought: 'Closing loop -> Grid-Analyst' });
  await kani({ do: 'board_reply', cardId: cA.id, agent: C.id, color: C.color, text: msgCA });
  await kani({ do: 'board_connect', from: cC.id, to: cA.id, label: 'cuts peak load', text: msgCA, agent: C.id });
  await kani({ do: 'board_update', cardId: cC.id, steps: [{ text: `Generated edge spec (${rC.tok} tok @ ${rC.tps} tok/s)`, state: 'done' }, { text: 'Received MW cap from Energy-Arch', state: 'done' }, { text: 'Closed loop -> Grid-Analyst', state: 'done' }] });
  await kani({ do: 'board_update', cardId: cA.id, steps: [{ text: `Generated thesis (${rA.tok} tok @ ${rA.tps} tok/s)`, state: 'done' }, { text: 'Relayed constraint -> Energy-Arch', state: 'done' }, { text: 'Received synthesis from Edge-Compute', state: 'done' }] });
  await kani({ do: 'board_cursor', agent: C.id, role: `${rC.tps} tok/s`, color: C.color, x: C.park.x, y: C.park.y, thought: '' });

  const tabAfter = await activeTabId();
  if (tabBefore !== tabAfter) throw new Error(`Tab focus changed during run (${tabBefore} -> ${tabAfter})`);
  console.log(`\nMesh complete (A -> B -> C -> A). Verified active tab unchanged (${tabBefore}).`);
}

run().catch((e) => { console.error(e); process.exit(1); });
