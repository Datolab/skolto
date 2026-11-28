// Fails a deploy whose unpacked extension would leak a CI secret or miss a file it loads.
// GitHub masks secrets in job logs only, not in files that end up in a package. Prints secret
// names, never their values.
//
//   ALL_SECRETS='${{ toJSON(secrets) }}' node scripts/check-extension-package.js <unpacked dir>
import fs from 'node:fs';
import path from 'node:path';

const MIN_SECRET_LENGTH = 8;
const IMPORT = /(?:^|[\s;])(?:import|export)\s[^'"]*?from\s*['"](\.{1,2}\/[^'"]+)['"]|import\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g;
const PAGE_ASSET = /<(?:script|link)\b[^>]*\b(?:src|href)="([^"]+)"/g;

const dir = process.argv[2];
if (!dir || !fs.existsSync(path.join(dir, 'manifest.json'))) {
  console.error('Usage: node scripts/check-extension-package.js <unpacked extension directory>');
  process.exit(1);
}

const files = fs
  .readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'));
const exists = (rel) => files.includes(rel);
const resolve = (from, ref) => path.posix.normalize(path.posix.join(path.posix.dirname(from), ref));
const isLocal = (ref) => !/^[a-z]+:|^\/\/|^#/i.test(ref);

const problems = [];

const secrets = Object.entries(JSON.parse(process.env.ALL_SECRETS || '{}')).filter(
  ([, value]) => typeof value === 'string' && value.length >= MIN_SECRET_LENGTH,
);
for (const file of files) {
  const content = fs.readFileSync(path.join(dir, file), 'latin1');
  for (const [name, value] of secrets) {
    if (content.includes(value)) problems.push(`${file} contains the value of ${name}`);
  }
}

const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
const named = [
  manifest.background?.service_worker,
  manifest.action?.default_popup,
  manifest.options_page,
  ...Object.values(manifest.action?.default_icon ?? {}),
  ...Object.values(manifest.icons ?? {}),
].filter(Boolean);
for (const ref of new Set(named)) {
  if (!exists(ref)) problems.push(`manifest.json names ${ref}, which is not in the package`);
}

for (const file of files) {
  const content = () => fs.readFileSync(path.join(dir, file), 'utf8');
  if (file.endsWith('.js')) {
    for (const match of content().matchAll(IMPORT)) {
      const target = resolve(file, match[1] ?? match[2]);
      if (!exists(target)) problems.push(`${file} imports ${target}, which is not in the package`);
    }
  } else if (file.endsWith('.html')) {
    for (const [, ref] of content().matchAll(PAGE_ASSET)) {
      if (!isLocal(ref)) continue;
      const target = resolve(file, ref);
      if (!exists(target)) problems.push(`${file} loads ${target}, which is not in the package`);
    }
  }
}

if (problems.length) {
  console.error(`The extension package is not safe to publish:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`Checked ${files.length} files against ${secrets.length} secret values: none leaked, nothing missing.`);
