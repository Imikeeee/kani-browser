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
else webFrame.executeJavaScript(swap);
