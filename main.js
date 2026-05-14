// ATLAS Operations · Electron entry point
// Wraps index.html in a desktop window. Run: npm start  ·  Build: npm run build
const { app, BrowserWindow, Menu, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const db = require('./db');

let mainWindow = null;
let dbInitInfo = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 680,
    title: 'ATLAS Operations',
    backgroundColor: '#0b0d10',
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  Menu.setApplicationMenu(null);
  mainWindow.loadFile('index.html');

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
}

ipcMain.handle('app:get-version', () => app.getVersion());

ipcMain.handle('app:set-display-mode', (event, mode) => {
  const win = BrowserWindow.fromWebContents(event.sender) || mainWindow;
  if (!win) return;
  if (mode === 'fullscreen') {
    win.setKiosk(false); win.setFullScreen(true);
  } else if (mode === 'maximized') {
    win.setKiosk(false); win.setFullScreen(false); win.maximize();
  } else {
    win.setKiosk(false); win.setFullScreen(false);
    if (win.isMaximized()) win.unmaximize();
    win.setSize(1440, 900); win.center();
  }
});

ipcMain.handle('app:save-file', async (event, { suggestedName, filters, content, encoding }) => {
  const win = BrowserWindow.fromWebContents(event.sender) || mainWindow;
  const result = await dialog.showSaveDialog(win, {
    defaultPath: suggestedName,
    filters: filters || [{ name: 'Todos', extensions: ['*'] }],
  });
  if (result.canceled || !result.filePath) return { ok: false, canceled: true };
  try {
    if (content instanceof Uint8Array || Buffer.isBuffer(content)) {
      fs.writeFileSync(result.filePath, Buffer.from(content));
    } else {
      fs.writeFileSync(result.filePath, content, encoding || 'utf8');
    }
    return { ok: true, path: result.filePath };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('app:open-file', async (event, { filters } = {}) => {
  const win = BrowserWindow.fromWebContents(event.sender) || mainWindow;
  const result = await dialog.showOpenDialog(win, {
    properties: ['openFile'],
    filters: filters || [{ name: 'Datos', extensions: ['csv', 'xlsx', 'xls', 'txt'] }],
  });
  if (result.canceled || result.filePaths.length === 0) return { ok: false, canceled: true };
  try {
    const buf = fs.readFileSync(result.filePaths[0]);
    return { ok: true, path: result.filePaths[0], name: path.basename(result.filePaths[0]), bytes: buf };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// ============== IPC: Base de datos ==============
ipcMain.handle('db:info', () => {
  try { return { ok: true, info: db.info() }; }
  catch (e) { return { ok: false, error: e.message }; }
});
ipcMain.handle('db:get-all', () => {
  try { return { ok: true, data: db.getAll() }; }
  catch (e) { return { ok: false, error: e.message }; }
});
ipcMain.handle('db:set', (_e, { key, value }) => {
  try { db.setKey(key, value); return { ok: true }; }
  catch (e) { return { ok: false, error: e.message }; }
});
ipcMain.handle('db:set-many', (_e, entries) => {
  try { db.setMany(entries); return { ok: true }; }
  catch (e) { return { ok: false, error: e.message }; }
});
ipcMain.handle('db:remove', (_e, key) => {
  try { db.removeKey(key); return { ok: true }; }
  catch (e) { return { ok: false, error: e.message }; }
});
ipcMain.handle('db:audit', (_e, entry) => {
  try { db.logAudit(entry); return { ok: true }; }
  catch (e) { return { ok: false, error: e.message }; }
});
ipcMain.handle('db:change-path', async (event, _ignore) => {
  const win = BrowserWindow.fromWebContents(event.sender) || mainWindow;
  const r = await dialog.showOpenDialog(win, {
    title: 'Selecciona el archivo atlas.db',
    properties: ['openFile', 'showHiddenFiles', 'createDirectory', 'promptToCreate'],
    filters: [{ name: 'SQLite', extensions: ['db', 'sqlite', 'sqlite3'] }],
  });
  if (r.canceled || r.filePaths.length === 0) return { ok: false, canceled: true };
  try {
    dbInitInfo = db.changeDbPath(r.filePaths[0]);
    return { ok: true, path: r.filePaths[0] };
  } catch (e) { return { ok: false, error: e.message }; }
});
ipcMain.handle('db:backup', async (event) => {
  const win = BrowserWindow.fromWebContents(event.sender) || mainWindow;
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  const r = await dialog.showSaveDialog(win, {
    title: 'Guardar copia de la base de datos',
    defaultPath: `atlas-backup-${stamp}.db`,
    filters: [{ name: 'SQLite', extensions: ['db'] }],
  });
  if (r.canceled || !r.filePath) return { ok: false, canceled: true };
  try {
    await db.backup(r.filePath);
    return { ok: true, path: r.filePath };
  } catch (e) { return { ok: false, error: e.message }; }
});

app.whenReady().then(async () => {
  try {
    dbInitInfo = db.init();
    console.log('[ATLAS] DB lista:', dbInitInfo.dbPath);
  } catch (err) {
    console.error('[ATLAS] Error inicializando DB:', err);
    dialog.showErrorBox('Error de base de datos',
      `No se pudo abrir la base de datos:\n${err.message}\n\nLa aplicación se ejecutará pero los datos no persistirán.`);
  }
  // Auto-backup diario (si pasa de 22h desde el último, crea uno nuevo)
  try {
    const r = await db.autoBackup();
    if (r.ok && !r.skipped) {
      console.log('[ATLAS] Backup diario creado:', r.file, '· purgados:', r.purged);
    }
  } catch (err) { console.error('[ATLAS] Auto-backup falló:', err); }
  createWindow();
});
app.on('window-all-closed', () => {
  try { db.close(); } catch (_e) {}
  if (process.platform !== 'darwin') app.quit();
});
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
app.on('before-quit', () => { try { db.close(); } catch (_e) {} });
