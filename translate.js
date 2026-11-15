// Translate a page in place, as Chrome does: the page's own words are swapped for English (or another language)
// where they stand, so the layout, links and pictures stay. Show original puts every word back.
// The words go to Google's translate service (the one Chrome uses), only when you ask.
const { net } = require('electron');

const WORLD = 1013; // a world of its own, so the page's scripts never see this
// The page's words are gathered a paragraph at a time: each piece of text in it is marked (<a i=N>), so Google
// translates the whole sentence and moves each marked piece where the new language puts it. Every link and bold
// word keeps its own words, and the page's own elements are never replaced (its scripts keep working).
const COLLECT = `(() => {
  const S = window.__kTr || (window.__kTr = { nodes: [], orig: [], seen: new WeakSet() });
  const skip = /^(SCRIPT|STYLE|NOSCRIPT|CODE|PRE|TEXTAREA|SVG|MATH|KBD|SAMP|VAR|TEMPLATE)$/i;
  const ok = (n) => {
    const t = n.nodeValue;
    if (!t || !/\\p{L}/u.test(t) || S.seen.has(n)) return false;
    for (let e = n.parentElement; e; e = e.parentElement) {
      if (skip.test(e.tagName) || e.isContentEditable || e.getAttribute('translate') === 'no' || e.classList.contains('notranslate')) return false;
    }
    return true;
  };
  const blocks = new Map();
  const blockOf = (n) => {
    for (let e = n.parentElement; e; e = e.parentElement) {
      if (blocks.has(e)) return e;
      const d = getComputedStyle(e).display;
      if (!d.startsWith('inline') && d !== 'contents') return e;
    }
    return document.body;
  };
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const w = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT);
  const groups = [];
  let cur = null, curBlock = null, count = 0;
  for (let n; (n = w.nextNode()); ) {
    if (!ok(n)) continue;
    const b = blockOf(n);
    blocks.set(b, 1);
    S.seen.add(n);
    const i = S.nodes.push(n) - 1;
    S.orig.push(n.nodeValue);
    if (b !== curBlock || !cur || cur.html.length > 4000) (cur = { ids: [], html: '' }), groups.push(cur), (curBlock = b);
    cur.ids.push(i);
    cur.html += '<a i=' + i + '>' + esc(n.nodeValue.trim()) + '</a> ';
    if (++count >= 4000) break;
  }
  return groups;
})()`;
const APPLY = (groups, outs) => `(() => {
  const S = window.__kTr; if (!S) return 0;
  const groups = ${JSON.stringify(groups.map((g) => g.ids))}, outs = ${JSON.stringify(outs)};
  const dec = (h) => new DOMParser().parseFromString('<p>' + h.replace(/</g, '&lt;'), 'text/html').body.textContent;
  const tidy = (t) => t.replace(/\\s+/g, ' ').replace(/\\s+([.,;:!?%)\\]»”])/g, '$1').replace(/([(\\[«“])\\s+/g, '$1').trim();
  groups.forEach((ids, g) => {
    const html = outs[g];
    if (html == null) return;
    // the words inside each mark are that piece's
    const parts = [];
    let open = null;
    for (const tok of html.split(/(<a i=\\d+>|<\\/a>)/i)) {
      const m = /^<a i=(\\d+)>$/i.exec(tok);
      if (m) open = +m[1];
      else if (/^<\\/a>$/i.test(tok)) open = null;
      else if (tok) parts.push({ id: open, text: tok });
    }
    // words Google left between marks go to plain text beside them, not into a link or a bold word
    const plain = (i) => i != null && S.nodes[i] && !getComputedStyle(S.nodes[i].parentElement).display.startsWith('inline');
    const seg = {};
    parts.forEach((p, k) => {
      if (p.id != null) return (seg[p.id] = (seg[p.id] || '') + p.text);
      let prev = null, next = null;
      for (let j = k - 1; j >= 0 && prev == null; j--) prev = parts[j].id;
      for (let j = k + 1; j < parts.length && next == null; j++) next = parts[j].id;
      if (!plain(prev) && plain(next)) seg[next] = p.text + (seg[next] || '');
      else if (prev != null || next != null) seg[prev ?? next] = (seg[prev ?? next] || '') + p.text;
    });
    for (const i of ids) {
      const n = S.nodes[i], o = S.orig[i];
      if (!n || n.nodeValue !== o || seg[i] == null) continue;
      let t = tidy(dec(seg[i]));
      // a full stop the sentence gained belongs to the text after this piece when the original had none here
      if (!/[.!?;:,]\\s*$/.test(o)) t = t.replace(/[.;:,]+$/, '');
      if (!t) continue;
      // a piece that now opens with a full stop or comma sits right after the word before it
      n.nodeValue = (/^[.,;:!?)]/.test(t) ? '' : o.match(/^\\s*/)[0]) + t + o.match(/\\s*$/)[0];
    }
  });
  return outs.length;
})()`;
const ORIGINAL = `(() => {
  const S = window.__kTr; if (!S) return 0;
  S.nodes.forEach((n, i) => { n.nodeValue = S.orig[i]; });
  window.__kTr = null;
  return 1;
})()`;

const run = (wc, code) => wc.executeJavaScriptInIsolatedWorld(WORLD, [{ code }]);

async function google(part, to) {
  const body = part.map((t) => 'q=' + encodeURIComponent(t)).join('&');
  const res = await net.fetch('https://translate.googleapis.com/translate_a/t?client=gtx&sl=auto&tl=' + encodeURIComponent(to) + '&dt=t&format=html', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded;charset=utf-8' },
    body,
  });
  if (!res.ok) throw new Error('The translate service answered ' + res.status);
  const j = await res.json();
  // one piece comes back as ["text","fr"] or "text"; several as a list of those
  const list = part.length === 1 && typeof j[0] === 'string' ? [j] : j;
  return { out: list.map((x) => (Array.isArray(x) ? x[0] : x)), lang: (list.find((x) => Array.isArray(x) && x[1]) || [])[1] || '' };
}

// Translates what is on the page now, top first, four requests at a time, each swapped in as it comes back.
// Called again for words the page adds later (more posts as you scroll).
async function more(wc, to) {
  const groups = (await run(wc, COLLECT)) || [];
  if (!groups.length) return { n: 0 };
  const queue = [];
  for (let i = 0; i < groups.length; ) {
    const at = i;
    let chars = 0;
    while (i < groups.length && i - at < 60 && (chars === 0 || chars + groups[i].html.length < 5000)) chars += groups[i++].html.length;
    queue.push(groups.slice(at, i));
  }
  let lang = '', failed = null;
  const worker = async () => {
    for (let part; (part = queue.shift()); ) {
      try {
        const r = await google(part.map((g) => g.html), to);
        lang = lang || r.lang;
        await run(wc, APPLY(part, r.out));
      } catch (e) {
        failed = e;
      }
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  if (failed && !lang) throw failed;
  return { n: groups.length, lang };
}

const LANGS = { en: 'English', de: 'German', fr: 'French', es: 'Spanish', it: 'Italian', pt: 'Portuguese', nl: 'Dutch', ru: 'Russian', uk: 'Ukrainian', pl: 'Polish', ja: 'Japanese', ko: 'Korean', zh: 'Chinese', ar: 'Arabic', tr: 'Turkish', sv: 'Swedish', he: 'Hebrew', hi: 'Hindi' };
const nameOf = (code) => LANGS[String(code || '').toLowerCase().split('-')[0]] || '';

// The language the page says it is in (its <html lang>), as a two-letter code.
const pageLang = (wc) => run(wc, `(document.documentElement.lang || '').toLowerCase().split(/[-_]/)[0]`).catch(() => '');

const original = (wc) => run(wc, ORIGINAL).catch(() => 0);

module.exports = { more, original, pageLang, nameOf };
