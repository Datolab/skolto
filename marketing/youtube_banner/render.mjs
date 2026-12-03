// Renders the YouTube channel banner (banner.html) to datolab-banner.png with headless Chrome.
//
//   node marketing/youtube_banner/render.mjs   (or: pnpm banner)
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveRepository } from '../serve.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const { server, base } = await serveRepository();
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'skolto-banner-'));

try {
  await promisify(execFile)(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
    `--user-data-dir=${profile}`, '--force-device-scale-factor=1', '--force-color-profile=srgb',
    '--window-size=2560,1440', '--virtual-time-budget=4000',
    `--screenshot=${path.join(here, 'datolab-banner.png')}`, `${base}/marketing/youtube_banner/banner.html`,
  ], { timeout: 60_000 });
  console.log('datolab-banner.png (2560×1440)');
} finally {
  server.close();
  fs.rmSync(profile, { recursive: true, force: true });
}
