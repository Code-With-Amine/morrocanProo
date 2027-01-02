// إعلانات Google AdSense. لا يُحمَّل شيء ما دام "client" فارغاً في ads.json.
// رقم الناشر يفعّل الإعلانات التلقائية، وأرقام الوحدات (slots) تملأ الأماكن المحجوزة في الصفحات.
const cfg = await fetch('ads.json').then(r => r.json()).catch(() => ({}));
if (/^ca-pub-\d{16}$/.test(cfg.client || '')) {
  if (!document.querySelector('script[src*="adsbygoogle.js"]')) {
    const s = Object.assign(document.createElement('script'), { async: true, crossOrigin: 'anonymous', src: `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${cfg.client}` });
    document.head.append(s);
  }
  const fill = () => {
    for (const box of document.querySelectorAll('.ad-slot[data-ad][hidden]')) {
      const slot = String(cfg.slots?.[box.dataset.ad] || '');
      if (!/^\d+$/.test(slot)) continue;
      box.hidden = false;
      box.innerHTML = `<small>إعلان</small><ins class="adsbygoogle" style="display:block" data-ad-client="${cfg.client}" data-ad-slot="${slot}" data-ad-format="auto" data-full-width-responsive="true"></ins>`;
      (window.adsbygoogle ||= []).push({});
    }
  };
  // الموقع يعيد رسم صفحاته دون إعادة تحميل
  const main = document.querySelector('#main');
  if (main) new MutationObserver(fill).observe(main, { childList: true, subtree: true });
  fill();
}
