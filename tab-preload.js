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
