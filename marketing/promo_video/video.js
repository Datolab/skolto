// Draws the promo video. window.seek(ms) shows the frame at ms, as a pure function of time (the
// swarm is replayed from its seed), so render.mjs gets the same video on every run.
import { FORMATS, SCENES, VIDEO, sceneAt } from './timeline.js';
import { step } from '/apps/web/src/swarm/model.js';
import { POSTS, SUBREDDITS } from '/apps/web/src/swarm/posts.js';
import { ANSWER, BEATS, score, typedChars } from './beats.js';
import { SPEEDUP, STEP, layout, newSwarm, watchers } from './scout.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const progress = (t, from, length) => clamp((t - from) / length);
const easeOut = (p) => 1 - (1 - p) ** 3;
const easeInOut = (p) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
const easeBack = (p) => 1 + 2.4 * (p - 1) ** 3 + 1.4 * (p - 1) ** 2;
const $ = (scene, selector) => scene.querySelector(selector);
const $$ = (scene, selector) => [...scene.querySelectorAll(selector)];
const COLORS = ['#ff4500', '#0dd3bb', '#9b5cff', '#ffb000', '#4d8bff', '#ff4f9a', '#46d160', '#24c4e8'];

// ?vertical draws the 1080×1920 version for Shorts, Reels and TikTok: same story, timing and sound,
// laid out to keep everything that matters inside FORMATS.vertical.safe.
const FORMAT = new URLSearchParams(location.search).has('vertical') ? 'vertical' : 'landscape';
const VERTICAL = FORMAT === 'vertical';
document.body.classList.toggle('vertical', VERTICAL);
const LAYOUT = VERTICAL
  ? { feedColumns: 3, pileWidth: 940, tagSpots: [[70, 300], [690, 250], [40, 720], [760, 660], [80, 1260], [700, 1200], [380, 170], [600, 1480]] }
  : { feedColumns: 4, pileWidth: 760, tagSpots: [[160, 180], [1480, 150], [260, 820], [1560, 760], [90, 500], [1700, 470], [600, 120], [1180, 900]] };

const sections = Object.fromEntries(SCENES.map((s) => [s.id, document.querySelector(`[data-scene="${s.id}"]`)]));

function card({ sub, title, votes, comments, minutes }) {
  const el = document.createElement('div');
  el.className = 'card post';
  el.innerHTML = `<div class="votes"><b class="up">▲</b><span></span><b>▼</b></div>
    <div class="body"><div class="meta"><span class="sub"></span> · <span class="age"></span></div>
    <div class="title"></div><div class="foot"><span class="count"></span><span class="verdict"></span></div></div>`;
  el.querySelector('.votes span').textContent = votes;
  el.querySelector('.sub').textContent = `r/${sub}`;
  el.querySelector('.age').textContent = `${minutes}m`;
  el.querySelector('.title').textContent = title;
  el.querySelector('.count').textContent = `💬 ${comments}`;
  return el;
}

const sample = (i) => {
  const p = POSTS[i % POSTS.length];
  return { sub: p.sub, title: p.title, votes: 1 + ((i * 7) % 23), comments: p.comments.length, minutes: 1 + ((i * 11) % 58) };
};

// Fades an element in and up from its data-in time (ms into the scene).
function reveal(el, local, distance = 40) {
  const p = easeOut(progress(local, Number(el.dataset.in), 450));
  el.style.opacity = p;
  el.style.transform = `translateY(${(1 - p) * distance}px)`;
}

/* Hook: a feed that never stops, and the question you could answer. */

const hook = sections.hook;
const columns = Array.from({ length: LAYOUT.feedColumns }, (_, c) => c).map((c) => {
  const col = document.createElement('div');
  col.className = 'column';
  for (let i = 0; i < 14; i += 1) col.append(card(sample(c * 14 + i)));
  $(hook, '.feed').append(col);
  return col;
});

function drawHook(local) {
  columns.forEach((col, i) => {
    col.style.transform = `translateY(${-(260 + i * 90) * (local / 1000) - (i % 2) * 180}px)`;
  });
  $$(hook, '.line').forEach((line) => {
    const p = easeBack(progress(local, Number(line.dataset.in), 380));
    line.style.opacity = clamp(p * 1.5);
    line.style.transform = `scale(${1.35 - 0.35 * p})`;
  });
}

/* Buried: newer posts land on top of it until it's gone. */

const buried = sections.buried;
const pile = $(buried, '.pile');
const target = card({ sub: 'webdev', title: 'How do I stop my CSS grid from overflowing on small screens?', votes: 4, comments: 0, minutes: 0 });
target.classList.add('found');
target.style.width = `${LAYOUT.pileWidth}px`;
const DROPS = BEATS.buried.drops.map((at, i) => {
  const el = card(sample(i * 3 + 2));
  el.style.width = `${LAYOUT.pileWidth}px`;
  return { el, at };
});
pile.append(target, ...DROPS.map((d) => d.el));
const gap = () => target.offsetHeight + 22;

function drawBuried(local) {
  $$(buried, '[data-in]').forEach((el) => reveal(el, local));
  const landed = (j) => easeInOut(progress(local, DROPS[j].at, BEATS.buried.fall));
  const below = (k) => DROPS.reduce((sum, _, j) => (j >= k ? sum + landed(j) : sum), 0);
  const sunk = below(0);
  const GAP = gap();
  target.style.transform = `translateY(${sunk * GAP}px) scale(${1 - sunk * 0.015})`;
  target.style.opacity = 1 - sunk * 0.09;
  target.querySelector('.age').textContent = local < 600 ? 'just now' : `${Math.round(2 + (local / 4000) * 178)}m`;
  DROPS.forEach((d, j) => {
    const p = landed(j);
    d.el.style.opacity = local < d.at ? 0 : clamp(p * 2);
    d.el.style.transform = `translateY(${(below(j + 1) * GAP) - (1 - p) * 260}px)`;
    d.el.style.zIndex = 10 + j;
  });
}

/* Scout: the cursor swarm, judging posts with the extension's own filters. */

const scout = sections.scout;
const field = $(scout, '.field');
const { slots } = layout(FORMAT);
let swarm;
let simulated = Infinity;
const cards = slots.map((slot) => {
  const el = card(sample(0));
  el.style.left = `${slot.left}px`;
  el.style.top = `${slot.top}px`;
  field.append(el);
  return el;
});
const pointers = watchers.map((sub) => {
  const el = document.createElement('div');
  el.className = 'cursor';
  el.style.setProperty('--color', COLORS[SUBREDDITS.indexOf(sub) % COLORS.length]);
  el.innerHTML = '<svg viewBox="0 0 16 20" width="24" height="30"><path d="M1 1 L1 16 L5 12 L8 19 L11 18 L8 11 L14 11 Z"/></svg><span></span>';
  el.querySelector('span').textContent = `r/${sub}`;
  field.append(el);
  return el;
});

const VERDICT = { new: '', checking: 'Reading…', found: 'Unanswered', skipped: 'Not a question' };

function drawScout(local) {
  $$(scout, '[data-in]').forEach((el) => reveal(el, local));
  const seconds = (local / 1000) * SPEEDUP;
  if (seconds < simulated) {
    swarm = newSwarm(FORMAT);
    simulated = 0;
  }
  while (simulated + STEP <= seconds) {
    step(swarm, STEP);
    simulated += STEP;
  }
  swarm.posts.forEach((post, i) => {
    const el = cards[i];
    el.className = `card post ${post.status}`;
    const seed = post.slot * 7 + post.generation * 13;
    el.querySelector('.sub').textContent = `r/${post.sub}`;
    el.querySelector('.age').textContent = `${1 + (seed % 47)}m`;
    el.querySelector('.votes span').textContent = 1 + ((seed * 3) % 19);
    el.querySelector('.title').textContent = post.title;
    el.querySelector('.count').textContent = `💬 ${post.comments.length}`;
    el.querySelector('.verdict').textContent =
      post.status === 'answered' ? `${post.replies} repl${post.replies === 1 ? 'y' : 'ies'}` : VERDICT[post.status];
    const enter = easeOut(progress(local, 60 * i, 400));
    el.style.opacity = post.status === 'answered' || post.status === 'skipped' ? 0.3 * enter : enter * (post.status === 'new' ? 0.85 : 1);
  });
  swarm.cursors.forEach((cursor, i) => {
    pointers[i].style.transform = `translate(${cursor.x}px, ${cursor.y}px)`;
    pointers[i].style.opacity = easeOut(progress(local, 300 + i * 40, 300));
  });
  $(scout, '[data-found]').textContent = swarm.found;
}

/* Rules: what doesn't count as an answer. */

const rules = sections.rules;

function drawRules(local) {
  $$(rules, '[data-in]').forEach((el) => reveal(el, local));
  $$(rules, '.comment').forEach((comment) => {
    const strike = Number(comment.dataset.strike);
    comment.classList.toggle('struck', local >= strike);
    const p = easeBack(progress(local, strike, 300));
    const x = comment.querySelector('.x');
    x.style.opacity = clamp(p * 2);
    x.style.transform = `scale(${0.6 + 0.4 * p})`;
  });
  const verdict = progress(local, BEATS.rules.verdict, 350);
  const post = $(rules, '.post');
  post.classList.toggle('found', verdict > 0);
  $(rules, '[data-comments]').textContent = verdict > 0 ? '💬 3 comments · 0 real replies' : '💬 3 comments';
  const tag = $(rules, '.verdict');
  tag.style.opacity = easeOut(verdict);
}

/* Popup: the toolbar badge, then the real popup with sample results. */

const popupScene = sections.popup;
const browser = $(popupScene, '.browser');
const pointer = $(popupScene, '.pointer');
const unseen = $(popupScene, '[data-unseen]');

function drawPopup(local) {
  $$(popupScene, '[data-in]').forEach((el) => reveal(el, local));
  const { badge, move: [moveAt, moveFor], click, open: openAt } = BEATS.popup;
  unseen.textContent = badge.filter((at) => local >= at).length;
  const bump = Math.max(...badge.map((at) => 1 - Math.abs(progress(local, at, 300) * 2 - 1)));
  unseen.style.transform = `scale(${1 + 0.45 * bump})`;
  const move = easeInOut(progress(local, moveAt, moveFor));
  const press = progress(local, click, 120) - progress(local, click + 120, 120);
  const ext = $(popupScene, '.ext');
  const from = { x: browser.offsetWidth * 0.56, y: browser.offsetHeight * 0.74 };
  const to = { x: ext.offsetLeft + ext.offsetWidth * 0.5, y: ext.offsetTop + ext.offsetHeight * 0.55 };
  pointer.style.transform = `translate(${from.x + (to.x - from.x) * move}px, ${from.y + (to.y - from.y) * move}px) scale(${1 - 0.18 * press})`;
  const open = easeBack(progress(local, openAt, 420));
  const popup = $(popupScene, '.popup');
  popup.style.opacity = clamp(open * 2);
  popup.style.transform = `scale(${0.86 + 0.14 * open})`;
  browser.style.transform = `translateY(${(1 - easeOut(progress(local, 0, 600))) * 80}px) scale(${1 + 0.05 * easeInOut(progress(local, 3300, 2200))})`;
}

/* Reply: you answer first, and the votes come in. */

const replyScene = sections.reply;
const typed = $(replyScene, '.typed');
const composer = $(replyScene, '.composer');
const mine = $(replyScene, '.comment.mine');
Object.assign(mine.style, { position: 'absolute', left: '0', right: '0' });

function drawReply(local) {
  const { send, posted: postedAt, score: [scoreAt, scoreFor], thanks } = BEATS.reply;
  $$(replyScene, '[data-in]').forEach((el) => reveal(el, local));
  typed.textContent = ANSWER.slice(0, typedChars(local));
  const caret = document.createElement('span');
  caret.className = 'caret';
  const typing = local < send - 50;
  caret.style.opacity = typing && Math.floor(local / 280) % 2 === 0 ? 1 : typing ? 0.15 : 0;
  typed.append(caret);
  const press = progress(local, send, 100) - progress(local, send + 100, 120);
  $(replyScene, '.send').style.transform = `scale(${1 - 0.12 * press})`;
  const posted = easeOut(progress(local, postedAt, 350));
  composer.style.opacity = 1 - posted;
  mine.style.top = `${composer.offsetTop}px`;
  mine.style.opacity = posted;
  mine.style.transform = `translateY(${(1 - posted) * 30}px)`;
  mine.querySelector('[data-score]').textContent = score(local);
  const pulse = 1 - Math.abs(((local - scoreAt) / 180) % 2 - 1);
  mine.querySelector('.up').style.transform = local > scoreAt && local < scoreAt + scoreFor ? `scale(${1 + 0.35 * pulse})` : '';
  mine.querySelector('.thanks').style.opacity = easeOut(progress(local, thanks, 400));
}

/* End card. */

const endScene = sections.end;
const tagLayer = $(endScene, '.tags');
const tags = LAYOUT.tagSpots.map(([x, y], i) => {
  const el = document.createElement('span');
  el.textContent = `r/${SUBREDDITS[i % SUBREDDITS.length]}`;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  tagLayer.append(el);
  return el;
});

function drawEnd(local) {
  const steps = ['img', 'h1', '.tagline', '.where', '.disclaimer'].map((selector, i) => [$(endScene, selector), BEATS.end.steps[i]]);
  for (const [el, at] of steps) {
    const p = easeBack(progress(local, at, 500));
    el.style.opacity = clamp(p * 1.4);
    el.style.transform = el.tagName === 'IMG' ? `scale(${0.4 + 0.6 * p}) rotate(${(1 - p) * -12}deg)` : `translateY(${(1 - p) * 30}px)`;
  }
  tags.forEach((el, i) => {
    el.style.opacity = 0.55 * easeOut(progress(local, 200 + i * 90, 600));
    el.style.transform = `translateY(${-local * (0.012 + (i % 3) * 0.006)}px)`;
  });
}

const DRAW = { hook: drawHook, buried: drawBuried, scout: drawScout, rules: drawRules, popup: drawPopup, reply: drawReply, end: drawEnd };

window.seek = (ms) => {
  const scene = sceneAt(ms);
  const local = ms - scene.start;
  for (const [id, el] of Object.entries(sections)) el.style.visibility = id === scene.id ? 'visible' : 'hidden';
  const el = sections[scene.id];
  const length = scene.end - scene.start;
  const enter = scene.start === 0 ? 1 : easeOut(progress(local, 0, 280));
  const exit = scene.end === VIDEO.duration ? 1 : 1 - progress(local, length - 220, 220);
  el.style.opacity = Math.min(enter, exit);
  el.style.transform = `scale(${1.04 - 0.04 * enter})`;
  DRAW[scene.id](local);
};

// The boxes of what must stay readable in the current frame, for render.mjs's safe-zone check.
// The swarm's cursors, the scrolling feed and the buried pile may cross the edges on purpose.
const MUST_READ = '.kinetic .line, .caption span, h1, h2, p, .thread > *, .browser, .reply-stack > *, .endcard > *';
window.safeBoxes = () => {
  const visible = Object.values(sections).find((el) => el.style.visibility === 'visible');
  return [...visible.querySelectorAll(MUST_READ)]
    .filter((el) => Number(getComputedStyle(el).opacity) > 0.05 && el.offsetParent !== null)
    .map((el) => {
      // The rendered contents, not the element's box: a centred caption's box spans the frame.
      const range = document.createRange();
      range.selectNodeContents(el);
      const contents = range.getBoundingClientRect();
      const r = contents.width > 0 ? contents : el.getBoundingClientRect();
      return { what: `${el.tagName.toLowerCase()}.${el.className || ''} "${el.textContent.trim().slice(0, 30)}"`, top: r.top, bottom: r.bottom, left: r.left, right: r.right };
    });
};

const iframe = $(popupScene, 'iframe');
window.ready = Promise.all([
  document.fonts.ready,
  new Promise((resolve) => (iframe.contentDocument?.readyState === 'complete' && iframe.contentDocument.querySelector('li') ? resolve() : iframe.addEventListener('load', resolve, { once: true }))),
  ...[...document.images].map((img) => img.decode().catch(() => {})),
]).then(() => new Promise((resolve) => setTimeout(resolve, 600)));

window.seek(0);
if (!new URLSearchParams(location.search).has('render')) {
  const start = performance.now();
  const play = (now) => {
    window.seek((now - start) % VIDEO.duration);
    requestAnimationFrame(play);
  };
  requestAnimationFrame(play);
}
