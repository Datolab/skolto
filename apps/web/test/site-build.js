// Builds the site into its own temporary folder. Test files run in parallel, and Vite empties its
// output folder first, so two tests building into dist/ at once would delete each other's pages.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function buildSite() {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'skolto-site-'));
  execFileSync('npx', ['vite', 'build', '--logLevel', 'error', '--outDir', out, '--emptyOutDir'], { cwd: web, stdio: 'pipe' });
  return out;
}
