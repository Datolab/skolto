import { mountSwarm } from './swarm/render.js';
import { POSTS, SUBREDDITS } from './swarm/posts.js';

const field = document.querySelector('.swarm');
const counter = document.querySelector('[data-found]');

if (field) {
  mountSwarm({
    field,
    keepOut: document.querySelector('.hero-copy'),
    posts: POSTS,
    subreddits: SUBREDDITS,
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    onFound: (n) => {
      counter.textContent = String(n);
      counter.parentElement.classList.remove('is-bumped');
      void counter.offsetWidth;
      counter.parentElement.classList.add('is-bumped');
    },
  });
}
