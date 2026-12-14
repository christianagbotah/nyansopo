const { app, BrowserWindow, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

// The shell wraps the hosted Nyansapo server — the same app, auth and
// offline service worker as the browser/PWA. Resolution order:
//   1. NYANSAPO_SERVER_URL env (dev / power users)
//   2. desktop/app-origin.txt (bundled default for packaged installers —
//      written by the release workflow so tags ship the production origin)
//   3. http://localhost:3000 (local dev against the sandbox dev server)
function bundledOrigin() {
  try {
    const f = path.join(__dirname, 'app-origin.txt');
    if (fs.existsSync(f)) {
      const v = fs.readFileSync(f, 'utf8').trim();
      if (/^https?:\/\//i.test(v)) return v;
    }
  } catch { /* fall through */ }
  return null;
}
const SERVER_URL = process.env.NYANSAPO_SERVER_URL || bundledOrigin() || 'http://localhost:3000';

const MIN_W = 960, MIN_H = 600, DEF_W = 1280, DEF_H = 800;
let win = null;

function boundsFile() {
  return path.join(app.getPath('userData'), 'window-bounds.json');
}

function loadBounds() {
  try {
    const b = JSON.parse(fs.readFileSync(boundsFile(), 'utf8'));
    if (b.width >= MIN_W && b.height >= MIN_H && b.x > -DEF_W && b.y > -DEF_H) return b;
  } catch { /* first run */ }
  return { width: DEF_W, height: DEF_H };
}

function saveBounds() {
  if (!win || win.isMinimized() || win.isMaximized()) return;
  try { fs.writeFileSync(boundsFile(), JSON.stringify(win.getBounds())); } catch { /* non-fatal */ }
}

function createWindow() {
  win = new BrowserWindow({
    ...loadBounds(),
    minWidth: MIN_W,
    minHeight: MIN_H,
    title: 'Nyansapo — School Management',
    backgroundColor: '#faf7f0',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
    },
  });

  win.once('ready-to-show', () => win.show());
  win.on('close', saveBounds);
  win.on('page-title-updated', (e) => e.preventDefault());

  // Open target=_blank / window.open links (receipts, docs) in the system browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  win.loadURL(SERVER_URL).catch(() => {
    // Server unreachable: simple branded retry screen
    win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(
      `<!doctype html><html><head><meta charset="utf-8"><title>Nyansapo</title>
       <style>html,body{margin:0;height:100%;background:#faf7f0;font-family:system-ui,sans-serif}
       body{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;color:#0e5f3f}
       button{font-size:15px;padding:12px 24px;border-radius:10px;border:none;background:#0e5f3f;color:#fff;cursor:pointer;min-height:44px}
       p{color:#5c5647;max-width:520px;text-align:center;line-height:1.5}</style></head>
       <body><h2 style="margin:0">Nyansapo can't reach the server</h2>
       <p>Check your connection, then try again.<br><span style="font-size:12px">${SERVER_URL}</span></p>
       <button onclick="location.reload()">Try again</button></body></html>`)
    );
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      { label: 'Nyansapo', submenu: [{ role: 'about' }, { type: 'separator' }, { role: 'quit' }] },
      { label: 'Edit', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
      { label: 'View', submenu: [{ role: 'reload' }, { role: 'forceReload' }, { type: 'separator' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'resetZoom' }, { type: 'separator' }, { role: 'togglefullscreen' }] },
      { label: 'Window', submenu: [{ role: 'minimize' }, { role: 'close' }] },
    ]));
    createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });

  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
