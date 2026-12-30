// بلوك الملاعب: عالمية حسب القارة والدولة، وعربية حسب الدولة (البيانات من ويكي بيانات والصور من ويكيميديا كومنز)
import { NATS, NAT } from './nats.js';
import { paged } from './community.js';
const CONT = [['europe', 'أوروبا', '🇪🇺'], ['asia', 'آسيا', '🌏'], ['africa', 'أفريقيا', '🌍'], ['america', 'الأمريكتان', '🌎'], ['oceania', 'أوقيانوسيا', '🏝️']];
const SHAPE = { europe: 'europe', asia: 'asia', africa: 'africa', north: 'america', south: 'america' };
let data = null, maps = null, loading = false;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const photo = (s, w) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(s.img)}?width=${w}`;
const num = n => n.toLocaleString('en-US');
export function loadStadiums(redraw) {
  if (data || loading) return; loading = true;
  Promise.all(['stadiums.json', 'stad-map.json'].map(f => fetch(f).then(r => r.json()))).then(([j, m]) => { data = j; maps = m; redraw(); }).catch(() => { loading = false; });
}
const card = s => `<a class="stad" href="#/stadiums/s-${s.id}"><img src="${esc(photo(s, 500))}" alt="" loading="lazy" data-l="🏟️"><b>${esc(s.name)}</b><small>${[s.city, s.land].filter(Boolean).map(esc).join('، ')}</small>
<span>${s.cap ? `<i>السعة ${num(s.cap)}</i>` : ''}${s.year ? `<i>تأسس ${s.year}</i>` : ''}</span></a>`;
export const stadiumName = id => data?.find(s => s.id === id)?.name || 'الملعب';
// خريطة القارة: كل دولة فيها ملاعب قابلة للضغط
function countries(cont, lands) {
  const m = maps?.[cont]; if (!m) return '';
  const link = cc => `#/stadiums/w~${cont}~${cc}`;
  return `<svg class="map stmap" viewBox="${m.box}" role="group" aria-label="خريطة الدول">${m.shapes.map(([cc, d], i) => lands[cc] ? `<a href="${link(cc)}" aria-label="${esc(lands[cc].land)}"><path class="land in h${i % 4}" d="${d}"><title>${esc(lands[cc].land)}</title></path></a>` : `<path class="land" d="${d}"/>`).join('')}
${Object.entries(m.pos).filter(([cc]) => lands[cc]?.n >= 8).map(([cc, [x, y]]) => `<a href="${link(cc)}" tabindex="-1"><text x="${x}" y="${y}">${esc(lands[cc].land)}</text></a>`).join('')}</svg>`;
}
const world = m => m ? `<svg class="map stmap" viewBox="${m.box}" role="group" aria-label="خريطة القارات">${m.shapes.map(([k, d], i) => SHAPE[k] ? `<a href="#/stadiums/w~${SHAPE[k]}" aria-label="${CONT.find(c => c[0] === SHAPE[k])[1]}"><path class="land in h${i % 4}" d="${d}"/></a>` : `<path class="land" d="${d}"/>`).join('')}
${Object.entries(m.labels).map(([k, [x, y]]) => `<a href="#/stadiums/w~${SHAPE[k]}" tabindex="-1"><text x="${x}" y="${y}">${CONT.find(c => c[0] === SHAPE[k])[1]}</text></a>`).join('')}</svg>` : '';
export function stadiumsPage(arg, x) {
  const [a = '', b = '', c = '', d = ''] = String(arg || '').split('~');
  const head = (t, p = '') => `<div class="page"><h1>${t}</h1>${p ? `<p>${p}</p>` : ''}</div>`;
  if (!data) { loadStadiums(x.redraw); return head('الملاعب') + '<p class="empty">جارٍ التحميل…</p>'; }
  const tiles = `<div class="flaggrid">${CONT.map(([k, n, i]) => `<a href="#/stadiums/w~${k}"><span class="ball">${i}</span><span>${n}</span></a>`).join('')}<a href="#/stadiums/arab"><span class="ball">🕌</span><span>الملاعب العربية</span></a></div>`;
  if (!a) return head('الملاعب', `${num(data.length)} ملعباً في ${new Set(data.map(s => s.cc)).size} دولة. اضغط على قارة في الخريطة.`) + world(x.world) + tiles;
  if (a.startsWith('s-')) {
    const s = data.find(s => s.id === a.slice(2)); if (!s) return head('الملاعب') + x.none('هذا الملعب غير موجود.');
    const rows = [['الدولة', s.land], ['المدينة', s.city], ['سنة التأسيس', s.year], ['السعة', s.cap && `${num(s.cap)} متفرج`], ['المهندس المعماري', s.arch], ['المساحة', s.area && `${num(Math.round(s.area))} متر مربع`], ['يستضيف', s.team]].filter(r => r[1]);
    return `<article class="stadium"><figure class="cine"><img src="${esc(photo(s, 1280))}" alt="${esc(s.name)}" data-l="🏟️"></figure><h1>${esc(s.name)}</h1><dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><p class="note">المعلومات من ويكي بيانات، والصورة من ويكيميديا كومنز برخصة حرة.</p></article>`;
  }
  const grid = l => l.length ? paged(l, 24, part => `<div class="stads">${part.map(card).join('')}</div>`) : x.none('لا توجد ملاعب موثقة بصورة لهذه الدولة بعد.');
  // مدن الدولة ثم ملاعبها
  const country = (cc, base, city) => {
    const all = data.filter(s => s.cc === cc), by = {};
    for (const s of all) if (s.city) by[s.city] = (by[s.city] || 0) + 1;
    const cities = Object.entries(by).sort((p, q) => q[1] - p[1] || p[0].localeCompare(q[0], 'ar'));
    const want = decodeURIComponent(city);
    const chip = ([n, k]) => `<a href="${base}~${encodeURIComponent(n)}" ${n === want ? 'aria-current="true"' : ''}>${esc(n)} (${k})</a>`;
    return head(`ملاعب ${esc(all[0]?.land || NAT[cc]?.land || '')}${want ? `، ${esc(want)}` : ''}`, `${all.length} ملعباً. اختر المدينة أو الملعب.`)
      + (cities.length > 1 ? `<div class="chips">${cities.slice(0, 14).map(chip).join('')}</div>${cities.length > 14 ? `<details class="drop" data-id="cities-${cc}"><summary>كل المدن (${cities.length})</summary><div class="chips">${cities.slice(14).map(chip).join('')}</div></details>` : ''}` : '')
      + grid(want ? all.filter(s => s.city === want) : all);
  };
  if (a === 'arab') return head('ملاعب عربية') + `<div class="flaggrid">${NATS.map(([cc, land]) => `<a href="#/stadiums/a~${cc}">${x.flag(cc)}<span>${land} (${data.filter(s => s.cc === cc).length})</span></a>`).join('')}</div>`;
  if (a === 'a') return country(b, `#/stadiums/a~${b}`, c);
  const cont = CONT.find(k => k[0] === b) || CONT[0], inCont = data.filter(s => s.cont === cont[0]);
  if (c) return country(c, `#/stadiums/w~${cont[0]}~${c}`, d);
  const lands = inCont.reduce((o, s) => { (o[s.cc] ||= { cc: s.cc, land: s.land, n: 0 }).n++; return o; }, {});
  const list = Object.values(lands).filter(l => l.land).sort((p, q) => q.n - p.n);
  return head(`ملاعب ${cont[1]}`, `${inCont.length} ملعباً في ${list.length} دولة. اختر الدولة.`) + countries(cont[0], lands) + `<div class="flaggrid">${list.map(l => `<a href="#/stadiums/w~${cont[0]}~${l.cc}">${x.flag(l.cc)}<span>${esc(l.land)} (${l.n})</span></a>`).join('')}</div>`;
}
