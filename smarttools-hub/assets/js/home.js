/* SmartTools Hub - homepage behaviour (search, filters, favorites, recents) */
(function () {
  var C = window.ST_CATALOG, T = C.TOOLS, ST = window.ST, h = ST.h;
  var $ = function (i) { return document.getElementById(i); };
  var bySlug = {}, cat = {};
  T.forEach(function (t) { bySlug[t.slug] = t; });
  C.CATS.forEach(function (c) { cat[c.id] = c; });
  var favs = ST.load('stf', []), recent = ST.load('str', []), filter = 'all';
  function href(t) { return 'tools/' + t.slug + '/'; }
  function tile(t) { return h('span', { class: 'tile' }, ST.icon(t.icon)); }
  function toggleFav(s) { favs = favs.indexOf(s) > -1 ? favs.filter(function (x) { return x !== s; }) : favs.concat(s); ST.save('stf', favs); render(); }
  function card(t) {
    var f = favs.indexOf(t.slug) > -1;
    var s = h('button', { class: 'star' + (f ? ' on' : ''), type: 'button', 'aria-pressed': f, 'aria-label': (f ? 'Remove ' : 'Add ') + t.name + (f ? ' from' : ' to') + ' favorites', onclick: function () { toggleFav(t.slug); } }, ST.icon('star'));
    return h('div', { class: 'tc', 'data-c': t.cat }, h('a', { href: href(t) }, tile(t), h('span', null, h('b', { text: t.name }), h('p', { text: t.desc }))), s);
  }
  function popCard(t) {
    return h('a', { class: 'pc', 'data-c': t.cat, href: href(t) }, tile(t), h('span', null, h('b', { text: t.name }), h('p', { text: t.desc })), h('span', { class: 'open' }, 'Open tool ', ST.icon('arrow-right')));
  }
  function fill(id, list, msg) {
    var g = ST.clear($(id));
    if (!list.length) { g.appendChild(h('div', { class: 'empty', text: msg })); return; }
    list.forEach(function (t) { g.appendChild(card(t)); });
  }
  function render() {
    var tabs = ST.clear($('tabs'));
    var all = [{ id: 'all', name: 'All tools', icon: 'layout-grid', n: T.length }, { id: 'fav', name: 'Favorites', icon: 'star', n: favs.length }]
      .concat(C.CATS.map(function (c) { return { id: c.id, name: c.short, icon: c.icon, n: T.filter(function (t) { return t.cat === c.id; }).length }; }));
    all.forEach(function (c) {
      var b = h('button', { type: 'button', class: filter === c.id ? 'on' : '', role: 'tab', 'aria-selected': filter === c.id, 'data-c': cat[c.id] ? c.id : null, onclick: function () { filter = c.id; render(); } }, ST.icon(c.icon), c.name + ' ', h('em', { text: c.n }));
      tabs.appendChild(b);
    });
    var list = filter === 'all' ? T : filter === 'fav' ? favs.map(function (s) { return bySlug[s]; }).filter(Boolean) : T.filter(function (t) { return t.cat === filter; });
    fill('grid', list, 'No favorites yet. Tap the star on any tool to keep it here.');
    $('count').textContent = list.length + (list.length === 1 ? ' tool' : ' tools') + (filter === 'all' ? ' in 6 categories' : '');
    var p = ST.clear($('popular')); C.POPULAR.forEach(function (s) { p.appendChild(popCard(bySlug[s])); });
    fill('recent', recent.map(function (s) { return bySlug[s]; }).filter(Boolean), 'Tools you open will show up here for quick return.');
    $('clearRecent').hidden = !recent.length;
    var n = $('favN'); if (n) { n.hidden = !favs.length; n.textContent = favs.length; }
  }
  function go(c) { filter = c; render(); $('tools').scrollIntoView({ behavior: 'smooth' }); var d = $('drawer'); d.classList.remove('on'); $('menu').setAttribute('aria-expanded', 'false'); }
  document.querySelectorAll('[data-go]').forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); go(b.getAttribute('data-go')); }); });
  $('favBtn').onclick = function () { go('fav'); };
  $('clearRecent').onclick = function () { recent = []; ST.save('str', recent); render(); };

  var q = $('q'), res = $('res'), sel = -1;
  function search() {
    var v = q.value.trim().toLowerCase(); ST.clear(res); sel = -1;
    if (!v) { res.classList.remove('on'); return; }
    var w = v.split(/\s+/);
    var hits = T.filter(function (t) {
      var s = (t.name + ' ' + cat[t.cat].name + ' ' + t.slug.replace(/-/g, ' ') + ' ' + t.desc).toLowerCase();
      return w.every(function (x) { return s.indexOf(x) > -1; });
    }).slice(0, 7);
    if (!hits.length) res.appendChild(h('div', { class: 'none', text: 'No tool matches that. Try a shorter word, like "pdf" or "loan".' }));
    hits.forEach(function (t) { res.appendChild(h('a', { href: href(t), 'data-c': t.cat }, tile(t), h('span', null, h('b', { text: t.name }), h('small', { text: cat[t.cat].name })))); });
    res.classList.add('on');
  }
  q.addEventListener('input', search);
  q.addEventListener('keydown', function (e) {
    var items = res.querySelectorAll('a');
    if (e.key === 'Escape') res.classList.remove('on');
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); if (!items.length) return;
      sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items.forEach(function (a, i) { a.classList.toggle('sel', i === sel); });
    } else if (e.key === 'Enter') { var t = items[sel < 0 ? 0 : sel]; if (t) location.href = t.getAttribute('href'); }
  });
  document.addEventListener('click', function (e) { if (!e.target.closest('.search')) res.classList.remove('on'); });
  document.addEventListener('keydown', function (e) { if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName)) { e.preventDefault(); q.focus(); } });
  document.querySelectorAll('.chipsrow [data-s]').forEach(function (b) { b.onclick = function () { q.value = b.getAttribute('data-s'); q.focus(); search(); }; });
  function fromHash() { var x = location.hash.slice(1); if (x === 'fav' || cat[x]) { filter = x; render(); } }
  window.addEventListener('hashchange', fromHash);
  document.addEventListener('DOMContentLoaded', function () { fromHash(); render(); });
})();
