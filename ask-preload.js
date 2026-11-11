const { contextBridge, ipcRenderer } = require('electron');

// The ask box's only bridge: what to show comes in the address, the answer goes back once.
contextBridge.exposeInMainWorld('ask', {
  size: (w, h) => ipcRenderer.send('ask:size', w, h),
  done: (v) => ipcRenderer.send('ask:done', v),
});
