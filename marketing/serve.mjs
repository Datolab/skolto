// Serves the repository root to headless Chrome for the marketing renders. The real popup and
// options pages get chrome-stub.js injected, so they show the shipped UI with sample data.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// The pages follow the system's light or dark mode; pinning light makes every render identical.
const STUB = '<script src="/marketing/chrome_store/chrome-stub.js"></script><style>:root { color-scheme: light !important; }</style>';
const EXTENSION_PAGE = /^\/apps\/extension\/src\/(popup|options)\/\1\.html$/;
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png' };

// Resolves with the server and its base URL. Only files inside the repository are served.
export async function serveRepository() {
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
  return { server, base: `http://127.0.0.1:${server.address().port}` };
}
