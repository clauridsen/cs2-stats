const path = require('path');
const { app, BrowserWindow, ipcMain, shell } = require('electron');
const { DEMO_PLAYER_ID, DEMO_FRIEND_ID, demoPlayer } = require('./lib/demo-data');
const { loadPlayerData } = require('./lib/player-data');
const { readSettings, updateSettings, updateFriends } = require('./lib/settings');
const updater = require('./lib/updater');

const DEMO_MODE = process.argv.includes('--demo');

function openExternally(url) {
  if (/^https:\/\//.test(url)) shell.openExternal(url);
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1320,
    height: 900,
    minWidth: 980,
    minHeight: 640,
    title: 'CS2 Stats',
    backgroundColor: '#0b0d12',
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'renderer', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  // Links always open in the user's browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    openExternally(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (url.startsWith('file://')) return;
    event.preventDefault();
    openExternally(url);
  });
}

/** Wraps a handler so the renderer always gets { ok: true, ... } or { ok: false, error }. */
const safely =
  (handler) =>
  async (_event, ...args) => {
    try {
      return { ok: true, ...(await handler(...args)) };
    } catch (error) {
      return { ok: false, error: error.message || String(error) };
    }
  };

async function loadPlayer(input, options) {
  if (DEMO_MODE) {
    const steamId = String(input).match(/\d{17}/)?.[0] || DEMO_PLAYER_ID;
    return { data: demoPlayer(steamId), warnings: ['Demo-tilstand: data er opdigtede testdata.'] };
  }
  const { warnings, ...data } = await loadPlayerData(input, options);
  return { data, warnings };
}

function getSettings() {
  const settings = readSettings();
  if (DEMO_MODE && !settings.myId) {
    return { ...settings, myId: DEMO_PLAYER_ID, friends: [DEMO_FRIEND_ID] };
  }
  return settings;
}

ipcMain.handle('settings:get', getSettings);
ipcMain.handle('settings:set', (_event, changes) => updateSettings(changes));
ipcMain.handle('friends:set', (_event, ids) => updateFriends(ids));
ipcMain.handle(
  'player:load',
  safely((input) => loadPlayer(input)),
);
ipcMain.handle(
  'friend:load',
  safely((input) => loadPlayer(input, { isFriend: true })),
);
ipcMain.handle('app:version', () => app.getVersion());
ipcMain.handle(
  'update:check',
  safely(() => updater.checkForUpdate()),
);
ipcMain.handle('update:install', (event) =>
  updater.downloadAndInstall((progress) => {
    if (!event.sender.isDestroyed()) event.sender.send('update:progress', progress);
  }),
);

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
