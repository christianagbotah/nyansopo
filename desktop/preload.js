const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('nyansapoDesktop', {
  platform: process.platform,
  electron: process.versions.electron,
  chrome: process.versions.chrome,
});
