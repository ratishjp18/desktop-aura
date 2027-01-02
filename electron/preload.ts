import { contextBridge, ipcRenderer } from 'electron';
import type { AppConfig, WallpaperStateSnapshot } from '../src/shared/types';

contextBridge.exposeInMainWorld('weatherAura', {
  getConfig: () => ipcRenderer.invoke('config:get'),
  saveConfig: (config: AppConfig) => ipcRenderer.invoke('config:save', config),
  getDisplays: () => ipcRenderer.invoke('displays:get'),
  getMetrics: () => ipcRenderer.invoke('metrics:get'),
  applyDesktopWallpaper: () => ipcRenderer.invoke('wallpaper:apply'),
  restoreDesktopWallpaper: () => ipcRenderer.invoke('wallpaper:restore'),
  selectCustomImage: () => ipcRenderer.invoke('dialog:select-image'),
  saveScreenshot: (dataUrl: string) => ipcRenderer.invoke('wallpaper:save-screenshot', dataUrl),
  setLaunchAtStartup: (enabled: boolean) => ipcRenderer.invoke('app:set-startup', enabled),
  broadcastState: (partial: Partial<WallpaperStateSnapshot>) =>
    ipcRenderer.send('state:broadcast', partial),
  onStateUpdate: (cb: (snapshot: Partial<WallpaperStateSnapshot>) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, data: Partial<WallpaperStateSnapshot>) =>
      cb(data);
    ipcRenderer.on('state:update', handler);
    return () => ipcRenderer.removeListener('state:update', handler);
  },
  onPauseChanged: (cb: (paused: boolean, reason: string | null) => void) => {
    const handler = (
      _event: Electron.IpcRendererEvent,
      payload: { paused: boolean; reason: string | null }
    ) => cb(payload.paused, payload.reason);
    ipcRenderer.on('wallpaper:pause-changed', handler);
    return () => ipcRenderer.removeListener('wallpaper:pause-changed', handler);
  },
  minimizeWindow: () => ipcRenderer.send('window:minimize'),
  maximizeWindow: () => ipcRenderer.send('window:maximize'),
  closeWindow: () => ipcRenderer.send('window:close'),
});
