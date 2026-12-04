const { contextBridge, ipcRenderer } = require('electron');

// The live view's only bridge (main.js agentPip): pictures of the tab and what the model is doing come in, and its
// own buttons (close, jump, stop, how wide a picture it can use) go back.
contextBridge.exposeInMainWorld('pip', {
  on: (fn) => ipcRenderer.on('pip', (_e, m) => fn(m)),
  do: (op) => ipcRenderer.send('pip:do', op),
});
