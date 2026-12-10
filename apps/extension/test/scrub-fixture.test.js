// The scrubber stands between a downloaded Reddit page and the public repository, so what it removes
// and what it refuses to let through is tested directly.
import test from 'node:test';
import assert from 'node:assert/strict';
import { scrub, findLeaks } from '../../../scripts/scrub-fixture.js';

const raw = `<html><head><script nonce="abc123">window.user={"name":"herson_cruz","id":"t2_9xkq"}</script>
<style>.a{color:red}</style></head><body>
<shreddit-post id="t3_p1" author="alice_dev" post-title="How?" permalink="/r/x/comments/p1/how/" created-timestamp="2026-12-07T10:00:00Z"></shreddit-post>
<a href="/user/alice_dev/">u/alice_dev</a> wrote to bob@example.com
<input type="hidden" name="jsc_token" value="2824be10929bdc60"/>
<faceplate-tracker csrf-token="zzz" data-session-id="s-99"></faceplate-tracker>
<shreddit-comment author="bob_the_builder" thingid="t1_c1"></shreddit-comment>
</body></html>`;

test('a scrubbed page keeps the markup the parser reads', () => {
  const out = scrub(raw);
  assert.match(out, /<shreddit-post id="t3_p1"[^>]*post-title="How\?"[^>]*permalink="\/r\/x\/comments\/p1\/how\/"/);
  assert.match(out, /created-timestamp="2026-12-07T10:00:00Z"/);
  assert.match(out, /<shreddit-comment[^>]*thingid="t1_c1"/);
});

test('scripts and styles are removed, since they carry the signed-in user and tokens', () => {
  const out = scrub(raw);
  assert.doesNotMatch(out, /herson_cruz|<script|<style|window\.user/);
});

test('every username becomes the same stand-in wherever it appears', () => {
  const out = scrub(raw);
  assert.doesNotMatch(out, /alice_dev|bob_the_builder/);
  assert.match(out, /author="user1"/);
  assert.match(out, /\/user\/user1\//);
  assert.match(out, /author="user2"/);
});

test('tokens, session values, account ids and email addresses are blanked', () => {
  const out = scrub(raw);
  assert.doesNotMatch(out, /2824be10929bdc60|zzz|s-99|t2_9xkq|bob@example\.com/);
});

test('a scrubbed page has no leaks, and findLeaks names each kind that a raw page has', () => {
  assert.deepEqual(findLeaks(scrub(raw)), []);
  const kinds = findLeaks(raw).join(' ');
  for (const kind of ['script', 'style', 'token', 'account id', 'email', 'username']) assert.match(kinds, new RegExp(kind));
});

test('the signed-in reader\'s region, browser ids and community list are removed', () => {
  const page = `<shreddit-app loid="0000.2.abc" country="SV" correlation-id="c-1" feed-correlation-id="c-2" serverrenderid="r-3" spp="s-4"></shreddit-app>
<flex-left-nav-container id="left-sidebar-container"><left-nav-community-item prefixedname="r/secret_hobby"></left-nav-community-item></flex-left-nav-container>
<shreddit-feed></shreddit-feed>`;
  const out = scrub(page);
  assert.doesNotMatch(out, /0000\.2\.abc|"SV"|c-1|c-2|r-3|s-4|secret_hobby|left-nav/);
  assert.match(out, /<shreddit-feed>/);
  assert.deepEqual(findLeaks(out), []);
  const kinds = findLeaks(page).join(' ');
  for (const kind of ['identity', 'sidebar']) assert.match(kinds, new RegExp(kind));
});

test('a user named only in a profile link or avatar label is replaced too', () => {
  const page = `<a aria-label="View profile of user jane_doe" href="https://www.reddit.com/user/jane_doe/"><img alt="u/jane_doe avatar"></a>`;
  const out = scrub(page);
  assert.doesNotMatch(out, /jane_doe/);
  assert.deepEqual(findLeaks(out), []);
  assert.match(findLeaks(page).join(' '), /username/);
});

test('the chat and mod mail panel is removed, since it holds private writing', () => {
  const page = `<rs-app><rs-rooms-nav><rs-timeline-event><div aria-label="user1 said Hi mods, I build Acme."></div></rs-timeline-event></rs-rooms-nav></rs-app><shreddit-feed></shreddit-feed>`;
  const out = scrub(page);
  assert.doesNotMatch(out, /Acme|rs-app|rs-timeline/);
  assert.deepEqual(findLeaks(out), []);
  assert.match(findLeaks(page).join(' '), /chat/);
});

test('a user named in a username attribute or a community-user namespace is replaced', () => {
  const page = `<x-menu username="jane_doe" subreddit-name="debian"></x-menu><x-flair namespace="t5_2qhkk-jane_doe"></x-flair><div>jane_doe</div>`;
  const out = scrub(page);
  assert.doesNotMatch(out, /jane_doe/);
  assert.match(out, /namespace="t5_2qhkk-user1"/);
  assert.deepEqual(findLeaks(out), []);
  assert.match(findLeaks(page).join(' '), /username/);
});

test('the list of recently visited communities is removed, since it is the reader\'s browsing history', () => {
  const page = `<faceplate-expandable-section-helper open="" id="recent-communities-section"><details><a href="/r/secret_hobby/">r/secret_hobby</a></details></faceplate-expandable-section-helper><shreddit-feed></shreddit-feed>`;
  const out = scrub(page);
  assert.doesNotMatch(out, /secret_hobby|recent-communities/);
  assert.deepEqual(findLeaks(out), []);
  assert.match(findLeaks(page).join(' '), /recent communities/);
});
