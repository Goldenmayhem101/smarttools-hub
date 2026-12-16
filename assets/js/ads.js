/* Ad space. Does nothing until ads.json has a publisher ID. "Hide ads" stops ads loading on this device. */
(function () {
  var box = document.querySelector('.adslot'); if (!box) return;
  var KEY = 'ads:off', off = false;
  try { off = localStorage.getItem(KEY) === '1'; } catch (e) {}
  var btn = box.querySelector('button'), label = box.querySelector('span');
  if (off) {
    box.hidden = false; box.classList.add('off'); label.textContent = 'Ads are hidden on this device.'; btn.textContent = 'Show ads';
    btn.onclick = function () { try { localStorage.removeItem(KEY); } catch (e) {} location.reload(); };
    return;
  }
  box.hidden = false;
  btn.onclick = function () { try { localStorage.setItem(KEY, '1'); } catch (e) {} location.reload(); };
  var s = document.createElement('script');
  s.async = true; s.crossOrigin = 'anonymous';
  s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(box.dataset.client);
  document.head.appendChild(s);
  if (box.dataset.slot) (window.adsbygoogle = window.adsbygoogle || []).push({});
})();
