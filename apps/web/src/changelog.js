// Turns CHANGELOG.md into the notes the What's New page shows. Pure string work, so it runs in
// the Vite build and in Node tests.

// Visitors see what changed for them; refactoring, chores, docs, tests and CI stay out.
const SECTIONS = [
  { title: 'New', heading: /^Features$/ },
  { title: 'Fixed', heading: /^Bug Fixes$/ },
];

// Work on promo material (videos, banners, store graphics) changes nothing in the extension or the
// site, so its notes stay off the page.
const HIDDEN_SCOPES = ['marketing'];

// "* **web:** stop the page ([aad0667](https://…))" → "Stop the page": the scope and the commit
// link mean nothing to visitors.
function visitorNote(line) {
  const note = line
    .replace(/^[*-]\s+/, '')
    .replace(/^\*\*[^*]+:\*\*\s*/, '')
    .replace(/\s*\(\[[0-9a-f]{7,40}\]\([^)]*\)\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .trim();
  return note.charAt(0).toUpperCase() + note.slice(1);
}

function isHidden(line) {
  const scope = /^[*-]\s+\*\*([^*:]+):\*\*/.exec(line)?.[1];
  return HIDDEN_SCOPES.includes(scope);
}

function sectionsOf(body) {
  const notes = new Map(SECTIONS.map(({ title }) => [title, []]));
  let current = null;
  for (const line of body.split('\n')) {
    if (line.startsWith('### ')) {
      const name = line.slice(4).replace(/^[^A-Za-z]+/, '').trim();
      current = SECTIONS.find((section) => section.heading.test(name))?.title ?? null;
    } else if (current && /^[*-]\s+/.test(line) && !isHidden(line)) {
      notes.get(current).push(visitorNote(line));
    }
  }
  return SECTIONS.map(({ title }) => ({ title, items: notes.get(title) })).filter((s) => s.items.length);
}

/** Newest first: [{ version, date, sections: [{ title, items }] }], without releases that have nothing to show. */
export function parseChangelog(markdown, { limit = 10 } = {}) {
  const releases = markdown.split(/^## (?=\[?\d+\.\d+\.\d+)/m).slice(1);
  const versions = [];
  for (const release of releases) {
    const [header, ...body] = release.split('\n');
    const match = /^\[?(\d+\.\d+\.\d+)\]?.*\((\d{4}-\d{2}-\d{2})\)/.exec(header);
    if (!match) continue;
    const sections = sectionsOf(body.join('\n'));
    if (sections.length) versions.push({ version: match[1], date: match[2], sections });
  }
  return versions.slice(0, limit);
}

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (text) => text.replace(/[&<>"']/g, (c) => ESCAPES[c]);

export function renderChangelog(versions) {
  return versions
    .map(
      ({ version, date, sections }) => `<div class="release">
        <h2>${escapeHtml(version)} <time datetime="${escapeHtml(date)}">${escapeHtml(date)}</time></h2>
        ${sections
          .map(
            ({ title, items }) => `<h3>${escapeHtml(title)}</h3>
        <ul>
          ${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('\n          ')}
        </ul>`,
          )
          .join('\n        ')}
      </div>`,
    )
    .join('\n      ');
}
