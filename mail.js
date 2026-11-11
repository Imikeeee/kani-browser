// Mail: every account in one inbox. Runs in the main process only; the UI gets plain text back.
// Each account signs in with an app password you type once. It is kept encrypted by Windows (DPAPI)
// in mail.json inside the profile, and is never sent to the UI, logged or written anywhere else.
const { app, safeStorage } = require('electron');
const fs = require('fs');
const path = require('path');

const G = { imap: 'imap.gmail.com', smtp: 'smtp.gmail.com', port: 465 };
const I = { imap: 'imap.mail.me.com', smtp: 'smtp.mail.me.com', port: 587 };
const KINDS = {
  gmail: G,
  icloud: I,
  yahoo: { imap: 'imap.mail.yahoo.com', smtp: 'smtp.mail.yahoo.com', port: 465 },
  fastmail: { imap: 'imap.fastmail.com', smtp: 'smtp.fastmail.com', port: 465 },
};

const file = () => path.join(app.getPath('userData'), 'mail.json');
let accounts = null;
function load() {
  if (accounts) return accounts;
  try {
    accounts = JSON.parse(fs.readFileSync(file(), 'utf8'));
  } catch {
    accounts = [];
  }
  return accounts;
}
const save = () => fs.writeFileSync(file(), JSON.stringify(accounts));
const secret = (a) => safeStorage.decryptString(Buffer.from(a.secret, 'base64'));
const text = (v, max) => String(v == null ? '' : v).slice(0, max);
const within = (p, ms, what) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(what + ' took too long')), ms))]);
const why = (e) => {
  const m = String((e && (e.responseText || e.message)) || e);
  if (/auth|credential|password|login/i.test(m)) return 'Sign-in refused. Check the address and use an app password, not your normal one.';
  return m.slice(0, 160);
};

function imap(a, pass) {
  const { ImapFlow } = require('imapflow');
  const c = new ImapFlow({ host: a.imap, port: 993, secure: true, auth: { user: a.email, pass: pass || secret(a) }, logger: false });
  c.on('error', () => {});
  return c;
}

// The folders a provider marks as special (\\Trash, \\Archive, \\All, \\Sent), found once per account.
const special = new Map();
async function folderOf(c, a, use) {
  let m = special.get(a.id);
  if (!m) {
    m = {};
    for (const b of await c.list()) if (b.specialUse) m[b.specialUse] = b.path;
    special.set(a.id, m);
  }
  if (use === 'trash') return m['\\Trash'] || null;
  if (use === 'all') return m['\\All'] || null;
  // Gmail has no Archive folder: taking a message out of the inbox leaves it in All Mail.
  return m['\\Archive'] || m['\\All'] || null;
}

const withInbox = (a, fn, pass) => withBox(a, 'INBOX', fn, pass);
async function withBox(a, box, fn, pass) {
  const c = imap(a, pass);
  await within(c.connect(), 20000, 'Connecting');
  try {
    if (box && box[0] === '\\') box = (await folderOf(c, a, box.slice(1).toLowerCase())) || 'INBOX';
    const lock = await c.getMailboxLock(box || 'INBOX');
    try {
      return await fn(c);
    } finally {
      lock.release();
    }
  } finally {
    c.logout().catch(() => {});
  }
}

const pub = (a) => ({ id: a.id, email: a.email, name: a.name, kind: a.kind, label: a.label || '', color: a.color || '', aliases: a.aliases || [] });

async function add(op) {
  const email = text(op.email, 200).trim().toLowerCase();
  const pass = text(op.password, 200).replace(/\s+/g, '');
  const k = KINDS[op.kind];
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !pass || !k) return { error: 'Fill in the address, the app password and the provider.' };
  if (!safeStorage.isEncryptionAvailable()) return { error: 'Windows encryption is not available, so the password cannot be kept safely.' };
  if (load().some((a) => a.email === email)) return { error: 'That account is already here.' };
  const a = { id: Date.now().toString(36), email, name: text(op.name, 80).trim() || email.split('@')[0], kind: op.kind, imap: k.imap, smtp: k.smtp, port: k.port };
  try {
    await withInbox(a, async () => true, pass);
  } catch (e) {
    return { error: why(e) };
  }
  a.secret = safeStorage.encryptString(pass).toString('base64');
  accounts.push(a);
  save();
  return { ok: true };
}

const rowOf = (a, m, box) => {
  const env = m.envelope || {};
  const f = (env.from || [])[0] || {};
  return {
    acct: a.id,
    uid: m.uid,
    box,
    from: text(f.name || f.address, 120),
    addr: text(f.address, 200),
    subject: text(env.subject, 300) || '(no subject)',
    date: +new Date(env.date || 0) || 0,
    seen: m.flags ? m.flags.has('\\Seen') : true,
    clip: !!(m.bodyStructure && hasFile(m.bodyStructure)),
  };
};
// true when a message carries a file (so the list can show a paperclip without opening it)
const hasFile = (n) => !!n && ((n.disposition === 'attachment' && true) || (Array.isArray(n.childNodes) && n.childNodes.some(hasFile)));

async function inboxOf(a, limit) {
  return within(
    withInbox(a, async (c) => {
      const total = c.mailbox.exists;
      const out = [];
      if (!total) return out;
      for await (const m of c.fetch(`${Math.max(1, total - limit + 1)}:*`, { envelope: true, flags: true, uid: true, bodyStructure: true })) {
        out.push(rowOf(a, m, 'INBOX'));
      }
      return out;
    }),
    45000,
    'Reading ' + a.email,
  );
}

async function inbox() {
  const list = load();
  const errors = [];
  const sets = await Promise.all(
    list.map((a) =>
      inboxOf(a, 40).catch((e) => {
        errors.push(a.email + ': ' + why(e));
        return [];
      }),
    ),
  );
  return { messages: sets.flat().sort((x, y) => y.date - x.date), errors };
}

// The last few messages opened, kept in memory so their files can be shown, played, saved or forwarded
// without fetching the message again.
const opened = new Map();
const KIND = (type, name) => {
  type = String(type || '').toLowerCase();
  if (/^image\/(png|jpe?g|gif|webp|avif|bmp)$/.test(type)) return 'image';
  if (/^audio\//.test(type)) return 'audio';
  if (/^video\/(mp4|webm|ogg|quicktime)$/.test(type)) return 'video';
  if (type === 'application/pdf' || /\.pdf$/i.test(name || '')) return 'pdf';
  if (/^text\/(plain|csv|markdown)$/.test(type)) return 'text';
  return 'other';
};
async function fetchParsed(a, box, uid, seen) {
  const key = a.id + '|' + box + '|' + uid;
  if (opened.has(key)) return opened.get(key);
  const p = await within(
    withBox(a, box, async (c) => {
      const m = await c.fetchOne(uid, { source: true }, { uid: true });
      if (!m || !m.source) return null;
      const { simpleParser } = require('mailparser');
      const parsed = await simpleParser(m.source);
      if (seen) c.messageFlagsAdd(uid, ['\\Seen'], { uid: true }).catch(() => {});
      return parsed;
    }),
    45000,
    'Opening the message',
  );
  if (!p) return null;
  opened.set(key, p);
  if (opened.size > 6) opened.delete(opened.keys().next().value);
  return p;
}
// Files a person attached. Pictures that sit inside the message itself are already part of its page.
const filesOf = (p) => (p.attachments || []).filter((x) => x && x.content && !(x.related && x.contentDisposition !== 'attachment'));

async function read(op) {
  const a = load().find((x) => x.id === op.acct);
  const uid = String(parseInt(op.uid, 10));
  const box = text(op.box, 200) || 'INBOX';
  if (!a || uid === 'NaN') return { error: 'That message is gone.' };
  try {
    const p = await fetchParsed(a, box, uid, true);
    if (!p) return { error: 'That message is gone.' };
    const first = (p.from && p.from.value && p.from.value[0]) || {};
    const people = (v) => ((v && v.value) || []).map((x) => text(x.address, 200)).filter(Boolean);
    let budget = 14e6; // how much picture data goes to the UI with the message
    return {
      subject: text(p.subject, 300) || '(no subject)',
      from: text(p.from && p.from.text, 300),
      replyTo: text((p.replyTo && p.replyTo.value && p.replyTo.value[0] && p.replyTo.value[0].address) || first.address, 200),
      to: text(p.to && p.to.text, 300),
      // everyone else on it, for Reply all (never your own address)
      others: [...new Set([...people(p.to), ...people(p.cc)])].filter((x) => x.toLowerCase() !== a.email && !(a.aliases || []).some((y) => y.email === x.toLowerCase()) && x !== first.address).slice(0, 40),
      // which of your own addresses it was sent to, so a reply leaves from the same one
      sentTo: ((a.aliases || []).find((y) => [...people(p.to), ...people(p.cc)].some((x) => x.toLowerCase() === y.email)) || {}).email || '',
      date: +new Date(p.date || 0) || 0,
      text: text(p.text, 200000).replace(/\n{4,}/g, '\n\n\n'),
      // the message as its sender made it; only main sees this, the UI gets a page to show it in
      html: p.html ? text(p.html, 3000000) : '',
      files: filesOf(p).slice(0, 30).map((x, i) => {
        const kind = KIND(x.contentType, x.filename);
        const f = { i, name: text(x.filename, 160) || 'file', type: text(x.contentType, 100), size: x.size || x.content.length, kind };
        if (kind === 'image' && f.size < 5e6 && budget - f.size > 0) {
          budget -= f.size;
          f.src = 'data:' + f.type + ';base64,' + x.content.toString('base64');
        }
        return f;
      }),
      id: text(p.messageId, 300),
    };
  } catch (e) {
    return { error: why(e) };
  }
}

// One attached file: as data (to play it), written where it can be opened in a tab, or saved to Downloads.
async function fileOp(op) {
  const a = load().find((x) => x.id === op.acct);
  const uid = String(parseInt(op.uid, 10));
  if (!a || uid === 'NaN') return { error: 'That message is gone.' };
  try {
    const p = await fetchParsed(a, text(op.box, 200) || 'INBOX', uid, false);
    const x = p && filesOf(p)[op.i | 0];
    if (!x) return { error: 'That file is gone.' };
    const name = (text(x.filename, 160) || 'file').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_');
    const kind = KIND(x.contentType, name);
    if (op.how === 'data') return x.content.length > 60e6 ? { error: 'Too big to play here. Save it instead.' } : { data: x.content.toString('base64'), type: text(x.contentType, 100) };
    if (op.how === 'open') {
      // only kinds Kani can show itself; anything else could be a program and is only ever saved
      if (kind === 'other') return { error: 'Kani cannot show this kind of file. Save it instead.' };
      const dir = path.join(app.getPath('userData'), 'mailfiles', Date.now().toString(36));
      fs.mkdirSync(dir, { recursive: true });
      const to = path.join(dir, name);
      fs.writeFileSync(to, x.content);
      return { open: to };
    }
    const dir = app.getPath('downloads');
    const ext = path.extname(name);
    let to = path.join(dir, name);
    for (let n = 2; fs.existsSync(to); n++) to = path.join(dir, `${path.basename(name, ext)} (${n})${ext}`);
    fs.writeFileSync(to, x.content);
    return { saved: to, name: path.basename(to) };
  } catch (e) {
    return { error: why(e) };
  }
}

// Archive or delete: the message moves to that folder. The answer says where it went, so it can be put back.
async function move(op) {
  const a = load().find((x) => x.id === op.acct);
  const uid = String(parseInt(op.uid, 10));
  const from = text(op.box, 200) || 'INBOX';
  if (!a || uid === 'NaN') return { error: 'That message is gone.' };
  try {
    return await within(
      withBox(a, from, async (c) => {
        const to = op.to ? text(op.to, 200) : await folderOf(c, a, op.where === 'trash' ? 'trash' : 'archive');
        if (!to) return { error: 'This account has no folder for that.' };
        if (to === from) return { error: 'It is already there.' };
        const r = await c.messageMove(uid, to, { uid: true });
        const now = r && r.uidMap && r.uidMap.get(+uid);
        return { ok: true, box: to, uid: now || null, from };
      }),
      30000,
      'Moving the message',
    );
  } catch (e) {
    return { error: why(e) };
  }
}

// Search every account: who it is from, the subject, and the text. Gmail searches all mail, not only the inbox.
async function search(op) {
  const q = text(op.q, 200).trim();
  if (!q) return { messages: [], errors: [] };
  const errors = [];
  const sets = await Promise.all(
    load().map((a) =>
      within(
        withBox(a, a.kind === 'gmail' ? '\\all' : 'INBOX', async (c) => {
          const uids = (await c.search(a.kind === 'gmail' ? { gmraw: q } : { or: [{ subject: q }, { from: q }, { body: q }] }, { uid: true })) || [];
          const out = [];
          const pick = uids.slice(-40);
          if (!pick.length) return out;
          for await (const m of c.fetch(pick, { envelope: true, flags: true, uid: true, bodyStructure: true }, { uid: true })) out.push(rowOf(a, m, c.mailbox.path));
          return out;
        }),
        45000,
        'Searching ' + a.email,
      ).catch((e) => {
        errors.push(a.email + ': ' + why(e));
        return [];
      }),
    ),
  );
  return { messages: sets.flat().sort((x, y) => y.date - x.date), errors };
}

async function send(op) {
  const a = load().find((x) => x.id === op.from);
  const to = text(op.to, 2000).trim();
  if (!a) return { error: 'Pick an account to send from.' };
  if (!/@/.test(to)) return { error: 'Who is it to?' };
  try {
    let carried = [];
    if (op.fwd && typeof op.fwd === 'object') {
      const fa = load().find((x) => x.id === op.fwd.acct);
      const p = fa && (await fetchParsed(fa, text(op.fwd.box, 200) || 'INBOX', String(parseInt(op.fwd.uid, 10)), false));
      const keep = Array.isArray(op.fwd.keep) ? op.fwd.keep : null;
      if (p) carried = filesOf(p).filter((_, i) => !keep || keep.includes(i)).map((x) => ({ filename: text(x.filename, 200) || 'file', content: x.content, contentType: text(x.contentType, 100) }));
    }
    const nodemailer = require('nodemailer');
    const t = nodemailer.createTransport({ host: a.smtp, port: a.port, secure: a.port === 465, auth: { user: a.email, pass: secret(a) } });
    await within(
      t.sendMail({
        // an address of your own domain that this account is allowed to send as (set up once at the provider)
        from: { name: a.name, address: ((a.aliases || []).find((y) => y.email === text(op.as, 200).toLowerCase()) || a).email },
        to,
        ...(text(op.cc, 2000).trim() ? { cc: text(op.cc, 2000).trim() } : {}),
        ...(text(op.bcc, 2000).trim() ? { bcc: text(op.bcc, 2000).trim() } : {}),
        subject: text(op.subject, 300),
        text: text(op.text, 500000),
        ...(op.html ? { html: text(op.html, 2000000) } : {}),
        attachments: carried.concat((Array.isArray(op.files) ? op.files : []).slice(0, 30).map((f) => ({
          filename: text(f && f.name, 200).replace(/[\\/]/g, '_') || 'file',
          content: Buffer.from(text(f && f.data, 40000000), 'base64'),
          ...(f && f.type ? { contentType: text(f.type, 100) } : {}),
        }))),
        ...(op.inReplyTo ? { inReplyTo: text(op.inReplyTo, 300), references: text(op.inReplyTo, 300) } : {}),
      }),
      45000,
      'Sending',
    );
    return { ok: true };
  } catch (e) {
    return { error: why(e) };
  }
}

// A name of your own for an account, shown instead of its address (handy when sharing your screen).
function rename(op) {
  load();
  const a = accounts.find((x) => x.id === op.id);
  if (!a) return { error: 'No such account.' };
  a.label = text(op.label, 60).trim();
  save();
  return { ok: true };
}
// Another address this account may send as (you@yourdomain.com, set up as "Send mail as" at the provider).
function alias(op) {
  load();
  const a = accounts.find((x) => x.id === op.id);
  if (!a) return { error: 'No such account.' };
  const email = text(op.email, 200).trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: 'That does not look like an address.' };
  a.aliases = (a.aliases || []).filter((y) => y.email !== email);
  if (!op.remove) a.aliases.push({ email });
  save();
  return { ok: true };
}
// A colour of your own for an account, so its mail is easy to tell apart in the shared inbox.
function recolor(op) {
  load();
  const a = accounts.find((x) => x.id === op.id);
  if (!a) return { error: 'No such account.' };
  a.color = /^#[0-9a-f]{6}$/i.test(op.color || '') ? op.color : '';
  save();
  return { ok: true };
}

function remove(op) {
  load();
  accounts = accounts.filter((a) => a.id !== op.id);
  save();
  return { ok: true };
}

module.exports = function mail(op) {
  if (!op || typeof op !== 'object') return null;
  if (op.do === 'accounts') return load().map(pub);
  if (op.do === 'add') return add(op);
  if (op.do === 'inbox') return inbox();
  if (op.do === 'read') return read(op);
  if (op.do === 'send') return send(op);
  if (op.do === 'file') return fileOp(op);
  if (op.do === 'move') return move(op);
  if (op.do === 'search') return search(op);
  if (op.do === 'remove') return remove(op);
  if (op.do === 'rename') return rename(op);
  if (op.do === 'color') return recolor(op);
  if (op.do === 'alias') return alias(op);
  return null;
};
