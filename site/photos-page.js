// أرشيف الصور: اللاعبون والأندية والمنتخبات، مع المصور والرخصة لكل صورة
import { NAT, NATS } from './nats.js';
let lib, asked;
export const load = redraw => { if (lib || asked) return; asked = true; fetch('data/library.json').then(r => r.ok ? r.json() : { people: [] }).then(j => { lib = j; }, () => { lib = { people: [] }; }).then(redraw); };
const KIND = { match: 'مباريات', training: 'تدريبات', joy: 'احتفالات', press: 'مؤتمرات ولقاءات', official: 'صور رسمية', face: 'بورتريه' };
const ONE = { match: 'من مباراة', training: 'من التدريبات', joy: 'احتفال', press: 'مؤتمر أو لقاء صحفي', official: 'صورة رسمية', face: 'بورتريه' };
export const kindName = k => ONE[k] || '';
const DAY = new Intl.DateTimeFormat('ar-MA', { day: 'numeric', month: 'long', year: 'numeric', numberingSystem: 'latn' });
const source = f => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(f.replace(/ /g, '_'))}`;
const fold = s => String(s).replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase();
const count = n => n === 1 ? 'صورة واحدة' : n === 2 ? 'صورتان' : n <= 10 ? `${n} صور` : `${n} صورة`;
// الأندية والمنتخبات مجمّعة من صور كل اللاعبين
const teams = s => { const m = new Map(); for (const p of lib.people) for (const x of p.l) if (x.s === s && x.t) (m.get(x.t) || m.set(x.t, []).get(x.t)).push({ ...x, who: p.ar }); return [...m].sort((a, b) => b[1].length - a[1].length); };
const shot = (x, c, who) => `<figure class="shot"><button data-shot="${c.esc(x.f)}" aria-label="تكبير صورة ${c.esc(who)}"><img src="${c.esc(c.file(x.f, 500))}" alt="${c.esc(`${who}${x.t ? `، ${x.t}` : ''}${x.d ? `، ${x.d.slice(0, 4)}` : ''}`)}" ${x.w ? `width="${x.w}" height="${x.h}" ` : ''}loading="lazy" decoding="async"></button><figcaption>${[x.who && `<b>${c.esc(x.who)}</b>`, [ONE[x.k], x.t && `<bdi>${c.esc(x.t)}</bdi>`].filter(Boolean).join('، '), x.d && DAY.format(new Date(x.d))].filter(Boolean).map(t => `<span>${t}</span>`).join('')}<small>${x.by ? `تصوير <bdi>${c.esc(x.by)}</bdi>. ` : ''}<a class="link" href="${source(x.f)}" target="_blank" rel="noopener">الرخصة: <bdi>${c.esc(x.lic)}</bdi></a></small></figcaption></figure>`;
const wall = (l, c, who, base, f) => {
  const picks = [['الكل', '']], add = (k, t) => l.some(x => key(x).includes(k)) && picks.push([t, k]), key = x => [x.k && `k:${x.k}`, x.t && `t:${x.t}`, x.d && `y:${x.d.slice(0, 4)}`];
  for (const k in KIND) add(`k:${k}`, KIND[k]);
  if (who) for (const [t, s] of new Map(l.filter(x => x.t).map(x => [x.t, x.s]))) add(`t:${t}`, s === 'n' ? `منتخب ${t}` : t);
  for (const y of [...new Set(l.map(x => x.d?.slice(0, 4)).filter(Boolean))].sort().reverse()) add(`y:${y}`, y);
  const list = f ? l.filter(x => key(x).includes(f)) : l;
  return `${picks.length > 2 ? `<div class="tabs shelf">${picks.map(([t, k]) => `<a class="tab" href="${base}${k ? `~${encodeURIComponent(k)}` : ''}" ${k === f ? 'aria-current="true"' : ''}><bdi>${c.esc(t)}</bdi></a>`).join('')}</div>` : ''}${c.paged(list, 24, part => `<div class="wall">${part.map(x => shot(x, c, x.who || who)).join('')}</div>`)}`;
};
const nav = on => `<div class="tabs shelf">${[['', 'اللاعبون'], ['clubs', 'الأندية'], ['nations', 'المنتخبات']].filter(([k]) => !k || teams(k[0]).length).map(([k, t]) => `<a class="tab" href="#/photos${k ? `/${k}` : ''}" ${k === on ? 'aria-current="true"' : ''}>${t}</a>`).join('')}</div>`;
const tile = (href, x, t, n, c) => `<a class="album" href="${href}"><img src="${c.esc(c.file(x.f, 330))}" alt="" loading="lazy" decoding="async"><b><bdi>${c.esc(t)}</bdi></b><small>${count(n)}</small></a>`;
export function photosPage(arg, c) {
  load(c.redraw); if (!lib) return '<p class="empty">جارٍ التحميل…</p>';
  const [id, f = ''] = (arg || '').split('~');
  if (/^Q\d+$/.test(id)) {
    const p = lib.people.find(p => p.q === id); if (!p) return c.none('لا توجد صور مرخصة لهذا اللاعب بعد. <a class="link" href="#/photos">كل الصور</a>');
    return `<div class="page"><h1>صور <bdi>${c.esc(p.ar)}</bdi></h1><p>${count(p.l.length)} برخص حرة.${p.id ? ` <a class="link" href="#/player/${encodeURIComponent(p.id)}">ملف اللاعب</a>` : ''}</p></div>${wall(p.l, c, p.ar, `#/photos/${id}`, f)}`;
  }
  if (/^[cn]-/.test(id)) {
    const t = id.slice(2), l = teams(id[0]).find(x => x[0] === t)?.[1]; if (!l) return c.none('لا توجد صور مصنفة هنا. <a class="link" href="#/photos">كل الصور</a>');
    return `<div class="page"><h1>${id[0] === 'n' ? 'صور منتخب' : 'صور'} <bdi>${c.esc(t)}</bdi></h1><p>${count(l.length)} للاعبين عرب ونجوم ظهروا في أخبارنا.</p></div>${wall(l, c, '', `#/photos/${encodeURIComponent(id)}`, f)}`;
  }
  const total = lib.people.reduce((s, p) => s + p.l.length, 0), head = `<div class="page"><h1>أرشيف الصور</h1><p>${count(total)} لـ${lib.people.length} لاعباً ومدرباً، كلها برخص حرة مع رابط المصدر. يكبر الأرشيف مع كل تحديث.</p></div>`;
  if (id === 'clubs' || id === 'nations') { const s = id[0]; return `${head}${nav(id)}${c.paged(teams(s), 36, part => `<div class="albums">${part.map(([t, l]) => tile(`#/photos/${encodeURIComponent(`${s}-${t}`)}`, l[0], s === 'n' ? `منتخب ${t}` : t, l.length, c)).join('')}</div>`)}`; }
  const nat = NAT[id] ? id : '', l = lib.people.filter(p => !nat || p.nat === nat);
  return `${head}${nav(nat ? null : '')}<label class="pick">الجنسية <select data-go="#/photos/"><option value="">الكل</option>${NATS.filter(([cc]) => lib.people.some(p => p.nat === cc)).map(([cc, land]) => `<option value="${cc}" ${cc === nat ? 'selected' : ''}>${land}</option>`).join('')}</select></label>${c.paged(l, 36, part => `<div class="albums">${part.map(p => tile(`#/photos/${p.q}`, p.l[0], p.ar, p.l.length, c)).join('')}</div>`)}`;
}
// شريط صور في ملف اللاعب
export function strip(id, c) {
  load(c.redraw); const p = lib?.people.find(p => p.id === id); if (!p || p.l.length < 2) return '';
  return `<section class="block"><div class="head"><h2>أرشيف صوره</h2><a href="#/photos/${p.q}">كل الصور (${p.l.length})</a></div><div class="wall few">${p.l.slice(0, 4).map(x => shot(x, c, p.ar)).join('')}</div></section>`;
}
addEventListener('change', e => { const s = e.target.closest?.('select[data-go]'); if (s) location.hash = s.dataset.go + s.value; });
// تكبير الصورة داخل الموقع
addEventListener('click', e => {
  const b = e.target.closest?.('[data-shot]'); if (!b) return;
  const d = document.createElement('dialog'), fig = b.closest('figure'); d.className = 'zoom';
  d.innerHTML = `<button class="x" aria-label="إغلاق">✕</button><img src="${b.querySelector('img').src.replace(/width=\d+/, 'width=1280')}" alt="${b.querySelector('img').alt.replace(/"/g, '&quot;')}">${fig.querySelector('figcaption').outerHTML}`;
  document.body.append(d); d.showModal(); d.addEventListener('close', () => d.remove()); d.addEventListener('click', x => { if (x.target === d || x.target.closest('.x')) d.close(); });
  addEventListener('hashchange', () => d.open && d.close(), { once: true });
});
