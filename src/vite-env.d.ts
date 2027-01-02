/// <reference types="vite/client" />

import type {
  AppConfig,
  DisplayInfo,
  SystemMetrics,
  WallpaperStateSnapshot,
} from './shared/types';

export interface WeatherAuraBridge {
  getConfig: () => Promise<AppConfig>;
  saveConfig: (config: AppConfig) => Promise<void>;
  getDisplays: () => Promise<DisplayInfo[]>;
  getMetrics: () => Promise<SystemMetrics>;
  applyDesktopWallpaper: () => Promise<{ attached: boolean; status: string }>;
  restoreDesktopWallpaper: () => Promise<{ status: string }>;
  selectCustomImage: () => Promise<string | null>;
  saveScreenshot: (dataUrl: string) => Promise<string | null>;
  setLaunchAtStartup: (enabled: boolean) => Promise<boolean>;
  broadcastState: (partial: Partial<WallpaperStateSnapshot>) => void;
  onStateUpdate: (cb: (snapshot: Partial<WallpaperStateSnapshot>) => void) => () => void;
  onPauseChanged: (cb: (paused: boolean, reason: string | null) => void) => () => void;
  minimizeWindow: () => void;
  maximizeWindow: () => void;
  closeWindow: () => void;
}

declare global {
  interface Window {
    weatherAura?: WeatherAuraBridge;
  }
}
