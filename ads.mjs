// Ad settings live in ads.json. Empty "client" means no ads anywhere.
import fs from 'node:fs';

const file = new URL('./ads.json', import.meta.url);
export const ads = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { client: '', slot: '' };

export function adHtml(prefix = '/') {
  if (!ads.client) return '';
  const unit = ads.slot ? `<ins class="adsbygoogle" style="display:block" data-ad-client="${ads.client}" data-ad-slot="${ads.slot}" data-ad-format="auto" data-full-width-responsive="true"></ins>` : '';
  return `<aside class="adslot" aria-label="Advertisement" data-client="${ads.client}" data-slot="${ads.slot}" hidden><div class="adbar"><span>Advertisement</span><button type="button">Hide ads</button></div>${unit}</aside>\n<script src="${prefix}assets/js/ads.js" defer></script>`;
}
export const adsPrivacy = ads.client ? '<h2>Advertising</h2><p>This site shows Google AdSense ads. Google and its partners may use cookies or device identifiers to show and measure ads. You can manage personalised ads at <a href="https://adssettings.google.com">adssettings.google.com</a>, or use "Hide ads" to stop ads loading on this device. See <a href="https://policies.google.com/technologies/partner-sites">how Google uses information from sites that use its services</a>.</p>' : '';
export function writeAdsTxt(root) {
  if (ads.client) fs.writeFileSync(new URL('ads.txt', root), `google.com, ${ads.client.replace(/^ca-/, '')}, DIRECT, f08c47fec0942fa0\n`);
}
