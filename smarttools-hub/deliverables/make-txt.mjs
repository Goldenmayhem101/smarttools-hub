import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const files = ['build.mjs','assets/js/catalog.js','assets/js/core.js','assets/js/home.js','assets/css/site.css','assets/css/home.css',
 'assets/tools/text.js','assets/tools/finance.js','assets/tools/career.js','assets/tools/pdf.js','assets/tools/image.js','assets/tools/creator.js',
 'tests/load.mjs','tests/text.test.mjs','tests/finance.test.mjs','tests/career.test.mjs','tests/pdf.test.mjs','tests/image.test.mjs','tests/creator.test.mjs'];
const head = `SMARTTOOLS HUB - SOURCE BUNDLE (plain text, no ZIP)
Generated: ${new Date().toISOString().slice(0,10)}     Version: 1.0 (all 41 tools built, NOT deployed)

WHAT THIS IS
A static website: plain HTML/CSS/JavaScript, no framework, no server, no paid service. Every tool runs inside the visitor's browser; nothing is uploaded.
A Node build script (build.mjs) generates index.html, 41 tool pages, about, privacy, 404 and robots.txt from assets/js/catalog.js.

SETUP (about 10 minutes, all free)
1. Install Node.js (version 18 or newer) from nodejs.org.
2. Create a folder, e.g. smarttools-hub, and inside it recreate each file below at the path shown after "=== FILE:". Copy only the text between the markers.
3. Download these libraries into assets/vendor/ (they are third-party, so they are not pasted here):
   - pdf-lib 1.17.1      https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js        -> assets/vendor/pdf-lib.min.js
   - pdf.js 3.11.174     https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.min.js       -> assets/vendor/pdf.min.js
                         https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.worker.min.js -> assets/vendor/pdf.worker.min.js
   - qrcode-generator 1.4.4  https://unpkg.com/qrcode-generator@1.4.4/qrcode.js     -> assets/vendor/qrcode.js
   - Lucide icon font 0.294.0 (lucide-static): files lucide.css and lucide.woff2 from https://unpkg.com/lucide-static@0.294.0/font/ -> assets/vendor/
     (edit lucide.css so its @font-face points only to lucide.woff2, local file)
4. Run:  node build.mjs        (writes the pages)
5. Test (optional): node tests/text.test.mjs  (and finance, career, pdf, image, creator). The tests that use sample PDFs/images create their own data.
6. Preview locally: python -m http.server 8765   then open http://localhost:8765/
7. To publish: upload the folder contents to any free static host (for example Cloudflare Pages, GitHub Pages or Netlify). Set the real domain in build.mjs if you want a sitemap.

VERIFIED IN A REAL BROWSER (Chrome-based pane, 15 Dec 2026)
All 41 pages load with no errors and do not scroll sideways at phone width (420 px). Working end to end with real files: PDF Merger, Splitter, Image to PDF, PDF to Image, PDF Compressor, PDF Organizer; Image Compressor, Resizer, Converter, Color Palette, Meme Generator, Photo Collage, YouTube Thumbnail Designer; Username Generator, Content Calendar, Post Formatter, Engagement Calculator; Grammar Checker. Calculation logic for finance, career and text tools is covered by 76 automated tests (all passing).

NOT DONE / REMAINING WORK (honest list)
- NOT DEPLOYED. No domain, hosting, sitemap or analytics exist yet. Nothing here claims a live site.
- Not hand-tested in the browser with real clicks: the finance calculators, career tools (resume PDF visual layout was only machine-checked), Thumbnail Creator, Word Counter, Case Converter, QR and Password tools beyond page load. Please try each once.
- Not tested on real older/low-end phones or on Safari/Firefox. Only a Chrome-based browser was used.
- Fonts (Bricolage Grotesque, Manrope) load from Google Fonts; the privacy page says so. Self-host them if you want zero third-party requests.
- Tax Estimator: US federal only, tax years 2025 and 2026, single / married filing jointly / head of household. Married filing separately and payroll taxes were NOT verified and are left out on purpose.
- PDF Compressor only offers a download if the result is really smaller; "pages as images" mode makes text unselectable (the page says so).
- Grammar Checker is rule-based (not AI) and labeled that way.
- Social post character limits are widely reported figures from scheduling tools, not official platform documents, and are editable on the page.
- Username Generator cannot check availability.
- Ads, analytics, sign-in, and the other three sites (FixMyDevice, FoodWorld, TrendRadar) are not started.
- No promise of traffic, ad approval or revenue is made anywhere.

FILE LIST
${files.join('\n')}
`;
let out = head;
for (const f of files) { out += `\n\n${'='.repeat(78)}\n=== FILE: ${f}\n${'='.repeat(78)}\n` + fs.readFileSync(path.join(root, f), 'utf8') + `\n=== END FILE: ${f}\n`; }
fs.writeFileSync(path.join(root, 'deliverables', 'SmartToolsHub-source.txt'), out);
console.log(Math.round(out.length / 1024) + ' KB');
