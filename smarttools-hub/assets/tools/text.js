/* SmartTools Hub - text tools: Word Counter, Text Case Converter, Password Generator, QR Code Generator, Grammar Checker */
(function () {
  'use strict';
  var ST = window.ST, h = ST.h, lib = ST.lib = ST.lib || {};

  /* =============================== WORD COUNTER =============================== */
  var STOP = 'a an and are as at be but by for from has have he her his i in is it its me my not of on or our she so that the their them they this to was we were will with you your'.split(' ');
  lib.countText = function (text) {
    var words = text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || [];
    var sentences = (text.match(/[^.!?\n]+[.!?]+(?=\s|$)|[^.!?\n]+$/gm) || []).filter(function (s) { return /[\p{L}\p{N}]/u.test(s); });
    var paras = text.split(/\n\s*\n/).filter(function (p) { return p.trim(); });
    var freq = {};
    words.forEach(function (w) { var k = w.toLowerCase(); freq[k] = (freq[k] || 0) + 1; });
    return {
      words: words.length, chars: text.length, charsNoSpace: text.replace(/\s/g, '').length,
      sentences: sentences.length, paragraphs: paras.length, unique: Object.keys(freq).length,
      avg: words.length ? words.join('').length / words.length : 0, freq: freq,
      readMin: words.length / 225, speakMin: words.length / 130
    };
  };
  function mins(m) {
    if (m <= 0) return '0 sec';
    var s = Math.round(m * 60); if (s < 60) return s + ' sec';
    var mm = Math.floor(s / 60), ss = s % 60; return mm + ' min' + (ss ? ' ' + ss + ' sec' : '');
  }
  ST.register('word-counter', function (root) {
    var ta = ST.f.area({ label: 'Your text', placeholder: 'Type or paste text here…', rows: 10, oninput: upd });
    var skip = ST.f.check({ label: 'Ignore common words in the top words list', checked: true, oninput: upd });
    var tiles = h('div', { class: 'tiles' }), top = h('div');
    root.appendChild(h('div', { class: 'cols a' },
      h('div', { class: 'panel' }, ta.el, h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: function () { ta.input.value = ''; upd(); ta.input.focus(); } }, ST.icon('eraser'), 'Clear'),
        h('button', { class: 'btn', type: 'button', onclick: function () { ST.copy(ta.input.value, 'Text copied'); } }, ST.icon('copy'), 'Copy text'))),
      h('div', { class: 'panel' }, h('h3', { text: 'Counts' }), tiles, skip.el, top)));
    function upd() {
      var c = lib.countText(ta.input.value);
      ST.clear(tiles);
      [['Words', ST.num(c.words, 0), 1], ['Characters', ST.num(c.chars, 0)], ['Without spaces', ST.num(c.charsNoSpace, 0)], ['Sentences', ST.num(c.sentences, 0)], ['Paragraphs', ST.num(c.paragraphs, 0)], ['Unique words', ST.num(c.unique, 0)], ['Reading time', mins(c.readMin)], ['Speaking time', mins(c.speakMin)], ['Avg word length', ST.num(c.avg, 1)]]
        .forEach(function (x) { tiles.appendChild(ST.stat(x[0], x[1], x[2])); });
      ST.clear(top);
      var list = Object.keys(c.freq).filter(function (w) { return !skip.val() || STOP.indexOf(w) < 0; }).sort(function (a, b) { return c.freq[b] - c.freq[a] || (a < b ? -1 : 1); }).slice(0, 8);
      if (list.length) {
        top.appendChild(h('div', { class: 'lbl', text: 'Most used words', style: { marginBottom: '8px' } }));
        list.forEach(function (w) {
          top.appendChild(h('div', { style: { display: 'grid', gridTemplateColumns: '110px 1fr 34px', gap: '8px', alignItems: 'center', marginBottom: '6px', fontSize: '.88rem' } },
            h('span', { text: w, style: { overflow: 'hidden', textOverflow: 'ellipsis' } }), h('div', { class: 'bar-h' }, h('i', { style: { width: (c.freq[w] / c.freq[list[0]] * 100) + '%' } })), h('b', { text: c.freq[w] })));
        });
      }
    }
    upd();
  });

  /* =============================== CASE CONVERTER =============================== */
  var SMALL = 'a an and as at but by for if in nor of off on or per so the to up via yet'.split(' ');
  function words(s) { return (s.match(/[\p{L}\p{N}]+/gu) || []); }
  var cap = function (w) { return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(); };
  lib.convertCase = {
    upper: function (s) { return s.toUpperCase(); },
    lower: function (s) { return s.toLowerCase(); },
    title: function (s) {
      var parts = s.toLowerCase().split(/(\s+)/), idx = parts.map(function (p, i) { return /\S/.test(p) ? i : -1; }).filter(function (i) { return i > -1; });
      return parts.map(function (p, i) {
        if (!/\S/.test(p)) return p;
        var first = i === idx[0], last = i === idx[idx.length - 1];
        return (!first && !last && SMALL.indexOf(p.replace(/[^\p{L}]/gu, '')) > -1) ? p : p.replace(/\p{L}/u, function (c) { return c.toUpperCase(); });
      }).join('');
    },
    sentence: function (s) {
      var out = s.toLowerCase().replace(/(^\s*|[.!?]\s+|\n\s*)(\p{L})/gu, function (m, a, b) { return a + b.toUpperCase(); });
      return out.replace(/\bi\b(?=['’ ,.!?]|$)/g, 'I');
    },
    camel: function (s) { var w = words(s); return w.map(function (x, i) { return i ? cap(x) : x.toLowerCase(); }).join(''); },
    pascal: function (s) { return words(s).map(cap).join(''); },
    snake: function (s) { return words(s).map(function (x) { return x.toLowerCase(); }).join('_'); },
    kebab: function (s) { return words(s).map(function (x) { return x.toLowerCase(); }).join('-'); },
    constant: function (s) { return words(s).map(function (x) { return x.toUpperCase(); }).join('_'); },
    alternate: function (s) { var n = 0; return s.replace(/\p{L}/gu, function (c) { return (n++ % 2) ? c.toUpperCase() : c.toLowerCase(); }); },
    invert: function (s) { return s.replace(/\p{L}/gu, function (c) { return c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase(); }); }
  };
  ST.register('text-case-converter', function (root) {
    var ta = ST.f.area({ label: 'Your text', placeholder: 'Type or paste text here…', rows: 7 });
    var out = ST.f.area({ label: 'Result', rows: 7, spellcheck: false });
    var modes = [['upper', 'UPPERCASE'], ['lower', 'lowercase'], ['title', 'Title Case'], ['sentence', 'Sentence case'], ['camel', 'camelCase'], ['pascal', 'PascalCase'], ['snake', 'snake_case'], ['kebab', 'kebab-case'], ['constant', 'CONSTANT_CASE'], ['alternate', 'aLtErNaTe'], ['invert', 'iNVERT']];
    var bar = h('div', { class: 'chips', style: { margin: '4px 0 14px' } });
    modes.forEach(function (m) { bar.appendChild(h('button', { type: 'button', class: 'chip', text: m[1], onclick: function () { out.input.value = lib.convertCase[m[0]](ta.input.value); } })); });
    root.appendChild(h('div', { class: 'panel' }, ta.el, h('div', { class: 'lbl', text: 'Convert to', style: { marginBottom: '8px' } }), bar, out.el,
      h('div', { class: 'actions' }, h('button', { class: 'btn primary', type: 'button', onclick: function () { ST.copy(out.input.value, 'Result copied'); } }, ST.icon('copy'), 'Copy result'),
        h('button', { class: 'btn', type: 'button', onclick: function () { ta.input.value = out.input.value; } }, ST.icon('arrow-up'), 'Use result as input'),
        h('button', { class: 'btn', type: 'button', onclick: function () { ta.input.value = ''; out.input.value = ''; } }, ST.icon('eraser'), 'Clear'))));
  });

  /* =============================== PASSWORD GENERATOR =============================== */
  function rnd(n) { // unbiased random integer in [0, n)
    var max = Math.floor(0x100000000 / n) * n, a = new Uint32Array(1);
    do { crypto.getRandomValues(a); } while (a[0] >= max);
    return a[0] % n;
  }
  var WORDS = ('able acid aged also area army away baby back ball band bank base bath bear beat bell belt bend best bike bird blue boat body bold bone book boom born boss bowl bulb bush busy cafe cake calm came camp card care cart case cash cast cave cell chef chip city clay clip club coal coat code coin cold come cook cool copy cork corn cost crab crew crop cube cute dark dart data dawn deal dear deck deep deer desk dial dice diet dime dish dive dock dome door dove down draw drop drum duck dust duty each earn east easy edge else even ever exit face fact fair fall farm fast fate fear feed feel fern file film find fine fire firm fish five flag flat flip flow foam fold folk food foot form fort four free frog fuel full fund gain game gate gear gift girl give glad glow goal goat gold golf good gown grab gray grid grin grow gulf hair half hall hand hard harp hawk heal heat help herb hero hide high hill hint hold hole home hook hope horn host hour huge hunt idea inch iron isle jade jazz jean join jump june jury keen keep kelp kind king kiss kite knee knot know lace lake lamp land lane lark last lawn leaf lean left lens life lift lime line link lion list live load loaf lock loft long look loop lord love luck lump lung made mail main make mall many maple mark mask mast math meal meat meet melt menu mere mild milk mill mind mine mint miss mist moat mode moon moss most moth move much muse nail name navy near neat neck nest news nice nine node noon norm nose note oak oath obey odd oil okay once only open oral oval oven pace pack page paid pair palm park part pass past path peak pear pine pink pipe plan play plot plum pond pony pool port pour pump pure quay quiz race rack rain rank rare rate read real reed rent rest rice rich ride ring rise road roam robe rock roof room root rope rose ruby rule rush sage sail salt sand save seal seat seed self sell send shed ship shoe shop show side sign silk sing sink site size skip slow snow soap sock soft soil sole some song soon sort soup spin spot star stay stem step stop such sun swan swim tail take tale talk tall tank tape task team tent test text then tide tile time tiny tire toad told tone tool town tray tree trim trip true tube tune turn twin type unit upon used vase very vest view vine visa vote wade wage wait walk wall warm wave weak week well west whale wide wild will wind wine wing wire wise wish wolf wood wool word work yard yarn year yoga zero zone zoom').split(' ');
  var SETS = { lower: 'abcdefghijklmnopqrstuvwxyz', upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', digits: '0123456789', symbols: '!@#$%^&*()-_=+[]{};:,.?/' };
  var AMBIG = /[Il1O0o|`'"]/g;
  lib.genPassword = function (o) {
    var sets = [];
    ['lower', 'upper', 'digits', 'symbols'].forEach(function (k) { if (o[k]) sets.push(o.noAmbig ? SETS[k].replace(AMBIG, '') : SETS[k]); });
    if (!sets.length) throw new Error('Choose at least one character type.');
    var len = Math.max(o.length, sets.length), pool = sets.join(''), out = [], i;
    for (i = 0; i < sets.length; i++) out.push(sets[i][rnd(sets[i].length)]); // one from each chosen set
    while (out.length < len) out.push(pool[rnd(pool.length)]);
    for (i = out.length - 1; i > 0; i--) { var j = rnd(i + 1), t = out[i]; out[i] = out[j]; out[j] = t; }
    return { text: out.join(''), bits: len * Math.log2(pool.length) };
  };
  lib.genPassphrase = function (o) {
    var ws = [], i;
    for (i = 0; i < o.words; i++) { var w = WORDS[rnd(WORDS.length)]; ws.push(o.cap ? cap(w) : w); }
    var s = ws.join(o.sep), bits = o.words * Math.log2(WORDS.length);
    if (o.number) { s += o.sep + rnd(100); bits += Math.log2(100); }
    return { text: s, bits: bits };
  };
  lib.wordCount = WORDS.length;
  function strength(b) { return b < 40 ? ['Weak', 'var(--bad)'] : b < 60 ? ['Fair', 'var(--warn)'] : b < 80 ? ['Strong', 'var(--good)'] : ['Very strong', 'var(--good)']; }
  ST.register('password-generator', function (root) {
    var mode = ST.seg({ options: [['pw', 'Password'], ['pp', 'Passphrase']], value: 'pw', onchange: function () { paint(); gen(); } });
    var len = ST.f.range({ label: 'Length', min: 8, max: 64, value: 16, oninput: gen, format: function (v) { return v + ' characters'; } });
    var lo = ST.f.check({ label: 'Lowercase (a-z)', checked: true, oninput: gen }), up = ST.f.check({ label: 'Uppercase (A-Z)', checked: true, oninput: gen });
    var di = ST.f.check({ label: 'Numbers (0-9)', checked: true, oninput: gen }), sy = ST.f.check({ label: 'Symbols (!@#$)', checked: true, oninput: gen });
    var am = ST.f.check({ label: 'Avoid look-alike characters (I, l, 1, O, 0)', oninput: gen });
    var nw = ST.f.range({ label: 'Number of words', min: 3, max: 10, value: 5, oninput: gen, format: function (v) { return v + ' words'; } });
    var sep = ST.f.select({ label: 'Separator', options: [['-', 'Hyphen (-)'], [' ', 'Space'], ['.', 'Dot (.)'], ['_', 'Underscore (_)'], ['', 'None']], value: '-', oninput: gen });
    var cp = ST.f.check({ label: 'Capitalize each word', checked: true, oninput: gen }), nu = ST.f.check({ label: 'Add a number at the end', oninput: gen });
    var pwBox = h('div', null, len.el, h('div', { class: 'grid2' }, lo.el, up.el, di.el, sy.el), am.el);
    var ppBox = h('div', null, nw.el, sep.el, cp.el, nu.el);
    var outEl = h('div', { style: { fontFamily: 'ui-monospace,Consolas,monospace', fontSize: '1.25rem', wordBreak: 'break-all', background: 'var(--surface)', borderRadius: '14px', padding: '18px', minHeight: '64px', fontWeight: 600 } });
    var meter = h('div', { class: 'bar-h', style: { margin: '12px 0 6px' } }, h('i')), info = h('div', { class: 'hint' }), err = h('div');
    var cur = '';
    function paint() { pwBox.hidden = mode.val() !== 'pw'; ppBox.hidden = mode.val() !== 'pp'; }
    function gen() {
      ST.clear(err);
      try {
        var r = mode.val() === 'pw' ? lib.genPassword({ length: len.input.value | 0, lower: lo.val(), upper: up.val(), digits: di.val(), symbols: sy.val(), noAmbig: am.val() })
          : lib.genPassphrase({ words: nw.input.value | 0, sep: sep.val(), cap: cp.val(), number: nu.val() });
        cur = r.text; outEl.textContent = r.text;
        var s = strength(r.bits), bar = meter.firstChild;
        bar.style.width = Math.min(100, r.bits / 1.2) + '%'; bar.style.background = s[1];
        info.textContent = s[0] + ' • about ' + Math.round(r.bits) + ' bits of randomness' + (mode.val() === 'pp' ? ' (word list of ' + WORDS.length + ' words)' : '');
      } catch (e) { cur = ''; outEl.textContent = ''; err.appendChild(ST.msg('err', e.message)); }
    }
    root.appendChild(h('div', { class: 'cols' },
      h('div', { class: 'panel' }, h('div', { class: 'field' }, h('span', { class: 'lbl', text: 'Type' }), mode.el), pwBox, ppBox),
      h('div', { class: 'panel' }, h('h3', { text: 'Your new password' }), outEl, meter, info, err,
        h('div', { class: 'actions', style: { marginTop: '14px' } },
          h('button', { class: 'btn primary', type: 'button', onclick: function () { if (cur) ST.copy(cur, 'Password copied'); } }, ST.icon('copy'), 'Copy'),
          h('button', { class: 'btn', type: 'button', onclick: gen }, ST.icon('refresh-cw'), 'Generate another')),
        h('p', { class: 'note', text: 'Made with your browser’s secure random generator. It is never sent or stored anywhere. Use a different password for every account and keep them in a password manager.' }))));
    paint(); gen();
  });

  /* =============================== QR CODE =============================== */
  function wifiEsc(s) { return String(s).replace(/([\\;,:"])/g, '\\$1'); }
  lib.qrPayload = function (type, v) {
    if (type === 'wifi') return 'WIFI:T:' + (v.sec === 'nopass' ? 'nopass' : v.sec) + ';S:' + wifiEsc(v.ssid) + ';' + (v.sec === 'nopass' ? '' : 'P:' + wifiEsc(v.pass) + ';') + (v.hidden ? 'H:true;' : '') + ';';
    if (type === 'email') return 'mailto:' + v.to + (v.subject || v.body ? '?' + [v.subject ? 'subject=' + encodeURIComponent(v.subject) : '', v.body ? 'body=' + encodeURIComponent(v.body) : ''].filter(Boolean).join('&') : '');
    if (type === 'phone') return 'tel:' + String(v.phone).replace(/[^\d+]/g, '');
    return v.text;
  };
  function luminance(hex) { var n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(function (x) { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }
  ST.register('qr-code-generator', function (root) {
    var type = ST.seg({ options: [['text', 'Link / text'], ['wifi', 'Wi-Fi'], ['email', 'Email'], ['phone', 'Phone']], value: 'text', onchange: function () { paint(); draw(); } });
    var text = ST.f.area({ label: 'Link or text', value: 'https://example.com', rows: 3, oninput: draw, spellcheck: false });
    var ssid = ST.f.text({ label: 'Network name (SSID)', oninput: draw }), pass = ST.f.text({ label: 'Password', oninput: draw });
    var sec = ST.f.select({ label: 'Security', options: [['WPA', 'WPA/WPA2/WPA3'], ['WEP', 'WEP'], ['nopass', 'No password']], oninput: draw }), hid = ST.f.check({ label: 'Hidden network', oninput: draw });
    var to = ST.f.text({ label: 'Email address', type: 'email', oninput: draw }), subj = ST.f.text({ label: 'Subject (optional)', oninput: draw }), body = ST.f.area({ label: 'Message (optional)', rows: 2, oninput: draw });
    var phone = ST.f.text({ label: 'Phone number', type: 'tel', placeholder: '+1 555 123 4567', oninput: draw });
    var boxes = { text: h('div', null, text.el), wifi: h('div', null, ssid.el, sec.el, pass.el, hid.el), email: h('div', null, to.el, subj.el, body.el), phone: h('div', null, phone.el) };
    var ec = ST.f.select({ label: 'Error correction', options: [['L', 'Low (7%)'], ['M', 'Medium (15%)'], ['Q', 'Quartile (25%)'], ['H', 'High (30%)']], value: 'M', hint: 'Higher survives more damage but makes a denser code.', oninput: draw });
    var size = ST.f.range({ label: 'Size', min: 128, max: 1024, step: 32, value: 320, oninput: draw, format: function (v) { return v + ' px'; } });
    var fg = ST.f.color({ label: 'Code color', value: '#0f1c33', oninput: draw }), bg = ST.f.color({ label: 'Background', value: '#ffffff', oninput: draw });
    var canvas = h('canvas'), err = h('div'), warn = h('div'), svgStr = '';
    function paint() { Object.keys(boxes).forEach(function (k) { boxes[k].hidden = k !== type.val(); }); }
    function draw() {
      ST.clear(err); ST.clear(warn); svgStr = '';
      var t = type.val(), p;
      if (t === 'text') p = lib.qrPayload('text', { text: text.val() });
      else if (t === 'wifi') p = ssid.val() ? lib.qrPayload('wifi', { ssid: ssid.val(), pass: pass.val(), sec: sec.val(), hidden: hid.val() }) : '';
      else if (t === 'email') p = to.val() ? lib.qrPayload('email', { to: to.val(), subject: subj.val(), body: body.val() }) : '';
      else p = phone.val() ? lib.qrPayload('phone', { phone: phone.val() }) : '';
      var ctx = canvas.getContext('2d'), px = size.input.value | 0;
      canvas.width = canvas.height = px; ctx.fillStyle = bg.val(); ctx.fillRect(0, 0, px, px);
      if (!p) { err.appendChild(ST.msg('err', 'Fill in the details above to create a code.')); return; }
      var qr;
      try { qr = qrcode(0, ec.val()); qr.addData(p); qr.make(); } catch (e) { err.appendChild(ST.msg('err', 'That is too much data for a QR code. Shorten it or lower the error correction.')); return; }
      var n = qr.getModuleCount(), quiet = 4, tot = n + quiet * 2, cell = px / tot, r, c, d = '';
      ctx.fillStyle = fg.val();
      for (r = 0; r < n; r++) for (c = 0; c < n; c++) if (qr.isDark(r, c)) {
        ctx.fillRect(Math.floor((c + quiet) * cell), Math.floor((r + quiet) * cell), Math.ceil(cell), Math.ceil(cell));
        d += 'M' + (c + quiet) + ' ' + (r + quiet) + 'h1v1h-1z';
      }
      svgStr = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + tot + ' ' + tot + '" width="' + px + '" height="' + px + '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="' + bg.val() + '"/><path d="' + d + '" fill="' + fg.val() + '"/></svg>';
      if (luminance(fg.val()) > luminance(bg.val())) warn.appendChild(ST.msg('err', 'Light code on a dark background does not scan on many phones. Use a darker code color.'));
      else if ((Math.max(luminance(fg.val()), luminance(bg.val())) + .05) / (Math.min(luminance(fg.val()), luminance(bg.val())) + .05) < 4) warn.appendChild(ST.msg('err', 'Low contrast. This code may be hard to scan.'));
    }
    root.appendChild(h('div', { class: 'cols' },
      h('div', { class: 'panel' }, h('div', { class: 'field' }, h('span', { class: 'lbl', text: 'What is it for?' }), type.el), boxes.text, boxes.wifi, boxes.email, boxes.phone,
        h('div', { class: 'grid2' }, ec.el, size.el), h('div', { class: 'grid2 keep' }, fg.el, bg.el)),
      h('div', { class: 'panel' }, h('h3', { text: 'Your QR code' }), err, warn, h('div', { class: 'preview checker', style: { backgroundImage: 'none' } }, canvas),
        h('div', { class: 'actions', style: { marginTop: '14px' } },
          h('button', { class: 'btn primary', type: 'button', onclick: function () { canvas.toBlob(function (b) { b && ST.download(b, 'qr-code.png'); }); } }, ST.icon('download'), 'Download PNG'),
          h('button', { class: 'btn', type: 'button', onclick: function () { if (svgStr) ST.download(svgStr, 'qr-code.svg', 'image/svg+xml'); } }, ST.icon('file-code'), 'Download SVG')),
        h('p', { class: 'note', text: 'Test the code with your phone camera before you print or share it.' }))));
    paint(); draw();
  });

  /* =============================== GRAMMAR CHECKER (rule based) =============================== */
  var CONFUSED = [
    [/\b(should|could|would|must|might)\s+of\b/gi, function (m) { return m[1] + ' have'; }, 'Use "have", not "of".'],
    [/\balot\b/gi, function () { return 'a lot'; }, '"A lot" is two words.'],
    [/\bdefinate(ly)?\b/gi, function (m) { return 'definite' + (m[1] || ''); }, 'Common misspelling of "definitely".'],
    [/\bseperate(d|ly)?\b/gi, function (m) { return 'separate' + (m[1] || ''); }, 'Common misspelling of "separate".'],
    [/\brecieve(d|s)?\b/gi, function (m) { return 'receive' + (m[1] || ''); }, 'Remember: i before e except after c.'],
    [/\boccured\b/gi, function () { return 'occurred'; }, 'Common misspelling of "occurred".'],
    [/\buntill\b/gi, function () { return 'until'; }, '"Until" has one l at the end.'],
    [/\bteh\b/gi, function () { return 'the'; }, 'Typo for "the".'],
    [/\bwich\b/gi, function () { return 'which'; }, 'Typo for "which".'],
    [/\bthier\b/gi, function () { return 'their'; }, 'Typo for "their".'],
    [/\bbeleive\b/gi, function () { return 'believe'; }, 'Common misspelling of "believe".'],
    [/\bacommodate\b/gi, function () { return 'accommodate'; }, 'Common misspelling of "accommodate".'],
    [/\bwierd\b/gi, function () { return 'weird'; }, 'Common misspelling of "weird".'],
    [/\bfreind\b/gi, function () { return 'friend'; }, 'Common misspelling of "friend".'],
    [/\btommorow\b/gi, function () { return 'tomorrow'; }, 'Common misspelling of "tomorrow".'],
    [/\bpublically\b/gi, function () { return 'publicly'; }, 'The correct spelling is "publicly".'],
    [/\bgoverment\b/gi, function () { return 'government'; }, 'Common misspelling of "government".'],
    [/\benviroment\b/gi, function () { return 'environment'; }, 'Common misspelling of "environment".'],
    [/\bpreform\b/gi, function () { return 'perform'; }, 'Did you mean "perform"?'],
    [/\birregardless\b/gi, function () { return 'regardless'; }, '"Regardless" is the standard word.'],
    [/\byour welcome\b/gi, function () { return "you're welcome"; }, '"You’re" (you are) is needed here.'],
    [/\b(he|she|it)\s+don't\b/gi, function (m) { return m[1] + " doesn't"; }, 'Use "doesn’t" with he, she and it.'],
    [/\b(we|they|you)\s+was\b/gi, function (m) { return m[1] + ' were'; }, 'Use "were" with we, they and you.'],
    [/\b(he|she|it)\s+have\b/gi, function (m) { return m[1] + ' has'; }, 'Use "has" with he, she and it.'],
    [/\bi\s+is\b/gi, function () { return 'I am'; }, 'Use "I am".'],
    [/\bmore better\b/gi, function () { return 'better'; }, '"Better" already means "more good".'],
    [/\bbetween you and I\b/gi, function () { return 'between you and me'; }, 'After "between", use "me".'],
    [/\bcould care less\b/gi, function () { return "couldn't care less"; }, 'The usual phrase is "couldn’t care less".']
  ];
  var VOWEL_SOUND_CONS = /^(uni|use|usu|uti|eu|one|once|ubiq|ukr|uran)/i, CONS_SOUND_VOWEL = /^(hour|honest|honou?r|heir)/i;
  function startsVowelSound(w) {
    if (CONS_SOUND_VOWEL.test(w)) return true;
    if (VOWEL_SOUND_CONS.test(w)) return false;
    return /^[aeiou]/i.test(w);
  }
  lib.checkGrammar = function (text) {
    var issues = [], masks = [], m, re;
    function overlapsMask(s, e) { return masks.some(function (k) { return s < k[1] && e > k[0]; }); }
    re = /https?:\/\/\S+|www\.\S+|\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g;
    while ((m = re.exec(text))) masks.push([m.index, m.index + m[0].length]);
    function push(s, e, type, msg, fix) { if (!overlapsMask(s, e)) issues.push({ start: s, end: e, type: type, message: msg, fix: fix }); }
    // repeated words
    re = /\b([\p{L}']+)(\s+)\1\b/giu;
    while ((m = re.exec(text))) { var lw = m[1].toLowerCase(); push(m.index, m.index + m[0].length, 'Repeated word', 'The word "' + m[1] + '" is repeated.' + (lw === 'had' || lw === 'that' ? ' (This can be correct, so check.)' : ''), m[1]); }
    // double spaces (not at line starts, not newlines)
    re = /(\S)( {2,})(?=\S)/g;
    while ((m = re.exec(text))) push(m.index + 1, m.index + 1 + m[2].length, 'Spacing', 'Extra spaces between words.', ' ');
    // space before punctuation
    re = /(\S) +([,.;:!?])(?=\s|$)/g;
    while ((m = re.exec(text))) push(m.index + 1, m.index + m[0].length, 'Spacing', 'Remove the space before "' + m[2] + '".', m[2]);
    // missing space after punctuation
    re = /([\p{L}])([,;:])(?=[\p{L}])/gu;
    while ((m = re.exec(text))) push(m.index, m.index + 2, 'Spacing', 'Add a space after "' + m[2] + '".', m[1] + m[2] + ' ');
    re = /([\p{Ll}]{2,})([.!?])(\p{Lu})/gu;
    while ((m = re.exec(text))) push(m.index, m.index + m[0].length, 'Spacing', 'Add a space after the full stop.', m[1] + m[2] + ' ' + m[3]);
    // repeated punctuation
    re = /([!?]){2,}/g;
    while ((m = re.exec(text))) push(m.index, m.index + m[0].length, 'Punctuation', 'Repeated punctuation. One mark is usually enough.', m[1]);
    re = /(?<!\.)\.\.(?!\.)/g;
    while ((m = re.exec(text))) push(m.index, m.index + 2, 'Punctuation', 'Two full stops. Use one, or three for an ellipsis.', '.');
    re = /,,+/g;
    while ((m = re.exec(text))) push(m.index, m.index + m[0].length, 'Punctuation', 'Repeated commas.', ',');
    // capitalization: start of text and after sentence end
    re = /(^|[.!?]["')\]]?\s+|\n\s*)(\p{Ll})(\p{L}*)/gu;
    while ((m = re.exec(text))) {
      var word = m[2] + m[3], st = m.index + m[1].length;
      if (/^[a-z]+\.[a-z]/i.test(text.slice(st, st + 20)) && !/\s/.test(text.slice(st, st + word.length + 1).charAt(word.length))) { /* likely a domain */ }
      if (/^(e\.g|i\.e|etc|vs|approx|dept|est|fig|no)\b/i.test(text.slice(Math.max(0, m.index - 6), m.index + 1).trim()) && m[1].charAt(0) === '.') continue;
      if (m.index > 0 && /\b(e\.g|i\.e|vs|etc|mr|mrs|ms|dr|st|no)\.\s*$/i.test(text.slice(Math.max(0, m.index - 6), m.index + 1))) continue;
      push(st, st + word.length, 'Capitalization', 'Start a sentence with a capital letter.', m[2].toUpperCase() + m[3]);
    }
    // lowercase i
    re = /(^|[^\p{L}\p{N}'’.@/_-])i(?=(?:['’](?:m|ll|d|ve))?(?:[^\p{L}\p{N}.@/_-]|$))/gu;
    while ((m = re.exec(text))) push(m.index + m[1].length, m.index + m[1].length + 1, 'Capitalization', 'Write "I" as a capital letter.', 'I');
    // a / an
    re = /\b(a|an)\s+([\p{L}][\p{L}'-]*)/giu;
    while ((m = re.exec(text))) {
      var art = m[1], nxt = m[2], vs = startsVowelSound(nxt);
      if (nxt.length < 2 && !/^[aeiou]/i.test(nxt)) continue;
      if (art.toLowerCase() === 'a' && vs) push(m.index, m.index + art.length, 'Article', 'Use "an" before "' + nxt + '", which starts with a vowel sound.', art === 'A' ? 'An' : 'an');
      else if (art.toLowerCase() === 'an' && !vs) push(m.index, m.index + art.length, 'Article', 'Use "a" before "' + nxt + '", which starts with a consonant sound.', art === 'An' ? 'A' : 'a');
    }
    // commonly confused / misspelled
    CONFUSED.forEach(function (rule) {
      var r = new RegExp(rule[0].source, rule[0].flags);
      while ((m = r.exec(text))) {
        var rep = rule[1](m); if (m[0].charAt(0) === m[0].charAt(0).toUpperCase() && m[0].charAt(0) !== m[0].charAt(0).toLowerCase()) rep = rep.charAt(0).toUpperCase() + rep.slice(1);
        push(m.index, m.index + m[0].length, 'Word choice', rule[2], rep);
      }
    });
    // unbalanced brackets and quotes (reported once, no auto fix)
    [['(', ')', 'parentheses'], ['[', ']', 'square brackets']].forEach(function (p) {
      var o = (text.match(new RegExp('\\' + p[0], 'g')) || []).length, c = (text.match(new RegExp('\\' + p[1], 'g')) || []).length;
      if (o !== c) issues.push({ start: -1, end: -1, type: 'Punctuation', message: 'Unmatched ' + p[2] + ': ' + o + ' opening and ' + c + ' closing.', fix: null });
    });
    if (((text.match(/"/g) || []).length) % 2) issues.push({ start: -1, end: -1, type: 'Punctuation', message: 'There is an odd number of double quotation marks.', fix: null });
    // long sentences
    re = /[^.!?\n]+[.!?]*/g;
    while ((m = re.exec(text))) {
      var wc = (m[0].match(/[\p{L}\p{N}']+/gu) || []).length;
      if (wc > 40) issues.push({ start: m.index, end: m.index + m[0].length, type: 'Style', message: 'This sentence has ' + wc + ' words. Consider splitting it.', fix: null, soft: true });
    }
    // missing final punctuation
    var tr = text.replace(/\s+$/, '');
    if (tr.length > 25 && /[\p{L}\p{N}]$/u.test(tr) && !/\n/.test(tr.slice(-1))) {
      var lastLine = tr.split('\n').pop();
      if (lastLine.length > 25 && /\s/.test(lastLine)) issues.push({ start: tr.length, end: tr.length, type: 'Punctuation', message: 'The text does not end with punctuation.', fix: '.', soft: true });
    }
    // de-duplicate overlapping fixes and sort
    issues.sort(function (a, b) { return a.start - b.start || b.end - a.end; });
    var out = [], lastEnd = -2;
    issues.forEach(function (i) { if (i.start < 0 || i.start >= lastEnd || i.start === i.end) { out.push(i); if (i.start >= 0) lastEnd = Math.max(lastEnd, i.end); } });
    return out;
  };
  ST.register('grammar-checker', function (root) {
    var ta = ST.f.area({ label: 'Your text', placeholder: 'Type or paste text, then select Check text.', rows: 10 });
    var summary = h('div'), list = h('div'), shown = h('div', { class: 'preview', style: { display: 'block', whiteSpace: 'pre-wrap', lineHeight: 1.7, textAlign: 'left' } });
    var sample = 'i went to the store yesterday and and bought a apple.  We was hungry , so we ate it quick!! Their going to a event on friday. I could of stayed longer but it was alot of work.';
    function check() {
      var t = ta.val(); ST.clear(summary); ST.clear(list); ST.clear(shown);
      if (!t.trim()) { summary.appendChild(ST.msg('err', 'Type or paste some text first.')); return; }
      var issues = lib.checkGrammar(t);
      summary.appendChild(issues.length ? ST.msg('err', issues.length + (issues.length === 1 ? ' possible issue found' : ' possible issues found')) : ST.msg('ok', 'No issues found by these rules. That does not guarantee the text is error-free.'));
      var pos = 0;
      issues.forEach(function (i) {
        if (i.start < 0) return;
        shown.appendChild(document.createTextNode(t.slice(pos, i.start)));
        shown.appendChild(h('mark', { text: t.slice(i.start, i.end) || '¶', title: i.message, style: { background: i.soft ? 'color-mix(in srgb,var(--warn) 30%,transparent)' : 'color-mix(in srgb,var(--bad) 28%,transparent)', color: 'inherit', borderRadius: '4px', padding: '0 2px' } }));
        pos = i.end;
      });
      shown.appendChild(document.createTextNode(t.slice(pos)));
      issues.forEach(function (i) {
        var row = h('div', { style: { display: 'flex', gap: '10px', alignItems: 'flex-start', padding: '10px 0', borderBottom: '1px solid var(--line)' } },
          h('div', { style: { flex: 1, minWidth: 0 } }, h('b', { text: i.type, style: { fontSize: '.8rem', color: 'var(--accent)' } }), h('div', { text: i.message }),
            i.start >= 0 && i.end > i.start ? h('div', { class: 'hint', text: '“' + t.slice(i.start, i.end) + '”' + (i.fix != null ? '  →  “' + i.fix + '”' : '') }) : null));
        if (i.fix != null && i.start >= 0) row.appendChild(h('button', { class: 'btn sm', type: 'button', text: 'Apply fix', onclick: function () { ta.input.value = t.slice(0, i.start) + i.fix + t.slice(i.end); check(); } }));
        list.appendChild(row);
      });
    }
    root.appendChild(h('div', { class: 'cols' },
      h('div', { class: 'panel' }, ta.el, h('div', { class: 'actions' },
        h('button', { class: 'btn primary', type: 'button', onclick: check }, ST.icon('spell-check'), 'Check text'),
        h('button', { class: 'btn', type: 'button', onclick: function () { ta.input.value = sample; check(); } }, 'Try an example'),
        h('button', { class: 'btn', type: 'button', onclick: function () { ST.copy(ta.input.value, 'Text copied'); } }, ST.icon('copy'), 'Copy text')),
        h('p', { class: 'note warn', text: 'This is a rule-based checker, not advanced AI. It looks for common problems like repeated words, spacing, capitalization and some confused phrases. It can miss errors and sometimes flags text that is correct.' })),
      h('div', { class: 'panel' }, h('h3', { text: 'Results' }), summary, shown, list)));
  });
})();
