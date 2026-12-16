/* SmartTools Hub - shared helpers. Every tool page loads this first. */
(function () {
  'use strict';
  var ST = window.ST = window.ST || {};
  var tools = ST.tools = {};
  var uid = 0;

  /* ---------- storage (works even if localStorage is blocked) ---------- */
  ST.load = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  ST.save = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

  /* ---------- DOM ---------- */
  ST.h = function (tag, props) {
    var el = document.createElement(tag);
    if (props) for (var k in props) {
      var v = props[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k in el && k !== 'list' && k !== 'type' && k !== 'form') { try { el[k] = v; } catch (e) { el.setAttribute(k, v); } }
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  };
  function add(el, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) c.forEach(function (x) { add(el, x); });
    else el.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c)));
  }
  var h = ST.h;
  ST.icon = function (n) { return h('i', { class: 'icon-' + n, 'aria-hidden': 'true' }); };
  ST.clear = function (el) { while (el.firstChild) el.removeChild(el.firstChild); return el; };
  ST.esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  /* ---------- feedback ---------- */
  var toastEl, toastT;
  ST.toast = function (m) {
    if (!toastEl) { toastEl = h('div', { class: 'toast', role: 'status' }); document.body.appendChild(toastEl); }
    toastEl.textContent = m; toastEl.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('on'); }, 2600);
  };
  ST.msg = function (kind, text) { return h('div', { class: 'msg ' + kind, role: kind === 'err' ? 'alert' : 'status', text: text }); };

  /* ---------- numbers and text ---------- */
  ST.cur = ST.load('st:cur', 'USD');
  ST.money = function (n, dec) {
    if (!isFinite(n)) return '—';
    try { return new Intl.NumberFormat('en-US', { style: 'currency', currency: ST.cur, minimumFractionDigits: dec == null ? 2 : dec, maximumFractionDigits: dec == null ? 2 : dec }).format(n); }
    catch (e) { return (dec === 0 ? Math.round(n) : n.toFixed(2)); }
  };
  ST.num = function (n, d) { return isFinite(n) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: d == null ? 2 : d }).format(n) : '—'; };
  ST.pct = function (n, d) { return isFinite(n) ? ST.num(n, d == null ? 2 : d) + '%' : '—'; };
  ST.bytes = function (n) {
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB';
    return (n / 1048576).toFixed(2) + ' MB';
  };
  ST.val = function (input) { var v = parseFloat(String(input.value).replace(/,/g, '')); return isFinite(v) ? v : NaN; };
  ST.months = function (m) {
    if (!isFinite(m)) return '—';
    var y = Math.floor(m / 12), r = Math.round(m - y * 12);
    if (r === 12) { y++; r = 0; }
    return (y ? y + (y === 1 ? ' year' : ' years') : '') + (y && r ? ' ' : '') + (r || !y ? r + (r === 1 ? ' month' : ' months') : '');
  };

  /* ---------- files ---------- */
  ST.download = function (data, name, type) {
    var blob = data instanceof Blob ? data : new Blob([data], { type: type || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = h('a', { href: url, download: name });
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
  };
  ST.copy = function (text, okMsg) {
    function fallback() {
      var t = h('textarea', { value: text, style: { position: 'fixed', opacity: 0 } });
      document.body.appendChild(t); t.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) { }
      t.remove(); ST.toast(ok ? (okMsg || 'Copied') : 'Could not copy. Select the text and copy it manually.');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { ST.toast(okMsg || 'Copied'); }, fallback);
    else fallback();
  };
  ST.readBuffer = function (file) {
    return new Promise(function (res, rej) {
      if (file.arrayBuffer) return file.arrayBuffer().then(res, rej);
      var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; r.readAsArrayBuffer(file);
    });
  };
  ST.loadImage = function (file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () { img.revokeObjectURL = function () { URL.revokeObjectURL(url); }; res(img); };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('This file could not be read as an image. Try a JPG, PNG or WebP file.')); };
      img.src = url;
    });
  };
  ST.toBlob = function (canvas, type, q) {
    return new Promise(function (res, rej) {
      canvas.toBlob(function (b) { b ? res(b) : rej(new Error('Your browser could not create that file type.')); }, type, q);
    });
  };
  ST.extFor = function (type) { return type === 'image/jpeg' ? 'jpg' : type === 'image/webp' ? 'webp' : 'png'; };
  ST.baseName = function (name) { return String(name).replace(/\.[^.]+$/, ''); };

  /* drop zone: opts {accept, multiple, label, hint, onFiles(files[])} */
  ST.drop = function (o) {
    var id = 'f' + (++uid);
    var input = h('input', { type: 'file', id: id, class: 'sr', accept: o.accept || '', multiple: !!o.multiple });
    var zone = h('div', { class: 'drop' },
      ST.icon('upload-cloud'),
      h('b', { text: o.label || (o.multiple ? 'Drop files here' : 'Drop a file here') }),
      h('p', { text: o.hint || 'or choose from your device. Files stay on your device.' }),
      h('button', { class: 'btn primary', type: 'button', onclick: function () { input.click(); } }, ST.icon('folder-open'), o.multiple ? 'Choose files' : 'Choose file'),
      input);
    function take(list) {
      var files = Array.prototype.slice.call(list || []);
      if (!o.multiple) files = files.slice(0, 1);
      if (o.accept) {
        var acc = o.accept.split(',').map(function (s) { return s.trim().toLowerCase(); });
        files = files.filter(function (f) {
          var n = f.name.toLowerCase(), t = (f.type || '').toLowerCase();
          return acc.some(function (a) { return a[0] === '.' ? n.slice(-a.length) === a : a.slice(-2) === '/*' ? t.indexOf(a.slice(0, -1)) === 0 : t === a; });
        });
      }
      if (files.length) o.onFiles(files); else ST.toast('That file type is not supported here.');
    }
    input.addEventListener('change', function () { take(input.files); input.value = ''; });
    ['dragenter', 'dragover'].forEach(function (e) { zone.addEventListener(e, function (ev) { ev.preventDefault(); zone.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function (e) { zone.addEventListener(e, function (ev) { ev.preventDefault(); zone.classList.remove('over'); }); });
    zone.addEventListener('drop', function (ev) { take(ev.dataTransfer && ev.dataTransfer.files); });
    return zone;
  };

  /* ---------- form controls. Each returns {el, input, val()} ---------- */
  function wrap(label, control, hint, id) {
    return h('div', { class: 'field' }, label ? h('label', { for: id, text: label }) : null, control, hint ? h('p', { class: 'hint', text: hint }) : null);
  }
  function mk(o, type) {
    var id = 'c' + (++uid);
    var input = h('input', { type: type, id: id, value: o.value == null ? '' : o.value, min: o.min, max: o.max, step: o.step || (type === 'number' ? 'any' : null), placeholder: o.placeholder, inputMode: type === 'number' ? 'decimal' : null, autocomplete: 'off', maxLength: o.maxLength });
    if (type === 'range' && o.value != null) input.value = o.value; /* value must be set after min/max, or it is clamped to 0-100 */
    var control = input;
    if (o.prefix || o.suffix) control = h('div', { class: 'inp' }, o.prefix ? h('span', { text: o.prefix }) : null, input, o.suffix ? h('span', { text: o.suffix }) : null);
    if (o.oninput) input.addEventListener('input', o.oninput);
    return { el: wrap(o.label, control, o.hint, id), input: input, val: function () { return type === 'number' ? ST.val(input) : input.value; } };
  }
  ST.f = {
    num: function (o) { return mk(o, 'number'); },
    text: function (o) { return mk(o, o.type || 'text'); },
    date: function (o) { return mk(o, 'date'); },
    color: function (o) { var r = mk(o, 'color'); return r; },
    range: function (o) {
      var r = mk(o, 'range'), out = h('span', { class: 'hint', text: '' });
      function show() { out.textContent = (o.format ? o.format(r.input.value) : r.input.value); }
      r.input.addEventListener('input', show); show();
      r.el.querySelector('label').appendChild(h('span', { style: { float: 'right', fontWeight: 600, color: 'var(--muted)' } }, out));
      return r;
    },
    area: function (o) {
      var id = 'c' + (++uid), t = h('textarea', { id: id, value: o.value || '', placeholder: o.placeholder, rows: o.rows || 6, spellcheck: o.spellcheck !== false });
      if (o.oninput) t.addEventListener('input', o.oninput);
      return { el: wrap(o.label, t, o.hint, id), input: t, val: function () { return t.value; } };
    },
    select: function (o) {
      var id = 'c' + (++uid), s = h('select', { id: id });
      o.options.forEach(function (op) {
        var v = Array.isArray(op) ? op[0] : op, l = Array.isArray(op) ? op[1] : op;
        s.appendChild(h('option', { value: v, text: l }));
      });
      if (o.value != null) s.value = o.value;
      if (o.oninput) s.addEventListener('change', o.oninput);
      return { el: wrap(o.label, s, o.hint, id), input: s, val: function () { return s.value; } };
    },
    check: function (o) {
      var id = 'c' + (++uid), c = h('input', { type: 'checkbox', id: id, checked: !!o.checked });
      if (o.oninput) c.addEventListener('change', o.oninput);
      return { el: h('label', { class: 'check', for: id }, c, o.label), input: c, val: function () { return c.checked; } };
    }
  };
  /* segmented button group: opts {options:[[v,label]], value, onchange} -> {el, val(), set(v)} */
  ST.seg = function (o) {
    var cur = o.value, el = h('div', { class: 'seg', role: 'group' });
    function paint() { Array.prototype.forEach.call(el.children, function (b) { var on = b.getAttribute('data-v') === String(cur); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); }
    o.options.forEach(function (op) {
      el.appendChild(h('button', { type: 'button', 'data-v': op[0], text: op[1], onclick: function () { cur = op[0]; paint(); o.onchange && o.onchange(cur); } }));
    });
    paint();
    return { el: el, val: function () { return cur; }, set: function (v) { cur = v; paint(); } };
  };
  ST.stat = function (label, value, hero) { return h('div', { class: 'stat' + (hero ? ' hero' : '') }, h('small', { text: label }), h('b', { text: value })); };

  /* currency picker for finance tools */
  var CUR = [['USD', 'US dollar ($)'], ['EUR', 'Euro (€)'], ['GBP', 'British pound (£)'], ['JMD', 'Jamaican dollar (J$)'], ['CAD', 'Canadian dollar'], ['AUD', 'Australian dollar'], ['NGN', 'Nigerian naira'], ['GHS', 'Ghanaian cedi'], ['KES', 'Kenyan shilling'], ['ZAR', 'South African rand'], ['INR', 'Indian rupee'], ['PHP', 'Philippine peso'], ['MXN', 'Mexican peso'], ['BRL', 'Brazilian real'], ['JPY', 'Japanese yen']];
  ST.currencyPicker = function (onchange) {
    var s = ST.f.select({ label: 'Currency', options: CUR, value: ST.cur, oninput: function () { ST.cur = s.val(); ST.save('st:cur', ST.cur); onchange && onchange(); } });
    return s.el;
  };

  /* ---------- scripts loaded on demand ---------- */
  ST.script = function (src) {
    return new Promise(function (res, rej) {
      var s = h('script', { src: src, onload: res, onerror: function () { rej(new Error('Could not load a required file.')); } });
      document.head.appendChild(s);
    });
  };

  /* ---------- registry and page boot ---------- */
  ST.register = function (slug, fn) { tools[slug] = fn; };
  ST.debounce = function (fn, ms) { var t; return function () { var a = arguments, c = this; clearTimeout(t); t = setTimeout(function () { fn.apply(c, a); }, ms || 120); }; };

  function setTheme(d) {
    document.documentElement.setAttribute('data-theme', d ? 'dark' : 'light');
    var b = document.getElementById('theme'); if (b) { ST.clear(b); b.appendChild(ST.icon(d ? 'sun' : 'moon')); }
    ST.save('st:theme', d ? 'dark' : 'light');
  }
  ST.initChrome = function () {
    var t = ST.load('st:theme', null);
    setTheme(t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches);
    var tb = document.getElementById('theme'); if (tb) tb.onclick = function () { setTheme(document.documentElement.getAttribute('data-theme') !== 'dark'); };
    var m = document.getElementById('menu'), d = document.getElementById('drawer');
    if (m && d) m.onclick = function () { var o = d.classList.toggle('on'); m.setAttribute('aria-expanded', o); };
  };
  ST.mountTool = function () {
    var root = document.getElementById('tool'); if (!root) return;
    var slug = root.getAttribute('data-slug');
    // recents + favorites
    var rec = ST.load('str', []); rec = [slug].concat(rec.filter(function (s) { return s !== slug; })).slice(0, 4); ST.save('str', rec);
    var fb = document.getElementById('favtool');
    function paintFav() {
      var f = ST.load('stf', []).indexOf(slug) > -1; fb.classList.toggle('on', f); fb.setAttribute('aria-pressed', f);
      ST.clear(fb); fb.appendChild(ST.icon('star')); fb.appendChild(document.createTextNode(f ? 'Saved' : 'Save'));
    }
    if (fb) { fb.onclick = function () { var l = ST.load('stf', []); l = l.indexOf(slug) > -1 ? l.filter(function (s) { return s !== slug; }) : l.concat(slug); ST.save('stf', l); paintFav(); }; paintFav(); }
    var fn = tools[slug];
    if (!fn) { root.appendChild(ST.msg('err', 'This tool failed to load. Please refresh the page.')); return; }
    try { ST.clear(root); fn(root); } catch (e) { console.error(e); root.appendChild(ST.msg('err', 'Something went wrong starting this tool: ' + e.message)); }
  };
  document.addEventListener('DOMContentLoaded', function () { ST.initChrome(); if (document.getElementById('tool')) ST.mountTool(); });
})();
