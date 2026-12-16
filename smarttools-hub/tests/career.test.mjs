import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { loadGroup } from './load.mjs';
const require = createRequire(import.meta.url);
const PDFLib = require('../assets/vendor/pdf-lib.min.js');
const lib = loadGroup('career', { PDFLib, Blob: class {} });
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log('ok', name); };
const close = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) <= eps, `${a} vs ${b}`);

await t('salary hourly', () => { const r = lib.salary({ amount: 25, period: 'hour', hoursPerWeek: 40, daysPerWeek: 5, unpaidWeeks: 0 }); close(r.year, 52000); close(r.month, 4333.33); close(r.week, 1000); close(r.day, 200); close(r.biweek, 2000); });
await t('salary yearly to hourly + unpaid weeks', () => { const r = lib.salary({ amount: 50000, period: 'year', hoursPerWeek: 40, daysPerWeek: 5, unpaidWeeks: 2 }); close(r.hour, 50000 / (50 * 40)); });
await t('salary monthly and tax', () => { const r = lib.salary({ amount: 3000, period: 'month', hoursPerWeek: 40, daysPerWeek: 5, unpaidWeeks: 0, taxPct: 20 }); close(r.year, 36000); close(r.net.year, 28800); });
await t('overtime', () => { const r = lib.overtime({ rate: 20, regularHours: 40, otHours: 6, otMult: 1.5, dtHours: 2, dtMult: 2 }); close(r.regular, 800); close(r.overtime, 180); close(r.double, 80); close(r.total, 1060); close(r.effective, 1060 / 48); });
await t('questions', () => { for (const type of ['mix', 'behavioral', 'situational', 'about', 'role', 'ask']) for (const role of ['general', 'tech', 'trades']) { const q = lib.pickQuestions(type, role, 8); assert.ok(q.length > 0); assert.equal(new Set(q).size, q.length); } assert.equal(lib.pickQuestions('behavioral', 'general', 5).length, 5); assert.equal(lib.pickQuestions('ask', 'general', 50).length, lib.iqCounts().ask); });
await t('cover letter', () => { const s = lib.coverLetter({ tone: 'formal', name: 'Sam Lee', email: 's@x.com', phone: '', address: '', date: '2026-12-15', manager: 'Ms. Patel', company: 'Acme', job: 'Cashier', years: '3 years', source: 'on LinkedIn', skills: 'cash handling, speed, teamwork', achievement: 'I balanced my till every day', why: '' }); assert.match(s, /Dear Ms\. Patel,/); assert.match(s, /Cashier position at Acme/); assert.match(s, /cash handling, speed and teamwork/); assert.match(s, /December 15, 2026/); assert.match(s, /Sincerely,\nSam Lee$/); });
await t('cover letter all tones', () => { for (const tone of ['formal', 'friendly', 'confident']) assert.ok(lib.coverLetter({ tone, name: 'A', company: 'B', job: 'C', skills: '', date: '' }).length > 200); });
await t('resignation', () => { const s = lib.resignation({ tone: 'warm', name: 'Sam', role: 'Cashier', company: 'Acme', manager: 'Ms. Patel', lastDay: '2027-01-02', notice: 'two weeks\u2019', reason: 'opportunity', help: true, date: '2026-12-15', thanks: 'the chance to lead' }); assert.match(s, /Dear Ms\. Patel,/); assert.match(s, /January 2, 2027/); assert.match(s, /another|accepted an opportunity/); assert.match(s, /handover/); });
await t('skills score', () => { const sc = lib.scoreSkills({ comm: [5, 5, 5, 5, 5], team: [1, 1, 0, 0, 0], prob: [] }); assert.equal(sc[0].pct, 100); close(sc[1].pct, 20); assert.equal(sc[2].pct, null); });
await t('resume blocks', () => { const b = lib.resumeBlocks({ name: 'A B', title: '', email: 'a@b.c', phone: '', location: '', link: '', summary: 'Hi', exp: [{ role: 'Dev', company: 'X', loc: '', start: '2020', end: 'Now', bullets: '- one\n* two\n\nthree' }], edu: [{ school: '', degree: '', start: '', end: '', notes: '' }], skills: 'a, b', extra: '' }); assert.equal(b.filter(x => x.t === 'bullet').length, 3); assert.ok(b.some(x => x.t === 'sec' && x.text === 'Skills')); assert.ok(!b.some(x => x.text === 'Education')); });
await t('resume pdf for all templates', async () => {
  const ex = { name: 'Jordan Reyes \u2014 \u201cPro\u201d \u2603', title: 'Support', email: 'j@x.com', phone: '1', location: 'Austin', link: 'x.com', summary: 'Lorem ipsum '.repeat(60), exp: Array.from({ length: 6 }, (_, i) => ({ role: 'Role ' + i, company: 'Company ' + i, loc: 'Austin', start: '2020', end: '2021', bullets: Array.from({ length: 6 }, (_, k) => 'Achievement number ' + k + ' with plenty of words to force wrapping across the line width of the page ' + 'word '.repeat(10)).join('\n') })), edu: [{ school: 'ACC', degree: 'AA', start: '2017', end: '2019', notes: 'Note' }], skills: 'a, b, c', extra: 'Spanish\nFirst aid' };
  const blocks = lib.resumeBlocks(ex);
  for (const tpl of ['classic', 'modern', 'compact']) for (const a4 of [false, true]) {
    const bytes = await lib.resumePdf(blocks, tpl, '#1d4e89', a4);
    const doc = await PDFLib.PDFDocument.load(bytes); assert.ok(doc.getPageCount() >= 1);
    if (tpl === 'classic' && !a4) { fs.writeFileSync(new URL('./out-resume.pdf', import.meta.url), bytes); console.log('  pages', doc.getPageCount()); }
  }
});
await t('text pdf', async () => { const b = await lib.textPdf('Hello\n\n' + 'word '.repeat(2000), { title: 'x' }); const d = await PDFLib.PDFDocument.load(b); assert.ok(d.getPageCount() > 2); });
console.log(n, 'tests passed');
