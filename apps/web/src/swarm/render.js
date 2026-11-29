// Draws a swarm from model.js into the hero: post cards on a jittered grid, and one labelled cursor
// per watcher. Purely decorative, so the whole field is hidden from assistive technology.
import { createSwarm, step } from './model.js';

const CARD_W = 232;
const CARD_H = 96;
const GAP_X = 28;
const GAP_Y = 26;

// One colour per subreddit, each dark enough for white label text.
const COLORS = ['#d93a00', '#0f7b6c', '#6d28d9', '#b45309', '#1d4ed8', '#be185d', '#15803d', '#0e7490'];

const STATUS_TEXT = {
  new: '',
  checking: 'Reading…',
  found: 'Unanswered',
  skipped: 'Not a question',
};

function layout(field, keepOut) {
  const { width, height } = field.getBoundingClientRect();
  const cols = Math.max(1, Math.floor((width + GAP_X) / (CARD_W + GAP_X)));
  const rows = Math.max(1, Math.floor((height + GAP_Y) / (CARD_H + GAP_Y)));
  const offsetX = (width - (cols * (CARD_W + GAP_X) - GAP_X)) / 2;
  const offsetY = (height - (rows * (CARD_H + GAP_Y) - GAP_Y)) / 2;
  const slots = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const left = offsetX + c * (CARD_W + GAP_X) + ((r % 2) * 18 - 9);
      const top = offsetY + r * (CARD_H + GAP_Y);
      const covered = keepOut && left < keepOut.right && left + CARD_W > keepOut.left && top < keepOut.bottom && top + CARD_H > keepOut.top;
      if (!covered) slots.push({ left, top, x: left + CARD_W * 0.62, y: top + CARD_H * 0.55 });
    }
  }
  return { width, height, slots };
}

function cardElement() {
  const el = document.createElement('div');
  el.className = 'post';
  el.innerHTML = '<div class="post-meta"></div><div class="post-title"></div><div class="post-foot"><span class="post-replies"></span><span class="post-status"></span></div>';
  return el;
}

function cursorElement(sub, color) {
  const el = document.createElement('div');
  el.className = 'cursor';
  el.style.setProperty('--color', color);
  el.innerHTML = '<svg viewBox="0 0 16 20" width="16" height="20"><path d="M1 1 L1 16 L5 12 L8 19 L11 18 L8 11 L14 11 Z"/></svg><span></span>';
  el.querySelector('span').textContent = `r/${sub}`;
  return el;
}

function paintCard(el, post) {
  if (el.dataset.generation !== String(post.generation)) {
    el.dataset.generation = String(post.generation);
    el.querySelector('.post-meta').textContent = `r/${post.sub} · ${3 + ((post.slot * 7 + post.generation * 5) % 55)}m`;
    el.querySelector('.post-title').textContent = post.title;
    el.classList.remove('is-entering');
    void el.offsetWidth;
    el.classList.add('is-entering');
  }
  if (el.dataset.status === post.status) return;
  el.dataset.status = post.status;
  const comments = post.comments.length;
  el.querySelector('.post-replies').textContent = `💬 ${comments}`;
  el.querySelector('.post-status').textContent =
    post.status === 'answered' ? `${post.replies} repl${post.replies === 1 ? 'y' : 'ies'}` : STATUS_TEXT[post.status];
}

export function mountSwarm({ field, keepOut, posts, subreddits, onFound, reducedMotion, seed = 7 }) {
  let swarm;
  let cards = [];
  let pointers = [];
  let running = false;
  let last = 0;

  function build() {
    field.replaceChildren();
    const fieldBox = field.getBoundingClientRect();
    const copy = keepOut?.getBoundingClientRect();
    const rect = copy && copy.width > 0
      ? { left: copy.left - fieldBox.left - 24, right: copy.right - fieldBox.left + 24, top: copy.top - fieldBox.top - 24, bottom: copy.bottom - fieldBox.top + 24 }
      : null;
    const { width, height, slots } = layout(field, rect);
    const count = Math.max(4, Math.min(12, Math.round(slots.length * 0.6)));
    const watchers = Array.from({ length: count }, (_, i) => subreddits[i % subreddits.length]);
    swarm = createSwarm({ width, height, slots, posts, cursors: watchers, seed, avoid: rect });
    cards = swarm.posts.map((post) => {
      const el = cardElement();
      el.style.left = `${post.left}px`;
      el.style.top = `${post.top}px`;
      field.append(el);
      return el;
    });
    pointers = swarm.cursors.map((cursor) => {
      const el = cursorElement(cursor.sub, COLORS[subreddits.indexOf(cursor.sub) % COLORS.length]);
      field.append(el);
      return el;
    });
    if (reducedMotion) {
      for (let t = 0; t < 14; t += 1 / 30) step(swarm, 1 / 30);
    }
    paint();
  }

  let reported = 0;
  function paint() {
    swarm.posts.forEach((post, i) => paintCard(cards[i], post));
    swarm.cursors.forEach((cursor, i) => {
      pointers[i].style.transform = `translate(${cursor.x}px, ${cursor.y}px)`;
      pointers[i].classList.toggle('is-reading', cursor.reading > 0);
    });
    if (swarm.found !== reported) {
      reported = swarm.found;
      onFound?.(reported);
    }
  }

  function frame(now) {
    if (!running) return;
    const dt = Math.min((now - last) / 1000, 1 / 20);
    last = now;
    step(swarm, dt);
    paint();
    requestAnimationFrame(frame);
  }

  function start() {
    if (running || reducedMotion) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
  }

  build();
  let visible = true;
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !document.hidden) start();
    else stop();
  }).observe(field);
  document.addEventListener('visibilitychange', () => (document.hidden || !visible ? stop() : start()));
  let resizeTimer;
  new ResizeObserver(() => {
    const { width, height } = field.getBoundingClientRect();
    if (Math.abs(width - swarm.width) < 2 && Math.abs(height - swarm.height) < 2) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const wasRunning = running;
      stop();
      reported = 0;
      build();
      if (wasRunning) start();
    }, 200);
  }).observe(field);
}
