// بطاقات الأخبار، الأخبار المرتبطة، وأزرار المشاركة
import { NATS } from './nats.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LAND = Object.fromEntries(NATS.map(x => [x[0], x[1]]));
const KIND = { injury: 'إصابات', transfer: 'انتقالات', quote: 'تصريحات', goal: 'أهداف' };
const SECTION = { ma: 'المغرب', pros: 'المحترفون', world: 'عالمي', arab: 'الكرة العربية', league: 'الدوريات', fans: 'الجماهير', wfans: 'الجماهير', moment: 'لقطة', talent: 'المواهب' };
const COUNTRY = { ma: 'المغرب', dz: 'الجزائر', tn: 'تونس', eg: 'مصر', sa: 'السعودية', qa: 'قطر', ae: 'الإمارات', iq: 'العراق', ly: 'ليبيا' };
export const tag = n => KIND[n.cat] || COUNTRY[n.cc] || SECTION[n.section] || LAND[n.nat] || 'أخبار';
// رابط المشاركة: الصفحة الثابتة التي يولدها scripts/seo.mjs، وما يُنشر من الجدول يبقى برابط الموقع
export const shareUrl = n => !/^(own|fan)-/.test(n.id) && /^[\w-]+$/.test(String(n.id)) ? `https://yallahpro.com/a/${n.id}.html` : `https://yallahpro.com/#/story/${encodeURIComponent(n.id)}`;
export function shareBar(n) {
  const u = encodeURIComponent(shareUrl(n)), t = encodeURIComponent(n.title);
  const a = (href, label, cls) => `<a class="${cls}" href="${href}" target="_blank" rel="noopener">${label}</a>`;
  return `<div class="share" aria-label="مشاركة الخبر">${a(`https://wa.me/?text=${t}%20${u}`, 'واتساب', 'wa')}${a(`https://www.facebook.com/sharer/sharer.php?u=${u}`, 'فيسبوك', 'fb')}${a(`https://x.com/intent/post?text=${t}&url=${u}`, 'منصة X', 'xx')}<button type="button" data-share="${esc(shareUrl(n))}" data-title="${esc(n.title)}">نسخ الرابط</button></div>`;
}
const NAMES = ['ريال مدريد', 'برشلونة', 'ليفربول', 'مانشستر يونايتد', 'مانشستر سيتي', 'أرسنال', 'آرسنال', 'تشيلسي', 'توتنهام', 'يوفنتوس', 'ميلان', 'بايرن', 'باريس سان جيرمان', 'الأهلي', 'الزمالك', 'الرجاء', 'الوداد', 'الجيش الملكي', 'نهضة بركان', 'الهلال', 'النصر', 'الترجي', 'النادي الإفريقي', 'مولودية الجزائر',
  'محمد صلاح', 'رياض محرز', 'حكيمي', 'إبراهيم دياز', 'ياسين بونو', 'النصيري', 'مرموش', 'سالم الدوسري', 'أكرم عفيف', 'ميسي', 'رونالدو', 'مبابي', 'هالاند', 'يامال', 'فينيسيوس'];
// أقصى خبرين عن كل لاعب أو نادٍ مذكور في العنوان، ثم أخبار من نفس القسم
export function related(n, all) {
  const names = [...new Set([n.playerAr, ...NAMES.filter(x => n.title.includes(x))].filter(Boolean))].slice(0, 3);
  const rest = all.filter(x => x.id !== n.id && !['moment', 'fans', 'wfans', 'talent'].includes(x.section)).sort((a, b) => b.date.localeCompare(a.date));
  const name = names.find(k => rest.some(x => x.title.includes(k)));
  const same = name ? rest.filter(x => x.title.includes(name)).slice(0, 4) : [];
  const near = rest.filter(x => !same.includes(x) && x.section === n.section && (n.cc ? x.cc === n.cc : n.league ? x.league === n.league : true)).slice(0, 4);
  return { name, same, near: near.length ? near : rest.filter(x => !same.includes(x) && x.section === n.section).slice(0, 4) };
}
// رابط منشور رسمي على X أو إنستغرام في سطر وحده يظهر داخل المقال بإطار المنصة نفسها، كما تسمح بذلك
export const POST = /^https:\/\/(?:www\.)?(?:(?:x|twitter)\.com\/\w+\/status\/(\d{5,25})|instagram\.com\/(p|reel)\/([\w-]{5,20}))\/?(?:\?\S*)?$/;
const post = ([, x, kind, ig]) => `<iframe class="post" loading="lazy" title="منشور رسمي" src="${x ? `https://platform.twitter.com/embed/Tweet.html?id=${x}&lang=ar` : `https://www.instagram.com/${kind}/${ig}/embed`}"></iframe>`;
export const paragraphs = text => String(text || '').split(/\n{2,}/).map(p => POST.test(p.trim()) ? post(p.trim().match(POST)) : p.startsWith('## ') ? `<h2>${esc(p.slice(3))}</h2>` : `<p>${esc(p)}</p>`).join('');
addEventListener('click', async e => {
  const b = e.target.closest('[data-share]'); if (!b) return;
  try { await navigator.clipboard.writeText(b.dataset.share); b.textContent = 'نُسخ الرابط'; } catch { if (navigator.share) navigator.share({ url: b.dataset.share, title: b.dataset.title }).catch(() => {}); }
});
