import fs from 'fs';
import path from 'path';
import { app } from 'electron';
import type { AppConfig } from '../src/shared/types';
import { DEFAULT_CONFIG } from '../src/shared/constants';

export class ConfigStore {
  private filePath: string;
  private cached: AppConfig;

  constructor() {
    const userDir = app.getPath('userData');
    this.filePath = path.join(userDir, 'weather-aura-config.json');
    this.cached = this.load();
  }

  private load(): AppConfig {
    try {
      if (!fs.existsSync(this.filePath)) {
        return { ...DEFAULT_CONFIG };
      }
      const raw = fs.readFileSync(this.filePath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<AppConfig>;
      return {
        ...DEFAULT_CONFIG,
        ...parsed,
        effects: { ...DEFAULT_CONFIG.effects, ...(parsed.effects ?? {}) },
        performance: { ...DEFAULT_CONFIG.performance, ...(parsed.performance ?? {}) },
      };
    } catch {
      return { ...DEFAULT_CONFIG };
    }
  }

  public get(): AppConfig {
    return this.cached;
  }

  public save(next: AppConfig): void {
    this.cached = next;
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      fs.writeFileSync(this.filePath, JSON.stringify(next, null, 2), 'utf-8');
    } catch {
      // ignore write errors on restricted paths
    }
  }
}
