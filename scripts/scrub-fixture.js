// Turns a Reddit page saved with Diagnostics → Download page HTML into a fixture that is safe to commit.
// It removes what could identify the person who saved it and keeps what the parser reads.
//
//   node scripts/scrub-fixture.js <saved-page.html> <apps/extension/test/fixtures/pages/name.html>
//
// Review the result before committing it: a scrubber cannot know every way a page names its reader.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const SECRET_ATTR = /\s((?:[\w-]*(?:token|csrf|nonce|session|signature|secret)[\w-]*))=("[^"]*"|'[^']*')/gi;
const SECRET_INPUT = /(<input\b[^>]*\bname="[^"]*(?:token|csrf|nonce|session|signature|secret)[^"]*"[^>]*\bvalue=")[^"]*(")/gi;
const AUTHOR_ATTR = /\bauthor="([^"]*)"/g;
const USER_LINK = /\/user\/([\w-]+)/g;
const USERNAME_ATTR = /\busername="([^"]*)"/g;
const ACCOUNT_ID = /\bt2_[a-z0-9]+/gi;
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const SCRIPT = /<script\b[\s\S]*?<\/script>/gi;
const STYLE = /<style\b[\s\S]*?<\/style>/gi;
const SIDEBAR = /<flex-left-nav-container\b[\s\S]*?<\/flex-left-nav-container>/gi;
const RECENT = /<[a-z-]+\b[^>]*\bid="recent-communities-section"[\s\S]*?<\/faceplate-expandable-section-helper>/gi;
const CHAT_PANEL = /<rs-app\b[\s\S]*?<\/rs-app>/gi;
const IDENTITY_ATTR = /\s(loid|country|serverrenderid|spp|[\w-]*correlation-id)=("[^"]*"|'[^']*')/gi;
const STAND_IN = /^user\d+$/;
const NOT_A_USER = new Set(['', '[deleted]', 'AutoModerator']);

export function scrub(html) {
  const standIns = new Map();
  const standIn = (name) => {
    if (!standIns.has(name)) standIns.set(name, `user${standIns.size + 1}`);
    return standIns.get(name);
  };
  let out = html.replace(SCRIPT, '').replace(STYLE, '').replace(SIDEBAR, '').replace(CHAT_PANEL, '').replace(RECENT, '');
  for (const [, name] of [...out.matchAll(AUTHOR_ATTR), ...out.matchAll(USER_LINK), ...out.matchAll(USERNAME_ATTR)]) if (!NOT_A_USER.has(name) && !STAND_IN.test(name)) standIn(name);
  for (const [name, replacement] of standIns) {
    out = out.replace(new RegExp(`(?<![A-Za-z0-9_])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9_])`, 'g'), replacement);
  }
  return out
    .replace(SECRET_ATTR, (_, name) => ` ${name}="scrubbed"`)
    .replace(IDENTITY_ATTR, (_, name) => ` ${name}="scrubbed"`)
    .replace(SECRET_INPUT, '$1scrubbed$2')
    .replace(ACCOUNT_ID, 't2_scrubbed')
    .replace(EMAIL, 'scrubbed@example.invalid');
}

/** What a page still holds that should not be committed: [] means it is safe. */
export function findLeaks(html) {
  const leaks = [];
  if (SCRIPT.test(html)) leaks.push('script');
  SCRIPT.lastIndex = 0;
  if (STYLE.test(html)) leaks.push('style');
  STYLE.lastIndex = 0;
  if ([...html.matchAll(SECRET_ATTR)].some((m) => m[2].slice(1, -1) !== 'scrubbed')
    || [...html.matchAll(/<input\b[^>]*\bname="[^"]*(?:token|csrf|nonce|session|signature|secret)[^"]*"[^>]*\bvalue="([^"]*)"/gi)].some((m) => m[1] !== 'scrubbed')) leaks.push('token');
  if (SIDEBAR.test(html)) leaks.push('sidebar');
  SIDEBAR.lastIndex = 0;
  if (RECENT.test(html)) leaks.push('recent communities');
  RECENT.lastIndex = 0;
  if (CHAT_PANEL.test(html)) leaks.push('chat');
  CHAT_PANEL.lastIndex = 0;
  if ([...html.matchAll(IDENTITY_ATTR)].some((m) => m[2].slice(1, -1) !== 'scrubbed')) leaks.push('identity');
  if ([...html.matchAll(ACCOUNT_ID)].some((m) => m[0] !== 't2_scrubbed')) leaks.push('account id');
  if ([...html.matchAll(EMAIL)].some((m) => m[0] !== 'scrubbed@example.invalid')) leaks.push('email');
  if ([...html.matchAll(AUTHOR_ATTR), ...html.matchAll(USER_LINK), ...html.matchAll(USERNAME_ATTR)].some((m) => !NOT_A_USER.has(m[1]) && !STAND_IN.test(m[1]))) leaks.push('username');
  return leaks;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [input, output] = process.argv.slice(2);
  if (!input || !output) {
    console.error('Usage: node scripts/scrub-fixture.js <saved-page.html> <fixture.html>');
    process.exit(1);
  }
  const html = scrub(fs.readFileSync(input, 'utf8'));
  const leaks = findLeaks(html);
  if (leaks.length) {
    console.error(`Still holds: ${leaks.join(', ')}. Not written.`);
    process.exit(1);
  }
  fs.writeFileSync(output, html);
  console.log(`Wrote ${output} (${html.length} bytes). Read it through before committing.`);
}
