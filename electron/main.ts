import path from 'path';
import fs from 'fs';
import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  nativeImage,
  powerMonitor,
  screen,
  Tray,
} from 'electron';
import type { AppConfig, DisplayInfo, SystemMetrics, WallpaperStateSnapshot } from '../src/shared/types';
import { ConfigStore } from './configStore';
import {
  attachWindowToWorkerW,
  detachFromWorkerW,
  isForegroundFullscreen,
  isWorkerWValid,
  refreshOriginalDesktopWallpaper,
} from './windowsIntegration';

const isDev = !app.isPackaged;
const DEV_URL = 'http://localhost:5173';

let configStore: ConfigStore;
let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
const wallpaperWindows = new Map<number, BrowserWindow>();

let workerWHandle = 0;
let workerWAttached = false;
let workerWStatus = 'Windowed Preview Mode';
let displayLockedOrOff = false;
let currentPausedReason: string | null = null;
let isQuitting = false;

function getIconPath(preferIco = false): string {
  const candidates = preferIco
    ? [
        path.join(__dirname, '../../assets/icon.ico'),
        path.join(__dirname, '../../build/icon.ico'),
        path.join(__dirname, '../../assets/icon.png'),
        path.join(process.resourcesPath, 'assets/icon.png'),
        path.join(__dirname, '../../build/icon.png'),
      ]
    : [
        path.join(__dirname, '../../assets/icon.png'),
        path.join(process.resourcesPath, 'assets/icon.png'),
        path.join(__dirname, '../../build/icon.png'),
      ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return '';
}

function getAppUrl(hashRoute = ''): string {
  if (isDev) {
    return `${DEV_URL}${hashRoute}`;
  }
  const indexPath = path.join(__dirname, '../../dist/index.html');
  return `file://${indexPath}${hashRoute}`;
}

function getDisplayInfos(config: AppConfig): DisplayInfo[] {
  const primaryId = screen.getPrimaryDisplay().id;
  return screen.getAllDisplays().map((d, idx) => ({
    id: d.id,
    label: d.label || `Display ${idx + 1}`,
    bounds: d.bounds,
    scaleFactor: d.scaleFactor,
    isPrimary: d.id === primaryId,
    sceneId: config.displayScenes[d.id] ?? config.activeSceneId,
    enabled: true,
  }));
}

function createMainWindow(): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.show();
    mainWindow.focus();
    return;
  }

  const iconPath = getIconPath(process.platform === 'win32');
  const windowIcon = iconPath ? nativeImage.createFromPath(iconPath) : undefined;
  mainWindow = new BrowserWindow({
    width: 1220,
    height: 780,
    minWidth: 980,
    minHeight: 640,
    frame: false,
    backgroundColor: '#0b0f17',
    icon: windowIcon && !windowIcon.isEmpty() ? windowIcon : iconPath || undefined,
    show: !configStore.get().startMinimized,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  if (windowIcon && !windowIcon.isEmpty()) {
    mainWindow.setIcon(windowIcon);
  }

  void mainWindow.loadURL(getAppUrl());

  mainWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      mainWindow?.hide();
    }
  });
}

function createOrAttachWallpaperWindows(): { attached: boolean; status: string } {
  const config = configStore.get();
  const displays = screen.getAllDisplays();
  const primaryBounds = screen.getPrimaryDisplay().bounds;

  // Compute virtual desktop origin for WorkerW local coordinates
  let minX = primaryBounds.x;
  let minY = primaryBounds.y;
  for (const d of displays) {
    minX = Math.min(minX, d.bounds.x);
    minY = Math.min(minY, d.bounds.y);
  }

  let anyAttached = false;
  let lastStatus = 'Windowed Preview Mode';

  for (const display of displays) {
    let win = wallpaperWindows.get(display.id);
    if (!win || win.isDestroyed()) {
      win = new BrowserWindow({
        x: display.bounds.x,
        y: display.bounds.y,
        width: display.bounds.width,
        height: display.bounds.height,
        frame: false,
        skipTaskbar: true,
        focusable: false,
        resizable: false,
        movable: false,
        show: true,
        backgroundColor: '#050811',
        webPreferences: {
          preload: path.join(__dirname, 'preload.js'),
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: false,
          backgroundThrottling: false,
        },
      });

      win.setIgnoreMouseEvents(true, { forward: true });
      void win.loadURL(getAppUrl(`#/wallpaper?displayId=${display.id}`));
      wallpaperWindows.set(display.id, win);

      win.on('closed', () => {
        wallpaperWindows.delete(display.id);
      });
    }

    const hwnd = win.getNativeWindowHandle();
    const localX = display.bounds.x - minX;
    const localY = display.bounds.y - minY;
    const res = attachWindowToWorkerW(
      hwnd,
      localX,
      localY,
      display.bounds.width,
      display.bounds.height
    );

    if (res.attached) {
      anyAttached = true;
      workerWHandle = res.workerWHandle;
    } else {
      // Safe fallback: keep behind other windows without blocking desktop
      win.blur();
    }
    lastStatus = res.status;
  }

  workerWAttached = anyAttached;
  workerWStatus = lastStatus;

  // Persist applied state
  configStore.save({ ...config, wallpaperApplied: true, previewMode: 'desktop' });
  return { attached: anyAttached, status: lastStatus };
}

function closeWallpaperWindows(): { status: string } {
  for (const win of wallpaperWindows.values()) {
    if (!win.isDestroyed()) {
      detachFromWorkerW(win.getNativeWindowHandle());
      win.destroy();
    }
  }
  wallpaperWindows.clear();
  workerWHandle = 0;
  workerWAttached = false;
  workerWStatus = 'Original Windows wallpaper restored';
  refreshOriginalDesktopWallpaper();

  const config = configStore.get();
  configStore.save({ ...config, wallpaperApplied: false, previewMode: 'windowed' });
  return { status: workerWStatus };
}

function createTray(): void {
  const iconPath = getIconPath();
  const img = iconPath
    ? nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 })
    : nativeImage.createEmpty();

  tray = new Tray(img);
  tray.setToolTip('Weather Aura — Live Desktop Wallpaper');

  const rebuildMenu = () => {
    const config = configStore.get();
    const menu = Menu.buildFromTemplate([
      {
        label: 'Open Control Panel',
        click: () => createMainWindow(),
      },
      { type: 'separator' },
      {
        label: config.wallpaperApplied ? 'Re-attach Live Wallpaper' : 'Apply Live Wallpaper',
        click: () => createOrAttachWallpaperWindows(),
      },
      {
        label: 'Restore Original Wallpaper',
        click: () => closeWallpaperWindows(),
      },
      { type: 'separator' },
      {
        label: 'Launch with Windows',
        type: 'checkbox',
        checked: config.launchAtStartup,
        click: (item) => {
          app.setLoginItemSettings({ openAtLogin: item.checked });
          configStore.save({ ...configStore.get(), launchAtStartup: item.checked });
        },
      },
      { type: 'separator' },
      {
        label: 'Quit Weather Aura',
        click: () => {
          isQuitting = true;
          closeWallpaperWindows();
          app.quit();
        },
      },
    ]);
    tray?.setContextMenu(menu);
  };

  rebuildMenu();
  tray.on('double-click', () => createMainWindow());
}

function setupIpc(): void {
  ipcMain.handle('config:get', () => configStore.get());

  ipcMain.handle('config:save', (_e, nextConfig: AppConfig) => {
    // Apply/Restore own these two; a stale control panel must not undo a tray action
    const { wallpaperApplied, previewMode } = configStore.get();
    configStore.save({ ...nextConfig, wallpaperApplied, previewMode });
  });

  ipcMain.handle('displays:get', () => getDisplayInfos(configStore.get()));

  ipcMain.handle('metrics:get', (): SystemMetrics => {
    const mem = process.memoryUsage();
    const appMemMb = Math.round(mem.rss / (1024 * 1024));
    return {
      fps: 0,
      gpuMemoryMb: Math.round(appMemMb * 0.45),
      appMemoryMb: appMemMb,
      cpuPercent: 0,
      pausedReason: currentPausedReason,
      workerWAttached,
      workerWStatus,
    };
  });

  ipcMain.handle('wallpaper:apply', () => createOrAttachWallpaperWindows());
  ipcMain.handle('wallpaper:restore', () => closeWallpaperWindows());

  ipcMain.handle('dialog:select-image', async () => {
    const result = await dialog.showOpenDialog({
      title: 'Select Custom Wallpaper Image',
      properties: ['openFile'],
      filters: [
        { name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp'] },
      ],
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    const filePath = result.filePaths[0];
    const ext = path.extname(filePath).slice(1).toLowerCase() || 'png';
    const data = fs.readFileSync(filePath);
    return `data:image/${ext === 'jpg' ? 'jpeg' : ext};base64,${data.toString('base64')}`;
  });

  ipcMain.handle('wallpaper:save-screenshot', async (_e, dataUrl: string) => {
    const picturesDir = path.join(app.getPath('pictures'), 'WeatherAura');
    fs.mkdirSync(picturesDir, { recursive: true });
    const fileName = `weather-aura-${new Date().toISOString().replace(/[:.]/g, '-')}.png`;
    const outPath = path.join(picturesDir, fileName);
    const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
    fs.writeFileSync(outPath, Buffer.from(base64, 'base64'));
    return outPath;
  });

  ipcMain.handle('app:set-startup', (_e, enabled: boolean) => {
    app.setLoginItemSettings({ openAtLogin: enabled });
    configStore.save({ ...configStore.get(), launchAtStartup: enabled });
    return enabled;
  });

  ipcMain.on('state:broadcast', (_e, snapshot: Partial<WallpaperStateSnapshot>) => {
    for (const win of wallpaperWindows.values()) {
      if (!win.isDestroyed()) {
        win.webContents.send('state:update', snapshot);
      }
    }
  });

  ipcMain.on('window:minimize', () => mainWindow?.minimize());
  ipcMain.on('window:maximize', () => {
    if (!mainWindow) return;
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  });
  ipcMain.on('window:close', () => mainWindow?.hide());
}

function setupBackgroundMonitors(): void {
  powerMonitor.on('lock-screen', () => {
    displayLockedOrOff = true;
  });
  powerMonitor.on('unlock-screen', () => {
    displayLockedOrOff = false;
  });
  powerMonitor.on('suspend', () => {
    displayLockedOrOff = true;
  });
  powerMonitor.on('resume', () => {
    displayLockedOrOff = false;
  });

  // Periodic Explorer recovery & performance pause check (every 4 seconds)
  setInterval(() => {
    const config = configStore.get();

    // 1. Recover automatically if Windows Explorer restarted and invalidated WorkerW
    if (config.wallpaperApplied && wallpaperWindows.size > 0) {
      if (workerWAttached && !isWorkerWValid(workerWHandle)) {
        createOrAttachWallpaperWindows();
      }
    }

    // 2. Check pause conditions
    let reason: string | null = null;
    if (config.performance.pauseOnDisplayOff && displayLockedOrOff) {
      reason = 'Display off or locked';
    } else if (
      (config.performance.pauseOnFullscreen || config.performance.pauseOnGames) &&
      wallpaperWindows.size > 0
    ) {
      const displays = getDisplayInfos(config);
      const ownHwnds = [
        ...(mainWindow && !mainWindow.isDestroyed()
          ? [Number(mainWindow.getNativeWindowHandle().readBigUInt64LE(0))]
          : []),
        ...Array.from(wallpaperWindows.values())
          .filter((w) => !w.isDestroyed())
          .map((w) => Number(w.getNativeWindowHandle().readBigUInt64LE(0))),
      ];
      if (isForegroundFullscreen(displays, ownHwnds)) {
        reason = 'Fullscreen application active';
      }
    }

    if (reason !== currentPausedReason) {
      currentPausedReason = reason;
      const paused = reason !== null;
      for (const win of wallpaperWindows.values()) {
        if (!win.isDestroyed()) {
          win.webContents.send('wallpaper:pause-changed', { paused, reason });
        }
      }
    }
  }, 4000);
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    createMainWindow();
  });

  app.commandLine.appendSwitch('disable-renderer-backgrounding');
  app.commandLine.appendSwitch('disable-background-timer-throttling');
  app.setAppUserModelId('com.weatheraura.app');

  app.whenReady().then(() => {
    configStore = new ConfigStore();
    setupIpc();
    createTray();
    createMainWindow();
    setupBackgroundMonitors();

    if (configStore.get().wallpaperApplied) {
      createOrAttachWallpaperWindows();
    }
  });

  app.on('will-quit', () => configStore?.flush());

  app.on('window-all-closed', () => {
    // Keep alive in system tray on Windows
  });

  app.on('before-quit', () => {
    isQuitting = true;
  });
}
