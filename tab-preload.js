// Runs in every page before its own scripts. Electron has no prompt() box, so pages that ask for a line of text
// (Daygo's "What is wrong here?") got nothing. This gives them Kani's own: the page waits while it is open,
// as with any browser's prompt. Nothing else crosses.
const { contextBridge, ipcRenderer, webFrame } = require('electron');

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
else webFrame.executeJavaScript(swap);

// A page's "choose file" opens Atrium's picker (when Atrium is on this PC) instead of Windows' window. The files
// come back from Kani's main process and are put in the page's file box as if chosen the usual way.
if (ipcRenderer.sendSync('page:hasAtrium')) {
  document.addEventListener('click', (e) => {
    const el = e.composedPath()[0];
    if (!(el instanceof HTMLInputElement) || el.type !== 'file' || el.disabled || el.webkitdirectory) return;
    e.preventDefault();
    ipcRenderer.invoke('page:pickFiles', { multi: el.multiple, accept: el.accept || '' }).then((files) => {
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
  if (e.button !== 0 || e.ctrlKey || e.shiftKey || e.metaKey || e.altKey) return;
  const a = e.target instanceof Element && e.target.closest('a[href]');
  if (!a || (a.target && a.target !== '_self') || /^(javascript:|#)/i.test(a.getAttribute('href') || '')) return;
  const r = a.getBoundingClientRect();
  const z = webFrame.getZoomFactor();
  if (r.width < 2 || r.height < 2) return;
  ipcRenderer.send('page:link', { x: r.left * z, y: r.top * z, w: r.width * z, h: r.height * z });
}, true);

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
  const k = el instanceof Element && kindOf(el);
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

// Ctrl and the mouse wheel zooms the page, unless the page used the wheel itself (a map, a drawing tool).
// A touchpad sends many small moves, so they are added up into steps.
let wheelSum = 0;
window.addEventListener('wheel', (e) => {
  if (!e.ctrlKey || e.defaultPrevented) return;
  e.preventDefault();
  wheelSum += e.deltaY;
  if (Math.abs(wheelSum) < 60) return;
  ipcRenderer.send('page:zoom', wheelSum < 0 ? 1 : -1);
  wheelSum = 0;
}, { passive: false });
