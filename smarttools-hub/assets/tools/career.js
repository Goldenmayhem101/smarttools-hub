/* SmartTools Hub - career tools: Resume Builder, Interview Question Generator, Cover Letter Builder, Salary Calculator,
   Overtime Calculator, Job Application Tracker, Career Skills Assessment, Resignation Letter Generator. */
(function () {
  'use strict';
  var ST = window.ST, h = ST.h, lib = ST.lib = ST.lib || {};
  function panel(title) { var p = h('div', { class: 'panel' }); if (title) p.appendChild(h('h3', { text: title })); for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.appendChild(arguments[i]); return p; }
  function two(l, r, c) { return h('div', { class: 'cols ' + (c || '') }, l, r); }
  function num(label, value, o) { o = o || {}; o.label = label; o.value = value; return ST.f.num(o); }
  function tiles() { var t = h('div', { class: 'tiles' }); for (var i = 0; i < arguments.length; i++) t.appendChild(arguments[i]); return t; }
  function bad(el, m) { ST.clear(el); el.appendChild(ST.msg('err', m)); }
  var ok = function () { for (var i = 0; i < arguments.length; i++) if (!isFinite(arguments[i])) return false; return true; };

  /* ====================== shared: plain text to PDF ====================== */
  function pdfSafe(font, str) {
    str = String(str).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/ /g, ' ').replace(/\t/g, '    ');
    try { font.encodeText(str); return str; } catch (e) { }
    return Array.prototype.map.call(str, function (c) { try { font.encodeText(c); return c; } catch (e) { return '?'; } }).join('');
  }
  function wrapLines(font, text, size, maxW) {
    var out = [];
    String(text).split('\n').forEach(function (para) {
      if (!para.trim()) { out.push(''); return; }
      var words = para.split(/\s+/), line = '';
      words.forEach(function (w) {
        var t = line ? line + ' ' + w : w;
        if (font.widthOfTextAtSize(t, size) <= maxW) line = t;
        else { if (line) out.push(line); while (font.widthOfTextAtSize(w, size) > maxW) { var k = w.length; while (k > 1 && font.widthOfTextAtSize(w.slice(0, k), size) > maxW) k--; out.push(w.slice(0, k)); w = w.slice(k); } line = w; }
      });
      out.push(line);
    });
    return out;
  }
  lib.textPdf = function (text, o) {
    o = o || {};
    var PL = PDFLib, size = o.size || 11, doc, page;
    return PL.PDFDocument.create().then(function (d) {
      doc = d; return doc.embedFont(PL.StandardFonts.Helvetica);
    }).then(function (font) {
      var W = o.a4 ? 595.28 : 612, H = o.a4 ? 841.89 : 792, M = 72, lh = size * 1.45, y;
      page = doc.addPage([W, H]); y = H - M;
      wrapLines(font, pdfSafe(font, text), size, W - 2 * M).forEach(function (l) {
        if (y < M) { page = doc.addPage([W, H]); y = H - M; }
        if (l) page.drawText(l, { x: M, y: y - size, size: size, font: font, color: PL.rgb(.1, .1, .1) });
        y -= lh;
      });
      doc.setTitle(o.title || 'Letter');
      return doc.save();
    });
  };
  function letterActions(ta, base) {
    return h('div', { class: 'actions', style: { marginTop: '12px' } },
      h('button', { class: 'btn primary', type: 'button', onclick: function () { ST.copy(ta.value, 'Letter copied'); } }, ST.icon('copy'), 'Copy'),
      h('button', { class: 'btn', type: 'button', onclick: function () { ST.download(ta.value, base + '.txt'); } }, ST.icon('file-text'), 'Download .txt'),
      h('button', { class: 'btn', type: 'button', onclick: function () {
        lib.textPdf(ta.value, { title: base }).then(function (b) { ST.download(new Blob([b], { type: 'application/pdf' }), base + '.pdf'); }, function (e) { ST.toast('Could not create the PDF: ' + e.message); });
      } }, ST.icon('file-down'), 'Download PDF'));
  }
  function fmtDate(v) { if (!v) return ''; var d = new Date(v + 'T00:00:00'); return isNaN(d) ? v : d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }); }

  /* ====================== RESUME BUILDER ====================== */
  var RESUME_EXAMPLE = {
    name: 'Jordan Reyes', title: 'Customer Support Specialist', email: 'jordan.reyes@example.com', phone: '(555) 010-2345', location: 'Austin, TX', link: 'linkedin.com/in/jordanreyes',
    summary: 'Friendly support specialist with 5 years of experience resolving customer issues quickly and clearly. Known for calm communication, careful documentation and turning frustrated customers into repeat buyers.',
    exp: [
      { role: 'Customer Support Specialist', company: 'BrightPath Software', loc: 'Austin, TX', start: '2022', end: 'Present', bullets: 'Resolve 40+ tickets a day with a 96% satisfaction score\nWrote 25 help articles that cut repeat questions by 18%\nTrained 6 new hires on the ticketing system and tone of voice' },
      { role: 'Retail Associate', company: 'Greenleaf Market', loc: 'Austin, TX', start: '2019', end: '2022', bullets: 'Served about 120 customers per shift at the register and help desk\nHandled cash and card totals with zero discrepancies over 18 months' }],
    edu: [{ school: 'Austin Community College', degree: 'Associate of Arts, Business', start: '2017', end: '2019', notes: '' }],
    skills: 'Zendesk, Live chat, Conflict resolution, Technical writing, Microsoft Excel, Spanish (conversational)', extra: ''
  };
  function blankResume() { return { name: '', title: '', email: '', phone: '', location: '', link: '', summary: '', exp: [{ role: '', company: '', loc: '', start: '', end: '', bullets: '' }], edu: [{ school: '', degree: '', start: '', end: '', notes: '' }], skills: '', extra: '' }; }
  // Turn the data into a neutral list of blocks used by both the HTML preview and the PDF.
  lib.resumeBlocks = function (d) {
    var b = [], contact = [d.email, d.phone, d.location, d.link].filter(Boolean).join('  |  ');
    b.push({ t: 'name', text: d.name || 'Your Name' });
    if (d.title) b.push({ t: 'title', text: d.title });
    if (contact) b.push({ t: 'contact', text: contact });
    if (d.summary.trim()) { b.push({ t: 'sec', text: 'Summary' }); b.push({ t: 'p', text: d.summary.trim() }); }
    var exp = d.exp.filter(function (e) { return e.role || e.company || e.bullets.trim(); });
    if (exp.length) {
      b.push({ t: 'sec', text: 'Experience' });
      exp.forEach(function (e) {
        b.push({ t: 'entry', left: [e.role, e.company].filter(Boolean).join(', '), right: [e.start, e.end].filter(Boolean).join(' - '), sub: e.loc });
        e.bullets.split('\n').map(function (x) { return x.trim().replace(/^[-*•]\s*/, ''); }).filter(Boolean).forEach(function (x) { b.push({ t: 'bullet', text: x }); });
      });
    }
    var edu = d.edu.filter(function (e) { return e.school || e.degree; });
    if (edu.length) {
      b.push({ t: 'sec', text: 'Education' });
      edu.forEach(function (e) { b.push({ t: 'entry', left: [e.degree, e.school].filter(Boolean).join(', '), right: [e.start, e.end].filter(Boolean).join(' - '), sub: '' }); if (e.notes.trim()) b.push({ t: 'p', text: e.notes.trim() }); });
    }
    var sk = d.skills.split(/[,\n]/).map(function (x) { return x.trim(); }).filter(Boolean);
    if (sk.length) { b.push({ t: 'sec', text: 'Skills' }); b.push({ t: 'p', text: sk.join('  •  ') }); }
    if (d.extra.trim()) { b.push({ t: 'sec', text: 'Additional information' }); d.extra.split('\n').map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (x) { b.push({ t: 'p', text: x }); }); }
    return b;
  };
  var TEMPLATES = {
    classic: { label: 'Classic', font: 'Times', css: "Georgia,'Times New Roman',serif", align: 'center', rule: true, secUpper: true },
    modern: { label: 'Modern', font: 'Helvetica', css: "'Helvetica Neue',Arial,sans-serif", align: 'left', rule: false, secUpper: true, bar: true },
    compact: { label: 'Compact', font: 'Helvetica', css: "'Helvetica Neue',Arial,sans-serif", align: 'left', rule: true, secUpper: false, small: true }
  };
  function hexRgb(hex) { var n = parseInt(hex.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
  lib.resumePdf = function (blocks, tplId, accent, a4) {
    var PL = PDFLib, T = TEMPLATES[tplId], doc, F;
    return PL.PDFDocument.create().then(function (d) {
      doc = d; var sans = T.font === 'Times';
      return Promise.all([doc.embedFont(sans ? PL.StandardFonts.TimesRoman : PL.StandardFonts.Helvetica), doc.embedFont(sans ? PL.StandardFonts.TimesRomanBold : PL.StandardFonts.HelveticaBold), doc.embedFont(sans ? PL.StandardFonts.TimesRomanItalic : PL.StandardFonts.HelveticaOblique)]);
    }).then(function (fonts) {
      F = { r: fonts[0], b: fonts[1], i: fonts[2] };
      var W = a4 ? 595.28 : 612, H = a4 ? 841.89 : 792, M = T.small ? 40 : 50, body = T.small ? 9.5 : 10.5, col = PL.rgb.apply(null, hexRgb(accent)), ink = PL.rgb(.1, .1, .12), gray = PL.rgb(.4, .42, .46);
      var page = doc.addPage([W, H]), y = H - M, maxW = W - 2 * M;
      function need(hgt) { if (y - hgt < M) { page = doc.addPage([W, H]); y = H - M; } }
      function draw(txt, x, size, font, color) { page.drawText(pdfSafe(font, txt), { x: x, y: y - size, size: size, font: font, color: color }); }
      if (T.bar) page.drawRectangle({ x: 0, y: H - 14, width: W, height: 14, color: col });
      blocks.forEach(function (bk) {
        var s;
        if (bk.t === 'name') { s = T.small ? 20 : 24; need(s + 6); var tw = F.b.widthOfTextAtSize(pdfSafe(F.b, bk.text), s); draw(bk.text, T.align === 'center' ? (W - tw) / 2 : M, s, F.b, T.bar ? col : ink); y -= s + 4; }
        else if (bk.t === 'title') { s = body + 2; need(s + 4); var w2 = F.r.widthOfTextAtSize(pdfSafe(F.r, bk.text), s); draw(bk.text, T.align === 'center' ? (W - w2) / 2 : M, s, F.r, gray); y -= s + 4; }
        else if (bk.t === 'contact') { s = body - 1; wrapLines(F.r, pdfSafe(F.r, bk.text), s, maxW).forEach(function (l) { need(s + 3); var w3 = F.r.widthOfTextAtSize(l, s); draw(l, T.align === 'center' ? (W - w3) / 2 : M, s, F.r, gray); y -= s + 3; }); y -= 6; }
        else if (bk.t === 'sec') {
          need(30); y -= 8; s = body + 0.5; var label = T.secUpper ? bk.text.toUpperCase() : bk.text; draw(label, M, s, F.b, col); y -= s + 3;
          if (T.rule) page.drawLine({ start: { x: M, y: y }, end: { x: W - M, y: y }, thickness: 0.8, color: col }); y -= 6;
        }
        else if (bk.t === 'entry') {
          s = body; need(s * 2);
          var right = pdfSafe(F.r, bk.right), rw = right ? F.r.widthOfTextAtSize(right, s) : 0, leftLines = wrapLines(F.b, pdfSafe(F.b, bk.left), s, maxW - rw - 12);
          leftLines.forEach(function (l, i) { need(s + 3); draw(l, M, s, F.b, ink); if (i === 0 && right) draw(right, W - M - rw, s, F.r, gray); y -= s + 3; });
          if (bk.sub) { need(s + 3); draw(bk.sub, M, s - 0.5, F.i, gray); y -= s + 3; }
        }
        else if (bk.t === 'bullet') {
          s = body; var lines = wrapLines(F.r, pdfSafe(F.r, bk.text), s, maxW - 14);
          lines.forEach(function (l, i) { need(s + 3); if (i === 0) draw('•', M + 3, s, F.r, ink); draw(l, M + 14, s, F.r, ink); y -= s + 2.6; });
        }
        else { s = body; wrapLines(F.r, pdfSafe(F.r, bk.text), s, maxW).forEach(function (l) { need(s + 3); draw(l, M, s, F.r, ink); y -= s + 3; }); y -= 2; }
      });
      doc.setTitle('Resume'); doc.setCreator('SmartTools Hub');
      return doc.save();
    });
  };
  function resumeHtml(blocks, tplId, accent) {
    var T = TEMPLATES[tplId], wrap = h('div', { class: 'resume', style: { fontFamily: T.css, background: '#fff', color: '#1a1a1f', padding: (T.small ? '28px 30px' : '36px 40px'), fontSize: T.small ? '12px' : '13px', lineHeight: 1.4, textAlign: T.align === 'center' ? 'center' : 'left', borderTop: T.bar ? '14px solid ' + accent : 'none', width: '100%', maxWidth: '640px', minHeight: '700px', boxShadow: 'var(--shadow)', borderRadius: '6px', margin: '0 auto' } });
    var secBox = null;
    blocks.forEach(function (bk) {
      var el;
      if (bk.t === 'name') el = h('div', { text: bk.text, style: { fontSize: T.small ? '25px' : '30px', fontWeight: 700, color: T.bar ? accent : '#1a1a1f', lineHeight: 1.1 } });
      else if (bk.t === 'title') el = h('div', { text: bk.text, style: { color: '#666a73', fontSize: '15px', marginTop: '2px' } });
      else if (bk.t === 'contact') el = h('div', { text: bk.text, style: { color: '#666a73', fontSize: '11.5px', margin: '6px 0 10px' } });
      else if (bk.t === 'sec') el = h('div', { text: T.secUpper ? bk.text.toUpperCase() : bk.text, style: { fontWeight: 700, color: accent, marginTop: '14px', paddingBottom: '3px', borderBottom: T.rule ? '1.5px solid ' + accent : 'none', fontSize: '13px', letterSpacing: T.secUpper ? '.05em' : 0, textAlign: 'left' } });
      else if (bk.t === 'entry') el = h('div', { style: { marginTop: '8px', textAlign: 'left' } }, h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '10px', fontWeight: 700 } }, h('span', { text: bk.left }), h('span', { text: bk.right, style: { fontWeight: 400, color: '#666a73', whiteSpace: 'nowrap' } })), bk.sub ? h('div', { text: bk.sub, style: { fontStyle: 'italic', color: '#666a73' } }) : null);
      else if (bk.t === 'bullet') el = h('div', { style: { display: 'flex', gap: '8px', textAlign: 'left', marginTop: '2px' } }, h('span', { text: '•' }), h('span', { text: bk.text }));
      else el = h('div', { text: bk.text, style: { marginTop: '4px', textAlign: 'left' } });
      wrap.appendChild(el);
    });
    return wrap;
  }
  ST.register('resume-builder', function (root) {
    var d = ST.load('st:resume2', null) || blankResume(), tpl = ST.load('st:resumeTpl', { id: 'classic', accent: '#1d4e89', a4: false });
    function tf(label, key, o) { o = o || {}; var f = ST.f.text({ label: label, value: d[key], placeholder: o.ph, type: o.type, oninput: function () { d[key] = f.val(); upd(); } }); return f.el; }
    function ta(label, key, rows, hint) { var f = ST.f.area({ label: label, value: d[key], rows: rows, hint: hint, oninput: function () { d[key] = f.val(); upd(); } }); return f.el; }
    var expBox = h('div'), eduBox = h('div'), prev = h('div'), form = h('div');
    function entries(box, arr, fields, blank, nameKey) {
      ST.clear(box);
      arr.forEach(function (e, i) {
        var grid = h('div', { class: 'grid2' });
        fields.forEach(function (f) {
          var c = f.area ? ST.f.area({ label: f.label, value: e[f.k], rows: 4, hint: f.hint, oninput: function () { e[f.k] = c.val(); upd(); } }) : ST.f.text({ label: f.label, value: e[f.k], oninput: function () { e[f.k] = c.val(); upd(); } });
          if (f.area) { grid.appendChild(h('div', { style: { gridColumn: '1/-1' } }, c.el)); } else grid.appendChild(c.el);
        });
        box.appendChild(h('div', { style: { border: '1px solid var(--line)', borderRadius: '14px', padding: '14px', marginBottom: '12px' } }, grid,
          h('div', { class: 'actions' }, arr.length > 1 ? h('button', { class: 'btn sm danger', type: 'button', onclick: function () { arr.splice(i, 1); entries(box, arr, fields, blank); upd(); } }, ST.icon('trash-2'), 'Remove') : null,
            i > 0 ? h('button', { class: 'btn sm', type: 'button', onclick: function () { var t = arr[i]; arr[i] = arr[i - 1]; arr[i - 1] = t; entries(box, arr, fields, blank); upd(); } }, ST.icon('arrow-up'), 'Move up') : null)));
      });
      box.appendChild(h('button', { class: 'btn sm', type: 'button', onclick: function () { arr.push(JSON.parse(JSON.stringify(blank))); entries(box, arr, fields, blank); upd(); } }, ST.icon('plus'), 'Add another'));
    }
    var EXPF = [{ k: 'role', label: 'Job title' }, { k: 'company', label: 'Employer' }, { k: 'loc', label: 'Location' }, { k: 'start', label: 'Start (e.g. 2021)' }, { k: 'end', label: 'End (or Present)' }, { k: 'bullets', label: 'What you did (one achievement per line)', area: true, hint: 'Start with an action word and add numbers where you can.' }];
    var EDUF = [{ k: 'degree', label: 'Qualification' }, { k: 'school', label: 'School' }, { k: 'start', label: 'Start' }, { k: 'end', label: 'End' }, { k: 'notes', label: 'Notes (optional)', area: true }];
    function build() {
      ST.clear(form);
      form.appendChild(panel('Your details', h('div', { class: 'grid2' }, tf('Full name', 'name'), tf('Job title', 'title'), tf('Email', 'email', { type: 'email' }), tf('Phone', 'phone', { type: 'tel' }), tf('Location', 'location'), tf('Website or LinkedIn', 'link'))));
      form.appendChild(panel('Summary', ta('A short introduction (2-3 sentences)', 'summary', 4)));
      entries(expBox, d.exp, EXPF, blankResume().exp[0]); form.appendChild(panel('Experience', expBox));
      entries(eduBox, d.edu, EDUF, blankResume().edu[0]); form.appendChild(panel('Education', eduBox));
      form.appendChild(panel('Skills', ta('Skills (separate with commas)', 'skills', 3), ta('Anything else (certifications, languages, volunteering)', 'extra', 3, 'One item per line.')));
    }
    var tseg = ST.seg({ options: Object.keys(TEMPLATES).map(function (k) { return [k, TEMPLATES[k].label]; }), value: tpl.id, onchange: function (v) { tpl.id = v; upd(); } });
    var acc = ST.f.color({ label: 'Accent color', value: tpl.accent, oninput: function () { tpl.accent = acc.val(); upd(); } });
    var a4 = ST.f.select({ label: 'Paper size', options: [['letter', 'US Letter'], ['a4', 'A4']], value: tpl.a4 ? 'a4' : 'letter', oninput: function () { tpl.a4 = a4.val() === 'a4'; upd(); } });
    var pdfMsg = h('div');
    var side = h('div', null, panel('Template', h('div', { class: 'field' }, h('span', { class: 'lbl', text: 'Style' }), tseg.el), h('div', { class: 'grid2 keep' }, acc.el, a4.el),
      h('div', { class: 'actions' }, h('button', { class: 'btn primary', type: 'button', onclick: makePdf }, ST.icon('file-down'), 'Download PDF'),
        h('button', { class: 'btn', type: 'button', onclick: function () { d = JSON.parse(JSON.stringify(RESUME_EXAMPLE)); build(); upd(); } }, 'Fill with example'),
        h('button', { class: 'btn danger', type: 'button', onclick: function () { if (confirm('Clear everything you have entered?')) { d = blankResume(); build(); upd(); } } }, 'Clear all')), pdfMsg,
      h('p', { class: 'hint', style: { marginTop: '10px' }, text: 'The PDF has real selectable text, so employers’ systems can read it. Your resume is saved in this browser only. Characters outside basic Latin may be replaced with ?.' })),
      h('div', { style: { marginTop: '16px' } }, prev));
    function upd() {
      ST.save('st:resume2', d); ST.save('st:resumeTpl', tpl);
      ST.clear(prev); prev.appendChild(resumeHtml(lib.resumeBlocks(d), tpl.id, tpl.accent));
    }
    function makePdf() {
      ST.clear(pdfMsg);
      lib.resumePdf(lib.resumeBlocks(d), tpl.id, tpl.accent, tpl.a4).then(function (bytes) {
        ST.download(new Blob([bytes], { type: 'application/pdf' }), (d.name ? d.name.replace(/[^\w]+/g, '-').toLowerCase() : 'resume') + '-resume.pdf'); pdfMsg.appendChild(ST.msg('ok', 'Your PDF was created (' + ST.bytes(bytes.length) + ').'));
      }, function (e) { pdfMsg.appendChild(ST.msg('err', 'Could not create the PDF: ' + e.message)); });
    }
    root.appendChild(two(form, side, ''));
    build(); upd();
  });

  /* ====================== INTERVIEW QUESTIONS ====================== */
  var IQ = {
    behavioral: ['Tell me about a time you faced a difficult challenge at work. How did you handle it?', 'Describe a situation where you disagreed with a coworker. What happened?', 'Give an example of a goal you set and how you reached it.', 'Tell me about a mistake you made and what you learned from it.', 'Describe a time you had to learn something new quickly.', 'Tell me about a time you went above and beyond for a customer or colleague.', 'Describe a time you had to manage several priorities at once.', 'Tell me about a time you received critical feedback. How did you respond?', 'Give an example of when you showed leadership, even without a title.', 'Describe a time you had to work with someone who was hard to get along with.', 'Tell me about a time a plan changed at the last minute. What did you do?', 'Describe a time you helped a team meet a tight deadline.', 'Tell me about something you improved at work without being asked.', 'Describe a time you had to explain something complicated to someone.'],
    situational: ['What would you do if you were given two urgent tasks with the same deadline?', 'How would you handle a customer who is upset about something that is not your fault?', 'What would you do if you noticed a coworker cutting corners?', 'Imagine you disagree with your manager’s decision. What do you do?', 'What would you do on your first day if no one gave you any direction?', 'How would you handle being asked to do something you have never done before?', 'What would you do if you realized you would miss a deadline?', 'How would you handle a team member who is not pulling their weight?'],
    about: ['Tell me about yourself.', 'Why are you interested in this role?', 'Why do you want to work for our company?', 'What are your greatest strengths?', 'What is a weakness you are working on?', 'Where do you see yourself in five years?', 'Why are you leaving your current job?', 'What motivates you to do your best work?', 'What are you looking for in your next role?', 'What would your last manager say about you?', 'What is your preferred way of working: alone or in a team?', 'What can you bring to this team that others might not?'],
    ask: ['What does a typical day or week look like in this role?', 'What would success look like in the first 90 days?', 'How would you describe the team culture?', 'What are the biggest challenges the team is facing right now?', 'How is performance measured and reviewed?', 'What opportunities are there for training and growth?', 'Who would I work with most closely?', 'What are the next steps in the hiring process?']
  };
  var IQ_ROLE = {
    general: [],
    customer: ['How do you stay patient when a customer is frustrated?', 'Describe a time you turned an unhappy customer into a happy one.', 'How do you handle a request you cannot fulfill?', 'What does great customer service mean to you?', 'How would you handle several customers waiting at the same time?', 'How do you stay accurate when you are answering the same question all day?', 'What would you do if a customer asked for a refund outside the policy?', 'How do you handle feedback from a customer that is hard to hear?'],
    retail: ['How would you deal with a shoplifter or suspicious behavior?', 'Tell me about a busy shift you handled well.', 'How do you make sure your till balances at the end of the day?', 'How would you help a customer who cannot find what they want?', 'Are you comfortable working evenings, weekends and holidays?', 'How do you keep a display or kitchen area clean and organized when it is busy?', 'How would you handle an order that came out wrong?', 'What do you do when you are given a task you think is below your skills?'],
    office: ['How do you organize your day when requests keep coming in?', 'Which software do you use most, and how comfortable are you with spreadsheets?', 'How do you handle confidential information?', 'Describe how you keep records accurate and up to date.', 'How would you handle a very long to-do list on a Monday morning?', 'Tell me about a process you made more efficient.', 'How do you communicate with people who are very busy?', 'What would you do if you found an error in a report that was already sent?'],
    sales: ['Walk me through how you would approach a new prospect.', 'Tell me about the biggest sale you closed.', 'How do you handle rejection?', 'How do you build a pipeline when you start with nothing?', 'How do you handle a customer who says your price is too high?', 'How do you follow up without being pushy?', 'What targets did you have, and how did you perform against them?', 'How do you research a customer before a call?'],
    tech: ['Walk me through a project you are proud of and your part in it.', 'How do you approach debugging a problem you have never seen?', 'How do you keep your technical skills current?', 'Describe how you explain a technical issue to a non-technical person.', 'How do you decide what to test and when?', 'Tell me about a time you disagreed on a technical decision.', 'How do you manage your time when a project’s requirements change?', 'How do you review someone else’s work or code constructively?'],
    health: ['How do you handle stress in a high-pressure care setting?', 'How do you protect patient or client privacy?', 'Describe a time you communicated difficult news with compassion.', 'How do you prioritize when several people need help at once?', 'How do you work with a team across different roles and shifts?', 'What would you do if you saw a safety procedure not being followed?', 'How do you stay calm in an emergency?', 'Why do you want to work in care?'],
    manager: ['How would you describe your management style?', 'Tell me about a time you had to give someone difficult feedback.', 'How do you motivate a team during a stressful period?', 'How do you handle an underperforming employee?', 'How do you delegate and make sure the work gets done?', 'Describe how you set goals for your team.', 'Tell me about a decision you made that was unpopular.', 'How do you handle conflict between two team members?'],
    education: ['How do you plan a lesson or session for people with different levels?', 'How do you keep learners engaged?', 'How do you handle disruptive behavior?', 'How do you measure whether learning is happening?', 'How do you communicate with parents or guardians?', 'How do you support a learner who is falling behind?', 'What technology do you use in teaching?', 'Why did you choose education?'],
    trades: ['How do you make sure you follow safety rules on every job?', 'Tell me about a job that did not go to plan and how you fixed it.', 'How do you read and use plans, drawings or instructions?', 'How do you manage your time on a job with a tight deadline?', 'Which tools and equipment are you certified or experienced to use?', 'How do you handle a coworker who is not following safety procedures?', 'How do you check the quality of your own work?', 'Are you comfortable with physical work and long shifts?']
  };
  var IQ_TIPS = { behavioral: 'Use the STAR method: Situation, Task, Action, Result. Keep it to about two minutes and end with a clear result.', situational: 'Explain your thinking step by step. Say what you would do first, why, and how you would check it worked.', about: 'Keep it relevant to the job. Link your experience and strengths to what the employer needs.', ask: 'Asking good questions shows interest. Pick two or three and write them down in advance.', role: 'Back your answer with a real example from past work. Mention the result and what you learned.' };
  lib.pickQuestions = function (type, role, count, rnd) {
    rnd = rnd || Math.random;
    var pool = type === 'role' ? (IQ_ROLE[role] || []).concat(role === 'general' ? IQ.about : []) : type === 'mix' ? IQ.behavioral.concat(IQ.situational, IQ.about, IQ_ROLE[role] || []) : IQ[type].slice();
    var out = [], tmp = pool.slice();
    while (out.length < count && tmp.length) out.push(tmp.splice(Math.floor(rnd() * tmp.length), 1)[0]);
    return out;
  };
  lib.iqCounts = function () { return { behavioral: IQ.behavioral.length, situational: IQ.situational.length, about: IQ.about.length, ask: IQ.ask.length }; };
  ST.register('interview-questions', function (root) {
    var role = ST.f.select({ label: 'Job area', options: [['general', 'General (any job)'], ['customer', 'Customer service'], ['retail', 'Retail and hospitality'], ['office', 'Office and admin'], ['sales', 'Sales'], ['tech', 'Software and IT'], ['health', 'Healthcare and care work'], ['manager', 'Management'], ['education', 'Education and training'], ['trades', 'Trades and warehouse']], oninput: gen });
    var type = ST.f.select({ label: 'Question type', options: [['mix', 'A mix of everything'], ['behavioral', 'Behavioral ("Tell me about a time...")'], ['situational', 'Situational ("What would you do if...")'], ['about', 'About you and your goals'], ['role', 'Role-specific'], ['ask', 'Questions to ask the interviewer']], oninput: gen });
    var count = ST.f.select({ label: 'How many', options: [[5, '5 questions'], [8, '8 questions'], [10, '10 questions']], value: 8, oninput: gen });
    var out = h('div'), cur = [];
    root.appendChild(two(panel('Choose', role.el, type.el, count.el, h('div', { class: 'actions' }, h('button', { class: 'btn primary', type: 'button', onclick: gen }, ST.icon('shuffle'), 'New questions'), h('button', { class: 'btn', type: 'button', onclick: function () { ST.copy(cur.map(function (q, i) { return (i + 1) + '. ' + q; }).join('\n'), 'Questions copied'); } }, ST.icon('copy'), 'Copy list')),
      h('p', { class: 'note', text: 'Questions come from a curated list written for common jobs. Practice your answers out loud, using real examples from your own experience.' })), panel('Your practice questions', out), 'b'));
    function gen() {
      ST.clear(out); cur = lib.pickQuestions(type.val(), role.val(), +count.val());
      if (!cur.length) { out.appendChild(ST.msg('err', 'No questions for that mix. Try another type.')); return; }
      var tip = IQ_TIPS[type.val() === 'mix' ? 'behavioral' : type.val()];
      cur.forEach(function (q, i) { out.appendChild(h('div', { style: { display: 'flex', gap: '12px', padding: '12px 0', borderBottom: '1px solid var(--line)' } }, h('b', { text: String(i + 1), style: { width: '28px', height: '28px', borderRadius: '50%', background: 'color-mix(in srgb,var(--accent) 14%,var(--card))', color: 'var(--accent)', display: 'grid', placeItems: 'center', flex: 'none', fontSize: '.85rem' } }), h('span', { text: q, style: { fontWeight: 600 } }))); });
      out.appendChild(h('div', { class: 'note', style: { marginTop: '14px' }, html: '<b>How to answer:</b> ' + ST.esc(tip) }));
    }
    gen();
  });

  /* ====================== COVER LETTER ====================== */
  lib.coverLetter = function (v) {
    var tone = v.tone, hello = v.manager ? 'Dear ' + v.manager + ',' : 'Dear Hiring Manager,';
    var skills = v.skills.split(/[,\n]/).map(function (s) { return s.trim(); }).filter(Boolean), sk = skills.length > 1 ? skills.slice(0, -1).join(', ') + ' and ' + skills[skills.length - 1] : (skills[0] || 'the skills this role needs');
    var open = { formal: 'I am writing to apply for the ' + v.job + ' position at ' + v.company + (v.source ? ', which I found ' + v.source : '') + '. With ' + (v.years ? v.years + ' of experience' : 'my background') + ', I believe I can make a strong contribution to your team.',
      friendly: 'I was excited to see the ' + v.job + ' opening at ' + v.company + (v.source ? ' on ' + v.source.replace(/^(on|through|via)\s+/i, '') : '') + ', and I would love to be considered. ' + (v.years ? 'I bring ' + v.years + ' of experience' : 'I bring a strong work ethic') + ' and a real enthusiasm for this kind of work.',
      confident: 'I am the ' + v.job + ' ' + v.company + ' is looking for. ' + (v.years ? 'With ' + v.years + ' of experience' : 'With my background') + ' and a record of delivering results, I am ready to contribute from day one.' }[tone];
    var mid = 'My strengths include ' + sk + '. ' + (v.achievement ? v.achievement.replace(/\s*$/, '').replace(/([^.!?])$/, '$1.') + ' ' : '') + 'I take pride in doing careful work, communicating clearly and following through on commitments.';
    var why = v.why ? v.why.replace(/([^.!?])$/, '$1.') : 'I am drawn to ' + v.company + ' because of its reputation and the chance to grow in this role.';
    var close = { formal: 'I would welcome the opportunity to discuss how my experience fits your needs. Thank you for your time and consideration.', friendly: 'I would love the chance to chat about how I can help the team. Thank you so much for your time!', confident: 'I would welcome a conversation about the results I can deliver for ' + v.company + '. Thank you for your time.' }[tone];
    var signoff = { formal: 'Sincerely,', friendly: 'Best regards,', confident: 'Kind regards,' }[tone];
    var head = [v.name, v.email, v.phone, v.address].filter(Boolean).join('\n');
    return [head, '', fmtDate(v.date), '', hello, '', open, '', mid, '', why, '', close, '', signoff, v.name || 'Your Name'].join('\n').replace(/^\n+/, '');
  };
  ST.register('cover-letter-builder', function (root) {
    var f = {}, saved = ST.load('st:cover', {});
    function t(k, label, o) { o = o || {}; var c = ST.f.text({ label: label, value: saved[k] || o.v || '', placeholder: o.ph, type: o.type, oninput: gen }); f[k] = c; return c.el; }
    var today = new Date().toISOString().slice(0, 10);
    var tone = ST.f.select({ label: 'Tone', options: [['formal', 'Formal'], ['friendly', 'Friendly'], ['confident', 'Confident']], value: saved.tone || 'formal', oninput: gen });
    var skills = ST.f.area({ label: 'Your top skills (separate with commas)', value: saved.skills || '', rows: 2, placeholder: 'customer service, scheduling, Microsoft Excel', oninput: gen });
    var ach = ST.f.area({ label: 'One achievement (optional)', value: saved.achievement || '', rows: 2, placeholder: 'In my last role I reduced order errors by 30% in six months.', oninput: gen });
    var why = ST.f.area({ label: 'Why this company? (optional)', value: saved.why || '', rows: 2, placeholder: 'I admire how you support local businesses.', oninput: gen });
    var date = ST.f.date({ label: 'Date', value: saved.date || today, oninput: gen });
    var out = ST.f.area({ label: 'Your letter (you can edit it)', rows: 22, spellcheck: true });
    root.appendChild(two(panel('Your details', h('div', { class: 'grid2' }, t('name', 'Your name'), t('email', 'Email', { type: 'email' }), t('phone', 'Phone'), t('address', 'City or address (optional)')), date.el, h('div', { class: 'grid2' }, t('manager', 'Hiring manager (optional)', { ph: 'Ms. Patel' }), t('company', 'Company'), t('job', 'Job title'), t('years', 'Experience (optional)', { ph: '4 years' })), t('source', 'Where you found the job (optional)', { ph: 'on LinkedIn' }), skills.el, ach.el, why.el, tone.el,
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: gen }, ST.icon('refresh-cw'), 'Rewrite from my details'))),
      panel('Your cover letter', out.el, letterActions(out.input, 'cover-letter'), h('p', { class: 'note', text: 'Edit the letter so it sounds like you and mentions details from the job posting. Editing the boxes on the left will rewrite the text.' })), 'a'));
    function gen() {
      var v = { tone: tone.val(), skills: skills.val(), achievement: ach.val().trim(), why: why.val().trim(), date: date.val() };
      Object.keys(f).forEach(function (k) { v[k] = f[k].val().trim(); });
      ST.save('st:cover', v);
      v.job = v.job || '[job title]'; v.company = v.company || '[company]';
      out.input.value = lib.coverLetter(v);
    }
    gen();
  });

  /* ====================== RESIGNATION LETTER ====================== */
  lib.resignation = function (v) {
    var tone = v.tone, hello = 'Dear ' + (v.manager || 'Manager') + ',';
    var notice = v.lastDay ? 'My last day of work will be ' + fmtDate(v.lastDay) + (v.notice ? ', which gives ' + v.notice + ' notice' : '') + '.' : 'I am happy to work out my notice period' + (v.notice ? ' of ' + v.notice : '') + '.';
    var open = { formal: 'Please accept this letter as formal notice of my resignation from my position as ' + v.role + ' at ' + v.company + '.', warm: 'I am writing to let you know that I have decided to resign from my role as ' + v.role + ' at ' + v.company + '.', brief: 'I am resigning from my position as ' + v.role + ' at ' + v.company + '.' }[tone];
    var reason = { none: '', opportunity: ' I have accepted an opportunity that fits the next step in my career.', personal: ' This decision is for personal reasons.', relocation: ' I am relocating and will not be able to continue in the role.', study: ' I will be returning to full-time study.' }[v.reason] || '';
    var thanks = { formal: 'Thank you for the opportunities I have had during my time here.', warm: 'I am truly grateful for the support, trust and experiences I have had here' + (v.thanks ? ', especially ' + v.thanks.replace(/[.!]+$/, '') : '') + '.', brief: 'Thank you for the opportunity.' }[tone];
    var help = v.help ? 'I will do everything I can to make the handover smooth, including finishing open work and training a colleague.' : '';
    var close = { formal: 'I wish the company continued success.', warm: 'I wish you and the whole team all the best and hope our paths cross again.', brief: 'I wish you all the best.' }[tone];
    var parts = [v.name, v.address, '', fmtDate(v.date), '', hello, '', open + reason, notice, '', thanks + (help ? ' ' + help : ''), '', close, '', 'Sincerely,', v.name || 'Your Name'];
    return parts.join('\n').replace(/^\n+/, '').replace(/\n{3,}/g, '\n\n');
  };
  ST.register('resignation-letter', function (root) {
    var f = {}, saved = ST.load('st:resign', {});
    function t(k, label, o) { o = o || {}; var c = ST.f.text({ label: label, value: saved[k] || '', placeholder: o.ph, oninput: gen }); f[k] = c; return c.el; }
    var today = new Date().toISOString().slice(0, 10), last = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);
    var date = ST.f.date({ label: 'Letter date', value: saved.date || today, oninput: gen }), lastDay = ST.f.date({ label: 'Last working day', value: saved.lastDay || last, oninput: gen });
    var tone = ST.f.select({ label: 'Tone', options: [['formal', 'Formal'], ['warm', 'Warm and appreciative'], ['brief', 'Short and direct']], value: saved.tone || 'formal', oninput: gen });
    var reason = ST.f.select({ label: 'Reason to mention', options: [['none', 'Do not give a reason'], ['opportunity', 'Another opportunity'], ['personal', 'Personal reasons'], ['relocation', 'Relocating'], ['study', 'Returning to study']], value: saved.reason || 'none', oninput: gen });
    var help = ST.f.check({ label: 'Offer to help with the handover', checked: saved.help !== false, oninput: gen });
    var out = ST.f.area({ label: 'Your letter (you can edit it)', rows: 18 });
    root.appendChild(two(panel('Your details', h('div', { class: 'grid2' }, t('name', 'Your name'), t('role', 'Your job title'), t('manager', 'Manager’s name'), t('company', 'Company')), t('address', 'Your city or address (optional)'), h('div', { class: 'grid2' }, date.el, lastDay.el), t('notice', 'Notice you are giving (optional)', { ph: 'two weeks’' }), t('thanks', 'Something you are thankful for (optional, warm tone)', { ph: 'the chance to lead the weekend team' }), h('div', { class: 'grid2' }, tone.el, reason.el), help.el),
      panel('Your resignation letter', out.el, letterActions(out.input, 'resignation-letter'), h('p', { class: 'note', text: 'Check your contract for the required notice period and follow your employer’s process. Keep a copy for your records. Editing the boxes on the left will rewrite the text.' })), 'a'));
    function gen() {
      var v = { tone: tone.val(), reason: reason.val(), help: help.val(), date: date.val(), lastDay: lastDay.val() };
      Object.keys(f).forEach(function (k) { v[k] = f[k].val().trim(); });
      ST.save('st:resign', v);
      v.role = v.role || '[your job title]'; v.company = v.company || '[company]';
      out.input.value = lib.resignation(v);
    }
    gen();
  });

  /* ====================== SALARY CALCULATOR ====================== */
  lib.salary = function (o) {
    var wpy = Math.max(1, 52 - (o.unpaidWeeks || 0)), annual;
    switch (o.period) {
      case 'hour': annual = o.amount * o.hoursPerWeek * wpy; break;
      case 'day': annual = o.amount * o.daysPerWeek * wpy; break;
      case 'week': annual = o.amount * wpy; break;
      case 'biweek': annual = o.amount * wpy / 2; break;
      case 'month': annual = o.amount * 12; break;
      default: annual = o.amount;
    }
    var res = { year: annual, month: annual / 12, biweek: annual / (wpy / 2), week: annual / wpy, day: annual / (wpy * o.daysPerWeek), hour: annual / (wpy * o.hoursPerWeek) };
    if (o.taxPct != null) { res.net = {}; Object.keys(res).forEach(function (k) { if (k !== 'net') res.net[k] = res[k] * (1 - o.taxPct / 100); }); }
    return res;
  };
  ST.register('salary-calculator', function (root) {
    var amt = num('Pay amount', 25, { prefix: '$', min: 0, oninput: upd }), per = ST.f.select({ label: 'Per', options: [['hour', 'Hour'], ['day', 'Day'], ['week', 'Week'], ['biweek', 'Two weeks'], ['month', 'Month'], ['year', 'Year']], value: 'hour', oninput: upd });
    var hpw = num('Hours per week', 40, { min: 0.5, max: 168, step: 0.5, oninput: upd }), dpw = num('Days per week', 5, { min: 1, max: 7, step: 0.5, oninput: upd }), unpaid = num('Unpaid weeks off per year', 0, { min: 0, max: 51, step: 1, oninput: upd, hint: 'Leave at 0 if your leave is paid.' });
    var tax = num('Tax and deductions (optional)', '', { suffix: '%', min: 0, max: 80, step: 0.5, oninput: upd, hint: 'Enter your own rough percentage to see take-home pay.' });
    var out = h('div'), cp = ST.currencyPicker(upd);
    root.appendChild(two(panel('Your pay', cp, h('div', { class: 'grid2 keep' }, amt.el, per.el), h('div', { class: 'grid2 keep' }, hpw.el, dpw.el), unpaid.el, tax.el, h('p', { class: 'note', text: 'A year is treated as 52 weeks minus any unpaid weeks, and a month as one twelfth of a year.' })), panel('Pay in every period', out), 'b'));
    function upd() {
      ST.clear(out); var A = amt.val(), H = hpw.val(), D = dpw.val(), U = unpaid.val() || 0, T = tax.val();
      if (!ok(A, H, D) || A < 0 || H <= 0 || D <= 0) return bad(out, 'Enter a pay amount of 0 or more, with hours and days per week above 0.');
      var r = lib.salary({ amount: A, period: per.val(), hoursPerWeek: H, daysPerWeek: D, unpaidWeeks: U, taxPct: isFinite(T) && T > 0 ? T : null });
      out.appendChild(tiles(ST.stat('Yearly', ST.money(r.year, 0), true), ST.stat('Monthly', ST.money(r.month)), ST.stat('Hourly', ST.money(r.hour))));
      var rows = [['Hour', 'hour'], ['Day', 'day'], ['Week', 'week'], ['Two weeks', 'biweek'], ['Month', 'month'], ['Year', 'year']];
      var t = h('table', { class: 'tbl' }, h('thead', null, h('tr', null, h('th', { text: 'Period' }), h('th', { text: 'Gross' }), r.net ? h('th', { text: 'After ' + T + '%' }) : null)), h('tbody', null, rows.map(function (x) { return h('tr', null, h('td', { text: x[0] }), h('td', { text: ST.money(r[x[1]]) }), r.net ? h('td', { text: ST.money(r.net[x[1]]) }) : null); })));
      out.appendChild(h('div', { class: 'scroll' }, t));
    }
    upd();
  });

  /* ====================== OVERTIME ====================== */
  lib.overtime = function (o) {
    var total = o.regularHours + o.otHours + (o.dtHours || 0), reg = o.rate * o.regularHours, ot = o.rate * o.otMult * o.otHours, dt = o.rate * (o.dtMult || 2) * (o.dtHours || 0);
    var sum = reg + ot + dt;
    return { regular: reg, overtime: ot, double: dt, total: sum, hours: total, effective: total ? sum / total : 0 };
  };
  ST.register('overtime-calculator', function (root) {
    var rate = num('Hourly rate', 20, { prefix: '$', min: 0, oninput: upd }), reg = num('Regular hours', 40, { min: 0, step: 0.25, oninput: upd }), ot = num('Overtime hours', 6, { min: 0, step: 0.25, oninput: upd });
    var om = num('Overtime multiplier', 1.5, { suffix: '×', min: 1, step: 0.05, oninput: upd, hint: 'Time and a half = 1.5. Check your contract or local law.' });
    var dt = num('Double-time hours (optional)', 0, { min: 0, step: 0.25, oninput: upd }), dm = num('Double-time multiplier', 2, { suffix: '×', min: 1, step: 0.05, oninput: upd });
    var weeks = num('Weeks to project (optional)', 1, { min: 1, max: 52, step: 1, oninput: upd });
    var out = h('div'), cp = ST.currencyPicker(upd);
    root.appendChild(two(panel('Your hours', cp, rate.el, h('div', { class: 'grid2 keep' }, reg.el, ot.el), om.el, h('div', { class: 'grid2 keep' }, dt.el, dm.el), weeks.el, h('p', { class: 'note', text: 'Overtime rules differ by country, state, industry and contract. Enter the thresholds and multipliers that apply to you. This shows gross pay before tax.' })), panel('Your pay', out), 'b'));
    function upd() {
      ST.clear(out); var R = rate.val(), G = reg.val(), O = ot.val() || 0, M = om.val(), D = dt.val() || 0, DM = dm.val(), W = Math.round(weeks.val() || 1);
      if (!ok(R, G, M) || R < 0 || G < 0 || O < 0 || D < 0 || M < 1 || DM < 1) return bad(out, 'Enter a rate and hours of 0 or more, and multipliers of 1 or higher.');
      var r = lib.overtime({ rate: R, regularHours: G, otHours: O, otMult: M, dtHours: D, dtMult: DM });
      out.appendChild(tiles(ST.stat('Total gross pay', ST.money(r.total), true), ST.stat('Total hours', ST.num(r.hours, 2)), ST.stat('Average per hour', ST.money(r.effective))));
      out.appendChild(h('div', { class: 'scroll' }, h('table', { class: 'tbl' }, h('tbody', null, [['Regular pay', r.regular], ['Overtime pay', r.overtime], D ? ['Double-time pay', r.double] : null].filter(Boolean).map(function (x) { return h('tr', null, h('td', { text: x[0] }), h('td', { text: ST.money(x[1]) })); })))));
      if (W > 1) out.appendChild(ST.msg('ok', 'Over ' + W + ' weeks like this: ' + ST.money(r.total * W) + ' gross.'));
    }
    upd();
  });

  /* ====================== JOB TRACKER ====================== */
  var STAGES = ['Wishlist', 'Applied', 'Interview', 'Offer', 'Rejected', 'Withdrawn'];
  ST.register('job-tracker', function (root) {
    var jobs = ST.load('st:jobs', []), filter = 'All', editing = null;
    var today = new Date().toISOString().slice(0, 10);
    var co = ST.f.text({ label: 'Company' }), ro = ST.f.text({ label: 'Job title' }), st = ST.f.select({ label: 'Stage', options: STAGES, value: 'Applied' });
    var da = ST.f.date({ label: 'Date applied', value: today }), fu = ST.f.date({ label: 'Follow up on (optional)' }), lk = ST.f.text({ label: 'Link to the job (optional)', type: 'url' }), no = ST.f.area({ label: 'Notes (optional)', rows: 3 });
    var err = h('div'), formTitle = h('h3', { text: 'Add an application' });
    var addBtn = h('button', { class: 'btn primary', type: 'button', onclick: save }, ST.icon('plus'), 'Add application'), cancel = h('button', { class: 'btn', type: 'button', hidden: true, onclick: reset }, 'Cancel');
    var chips = h('div', { class: 'chips', style: { marginBottom: '14px' } }), listEl = h('div'), stats = h('div');
    function reset() { editing = null; co.input.value = ro.input.value = lk.input.value = no.input.value = fu.input.value = ''; st.input.value = 'Applied'; da.input.value = today; formTitle.textContent = 'Add an application'; addBtn.lastChild.textContent = 'Add application'; cancel.hidden = true; ST.clear(err); }
    function save() {
      ST.clear(err);
      if (!co.val().trim() || !ro.val().trim()) { err.appendChild(ST.msg('err', 'Enter a company and a job title.')); return; }
      var rec = { id: editing || String(Date.now()), company: co.val().trim(), role: ro.val().trim(), stage: st.val(), applied: da.val(), follow: fu.val(), link: lk.val().trim(), notes: no.val().trim() };
      if (editing) jobs = jobs.map(function (j) { return j.id === editing ? rec : j; }); else jobs.unshift(rec);
      ST.save('st:jobs', jobs); reset(); render();
    }
    function render() {
      ST.clear(chips); ST.clear(listEl); ST.clear(stats);
      ['All'].concat(STAGES).forEach(function (s) { var n = s === 'All' ? jobs.length : jobs.filter(function (j) { return j.stage === s; }).length; chips.appendChild(h('button', { class: 'chip' + (filter === s ? ' on' : ''), type: 'button', text: s + ' (' + n + ')', onclick: function () { filter = s; render(); } })); });
      var active = jobs.filter(function (j) { return j.stage === 'Applied' || j.stage === 'Interview'; }).length, due = jobs.filter(function (j) { return j.follow && j.follow <= today && j.stage !== 'Rejected' && j.stage !== 'Withdrawn' && j.stage !== 'Offer'; }).length;
      stats.appendChild(tiles(ST.stat('Total', String(jobs.length)), ST.stat('In progress', String(active)), ST.stat('Interviews', String(jobs.filter(function (j) { return j.stage === 'Interview'; }).length)), ST.stat('Follow-ups due', String(due), due > 0)));
      var shown = jobs.filter(function (j) { return filter === 'All' || j.stage === filter; });
      if (!shown.length) listEl.appendChild(h('div', { class: 'note', text: jobs.length ? 'Nothing at this stage.' : 'No applications yet. Add your first one on the left. Your list is saved in this browser only.' }));
      shown.forEach(function (j) {
        var overdue = j.follow && j.follow <= today && ['Applied', 'Interview', 'Wishlist'].indexOf(j.stage) > -1;
        var stSel = h('select', { 'aria-label': 'Stage for ' + j.company, style: { width: 'auto', minHeight: '36px', padding: '4px 10px' }, onchange: function () { j.stage = stSel.value; ST.save('st:jobs', jobs); render(); } }, STAGES.map(function (s) { return h('option', { value: s, text: s, selected: s === j.stage }); }));
        listEl.appendChild(h('div', { style: { border: '1px solid ' + (overdue ? 'var(--warn)' : 'var(--line)'), borderRadius: '14px', padding: '14px', marginBottom: '10px', background: 'var(--card)' } },
          h('div', { style: { display: 'flex', gap: '10px', alignItems: 'flex-start', flexWrap: 'wrap' } }, h('div', { style: { flex: 1, minWidth: '180px' } }, h('b', { text: j.role }), h('div', { text: j.company, style: { color: 'var(--muted)' } })), stSel),
          h('div', { class: 'hint', style: { marginTop: '6px' }, text: (j.applied ? 'Applied ' + fmtDate(j.applied) : '') + (j.follow ? '   Follow up ' + fmtDate(j.follow) : '') }),
          overdue ? h('div', { class: 'msg err', text: 'Follow-up date has arrived.', style: { padding: '6px 10px', margin: '8px 0 0' } }) : null,
          j.notes ? h('p', { text: j.notes, style: { margin: '8px 0 0', whiteSpace: 'pre-wrap', fontSize: '.9rem' } }) : null,
          h('div', { class: 'actions', style: { marginTop: '10px' } },
            j.link ? h('a', { class: 'btn sm', href: j.link, target: '_blank', rel: 'noopener noreferrer' }, ST.icon('external-link'), 'Open job') : null,
            h('button', { class: 'btn sm', type: 'button', onclick: function () { editing = j.id; co.input.value = j.company; ro.input.value = j.role; st.input.value = j.stage; da.input.value = j.applied || ''; fu.input.value = j.follow || ''; lk.input.value = j.link || ''; no.input.value = j.notes || ''; formTitle.textContent = 'Edit application'; addBtn.lastChild.textContent = 'Save changes'; cancel.hidden = false; co.input.scrollIntoView({ behavior: 'smooth', block: 'center' }); co.input.focus(); } }, ST.icon('pencil'), 'Edit'),
            h('button', { class: 'btn sm danger', type: 'button', onclick: function () { if (confirm('Delete this application?')) { jobs = jobs.filter(function (x) { return x.id !== j.id; }); ST.save('st:jobs', jobs); render(); } } }, ST.icon('trash-2'), 'Delete'))));
      });
    }
    function exportCsv() {
      var rows = [['Company', 'Job title', 'Stage', 'Date applied', 'Follow up', 'Link', 'Notes']].concat(jobs.map(function (j) { return [j.company, j.role, j.stage, j.applied, j.follow, j.link, j.notes]; }));
      ST.download(rows.map(function (r) { return r.map(function (c) { c = String(c == null ? '' : c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\r\n'), 'job-applications.csv', 'text/csv');
    }
    root.appendChild(two(panel(null, formTitle, h('div', { class: 'grid2' }, co.el, ro.el, st.el, da.el, fu.el, lk.el), no.el, err, h('div', { class: 'actions' }, addBtn, cancel), h('p', { class: 'hint', style: { marginTop: '10px' }, text: 'Saved in this browser only. Export a CSV now and then as a backup.' })),
      h('div', null, stats, chips, listEl, h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: function () { if (!jobs.length) return ST.toast('Nothing to export yet.'); exportCsv(); } }, ST.icon('download'), 'Export CSV'))), 'b'));
    render();
  });

  /* ====================== SKILLS ASSESSMENT ====================== */
  var SKILLS = [
    { id: 'comm', name: 'Communication', tip: ['Ask a colleague for feedback on how clearly you explain things.', 'Practice summarizing a long message in two sentences.', 'Join a group where you speak regularly, such as a club or meeting.'], q: ['I explain ideas clearly in writing.', 'I listen without interrupting and check that I understood.', 'I adjust how I speak to suit different people.', 'I am comfortable speaking up in meetings.', 'I ask questions when something is unclear.'] },
    { id: 'team', name: 'Teamwork', tip: ['Offer help on a teammate’s task this week.', 'Ask what others need from you to do their job well.', 'After a disagreement, focus on the goal you share.'], q: ['I share credit and recognize others’ work.', 'I handle disagreements calmly.', 'I do my part reliably so others can count on me.', 'I welcome different points of view.', 'I help teammates who are struggling.'] },
    { id: 'prob', name: 'Problem solving', tip: ['Write the problem in one sentence before you try to fix it.', 'List three possible solutions before choosing one.', 'Review a past problem and note what you would do differently.'], q: ['I break big problems into smaller steps.', 'I look for the cause, not just the symptom.', 'I stay calm when things go wrong.', 'I consider more than one solution before deciding.', 'I learn from mistakes and change what I do.'] },
    { id: 'time', name: 'Time and organization', tip: ['Plan tomorrow’s top three tasks at the end of each day.', 'Try blocking out time for focused work with notifications off.', 'Break large tasks into smaller deadlines.'], q: ['I plan my work and meet deadlines.', 'I know which tasks matter most each day.', 'I keep my files and workspace organized.', 'I say no or ask for help when I am overloaded.', 'I start tasks early instead of waiting until the last minute.'] },
    { id: 'adapt', name: 'Adaptability', tip: ['Volunteer for one task outside your comfort zone.', 'When plans change, write down one upside before reacting.', 'Learn one new tool or method each month.'], q: ['I adjust quickly when plans change.', 'I am open to new ways of doing things.', 'I stay positive under pressure.', 'I learn new tools or skills quickly.', 'I accept feedback and use it.'] },
    { id: 'digital', name: 'Digital skills', tip: ['Take a free online course in spreadsheets or documents.', 'Learn keyboard shortcuts for the tools you use daily.', 'Practice finding information quickly and checking its source.'], q: ['I am comfortable with email, documents and spreadsheets.', 'I can learn new software without much help.', 'I keep my accounts secure with strong passwords.', 'I can find reliable information online.', 'I use video calls and chat tools confidently.'] }
  ];
  lib.scoreSkills = function (answers) { // answers: {id: [1..5 or null]}
    return SKILLS.map(function (s) {
      var a = (answers[s.id] || []).filter(function (x) { return x > 0; }), done = a.length;
      return { id: s.id, name: s.name, done: done, pct: done ? (a.reduce(function (x, y) { return x + y; }, 0) / (done * 5)) * 100 : null };
    });
  };
  ST.register('skills-assessment', function (root) {
    var ans = ST.load('st:skills', {}), out = h('div'), body = h('div');
    var LABEL = ['Not at all', 'Rarely', 'Sometimes', 'Often', 'Always'];
    SKILLS.forEach(function (s) {
      ans[s.id] = ans[s.id] || [0, 0, 0, 0, 0];
      var p = panel(s.name);
      s.q.forEach(function (q, i) {
        var g = h('div', { class: 'seg', role: 'group', 'aria-label': q, style: { marginBottom: '14px' } });
        var lab = h('div', { text: q, style: { fontWeight: 600, margin: '0 0 6px', fontSize: '.92rem' } });
        for (var n = 1; n <= 5; n++) (function (n) {
          var b = h('button', { type: 'button', title: LABEL[n - 1], 'aria-label': LABEL[n - 1], text: String(n), class: ans[s.id][i] === n ? 'on' : '', onclick: function () { ans[s.id][i] = n; Array.prototype.forEach.call(g.children, function (c, k) { c.classList.toggle('on', k === n - 1); }); upd(); } });
          g.appendChild(b);
        })(n);
        p.appendChild(lab); p.appendChild(g);
      });
      body.appendChild(p);
    });
    var key = h('p', { class: 'note', text: 'Rate each statement from 1 (not at all like me) to 5 (always like me). Answer honestly. This is a self-reflection tool, not a formal test.' });
    root.appendChild(two(h('div', null, key, body), h('div', null, panel('Your results', out)), 'a'));
    function upd() {
      ST.save('st:skills', ans); ST.clear(out);
      var sc = lib.scoreSkills(ans), done = sc.reduce(function (s, x) { return s + x.done; }, 0);
      out.appendChild(h('div', { class: 'hint', text: done + ' of 30 answered' }));
      var progress = h('div', { class: 'progress' }, h('i', { style: { width: (done / 30 * 100) + '%' } })); out.appendChild(progress);
      if (!done) { out.appendChild(ST.msg('err', 'Answer a few statements to see your results.')); return; }
      var scored = sc.filter(function (x) { return x.pct != null; }).slice().sort(function (a, b) { return b.pct - a.pct; });
      sc.forEach(function (x) { out.appendChild(h('div', { style: { display: 'grid', gridTemplateColumns: '130px 1fr 44px', gap: '10px', alignItems: 'center', marginBottom: '9px', fontSize: '.88rem' } }, h('span', { text: x.name }), h('div', { class: 'bar-h' }, h('i', { style: { width: (x.pct || 0) + '%' } })), h('b', { text: x.pct == null ? '-' : Math.round(x.pct) + '%', style: { textAlign: 'right' } }))); });
      if (scored.length >= 2) {
        var top = scored.slice(0, 2), low = scored.slice(-2).reverse(); if (done < 30) out.appendChild(h('p', { class: 'hint', text: 'Results are based on the statements you have answered so far.' }));
        out.appendChild(h('div', { class: 'note', html: '<b>Strongest areas:</b> ' + top.map(function (x) { return ST.esc(x.name); }).join(' and ') }));
        var lows = low.filter(function (x) { return x.pct < 90; });
        if (lows.length) { out.appendChild(h('div', { class: 'lbl', text: 'Where to grow next', style: { margin: '12px 0 6px' } })); lows.forEach(function (x) { var s = SKILLS.filter(function (k) { return k.id === x.id; })[0]; out.appendChild(h('div', { style: { marginBottom: '10px' } }, h('b', { text: s.name }), h('ul', { style: { margin: '4px 0 0', paddingLeft: '20px', color: 'var(--muted)', fontSize: '.9rem' } }, s.tip.map(function (t) { return h('li', { text: t }); })))); }); }
      }
      out.appendChild(h('div', { class: 'actions', style: { marginTop: '12px' } }, h('button', { class: 'btn', type: 'button', onclick: function () { ST.copy(sc.map(function (x) { return x.name + ': ' + (x.pct == null ? 'not answered' : Math.round(x.pct) + '%'); }).join('\n'), 'Results copied'); } }, ST.icon('copy'), 'Copy results'),
        h('button', { class: 'btn danger', type: 'button', onclick: function () { if (confirm('Clear all your answers?')) { ans = {}; ST.save('st:skills', ans); location.reload(); } } }, 'Start over')));
    }
    upd();
  });
})();
