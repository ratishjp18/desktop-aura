import fs from 'fs';
import path from 'path';
import { app } from 'electron';
import type { AppConfig } from '../src/shared/types';
import { normalizeConfig } from '../src/shared/config';
import { log } from './logger';

const WRITE_DELAY_MS = 300;

export class ConfigStore {
  private filePath: string;
  private cached: AppConfig;
  private writeTimer: NodeJS.Timeout | null = null;

  constructor() {
    const userDir = app.getPath('userData');
    this.filePath = path.join(userDir, 'weather-aura-config.json');
    this.cached = this.load();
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
