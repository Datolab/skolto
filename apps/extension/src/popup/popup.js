import { getState } from '../lib/storage.js';
import { isScanRunning } from '../lib/status.js';
import { WHATS_NEW_URL } from '../lib/whats-new.js';
import { logMarks } from '../lib/activity.js';
import { postState, withOpened, withAnswered } from '../lib/post-state.js';

const $ = sel => document.querySelector(sel);
let scanShown = false; // the popup is showing "Scanning…"
let updatedTo = null; // the version announced by the badge, kept for this popup session

function ago(sec) {
  const m = Math.floor((Date.now() / 1000 - sec) / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  return h < 48 ? `${h}h ago` : `${Math.floor(h / 24)}d ago`;
}

function el(tag, props = {}, ...children) {
  const n = Object.assign(document.createElement(tag), props);
  for (const c of children) n.append(c);
  return n;
}

async function render() {
  const { watchlists, results, status, unseenVersion } = await getState();

  if (unseenVersion) {
    updatedTo = unseenVersion;
    chrome.storage.local.remove('whatsNewUnseen'); // seen: the badge goes away
  }
  const notice = $('#update');
  notice.hidden = !updatedTo;
  if (updatedTo) Object.assign(notice, { href: WHATS_NEW_URL, textContent: `Skolto ${updatedTo} is here · See what's new` });

  const sel = $('#wl-filter');
  const current = sel.value;
  sel.replaceChildren(el('option', { value: '', textContent: 'All watchlists' }),
    ...watchlists.map(w => el('option', { value: w.id, textContent: w.name })));
  sel.value = watchlists.some(w => w.id === current) ? current : '';

  const items = Object.values(results)
    .filter(r => !sel.value || r.watchlists.includes(sel.value))
    .sort((a, b) => b.created_utc - a.created_utc);

  $('#list').replaceChildren(...items.map(r => {
    const state = postState(r);
    const link = el('a', { href: r.permalink, target: '_blank', textContent: r.title });
    // A middle click opens the post too, and fires auxclick instead of click.
    link.onclick = link.onauxclick = () => change(r.id, withOpened);
    const li = el('li', { className: state },
      link,
      el('div', { className: 'meta', textContent:
        `r/${r.subreddit} · ${ago(r.created_utc)} · ${r.score} pts · ${r.realReplies} real replies${r.flair ? ' · ' + r.flair : ''}${state === 'answered' ? ' · Answered' : ''}` }),
      r.snippet ? el('div', { className: 'snippet', textContent: r.snippet }) : ''
    );
    const done = el('button', { className: 'answer', title: state === 'answered' ? 'Not answered after all' : 'Mark as answered', textContent: '✓' });
    done.onclick = () => change(r.id, withAnswered);
    const x = el('button', { className: 'dismiss', title: 'Dismiss', textContent: '✕' });
    x.onclick = () => dismiss(r.id);
    li.append(done, x);
    return li;
  }));
  $('#empty').hidden = items.length > 0;

  const s = $('#status');
  s.replaceChildren();
  scanShown = isScanRunning(status);
  if (scanShown) s.append('Scanning…');
  else if (status.lastScanAt) {
    s.append(`Last scan ${ago(status.lastScanAt / 1000)} · ${status.checked ?? 0} posts checked · ${items.length} shown`);
  } else s.append('Not scanned yet.');
  for (const e of status.errors || []) s.append(el('div', { className: 'err', textContent: e }));
  $('#scan').disabled = isScanRunning(status);
}

// Read the latest results, change one post, write them back: a scan may have saved since this popup drew.
async function change(id, update) {
  const { results, activity } = await getState();
  if (!results[id]) return;
  results[id] = update(results[id], Date.now());
  await chrome.storage.local.set({ results, activity: logMarks(activity, results[id]) });
}

async function dismiss(id) {
  const { results, dismissed } = await getState();
  delete results[id];
  dismissed[id] = Date.now();
  await chrome.storage.local.set({ results, dismissed });
}

$('#scan').onclick = async () => {
  $('#scan').disabled = true;
  // The worker can be stopped mid-scan, which rejects this; show what storage says instead of staying disabled.
  try { await chrome.runtime.sendMessage({ type: 'scan' }); } catch { /* worker stopped */ }
  render();
};
$('#options').onclick = () => chrome.runtime.openOptionsPage();
$('#wl-filter').onchange = render;

let pending;
// A running scan writes its heartbeat before every request; that alone changes nothing on screen.
const heartbeatOnly = (changes) => {
  const keys = Object.keys(changes);
  return keys.length === 1 && keys[0] === 'status' && changes.status.oldValue?.running && changes.status.newValue?.running;
};
chrome.storage.onChanged.addListener((changes) => {
  if (heartbeatOnly(changes)) return;
  clearTimeout(pending);
  pending = setTimeout(render, 100);
});
render();
// "Scanning…" depends on the clock too: a scan that went quiet must clear without any storage change.
setInterval(() => { if (scanShown) render(); }, 15_000);
