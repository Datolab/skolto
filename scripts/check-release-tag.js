// Fails a deploy whose tag does not name the version every versioned file carries (ADR-0003).
//
//   node scripts/check-release-tag.js v1.2.3
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VERSIONED = ['package.json', 'apps/extension/package.json', 'apps/extension/src/manifest.json'];

const tag = process.argv[2];
if (!tag) {
  console.error('Usage: node scripts/check-release-tag.js <tag>');
  process.exit(1);
}

const mismatched = VERSIONED.map((file) => [file, JSON.parse(fs.readFileSync(path.join(root, file), 'utf8')).version])
  .filter(([, version]) => `v${version}` !== tag)
  .map(([file, version]) => `${file} is at ${version}`);

if (mismatched.length) {
  console.error(`Tag ${tag} does not match the release:\n- ${mismatched.join('\n- ')}`);
  process.exit(1);
}
console.log(`Tag ${tag} matches every versioned file.`);
