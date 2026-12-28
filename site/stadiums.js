// بلوك الملاعب: عالمية حسب القارة والدولة، وعربية حسب الدولة (البيانات من ويكي بيانات والصور من ويكيميديا كومنز)
import { NATS, NAT } from './nats.js';
import { paged } from './community.js';
const CONT = [['europe', 'أوروبا', '🇪🇺'], ['america', 'الأمريكتان', '🌎'], ['asia', 'آسيا', '🌏'], ['africa', 'أفريقيا', '🌍']];
let data = null, loading = false;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const photo = (s, w) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(s.img)}?width=${w}`;
const num = n => n.toLocaleString('en-US');
export function loadStadiums(redraw) {
  if (data || loading) return; loading = true;
  fetch('stadiums.json').then(r => r.json()).then(j => { data = j; redraw(); }).catch(() => { loading = false; });
}
const card = s => `<a class="stad" href="#/stadiums/s-${s.id}"><img src="${esc(photo(s, 500))}" alt="" loading="lazy" data-l="🏟️"><b>${esc(s.name)}</b><small>${[s.city, s.land].filter(Boolean).map(esc).join('، ')}</small>
<span>${s.cap ? `<i>السعة ${num(s.cap)}</i>` : ''}${s.year ? `<i>تأسس ${s.year}</i>` : ''}</span></a>`;
export const stadiumName = id => data?.find(s => s.id === id)?.name || 'الملعب';
export function stadiumsPage(arg, x) {
  const [a = '', b = '', c = ''] = String(arg || '').split('~');
  const head = (t, p = '') => `<div class="page"><h1>${t}</h1>${p ? `<p>${p}</p>` : ''}</div>`;
  if (!a) return head('الملاعب', 'اختر من القائمة.')
    + `<details class="drop" data-id="st-w" open><summary>ملاعب عالمية</summary>${CONT.map(([k, n, i]) => `<a href="#/stadiums/w~${k}">${i} ${n}</a>`).join('')}</details>
<details class="drop" data-id="st-a"><summary>ملاعب عربية</summary><a href="#/stadiums/arab">كل الدول العربية</a>${NATS.slice(0, 6).map(([cc, land]) => `<a href="#/stadiums/a~${cc}">${x.flag(cc)} ملاعب ${land}</a>`).join('')}</details>`;
  if (!data) { loadStadiums(x.redraw); return head('الملاعب') + '<p class="empty">جارٍ التحميل…</p>'; }
  if (a.startsWith('s-')) {
    const s = data.find(s => s.id === a.slice(2)); if (!s) return head('الملاعب') + x.none('هذا الملعب غير موجود.');
    const rows = [['الدولة', s.land], ['المدينة', s.city], ['سنة التأسيس', s.year], ['السعة', s.cap && `${num(s.cap)} متفرج`], ['المساحة', s.area && `${num(Math.round(s.area))} متر مربع`], ['يستضيف', s.team]].filter(r => r[1]);
    return `<article class="stadium"><img src="${esc(photo(s, 1280))}" alt="${esc(s.name)}" data-l="🏟️"><h1>${esc(s.name)}</h1><dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><p class="note">المعلومات من ويكي بيانات، والصورة من ويكيميديا كومنز برخصة حرة.</p></article>`;
  }
  const grid = l => l.length ? paged(l, 24, part => `<div class="stads">${part.map(card).join('')}</div>`) : x.none('لا توجد ملاعب موثقة بصورة لهذه الدولة بعد.');
  if (a === 'arab') return head('ملاعب عربية') + `<div class="flaggrid">${NATS.map(([cc, land]) => `<a href="#/stadiums/a~${cc}">${x.flag(cc)}<span>${land} (${data.filter(s => s.cc === cc).length})</span></a>`).join('')}</div>`;
  if (a === 'a') return head(`ملاعب ${esc(NAT[b]?.land || '')}`) + grid(data.filter(s => s.cc === b));
  const cont = CONT.find(k => k[0] === b) || CONT[0], inCont = data.filter(s => !s.arab && s.cont === cont[0]);
  if (c) return head(`ملاعب ${esc(data.find(s => s.cc === c)?.land || '')}`) + grid(data.filter(s => s.cc === c));
  const lands = Object.values(inCont.reduce((o, s) => { (o[s.cc] ||= { cc: s.cc, land: s.land, n: 0 }).n++; return o; }, {})).filter(l => l.cc && l.land).sort((p, q) => q.n - p.n);
  return head(`ملاعب ${cont[1]}`, `${inCont.length} ملعباً. اختر الدولة.`) + `<div class="flaggrid">${lands.map(l => `<a href="#/stadiums/w~${cont[0]}~${l.cc}">${x.flag(l.cc)}<span>${esc(l.land)} (${l.n})</span></a>`).join('')}</div>`;
}
