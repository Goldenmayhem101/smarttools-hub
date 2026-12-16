/* SmartTools Hub - creator tools: Username Generator, Content Calendar, Social Media Post Formatter, Engagement Calculator.
   (The YouTube Thumbnail Designer lives in image.js because it shares the design canvas.) */
(function () {
  'use strict';
  var ST = window.ST, h = ST.h, lib = ST.lib = ST.lib || {};
  function panel(title) { var p = h('div', { class: 'panel' }); if (title) p.appendChild(h('h3', { text: title })); for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.appendChild(arguments[i]); return p; }
  function two(l, r, c) { return h('div', { class: 'cols ' + (c || '') }, l, r); }

  /* ====================== USERNAME GENERATOR ====================== */
  var ADJ = ['swift', 'bright', 'bold', 'calm', 'clever', 'cosmic', 'daring', 'electric', 'epic', 'fresh', 'golden', 'happy', 'lucky', 'mighty', 'neon', 'noble', 'pixel', 'quiet', 'rapid', 'royal', 'silent', 'sunny', 'turbo', 'urban', 'vivid', 'wild', 'zen', 'prime', 'lunar', 'solar'];
  var NOUN = ['fox', 'wolf', 'hawk', 'tiger', 'panda', 'falcon', 'otter', 'raven', 'comet', 'ember', 'pilot', 'maker', 'nomad', 'ranger', 'rocket', 'spark', 'storm', 'studio', 'wave', 'wizard', 'beacon', 'harbor', 'summit', 'orbit', 'forge', 'canvas', 'echo', 'drift', 'pulse', 'atlas'];
  function rngFrom(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function pick(a, r) { return a[Math.floor(r() * a.length)]; }
  function clean(s) { return String(s).toLowerCase().normalize ? String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '') : String(s).toLowerCase().replace(/[^a-z0-9]/g, ''); }
  lib.cleanWord = clean;
  // opts: {words:[...], style, sep:'' | '_' | '.', numbers:bool, max:int, count:int, rng}
  lib.genUsernames = function (o) {
    var r = o.rng || Math.random, words = (o.words || []).map(clean).filter(Boolean), out = [], seen = {}, tries = 0, sep = o.sep || '', max = o.max || 30, count = o.count || 20;
    var base = words.length ? words : [];
    function num() { return o.numbers ? String(Math.floor(r() * 99) + 1) : ''; }
    function make() {
      var w = base.length ? pick(base, r) : pick(NOUN, r), w2 = base.length > 1 ? pick(base, r) : null, t;
      switch (o.style) {
        case 'cool': t = pick(ADJ, r) + sep + w; break;
        case 'pro': t = w + sep + pick(['hq', 'official', 'studio', 'works', 'labs', 'media', 'co', 'daily', 'pro', 'hub'], r); break;
        case 'short': t = w.slice(0, 4 + Math.floor(r() * 3)) + pick(['ly', 'io', 'ix', 'o', 'a', 'ify', 'er'], r); break;
        case 'mix': t = (w2 && w2 !== w ? w + sep + w2 : w + sep + pick(NOUN, r)); break;
        case 'the': t = pick(['the', 'real', 'its', 'just', 'hey', 'mr', 'ms'], r) + sep + w; break;
        default: t = pick(ADJ, r) + sep + w + sep + pick(NOUN, r); // fun
      }
      t += num(); return t;
    }
    while (out.length < count && tries++ < count * 40) { var u = make(); if (u.length < 3 || u.length > max || seen[u]) continue; seen[u] = 1; out.push(u); }
    return out;
  };
  ST.register('username-generator', function (root) {
    var kw = ST.f.text({ label: 'Your name, interests or keywords', value: '', placeholder: 'e.g. travel, coffee, Maya', hint: 'Separate with commas or spaces. Leave empty for random ideas.', oninput: function () { gen(); } });
    var style = ST.f.select({ label: 'Style', options: [['fun', 'Fun (adjective + word + word)'], ['cool', 'Cool (adjective + keyword)'], ['mix', 'Keyword mix'], ['the', 'Prefix (the, real, its…)'], ['pro', 'Professional (keyword + studio, hq…)'], ['short', 'Short and brandable']], value: 'cool', oninput: function () { gen(); } });
    var sep = ST.f.select({ label: 'Separator', options: [['', 'None'], ['_', 'Underscore (_)'], ['.', 'Dot (.)']], oninput: function () { gen(); } });
    var maxLen = ST.f.select({ label: 'Longest allowed', options: [[15, '15 characters'], [20, '20 characters'], [30, '30 characters']], value: 20, oninput: function () { gen(); } });
    var nums = ST.f.check({ label: 'Add a number', checked: false, oninput: function () { gen(); } });
    var list = h('div', { class: 'chips' }), msg = h('p', { class: 'note', text: 'Availability cannot be checked here. Search each platform before you commit, and avoid names that copy another person or brand.' });
    root.appendChild(two(panel('Settings', kw.el, style.el, h('div', { class: 'grid2' }, sep.el, maxLen.el), nums.el, h('div', { class: 'actions' }, h('button', { class: 'btn primary', type: 'button', onclick: function () { gen(); } }, ST.icon('shuffle'), 'Generate again'))), panel('Ideas (tap to copy)', list, msg), 'b'));
    function gen() {
      var words = kw.val().split(/[,\s]+/).filter(Boolean); ST.clear(list);
      var names = lib.genUsernames({ words: words, style: style.val(), sep: sep.val(), numbers: nums.val(), max: +maxLen.val(), count: 24 });
      if (!names.length) { list.appendChild(h('p', { class: 'hint', text: 'No names fit. Try a longer maximum length or shorter keywords.' })); return; }
      names.forEach(function (n) { list.appendChild(h('button', { class: 'chip', type: 'button', title: 'Copy ' + n, onclick: function () { ST.copy(n, n + ' copied'); } }, n)); });
    }
    gen();
  });

  /* ====================== CONTENT CALENDAR ====================== */
  var PLATFORMS = ['Instagram', 'TikTok', 'YouTube', 'Facebook', 'X', 'LinkedIn', 'Pinterest', 'Threads', 'Blog', 'Email', 'Other'];
  var STATUS = [['idea', 'Idea'], ['draft', 'Draft'], ['ready', 'Ready'], ['posted', 'Posted']];
  lib.monthGrid = function (year, month) { // month 0-11; weeks start on Sunday; returns array of weeks of date strings or null
    var first = new Date(year, month, 1).getDay(), days = new Date(year, month + 1, 0).getDate(), cells = [], i;
    for (i = 0; i < first; i++) cells.push(null);
    for (i = 1; i <= days; i++) cells.push(year + '-' + (month + 1 < 10 ? '0' : '') + (month + 1) + '-' + (i < 10 ? '0' : '') + i);
    while (cells.length % 7) cells.push(null);
    var weeks = []; for (i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7)); return weeks;
  };
  lib.csvCell = function (v) { v = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }; // leading apostrophe guards against spreadsheet formula injection
  lib.postsToCsv = function (posts) {
    var rows = [['Date', 'Platform', 'Status', 'Title', 'Notes']].concat(posts.slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }).map(function (p) { return [p.date, p.platform, p.status, p.title, p.notes]; }));
    return rows.map(function (r) { return r.map(lib.csvCell).join(','); }).join('\r\n');
  };
  ST.register('content-calendar', function (root) {
    var posts = ST.load('st:cal', []), now = new Date(), y = now.getFullYear(), m = now.getMonth(), editing = null, filter = 'all';
    var title = h('h3', { style: { margin: 0, flex: 1, textAlign: 'center' } }), grid = h('div'), side = h('div'), stats = h('div', { class: 'hint' });
    var MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    function save() { ST.save('st:cal', posts); }
    function today() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1 < 10 ? '0' : '') + (d.getMonth() + 1) + '-' + (d.getDate() < 10 ? '0' : '') + d.getDate(); }
    var fp = ST.f.select({ label: 'Show platform', options: [['all', 'All platforms']].concat(PLATFORMS.map(function (p) { return [p, p]; })), oninput: function () { filter = fp.val(); draw(); } });
    function nav(d) { m += d; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } draw(); }
    root.appendChild(h('div', { class: 'cols' }, panel(null,
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' } }, h('button', { class: 'btn sm', type: 'button', 'aria-label': 'Previous month', onclick: function () { nav(-1); } }, ST.icon('chevron-left')), title, h('button', { class: 'btn sm', type: 'button', 'aria-label': 'Next month', onclick: function () { nav(1); } }, ST.icon('chevron-right')), h('button', { class: 'btn sm', type: 'button', onclick: function () { y = now.getFullYear(); m = now.getMonth(); draw(); } }, 'Today')), grid, stats), side));
    function openEditor(date, post) {
      editing = post || null; ST.clear(side);
      var d = ST.f.date({ label: 'Date', value: post ? post.date : date }), pl = ST.f.select({ label: 'Platform', options: PLATFORMS.map(function (p) { return [p, p]; }), value: post ? post.platform : 'Instagram' }), st = ST.f.select({ label: 'Status', options: STATUS, value: post ? post.status : 'idea' });
      var ti = ST.f.text({ label: 'Title or idea', value: post ? post.title : '', maxLength: 140 }), no = ST.f.area({ label: 'Notes (caption, hashtags, links)', value: post ? post.notes : '', rows: 4 }), err = h('div');
      side.appendChild(panel(post ? 'Edit post' : 'New post', d.el, h('div', { class: 'grid2' }, pl.el, st.el), ti.el, no.el, err, h('div', { class: 'actions' },
        h('button', { class: 'btn primary', type: 'button', onclick: function () {
          ST.clear(err); if (!ti.val().trim()) { err.appendChild(ST.msg('err', 'Add a title or idea for the post.')); return; } if (!/^\d{4}-\d{2}-\d{2}$/.test(d.val())) { err.appendChild(ST.msg('err', 'Choose a date.')); return; }
          var rec = { id: post ? post.id : Date.now() + Math.random().toString(36).slice(2, 6), date: d.val(), platform: pl.val(), status: st.val(), title: ti.val().trim(), notes: no.val() };
          if (post) posts[posts.indexOf(post)] = rec; else posts.push(rec); save(); ST.clear(side); editing = null; var p = rec.date.split('-'); y = +p[0]; m = +p[1] - 1; draw();
        } }, ST.icon('check'), 'Save'),
        post ? h('button', { class: 'btn danger', type: 'button', onclick: function () { if (confirm('Delete this post?')) { posts.splice(posts.indexOf(post), 1); save(); ST.clear(side); draw(); } } }, ST.icon('trash-2'), 'Delete') : null,
        h('button', { class: 'btn', type: 'button', onclick: function () { ST.clear(side); showHelp(); } }, 'Cancel'))));
    }
    function showHelp() {
      ST.clear(side); side.appendChild(panel('Plan your content', h('p', { class: 'hint', text: 'Tap a day to add a post. Tap a post to edit it. Your calendar is saved in this browser only, so export a CSV to keep a copy or move it to another device.' }), fp.el,
        h('div', { class: 'actions' }, h('button', { class: 'btn primary', type: 'button', onclick: function () { openEditor(today()); } }, ST.icon('plus'), 'Add a post'),
          h('button', { class: 'btn', type: 'button', disabled: !posts.length, onclick: function () { ST.download(new Blob(['﻿' + lib.postsToCsv(posts)], { type: 'text/csv' }), 'content-calendar.csv'); } }, ST.icon('download'), 'Export CSV'),
          h('button', { class: 'btn', type: 'button', disabled: !posts.length, onclick: function () { if (confirm('Delete ALL ' + posts.length + ' saved posts? This cannot be undone.')) { posts = []; save(); draw(); showHelp(); } } }, 'Clear all'))));
    }
    var COL = { idea: '#8b95a8', draft: '#f59e0b', ready: '#1d63ed', posted: '#16a34a' };
    function draw() {
      title.textContent = MN[m] + ' ' + y; ST.clear(grid);
      var tbl = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(7,minmax(0,1fr))', gap: '4px' } });
      ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].forEach(function (d) { tbl.appendChild(h('div', { class: 'hint', text: d, style: { textAlign: 'center', fontWeight: 700 } })); });
      var t = today(), count = 0;
      lib.monthGrid(y, m).forEach(function (w) { w.forEach(function (d) {
        if (!d) { tbl.appendChild(h('div')); return; }
        var ps = posts.filter(function (p) { return p.date === d && (filter === 'all' || p.platform === filter); }); count += ps.length;
        var cell = h('div', { role: 'button', tabindex: 0, 'aria-label': d + ', ' + ps.length + ' posts. Add a post', style: { minHeight: '74px', border: '1px solid ' + (d === t ? 'var(--accent)' : 'var(--line)'), borderRadius: '10px', padding: '4px', cursor: 'pointer', background: 'var(--surface)', overflow: 'hidden', minWidth: 0 }, onclick: function () { openEditor(d); }, onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openEditor(d); } } }, h('div', { text: String(+d.slice(8)), style: { fontSize: '12px', fontWeight: d === t ? 800 : 600, color: d === t ? 'var(--accent)' : 'var(--muted)' } }));
        ps.slice(0, 3).forEach(function (p) { cell.appendChild(h('div', { title: p.platform + ': ' + p.title, text: p.title, style: { fontSize: '11px', lineHeight: 1.25, margin: '2px 0', padding: '1px 4px', borderRadius: '4px', borderLeft: '3px solid ' + COL[p.status], background: 'rgba(128,140,160,.14)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }, onclick: function (e) { e.stopPropagation(); openEditor(d, p); } })); });
        if (ps.length > 3) cell.appendChild(h('div', { class: 'hint', text: '+' + (ps.length - 3) + ' more', style: { fontSize: '11px' } }));
        tbl.appendChild(cell);
      }); });
      grid.appendChild(tbl);
      stats.textContent = count + (count === 1 ? ' post' : ' posts') + ' this month. ' + STATUS.map(function (s) { return s[1] + ' = ' + (posts.filter(function (p) { return p.status === s[0] && p.date.slice(0, 7) === y + '-' + (m + 1 < 10 ? '0' : '') + (m + 1); }).length); }).join(', ') + '.';
      if (!editing && !side.firstChild) showHelp();
    }
    showHelp(); draw();
  });

  /* ====================== POST FORMATTER ====================== */
  // Limits are widely reported figures from scheduling tools; platforms change them, so they are editable.
  var LIMITS = [['X (free account)', 280], ['Bluesky', 300], ['Threads', 500], ['Instagram caption', 2200], ['TikTok caption', 2200], ['LinkedIn post', 3000], ['YouTube title', 100], ['YouTube description', 5000], ['Pinterest description', 500], ['Facebook post', 63206], ['Custom', 0]];
  lib.cleanPost = function (text, o) {
    o = o || {}; var t = String(text).replace(/\r\n?/g, '\n');
    if (o.trimSpaces) t = t.replace(/[ \t]+$/gm, '').replace(/[ \t]{2,}/g, ' ');
    if (o.collapse) t = t.replace(/\n{3,}/g, '\n\n');
    if (o.trimEnds) t = t.trim();
    if (o.smart) t = t.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
    return t;
  };
  lib.postStats = function (text) {
    var chars = Array.from(text).length, words = (text.match(/\S+/g) || []).length, tags = text.match(/#[\p{L}\p{N}_]+/gu) || [], men = text.match(/@[\w.]+/g) || [], urls = text.match(/https?:\/\/\S+/g) || [];
    return { chars: chars, words: words, lines: text ? text.split('\n').length : 0, hashtags: tags.length, mentions: men.length, urls: urls.length };
  };
  ST.register('post-formatter', function (root) {
    var ta = ST.f.area({ label: 'Your post', rows: 10, placeholder: 'Write or paste your post here…', oninput: upd });
    var opts = { trimSpaces: ST.f.check({ label: 'Remove extra spaces', checked: true, oninput: upd }), collapse: ST.f.check({ label: 'Limit blank lines to one', checked: true, oninput: upd }), trimEnds: ST.f.check({ label: 'Trim blank space at the start and end', checked: true, oninput: upd }), smart: ST.f.check({ label: 'Straighten curly quotes', checked: false, oninput: upd }) };
    var plat = ST.f.select({ label: 'Platform', options: LIMITS.map(function (l, i) { return [i, l[0] + (l[1] ? ' (' + l[1].toLocaleString('en-US') + ')' : '')]; }), value: 0, oninput: upd });
    var custom = ST.f.num({ label: 'Custom character limit', value: 1000, min: 1, step: 1, oninput: upd }), customBox = h('div', { hidden: true }, custom.el);
    var meter = h('div', { class: 'bar-h' }, h('i')), count = h('div', { style: { fontWeight: 700, margin: '6px 0' } }), tiles = h('div', { class: 'tiles' }), prev = h('div', { style: { whiteSpace: 'pre-wrap', wordBreak: 'break-word', border: '1px solid var(--line)', borderRadius: '12px', padding: '14px', minHeight: '80px', background: 'var(--surface)' } });
    var note = h('p', { class: 'note', text: 'Limits are widely reported figures and platforms change them, so check the platform if you are close to the line. X allows far longer posts on paid accounts. Links count differently on some platforms (LinkedIn counts any link as 24 characters).' });
    var cleaned = '';
    function limit() { var l = LIMITS[+plat.val()]; return l[1] || Math.max(1, Math.floor(custom.val()) || 1); }
    function upd() {
      customBox.hidden = LIMITS[+plat.val()][1] !== 0;
      var o = {}; Object.keys(opts).forEach(function (k) { o[k] = opts[k].val(); }); cleaned = lib.cleanPost(ta.val(), o);
      var s = lib.postStats(cleaned), lim = limit(), over = s.chars - lim, pct = Math.min(100, s.chars / lim * 100);
      meter.firstChild.style.width = pct + '%'; meter.firstChild.style.background = over > 0 ? 'var(--bad)' : pct > 90 ? 'var(--warn)' : 'var(--ok)';
      count.textContent = s.chars.toLocaleString('en-US') + ' / ' + lim.toLocaleString('en-US') + ' characters' + (over > 0 ? ' • ' + over.toLocaleString('en-US') + ' over the limit' : ' • ' + (lim - s.chars).toLocaleString('en-US') + ' left'); count.style.color = over > 0 ? 'var(--bad)' : '';
      ST.clear(tiles); [['Words', s.words], ['Lines', s.lines], ['Hashtags', s.hashtags], ['Mentions', s.mentions], ['Links', s.urls]].forEach(function (x) { tiles.appendChild(ST.stat(x[0], String(x[1]))); });
      ST.clear(prev); if (!cleaned) { prev.appendChild(h('span', { class: 'hint', text: 'Your formatted post shows here.' })); return; }
      var keep = Array.from(cleaned); prev.appendChild(document.createTextNode(keep.slice(0, lim).join(''))); if (over > 0) prev.appendChild(h('mark', { text: keep.slice(lim).join(''), style: { background: 'rgba(220,38,38,.25)' } }));
    }
    root.appendChild(two(panel(null, ta.el, h('div', { class: 'grid2' }, opts.trimSpaces.el, opts.collapse.el, opts.trimEnds.el, opts.smart.el)), panel('Check and preview', plat.el, customBox, meter, count, tiles, h('h4', { text: 'Preview (red = over the limit)', style: { margin: '14px 0 6px' } }), prev,
      h('div', { class: 'actions', style: { marginTop: '12px' } }, h('button', { class: 'btn primary', type: 'button', onclick: function () { if (cleaned) ST.copy(cleaned, 'Formatted post copied'); else ST.toast('Nothing to copy yet.'); } }, ST.icon('copy'), 'Copy formatted post'), h('button', { class: 'btn', type: 'button', onclick: function () { ta.input.value = cleaned; upd(); } }, 'Apply cleanup to my text')), note), 'b'));
    upd();
  });

  /* ====================== ENGAGEMENT CALCULATOR ====================== */
  lib.engagement = function (p) {
    var inter = (+p.likes || 0) + (+p.comments || 0) + (+p.shares || 0) + (+p.saves || 0), base = +p.base || 0;
    return { interactions: inter, rate: base > 0 ? inter / base * 100 : null };
  };
  ST.register('engagement-calculator', function (root) {
    var rows = ST.load('st:eng', []), out = h('div'), basis = ST.f.select({ label: 'Rate is based on', options: [['followers', 'Followers'], ['reach', 'Reach (people who saw it)'], ['views', 'Views / impressions']], value: 'followers', oninput: function () { draw(); } });
    var f = { name: ST.f.text({ label: 'Post name (optional)', placeholder: 'e.g. Monday reel' }), base: ST.f.num({ label: 'Followers or reach', min: 0, step: 1 }), likes: ST.f.num({ label: 'Likes', min: 0, step: 1, value: 0 }), comments: ST.f.num({ label: 'Comments', min: 0, step: 1, value: 0 }), shares: ST.f.num({ label: 'Shares', min: 0, step: 1, value: 0 }), saves: ST.f.num({ label: 'Saves', min: 0, step: 1, value: 0 }) };
    var msg = h('div');
    var add = h('button', { class: 'btn primary', type: 'button', onclick: function () {
      ST.clear(msg); var b = f.base.val(); if (!(b > 0)) { msg.appendChild(ST.msg('err', 'Enter your followers, reach or views. It must be more than zero.')); return; }
      var rec = { name: f.name.val().trim() || 'Post ' + (rows.length + 1), base: b, likes: f.likes.val() || 0, comments: f.comments.val() || 0, shares: f.shares.val() || 0, saves: f.saves.val() || 0 };
      if ([rec.likes, rec.comments, rec.shares, rec.saves].some(function (v) { return v < 0; })) { msg.appendChild(ST.msg('err', 'Numbers cannot be negative.')); return; }
      rows.push(rec); ST.save('st:eng', rows); f.name.input.value = ''; draw();
    } }, ST.icon('plus'), 'Add post');
    function bench(r) { return r >= 6 ? 'Very high' : r >= 3 ? 'High' : r >= 1 ? 'Typical' : 'Low'; }
    function draw() {
      ST.clear(out);
      if (!rows.length) { out.appendChild(h('p', { class: 'hint', text: 'Add a post to see its engagement rate. Add several to compare them.' })); return; }
      var calc = rows.map(function (r) { var e = lib.engagement(r); return { r: r, e: e }; }), avg = calc.reduce(function (s, c) { return s + c.e.rate; }, 0) / calc.length, best = calc.reduce(function (a, c) { return c.e.rate > a.e.rate ? c : a; }, calc[0]);
      out.appendChild(h('div', { class: 'tiles' }, ST.stat('Average rate', avg.toFixed(2) + '%', true), ST.stat('Best post', best.r.name + ' (' + best.e.rate.toFixed(2) + '%)'), ST.stat('Posts', String(rows.length))));
      out.appendChild(h('div', { class: 'scroll' }, h('table', { class: 'tbl' }, h('thead', null, h('tr', null, ['Post', 'Base', 'Interactions', 'Rate', 'Level', ''].map(function (x) { return h('th', { text: x }); }))),
        h('tbody', null, calc.map(function (c, i) { return h('tr', null, h('td', { text: c.r.name }), h('td', { text: c.r.base.toLocaleString('en-US') }), h('td', { text: c.e.interactions.toLocaleString('en-US') }), h('td', { text: c.e.rate.toFixed(2) + '%' }), h('td', { text: bench(c.e.rate) }), h('td', null, h('button', { class: 'btn sm', type: 'button', 'aria-label': 'Remove ' + c.r.name, onclick: function () { rows.splice(i, 1); ST.save('st:eng', rows); draw(); } }, ST.icon('x')))); })))));
      out.appendChild(h('div', { class: 'actions', style: { marginTop: '12px' } }, h('button', { class: 'btn', type: 'button', onclick: function () { if (confirm('Remove all posts?')) { rows = []; ST.save('st:eng', rows); draw(); } } }, 'Clear all')));
      out.appendChild(h('p', { class: 'note', text: 'Engagement rate = (likes + comments + shares + saves) ÷ ' + basis.val() + ' × 100. The "Level" labels are rough rules of thumb only. Typical rates differ a lot by platform, account size and content type, and they are not a promise of results.' }));
    }
    root.appendChild(two(panel('Add a post', f.name.el, f.base.el, h('div', { class: 'grid2' }, f.likes.el, f.comments.el, f.shares.el, f.saves.el), basis.el, msg, h('div', { class: 'actions' }, add), h('p', { class: 'hint', text: 'Saved in this browser only.' })), panel('Results', out), 'b'));
    draw();
  });
})();
