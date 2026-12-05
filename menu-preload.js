const { contextBridge, ipcRenderer } = require('electron');

// The menu window's only bridge: it is told what to show, and says its size and which row was picked.
contextBridge.exposeInMainWorld('menu', {
  onShow: (fn) => ipcRenderer.on('menu:show', (_e, m) => fn(m)),
  size: (w, h) => ipcRenderer.send('menu:size', w, h),
  pick: (key) => ipcRenderer.send('menu:pick', key),
  hover: (key) => ipcRenderer.send('menu:hover', key),
  pin: (key) => ipcRenderer.send('menu:pin', key),
  close: () => ipcRenderer.send('menu:close'),
});
