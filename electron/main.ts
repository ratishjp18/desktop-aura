import path from 'path';
import fs from 'fs';
import { pathToFileURL } from 'url';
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
import { getLogPath, log } from './logger';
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
let failedAttachTicks = 0;
let displayChangeTimer: NodeJS.Timeout | null = null;
const reloadHistory = new WeakMap<BrowserWindow, number[]>();

const MAX_IMAGE_EDGE = 3840;
const MAX_RAW_IMAGE_BYTES = 8 * 1024 * 1024;

process.on('uncaughtException', (err) => log('Uncaught exception in main process', err));
process.on('unhandledRejection', (reason) => log('Unhandled rejection in main process', reason));

function getIconPath(): string {
  const candidates = [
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
  return `${pathToFileURL(indexPath).href}${hashRoute}`;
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

function loadRoute(win: BrowserWindow, hashRoute = ''): void {
  win.loadURL(getAppUrl(hashRoute)).catch((err) => log('Failed to load window', err));
}

/** Reloads a window whose renderer crashed, giving up if it keeps crashing. */
function watchRenderer(win: BrowserWindow, name: string): void {
  win.webContents.on('render-process-gone', (_e, details) => {
    log(`${name} renderer gone`, details);
    if (isQuitting || details.reason === 'clean-exit' || win.isDestroyed()) return;

    const now = Date.now();
    const recent = (reloadHistory.get(win) ?? []).filter((t) => now - t < 60_000);
    if (recent.length >= 3) {
      log(`${name} keeps crashing, not reloading again`);
      return;
    }
    reloadHistory.set(win, [...recent, now]);
    setTimeout(() => {
      if (!win.isDestroyed()) win.webContents.reload();
    }, 1000);
  });
  win.on('unresponsive', () => log(`${name} stopped responding`));
}

function createMainWindow(): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.show();
    mainWindow.focus();
    return;
  }

  const iconPath = getIconPath();
  const windowIcon = iconPath ? nativeImage.createFromPath(iconPath) : undefined;
  mainWindow = new BrowserWindow({
    width: 1220,
    height: 780,
    minWidth: 980,
    minHeight: 640,
    frame: false,
    backgroundColor: '#0f0a1a',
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

  watchRenderer(mainWindow, 'Control panel');
  loadRoute(mainWindow);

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
        backgroundColor: '#090614',
        webPreferences: {
          preload: path.join(__dirname, 'preload.js'),
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: false,
          backgroundThrottling: false,
        },
      });

      win.setIgnoreMouseEvents(true, { forward: true });
      watchRenderer(win, `Wallpaper ${display.id}`);
      loadRoute(win, `#/wallpaper?displayId=${display.id}`);
      wallpaperWindows.set(display.id, win);

      const created = win;
      win.on('closed', () => {
        // A replacement window may already be registered for this display
        if (wallpaperWindows.get(display.id) === created) {
          wallpaperWindows.delete(display.id);
        }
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
      if (!win.isVisible()) win.showInactive();
    } else {
      // An unattached full-screen window would cover the desktop; hide and retry later
      win.hide();
      log(res.status);
    }
    lastStatus = res.status;
  }

  workerWAttached = anyAttached;
  workerWStatus = lastStatus;

  // Persist applied state
  configStore.save({ ...config, wallpaperApplied: true, previewMode: 'desktop' });
  return { attached: anyAttached, status: lastStatus };
}

function destroyWallpaperWindows(): void {
  for (const win of wallpaperWindows.values()) {
    if (!win.isDestroyed()) {
      detachFromWorkerW(win.getNativeWindowHandle());
      win.destroy();
    }
  }
  wallpaperWindows.clear();
}

/** Recreates the wallpaper windows from scratch (stale handles after Explorer/monitor changes). */
function rebuildWallpaperWindows(): void {
  if (isQuitting || !configStore.get().wallpaperApplied) return;
  destroyWallpaperWindows();
  createOrAttachWallpaperWindows();
}

function closeWallpaperWindows(): { status: string } {
  destroyWallpaperWindows();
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
  tray.setToolTip('Desktop Aura — Your desktop, a window to the universe.');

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
        label: 'Quit Desktop Aura',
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

/** Large photos are downscaled: the data URL is stored in the config and sent to every window. */
function readImageAsDataUrl(filePath: string): string {
  const ext = path.extname(filePath).slice(1).toLowerCase() || 'png';
  const bytes = fs.statSync(filePath).size;
  const image = nativeImage.createFromPath(filePath); // PNG and JPEG only

  if (!image.isEmpty()) {
    const { width, height } = image.getSize();
    const scale = MAX_IMAGE_EDGE / Math.max(width, height);
    if (scale < 1 || bytes > MAX_RAW_IMAGE_BYTES) {
      const resized = image.resize({
        width: Math.round(width * Math.min(1, scale)),
        height: Math.round(height * Math.min(1, scale)),
        quality: 'best',
      });
      return `data:image/jpeg;base64,${resized.toJPEG(90).toString('base64')}`;
    }
  } else if (bytes > MAX_RAW_IMAGE_BYTES) {
    throw new Error('This image is too large. Use a PNG or JPEG, or a file under 8 MB.');
  }

  const mime = ext === 'jpg' ? 'jpeg' : ext;
  return `data:image/${mime};base64,${fs.readFileSync(filePath).toString('base64')}`;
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
    try {
      return readImageAsDataUrl(result.filePaths[0]);
    } catch (err) {
      log('Could not import image', err);
      dialog.showErrorBox(
        'Could not import image',
        err instanceof Error ? err.message : 'The file could not be read.'
      );
      return null;
    }
  });

  ipcMain.handle('wallpaper:save-screenshot', async (_e, dataUrl: string) => {
    const picturesDir = path.join(app.getPath('pictures'), 'DesktopAura');
    fs.mkdirSync(picturesDir, { recursive: true });
    const fileName = `desktop-aura-${new Date().toISOString().replace(/[:.]/g, '-')}.png`;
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

  // Re-fit the wallpaper when monitors are plugged in, removed or rescaled
  const onDisplaysChanged = () => {
    if (displayChangeTimer) clearTimeout(displayChangeTimer);
    displayChangeTimer = setTimeout(rebuildWallpaperWindows, 1500);
  };
  screen.on('display-added', onDisplaysChanged);
  screen.on('display-removed', onDisplaysChanged);
  screen.on('display-metrics-changed', (_e, _display, changed) => {
    if (changed.includes('bounds') || changed.includes('scaleFactor')) onDisplaysChanged();
  });

  // Periodic Explorer recovery & performance pause check (every 4 seconds)
  const tick = () => {
    const config = configStore.get();

    // 1. Recover automatically if Windows Explorer restarted and invalidated WorkerW
    if (config.wallpaperApplied) {
      const lost =
        !workerWAttached ||
        !isWorkerWValid(workerWHandle) ||
        wallpaperWindows.size < screen.getAllDisplays().length;
      if (!lost) {
        failedAttachTicks = 0;
      } else {
        // Retry quickly a few times, then once a minute
        failedAttachTicks++;
        if (failedAttachTicks <= 5 || failedAttachTicks % 15 === 0) {
          rebuildWallpaperWindows();
        }
      }
    }

    // 2. Check pause conditions
    let reason: string | null = null;
    if (config.performance.pauseOnDisplayOff && displayLockedOrOff) {
      reason = 'Display off or locked';
    } else if (
      (config.performance.pauseOnFullscreen ||
        config.performance.pauseOnGames ||
        config.performance.pauseWhenCovered) &&
      wallpaperWindows.size > 0
    ) {
      const ownHwnds = [
        ...(mainWindow && !mainWindow.isDestroyed()
          ? [Number(mainWindow.getNativeWindowHandle().readBigUInt64LE(0))]
          : []),
        ...Array.from(wallpaperWindows.values())
          .filter((w) => !w.isDestroyed())
          .map((w) => Number(w.getNativeWindowHandle().readBigUInt64LE(0))),
      ];
      // Window positions come back in physical pixels, Electron reports scaled ones
      const physical = (area: Electron.Rectangle) => ({
        bounds: screen.dipToScreenRect(null, area),
      });
      const monitors = screen.getAllDisplays();
      const { pauseOnFullscreen, pauseOnGames, pauseWhenCovered } = config.performance;
      if (
        (pauseOnFullscreen || pauseOnGames) &&
        isForegroundFullscreen(monitors.map((d) => physical(d.bounds)), ownHwnds)
      ) {
        reason = 'Fullscreen application active';
      } else if (
        pauseWhenCovered &&
        // A maximised window fills the work area (the screen without the taskbar)
        isForegroundFullscreen(monitors.map((d) => physical(d.workArea)), ownHwnds)
      ) {
        reason = 'Desktop covered by a window';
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
  };

  setInterval(() => {
    try {
      tick();
    } catch (err) {
      log('Background monitor failed', err);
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
  app.setAppUserModelId('com.desktopaura.app');

  app.on('child-process-gone', (_e, details) => {
    if (details.reason !== 'clean-exit') log('Child process gone', details);
  });

  app.whenReady().then(() => {
    log(`Started. Log file: ${getLogPath()}`);
    configStore = new ConfigStore();
    setupIpc();
    createTray();
    createMainWindow();
    setupBackgroundMonitors();

    if (configStore.get().wallpaperApplied) {
      createOrAttachWallpaperWindows();
    }
  }).catch((err) => log('Startup failed', err));

  app.on('will-quit', () => configStore?.flush());

  app.on('window-all-closed', () => {
    // Keep alive in system tray on Windows
  });

  app.on('before-quit', () => {
    isQuitting = true;
  });
}
