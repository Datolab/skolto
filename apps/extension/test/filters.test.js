import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isQuestion, parseTerms, matchesKeywords, basicMatch, countRealReplies, normalizeSub } from '../src/lib/filters.js';

const now = 1_800_000_000;
const wl = { windowHours: 24, maxReplies: 0, deepCheck: true, minScore: 0, questionsOnly: true, include: '', exclude: '', flairs: '' };
const post = (o = {}) => ({ id: 'a', title: 'How do I connect Moodle to Salesforce?', selftext: '', author: 'op',
  created_utc: now - 3600, num_comments: 0, score: 1, stickied: false, locked: false, over_18: false, ...o });

test('isQuestion', () => {
  assert.ok(isQuestion('Anyone using Five9 with Zendesk'));
  assert.ok(isQuestion('[Help] how to export PDFs'));
  assert.ok(isQuestion('Weird bug', 'Why does this happen?'));
  assert.ok(!isQuestion('I built a thing', 'Check it out.'));
  assert.ok(!isQuestion('Howto guide for X')); // "howto" is not "how "
});

test('keywords', () => {
  assert.deepEqual(parseTerms(' a, b c ,,'), ['a', 'b c']);
  assert.ok(matchesKeywords('Moodle API', ['api'], []));
  assert.ok(!matchesKeywords('Moodle API hiring', ['api'], ['hiring']));
  assert.ok(matchesKeywords('anything', [], []));
});

test('basicMatch', () => {
  assert.ok(basicMatch(post(), wl, now));
  assert.ok(!basicMatch(post({ created_utc: now - 25 * 3600 }), wl, now), 'too old');
  assert.ok(!basicMatch(post({ stickied: true }), wl, now));
  assert.ok(!basicMatch(post({ removed_by_category: 'moderator' }), wl, now));
  assert.ok(basicMatch(post({ num_comments: 3 }), wl, now), 'slack with deep check');
  assert.ok(!basicMatch(post({ num_comments: 1 }), { ...wl, deepCheck: false }, now));
  assert.ok(!basicMatch(post({ title: 'Show off my setup' }), wl, now));
  assert.ok(!basicMatch(post(), { ...wl, flairs: 'Question' }, now));
  assert.ok(basicMatch(post({ link_flair_text: 'Question' }), { ...wl, flairs: 'question' }, now));
});

test('countRealReplies ignores OP, bots, removed, mod stickies', () => {
  const list = [
    { author: 'AutoModerator' }, { author: 'op' },
    { author: 'mod', stickied: true, distinguished: 'moderator' },
    { author: '[deleted]', removed: true }, { author: 'x', removed: true }
  ];
  assert.equal(countRealReplies(list, 'OP'), 0);
  assert.equal(countRealReplies([...list, { author: 'helper', depth: 1 }], 'op'), 1);
});

test('normalizeSub', () => {
  assert.equal(normalizeSub(' r/webdev/ '), 'webdev');
  assert.equal(normalizeSub('/r/Moodle'), 'Moodle');
});
