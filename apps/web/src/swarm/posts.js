// Sample posts for the landing page swarm. Invented: no real users or posts.
const op = 'op';
const auto = { author: 'AutoModerator' };
const self = { author: op };
const gone = { author: '[deleted]' };
const real = { author: 'helper' };

const p = (sub, title, comments = []) => ({ sub, title, op, comments });

export const SUBREDDITS = ['webdev', 'selfhosted', 'smallbusiness', 'learnprogramming', 'homelab', 'photography', 'SaaS', 'css'];

export const POSTS = [
  p('webdev', 'How do I stop my CSS grid from overflowing on small screens?', [auto]),
  p('selfhosted', 'Nginx Proxy Manager keeps returning 502 for one container. What am I missing?'),
  p('smallbusiness', 'Is it worth hiring a bookkeeper in the first year?', [real, real]),
  p('learnprogramming', 'Is it normal to forget syntax you learned a week ago?', [self]),
  p('homelab', 'Which backup strategy for a single Proxmox node and a NAS?', [real]),
  p('photography', 'What shutter speed for kids running at an indoor party?', [auto, gone]),
  p('SaaS', 'How did you get your first ten paying customers?', [real, real, real]),
  p('css', 'Why does position: sticky stop working inside my flex container?'),
  p('webdev', 'Finally moved our blog off WordPress'),
  p('selfhosted', 'Anyone running Immich on a Raspberry Pi 5?', [auto]),
  p('smallbusiness', 'How do you handle a client who pays 90 days late?'),
  p('learnprogramming', 'Should I learn Python or JavaScript first for automation?', [real]),
  p('homelab', 'My rack after two years of slowly buying used gear'),
  p('photography', 'Need advice: my first wedding as second shooter is next week', [self]),
  p('SaaS', 'What do you use for usage-based billing?'),
  p('css', 'How do I animate height: auto without JavaScript?', [real]),
  p('webdev', 'Can someone explain hydration errors like I am five?', [auto, self]),
  p('selfhosted', 'Which reverse proxy handles WebSockets with the least config?', [real, real]),
  p('smallbusiness', 'Any tips for a first trade show booth on a tiny budget?'),
  p('learnprogramming', 'What does "undefined is not a function" actually mean here?', [gone]),
  p('homelab', 'Is 10GbE worth it for a two-person home?'),
  p('photography', 'Weekly gear thread', [real, real, real]),
  p('SaaS', 'Should annual plans get a bigger discount than 20%?', [auto]),
  p('css', 'What is the cleanest way to do a dark mode toggle today?'),
];
