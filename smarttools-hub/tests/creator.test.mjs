import assert from 'node:assert/strict';
import { loadGroup } from './load.mjs';
const lib = loadGroup('creator');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
t('usernames', () => {
  const u = lib.genUsernames({ words: ['Maya', 'Café'], style: 'cool', sep: '_', numbers: true, max: 20, count: 15 });
  assert.ok(u.length >= 10); u.forEach(x => { assert.ok(x.length >= 3 && x.length <= 20, x); assert.match(x, /^[a-z0-9_]+$/); }); assert.equal(new Set(u).size, u.length);
  for (const s of ['fun', 'cool', 'mix', 'the', 'pro', 'short']) assert.ok(lib.genUsernames({ words: [], style: s, count: 5 }).length > 0, s);
  assert.equal(lib.cleanWord('Café!'), 'cafe');
});
t('monthGrid', () => { const w = lib.monthGrid(2026, 1); assert.equal(w.length, 4); assert.equal(w[0][0], '2026-02-01'); assert.equal(w.flat().filter(Boolean).length, 28); const d = lib.monthGrid(2026, 11); assert.equal(d.flat().filter(Boolean).length, 31); assert.equal(d.flat().length % 7, 0); });
t('csv', () => { const c = lib.postsToCsv([{ date: '2026-01-02', platform: 'X', status: 'idea', title: 'Hi, "you"', notes: '=SUM(1)' }, { date: '2026-01-01', platform: 'X', status: 'idea', title: 'a', notes: 'line\nbreak' }]); const lines = c.split('\r\n'); assert.equal(lines[1].slice(0, 10), '2026-01-01'); assert.ok(c.includes('"Hi, ""you"""')); assert.ok(c.includes("'=SUM(1)")); });
t('cleanPost', () => { assert.equal(lib.cleanPost('  a  b  \n\n\n\nc \r\n', { trimSpaces: 1, collapse: 1, trimEnds: 1 }), 'a b\n\nc'); assert.equal(lib.cleanPost('\u201chi\u201d', { smart: 1 }), '"hi"'); });
t('postStats', () => { const s = lib.postStats('Hello #one #two @bob https://x.com 😀'); assert.equal(s.hashtags, 2); assert.equal(s.mentions, 1); assert.equal(s.urls, 1); assert.equal(s.chars, 'Hello #one #two @bob https://x.com 😀'.length - 1); });
t('engagement', () => { const e = lib.engagement({ likes: 50, comments: 10, shares: 5, saves: 5, base: 1000 }); assert.equal(e.interactions, 70); assert.ok(Math.abs(e.rate - 7) < 1e-9); assert.equal(lib.engagement({ base: 0 }).rate, null); });
console.log(n, 'tests passed');
