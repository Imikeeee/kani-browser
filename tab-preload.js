// Runs in every page before its own scripts. Electron has no prompt() box, so pages that ask for a line of text
// (Daygo's "What is wrong here?") got nothing. This gives them Kani's own: the page waits while it is open,
// as with any browser's prompt. Nothing else crosses.
const { contextBridge, ipcRenderer, webFrame } = require('electron');

// A page Kani will tint is held out of sight until the tint is on it (sitelook.js marks the page data-kin), then fades
// in: before, every load and reload showed the site's own white or black first. If the tint never comes, the page
// shows after 2.5 seconds anyway.
// The tint is put on from here, in the page's first frame, once the site's style sheets are in: it waited for the
// site's scripts and a word from Kani (dom-ready), which kept pages blank twice as long as untinted (Reddit 1.4 s
// against 0.7). Parts the site adds later are sorted before they are drawn. Kani's own word at dom-ready still
// comes, and puts the tint on if this did not.
try {
  // The page's own ground is painted under everything even while the page is invisible (Wikipedia's grey), so it goes too.
  const held = 'html:not([data-kin]):not(#__kani_)';
  const early = window.top === window && ipcRenderer.sendSync('page:early');
  if (early) {
    webFrame.insertCSS(`${held}{opacity:0;animation:__kani_show 0s 2.5s forwards}${held},${held} body{background:transparent!important}html[data-kin]{transition:opacity .1s ease-out}@keyframes __kani_show{to{opacity:1}}`);
    if (early.src && contextBridge.executeInMainWorld) {
      const go = new Function('pal', `return (${early.src})(pal)`);
      // style sheets the page is still waiting for: sorted against them missing, everything came out wrong
      const ready = () => document.body && [...document.querySelectorAll('link[rel~=stylesheet]')].every((l) => l.sheet || l.disabled || !l.isConnected);
      const tries = { n: 0 };
      const frame = () => {
        if (document.documentElement && document.documentElement.hasAttribute('data-kin')) return; // already on
        if (ready()) return contextBridge.executeInMainWorld({ func: go, args: [early.pal] });
        if (++tries.n < 600) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    }
  }
} catch {}

contextBridge.exposeInMainWorld('__kaniPrompt', (msg, value) => ipcRenderer.sendSync('page:prompt', String(msg ?? ''), String(value ?? '')));
const swap = `(() => {
  const ask = window.__kaniPrompt;
  window.prompt = function prompt(message, value) { const r = ask(message === undefined ? '' : message, value === undefined ? '' : value); return r === null ? null : String(r); };
})();`;
if (contextBridge.executeInMainWorld) contextBridge.executeInMainWorld({ func: new Function(swap) });
// Passkeys: a page's silent ask (mediation "conditional", meant for suggestions in a sign-in field) puts up
// Windows' Security box on every visit. Kani answers it as Chrome does when you never pick a passkey: nothing,
// until the page gives up. A passkey asked for by a button still works.
const quiet = `(() => {
  const c = navigator.credentials;
  if (c && c.get) {
    const get = c.get.bind(c);
    c.get = function (o) {
      if (!o || o.mediation !== 'conditional' || !o.publicKey) return get(o);
      return new Promise((_ok, no) => o.signal && o.signal.addEventListener('abort', () => no(new DOMException('The operation was aborted.', 'AbortError'))));
    };
  }
  if (window.PublicKeyCredential && PublicKeyCredential.isConditionalMediationAvailable) PublicKeyCredential.isConditionalMediationAvailable = () => Promise.resolve(false);
})();`;
if (contextBridge.executeInMainWorld) contextBridge.executeInMainWorld({ func: new Function(quiet) });
// Payment buttons: Electron has PaymentRequest but no payment service behind it, so Google Pay's button said ready
// and then did nothing when clicked. Without it, Google Pay opens its own pay.google.com window (as in Firefox) and
// shops fall back to their card form. Apple Pay only exists in Safari.
const noPay = `for (const k of ['PaymentRequest', 'PaymentResponse', 'PaymentAddress', 'PaymentRequestUpdateEvent', 'PaymentMethodChangeEvent']) delete window[k];`;
if (contextBridge.executeInMainWorld) contextBridge.executeInMainWorld({ func: new Function(noPay) });
else webFrame.executeJavaScript(swap);

// A page's "choose file" opens Atrium's picker (when Atrium is on this PC) instead of Windows' window. The files
// come back from Kani's main process and are put in the page's file box as if chosen the usual way.
// Many upload buttons take the window getting focus back as "the file window closed with nothing picked" and throw
// their file box away. Atrium's window closes a moment before its files arrive here, so the page doesn't hear that
// focus until the files are in its box.
// The floating video's "Back to tab" button: Kani's main process brings this tab forward (main.js, tab:pip-back).
// Any frame (YouTube embeds float from an iframe). Closing it with X pauses the video in Chromium; Back to tab leaves it
// playing, so a video that stopped right as it came back doesn't pull the tab forward.
window.addEventListener('leavepictureinpicture', (e) => {
  const v = e.target;
  const playing = v && v.paused === false;
  setTimeout(() => { if (!playing || !v.paused) ipcRenderer.send('tab:pip-back'); }, 50);
}, true);
let picking = false;
window.addEventListener('focus', (e) => { if (picking) e.stopImmediatePropagation(); }, true);
if (ipcRenderer.sendSync('page:hasAtrium')) {
  document.addEventListener('click', (e) => {
    const el = e.composedPath()[0];
    if (!(el instanceof HTMLInputElement) || el.type !== 'file' || el.disabled || el.webkitdirectory) return;
    e.preventDefault();
    picking = true;
    const done = () => setTimeout(() => { picking = false; }, 300);
    ipcRenderer.invoke('page:pickFiles', { multi: el.multiple, accept: el.accept || '' }).finally(done).then((files) => {
      if (!files || !files.length) return el.dispatchEvent(new Event('cancel'));
      const dt = new DataTransfer();
      for (const f of files) dt.items.add(new File([f.data], f.name, { type: f.type, lastModified: f.mtime }));
      el.files = dt.files;
      el.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }).catch(() => {});
  }, true);
}

// Links grow into pages: Kani is told where a clicked link sits on screen (its box only, nothing of the page),
// so the next page can grow out of it and Back can shrink into it again.
window.addEventListener('click', (e) => {
  if (window !== window.top) return; // a link in a frame inside the page: its place on screen isn't known here
  if (e.button !== 0 || e.ctrlKey || e.shiftKey || e.metaKey || e.altKey) return;
  const a = e.target instanceof Element && e.target.closest('a[href]');
  if (!a || (a.target && a.target !== '_self') || /^(javascript:|#)/i.test(a.getAttribute('href') || '')) return;
  const r = a.getBoundingClientRect();
  const z = webFrame.getZoomFactor();
  if (r.width < 2 || r.height < 2) return;
  ipcRenderer.send('page:link', { x: r.left * z, y: r.top * z, w: r.width * z, h: r.height * z });
}, true);

// Link previews (Sean 11-29): resting on a link for half a second asks Kani to show its page in a card beside it.
// Only the address and where the link sits are sent; Kani closes the card when the pointer leaves both.
let peekA = null;
let peekT = 0;
document.addEventListener('mouseover', (e) => {
  if (window !== window.top) return;
  const a = e.target instanceof Element && e.target.closest('a[href]');
  if (a === peekA) return;
  clearTimeout(peekT);
  peekA = a || null;
  if (!a || !/^https?:/i.test(a.href) || e.buttons) return;
  const u = new URL(a.href);
  if (u.origin + u.pathname + u.search === location.origin + location.pathname + location.search) return; // the same page
  // Only links that leave the site (Sean 11-29): a site's own links are its menus, buttons and @mentions, and
  // many draw their own hover card (X). Shift held while resting on a link previews it anyway.
  const site = (h) => h.replace(/^www\./, '').split('.').slice(-2).join('.');
  const own = site(u.hostname) === site(location.hostname);
  const chrome = a.closest('nav, header, [role=navigation], [role=tab], [role=menuitem], [role=button]') || !a.textContent.trim();
  if ((own || chrome) && !e.shiftKey) return;
  peekT = setTimeout(() => {
    if (peekA !== a || !a.isConnected) return;
    const r = a.getBoundingClientRect();
    const z = webFrame.getZoomFactor();
    ipcRenderer.send('page:peek', { url: a.href, x: r.left * z, y: r.top * z, w: r.width * z, h: r.height * z });
  }, 550);
}, true);
document.addEventListener('mousedown', () => (clearTimeout(peekT), (peekA = null)), true);

// Autofill: Kani's own saved addresses. A field that asks for part of an address (its autocomplete word, else its
// name, id, placeholder or label) offers them when you click into it; picking one fills every such field of the
// form. Sending a form with an address in it offers to save it. Only what you pick crosses into the page.
const KINDS = [
  ['email', /e-?mail/i],
  ['tel', /phone|tel(ephone)?\b|mobile|handy/i],
  ['given', /first.?name|given|vorname|prenom|fname/i],
  ['family', /last.?name|family|surname|nachname|lname/i],
  ['org', /company|organi[sz]ation|firma/i],
  ['line2', /address.?(line)?.?2|apt|suite|unit|apartment|adresszusatz/i],
  ['street', /address.?(line)?.?1|street|addr|strasse|straße|rue/i],
  ['city', /city|town|locality|\bort\b|stadt|ville/i],
  ['state', /state|province|region|county|bundesland/i],
  ['zip', /zip|postal|post.?code|plz/i],
  ['country', /country|\bland\b|pays/i],
  ['name', /full.?name|^name$|your.?name|\bname\b/i],
];
const AUTO = { 'given-name': 'given', 'family-name': 'family', name: 'name', email: 'email', tel: 'tel', 'tel-national': 'tel', organization: 'org', 'street-address': 'street', 'address-line1': 'street', 'address-line2': 'line2', 'address-level2': 'city', 'address-level1': 'state', 'postal-code': 'zip', country: 'country', 'country-name': 'country' };
const fillable = (el) => (el instanceof HTMLInputElement && /^(text|email|tel|search|)$/i.test(el.type) && !el.readOnly) || el instanceof HTMLSelectElement;
function kindOf(el) {
  if (!fillable(el) || el.disabled) return '';
  const ac = (el.getAttribute('autocomplete') || '').toLowerCase().split(/\s+/).filter((w) => !/^(section-|shipping|billing|home|work|mobile)/.test(w)).pop() || '';
  if (ac === 'off' || ac === 'new-password' || ac === 'one-time-code' || /^cc-/.test(ac)) return '';
  if (AUTO[ac]) return AUTO[ac];
  if (el.type === 'email') return 'email';
  if (el.type === 'tel') return 'tel';
  if (el.type === 'search') return '';
  // a label wrapped around a list of choices holds the choices' text too; only the label's own words count
  const label = ((el.labels && el.labels[0] && el.labels[0].textContent.replace(el.textContent, '')) || el.getAttribute('aria-label') || '');
  const text = [el.name, el.id, el.placeholder, label].join(' ').slice(0, 200);
  if (/search|query|captcha|coupon|promo|card|cvv|cvc|password|user.?name|login/i.test(text)) return '';
  const hit = KINDS.find(([, re]) => re.test(text));
  return hit ? hit[0] : '';
}
const scopeOf = (el) => el.form || el.closest('form, [role=form], fieldset') || document;
const fieldsIn = (scope) => [...scope.querySelectorAll('input, select')].map((el) => [el, kindOf(el)]).filter(([, k]) => k);
// the page sees a fill as typing: the value is set the way its own framework expects, then input and change
function put(el, v) {
  if (v == null || v === '') return;
  if (el instanceof HTMLSelectElement) {
    const want = String(v).toLowerCase();
    const o = [...el.options].find((o) => o.value.toLowerCase() === want || o.text.trim().toLowerCase() === want) || [...el.options].find((o) => want.length > 2 && o.text.toLowerCase().startsWith(want));
    if (!o) return;
    el.value = o.value;
  } else {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, String(v));
  }
  el.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}
let fillFrom = null;
document.addEventListener('focusin', (e) => {
  const el = e.composedPath()[0];
  const k = window === window.top && el instanceof Element && kindOf(el);
  if (!k || (el.value && el instanceof HTMLInputElement)) return;
  if (fieldsIn(scopeOf(el)).length < 2 && k !== 'email' && k !== 'tel') return;
  fillFrom = el;
  const r = el.getBoundingClientRect();
  const z = webFrame.getZoomFactor();
  ipcRenderer.send('fill:focus', { kind: k, x: r.left * z, y: r.bottom * z, w: r.width * z });
}, true);
ipcRenderer.on('fill:do', (_e, a) => {
  const el = fillFrom;
  if (!el || !el.isConnected || !a) return;
  const full = [a.given, a.family].filter(Boolean).join(' ');
  const value = { ...a, name: full, given: a.given, family: a.family };
  // a form with one name field gets the whole name; with two, each its half
  for (const [f, k] of fieldsIn(scopeOf(el))) if (!f.value || f === el || f instanceof HTMLSelectElement) put(f, value[k]);
});
// Sending a form: what was typed into its address fields, if it is an address, is offered for saving.
function offer(scope) {
  const got = {};
  for (const [f, k] of fieldsIn(scope)) {
    const v = f instanceof HTMLSelectElement ? (f.selectedOptions[0] && f.selectedOptions[0].text.trim()) || '' : f.value.trim();
    if (v && !got[k]) got[k] = v.slice(0, 200);
  }
  if (got.name && !got.given) [got.given, ...got.family] = got.name.split(/\s+/), (got.family = (got.family || []).join(' '));
  delete got.name;
  if (got.street && (got.zip || got.city)) ipcRenderer.send('fill:offer', got);
}
document.addEventListener('submit', (e) => e.target instanceof HTMLFormElement && offer(e.target), true);
document.addEventListener('click', (e) => {
  const b = e.target instanceof Element && e.target.closest('button, input[type=submit]');
  if (!b || (b.type && b.type !== 'submit' && !/continue|next|save|place order|weiter|submit/i.test(b.textContent || ''))) return;
  offer(b.form || scopeOf(b));
}, true);

// Cards: the same, for card fields. Payment pages often put each card field in its own little page from the
// payment company (Stripe and the like), so this runs in those too, and a picked card fills every one of them.
const CARD_AUTO = { 'cc-number': 'num', 'cc-name': 'name', 'cc-exp': 'exp', 'cc-exp-month': 'month', 'cc-exp-year': 'year', 'cc-csc': 'csc' };
const CARD_RE = [
  ['csc', /cvc|cvv|csc|security.?code|card.?code|pr(ü|ue)fnummer/i],
  ['num', /card.?num|cc.?num|cardnumber|credit.?card|kartennummer|num(e|é)ro.?(de.?)?carte/i],
  ['name', /name.?on.?card|card.?holder|cc.?name|karteninhaber|titulaire/i],
  ['month', /exp\w*.?month|cc.?month|exp.?mm\b|\bmonth\b/i],
  ['year', /exp\w*.?year|cc.?year|exp.?yy|\byear\b/i],
  ['exp', /expir|exp.?date|mm.?\/.?yy|valid.?thru|ablauf|g(ü|ue)ltig/i],
];
function cardKindOf(el) {
  if (!fillable(el) || el.disabled) return '';
  const ac = (el.getAttribute('autocomplete') || '').toLowerCase().split(/\s+/).pop() || '';
  if (CARD_AUTO[ac]) return CARD_AUTO[ac];
  if (ac === 'off' && !/card|cc|exp/i.test(el.name + el.id)) return '';
  const label = ((el.labels && el.labels[0] && el.labels[0].textContent.replace(el.textContent, '')) || el.getAttribute('aria-label') || '');
  const text = [el.name, el.id, el.placeholder, label].join(' ').slice(0, 200);
  const hit = CARD_RE.find(([, re]) => re.test(text));
  // month and year only count beside a card number, so a date of birth is left alone
  if (hit && (hit[0] === 'month' || hit[0] === 'year') && !document.querySelector('[autocomplete=cc-number], input[name*=card i], input[id*=card i]')) return '';
  return hit ? hit[0] : '';
}
const cardFields = () => [...document.querySelectorAll('input, select')].map((el) => [el, cardKindOf(el)]).filter(([, k]) => k);
document.addEventListener('focusin', (e) => {
  const el = e.composedPath()[0];
  const k = el instanceof Element && cardKindOf(el);
  if (!k || k === 'csc' || (el instanceof HTMLInputElement && el.value)) return;
  const r = el.getBoundingClientRect();
  const z = webFrame.getZoomFactor();
  // inside a payment company's frame, where the field sits on screen isn't known here: the menu opens at the pointer
  ipcRenderer.send('fill:cardfocus', { top: window === window.top, x: r.left * z, y: r.bottom * z });
}, true);
ipcRenderer.on('fill:card', (_e, c) => {
  if (!c) return;
  let csc = null;
  for (const [f, k] of cardFields()) {
    if (k === 'csc') { csc = csc || f; continue; }
    if (!c.month && (k === 'exp' || k === 'month' || k === 'year')) continue;
    if (f instanceof HTMLInputElement && f.value && document.activeElement !== f) continue;
    const ml = f instanceof HTMLInputElement ? f.maxLength : -1;
    const hint = (f.placeholder || '') + ' ' + (f.getAttribute('aria-label') || '');
    let v = '';
    if (k === 'num') v = c.number;
    else if (k === 'name') v = c.name;
    else if (k === 'month') v = f instanceof HTMLSelectElement && ![...f.options].some((o) => o.value === c.month || o.text.trim() === c.month) ? String(+c.month) : c.month;
    else if (k === 'year') v = (f instanceof HTMLSelectElement ? [...f.options].some((o) => o.value === c.year || o.text.trim() === c.year) : ml < 0 || ml >= 4) ? c.year : c.year.slice(-2);
    else if (k === 'exp') v = c.month + (/\s\/\s/.test(hint) ? ' / ' : '/') + (/yyyy|jjjj|aaaa/i.test(hint) || (ml >= 7 && ml !== 524288 && ml < 9 && !/yy/i.test(hint)) ? c.year : c.year.slice(-2));
    if (v) put(f, v);
  }
  // the security code is never kept: the field for it is where you type next
  if (csc && !csc.value) csc.focus();
});
// Paying with a card typed by hand: offered for saving once the form is sent (never its security code).
function cardOffer() {
  const got = {};
  for (const [f, k] of cardFields()) {
    const v = f instanceof HTMLSelectElement ? (f.selectedOptions[0] && (f.selectedOptions[0].value || f.selectedOptions[0].text)) || '' : f.value.trim();
    if (v && !got[k] && k !== 'csc') got[k] = v.slice(0, 40);
  }
  if (got.exp) {
    const m = /(\d{1,2})\s*[/\-.]\s*(\d{2,4})/.exec(got.exp);
    if (m) (got.month = m[1]), (got.year = m[2]);
  }
  if (got.num && got.num.replace(/\D/g, '').length >= 12) ipcRenderer.send('fill:cardoffer', { number: got.num, name: got.name || '', month: got.month || '', year: got.year || '' });
}
document.addEventListener('submit', () => cardOffer(), true);
document.addEventListener('click', (e) => {
  const b = e.target instanceof Element && e.target.closest('button, input[type=submit]');
  if (b && (b.type === 'submit' || /pay|place order|buy|continue|zahlen|kaufen|bestellen/i.test(b.textContent || ''))) cardOffer();
}, true);
