const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (s) => ipcRenderer.invoke('settings:set', s),
  load: (input) => ipcRenderer.invoke('stats:load', input),
  loadFriend: (input) => ipcRenderer.invoke('friend:load', input),
  setFriends: (list) => ipcRenderer.invoke('friends:set', list),
  openExternal: (url) => ipcRenderer.invoke('open:external', url),
});
