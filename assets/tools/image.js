/* SmartTools Hub - image tools: Image Compressor, Image Resizer, Image Converter, Color Palette Generator,
   Thumbnail Creator, Meme Generator, Photo Collage Maker. All processing happens on a canvas in the browser. */
(function () {
  'use strict';
  var ST = window.ST, h = ST.h, lib = ST.lib = ST.lib || {};
  function panel(title) { var p = h('div', { class: 'panel' }); if (title) p.appendChild(h('h3', { text: title })); for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.appendChild(arguments[i]); return p; }
  function two(l, r, c) { return h('div', { class: 'cols ' + (c || '') }, l, r); }
  var ACCEPT = 'image/*,.jpg,.jpeg,.png,.webp,.gif,.bmp,.avif';
  var MAX_PIXELS = 120e6; // guard against canvases the browser cannot allocate

  /* ====================== shared helpers ====================== */
  function newCanvas(w, hh) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(hh)); return c; }
  lib.scaleToFit = function (w, hh, maxDim) { if (!maxDim || Math.max(w, hh) <= maxDim) return { w: w, h: hh }; var s = maxDim / Math.max(w, hh); return { w: Math.max(1, Math.round(w * s)), h: Math.max(1, Math.round(hh * s)) }; };
  function typeLabel(t) { return { 'image/jpeg': 'JPG', 'image/png': 'PNG', 'image/webp': 'WebP', 'image/gif': 'GIF', 'image/bmp': 'BMP', 'image/avif': 'AVIF' }[t] || (t || '').replace('image/', '').toUpperCase() || 'image'; }
  function encode(img, w, hh, type, q, bg) {
    if (w * hh > MAX_PIXELS) return Promise.reject(new Error('That size is too large for your browser. Choose smaller dimensions.'));
    var c = newCanvas(w, hh), ctx = c.getContext('2d');
    if (type === 'image/jpeg') { ctx.fillStyle = bg || '#ffffff'; ctx.fillRect(0, 0, c.width, c.height); }
    ctx.imageSmoothingQuality = 'high'; ctx.drawImage(img, 0, 0, c.width, c.height);
    return ST.toBlob(c, type, q).then(function (b) {
      if (type === 'image/webp' && b.type !== 'image/webp') throw new Error('Your browser cannot create WebP files. Choose JPG or PNG.');
      return b;
    });
  }
  function thumbOf(img, size) { var s = Math.min(1, size / Math.max(img.naturalWidth, img.naturalHeight)), c = newCanvas(img.naturalWidth * s, img.naturalHeight * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .6); }
  function zipAndDownload(results, name) {
    Promise.all(results.map(function (r) { return ST.readBuffer(r.blob).then(function (b) { return { name: r.name, data: new Uint8Array(b) }; }); })).then(function (files) {
      if (!lib.zip) { return ST.toast('ZIP is not available on this page.'); }
      ST.download(new Blob([lib.zip(files)], { type: 'application/zip' }), name);
    });
  }
  // minimal store-only zip (same as the PDF tools use) so this file works on its own
  if (!lib.zip) {
    var CRC = (function () { var t = [], c, n, k; for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
    var crc32 = function (u8) { var c = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
    lib.zip = function (files) {
      var enc = new TextEncoder(), chunks = [], central = [], offset = 0, d = new Date(), time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
      function u16(v, a) { a.push(v & 255, (v >> 8) & 255); } function u32(v, a) { a.push(v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >> 24) & 255); }
      files.forEach(function (f) {
        var name = enc.encode(f.name), crc = crc32(f.data), hd = [], cd = [];
        u32(0x04034b50, hd); u16(20, hd); u16(0x0800, hd); u16(0, hd); u16(time, hd); u16(date, hd); u32(crc, hd); u32(f.data.length, hd); u32(f.data.length, hd); u16(name.length, hd); u16(0, hd);
        u32(0x02014b50, cd); u16(20, cd); u16(20, cd); u16(0x0800, cd); u16(0, cd); u16(time, cd); u16(date, cd); u32(crc, cd); u32(f.data.length, cd); u32(f.data.length, cd); u16(name.length, cd); u16(0, cd); u16(0, cd); u16(0, cd); u16(0, cd); u32(0, cd); u32(offset, cd);
        chunks.push(new Uint8Array(hd), name, f.data); central.push(new Uint8Array(cd), name); offset += hd.length + name.length + f.data.length;
      });
      var cs = central.reduce(function (s, c) { return s + c.length; }, 0), end = [];
      u32(0x06054b50, end); u16(0, end); u16(0, end); u16(files.length, end); u16(files.length, end); u32(cs, end); u32(offset, end); u16(0, end);
      var all = chunks.concat(central, [new Uint8Array(end)]), out = new Uint8Array(all.reduce(function (s, c) { return s + c.length; }, 0)), p = 0;
      all.forEach(function (c) { out.set(c, p); p += c.length; }); return out;
    };
  }

  // Batch tool scaffold used by Compressor and Converter. cfg.process(file, img) -> Promise<{blob,name,note}>
  function batchTool(root, cfg) {
    var items = [], results = [], out = h('div'), prog = h('div', { class: 'progress', hidden: true }, h('i')), busy = false, zipBtn;
    var drop = ST.drop({ accept: ACCEPT, multiple: true, label: 'Drop images here', hint: 'JPG, PNG, WebP, GIF or BMP. Files stay on your device.', onFiles: function (fs) { fs.forEach(function (f) { items.push(f); }); run(); } });
    var controls = cfg.controls(run);
    zipBtn = h('button', { class: 'btn', type: 'button', hidden: true, onclick: function () { zipAndDownload(results.filter(function (r) { return r && r.blob; }), cfg.zipName); } }, ST.icon('archive'), 'Download all as ZIP');
    root.appendChild(two(panel(null, drop, h('div', { style: { marginTop: '16px' } }, controls), h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: function () { items = []; run(); } }, 'Clear all'))), panel('Results', prog, out, h('div', { class: 'actions', style: { marginTop: '12px' } }, zipBtn)), 'b'));
    function run() {
      if (busy) { return setTimeout(run, 300); }
      busy = true; results = []; ST.clear(out); zipBtn.hidden = true;
      if (!items.length) { out.appendChild(h('p', { class: 'hint', text: 'Add images to see results here.' })); busy = false; prog.hidden = true; return; }
      prog.hidden = false;
      items.reduce(function (p, f, i) {
        return p.then(function () { return ST.loadImage(f); }).then(function (img) {
          return cfg.process(f, img).then(function (r) { img.revokeObjectURL(); results[i] = r; row(f, img, r); }, function (e) { img.revokeObjectURL(); row(f, img, { error: e.message }); });
        }, function (e) { row(f, null, { error: e.message }); }).then(function () { prog.firstChild.style.width = Math.round((i + 1) / items.length * 100) + '%'; });
      }, Promise.resolve()).then(function () { busy = false; prog.hidden = true; prog.firstChild.style.width = '0'; zipBtn.hidden = results.filter(function (r) { return r && r.blob; }).length < 2; });
    }
    function row(f, img, r) {
      var li = h('div', { style: { display: 'flex', gap: '12px', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--line)', flexWrap: 'wrap' } });
      if (img) li.appendChild(h('img', { src: thumbOf(img, 90), alt: '', style: { width: '56px', height: '56px', objectFit: 'cover', borderRadius: '10px', background: 'var(--surface)' } }));
      var info = h('div', { style: { flex: 1, minWidth: '160px' } }, h('div', { text: f.name, style: { fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '260px' } }));
      if (r.error) { info.appendChild(h('div', { class: 'hint', text: r.error, style: { color: 'var(--bad)' } })); li.appendChild(info); }
      else {
        info.appendChild(h('div', { class: 'hint', text: r.summary })); if (r.note) info.appendChild(h('div', { class: 'hint', text: r.note, style: { color: r.warn ? 'var(--warn)' : 'var(--muted)', fontWeight: 600 } }));
        li.appendChild(info);
        if (r.blob) { li.appendChild(h('button', { class: 'btn sm primary', type: 'button', onclick: function () { ST.download(r.blob, r.name); } }, ST.icon('download'), 'Download')); }
      }
      out.appendChild(li);
    }
    run();
  }

  /* ====================== IMAGE COMPRESSOR ====================== */
  ST.register('image-compressor', function (root) {
    var fmt = ST.f.select({ label: 'Output format', options: [['same', 'Keep the same format'], ['image/jpeg', 'JPG (smallest for photos)'], ['image/webp', 'WebP (small, modern)']], value: 'same' });
    var q = ST.f.range({ label: 'Quality', min: 10, max: 100, value: 75, format: function (v) { return v + '%'; }, hint: 'Lower quality means a smaller file. Applies to JPG and WebP.' });
    var dim = ST.f.select({ label: 'Largest side', options: [[0, 'Keep original size'], [4096, '4096 px'], [2560, '2560 px'], [1920, '1920 px (Full HD)'], [1280, '1280 px'], [1024, '1024 px'], [800, '800 px']], value: 0 });
    batchTool(root, {
      zipName: 'compressed-images.zip',
      controls: function (run) { var deb = ST.debounce(run, 400); [fmt.input, dim.input].forEach(function (i) { i.addEventListener('change', run); }); q.input.addEventListener('input', deb); return h('div', null, fmt.el, q.el, dim.el, h('p', { class: 'note', text: 'PNG files are lossless, so quality does not change their size. To shrink a PNG, lower its dimensions or choose WebP or JPG.' })); },
      process: function (f, img) {
        var type = fmt.val() === 'same' ? (/^image\/(jpeg|png|webp)$/.test(f.type) ? f.type : 'image/jpeg') : fmt.val(), s = lib.scaleToFit(img.naturalWidth, img.naturalHeight, +dim.val());
        return encode(img, s.w, s.h, type, +q.val() / 100).then(function (blob) {
          var saved = f.size ? Math.round((1 - blob.size / f.size) * 100) : 0, larger = blob.size >= f.size;
          return { blob: larger ? null : blob, name: ST.baseName(f.name) + '-compressed.' + ST.extFor(type), summary: ST.bytes(f.size) + ' → ' + ST.bytes(blob.size) + ' (' + s.w + '×' + s.h + ')' + (larger ? '' : '  • ' + saved + '% smaller'),
            note: larger ? 'This result is not smaller than the original, so no download is offered. Lower the quality, reduce the size, or keep the original.' : null, warn: larger };
        });
      }
    });
  });

  /* ====================== IMAGE CONVERTER ====================== */
  ST.register('image-converter', function (root) {
    var fmt = ST.f.select({ label: 'Convert to', options: [['image/png', 'PNG'], ['image/jpeg', 'JPG'], ['image/webp', 'WebP']], value: 'image/jpeg' });
    var q = ST.f.range({ label: 'Quality (JPG and WebP)', min: 40, max: 100, value: 92, format: function (v) { return v + '%'; } });
    var bg = ST.f.color({ label: 'Background for transparent areas (JPG)', value: '#ffffff' });
    batchTool(root, {
      zipName: 'converted-images.zip',
      controls: function (run) { var deb = ST.debounce(run, 400); fmt.input.addEventListener('change', run); q.input.addEventListener('input', deb); bg.input.addEventListener('input', deb); return h('div', null, fmt.el, q.el, bg.el); },
      process: function (f, img) {
        var type = fmt.val();
        return encode(img, img.naturalWidth, img.naturalHeight, type, +q.val() / 100, bg.val()).then(function (blob) {
          return { blob: blob, name: ST.baseName(f.name) + '.' + ST.extFor(type), summary: typeLabel(f.type) + ' ' + ST.bytes(f.size) + ' → ' + typeLabel(type) + ' ' + ST.bytes(blob.size) + ' (' + img.naturalWidth + '×' + img.naturalHeight + ')' };
        });
      }
    });
  });

  /* ====================== IMAGE RESIZER ====================== */
  ST.register('image-resizer', function (root) {
    var img = null, file = null, out = h('div'), prev = h('div', { class: 'preview' }), info = h('div'), controls = h('div', { hidden: true });
    var mode = ST.seg({ options: [['px', 'Pixels'], ['pct', 'Percent']], value: 'px', onchange: function () { paint(); sync('w'); } });
    var w = ST.f.num({ label: 'Width (px)', min: 1, step: 1, oninput: function () { sync('w'); } }), hh = ST.f.num({ label: 'Height (px)', min: 1, step: 1, oninput: function () { sync('h'); } });
    var pct = ST.f.num({ label: 'Scale (%)', value: 50, min: 1, max: 1000, step: 1, oninput: function () { sync('p'); } });
    var lock = ST.f.check({ label: 'Keep the proportions', checked: true });
    var fmt = ST.f.select({ label: 'Save as', options: [['same', 'Same format'], ['image/jpeg', 'JPG'], ['image/png', 'PNG'], ['image/webp', 'WebP']] });
    var q = ST.f.range({ label: 'Quality (JPG and WebP)', min: 40, max: 100, value: 92, format: function (v) { return v + '%'; } });
    var pxBox = h('div', { class: 'grid2 keep' }, w.el, hh.el), pctBox = h('div', null, pct.el), dimNote = h('p', { class: 'hint' });
    var go = h('button', { class: 'btn primary', type: 'button', onclick: run }, ST.icon('scaling'), 'Resize image');
    controls.appendChild(h('div', { class: 'field' }, h('span', { class: 'lbl', text: 'Resize by' }), mode.el)); [pxBox, pctBox, lock.el, dimNote, fmt.el, q.el].forEach(function (e) { controls.appendChild(e); }); controls.appendChild(h('div', { class: 'actions' }, go));
    var drop = ST.drop({ accept: ACCEPT, label: 'Drop an image here', onFiles: function (f) { load(f[0]); } });
    root.appendChild(two(panel(null, drop, info, controls), panel('Result', prev, out), 'b'));
    function paint() { pxBox.hidden = mode.val() !== 'px'; pctBox.hidden = mode.val() !== 'pct'; lock.el.hidden = mode.val() !== 'px'; }
    function target() {
      var ow = img.naturalWidth, oh = img.naturalHeight;
      if (mode.val() === 'pct') { var s = pct.val() / 100; return { w: Math.round(ow * s), h: Math.round(oh * s) }; }
      return { w: Math.round(w.val()), h: Math.round(hh.val()) };
    }
    function sync(src) {
      if (!img) return; var ow = img.naturalWidth, oh = img.naturalHeight;
      if (mode.val() === 'px' && lock.val()) { if (src === 'w' && w.val() > 0) hh.input.value = Math.round(w.val() * oh / ow); else if (src === 'h' && hh.val() > 0) w.input.value = Math.round(hh.val() * ow / oh); }
      var t = target(); dimNote.textContent = isFinite(t.w) && isFinite(t.h) ? 'New size: ' + t.w + ' × ' + t.h + ' px (original ' + ow + ' × ' + oh + ')' : '';
    }
    function load(f) {
      ST.clear(out); ST.clear(info); ST.clear(prev); controls.hidden = true;
      ST.loadImage(f).then(function (i) { if (img) img.revokeObjectURL(); img = i; file = f; w.input.value = i.naturalWidth; hh.input.value = i.naturalHeight; prev.appendChild(h('img', { src: i.src, alt: 'Original image' })); info.appendChild(ST.msg('ok', f.name + ': ' + i.naturalWidth + ' × ' + i.naturalHeight + ' px, ' + ST.bytes(f.size))); controls.hidden = false; paint(); sync('w'); }, function (e) { info.appendChild(ST.msg('err', e.message)); });
    }
    function run() {
      ST.clear(out); var t = target();
      if (!(t.w >= 1 && t.h >= 1)) { out.appendChild(ST.msg('err', 'Enter a width and height of at least 1 pixel.')); return; }
      var type = fmt.val() === 'same' ? (/^image\/(jpeg|png|webp)$/.test(file.type) ? file.type : 'image/png') : fmt.val();
      encode(img, t.w, t.h, type, +q.val() / 100).then(function (blob) {
        var name = ST.baseName(file.name) + '-' + t.w + 'x' + t.h + '.' + ST.extFor(type);
        out.appendChild(h('div', { class: 'msg ok', style: { display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' } }, h('span', { style: { flex: 1 }, text: t.w + ' × ' + t.h + ' px, ' + ST.bytes(blob.size) }), h('button', { class: 'btn primary sm', type: 'button', onclick: function () { ST.download(blob, name); } }, ST.icon('download'), 'Download')));
        ST.clear(prev); prev.appendChild(h('img', { src: URL.createObjectURL(blob), alt: 'Resized image' }));
      }, function (e) { out.appendChild(ST.msg('err', e.message)); });
    }
  });

  /* ====================== COLOR PALETTE ====================== */
  lib.hexToRgb = function (hex) { var m = /^#?([0-9a-f]{6})$/i.exec(hex); if (!m) return null; var n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  lib.rgbToHex = function (r, g, b) { return '#' + [r, g, b].map(function (x) { x = Math.max(0, Math.min(255, Math.round(x))); return (x < 16 ? '0' : '') + x.toString(16); }).join(''); };
  lib.rgbToHsl = function (r, g, b) {
    r /= 255; g /= 255; b /= 255; var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, hh = 0, s = 0, d = mx - mn;
    if (d) { s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh *= 60; }
    return [hh, s * 100, l * 100];
  };
  lib.hslToRgb = function (hh, s, l) {
    hh = ((hh % 360) + 360) % 360; s = Math.max(0, Math.min(100, s)) / 100; l = Math.max(0, Math.min(100, l)) / 100;
    var c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((hh / 60) % 2 - 1)), m = l - c / 2, r, g, b;
    if (hh < 60) { r = c; g = x; b = 0; } else if (hh < 120) { r = x; g = c; b = 0; } else if (hh < 180) { r = 0; g = c; b = x; } else if (hh < 240) { r = 0; g = x; b = c; } else if (hh < 300) { r = x; g = 0; b = c; } else { r = c; g = 0; b = x; }
    return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
  };
  function hsl(hh, s, l) { var c = lib.hslToRgb(hh, s, l); return lib.rgbToHex(c[0], c[1], c[2]); }
  lib.harmony = function (hex, type) {
    var rgb = lib.hexToRgb(hex) || [29, 99, 237], p = lib.rgbToHsl(rgb[0], rgb[1], rgb[2]), H = p[0], S = Math.max(p[1], 25), L = Math.min(Math.max(p[2], 30), 65);
    var base = lib.rgbToHex(rgb[0], rgb[1], rgb[2]);
    switch (type) {
      case 'analogous': return [hsl(H - 30, S, L), hsl(H - 15, S, L), base, hsl(H + 15, S, L), hsl(H + 30, S, L)];
      case 'complementary': return [base, hsl(H, S, Math.min(92, L + 28)), hsl(H, 12, 94), hsl(H + 180, S, Math.max(15, L - 20)), hsl(H + 180, S, L)];
      case 'triadic': return [base, hsl(H + 120, S, L), hsl(H + 240, S, L), hsl(H, S, Math.min(90, L + 30)), hsl(H, 10, 95)];
      case 'split': return [base, hsl(H + 150, S, L), hsl(H + 210, S, L), hsl(H, S, Math.min(90, L + 30)), hsl(H, 10, 95)];
      case 'tetradic': return [base, hsl(H + 90, S, L), hsl(H + 180, S, L), hsl(H + 270, S, L), hsl(H, 10, 95)];
      default: return [hsl(H, S, 18), hsl(H, S, 32), base, hsl(H, S, 68), hsl(H, S, 88)]; // monochrome
    }
  };
  // Median-cut extraction. pixels: flat RGBA Uint8ClampedArray.
  lib.extractColors = function (data, n) {
    var px = [], i; for (i = 0; i < data.length; i += 4) if (data[i + 3] > 128) px.push([data[i], data[i + 1], data[i + 2]]);
    if (!px.length) return [];
    var boxes = [px];
    while (boxes.length < n) {
      var bi = 0, br = -1;
      boxes.forEach(function (b, k) { if (b.length < 2) return; var rg = range(b); if (rg.size === 0) return; if (rg.size * Math.log(b.length + 1) > br) { br = rg.size * Math.log(b.length + 1); bi = k; } });
      if (br < 0) break; var b = boxes[bi]; if (b.length < 2) break; var rg2 = range(b), ch = rg2.ch; b.sort(function (x, y) { return x[ch] - y[ch]; });
      // split at the middle of the widest color range (keeps distinct colors apart); fall back to the median
      var cut = (b[0][ch] + b[b.length - 1][ch]) / 2, mid = 0; while (mid < b.length && b[mid][ch] <= cut) mid++;
      if (mid === 0 || mid === b.length) mid = b.length >> 1;
      boxes.splice(bi, 1, b.slice(0, mid), b.slice(mid));
    }
    function range(b) { var mn = [255, 255, 255], mx = [0, 0, 0]; b.forEach(function (p) { for (var c = 0; c < 3; c++) { if (p[c] < mn[c]) mn[c] = p[c]; if (p[c] > mx[c]) mx[c] = p[c]; } }); var r = [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]], ch = r[0] >= r[1] && r[0] >= r[2] ? 0 : r[1] >= r[2] ? 1 : 2; return { ch: ch, size: r[ch] }; }
    return boxes.sort(function (a, b) { return b.length - a.length; }).map(function (b) { var s = [0, 0, 0]; b.forEach(function (p) { s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; }); return lib.rgbToHex(s[0] / b.length, s[1] / b.length, s[2] / b.length); });
  };
  lib.textOn = function (hex) { var c = lib.hexToRgb(hex) || [0, 0, 0], l = (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255; return l > .6 ? '#10182a' : '#ffffff'; };
  ST.register('color-palette', function (root) {
    var colors = [], src = ST.seg({ options: [['base', 'From a color'], ['random', 'Random'], ['photo', 'From a photo']], value: 'base', onchange: function () { paint(); gen(); } });
    var base = ST.f.color({ label: 'Base color', value: '#1d63ed', oninput: function () { gen(); } });
    var hex = ST.f.text({ label: 'or type a HEX code', value: '#1d63ed', maxLength: 7, oninput: function () { if (lib.hexToRgb(hex.val())) { base.input.value = hex.val().replace(/^#?/, '#'); gen(); } } });
    var type = ST.f.select({ label: 'Color harmony', options: [['analogous', 'Analogous (neighbors)'], ['complementary', 'Complementary'], ['triadic', 'Triadic'], ['split', 'Split complementary'], ['tetradic', 'Tetradic'], ['mono', 'Monochrome shades']], value: 'analogous', oninput: function () { gen(); } });
    var baseBox = h('div', null, h('div', { class: 'grid2 keep' }, base.el, hex.el), type.el), randBox = h('div', null, h('p', { class: 'hint', text: 'Generate a fresh palette that works well together.' })), photoBox = h('div', null);
    var photoCount = ST.f.range({ label: 'Number of colors', min: 3, max: 8, value: 5, oninput: function () { if (photoImg) gen(); }, format: function (v) { return v + ' colors'; } });
    var photoImg = null;
    photoBox.appendChild(ST.drop({ accept: ACCEPT, label: 'Drop a photo here', hint: 'The main colors are picked from it on your device.', onFiles: function (f) { ST.loadImage(f[0]).then(function (i) { photoImg = i; gen(); }, function (e) { ST.toast(e.message); }); } })); photoBox.appendChild(photoCount.el);
    var sw = h('div', { class: 'palette' }), codes = h('div');
    function paint() { baseBox.hidden = src.val() !== 'base'; randBox.hidden = src.val() !== 'random'; photoBox.hidden = src.val() !== 'photo'; }
    function gen() {
      var m = src.val();
      if (m === 'base') colors = lib.harmony(base.val(), type.val());
      else if (m === 'random') { var hh = Math.random() * 360, kinds = ['analogous', 'complementary', 'triadic', 'split', 'tetradic']; colors = lib.harmony(hsl(hh, 55 + Math.random() * 30, 45 + Math.random() * 15), kinds[Math.floor(Math.random() * kinds.length)]); }
      else if (photoImg) { var s = lib.scaleToFit(photoImg.naturalWidth, photoImg.naturalHeight, 120), c = newCanvas(s.w, s.h), ctx = c.getContext('2d'); ctx.drawImage(photoImg, 0, 0, c.width, c.height); colors = lib.extractColors(ctx.getImageData(0, 0, c.width, c.height).data, Math.round(photoCount.val())); }
      else colors = [];
      draw();
    }
    function draw() {
      ST.clear(sw); ST.clear(codes);
      if (!colors.length) { sw.appendChild(h('p', { class: 'hint', text: 'Add a photo to see its colors.' })); return; }
      colors.forEach(function (c) { var rgb = lib.hexToRgb(c); sw.appendChild(h('button', { class: 'swatch', type: 'button', title: 'Copy ' + c, 'aria-label': 'Copy ' + c, style: { background: c, color: lib.textOn(c) }, onclick: function () { ST.copy(c.toUpperCase(), c.toUpperCase() + ' copied'); } }, c.toUpperCase())); });
      codes.appendChild(h('div', { class: 'scroll', style: { marginTop: '14px' } }, h('table', { class: 'tbl' }, h('thead', null, h('tr', null, ['HEX', 'RGB', 'HSL'].map(function (x) { return h('th', { text: x }); }))), h('tbody', null, colors.map(function (c) { var r = lib.hexToRgb(c), p = lib.rgbToHsl(r[0], r[1], r[2]); return h('tr', null, h('td', { text: c.toUpperCase() }), h('td', { text: r.join(', ') }), h('td', { text: Math.round(p[0]) + ', ' + Math.round(p[1]) + '%, ' + Math.round(p[2]) + '%' })); })))));
    }
    function exportPng() {
      var cw = 200, c = newCanvas(cw * colors.length, 260), ctx = c.getContext('2d');
      colors.forEach(function (col, i) { ctx.fillStyle = col; ctx.fillRect(i * cw, 0, cw, 260); ctx.fillStyle = lib.textOn(col); ctx.font = '700 22px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(col.toUpperCase(), i * cw + cw / 2, 232); });
      c.toBlob(function (b) { b && ST.download(b, 'palette.png'); });
    }
    root.appendChild(two(panel('Choose', h('div', { class: 'field' }, src.el), baseBox, randBox, photoBox, h('div', { class: 'actions' }, h('button', { class: 'btn primary', type: 'button', onclick: gen }, ST.icon('shuffle'), 'Generate new'))),
      panel('Your palette', sw, codes, h('div', { class: 'actions', style: { marginTop: '14px' } },
        h('button', { class: 'btn', type: 'button', onclick: function () { if (colors.length) ST.copy(colors.map(function (c) { return c.toUpperCase(); }).join(', '), 'HEX codes copied'); } }, ST.icon('copy'), 'Copy HEX list'),
        h('button', { class: 'btn', type: 'button', onclick: function () { if (colors.length) ST.copy(':root {\n' + colors.map(function (c, i) { return '  --color-' + (i + 1) + ': ' + c + ';'; }).join('\n') + '\n}', 'CSS copied'); } }, ST.icon('code'), 'Copy as CSS'),
        h('button', { class: 'btn', type: 'button', onclick: function () { if (colors.length) exportPng(); } }, ST.icon('download'), 'Download PNG'))), 'b'));
    paint(); gen();
  });

  /* ====================== DESIGN CANVAS (Thumbnail Creator + YouTube Thumbnail Designer) ====================== */
  var FONTS = [['impact', "Impact, 'Arial Black', 'Haettenschweiler', sans-serif", 'Impact style (bold)'], ['arial', "'Arial Black', Arial, sans-serif", 'Arial Black'], ['helv', "'Helvetica Neue', Arial, sans-serif", 'Clean sans-serif'], ['georgia', "Georgia, 'Times New Roman', serif", 'Serif'], ['mono', "'Courier New', monospace", 'Typewriter']];
  var FONT_CSS = {}; FONTS.forEach(function (f) { FONT_CSS[f[0]] = f[1]; });
  var GRADS = [['#1d63ed', '#7c4dff'], ['#ff512f', '#f09819'], ['#11998e', '#38ef7d'], ['#0f2027', '#2c5364'], ['#ee0979', '#ff6a00'], ['#141e30', '#243b55'], ['#f7971e', '#ffd200'], ['#232526', '#414345']];
  lib.wrapLines = function (ctx, text, maxW) {
    var out = [];
    String(text).split('\n').forEach(function (para) {
      var words = para.split(/\s+/).filter(Boolean), line = '';
      if (!words.length) { out.push(''); return; }
      words.forEach(function (w) { var t = line ? line + ' ' + w : w; if (ctx.measureText(t).width <= maxW || !line) line = t; else { out.push(line); line = w; } });
      out.push(line);
    });
    return out;
  };
  function drawBgImage(ctx, img, W, H, dim, zoom, ox, oy) {
    var s = Math.max(W / img.naturalWidth, H / img.naturalHeight) * (zoom || 1), w = img.naturalWidth * s, hh = img.naturalHeight * s;
    ctx.drawImage(img, (W - w) / 2 + (ox || 0) * (w - W) / 2, (H - hh) / 2 + (oy || 0) * (hh - H) / 2, w, hh);
    if (dim > 0) { ctx.fillStyle = 'rgba(0,0,0,' + dim + ')'; ctx.fillRect(0, 0, W, H); }
  }
  // Draws one text layer. t = {text, font, size(% of height), color, stroke, strokeW, x, y (% center), align, bold, upper, bgBox, boxColor, shadow, width(% of canvas)}
  function drawText(ctx, W, H, t) {
    if (!t.text || !t.text.trim()) return;
    var size = H * t.size / 100, txt = t.upper ? t.text.toUpperCase() : t.text;
    ctx.font = (t.bold === false ? '400 ' : '800 ') + size + 'px ' + FONT_CSS[t.font]; ctx.textBaseline = 'middle'; ctx.textAlign = t.align; ctx.lineJoin = 'round'; ctx.miterLimit = 2;
    var maxW = W * (t.width || 90) / 100, lines = lib.wrapLines(ctx, txt, maxW), lh = size * 1.12, totalH = lines.length * lh, cx = W * t.x / 100, cy = H * t.y / 100;
    var wMax = 0; lines.forEach(function (l) { wMax = Math.max(wMax, ctx.measureText(l).width); });
    var left = t.align === 'left' ? cx : t.align === 'right' ? cx - wMax : cx - wMax / 2;
    if (t.bgBox) { var pad = size * 0.28; ctx.fillStyle = t.boxColor || '#ff2d55'; ctx.fillRect(left - pad, cy - totalH / 2 - pad * .6, wMax + pad * 2, totalH + pad * 1.2); }
    lines.forEach(function (l, i) {
      var y = cy - totalH / 2 + lh * i + lh / 2;
      if (t.shadow) { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = size * .18; ctx.shadowOffsetY = size * .06; ctx.fillStyle = t.color; ctx.fillText(l, cx, y); ctx.restore(); }
      if (t.strokeW > 0) { ctx.strokeStyle = t.stroke; ctx.lineWidth = size * t.strokeW / 100; ctx.strokeText(l, cx, y); }
      ctx.fillStyle = t.color; ctx.fillText(l, cx, y);
    });
  }
  lib.drawDesign = function (ctx, W, H, s) {
    // background
    if (s.bgType === 'photo' && s.bgImg) drawBgImage(ctx, s.bgImg, W, H, s.dim, s.zoom, s.ox, s.oy);
    else if (s.bgType === 'gradient') { var a = s.angle * Math.PI / 180, dx = Math.cos(a), dy = Math.sin(a), len = Math.abs(W * dx) + Math.abs(H * dy), g = ctx.createLinearGradient(W / 2 - dx * len / 2, H / 2 - dy * len / 2, W / 2 + dx * len / 2, H / 2 + dy * len / 2); g.addColorStop(0, s.c1); g.addColorStop(1, s.c2); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    else { ctx.fillStyle = s.c1; ctx.fillRect(0, 0, W, H); }
    // cutout subject (with optional outline glow)
    if (s.subjectImg) {
      var im = s.subjectImg, sc = (H * s.subjectScale / 100) / im.naturalHeight, sw = im.naturalWidth * sc, shh = im.naturalHeight * sc, x = W * s.subjectX / 100 - sw / 2, y = H * s.subjectY / 100 - shh / 2;
      ctx.save();
      if (s.subjectGlow) { ctx.shadowColor = s.glowColor; ctx.shadowBlur = H * .035; for (var k = 0; k < 3; k++) ctx.drawImage(im, x, y, sw, shh); } else ctx.shadowBlur = 0;
      ctx.restore(); ctx.drawImage(im, x, y, sw, shh);
    }
    (s.texts || []).forEach(function (t) { drawText(ctx, W, H, t); });
    // badge
    if (s.badge && s.badge.text) {
      var b = s.badge, r = H * b.size / 100 / 2, bx = W * b.x / 100, by = H * b.y / 100;
      ctx.save(); ctx.translate(bx, by); ctx.rotate(b.rotate * Math.PI / 180);
      ctx.fillStyle = b.color; ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = r * .2; ctx.shadowOffsetY = r * .08;
      if (b.shape === 'circle') { ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); } else { var bw = r * 2.6; roundRect(ctx, -bw / 2, -r * .62, bw, r * 1.24, r * .2); ctx.fill(); }
      ctx.restore(); ctx.save(); ctx.translate(bx, by); ctx.rotate(b.rotate * Math.PI / 180);
      var fs = r * (b.shape === 'circle' ? .6 : .72); ctx.font = '800 ' + fs + 'px ' + FONT_CSS.impact; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = b.textColor;
      var lines = lib.wrapLines(ctx, b.text.toUpperCase(), r * (b.shape === 'circle' ? 1.6 : 2.3)); lines.forEach(function (l, i) { ctx.fillText(l, 0, (i - (lines.length - 1) / 2) * fs * 1.05); }); ctx.restore();
    }
  };
  function roundRect(ctx, x, y, w, hh, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + hh, r); ctx.arcTo(x + w, y + hh, x, y + hh, r); ctx.arcTo(x, y + hh, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function textControls(title, t, upd, o) {
    o = o || {};
    var txt = ST.f.area({ label: title, value: t.text, rows: o.rows || 2, oninput: function () { t.text = txt.val(); upd(); } });
    var font = ST.f.select({ label: 'Font', options: FONTS.map(function (f) { return [f[0], f[2]]; }), value: t.font, oninput: function () { t.font = font.val(); upd(); } });
    var size = ST.f.range({ label: 'Size', min: 3, max: 40, step: 0.5, value: t.size, oninput: function () { t.size = +size.val(); upd(); }, format: function (v) { return v + '%'; } });
    var x = ST.f.range({ label: 'Horizontal position', min: 0, max: 100, value: t.x, oninput: function () { t.x = +x.val(); upd(); }, format: function (v) { return v + '%'; } }), y = ST.f.range({ label: 'Vertical position', min: 0, max: 100, value: t.y, oninput: function () { t.y = +y.val(); upd(); }, format: function (v) { return v + '%'; } });
    var width = ST.f.range({ label: 'Text width', min: 20, max: 100, value: t.width, oninput: function () { t.width = +width.val(); upd(); }, format: function (v) { return v + '%'; } });
    var col = ST.f.color({ label: 'Text', value: t.color, oninput: function () { t.color = col.val(); upd(); } }), st = ST.f.color({ label: 'Outline', value: t.stroke, oninput: function () { t.stroke = st.val(); upd(); } });
    var sw = ST.f.range({ label: 'Outline thickness', min: 0, max: 30, value: t.strokeW, oninput: function () { t.strokeW = +sw.val(); upd(); }, format: function (v) { return v + '%'; } });
    var al = ST.seg({ options: [['left', 'Left'], ['center', 'Center'], ['right', 'Right']], value: t.align, onchange: function (v) { t.align = v; upd(); } });
    var up = ST.f.check({ label: 'UPPERCASE', checked: t.upper, oninput: function () { t.upper = up.val(); upd(); } }), sh = ST.f.check({ label: 'Soft shadow', checked: t.shadow, oninput: function () { t.shadow = sh.val(); upd(); } });
    var box = ST.f.check({ label: 'Colored box behind text', checked: t.bgBox, oninput: function () { t.bgBox = box.val(); upd(); } }), bc = ST.f.color({ label: 'Box color', value: t.boxColor || '#ff2d55', oninput: function () { t.boxColor = bc.val(); upd(); } });
    var det = h('details', null, h('summary', { text: 'More text options', style: { cursor: 'pointer', fontWeight: 700, margin: '4px 0 12px' } }), font.el, x.el, y.el, width.el, h('div', { class: 'field' }, h('span', { class: 'lbl', text: 'Alignment' }), al.el), h('div', { class: 'grid2 keep' }, col.el, st.el), sw.el, h('div', { class: 'grid2' }, up.el, sh.el), h('div', { class: 'grid2 keep' }, box.el, bc.el));
    return h('div', { style: { borderTop: '1px solid var(--line)', paddingTop: '14px', marginTop: '10px' } }, txt.el, size.el, det);
  }
  function designer(root, cfg) {
    var s = { bgType: 'gradient', c1: GRADS[0][0], c2: GRADS[0][1], angle: 135, bgImg: null, dim: 0.25, zoom: 1, ox: 0, oy: 0, subjectImg: null, subjectScale: 90, subjectX: 76, subjectY: 55, subjectGlow: !!cfg.glow, glowColor: '#ffffff', texts: cfg.texts, badge: cfg.badge };
    var W = cfg.w, H = cfg.h, canvas = h('canvas'), prev = h('div', { class: 'preview' }, canvas), sizeInfo = h('div', { class: 'hint', style: { marginTop: '8px' } }), guide = null, guideBox = h('div');
    var preset = cfg.presets ? ST.f.select({ label: 'Size', options: cfg.presets.map(function (p, i) { return [i, p[0] + ' (' + p[1] + '×' + p[2] + ')']; }).concat([['custom', 'Custom size']]), value: 0, oninput: function () { setSize(); } }) : null;
    var cw = ST.f.num({ label: 'Width', value: W, min: 100, max: 4000, step: 1, oninput: function () { setSize(); } }), ch = ST.f.num({ label: 'Height', value: H, min: 100, max: 4000, step: 1, oninput: function () { setSize(); } });
    var customBox = h('div', { class: 'grid2 keep', hidden: true }, cw.el, ch.el);
    function setSize() {
      if (!preset) return; var v = preset.val();
      if (v === 'custom') { customBox.hidden = false; W = Math.min(4000, Math.max(100, Math.round(cw.val()) || 1000)); H = Math.min(4000, Math.max(100, Math.round(ch.val()) || 1000)); }
      else { customBox.hidden = true; W = cfg.presets[+v][1]; H = cfg.presets[+v][2]; cw.input.value = W; ch.input.value = H; }
      render();
    }
    var bgSeg = ST.seg({ options: [['gradient', 'Gradient'], ['solid', 'Solid'], ['photo', 'Photo']], value: 'gradient', onchange: function (v) { s.bgType = v; paintBg(); render(); } });
    var c1 = ST.f.color({ label: 'Color 1', value: s.c1, oninput: function () { s.c1 = c1.val(); render(); } }), c2 = ST.f.color({ label: 'Color 2', value: s.c2, oninput: function () { s.c2 = c2.val(); render(); } });
    var ang = ST.f.range({ label: 'Gradient angle', min: 0, max: 360, value: 135, oninput: function () { s.angle = +ang.val(); render(); }, format: function (v) { return v + '°'; } });
    var presetsRow = h('div', { class: 'chips', style: { marginBottom: '12px' } }); GRADS.forEach(function (g) { presetsRow.appendChild(h('button', { type: 'button', class: 'chip', 'aria-label': 'Gradient ' + g[0] + ' to ' + g[1], style: { background: 'linear-gradient(135deg,' + g[0] + ',' + g[1] + ')', width: '44px', height: '30px', borderColor: 'transparent' }, onclick: function () { s.c1 = g[0]; s.c2 = g[1]; c1.input.value = g[0]; c2.input.value = g[1]; render(); } })); });
    var dim = ST.f.range({ label: 'Darken the photo', min: 0, max: 80, value: 25, oninput: function () { s.dim = dim.val() / 100; render(); }, format: function (v) { return v + '%'; } });
    var zoom = ST.f.range({ label: 'Photo zoom', min: 100, max: 300, value: 100, oninput: function () { s.zoom = zoom.val() / 100; render(); }, format: function (v) { return v + '%'; } });
    var ox = ST.f.range({ label: 'Photo left / right', min: -100, max: 100, value: 0, oninput: function () { s.ox = ox.val() / 100; render(); }, format: function (v) { return v; } }), oy = ST.f.range({ label: 'Photo up / down', min: -100, max: 100, value: 0, oninput: function () { s.oy = oy.val() / 100; render(); }, format: function (v) { return v; } });
    var photoBox = h('div', { hidden: true }, ST.drop({ accept: ACCEPT, label: 'Drop a background photo', onFiles: function (f) { ST.loadImage(f[0]).then(function (i) { s.bgImg = i; render(); }, function (e) { ST.toast(e.message); }); } }), dim.el, zoom.el, ox.el, oy.el);
    var gradBox = h('div', null, presetsRow, h('div', { class: 'grid2 keep' }, c1.el, c2.el), ang.el), solidNote = h('div', { hidden: true }, h('div', { class: 'grid2 keep' }, (function () { var cc = ST.f.color({ label: 'Background color', value: s.c1, oninput: function () { s.c1 = cc.val(); c1.input.value = cc.val(); render(); } }); return cc.el; })()));
    function paintBg() { gradBox.hidden = s.bgType !== 'gradient'; solidNote.hidden = s.bgType !== 'solid'; photoBox.hidden = s.bgType !== 'photo'; }
    // subject
    var subjBox = null;
    if (cfg.subject) {
      var sc = ST.f.range({ label: 'Size', min: 30, max: 140, value: s.subjectScale, oninput: function () { s.subjectScale = +sc.val(); render(); }, format: function (v) { return v + '%'; } });
      var sx = ST.f.range({ label: 'Horizontal position', min: 0, max: 100, value: s.subjectX, oninput: function () { s.subjectX = +sx.val(); render(); }, format: function (v) { return v + '%'; } }), sy = ST.f.range({ label: 'Vertical position', min: 0, max: 100, value: s.subjectY, oninput: function () { s.subjectY = +sy.val(); render(); }, format: function (v) { return v + '%'; } });
      var gl = ST.f.check({ label: 'Glow outline around the picture', checked: s.subjectGlow, oninput: function () { s.subjectGlow = gl.val(); render(); } }), gc = ST.f.color({ label: 'Glow color', value: s.glowColor, oninput: function () { s.glowColor = gc.val(); render(); } });
      subjBox = panel('Picture of you or your subject', h('p', { class: 'hint', text: 'Best with a PNG that has a transparent background. Photos with backgrounds also work.' }), ST.drop({ accept: ACCEPT, label: 'Drop a picture', onFiles: function (f) { ST.loadImage(f[0]).then(function (i) { s.subjectImg = i; render(); }, function (e) { ST.toast(e.message); }); } }), sc.el, sx.el, sy.el, h('div', { class: 'grid2 keep' }, gl.el, gc.el),
        h('button', { class: 'btn sm', type: 'button', onclick: function () { s.subjectImg = null; render(); } }, 'Remove picture'));
    }
    // badge
    var badgeBox = null;
    if (cfg.badge) {
      var b = s.badge, bt = ST.f.text({ label: 'Badge text (leave empty for none)', value: b.text, oninput: function () { b.text = bt.val(); render(); } });
      var bs = ST.seg({ options: [['circle', 'Circle'], ['ribbon', 'Ribbon']], value: b.shape, onchange: function (v) { b.shape = v; render(); } });
      var bsz = ST.f.range({ label: 'Size', min: 10, max: 50, value: b.size, oninput: function () { b.size = +bsz.val(); render(); }, format: function (v) { return v + '%'; } }), bx = ST.f.range({ label: 'Horizontal position', min: 0, max: 100, value: b.x, oninput: function () { b.x = +bx.val(); render(); }, format: function (v) { return v + '%'; } }), by = ST.f.range({ label: 'Vertical position', min: 0, max: 100, value: b.y, oninput: function () { b.y = +by.val(); render(); }, format: function (v) { return v + '%'; } });
      var br = ST.f.range({ label: 'Tilt', min: -30, max: 30, value: b.rotate, oninput: function () { b.rotate = +br.val(); render(); }, format: function (v) { return v + '°'; } });
      var bc = ST.f.color({ label: 'Badge color', value: b.color, oninput: function () { b.color = bc.val(); render(); } }), btc = ST.f.color({ label: 'Badge text color', value: b.textColor, oninput: function () { b.textColor = btc.val(); render(); } });
      badgeBox = panel('Badge', bt.el, h('div', { class: 'field' }, bs.el), bsz.el, bx.el, by.el, br.el, h('div', { class: 'grid2 keep' }, bc.el, btc.el));
    }
    var texts = h('div'); s.texts.forEach(function (t, i) { texts.appendChild(textControls(cfg.textLabels[i], t, render, { rows: i === 0 ? 3 : 2 })); });
    var fmt = ST.seg({ options: [['image/png', 'PNG'], ['image/jpeg', 'JPG']], value: cfg.jpgDefault ? 'image/jpeg' : 'image/png', onchange: function () { } });
    var guideChk = cfg.guide ? ST.f.check({ label: 'Show safe-area guide (not saved in the file)', checked: true, oninput: function () { render(); } }) : null;
    var dlBtn = h('button', { class: 'btn primary', type: 'button', onclick: save }, ST.icon('download'), 'Download');
    function render() {
      canvas.width = W; canvas.height = H; var ctx = canvas.getContext('2d'); ctx.clearRect(0, 0, W, H); lib.drawDesign(ctx, W, H, s);
      sizeInfo.textContent = W + ' × ' + H + ' px';
      if (cfg.guide && guideChk && guideChk.val()) {
        var g = canvas.getContext('2d'); g.save(); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(W - 0.115 * W, H - 0.115 * H - 0.02 * H, 0.1 * W, 0.075 * H); g.strokeStyle = 'rgba(255,255,255,.9)'; g.setLineDash([10, 8]); g.lineWidth = Math.max(2, W / 400); g.strokeRect(W * 0.05, H * 0.05, W * 0.9, H * 0.9);
        g.fillStyle = '#111'; g.font = '700 ' + (H * 0.04) + 'px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('12:34', W - 0.065 * W, H - 0.095 * H); g.restore();
      }
    }
    function save() {
      var type = fmt.val(), ctx;
      var off = newCanvas(W, H); ctx = off.getContext('2d'); lib.drawDesign(ctx, W, H, s);
      var tryQ = [0.95, 0.85, 0.75];
      (function attempt(i) {
        ST.toBlob(off, type, type === 'image/jpeg' ? tryQ[i] : undefined).then(function (blob) {
          if (cfg.limitBytes && blob.size > cfg.limitBytes && type === 'image/jpeg' && i < tryQ.length - 1) return attempt(i + 1);
          ST.download(blob, cfg.fileName + '.' + ST.extFor(type));
          ST.toast('Saved ' + ST.bytes(blob.size) + (cfg.limitBytes && blob.size > cfg.limitBytes ? '. This is over the 2 MB YouTube limit. Choose JPG.' : ''));
        }, function (e) { ST.toast(e.message); });
      })(0);
    }
    var left = h('div', null);
    if (preset) left.appendChild(panel('Canvas', preset.el, customBox));
    left.appendChild(panel('Background', h('div', { class: 'field' }, bgSeg.el), gradBox, solidNote, photoBox));
    if (subjBox) left.appendChild(subjBox);
    left.appendChild(panel('Text', texts));
    if (badgeBox) left.appendChild(badgeBox);
    var right = h('div', { style: { position: 'sticky', top: '80px' } }, panel('Preview', prev, sizeInfo, guideChk ? h('div', { style: { marginTop: '10px' } }, guideChk.el) : null, h('div', { class: 'field', style: { marginTop: '12px' } }, h('span', { class: 'lbl', text: 'File type' }), fmt.el), h('div', { class: 'actions' }, dlBtn), cfg.note ? h('p', { class: 'note', text: cfg.note }) : null));
    root.appendChild(h('div', { class: 'cols' }, left, right)); paintBg(); setSize(); render();
    var T = function (o) { return Object.assign({ text: '', font: 'impact', size: 12, color: '#ffffff', stroke: '#000000', strokeW: 8, x: 50, y: 50, align: 'center', width: 90, upper: false, shadow: false, bgBox: false, boxColor: '#ff2d55' }, o); };
    return T;
  }
  function T(o) { return Object.assign({ text: '', font: 'impact', size: 12, color: '#ffffff', stroke: '#000000', strokeW: 8, x: 50, y: 50, align: 'center', width: 90, upper: false, shadow: false, bgBox: false, boxColor: '#ff2d55' }, o); }

  ST.register('thumbnail-creator', function (root) {
    designer(root, {
      w: 1280, h: 720, fileName: 'thumbnail',
      presets: [['YouTube video', 1280, 720], ['Blog or link preview', 1200, 630], ['Instagram square', 1080, 1080], ['Instagram portrait', 1080, 1350], ['Story or Reel', 1080, 1920], ['Pinterest pin', 1000, 1500], ['X (Twitter) post', 1600, 900], ['Facebook cover', 820, 312]],
      texts: [T({ text: 'Your big title here', size: 14, y: 42, strokeW: 0, shadow: true, font: 'helv' }), T({ text: 'A short subtitle', size: 6, y: 68, strokeW: 0, shadow: true, font: 'helv', bold: false })],
      textLabels: ['Title', 'Subtitle'], note: 'Tip: keep text large and short so it stays readable when the thumbnail is small.'
    });
  });
  // lives in this file (shares the design canvas); catalog group is 'image'
  ST.register('youtube-thumbnail', function (root) {
    designer(root, {
      w: 1280, h: 720, fileName: 'youtube-thumbnail', glow: true, subject: true, guide: true, jpgDefault: true, limitBytes: 2 * 1024 * 1024,
      texts: [T({ text: 'YOU WON’T BELIEVE THIS', size: 15, x: 4, y: 38, align: 'left', width: 54, color: '#ffe600', strokeW: 10, upper: true, shadow: true }), T({ text: '', size: 8, x: 4, y: 78, align: 'left', width: 54, color: '#ffffff', strokeW: 8, upper: true, bgBox: true })],
      textLabels: ['Main headline', 'Second line (optional)'],
      badge: { text: 'NEW', shape: 'circle', size: 22, x: 90, y: 17, rotate: 12, color: '#ff2d55', textColor: '#ffffff' },
      note: 'YouTube thumbnails should be 1280×720 and under 2 MB. JPG keeps the file small. The timestamp area at the bottom right is covered by the video length, so keep important text clear of it.'
    });
  });

  /* ====================== MEME GENERATOR ====================== */
  ST.register('meme-generator', function (root) {
    var img = null, canvas = h('canvas'), prev = h('div', { class: 'preview' }, canvas), info = h('div');
    var top = ST.f.text({ label: 'Top text', value: 'WHEN THE WIFI FINALLY WORKS', oninput: render }), bot = ST.f.text({ label: 'Bottom text', value: 'AND THEN IT DROPS', oninput: render });
    var size = ST.f.range({ label: 'Text size', min: 5, max: 20, step: 0.5, value: 10, oninput: render, format: function (v) { return v + '%'; } });
    var col = ST.f.color({ label: 'Text color', value: '#ffffff', oninput: render }), st = ST.f.color({ label: 'Outline color', value: '#000000', oninput: render });
    var sw = ST.f.range({ label: 'Outline thickness', min: 0, max: 20, value: 12, oninput: render, format: function (v) { return v + '%'; } });
    var up = ST.f.check({ label: 'UPPERCASE', checked: true, oninput: render });
    var controls = h('div', { hidden: true }, top.el, bot.el, size.el, sw.el, h('div', { class: 'grid2 keep' }, col.el, st.el), up.el, h('div', { class: 'actions' }, h('button', { class: 'btn primary', type: 'button', onclick: save }, ST.icon('download'), 'Download meme')));
    var drop = ST.drop({ accept: ACCEPT, label: 'Drop a picture for your meme', onFiles: function (f) { ST.loadImage(f[0]).then(function (i) { img = i; controls.hidden = false; ST.clear(info); render(); }, function (e) { ST.clear(info); info.appendChild(ST.msg('err', e.message)); }); } });
    root.appendChild(two(panel(null, drop, info, controls), panel('Preview', prev), 'b'));
    function make(maxDim) {
      var s = lib.scaleToFit(img.naturalWidth, img.naturalHeight, maxDim), c = newCanvas(s.w, s.h), ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, c.width, c.height);
      var base = { font: 'impact', size: size.val(), color: col.val(), stroke: st.val(), strokeW: sw.val(), x: 50, align: 'center', width: 94, upper: up.val() };
      drawText(ctx, c.width, c.height, Object.assign({}, base, { text: top.val(), y: 5 + size.val() * 0.9 }));
      var bl = bot.val().trim() ? lib.wrapLines((function () { ctx.font = '800 ' + (c.height * size.val() / 100) + 'px ' + FONT_CSS.impact; return ctx; })(), up.val() ? bot.val().toUpperCase() : bot.val(), c.width * 0.94).length : 1;
      drawText(ctx, c.width, c.height, Object.assign({}, base, { text: bot.val(), y: 100 - 4 - size.val() * 0.55 * bl - (bl - 1) * size.val() * 0.28 }));
      return c;
    }
    function render() { if (!img) return; var c = make(900); canvas.width = c.width; canvas.height = c.height; canvas.getContext('2d').drawImage(c, 0, 0); }
    function save() { var c = make(2000); ST.toBlob(c, 'image/png').then(function (b) { ST.download(b, 'meme.png'); }); }
  });

  /* ====================== PHOTO COLLAGE ====================== */
  var LAYOUTS = {
    'Side by side (2)': [[0, 0, .5, 1], [.5, 0, .5, 1]], 'Stacked (2)': [[0, 0, 1, .5], [0, .5, 1, .5]],
    'Three columns': [[0, 0, 1 / 3, 1], [1 / 3, 0, 1 / 3, 1], [2 / 3, 0, 1 / 3, 1]], 'Three rows': [[0, 0, 1, 1 / 3], [0, 1 / 3, 1, 1 / 3], [0, 2 / 3, 1, 1 / 3]],
    'Grid 2 × 2': [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]],
    'One big, two small': [[0, 0, .6, 1], [.6, 0, .4, .5], [.6, .5, .4, .5]], 'Big on top, two below': [[0, 0, 1, .6], [0, .6, .5, .4], [.5, .6, .5, .4]],
    'Grid 3 × 2': [[0, 0, 1 / 3, .5], [1 / 3, 0, 1 / 3, .5], [2 / 3, 0, 1 / 3, .5], [0, .5, 1 / 3, .5], [1 / 3, .5, 1 / 3, .5], [2 / 3, .5, 1 / 3, .5]],
    'Grid 3 × 3': (function () { var a = []; for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) a.push([c / 3, r / 3, 1 / 3, 1 / 3]); return a; })(),
    'One big, three small': [[0, 0, .66, 1], [.66, 0, .34, 1 / 3], [.66, 1 / 3, .34, 1 / 3], [.66, 2 / 3, .34, 1 / 3]]
  };
  lib.collageCells = function (cells, W, H, gap) {
    return cells.map(function (c) { var x = c[0] * W, y = c[1] * H, w = c[2] * W, hh = c[3] * H; return { x: x + (c[0] > 0 ? gap / 2 : gap), y: y + (c[1] > 0 ? gap / 2 : gap), w: w - (c[0] > 0 ? gap / 2 : gap) - (c[0] + c[2] < 0.999 ? gap / 2 : gap), h: hh - (c[1] > 0 ? gap / 2 : gap) - (c[1] + c[3] < 0.999 ? gap / 2 : gap) }; });
  };
  ST.register('photo-collage', function (root) {
    var imgs = [], sel = 0, adj = [], canvas = h('canvas'), prev = h('div', { class: 'preview' }, canvas), list = h('div');
    var layout = ST.f.select({ label: 'Layout', options: Object.keys(LAYOUTS), oninput: render });
    var canvasSize = ST.f.select({ label: 'Canvas size', options: [['1080x1080', 'Square 1080 × 1080'], ['1080x1350', 'Portrait 1080 × 1350'], ['1920x1080', 'Landscape 1920 × 1080'], ['1080x1920', 'Story 1080 × 1920']], oninput: render });
    var gap = ST.f.range({ label: 'Space between photos', min: 0, max: 60, value: 12, oninput: render, format: function (v) { return v + ' px'; } }), rad = ST.f.range({ label: 'Rounded corners', min: 0, max: 80, value: 16, oninput: render, format: function (v) { return v + ' px'; } });
    var bg = ST.f.color({ label: 'Background', value: '#ffffff', oninput: render });
    var zoom = ST.f.range({ label: 'Zoom the selected photo', min: 100, max: 300, value: 100, oninput: function () { if (adj[sel]) { adj[sel].z = zoom.val() / 100; render(); } }, format: function (v) { return v + '%'; } });
    var px = ST.f.range({ label: 'Move left / right', min: -100, max: 100, value: 0, oninput: function () { if (adj[sel]) { adj[sel].x = px.val() / 100; render(); } }, format: function (v) { return v; } }), py = ST.f.range({ label: 'Move up / down', min: -100, max: 100, value: 0, oninput: function () { if (adj[sel]) { adj[sel].y = py.val() / 100; render(); } }, format: function (v) { return v; } });
    var drop = ST.drop({ accept: ACCEPT, multiple: true, label: 'Drop photos here', hint: 'Add as many as the layout needs. Extra photos are ignored.', onFiles: function (fs) { fs.reduce(function (p, f) { return p.then(function () { return ST.loadImage(f).then(function (i) { imgs.push({ img: i, name: f.name }); adj.push({ z: 1, x: 0, y: 0 }); }, function () { ST.toast(f.name + ' could not be read.'); }); }); }, Promise.resolve()).then(function () { drawList(); render(); }); } });
    function size() { var p = canvasSize.val().split('x'); return [+p[0], +p[1]]; }
    function draw(ctx, W, H, marks) {
      ctx.fillStyle = bg.val(); ctx.fillRect(0, 0, W, H);
      var cells = lib.collageCells(LAYOUTS[layout.val()], W, H, +gap.val());
      cells.forEach(function (c, i) {
        ctx.save(); roundRect(ctx, c.x, c.y, c.w, c.h, Math.min(+rad.val(), c.w / 2, c.h / 2)); ctx.clip();
        var it = imgs[i];
        if (it) { var a = adj[i], s = Math.max(c.w / it.img.naturalWidth, c.h / it.img.naturalHeight) * a.z, w = it.img.naturalWidth * s, hh = it.img.naturalHeight * s; ctx.drawImage(it.img, c.x + (c.w - w) / 2 + a.x * (w - c.w) / 2, c.y + (c.h - hh) / 2 + a.y * (hh - c.h) / 2, w, hh); }
        else { ctx.fillStyle = 'rgba(128,140,160,.18)'; ctx.fillRect(c.x, c.y, c.w, c.h); ctx.fillStyle = 'rgba(100,110,130,.8)'; ctx.font = '700 ' + Math.min(c.w, c.h) * .12 + 'px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('Photo ' + (i + 1), c.x + c.w / 2, c.y + c.h / 2); }
        ctx.restore();
        if (marks && i === sel && it) { ctx.save(); ctx.strokeStyle = '#1d63ed'; ctx.lineWidth = Math.max(3, W / 250); roundRect(ctx, c.x, c.y, c.w, c.h, Math.min(+rad.val(), c.w / 2, c.h / 2)); ctx.stroke(); ctx.restore(); }
      });
      return cells;
    }
    function render() { var d = size(); canvas.width = d[0]; canvas.height = d[1]; draw(canvas.getContext('2d'), d[0], d[1], true); if (adj[sel]) { zoom.input.value = adj[sel].z * 100; px.input.value = adj[sel].x * 100; py.input.value = adj[sel].y * 100; } }
    canvas.addEventListener('click', function (e) {
      var r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * canvas.width, y = (e.clientY - r.top) / r.height * canvas.height, cells = lib.collageCells(LAYOUTS[layout.val()], canvas.width, canvas.height, +gap.val());
      for (var i = 0; i < cells.length; i++) { var c = cells[i]; if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) { sel = i; render(); drawList(); break; } }
    });
    function drawList() {
      ST.clear(list);
      if (!imgs.length) return;
      var ul = h('ul', { class: 'files' });
      imgs.forEach(function (it, i) {
        ul.appendChild(h('li', { style: i === sel ? { borderColor: 'var(--accent)' } : {} }, h('img', { src: thumbOf(it.img, 90), alt: '' }), h('button', { class: 'nm', type: 'button', style: { background: 'none', border: 0, textAlign: 'left', padding: 0 }, text: (i + 1) + '. ' + it.name, onclick: function () { sel = i; render(); drawList(); } }),
          h('span', { class: 'mv' },
            h('button', { type: 'button', 'aria-label': 'Move earlier', disabled: i === 0, onclick: function () { var t = imgs[i]; imgs[i] = imgs[i - 1]; imgs[i - 1] = t; var a = adj[i]; adj[i] = adj[i - 1]; adj[i - 1] = a; if (sel === i) sel = i - 1; drawList(); render(); } }, ST.icon('arrow-up')),
            h('button', { type: 'button', 'aria-label': 'Move later', disabled: i === imgs.length - 1, onclick: function () { var t = imgs[i]; imgs[i] = imgs[i + 1]; imgs[i + 1] = t; var a = adj[i]; adj[i] = adj[i + 1]; adj[i + 1] = a; if (sel === i) sel = i + 1; drawList(); render(); } }, ST.icon('arrow-down')),
            h('button', { type: 'button', 'aria-label': 'Remove', onclick: function () { imgs.splice(i, 1); adj.splice(i, 1); sel = Math.min(sel, Math.max(0, imgs.length - 1)); drawList(); render(); } }, ST.icon('x')))));
      });
      list.appendChild(ul);
    }
    function save(type) { var d = size(), c = newCanvas(d[0], d[1]); draw(c.getContext('2d'), d[0], d[1], false); ST.toBlob(c, type, 0.92).then(function (b) { ST.download(b, 'collage.' + ST.extFor(type)); }); }
    root.appendChild(two(h('div', null, panel('Photos', drop, list), panel('Layout', layout.el, canvasSize.el, gap.el, rad.el, bg.el), panel('Adjust the selected photo', h('p', { class: 'hint', text: 'Click a photo in the preview (or in the list) to select it.' }), zoom.el, px.el, py.el)),
      h('div', { style: { position: 'sticky', top: '80px' } }, panel('Preview', prev, h('div', { class: 'actions', style: { marginTop: '14px' } }, h('button', { class: 'btn primary', type: 'button', onclick: function () { save('image/png'); } }, ST.icon('download'), 'Download PNG'), h('button', { class: 'btn', type: 'button', onclick: function () { save('image/jpeg'); } }, ST.icon('download'), 'Download JPG')))), ''));
    render();
  });
})();
