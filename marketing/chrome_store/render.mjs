// Renders the Chrome Web Store graphics from frames/*.html with headless Chrome.
// The real popup and options pages are served with chrome-stub.js injected, so the screenshots
// show the shipped UI with sample data.
//
//   node marketing/chrome_store/render.mjs
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
// The pages follow the system's light or dark mode; pinning light makes every render identical.
const STUB = '<script src="/marketing/chrome_store/chrome-stub.js"></script><style>:root { color-scheme: light !important; }</style>';
const EXTENSION_PAGE = /^\/apps\/extension\/src\/(popup|options)\/\1\.html$/;
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png' };

const GRAPHICS = [
  ['screenshot-1-results', 1280, 800],
  ['screenshot-2-watchlists', 1280, 800],
  ['screenshot-3-privacy', 1280, 800],
  ['promo-tile-440x280', 440, 280],
  ['marquee-1400x560', 1400, 560],
];

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const file = path.resolve(root, `.${urlPath}`);
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404).end();
    return;
  }
  let body = fs.readFileSync(file);
  if (EXTENSION_PAGE.test(urlPath)) body = body.toString('utf8').replace('<head>', `<head>\n  ${STUB}`);
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' }).end(body);
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'skolto-render-'));

try {
  for (const [name, width, height] of GRAPHICS) {
    const out = path.join(here, `${name}.png`);
    // Async, so this process's server can answer Chrome while it renders.
    await promisify(execFile)(CHROME, [
      '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
      `--user-data-dir=${profile}`, '--force-device-scale-factor=1', '--force-color-profile=srgb',
      `--window-size=${width},${height}`, '--virtual-time-budget=4000',
      `--screenshot=${out}`, `${base}/marketing/chrome_store/frames/${name}.html`,
    ], { timeout: 60_000 });
    console.log(`${name}.png (${width}×${height})`);
  }
} finally {
  server.close();
  fs.rmSync(profile, { recursive: true, force: true });
}
