// SmartTools Hub - static site builder.  Run:  node build.mjs
// Generates index.html, tools/<slug>/index.html, about/, privacy/ and 404.html from assets/js/catalog.js.
import fs from 'node:fs';
import { adHtml, adsPrivacy, writeAdsTxt } from './ads.mjs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { CATS, TOOLS, POPULAR } = require('./assets/js/catalog.js');
const root = path.dirname(fileURLToPath(import.meta.url));
const catBy = Object.fromEntries(CATS.map(c => [c.id, c]));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const SITE = 'SmartTools Hub';

const THEME_JS = `<script>try{var t=localStorage.getItem('st:theme');t=t?JSON.parse(t):null;if(t)document.documentElement.setAttribute('data-theme',t)}catch(e){}</script>`;

function head({ title, desc, p, css = [], extra = '' }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="#1d63ed">
${THEME_JS}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${p}assets/vendor/lucide.css">
<link rel="stylesheet" href="${p}assets/css/site.css">
${css.map(c => `<link rel="stylesheet" href="${p}assets/css/${c}">`).join('\n')}
${extra}
</head>
<body>`;
}

function header(p, home) {
  const links = [['pdf', 'PDF'], ['image', 'Image'], ['career', 'Career'], ['money', 'Finance'], ['social', 'Creator'], ['all', 'All tools']];
  const hl = c => (home ? `#tools` : `${p}#${c}`);
  return `<header class="site">
  <div class="wrap bar">
    <a class="logo" href="${p || './'}" aria-label="${SITE} home"><b><i class="icon-wrench" aria-hidden="true"></i></b>SmartTools<em>Hub</em></a>
    <nav class="links" aria-label="Main">${links.map(([c, n]) => `<a href="${home ? '#tools' : p + '#' + c}" data-go="${c}">${n}</a>`).join('')}</nav>
    <span class="sp"></span>
    ${home ? `<button class="ib" id="favBtn" aria-label="Show favorites"><i class="icon-star" aria-hidden="true"></i></button>` : `<a class="ib" href="${p}#fav" aria-label="Show favorites"><i class="icon-star" aria-hidden="true"></i></a>`}
    <button class="ib" id="theme" aria-label="Switch between light and dark mode"><i class="icon-moon" aria-hidden="true"></i></button>
    <button class="ib menu" id="menu" aria-label="Open menu" aria-expanded="false"><i class="icon-menu" aria-hidden="true"></i></button>
  </div>
  <div class="drawer" id="drawer">${links.map(([c, n]) => `<a href="${home ? '#tools' : p + '#' + c}" data-go="${c}">${n === 'All tools' ? 'All 41 tools' : n + ' tools'}</a>`).join('')}</div>
</header>`;
}

function footer(p) {
  const col = ids => ids.map(id => `<li><a href="${p}#${id}">${catBy[id].name}</a></li>`).join('');
  return `${adHtml(p)}<footer class="site"><div class="wrap">
  <div class="fg">
    <div><a class="logo" href="${p || './'}" style="margin-bottom:10px"><b><i class="icon-wrench" aria-hidden="true"></i></b>SmartTools<em>Hub</em></a><p style="max-width:34ch;margin:0">Free online tools for documents, images, money, careers and creators.</p></div>
    <div><h5>Tools</h5><ul>${col(['pdf', 'image', 'writing'])}</ul></div>
    <div><h5>More tools</h5><ul>${col(['career', 'money', 'social'])}</ul></div>
    <div><h5>About</h5><ul><li><a href="${p}about/">About</a></li><li><a href="${p}privacy/">Privacy</a></li></ul></div>
  </div>
  <div class="legal"><span>&copy; 2026 ${SITE}</span><span>Calculators give estimates, not financial, tax or legal advice.</span></div>
</div></footer>`;
}

function write(rel, html) {
  const f = path.join(root, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, html);
}

/* ---------- homepage ---------- */
const homeTitle = `${SITE}: free online tools for PDF, images, money and careers`;
const homeDesc = 'Free online tools that run in your browser: merge and compress PDFs, resize images, calculate loans, build a resume and more. No sign-up.';
write('index.html', head({ title: homeTitle, desc: homeDesc, p: '', css: ['home.css'] }) + `
${header('', true)}
<main id="top">
<div class="hero"><div class="wrap hgrid">
  <div>
    <div class="pill"><i class="icon-sparkles" aria-hidden="true"></i>${TOOLS.length} free tools. No sign-up.</div>
    <h1 class="big">Free tools for the jobs you do <span>every day</span></h1>
    <p class="lead">Merge a PDF, shrink a photo, work out a loan or build a resume. Open a tool and it works, right in your browser.</p>
    <div class="search">
      <i class="icon-search" aria-hidden="true"></i>
      <label class="sr" for="q">Search tools</label>
      <input id="q" type="search" placeholder="Search tools, like &quot;merge pdf&quot;" autocomplete="off">
      <kbd>/</kbd>
      <div class="results" id="res"></div>
    </div>
    <div class="chipsrow"><span>Try:</span><button type="button" data-s="pdf merger">Merge PDF</button><button type="button" data-s="image compressor">Compress image</button><button type="button" data-s="loan calculator">Loan calculator</button><button type="button" data-s="resume builder">Resume builder</button></div>
    <div class="trust">
      <span><i class="icon-shield-check" aria-hidden="true"></i>Files stay on your device</span>
      <span><i class="icon-zap" aria-hidden="true"></i>Fast on any phone</span>
      <span><i class="icon-badge-check" aria-hidden="true"></i>Free to use</span>
    </div>
  </div>
  <div class="vis" aria-hidden="true">
    <div class="fc fc1" data-c="pdf"><h4><span class="tile"><i class="icon-files"></i></span>PDF Merger</h4>
      <div class="file"><i class="icon-file-text"></i>invoice-march.pdf<small>1.2 MB</small></div>
      <div class="file"><i class="icon-file-text"></i>contract-signed.pdf<small>860 KB</small></div>
      <div class="file"><i class="icon-file-text"></i>receipts.pdf<small>2.4 MB</small></div>
      <div class="go">Merge 3 files</div></div>
    <div class="fc fc2" data-c="money"><h4><span class="tile"><i class="icon-landmark"></i></span>Loan Calculator</h4>
      <div class="mini2">Monthly payment</div><div class="bigno">$1,284<small> /mo</small></div>
      <div class="bar2"><i></i></div><div class="mini2"><span>Principal 62%</span><span>Interest 38%</span></div></div>
    <div class="fc fc3" data-c="image"><h4><span class="tile"><i class="icon-palette"></i></span>Color Palette Generator</h4>
      <div class="sw"><span style="background:#1d63ed"></span><span style="background:#7c4dff"></span><span style="background:#f0701a"></span><span style="background:#0f9d6e"></span><span style="background:#0f1c33"></span></div></div>
  </div>
</div></div>

<section class="s"><div class="wrap">
  <div class="sh"><div><h2>Popular tools</h2><p>What most people open first.</p></div></div>
  <div class="pop" id="popular"></div>
</div></section>

<section class="s" id="tools"><div class="wrap">
  <div class="sh"><div><h2>All tools</h2><p id="count"></p></div></div>
  <div class="tabs" id="tabs" role="tablist" aria-label="Filter by category"></div>
  <div class="grid" id="grid"></div>
</div></section>

<section class="s"><div class="wrap">
  <div class="sh"><div><h2>Recently used</h2></div><button class="clear" id="clearRecent" type="button" hidden>Clear</button></div>
  <div class="grid" id="recent"></div>
  <p class="hint" style="margin-top:12px">Favorites and recently used tools are saved in this browser only. They may disappear if you clear your browser data.</p>
</div></section>

<section class="s"><div class="wrap why">
  <div><i class="icon-lock" aria-hidden="true"></i><b>Private by design</b><p>Tools run inside your browser, so your files and text are not uploaded to a server.</p></div>
  <div><i class="icon-smartphone" aria-hidden="true"></i><b>Built for phones</b><p>Light pages that load fast, even on older phones and slow connections.</p></div>
  <div><i class="icon-circle-dollar-sign" aria-hidden="true"></i><b>Free, no account</b><p>Open a tool and use it. No sign-up, no trial, no watermark.</p></div>
</div></section>
</main>
${footer('')}
<script src="assets/js/catalog.js"></script>
<script src="assets/js/core.js"></script>
<script src="assets/js/home.js"></script>
</body>
</html>
`);

/* ---------- tool pages ---------- */
const LIBS = {
  pdflib: 'assets/vendor/pdf-lib.min.js',
  pdfjs: 'assets/vendor/pdf.min.js',
  qr: 'assets/vendor/qrcode.js'
};
for (const t of TOOLS) {
  const p = '../../';
  const cat = catBy[t.cat];
  const related = TOOLS.filter(x => x.cat === t.cat && x.slug !== t.slug).slice(0, 4)
    .concat(TOOLS.filter(x => x.cat !== t.cat && POPULAR.includes(x.slug)).slice(0, 2)).slice(0, 6);
  const ld = { '@context': 'https://schema.org', '@type': 'WebApplication', name: t.name, description: t.desc, applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } };
  const html = head({ title: `${t.name}: free online tool | ${SITE}`, desc: t.desc + ' Free, no sign-up, runs in your browser.', p, extra: `<script type="application/ld+json">${JSON.stringify(ld)}</script>` }) + `
${header(p, false)}
<main class="wrap" data-c="${t.cat}">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="${p}">Home</a> / <a href="${p}#${t.cat}">${cat.name}</a> / ${esc(t.name)}</nav>
  <div class="thead">
    <span class="tile"><i class="icon-${t.icon}" aria-hidden="true"></i></span>
    <div class="grow"><h1>${esc(t.name)}</h1><p>${esc(t.desc)}</p></div>
    <button class="favtool" id="favtool" type="button" aria-pressed="false"><i class="icon-star" aria-hidden="true"></i>Save</button>
  </div>
  <div class="privacy"><i class="icon-shield-check" aria-hidden="true"></i>Runs in your browser. Nothing you enter is uploaded.</div>
  <div id="tool" data-slug="${t.slug}"><noscript><p class="msg err">This tool needs JavaScript. Please turn it on in your browser.</p></noscript><p class="note">Loading tool…</p></div>
  <section class="about"><h2>About this tool</h2><p>${esc(t.about)}</p></section>
  <h2 style="font-family:var(--display);font-size:1.2rem;margin:18px 0 0">More ${esc(cat.short.toLowerCase())} tools</h2>
  <div class="rel">${related.map(r => `<a href="${p}tools/${r.slug}/" data-c="${r.cat}"><span class="tile"><i class="icon-${r.icon}" aria-hidden="true"></i></span><span><b>${esc(r.name)}</b><small>${esc(catBy[r.cat].name)}</small></span></a>`).join('')}</div>
</main>
${footer(p)}
<script>window.ST=window.ST||{};ST.base='${p}';</script>
<script src="${p}assets/js/core.js"></script>
${t.libs.map(l => `<script src="${p}${LIBS[l]}"></script>`).join('\n')}
<script src="${p}assets/tools/${t.group}.js"></script>
</body>
</html>
`;
  write(`tools/${t.slug}/index.html`, html);
}

/* ---------- about, privacy, 404 ---------- */
function page(rel, title, desc, body, p) {
  write(rel, head({ title: `${title} | ${SITE}`, desc, p }) + `\n${header(p, false)}\n<main class="wrap" style="max-width:760px;padding-top:34px;padding-bottom:20px">${body}</main>\n${footer(p)}\n<script src="${p}assets/js/core.js"></script>\n</body>\n</html>\n`);
}
page('about/index.html', 'About', 'About SmartTools Hub, a free set of online tools that run in your browser.', `
<h1 style="font-family:var(--display);letter-spacing:-.02em">About ${SITE}</h1>
<p>${SITE} is a collection of ${TOOLS.length} free tools for everyday jobs: working with PDFs and images, calculating money, building career documents and planning content.</p>
<p>Almost everything runs inside your browser, which means your files and text are not sent to a server. The tools are free to use with no sign-up.</p>
<h2 style="font-family:var(--display)">What to keep in mind</h2>
<ul>
<li>Calculators give estimates based on the numbers you enter. They are not financial, tax or legal advice.</li>
<li>The Grammar Checker is rule-based. It catches common problems but is not advanced AI and will miss some errors.</li>
<li>Favorites, recently used tools and saved drafts live in your browser and can disappear if you clear browser data.</li>
</ul>`, '../');
page('privacy/index.html', 'Privacy', 'How SmartTools Hub handles your files and data.', `
<h1 style="font-family:var(--display);letter-spacing:-.02em">Privacy</h1>
<p>Tools on ${SITE} process your files and text on your own device. Documents, images and text you use in a tool are not uploaded to our servers.</p>
<h2 style="font-family:var(--display)">Saved in your browser</h2>
<p>To remember your favorites, recently used tools, theme and some drafts (like a resume or a budget), the site uses your browser’s local storage. This data stays on your device and is cleared when you clear your browser data.</p>
<h2 style="font-family:var(--display)">Fonts and analytics</h2>
<p>Pages load fonts from Google Fonts, which may log your visit. If analytics or advertising are added to the site in future, this page will be updated to say so before they are switched on.</p>
${adsPrivacy}`, '../');
write('404.html', head({ title: `Page not found | ${SITE}`, desc: 'Page not found.', p: '/' }) + `\n${header('/', false)}\n<main class="wrap" style="padding:60px 20px;text-align:center"><h1 style="font-family:var(--display)">That page does not exist</h1><p><a class="btn primary" href="/">See all tools</a></p></main>\n${footer('/')}\n<script src="/assets/js/core.js"></script>\n</body>\n</html>\n`);
const ORIGIN = process.env.SITE_URL || 'https://smarttools-hub.mannohydra.workers.dev';
const urls = ['/', '/about/', '/privacy/', ...TOOLS.map(t => '/tools/' + t.slug + '/')];
write('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.map(u => '<url><loc>' + ORIGIN + u + '</loc></url>').join('\n') + '\n</urlset>\n');
write('robots.txt', 'User-agent: *\nAllow: /\n\nSitemap: ' + ORIGIN + '/sitemap.xml\n');
writeAdsTxt(new URL('./', import.meta.url));
console.log('Built', TOOLS.length, 'tool pages + home, about, privacy, 404');
