// Kani's look on websites, set per site:
//   tint:   the site keeps its layout; its backgrounds, text, borders and links take your two tones.
//   reader: just the article, set in Kani's type and colours. For reading; does nothing for apps.
// Both run as small scripts inside the page. They only change how things look, never what the page does,
// and turning a site back to Off reloads it as its makers drew it.

// Runs inside the page. pal: { a: ground, b: ink, c: accent } as [r, g, b].
function tint(pal) {
  const K = (window.__kaniTint = window.__kaniTint || { orig: new WeakMap(), done: new Set(), pal: null, obs: null, queue: new Set(), busy: false });
  K.pal = pal;
  // Sites also write colours as oklab(), oklch(), color() and the like (X's top bar): a 1px canvas turns those into
  // red, green, blue; each one is worked out once.
  const other = (str) => {
    if (!/^(oklab|oklch|lab|lch|color|hsl|hwb)\(/.test(str)) return null;
    K.seen = K.seen || new Map();
    if (!K.seen.has(str)) {
      K.ctx = K.ctx || document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      K.ctx.clearRect(0, 0, 1, 1);
      K.ctx.fillStyle = str;
      K.ctx.fillRect(0, 0, 1, 1);
      const d = K.ctx.getImageData(0, 0, 1, 1).data;
      K.seen.set(str, [d[0], d[1], d[2], Math.round(d[3] / 2.55) / 100]);
    }
    return K.seen.get(str);
  };
  const parse = (s) => {
    const m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/.exec(s || '');
    return m ? [+m[1], +m[2], +m[3], m[4] == null ? 1 : +m[4]] : other(s || '');
  };
  const light = (c) => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
  const sat = (c) => (Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2])) / 255;
  const mix = (x, y, t) => x.map((v, i) => Math.round(v + (y[i] - v) * t));
  const css = (c, al) => `rgba(${c[0]},${c[1]},${c[2]},${al == null ? 1 : al})`;
  // Is the page itself light? Then light things become ground and dark things become ink, and the other
  // way round for a dark page.
  // Read once, before anything is painted: read again on a new look, it was the last look's ground, not the site's,
  // so a page judged dark stayed judged dark after Swap and took the new colours the wrong way round.
  if (!K.base) {
    const pageBg = parse(getComputedStyle(document.body || document.documentElement).backgroundColor);
    const htmlBg = parse(getComputedStyle(document.documentElement).backgroundColor);
    K.base = pageBg && pageBg[3] > 0.1 ? pageBg : htmlBg && htmlBg[3] > 0.1 ? htmlBg : [255, 255, 255, 1];
  }
  const base = K.base;
  const lightPage = light(base) > 0.5;
  const depth = (c) => (lightPage ? 1 - light(c) : light(c)); // 0: like the page ground, 1: like its ink
  // How far a background stands from the page's own ground. Near enough counts as the ground itself: X's ground is
  // not pure black, so its black side column and its grey ground came out as two tints with a hard edge between.
  const away = (c) => {
    const d = Math.abs(depth(c) - depth(base));
    return d < 0.13 ? 0 : d;
  };
  // Contrast as WCAG counts it. Links and names use the accent only where it reads on the ground; otherwise
  // the accent is pulled toward the ink until it does (a lime accent on a lime look turned X's names invisible).
  const lin = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const ratio = (x, y) => (Math.max(lum(x), lum(y)) + 0.05) / (Math.min(lum(x), lum(y)) + 0.05);
  const readable = (c, ground, need) => {
    for (let t = 0; t <= 1; t += 0.1) {
      const m = mix(c, K.pal.b, t);
      if (ratio(m, ground) >= need) return m;
    }
    return K.pal.b;
  };

  const SKIP = new Set(['IMG', 'VIDEO', 'CANVAS', 'PICTURE', 'IFRAME', 'svg', 'SVG', 'image', 'path', 'SOURCE', 'SCRIPT', 'STYLE', 'META', 'LINK', 'HEAD', 'BR']);
  function paint(el) {
    // A light site's drawn logo (an SVG file, a word mark or a small icon) is dark ink meant for white; on a dark
    // ground it vanished (Wikipedia's name). It is turned light, keeping its hues. Photos are never touched.
    if (el && el.tagName === 'IMG' && lightPage && /\.svg(\?|#|$)/i.test(el.currentSrc || el.src) && el.getBoundingClientRect().height <= 120) {
      if (!K.orig.has(el)) {
        K.orig.set(el, { own: [['filter', el.style.getPropertyValue('filter'), el.style.getPropertyPriority('filter')]] });
        K.done.add(el);
      }
      // turned light on a dark ground, back as drawn on a light one (Swap goes both ways)
      const [, v, pr] = K.orig.get(el).own[0];
      if (light(K.pal.a) < 0.4) el.style.setProperty('filter', 'invert(1) hue-rotate(180deg)', 'important');
      else v ? el.style.setProperty('filter', v, pr) : el.style.removeProperty('filter');
    }
    if (!el || el.nodeType !== 1 || SKIP.has(el.tagName)) return;
    // some site elements have a 'style' of their own that is not a style (YouTube's yt-attributed-string)
    if (!el.style || typeof el.style.setProperty !== 'function') return;
    let o = K.orig.get(el);
    if (!o) {
      const cs = getComputedStyle(el);
      const up = K.orig.get(el.parentElement) || {};
      o = { bg: parse(cs.backgroundColor), fg: parse(cs.color), bd: parse(cs.borderTopColor), bw: parseFloat(cs.borderTopWidth) || 0, link: el.tagName === 'A',
        // an icon drawn as a shape cut out of a fill (mask-image): its fill is the icon's colour, not a ground
        mask: !!cs.webkitMaskImage && cs.webkitMaskImage !== 'none',
        // Bars that stay put while the page scrolls under them (and what sits inside them). A side column that sticks
        // (X's right column, short on a tall window) or the whole app in one fixed box is not a bar. A site's own frosting counts too: over a see-through page Chromium draws it black.
        // Nor is a box that sticks inside a column that itself sticks (X's search box): nothing scrolls under it, and
        // its square ground showed as corners around the round search field.
        pinned: up.pinned || cs.backdropFilter !== 'none' || (cs.position === 'sticky' && el.offsetHeight <= 140 && !up.stuck) || (cs.position === 'fixed' && el.offsetWidth * el.offsetHeight < innerWidth * innerHeight * 0.5),
        stuck: up.stuck || cs.position === 'sticky' || cs.position === 'fixed',
        bf: cs.backdropFilter !== 'none',
        // menus and dialogs that open over the page
        over: !!el.closest('[role=menu],[role=dialog],[role=listbox],[role=tooltip]'),
        // fades and sheens made of gradients in the site's colours: they showed as white bars on a tinted page
        grad: /gradient\(/.test(cs.backgroundImage),
        // the same fades drawn by ::before or ::after, which no inline style reaches: a class turns them off
        fade: ['::before', '::after'].some((p) => /gradient\(/.test(getComputedStyle(el, p).backgroundImage)) };
      if (o.fade) el.classList.add('__kfade');
      // what the element said for itself, so the tint can be taken off again
      o.own = ['background-color', 'background-image', 'background-size', 'background-position', 'background-attachment', 'background-repeat', 'color', 'border-color', 'backdrop-filter'].map((k) => [k, el.style.getPropertyValue(k), el.style.getPropertyPriority(k)]);
      K.orig.set(el, o);
      K.done.add(el);
    } else if (!(o.bg && o.bg[3] > 0.05) && !o.mask) {
      // It had no ground of its own when first seen. Sites give parts one later by switching a class (YouTube's
      // theatre mode and next video), which left them near-black on a tinted page; look again.
      // Not while the pointer is on a link or button: that ground is its hover, and once taken it never went away
      // again (X's side menu stayed lit after the pointer left). The site's own hover shows instead.
      const now = parse(getComputedStyle(el).backgroundColor);
      // Nor while its colour is still moving: the site fades a hover out, and halfway through the pointer has already left.
      if (now && now[3] > 0.05 && !(el.matches(':hover') && el.closest('a,button,[role=button],[role=link],[role=tab],[role=menuitem]')) && !(el.getAnimations && el.getAnimations().length)) o.bg = now;
    }
    const P = K.pal;
    const s = el.style;
    let ground = P.a;
    if (o.mask) {
      // icons take the text colour, so they read on the ground like the words beside them
      if (o.bg && o.bg[3] > 0.05) s.setProperty('background-color', css(o.link ? readable(P.c, P.a, 3) : mix(P.a, P.b, 0.8), o.bg[3]), 'important');
      return;
    }
    if (o.grad) s.setProperty('background-image', 'none', 'important');
    if (o.bg && o.bg[3] > 0.05) {
      // Backgrounds stay near the ground; the further a background was from the page's own, the more ink it takes.
      // A four or five tone look gives cards and boxes their own surface tone.
      const dd = away(o.bg);
      ground = P.d && dd >= 0.06 ? mix(P.d, P.b, Math.min(0.2, dd * 0.25)) : mix(P.a, P.b, Math.min(0.32, dd * 0.4));
      // With Planet on, whatever was the page's own ground opens up, so the world shows through behind the page;
      // cards and boxes that stood apart from the ground stay solid, so words keep a surface under them.
      const open = P.see && dd < 0.06;
      // Clear: the whole page is one pane over the desktop. Its ground opens, cards are faint panes on it, bars the
      // page scrolls under are a denser pane so words never cross words, and menus and dialogs stay solid. The denser
      // pane is the ground colour pulled most of the way to the grey Windows puts under the blur, because that is
      // what the thin wash around it looks like; the pure ground colour stood out as a bright box.
      // A hairline or a thin track (X's line under the reply field) is a line, not a pane.
      // A bar, where Kani has read the glass off the screen (P.glass): it takes the colours the glass has right where
      // the bar sits, read from the map of the glass (K.glass, handed over by glassVars below) at a few points along
      // it, so it looks like the page around it while hiding what scrolls under. Without a map, one colour.
      // (A picture of the map held to the window was tried first, 11-25: it drew as a white or black strip.)
      const GL = ['background-image', 'background-size', 'background-position', 'background-attachment', 'background-repeat'];
      const bar = P.see === 'clear' && !o.over && o.pinned && P.glass && !(el.offsetHeight > 0 && el.offsetHeight <= 6 && el.offsetWidth > 24);
      if (o.gl && !bar) {
        GL.forEach((k) => s.removeProperty(k));
        if (o.grad) s.setProperty('background-image', 'none', 'important');
        o.gl = false;
      }
      if (bar) {
        K.bar = (el) => {
          const G = K.glass;
          const b = G && el.getBoundingClientRect();
          const at = (x, y) => {
            const u = Math.max(0, Math.min(G.w - 1, ((x - G.pos[0]) / G.size[0]) * G.w - 0.5));
            const v = Math.max(0, Math.min(G.h - 1, ((y - G.pos[1]) / G.size[1]) * G.h - 0.5));
            const x0 = Math.floor(u), y0 = Math.floor(v), x1 = Math.min(G.w - 1, x0 + 1), y1 = Math.min(G.h - 1, y0 + 1);
            const px = (i, j, c) => G.px[(j * G.w + i) * 3 + c];
            return [0, 1, 2].map((c) => Math.round((px(x0, y0, c) * (x1 - u) + px(x1, y0, c) * (u - x0)) * (y1 - v) + (px(x0, y1, c) * (x1 - u) + px(x1, y1, c) * (u - x0)) * (v - y0) || px(x0, y0, c)));
          };
          let stops = [css(K.pal.glass, 0.88), css(K.pal.glass, 0.88)];
          let dir = 'to right';
          if (b && b.width > 0 && b.height > 0) {
            const wide = b.width >= b.height;
            const n = Math.max(1, Math.min(8, Math.ceil((wide ? b.width : b.height) / 150)));
            dir = wide ? 'to right' : 'to bottom';
            stops = [];
            for (let i = 0; i <= n; i++) stops.push(css(wide ? at(b.left + (b.width * i) / n, b.top + b.height / 2) : at(b.left + b.width / 2, b.top + (b.height * i) / n), 0.88));
          }
          el.style.setProperty('background-color', 'transparent', 'important');
          el.style.setProperty('background-image', 'linear-gradient(' + dir + ', ' + stops.join(', ') + ')', 'important');
        };
        K.bar(el);
        o.gl = true;
        (K.pins = K.pins || new Set()).add(el);
      } else if (P.see === 'clear' && el.offsetHeight > 0 && el.offsetHeight <= 6 && el.offsetWidth > 24) s.setProperty('background-color', css(mix(P.a, P.b, 0.5), 0.16 * o.bg[3]), 'important');
      else if (P.see === 'clear' && !o.over) s.setProperty('background-color', o.pinned ? css(mix(P.a, light(P.a) < 0.5 ? [34, 34, 34] : [238, 238, 238], 0.6), 0.6) : open ? 'transparent' : css(mix(P.a, P.b, 0.5), 0.1 * o.bg[3]), 'important');
      else s.setProperty('background-color', open ? 'transparent' : css(ground, o.bg[3]), 'important');
    }
    // No frosting for those bars: in a see-through page Chromium draws no backdrop blur at all (tried with ours and
    // with X's own, 11-24), so a bar is a wash dense enough to dim what passes under it and no denser. Where Kani has read the glass's own
    // colour off the screen (P.glass) the bar is that colour: it looks like the page around it and still hides what
    // scrolls under.
    if (o.fg) {
      // see-through text (YouTube's 70% white) is quiet text: judge it by how it shows on the page
      const t = depth(o.fg[3] < 1 ? mix(base, o.fg, o.fg[3]) : o.fg);
      const colourful = sat(o.fg) > 0.25;
      // Quiet text (times, counts, 'Translated from') stays dimmer than the main text but never below 4.5:1.
      // a five tone look has a quiet ink of its own for the dimmer text
      const fg = o.link || colourful ? readable(P.c, ground, 3.5) : P.e && t < 0.8 ? readable(P.e, ground, 4.5) : readable(mix(P.a, P.b, 0.55 + 0.45 * t), ground, 4.5);
      s.setProperty('color', css(fg, P.e && t < 0.8 && !o.link && !colourful ? 1 : o.fg[3]), 'important');
    }
    if (o.bd && o.bw > 0 && o.bd[3] > 0.05) s.setProperty('border-color', css(mix(P.a, P.b, 0.22)), 'important');
  }
  function sweep(root) {
    // one odd element must not stop the rest of the page being painted
    const one = (el) => {
      try {
        paint(el);
      } catch (e) {
        K.err = K.err || String(e && e.stack || e) + ' @ ' + el.tagName;
      }
    };
    one(root);
    if (root.querySelectorAll) for (const el of root.querySelectorAll('*')) one(el);
  }
  const start = () => {
    if (!document.getElementById('__kani_fade')) {
      const st = document.createElement('style');
      st.id = '__kani_fade';
      // YouTube's ambient mode paints a blurred copy of the video behind the player, up under the header: on a
      // tinted page it showed as a near-black block. It goes while the tint is on.
      st.textContent = '.__kfade::before, .__kfade::after { background-image: none !important; } #cinematics, #cinematics-container, ytd-watch-flexy #cinematics { display: none !important; }';
      (document.head || document.documentElement).append(st);
    }
    // the scrollbar (main.js SCROLLBAR) in the look's ink, the accent while it is held
    document.documentElement.style.setProperty('--kani-sb', css(K.pal.b, 0.34));
    document.documentElement.style.setProperty('--kani-sb-on', css(K.pal.b, 0.62));
    document.documentElement.style.setProperty('--kani-sb-held', css(K.pal.c, 0.9));
    // Clear: no frosting anywhere on the page, also where a site turns it on after we first saw the element.
    document.documentElement.classList.toggle('__kclear', K.pal.see === 'clear');
    document.documentElement.style.setProperty('background-color', css(K.pal.a, K.pal.see === 'clear' ? 0 : K.pal.see ? 0.74 : 1), 'important');
    // Always dark: switching it made sites like X swap their own theme mid-tint and rebuild half the page.
    document.documentElement.style.setProperty('color-scheme', 'dark');
    sweep(document.documentElement);
  };
  start();
  // New parts of the page (feeds, menus, comments) get painted as they arrive, a batch at a time.
  if (!K.obs) {
    K.obs = new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === 'attributes') K.queue.add(m.target);
        else for (const n of m.addedNodes) if (n.nodeType === 1) K.queue.add(n);
      }
      if (K.busy) return;
      K.busy = true;
      requestAnimationFrame(() => {
        const q = [...K.queue];
        K.queue.clear();
        K.busy = false;
        for (const n of q) if (n.isConnected) sweep(n);
      });
    });
    K.obs.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'dark', 'theater', 'fullscreen', 'active', 'selected'] });
  }
  return true;
}

// Runs inside the page: finds the article and shows only it, in Kani's type and colours.
function reader(pal) {
  if (document.getElementById('__kani_reader')) return true;
  const css = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
  const score = (el) => [...el.querySelectorAll('p')].reduce((n, p) => n + (p.innerText || '').trim().length, 0);
  const cands = [...document.querySelectorAll('article, main, [role=main], #content, .post, .entry, .article, #mw-content-text, div, section')];
  let best = null;
  let top = 0;
  for (const el of cands) {
    const s = score(el);
    // prefer the smallest element that still holds most of the text
    if (s > top * 1.15 || (s >= top * 0.85 && best && best.contains(el))) {
      best = el;
      top = Math.max(top, s);
    }
  }
  if (!best || top < 400) return false;
  const keep = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'BLOCKQUOTE', 'UL', 'OL', 'PRE', 'FIGURE', 'IMG', 'TABLE']);
  const out = document.createElement('div');
  out.id = '__kani_reader';
  const title = document.createElement('h1');
  title.textContent = (document.querySelector('h1') || {}).innerText || document.title;
  out.append(title);
  const walk = (el) => {
    for (const c of el.children) {
      if (/^(nav|aside|footer|header|form|button|script|style)$/i.test(c.tagName) || /nav|footer|sidebar|comment|share|related|promo|advert|cookie|banner|infobox|navbox|toc|reference/i.test(c.className + ' ' + c.id)) continue;
      if (keep.has(c.tagName)) {
        if (c.tagName === 'H1' && c.innerText === title.textContent) continue;
        const k = c.cloneNode(true);
        for (const bad of k.querySelectorAll('script, style, button, sup.reference, .mw-editsection')) bad.remove();
        out.append(k);
      } else walk(c);
    }
  };
  walk(best);
  const st = document.createElement('style');
  st.id = '__kani_reader_css';
  st.textContent = `
    html, body { background: ${css(pal.a)} !important; margin: 0 !important; }
    body > *:not(#__kani_reader) { display: none !important; }
    #__kani_reader { max-width: 680px; margin: 0 auto; padding: 56px 24px 120px; color: ${css(pal.b)}; font: 18px/1.7 Bahnschrift, 'Segoe UI', sans-serif; }
    #__kani_reader *:not(img) { background: transparent !important; border-color: rgba(127,127,127,.3) !important; float: none !important; width: auto !important; }
    #__kani_reader a, #__kani_reader a * { color: ${css(pal.c)} !important; }
    #__kani_reader h1 { font-size: 44px; line-height: 1.05; font-weight: 700; font-stretch: 75%; color: ${css(pal.c)}; margin: 0 0 32px; }
    #__kani_reader h2, #__kani_reader h3 { font-stretch: 75%; color: ${css(pal.c)}; margin: 1.6em 0 .4em; line-height: 1.15; }
    #__kani_reader p, #__kani_reader li { color: ${css(pal.b)}; opacity: .92; }
    #__kani_reader a { color: ${css(pal.c)}; text-underline-offset: 3px; }
    #__kani_reader img { max-width: 100%; height: auto; border-radius: 8px; }
    #__kani_reader figure { margin: 24px 0; }
    #__kani_reader figcaption { font-size: 14px; opacity: .6; }
    #__kani_reader blockquote { border-left: 3px solid ${css(pal.c)}; margin: 1em 0; padding-left: 18px; }
    #__kani_reader pre { white-space: pre-wrap; background: rgba(255,255,255,.06); padding: 12px; border-radius: 8px; }
    #__kani_reader table { border-collapse: collapse; font-size: 15px; }
    #__kani_reader td, #__kani_reader th { border: 1px solid rgba(127,127,127,.3); padding: 4px 8px; }
  `;
  document.head.append(st);
  document.body.append(out);
  window.scrollTo(0, 0);
  return true;
}

const hex = (h) => {
  const s = String(h || '').replace('#', '');
  const v = s.length === 3 ? s.split('').map((x) => x + x).join('') : s;
  return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) || 0);
};
// see: the page's ground lets the world behind it through (Planet).
// Four and five tone looks: d is the surface (cards, boxes, bars), e the quiet ink (times, counts, names).
const palette = (p, swap, see) => ({ a: hex(swap ? p.b : p.a), b: hex(swap ? p.a : p.b), c: hex(p.c && !swap ? p.c : swap ? p.a : p.b), d: p.d && !swap ? hex(p.d) : null, e: p.e && !swap ? hex(p.e) : null, see: see === true ? 'planet' : see || false });

// Runs inside the page: takes Tint or Reader off again, leaving the page as the site made it.
function undo() {
  for (const el of document.querySelectorAll('.__kfade')) el.classList.remove('__kfade');
  document.documentElement.classList.remove('__kclear');
  for (const id of ['__kani_reader', '__kani_reader_css', '__kani_fade']) {
    const el = document.getElementById(id);
    if (el) el.remove();
  }
  const K = window.__kaniTint;
  if (!K) return true;
  if (K.obs) K.obs.disconnect();
  for (const el of K.done || []) {
    const o = K.orig.get(el);
    if (o && o.own) for (const [k, v, pr] of o.own) v ? el.style.setProperty(k, v, pr) : el.style.removeProperty(k);
  }
  for (const k of ['--kani-sb', '--kani-sb-on', '--kani-sb-held']) document.documentElement.style.removeProperty(k);
  document.documentElement.style.removeProperty('color-scheme');
  document.documentElement.style.removeProperty('background-color');
  delete window.__kaniTint;
  return true;
}
const clear = (wc) => (!wc || wc.isDestroyed() || !/^https?:/.test(wc.getURL()) ? Promise.resolve(false) : wc.executeJavaScript(`(${undo.toString()})()`, true).catch(() => false));

// Puts a site's look on a page once it has loaded. look: 'tint' or 'reader'.
function apply(wc, look, pal) {
  if (!wc || wc.isDestroyed() || !/^https?:/.test(wc.getURL())) return Promise.resolve(false);
  const fn = look === 'reader' ? reader : look === 'tint' ? tint : null;
  if (!fn) return Promise.resolve(false);
  return wc.executeJavaScript(`(${fn.toString()})(${JSON.stringify(pal)})`, true).catch(() => false);
}

// Runs inside the page: keeps the map of the glass (main.js readGlassNow) and paints the bars from it again.
// g: { w, h, px: red, green, blue per cell, size and pos: where the map lies on this page, in its own points }.
function glassVars(g) {
  const K = window.__kaniTint;
  if (!K) return false;
  K.glass = g;
  for (const el of K.pins || []) {
    if (!el.isConnected) K.pins.delete(el);
    else if (K.bar && (K.orig.get(el) || {}).gl) K.bar(el);
  }
  return true;
}
const ok = (wc) => wc && !wc.isDestroyed() && /^https?:/.test(wc.getURL());
const glass = (wc, g) => (ok(wc) ? wc.executeJavaScript(`(${glassVars.toString()})(${JSON.stringify(g)})`, true).catch(() => false) : Promise.resolve(false));
// Runs inside the page: where its bars are now, as [left, top, width, height].
function barRects() {
  const K = window.__kaniTint;
  const out = [];
  for (const el of (K && K.pins) || []) {
    if (!el.isConnected) { K.pins.delete(el); continue; }
    const b = el.getBoundingClientRect();
    if (b.width > 0 && b.height > 0 && out.length < 300) out.push([b.left, b.top, b.width, b.height]);
  }
  return out;
}
const bars = (wc) => (ok(wc) ? wc.executeJavaScript(`(${barRects.toString()})()`, true).catch(() => []) : Promise.resolve([]));

module.exports = { apply, clear, palette, glass, bars };
