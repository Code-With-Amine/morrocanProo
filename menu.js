// قوائم منسدلة في القائمة العلوية: تظهر عند مرور المؤشر، وبلوحة المفاتيح
const SUBS = {
  '#/transfers': [['#/transfers/arab', 'انتقالات اللاعبين العرب'], ['#/transfers/world', 'انتقالات اللاعبين العالميين']],
  '#/news': [['#/news/arab', 'أخبار اللاعبين العرب'], ['#/news/world', 'أخبار اللاعبين العالميين']],
  '#/stadiums': [['#/stadiums/w~europe', 'ملاعب عالمية'], ['#/stadiums/arab', 'ملاعب عربية']],
};
const strip = document.querySelector('.strip'), box = document.createElement('div');
box.className = 'submenu'; box.hidden = true; document.body.append(box);
let timer, owner;
const close = () => { box.hidden = true; owner?.setAttribute('aria-expanded', 'false'); owner = null; };
const later = () => { clearTimeout(timer); timer = setTimeout(close, 250); };
function open(a) {
  clearTimeout(timer); if (owner === a) return; close(); owner = a; a.setAttribute('aria-expanded', 'true');
  box.innerHTML = SUBS[a.getAttribute('href')].map(([h, t]) => `<a href="${h}">${t}</a>`).join('');
  box.hidden = false;
  const r = a.getBoundingClientRect();
  box.style.top = `${r.bottom + 6}px`;
  box.style.left = `${Math.max(8, Math.min(r.right - box.offsetWidth, document.documentElement.clientWidth - box.offsetWidth - 8))}px`;
}
for (const a of strip.querySelectorAll('a')) {
  if (!SUBS[a.getAttribute('href')]) continue;
  a.classList.add('has-sub'); a.setAttribute('aria-haspopup', 'true'); a.setAttribute('aria-expanded', 'false');
  a.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') open(a); });
  a.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') later(); });
  a.addEventListener('focus', () => { if (a.matches(':focus-visible')) open(a); });
  // الضغطة تفتح الصفحة مباشرة (وفيها اختيار الفئة). القائمة المنسدلة تبقى للمؤشر ولوحة المفاتيح
  a.addEventListener('click', close);
}
box.addEventListener('pointerenter', () => clearTimeout(timer));
box.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') later(); });
box.addEventListener('click', close);
addEventListener('pointerdown', e => { if (!box.contains(e.target) && !e.target.closest('.has-sub')) close(); });
addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
addEventListener('scroll', close, { passive: true });
strip.addEventListener('scroll', close, { passive: true });
addEventListener('hashchange', close);
