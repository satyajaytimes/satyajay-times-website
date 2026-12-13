import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeText, searchArticles } from '../src/lib/search.js';

const story = (id, title, content = '', created_at = '2026-12-01T00:00:00Z') => ({ id, title, content, created_at });
const stories = [
  story('a', 'नई दिल्ली में ठण्ड बढ़ी', 'राजधानी में कोहरा छाया'),
  story('b', 'फरीदाबाद में बारिश के बाद बढ़ी ठंड', 'शहर में जलभराव', '2026-12-05T00:00:00Z'),
  story('c', 'हरियाणा में नई योजना', 'फरीदाबाद और दिल्ली के बीच मेट्रो', '2026-12-09T00:00:00Z'),
  story('d', 'गुड़गांव में जाम', 'सड़क पर लंबी कतार'),
];
const ids = (query) => searchArticles(stories, query).map((s) => s.id);

test('English place names find the Hindi stories', () => {
  assert.deepEqual(ids('delhi'), ['a', 'c']);
  assert.deepEqual(ids('New Delhi'), ['a', 'c']);
  assert.deepEqual(ids('gurgaon'), ['d']);
});

test('every word must match, and headline matches come first', () => {
  assert.deepEqual(ids('फरीदाबाद बारिश'), ['b']);
  assert.deepEqual(ids('faridabad metro'), ['c']);
  assert.deepEqual(ids('फरीदाबाद'), ['b', 'c'], 'headline match before a body-only match');
});

test('different Hindi spellings of the same word match', () => {
  assert.equal(normalizeText('ठण्ड'), normalizeText('ठंड'));
  assert.equal(normalizeText('गुड़गाँव'), normalizeText('गुडगांव'));
  assert.deepEqual(ids('ठंड'), ['b', 'a'], 'both in the headline, so newest first');
  assert.deepEqual(ids('ठण्ड'), ['b', 'a']);
});

test('empty search finds nothing', () => {
  assert.deepEqual(ids('   '), []);
});

test('English words match whole words, and hashtags on most stories are ignored', () => {
  const pool = [
    story('n1', 'NEET पेपर लीक', 'परीक्षा रद्द'),
    story('n2', 'टीम इंडिया की जीत', 'मैच रिपोर्ट'),
    story('n3', 'बल्लभगढ़ में मेला', 'भीड़'),
    story('f1', 'फरीदाबाद में जाम', 'सड़क'),
    story('u1', 'Cricket updates', 'latest score'),
  ].map((s) => ({ ...s, tags: 'faridabad latestnews satyajaytimes' }));
  pool[3].tags += ' traffic';
  const found = (q) => searchArticles(pool, q).map((s) => s.id);
  assert.deepEqual(found('faridabad'), ['f1'], 'a hashtag on every story does not count as a match');
  assert.deepEqual(found('up'), [], '"up" does not match "updates"');
  assert.deepEqual(found('test'), [], '"test" does not match "latest"');
  assert.deepEqual(found('traffic'), ['f1'], 'a specific hashtag still counts');
});

test('symbols and capitals in the search box are ignored', () => {
  assert.deepEqual(ids('#DELHI!'), ids('delhi'));
  assert.deepEqual(ids('"दिल्ली।"'), ids('दिल्ली'));
  assert.deepEqual(ids('!!!'), []);
});
