// Fills the What's New page with the latest releases from CHANGELOG.md when the site is built (and
// in the dev server), so the page is plain HTML with no script and no generated file to commit.
import fs from 'node:fs';
import { parseChangelog, renderChangelog } from './src/changelog.js';

export function changelogPage(changelogPath) {
  return {
    name: 'skolto-changelog-page',
    transformIndexHtml(html) {
      if (!html.includes('<!--changelog-->')) return html;
      const versions = parseChangelog(fs.readFileSync(changelogPath, 'utf8'));
      return html.replace('<!--changelog-->', renderChangelog(versions));
    },
  };
}
