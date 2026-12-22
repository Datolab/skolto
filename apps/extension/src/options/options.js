import { getState, newWatchlist } from '../lib/storage.js';
import { normalizeSub, waitProblem } from '../lib/filters.js';
import { homeBase } from '../lib/activity.js';

const $ = s => document.querySelector(s);
const SETTINGS_KEYS = ['intervalMin', 'minDelayMs', 'retentionHours'];
let watchlists = [];

function renderWatchlists() {
  const tpl = $('#wl-tpl');
  $('#watchlists').replaceChildren(...watchlists.map(wl => {
    const node = tpl.content.firstElementChild.cloneNode(true);
    node.dataset.id = wl.id;
    for (const input of node.querySelectorAll('[data-k]')) {
      const k = input.dataset.k;
      if (input.type === 'checkbox') input.checked = Boolean(wl[k]);
      else if (k === 'subreddits') input.value = wl.subreddits.join(', ');
      else input.value = wl[k] ?? '';
    }
    node.querySelector('.del').onclick = () => {
      if (!confirmDelete(wl.name)) return;
      collect();
      watchlists = watchlists.filter(w => w.id !== wl.id);
      renderWatchlists();
    };
    return node;
  }));
}

// In-page confirm (avoid window.confirm blocking dialogs): require a second click.
const armed = new Set();
function confirmDelete(name) {
  if (armed.has(name)) { armed.delete(name); return true; }
  armed.add(name);
  $('#saved').textContent = `Click Delete again to remove “${name}”.`;
  setTimeout(() => armed.delete(name), 4000);
  return false;
}

function collect() {
  watchlists = [...document.querySelectorAll('fieldset.wl')].map(node => {
    const wl = { ...watchlists.find(w => w.id === node.dataset.id) };
    for (const input of node.querySelectorAll('[data-k]')) {
      const k = input.dataset.k;
      if (input.type === 'checkbox') wl[k] = input.checked;
      else if (input.type === 'number') wl[k] = Number(input.value) || 0;
      else if (k === 'subreddits') wl[k] = input.value.split(',').map(normalizeSub).filter(Boolean);
      else wl[k] = input.value.trim();
    }
    wl.windowHours = Math.min(168, Math.max(1, wl.windowHours || 24));
    wl.minAgeHours = Math.max(0, wl.minAgeHours);
    return wl;
  });
}

/** Points at the first watchlist whose wait can never match, using the browser's own field message. */
function waitsAreValid(retentionHours) {
  for (const wl of watchlists) {
    const input = document.querySelector(`fieldset.wl[data-id="${CSS.escape(wl.id)}"] [data-k="minAgeHours"]`);
    const problem = waitProblem(wl, retentionHours);
    input.setCustomValidity(problem);
    if (problem) {
      $('#saved').textContent = '';
      input.reportValidity();
      return false;
    }
  }
  return true;
}

async function renderHomeBase() {
  const { activity, watchlists: saved } = await getState();
  const watched = saved.filter(w => w.enabled).flatMap(w => w.subreddits.map(normalizeSub)).filter(Boolean);
  const rows = homeBase(activity, watched, Date.now());
  $('#home-base tbody').replaceChildren(...rows.map(r => {
    const tr = document.createElement('tr');
    const name = document.createElement('th');
    name.scope = 'row';
    name.append(`r/${r.sub}`);
    if (r.considerDropping) {
      const note = document.createElement('small');
      note.textContent = 'No answers yet. Consider dropping it.';
      name.append(note);
    }
    tr.append(name, ...[r.found, r.opened, r.answered].map(n => {
      const td = document.createElement('td');
      td.textContent = n;
      return td;
    }));
    return tr;
  }));
  $('#home-base table').hidden = rows.length === 0;
  $('#home-base-empty').hidden = rows.length > 0;
}

async function load() {
  const state = await getState();
  for (const k of SETTINGS_KEYS) $('#' + k).value = state.settings[k];
  watchlists = state.watchlists;
  renderWatchlists();
}

$('#add').onclick = () => {
  collect();
  watchlists.push(newWatchlist());
  renderWatchlists();
};

$('#save').onclick = async () => {
  collect();
  const settings = Object.fromEntries(SETTINGS_KEYS.map(k => [k, Number($('#' + k).value)]));
  settings.intervalMin = Math.max(5, settings.intervalMin || 30);
  settings.minDelayMs = Math.max(1000, settings.minDelayMs || 2500);
  settings.retentionHours = Math.max(1, settings.retentionHours || 72);
  if (!waitsAreValid(settings.retentionHours)) return;
  await chrome.storage.local.set({ settings, watchlists });
  $('#saved').textContent = 'Saved ✓';
  setTimeout(() => ($('#saved').textContent = ''), 2000);
};

// ---- Diagnostics ----
let diag = null;

function attrsOf(el, max = 60) {
  return el ? [...el.attributes].map(a => `${a.name}=${a.value.slice(0, max)}`) : null;
}

function buildReport(d) {
  const dp = new DOMParser();
  const doc = dp.parseFromString(d.listingHtml, 'text/html');
  const posts = [...doc.querySelectorAll('shreddit-post')];
  const svc = [...new Set([...d.listingHtml.matchAll(/\/svc\/shreddit\/[^"'\s<>]{0,160}/g)].map(m => m[0]))].filter(u => /post|feed|comment|more/i.test(u)).slice(0, 20);
  const partials = [...doc.querySelectorAll('faceplate-partial, faceplate-batch, [src*="/svc/"]')]
    .map(e => `${e.tagName.toLowerCase()} ${attrsOf(e, 160).join(' | ')}`).slice(0, 15);
  const report = {
    version: chrome.runtime.getManifest().version,
    checks: d.checks,
    sub: d.sub,
    listingBytes: d.listingHtml.length,
    shredditPostCount: posts.length,
    firstPostAttrs: attrsOf(posts[0]),
    otherCustomTags: [...new Set([...doc.querySelectorAll('*')].map(e => e.tagName.toLowerCase()).filter(t => t.includes('-')))].slice(0, 60),
    loaders: partials,
    svcLinks: svc,
    parsedByExtension: d.parsed.map(p => ({ id: p.id, title: p.title.slice(0, 60), comments: p.num_comments, created: new Date(p.created_utc * 1000).toISOString() }))
  };
  if (d.postHtml) {
    const pdoc = dp.parseFromString(d.postHtml, 'text/html');
    const comments = [...pdoc.querySelectorAll('shreddit-comment')];
    report.postPage = {
      url: d.postUrl,
      bytes: d.postHtml.length,
      shredditCommentCount: comments.length,
      firstCommentAttrs: attrsOf(comments[0], 40),
      loaders: [...pdoc.querySelectorAll('faceplate-partial, [src*="/svc/"]')].map(e => attrsOf(e, 160).join(' | ')).slice(0, 10)
    };
  }
  return JSON.stringify(report, null, 1);
}

$('#diag-run').onclick = async () => {
  const out = $('#diag-out');
  out.value = 'Running… (a few seconds)';
  $('#diag-run').disabled = true;
  try {
    const d = await chrome.runtime.sendMessage({ type: 'diagnose', sub: $('#diag-sub').value });
    if (!d?.ok) throw new Error(d?.error || 'No response from background');
    diag = d;
    out.value = buildReport(d);
    $('#diag-copy').disabled = $('#diag-dl').disabled = false;
  } catch (e) {
    out.value = 'Error: ' + e.message;
  } finally {
    $('#diag-run').disabled = false;
  }
};

$('#diag-copy').onclick = async () => {
  await navigator.clipboard.writeText($('#diag-out').value);
  $('#diag-copy').textContent = 'Copied ✓';
  setTimeout(() => ($('#diag-copy').textContent = 'Copy report'), 1500);
};

$('#diag-dl').onclick = () => {
  const save = (name, text) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/html' }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  save(`skolto-${diag.sub}-listing.html`, diag.listingHtml);
  if (diag.postHtml) save(`skolto-${diag.sub}-post.html`, diag.postHtml);
};

chrome.storage.onChanged.addListener(changes => {
  if (changes.activity || changes.watchlists) renderHomeBase();
});

load();
renderHomeBase();
