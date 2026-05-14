// ATLAS Operations · preload bridge
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ppAPI', {
  isElectron: true,
  getVersion: () => ipcRenderer.invoke('app:get-version'),
  setDisplayMode: (mode) => ipcRenderer.invoke('app:set-display-mode', mode),
  saveFile: (payload) => ipcRenderer.invoke('app:save-file', payload),
  openFile: (payload) => ipcRenderer.invoke('app:open-file', payload),
});

contextBridge.exposeInMainWorld('dbAPI', {
  isElectron: true,
  info:       ()              => ipcRenderer.invoke('db:info'),
  getAll:     ()              => ipcRenderer.invoke('db:get-all'),
  set:        (key, value)    => ipcRenderer.invoke('db:set', { key, value }),
  setMany:    (entries)       => ipcRenderer.invoke('db:set-many', entries),
  remove:     (key)           => ipcRenderer.invoke('db:remove', key),
  audit:      (entry)         => ipcRenderer.invoke('db:audit', entry),
  changePath: ()              => ipcRenderer.invoke('db:change-path'),
  backup:     ()              => ipcRenderer.invoke('db:backup'),
});
