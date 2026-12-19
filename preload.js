const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (s) => ipcRenderer.invoke('settings:set', s),
  load: (input) => ipcRenderer.invoke('stats:load', input),
  loadFriend: (input) => ipcRenderer.invoke('friend:load', input),
  setFriends: (list) => ipcRenderer.invoke('friends:set', list),
  openExternal: (url) => ipcRenderer.invoke('open:external', url),
  version: () => ipcRenderer.invoke('app:version'),
  checkUpdate: () => ipcRenderer.invoke('update:check'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  onUpdateProgress: (cb) => { const h = (_e, p) => cb(p); ipcRenderer.on('update:progress', h); return () => ipcRenderer.removeListener('update:progress', h); },
});
