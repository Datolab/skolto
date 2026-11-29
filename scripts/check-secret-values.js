// Fails a deploy whose output contains the value of any CI secret. GitHub masks secrets in job
// logs only, not in files a build writes, so everything users receive is scanned before it ships.
// Prints secret names, never their values.
//
//   ALL_SECRETS='${{ toJSON(secrets) }}' node scripts/check-secret-values.js <directory>
import fs from 'node:fs';
import path from 'node:path';

const MIN_SECRET_LENGTH = 8;

const dir = process.argv[2];
if (!dir || !fs.existsSync(dir)) {
  console.error('Usage: node scripts/check-secret-values.js <directory>');
  process.exit(1);
}

const secrets = Object.entries(JSON.parse(process.env.ALL_SECRETS || '{}')).filter(
  ([, value]) => typeof value === 'string' && value.length >= MIN_SECRET_LENGTH,
);
const files = fs
  .readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => path.join(entry.parentPath, entry.name));

const leaks = [];
for (const file of files) {
  const content = fs.readFileSync(file, 'latin1');
  for (const [name, value] of secrets) {
    if (content.includes(value)) leaks.push(`${path.relative(dir, file)} contains the value of ${name}`);
  }
}

if (leaks.length) {
  console.error(`Not safe to publish:\n- ${leaks.join('\n- ')}`);
  process.exit(1);
}
console.log(`Checked ${files.length} files against ${secrets.length} secret values: none leaked.`);
