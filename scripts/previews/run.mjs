// Regenerates the Gallery pictures. Run after changing a wallpaper's drawing.
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const workDir = mkdtempSync(path.join(os.tmpdir(), 'aura-previews-'));
const electron = createRequire(import.meta.url)('electron');

await build({
  entryPoints: [path.join(here, 'render.ts')],
  bundle: true,
  outfile: path.join(workDir, 'bundle.js'),
  logLevel: 'warning',
});
writeFileSync(path.join(workDir, 'index.html'), '<!doctype html><body><script src="bundle.js"></script>');

const result = spawnSync(electron, [path.join(here, 'main.cjs'), workDir], { stdio: 'inherit' });
try {
  rmSync(workDir, { recursive: true, force: true });
} catch {
  // Windows may still hold the temporary profile; the system cleans it up later
}
process.exit(result.status ?? 1);
