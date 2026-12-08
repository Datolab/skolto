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
