// The store rejects graphics that aren't its exact sizes, and asks for 24-bit PNGs with no alpha
// channel. Rendered by `pnpm graphics` (marketing/chrome_store/render.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../marketing/chrome_store');
const PNG_SIGNATURE = '89504e470d0a1a0a';
const RGB = 2;

const GRAPHICS = {
  'screenshot-1-results.png': [1280, 800],
  'screenshot-2-watchlists.png': [1280, 800],
  'screenshot-3-privacy.png': [1280, 800],
  'promo-tile-440x280.png': [440, 280],
  'marquee-1400x560.png': [1400, 560],
};

function header(file) {
  const bytes = fs.readFileSync(path.join(dir, file));
  assert.equal(bytes.subarray(0, 8).toString('hex'), PNG_SIGNATURE, `${file} is not a PNG`);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), bitDepth: bytes[24], colorType: bytes[25] };
}

for (const [file, [width, height]] of Object.entries(GRAPHICS)) {
  test(`${file} is ${width}×${height}, 24-bit RGB with no alpha`, () => {
    assert.deepEqual(header(file), { width, height, bitDepth: 8, colorType: RGB });
  });
}
