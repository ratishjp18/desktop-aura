import fs from 'fs';
import path from 'path';
import { app } from 'electron';
import type { AppConfig } from '../src/shared/types';
import { normalizeConfig } from '../src/shared/config';
import { log } from './logger';

const WRITE_DELAY_MS = 300;
// The app was called Weather Aura before version 2.0
const OLD_APP_ID = 'com.weatheraura.app';

export class ConfigStore {
  private filePath: string;
  private cached: AppConfig;
  private writeTimer: NodeJS.Timeout | null = null;

  constructor() {
    const userDir = app.getPath('userData');
    this.filePath = path.join(userDir, 'desktop-aura-config.json');
    this.importOldSettings();
    this.cached = this.load();
  }

  /** Copies the Weather Aura settings once. The old folder is left as a backup. */
  private importOldSettings(): void {
    const oldPath = path.join(app.getPath('appData'), 'weather-aura', 'weather-aura-config.json');
    if (fs.existsSync(this.filePath) || !fs.existsSync(oldPath)) return;
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      fs.copyFileSync(oldPath, this.filePath);
      // Move "launch with Windows" from the old app to this one
      if (this.load().launchAtStartup) {
        app.setLoginItemSettings({ openAtLogin: false, name: OLD_APP_ID });
        app.setLoginItemSettings({ openAtLogin: true });
      }
      log('Imported settings from Weather Aura');
    } catch (err) {
      log('Could not import the old settings', err);
    }
  }

  private load(): AppConfig {
    try {
      if (!fs.existsSync(this.filePath)) {
        return normalizeConfig(null);
      }
      return normalizeConfig(JSON.parse(fs.readFileSync(this.filePath, 'utf-8')));
    } catch (err) {
      log('Could not read config, using defaults', err);
      // Keep the unreadable file so the user's settings are not silently lost
      try {
        fs.copyFileSync(this.filePath, `${this.filePath}.corrupt`);
      } catch {
        // nothing to back up
      }
      return normalizeConfig(null);
    }
  }

  public get(): AppConfig {
    return this.cached;
  }

  /** Updates memory immediately; disk writes are batched (sliders save very often). */
  public save(next: AppConfig): void {
    this.cached = normalizeConfig(next);
    if (this.writeTimer) return;
    this.writeTimer = setTimeout(() => this.flush(), WRITE_DELAY_MS);
  }

  public flush(): void {
    if (!this.writeTimer) return;
    clearTimeout(this.writeTimer);
    this.writeTimer = null;

    const json = JSON.stringify(this.cached, null, 2);
    const tmpPath = `${this.filePath}.tmp`;
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      // Write then rename, so a crash mid-write cannot truncate the real file
      fs.writeFileSync(tmpPath, json, 'utf-8');
      fs.renameSync(tmpPath, this.filePath);
    } catch (err) {
      log('Could not save config', err);
    }
  }
}
