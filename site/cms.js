// المحتوى المنشور من المحرر: تعديل المقالات، مقالات جديدة، ونصوص الصفحات
import { show, fromText } from './clean.js';
let list = [];
const full = new Map();
export const cmsEntry = key => list.find(e => e.key === key);
export function cmsLoad(url, redraw) {
  if (!url) return;
  fetch(`${url}?q=content`).then(r => r.json()).then(r => {
    if (!Array.isArray(r.content) || JSON.stringify(r.content) === JSON.stringify(list)) return;
    list = r.content; full.clear(); redraw();
  }).catch(() => {});
}
// يطبّق التعديلات على قائمة الأخبار. المقال المعدَّل يبقى حتى لو خرج من الخلاصة الآلية
export function cmsApply(news) {
  const by = new Map(list.filter(e => e.key.startsWith('a:')).map(e => [e.key.slice(2), e])), seen = new Set();
  const merge = (a, e) => ({ ...a, title: e.title, text: e.excerpt || a.text, section: e.section || a.section, cat: e.cat || a.cat, nat: e.nat || a.nat, cms: e.key, ...(e.cover && { img: e.cover, pic: null, video: null }), ...(e.source && { sources: [{ name: e.source }] }), also: null });
  const out = [];
  for (const a of news) { const e = by.get(String(a.id)); if (!e) out.push(a); else { seen.add(String(a.id)); if (!e.hide) out.push(merge(a, e)); } }
  for (const [id, e] of by) if (!seen.has(id) && !e.hide) out.push(merge({ id, date: e.date, text: '', section: 'ma', cat: 'general', sources: [] }, e));
  return out.sort((a, b) => String(b.date).localeCompare(String(a.date)));
}
// نص المقال أو الصفحة كاملاً: يُطلب عند فتحها فقط
export function cmsBody(url, key, redraw) {
  if (!cmsEntry(key) || !url) return null;
  if (full.has(key)) return full.get(key);
  full.set(key, null);
  fetch(`${url}?q=page&key=${encodeURIComponent(key)}`).then(r => r.json()).then(r => {
    if (!r.page) return;
    const d = r.page;
    full.set(key, { ...d, body: show(d.html || fromText(d.excerpt)) }); redraw();
  }).catch(() => full.delete(key));
  return null;
}
