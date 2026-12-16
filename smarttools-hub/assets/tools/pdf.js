/* SmartTools Hub - PDF tools: PDF Merger, PDF Splitter, Image to PDF, PDF to Image, PDF Compressor, PDF Page Organizer.
   Uses pdf-lib (create/merge/split) and pdf.js (render pages). Everything runs locally in the browser. */
(function () {
  'use strict';
  var ST = window.ST, h = ST.h, lib = ST.lib = ST.lib || {};
  function panel(title) { var p = h('div', { class: 'panel' }); if (title) p.appendChild(h('h3', { text: title })); for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.appendChild(arguments[i]); return p; }
  function two(l, r, c) { return h('div', { class: 'cols ' + (c || '') }, l, r); }
  function pdfBlob(bytes) { return new Blob([bytes], { type: 'application/pdf' }); }

  /* ---------- helpers (pure ones are tested in Node) ---------- */
  // "1-3, 5, 8-10" -> [1,2,3,5,8,9,10]; throws a friendly Error on bad input.
  lib.parseRanges = function (str, max) {
    var out = [], parts = String(str).split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    if (!parts.length) throw new Error('Enter the pages you want, like 1-3, 5, 8-10.');
    parts.forEach(function (p) {
      var m = /^(\d+)\s*(?:-\s*(\d+))?$/.exec(p);
      if (!m) throw new Error('"' + p + '" is not a valid page or range. Use numbers like 1-3, 5, 8-10.');
      var a = +m[1], b = m[2] ? +m[2] : a;
      if (a < 1 || b < 1 || a > max || b > max) throw new Error('Page ' + (a > max || a < 1 ? a : b) + ' is outside this document, which has ' + max + (max === 1 ? ' page.' : ' pages.'));
      if (b < a) throw new Error('The range ' + p + ' goes backwards. Write it as ' + b + '-' + a + '.');
      for (var i = a; i <= b; i++) out.push(i);
    });
    return out;
  };
  // Groups of consecutive page numbers: [1,2,3,5] -> "1-3, 5"
  lib.describePages = function (pages) {
    var s = [], i = 0;
    while (i < pages.length) { var j = i; while (j + 1 < pages.length && pages[j + 1] === pages[j] + 1) j++; s.push(i === j ? '' + pages[i] : pages[i] + '-' + pages[j]); i = j + 1; }
    return s.join(', ');
  };
  var CRC = (function () { var t = [], c, n, k; for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  lib.crc32 = function (u8) { var c = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  // Minimal ZIP writer (no compression). files: [{name, data: Uint8Array}] -> Uint8Array
  lib.zip = function (files) {
    var enc = new TextEncoder(), chunks = [], central = [], offset = 0, d = new Date();
    var time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    function u16(v, a) { a.push(v & 255, (v >> 8) & 255); } function u32(v, a) { a.push(v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >> 24) & 255); }
    files.forEach(function (f) {
      var name = enc.encode(f.name), crc = lib.crc32(f.data), hd = [];
      u32(0x04034b50, hd); u16(20, hd); u16(0x0800, hd); u16(0, hd); u16(time, hd); u16(date, hd); u32(crc, hd); u32(f.data.length, hd); u32(f.data.length, hd); u16(name.length, hd); u16(0, hd);
      var cd = [];
      u32(0x02014b50, cd); u16(20, cd); u16(20, cd); u16(0x0800, cd); u16(0, cd); u16(time, cd); u16(date, cd); u32(crc, cd); u32(f.data.length, cd); u32(f.data.length, cd); u16(name.length, cd); u16(0, cd); u16(0, cd); u16(0, cd); u16(0, cd); u32(0, cd); u32(offset, cd);
      chunks.push(new Uint8Array(hd), name, f.data); central.push(new Uint8Array(cd), name);
      offset += hd.length + name.length + f.data.length;
    });
    var cSize = central.reduce(function (s, c) { return s + c.length; }, 0), end = [];
    u32(0x06054b50, end); u16(0, end); u16(0, end); u16(files.length, end); u16(files.length, end); u32(cSize, end); u32(offset, end); u16(0, end);
    var all = chunks.concat(central, [new Uint8Array(end)]), total = all.reduce(function (s, c) { return s + c.length; }, 0), out = new Uint8Array(total), p = 0;
    all.forEach(function (c) { out.set(c, p); p += c.length; });
    return out;
  };
  function friendlyPdfError(e, name) {
    var m = String(e && e.message || e);
    if (/encrypt/i.test(m) || (e && e.name === 'PasswordException')) return (name ? name + ' is' : 'This file is') + ' password-protected. Remove the password first, then try again.';
    if (/Failed to parse|Invalid PDF|No PDF header|InvalidPDF/i.test(m)) return (name ? name + ' does' : 'This file does') + ' not look like a valid PDF.';
    return (name ? name + ': ' : '') + m;
  }
  function loadLibDoc(buf, name) { return PDFLib.PDFDocument.load(buf).catch(function (e) { throw new Error(friendlyPdfError(e, name)); }); }
  function pdfjs() {
    if (!window.pdfjsLib) throw new Error('The PDF viewer component did not load. Check your connection and refresh.');
    pdfjsLib.GlobalWorkerOptions.workerSrc = (ST.base || '') + 'assets/vendor/pdf.worker.min.js';
    return pdfjsLib;
  }
  function openJs(buf, name) { return pdfjs().getDocument({ data: new Uint8Array(buf.slice(0)) }).promise.catch(function (e) { throw new Error(friendlyPdfError(e, name)); }); }
  function progress() { var bar = h('i'), el = h('div', { class: 'progress', hidden: true }, bar); return { el: el, set: function (p) { el.hidden = false; bar.style.width = Math.round(p * 100) + '%'; }, hide: function () { el.hidden = true; bar.style.width = '0'; } }; }
  function canvasOf(w, hh) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(hh)); return c; }
  function renderPage(doc, n, scale) {
    return doc.getPage(n).then(function (page) {
      var vp = page.getViewport({ scale: scale }), c = canvasOf(vp.width, vp.height), ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      return page.render({ canvasContext: ctx, viewport: vp }).promise.then(function () { return { canvas: c, w: vp.width / scale, h: vp.height / scale }; });
    });
  }
  // file list with reorder/remove. items: [{file, id}], extra(item, li) adds per-item content.
  function fileList(items, onChange, extra) {
    var ul = h('ul', { class: 'files' });
    function draw() {
      ST.clear(ul);
      items.forEach(function (it, i) {
        var li = h('li', null);
        if (extra) extra(it, li);
        li.appendChild(h('span', { class: 'nm', text: it.file.name, title: it.file.name }));
        li.appendChild(h('small', { text: (it.pages ? it.pages + (it.pages === 1 ? ' page • ' : ' pages • ') : '') + ST.bytes(it.file.size) }));
        li.appendChild(h('span', { class: 'mv' },
          h('button', { type: 'button', 'aria-label': 'Move up', disabled: i === 0, onclick: function () { var t = items[i]; items[i] = items[i - 1]; items[i - 1] = t; draw(); onChange(); } }, ST.icon('arrow-up')),
          h('button', { type: 'button', 'aria-label': 'Move down', disabled: i === items.length - 1, onclick: function () { var t = items[i]; items[i] = items[i + 1]; items[i + 1] = t; draw(); onChange(); } }, ST.icon('arrow-down')),
          h('button', { type: 'button', 'aria-label': 'Remove ' + it.file.name, onclick: function () { items.splice(i, 1); draw(); onChange(); } }, ST.icon('x'))));
        ul.appendChild(li);
      });
    }
    draw(); return { el: ul, redraw: draw };
  }
  function resultCard(blob, name, note) {
    var url = URL.createObjectURL(blob);
    return h('div', { class: 'msg ok', style: { display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' } }, h('span', { style: { flex: 1, minWidth: '180px' }, text: name + ' (' + ST.bytes(blob.size) + ')' + (note ? ' ' + note : '') }),
      h('button', { class: 'btn primary sm', type: 'button', onclick: function () { ST.download(blob, name); } }, ST.icon('download'), 'Download'),
      h('a', { class: 'btn sm', href: url, target: '_blank', rel: 'noopener' }, ST.icon('eye'), 'Preview'));
  }
  function pageCount(file) { return ST.readBuffer(file).then(function (buf) { return loadLibDoc(buf, file.name).then(function (d) { return { pages: d.getPageCount(), buf: buf }; }); }); }

  /* ====================== PDF MERGER ====================== */
  ST.register('pdf-merger', function (root) {
    var items = [], out = h('div'), msg = h('div'), btn;
    var list = fileList(items, upd), drop = ST.drop({ accept: '.pdf,application/pdf', multiple: true, label: 'Drop PDF files here', onFiles: add });
    var prog = progress();
    btn = h('button', { class: 'btn primary', type: 'button', disabled: true, onclick: merge }, ST.icon('combine'), 'Merge PDFs');
    root.appendChild(h('div', null, panel(null, drop, list.el, msg, h('div', { class: 'actions' }, btn, h('button', { class: 'btn', type: 'button', onclick: function () { items.length = 0; list.redraw(); upd(); ST.clear(out); } }, 'Clear all')), prog.el), h('div', { style: { marginTop: '16px' } }, out)));
    function add(files) {
      ST.clear(msg);
      files.reduce(function (p, f) {
        return p.then(function () { return pageCount(f).then(function (r) { items.push({ file: f, pages: r.pages, buf: r.buf }); }, function (e) { msg.appendChild(ST.msg('err', e.message)); }); });
      }, Promise.resolve()).then(function () { list.redraw(); upd(); });
    }
    function upd() { btn.disabled = items.length < 2; var t = items.reduce(function (s, i) { return s + i.pages; }, 0); if (items.length === 1) { ST.clear(msg); msg.appendChild(h('p', { class: 'hint', text: 'Add at least one more PDF to merge.' })); } else if (items.length > 1) { ST.clear(msg); msg.appendChild(h('p', { class: 'hint', text: items.length + ' files, ' + t + ' pages in total. Use the arrows to change the order.' })); } else ST.clear(msg); }
    function merge() {
      ST.clear(out); btn.disabled = true;
      PDFLib.PDFDocument.create().then(function (doc) {
        return items.reduce(function (p, it, i) {
          return p.then(function () { return loadLibDoc(it.buf, it.file.name).then(function (src) { return doc.copyPages(src, src.getPageIndices()); }).then(function (pgs) { pgs.forEach(function (pg) { doc.addPage(pg); }); prog.set((i + 1) / items.length); }); });
        }, Promise.resolve()).then(function () { return doc.save(); });
      }).then(function (bytes) {
        out.appendChild(resultCard(pdfBlob(bytes), 'merged.pdf', '• ' + items.reduce(function (s, i) { return s + i.pages; }, 0) + ' pages'));
      }, function (e) { out.appendChild(ST.msg('err', 'Could not merge: ' + e.message)); }).then(function () { prog.hide(); upd(); btn.disabled = items.length < 2; });
    }
  });

  /* ====================== PDF SPLITTER ====================== */
  ST.register('pdf-splitter', function (root) {
    var file = null, buf = null, pages = 0, out = h('div'), info = h('div'), prog = progress();
    var mode = ST.seg({ options: [['range', 'Extract pages'], ['each', 'Every page separately'], ['chunk', 'Split into parts']], value: 'range', onchange: paint });
    var rng = ST.f.text({ label: 'Pages to extract', value: '1-3', placeholder: '1-3, 5, 8-10', hint: 'Numbers and ranges separated by commas.' });
    var chunk = ST.f.num({ label: 'Pages per part', value: 5, min: 1, step: 1 });
    var rngBox = h('div', null, rng.el), chunkBox = h('div', null, chunk.el), controls = h('div', { hidden: true });
    var go = h('button', { class: 'btn primary', type: 'button', onclick: run }, ST.icon('scissors'), 'Split PDF');
    controls.appendChild(h('div', { class: 'field' }, h('span', { class: 'lbl', text: 'How to split' }), mode.el)); controls.appendChild(rngBox); controls.appendChild(chunkBox); controls.appendChild(h('div', { class: 'actions' }, go));
    var drop = ST.drop({ accept: '.pdf,application/pdf', label: 'Drop a PDF here', onFiles: function (f) { load(f[0]); } });
    root.appendChild(h('div', null, panel(null, drop, info, controls, prog.el), h('div', { style: { marginTop: '16px' } }, out)));
    function paint() { rngBox.hidden = mode.val() !== 'range'; chunkBox.hidden = mode.val() !== 'chunk'; }
    function load(f) {
      ST.clear(out); ST.clear(info); controls.hidden = true;
      pageCount(f).then(function (r) { file = f; buf = r.buf; pages = r.pages; info.appendChild(h('p', { class: 'msg ok', text: f.name + ': ' + pages + (pages === 1 ? ' page' : ' pages') + ' (' + ST.bytes(f.size) + ')' })); rng.input.value = pages > 1 ? '1-' + Math.min(3, pages) : '1'; controls.hidden = false; paint(); },
        function (e) { info.appendChild(ST.msg('err', e.message)); });
    }
    function make(src, idx) { return PDFLib.PDFDocument.create().then(function (d) { return d.copyPages(src, idx).then(function (pg) { pg.forEach(function (p) { d.addPage(p); }); return d.save(); }); }); }
    function run() {
      ST.clear(out); var base = ST.baseName(file.name), jobs = [];
      try {
        if (mode.val() === 'range') { var p = lib.parseRanges(rng.val(), pages); jobs.push({ name: base + '-pages-' + lib.describePages(p).replace(/, /g, '_') + '.pdf', idx: p.map(function (x) { return x - 1; }) }); }
        else if (mode.val() === 'each') { for (var i = 0; i < pages; i++) jobs.push({ name: base + '-page-' + (i + 1) + '.pdf', idx: [i] }); }
        else { var n = Math.floor(chunk.val()); if (!(n >= 1)) throw new Error('Enter a part size of at least 1 page.'); for (var s = 0; s < pages; s += n) { var idx = []; for (var k = s; k < Math.min(pages, s + n); k++) idx.push(k); jobs.push({ name: base + '-part-' + (jobs.length + 1) + '.pdf', idx: idx }); } }
      } catch (e) { out.appendChild(ST.msg('err', e.message)); return; }
      go.disabled = true; var results = [];
      loadLibDoc(buf, file.name).then(function (src) {
        return jobs.reduce(function (pr, j, i) { return pr.then(function () { return make(src, j.idx).then(function (bytes) { results.push({ name: j.name, bytes: bytes }); prog.set((i + 1) / jobs.length); }); }); }, Promise.resolve());
      }).then(function () {
        if (results.length > 1) out.appendChild(h('div', { class: 'actions', style: { marginBottom: '12px' } }, h('button', { class: 'btn primary', type: 'button', onclick: function () { ST.download(new Blob([lib.zip(results.map(function (r) { return { name: r.name, data: r.bytes }; }))], { type: 'application/zip' }), base + '-split.zip'); } }, ST.icon('archive'), 'Download all as ZIP (' + results.length + ' files)')));
        results.slice(0, 60).forEach(function (r) { out.appendChild(resultCard(pdfBlob(r.bytes), r.name)); });
        if (results.length > 60) out.appendChild(ST.msg('ok', 'Showing the first 60 files. The ZIP contains all ' + results.length + '.'));
      }, function (e) { out.appendChild(ST.msg('err', 'Could not split: ' + e.message)); }).then(function () { prog.hide(); go.disabled = false; });
    }
  });

  /* ====================== IMAGE TO PDF ====================== */
  var PAGES = { a4: [595.28, 841.89], letter: [612, 792] };
  lib.fitBox = function (iw, ih, bw, bh) { var s = Math.min(bw / iw, bh / ih); return { w: iw * s, h: ih * s, x: (bw - iw * s) / 2, y: (bh - ih * s) / 2 }; };
  ST.register('image-to-pdf', function (root) {
    var items = [], out = h('div'), msg = h('div'), prog = progress();
    var size = ST.f.select({ label: 'Page size', options: [['fit', 'Same as the image'], ['a4', 'A4'], ['letter', 'US Letter']], value: 'a4', oninput: function () { } });
    var orient = ST.f.select({ label: 'Orientation', options: [['auto', 'Automatic'], ['portrait', 'Portrait'], ['landscape', 'Landscape']] });
    var margin = ST.f.select({ label: 'Margin', options: [[0, 'None'], [18, 'Small'], [36, 'Medium']], value: 18 });
    var qual = ST.f.select({ label: 'Image quality', options: [['high', 'High (larger file)'], ['small', 'Smaller file']], hint: 'Smaller file shrinks big photos before adding them.' });
    var btn = h('button', { class: 'btn primary', type: 'button', disabled: true, onclick: make }, ST.icon('file-plus'), 'Create PDF');
    var list = fileList(items, upd, function (it, li) { li.appendChild(h('img', { src: it.thumb, alt: '' })); });
    var drop = ST.drop({ accept: 'image/*,.jpg,.jpeg,.png,.webp,.gif,.bmp', multiple: true, label: 'Drop images here', hint: 'JPG, PNG, WebP, GIF or BMP. Files stay on your device.', onFiles: add });
    root.appendChild(two(panel(null, drop, list.el, msg), panel('PDF settings', size.el, orient.el, margin.el, qual.el, h('div', { class: 'actions' }, btn), prog.el, out), 'a'));
    function add(files) {
      ST.clear(msg);
      files.reduce(function (p, f) { return p.then(function () { return ST.loadImage(f).then(function (img) { var c = canvasOf(80, 80 * img.naturalHeight / img.naturalWidth); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); items.push({ file: f, thumb: c.toDataURL('image/jpeg', .6) }); img.revokeObjectURL(); }, function (e) { msg.appendChild(ST.msg('err', f.name + ': ' + e.message)); }); }); }, Promise.resolve()).then(function () { list.redraw(); upd(); });
    }
    function upd() { btn.disabled = !items.length; }
    function toBytes(img, small, isPng) {
      var maxd = small ? 1600 : 4000, s = Math.min(1, maxd / Math.max(img.naturalWidth, img.naturalHeight)), c = canvasOf(img.naturalWidth * s, img.naturalHeight * s), ctx = c.getContext('2d');
      if (!isPng || small) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
      ctx.drawImage(img, 0, 0, c.width, c.height);
      var type = (isPng && !small) ? 'image/png' : 'image/jpeg';
      return ST.toBlob(c, type, small ? 0.72 : 0.92).then(function (b) { return ST.readBuffer(b).then(function (buf) { return { buf: buf, png: type === 'image/png', w: c.width, h: c.height }; }); });
    }
    function make() {
      ST.clear(out); btn.disabled = true; var small = qual.val() === 'small', mg = +margin.val();
      PDFLib.PDFDocument.create().then(function (doc) {
        return items.reduce(function (p, it, i) {
          return p.then(function () { return ST.loadImage(it.file); }).then(function (img) {
            var isPng = /png$/i.test(it.file.type) || /\.png$/i.test(it.file.name);
            return toBytes(img, small, isPng).then(function (r) { img.revokeObjectURL(); return (r.png ? doc.embedPng(r.buf) : doc.embedJpg(r.buf)).then(function (emb) {
              var W, H;
              if (size.val() === 'fit') { W = r.w + 2 * mg; H = r.h + 2 * mg; }
              else { var pg = PAGES[size.val()], o = orient.val(); var land = o === 'landscape' || (o === 'auto' && r.w > r.h); W = land ? pg[1] : pg[0]; H = land ? pg[0] : pg[1]; }
              var page = doc.addPage([W, H]), f = lib.fitBox(r.w, r.h, W - 2 * mg, H - 2 * mg);
              page.drawImage(emb, { x: mg + f.x, y: mg + f.y, width: f.w, height: f.h }); prog.set((i + 1) / items.length);
            }); });
          });
        }, Promise.resolve()).then(function () { return doc.save(); });
      }).then(function (bytes) { out.appendChild(resultCard(pdfBlob(bytes), 'images.pdf', '• ' + items.length + (items.length === 1 ? ' page' : ' pages'))); },
        function (e) { out.appendChild(ST.msg('err', 'Could not create the PDF: ' + e.message)); }).then(function () { prog.hide(); upd(); });
    }
  });

  /* ====================== PDF TO IMAGE ====================== */
  ST.register('pdf-to-image', function (root) {
    var file = null, buf = null, pages = 0, out = h('div'), info = h('div'), prog = progress(), controls = h('div', { hidden: true });
    var fmt = ST.f.select({ label: 'Image format', options: [['image/png', 'PNG (sharpest)'], ['image/jpeg', 'JPG (smaller)']] });
    var dpi = ST.f.select({ label: 'Resolution', options: [[100, 'Screen (100 dpi)'], [150, 'Standard (150 dpi)'], [200, 'High (200 dpi)'], [300, 'Print (300 dpi)']], value: 150 });
    var which = ST.f.text({ label: 'Pages', value: 'all', hint: 'Type "all" or ranges like 1-3, 5.' });
    var go = h('button', { class: 'btn primary', type: 'button', onclick: run }, ST.icon('file-output'), 'Convert to images');
    controls.appendChild(h('div', { class: 'grid3' }, fmt.el, dpi.el, which.el)); controls.appendChild(h('div', { class: 'actions' }, go));
    var drop = ST.drop({ accept: '.pdf,application/pdf', label: 'Drop a PDF here', onFiles: function (f) { load(f[0]); } });
    root.appendChild(h('div', null, panel(null, drop, info, controls, prog.el), h('div', { style: { marginTop: '16px' } }, out)));
    function load(f) {
      ST.clear(out); ST.clear(info); controls.hidden = true;
      ST.readBuffer(f).then(function (b) { return openJs(b, f.name).then(function (d) { file = f; buf = b; pages = d.numPages; info.appendChild(ST.msg('ok', f.name + ': ' + pages + (pages === 1 ? ' page' : ' pages'))); controls.hidden = false; d.destroy(); }); }).catch(function (e) { info.appendChild(ST.msg('err', e.message)); });
    }
    function run() {
      ST.clear(out); var list;
      try { list = /^\s*all\s*$/i.test(which.val()) ? Array.apply(null, Array(pages)).map(function (_, i) { return i + 1; }) : lib.parseRanges(which.val(), pages); } catch (e) { out.appendChild(ST.msg('err', e.message)); return; }
      var scale = (+dpi.val()) / 72, type = fmt.val(), ext = ST.extFor(type), base = ST.baseName(file.name), results = [], grid = h('div', { class: 'grid2' });
      if (list.length * scale * scale > 400) out.appendChild(ST.msg('err', 'That is a lot of large images. If your browser slows down, choose fewer pages or a lower resolution.'));
      go.disabled = true;
      openJs(buf, file.name).then(function (doc) {
        return list.reduce(function (p, n, i) {
          return p.then(function () { return renderPage(doc, n, scale); }).then(function (r) {
            return ST.toBlob(r.canvas, type, 0.92).then(function (blob) {
              var name = base + '-page-' + n + '.' + ext, url = URL.createObjectURL(blob); results.push({ name: name, blob: blob });
              grid.appendChild(h('div', { class: 'panel', style: { padding: '12px' } }, h('div', { class: 'preview' }, h('img', { src: url, alt: 'Page ' + n })), h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '10px', gap: '8px' } }, h('span', { class: 'hint', text: 'Page ' + n + ' • ' + r.canvas.width + '×' + r.canvas.height + ' • ' + ST.bytes(blob.size) }), h('button', { class: 'btn sm primary', type: 'button', onclick: function () { ST.download(blob, name); } }, ST.icon('download'), 'Download'))));
              r.canvas.width = r.canvas.height = 1; prog.set((i + 1) / list.length);
            });
          });
        }, Promise.resolve()).then(function () { doc.destroy(); });
      }).then(function () {
        if (results.length > 1) out.appendChild(h('div', { class: 'actions', style: { marginBottom: '12px' } }, h('button', { class: 'btn primary', type: 'button', onclick: function () { Promise.all(results.map(function (r) { return ST.readBuffer(r.blob).then(function (b) { return { name: r.name, data: new Uint8Array(b) }; }); })).then(function (fs) { ST.download(new Blob([lib.zip(fs)], { type: 'application/zip' }), base + '-images.zip'); }); } }, ST.icon('archive'), 'Download all as ZIP')));
        out.appendChild(grid);
      }, function (e) { out.appendChild(ST.msg('err', 'Could not convert: ' + e.message)); }).then(function () { prog.hide(); go.disabled = false; });
    }
  });

  /* ====================== PDF COMPRESSOR ====================== */
  ST.register('pdf-compressor', function (root) {
    var file = null, buf = null, info = h('div'), out = h('div'), prog = progress(), controls = h('div', { hidden: true });
    var method = ST.seg({ options: [['lossless', 'Lossless (keeps text)'], ['image', 'Smaller (pages as images)']], value: 'lossless', onchange: paint });
    var level = ST.f.select({ label: 'Strength', options: [['light', 'Light: 150 dpi, high quality'], ['balanced', 'Balanced: 120 dpi, good quality'], ['strong', 'Strong: 96 dpi, lower quality']], value: 'balanced' });
    var note = h('p', { class: 'note' }), lvlBox = h('div', null, level.el);
    var go = h('button', { class: 'btn primary', type: 'button', onclick: run }, ST.icon('file-down'), 'Compress PDF');
    controls.appendChild(h('div', { class: 'field' }, h('span', { class: 'lbl', text: 'Method' }), method.el)); controls.appendChild(lvlBox); controls.appendChild(note); controls.appendChild(h('div', { class: 'actions' }, go));
    var drop = ST.drop({ accept: '.pdf,application/pdf', label: 'Drop a PDF here', onFiles: function (f) { load(f[0]); } });
    root.appendChild(h('div', null, panel(null, drop, info, controls, prog.el), h('div', { style: { marginTop: '16px' } }, out)));
    function paint() {
      var l = method.val() === 'lossless'; lvlBox.hidden = l;
      note.textContent = l ? 'Re-saves the file with a more compact structure and removes document details. Text stays selectable, but files that are already well optimized may not shrink at all.'
        : 'Draws each page as an image and rebuilds the PDF. This usually shrinks scanned or image-heavy files a lot, but text will no longer be selectable or searchable and links are lost.';
    }
    function load(f) {
      ST.clear(out); ST.clear(info); controls.hidden = true;
      pageCount(f).then(function (r) { file = f; buf = r.buf; info.appendChild(ST.msg('ok', f.name + ': ' + r.pages + (r.pages === 1 ? ' page' : ' pages') + ', ' + ST.bytes(f.size))); controls.hidden = false; paint(); }, function (e) { info.appendChild(ST.msg('err', e.message)); });
    }
    function showResult(bytes, how) {
      var before = file.size, after = bytes.length;
      if (after > before * 0.99) {
        out.appendChild(ST.msg('err', 'This method could not make the file meaningfully smaller (' + ST.bytes(before) + ' before, ' + ST.bytes(after) + ' after), so no download is offered. ' + (method.val() === 'lossless' ? 'Try "Smaller (pages as images)" if you do not need selectable text.' : 'Try a stronger setting, or the file may already be well compressed.')));
        return;
      }
      out.appendChild(h('div', { class: 'tiles' }, ST.stat('Before', ST.bytes(before)), ST.stat('After', ST.bytes(after)), ST.stat('Saved', Math.round((1 - after / before) * 100) + '%', true)));
      out.appendChild(resultCard(pdfBlob(bytes), ST.baseName(file.name) + '-compressed.pdf', how));
    }
    function run() {
      ST.clear(out); go.disabled = true;
      var p;
      if (method.val() === 'lossless') {
        p = loadLibDoc(buf, file.name).then(function (d) { d.setTitle(''); d.setAuthor(''); d.setSubject(''); d.setKeywords([]); d.setProducer('SmartTools Hub'); d.setCreator(''); return d.save({ useObjectStreams: true }); }).then(function (b) { showResult(b, '• text kept'); });
      } else {
        var cfg = { light: { dpi: 150, q: 0.8 }, balanced: { dpi: 120, q: 0.65 }, strong: { dpi: 96, q: 0.5 } }[level.val()], scale = cfg.dpi / 72;
        p = openJs(buf, file.name).then(function (src) {
          return PDFLib.PDFDocument.create().then(function (doc) {
            var n = src.numPages, seq = Promise.resolve(), i;
            for (i = 1; i <= n; i++) (function (i) {
              seq = seq.then(function () { return renderPage(src, i, scale); }).then(function (r) {
                return ST.toBlob(r.canvas, 'image/jpeg', cfg.q).then(function (blob) { return ST.readBuffer(blob); }).then(function (b) { r.canvas.width = r.canvas.height = 1; return doc.embedJpg(b).then(function (img) { var pg = doc.addPage([r.w, r.h]); pg.drawImage(img, { x: 0, y: 0, width: r.w, height: r.h }); prog.set(i / n); }); });
              });
            })(i);
            return seq.then(function () { src.destroy(); doc.setProducer('SmartTools Hub'); return doc.save(); });
          });
        }).then(function (b) { showResult(b, '• pages are images'); });
      }
      p.catch(function (e) { out.appendChild(ST.msg('err', 'Could not compress: ' + e.message)); }).then(function () { prog.hide(); go.disabled = false; });
    }
  });

  /* ====================== PDF PAGE ORGANIZER ====================== */
  ST.register('pdf-organizer', function (root) {
    var file = null, buf = null, pages = [], info = h('div'), grid = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))', gap: '12px' } }), out = h('div'), prog = progress(), tools = h('div', { hidden: true });
    var save = h('button', { class: 'btn primary', type: 'button', onclick: build }, ST.icon('save'), 'Save new PDF');
    tools.appendChild(h('div', { class: 'actions', style: { marginBottom: '14px' } }, save,
      h('button', { class: 'btn', type: 'button', onclick: function () { pages.reverse(); draw(); } }, ST.icon('arrow-up-down'), 'Reverse order'),
      h('button', { class: 'btn', type: 'button', onclick: function () { pages.forEach(function (p) { p.rot = (p.rot + 90) % 360; }); draw(); } }, ST.icon('rotate-cw'), 'Rotate all'),
      h('button', { class: 'btn', type: 'button', onclick: function () { pages = pages.map(function (p, i) { return { i: i, rot: 0, del: false, thumb: p.thumb }; }).sort(function (a, b) { return a.i - b.i; }); draw(); } }, 'Reset')));
    var drop = ST.drop({ accept: '.pdf,application/pdf', label: 'Drop a PDF here', onFiles: function (f) { load(f[0]); } });
    root.appendChild(h('div', null, panel(null, drop, info, tools, grid, prog.el), h('div', { style: { marginTop: '16px' } }, out)));
    function load(f) {
      ST.clear(out); ST.clear(info); ST.clear(grid); tools.hidden = true; pages = [];
      ST.readBuffer(f).then(function (b) {
        return openJs(b, f.name).then(function (doc) {
          file = f; buf = b; var n = doc.numPages; info.appendChild(ST.msg('ok', f.name + ': ' + n + (n === 1 ? ' page' : ' pages') + '. Loading previews…'));
          if (n > 300) throw new Error('This tool supports documents up to 300 pages. Split the file first.');
          var seq = Promise.resolve();
          for (var i = 1; i <= n; i++) (function (i) { seq = seq.then(function () { return renderPage(doc, i, 0.3); }).then(function (r) { pages.push({ i: i - 1, rot: 0, del: false, thumb: r.canvas }); if (i % 6 === 0 || i === n) { prog.set(i / n); } }); })(i);
          return seq.then(function () { doc.destroy(); prog.hide(); tools.hidden = false; ST.clear(info); info.appendChild(ST.msg('ok', f.name + ': ' + n + (n === 1 ? ' page' : ' pages') + ', ' + ST.bytes(f.size) + '. Rearrange, rotate or remove pages, then save.')); draw(); });
        });
      }).catch(function (e) { ST.clear(info); info.appendChild(ST.msg('err', e.message)); prog.hide(); });
    }
    function draw() {
      ST.clear(grid);
      pages.forEach(function (p, k) {
        var c = document.createElement('canvas'); c.width = p.thumb.width; c.height = p.thumb.height; c.getContext('2d').drawImage(p.thumb, 0, 0);
        c.style.cssText = 'max-width:100%;height:auto;transition:transform .2s;transform:rotate(' + p.rot + 'deg);' + (p.rot % 180 ? 'max-height:120px;width:auto;' : '') + (p.del ? 'opacity:.25;filter:grayscale(1)' : '');
        var btn = function (icon, label, fn, dis) { return h('button', { class: 'mini', type: 'button', 'aria-label': label + ' page ' + (p.i + 1), title: label, disabled: dis, onclick: fn }, ST.icon(icon)); };
        grid.appendChild(h('div', { style: { border: '1px solid ' + (p.del ? 'var(--bad)' : 'var(--line)'), borderRadius: '12px', padding: '8px', background: 'var(--surface)', textAlign: 'center' } },
          h('div', { style: { height: '150px', display: 'grid', placeItems: 'center', overflow: 'hidden' } }, c),
          h('div', { class: 'hint', text: 'Page ' + (p.i + 1) + (p.del ? ' (removed)' : ''), style: { margin: '6px 0' } }),
          h('div', { style: { display: 'flex', gap: '4px', justifyContent: 'center', flexWrap: 'wrap' } },
            btn('arrow-left', 'Move earlier', function () { var t = pages[k]; pages[k] = pages[k - 1]; pages[k - 1] = t; draw(); }, k === 0), btn('arrow-right', 'Move later', function () { var t = pages[k]; pages[k] = pages[k + 1]; pages[k + 1] = t; draw(); }, k === pages.length - 1),
            btn('rotate-ccw', 'Rotate left', function () { p.rot = (p.rot + 270) % 360; draw(); }), btn('rotate-cw', 'Rotate right', function () { p.rot = (p.rot + 90) % 360; draw(); }),
            btn(p.del ? 'undo-2' : 'trash-2', p.del ? 'Restore' : 'Remove', function () { p.del = !p.del; draw(); }))));
      });
      var left = pages.filter(function (p) { return !p.del; }).length; save.disabled = !left; save.lastChild.textContent = 'Save new PDF (' + left + (left === 1 ? ' page' : ' pages') + ')';
    }
    function build() {
      ST.clear(out); save.disabled = true;
      var keep = pages.filter(function (p) { return !p.del; });
      loadLibDoc(buf, file.name).then(function (src) {
        return PDFLib.PDFDocument.create().then(function (doc) {
          return doc.copyPages(src, keep.map(function (p) { return p.i; })).then(function (cp) {
            cp.forEach(function (pg, i) { if (keep[i].rot) pg.setRotation(PDFLib.degrees(((pg.getRotation().angle || 0) + keep[i].rot) % 360)); doc.addPage(pg); });
            return doc.save();
          });
        });
      }).then(function (b) { out.appendChild(resultCard(pdfBlob(b), ST.baseName(file.name) + '-organized.pdf', '• ' + keep.length + (keep.length === 1 ? ' page' : ' pages'))); },
        function (e) { out.appendChild(ST.msg('err', 'Could not save: ' + e.message)); }).then(function () { save.disabled = false; });
    }
  });
})();
