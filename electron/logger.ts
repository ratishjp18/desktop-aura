import fs from 'fs';
import path from 'path';
import { app } from 'electron';

const MAX_BYTES = 1024 * 1024;

export function getLogPath(): string {
  return path.join(app.getPath('userData'), 'weather-aura.log');
}

/** Appends a line to the crash log. Never throws. */
export function log(message: string, detail?: unknown): void {
  const extra =
    detail instanceof Error
      ? detail.stack ?? detail.message
      : detail === undefined
        ? ''
        : JSON.stringify(detail);
  const line = `${new Date().toISOString()} ${message} ${extra}\n`;
  console.error(line.trimEnd());
  try {
    const file = getLogPath();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    if (fs.existsSync(file) && fs.statSync(file).size > MAX_BYTES) {
      fs.renameSync(file, `${file}.old`);
    }
    fs.appendFileSync(file, line, 'utf-8');
  } catch {
    // logging must never take the app down
  }
}
