// مركز بيانات كرة القدم: اللاعبون العالميون، الأندية، المقارنة، المواهب، وسجلات المال بمصادرها
import { LEAGUES, POS, KIND, TRUST, ARAB, money, clubStats, talents } from './hub-core.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let H = { redraw() {}, teamAr: n => n, names: () => ({}), vote: () => '' };
export const wireHub = h => { H = h; };

// ---------- البيانات ----------
let data = null, rows = [], loading = false, failed = false, cache = null;
function load() {
  if (data || loading) return;
  loading = true; failed = false;
  fetch('data/hub.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw 0; return r.json(); }).then(j => {
    data = j; H.redraw();
    const url = H.vote(); if (url) fetch(`${url}?q=hub`).then(r => r.json()).then(r => { if (r.hub) { rows = r.hub; cache = null; H.redraw(); } }).catch(() => {});
  }).catch(() => { loading = false; failed = true; H.redraw(); });
}
const index = () => cache ||= { p: new Map(data.players.map(p => [p.id, p])), c: new Map(data.clubs.map(c => [c.id, c])), m: money(rows), ar: H.names() };

// أحدث قيمة مسجلة بمصدرها لكل لاعب، بالاسم: تستعملها بورصة المحترفين العرب
const plain = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').trim();
let named = null;
export function sourcedValues() {
  const url = H.vote();
  if (named === null && url) {
    named = new Map();
    fetch(`${url}?q=hub`).then(r => r.json()).then(r => {
      for (const x of (r.hub || []).filter(x => x.kind === 'value' && /^https:\/\//.test(x.source)).sort((a, b) => a.date.localeCompare(b.date))) named.set(plain(x.name), x);
      if (named.size) H.redraw();
    }).catch(() => {});
  }
  return { get: name => named?.get(plain(name)) };
}

// أسماء الدول بالعربية من المتصفح نفسه
let iso = null;
const nat = en => {
  if (!iso) {
    iso = new Map([['England', 'إنجلترا'], ['Scotland', 'اسكتلندا'], ['Wales', 'ويلز'], ['Northern Ireland', 'أيرلندا الشمالية']]);
    const e = new Intl.DisplayNames('en', { type: 'region', fallback: 'none' }), a = new Intl.DisplayNames('ar', { type: 'region' }), A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    for (const x of A) for (const y of A) { const n = e.of(x + y); if (n && !iso.has(n)) iso.set(n, a.of(x + y)); }
    for (const [from, to] of [['Ivory Coast', 'Côte d’Ivoire'], ['Turkey', 'Türkiye'], ['Congo DR', 'Congo - Kinshasa'], ['USA', 'United States']]) if (iso.has(to)) iso.set(from, iso.get(to));
  }
  return iso.get(en) || en;
};
const euro = v => v >= 1e6 ? `${+(v / 1e6).toFixed(1)} م €` : `${Math.round(v / 1e3)} ألف €`;
const name = p => index().ar[p.n] || p.n;
const club = id => index().c.get(id);
const clubName = c => c ? H.teamAr(c.n) : '';
const crest = c => /^https:\/\/a\.espncdn\.com\//.test(c?.logo || '') ? `<img class="crest" src="${esc(c.logo)}" alt="" loading="lazy">` : '';
const commons = (f, w) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(f)}?width=${w}`;
const photo = (p, w = 120) => p.ph ? `<img class="face" src="${esc(commons(p.ph, w))}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="face" aria-hidden="true">${esc(name(p).charAt(0))}</span>`;
const plink = p => `<a class="who" href="#/data/p-${esc(p.id)}">${photo(p)}<span><b><bdi>${esc(name(p))}</bdi></b><small><bdi>${esc(clubName(club(p.c)))}</bdi>، ${esc(nat(p.nat))}${p.age ? `، ${p.age} سنة` : ''}</small></span></a>`;
const tabs = cur => `<div class="tabs shelf">${[['', 'اللاعبون'], ['/clubs', 'الأندية'], ['/compare', 'المقارنة'], ['/talents', 'المواهب'], ['/values', 'القيم والصفقات'], ['/moves', 'الانتقالات'], ['/about', 'المصادر والمعايير']].map(([k, v]) => `<a class="tab" href="#/data${k}" ${k === `/${cur}` || k === cur ? 'aria-current="true"' : ''}>${v}</a>`).join('')}</div>`;
const head = (cur, h = 'مركز بيانات كرة القدم', p = '') => `<div class="page"><h1>${h}</h1>${p ? `<p>${p}</p>` : ''}</div>${tabs(cur)}`;
const stamp = () => `<p class="satstamp">قوائم الأندية وإحصائيات الموسم من ESPN، آخر تحديث <bdi>${esc(data.updated)}</bdi>. القيم والأسعار والعقود تظهر فقط حين يوجد لها مصدر.</p>`;
const empty = t => `<p class="empty">${t}</p>`;

// ---------- اللاعبون ----------
const F = { q: '', l: '', c: '', pos: '', nat: '', age: '', sort: 'g', shown: 50 };
const norm = s => String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[أإآ]/g, 'ا');
const SORT = { g: 'الأهداف', as: 'التمريرات الحاسمة', ap: 'المباريات', young: 'الأصغر سناً', value: 'القيمة السوقية المسجلة' };
function pick() {
  const { c, m, ar } = index(), q = norm(F.q), v = p => m.get(p.id)?.value?.amount || 0;
  return data.players.filter(p => (!q || norm(`${p.n} ${ar[p.n] || ''}`).includes(q)) && (!F.l || c.get(p.c)?.l === F.l) && (!F.c || p.c === F.c) && (!F.pos || p.pos === F.pos)
    && (!F.nat || (F.nat === 'arab' ? ARAB.has(p.nat) : p.nat === F.nat)) && (!F.age || (p.age && p.age <= +F.age)))
    .sort((a, b) => F.sort === 'young' ? (a.age || 99) - (b.age || 99) : F.sort === 'value' ? v(b) - v(a) || b.g - a.g : b[F.sort] - a[F.sort] || b.g - a.g || a.n.localeCompare(b.n));
}
const line = p => { const v = index().m.get(p.id)?.value; return `<li>${plink(p)}<span class="pstats"><b>${p.g}</b><small>هدف</small></span><span class="pstats"><b>${p.as}</b><small>تمريرة</small></span><span class="pstats"><b>${p.ap}</b><small>مباراة</small></span>${v ? `<span class="pstats val"><b>${euro(v.amount)}</b><small>تقدير</small></span>` : ''}</li>`; };
function listHtml() {
  const l = pick();
  return `<p class="note">${l.length} لاعب</p>${l.length ? `<ol class="plist">${l.slice(0, F.shown).map(line).join('')}</ol>` : empty('لا يوجد لاعب بهذه المواصفات. أزل أحد المرشحات.')}${l.length > F.shown ? '<p class="row"><button class="btn" data-hub="more">المزيد</button></p>' : ''}`;
}
const select = (k, label, options, all = 'الكل') => `<label>${label}<select data-hubf="${k}">${all ? `<option value="">${all}</option>` : ''}${options.map(([v, t]) => `<option value="${esc(v)}" ${F[k] === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
function playersPage() {
  const nations = [...new Set(data.players.map(p => p.nat).filter(Boolean))].map(n => [n, nat(n)]).sort((a, b) => a[1].localeCompare(b[1], 'ar'));
  const clubs = data.clubs.filter(c => !F.l || c.l === F.l).map(c => [c.id, clubName(c)]).sort((a, b) => a[1].localeCompare(b[1], 'ar'));
  return `${head('', undefined, `${data.players.length} لاعباً في ${data.clubs.length} نادياً من ${LEAGUES.length} دوريات.`)}${stamp()}
<div class="satfilters"><label class="wide">اسم اللاعب<input type="search" data-hubf="q" value="${esc(F.q)}" placeholder="Mbappé، حكيمي…"></label>
${select('l', 'الدوري', LEAGUES)}${select('c', 'النادي', clubs)}${select('pos', 'المركز', Object.entries(POS))}${select('nat', 'الجنسية', [['arab', 'كل العرب'], ...nations])}${select('age', 'العمر حتى', ['18', '21', '23', '30'].map(a => [a, `${a} سنة`]))}${select('sort', 'الترتيب حسب', Object.entries(SORT), '')}</div>
<div id="hublist">${listHtml()}</div>
<p class="note"><a class="link" href="#/market">بورصة المحترفين العرب</a> باقية كما هي.</p>`;
}

// ---------- لاعب ----------
const src = r => `${TRUST[r.trust] || ''}، <bdi>${esc(r.date)}</bdi>، <a class="link" href="${esc(/^https:\/\//.test(r.source) ? r.source : '#')}" target="_blank" rel="noopener nofollow">المصدر</a>`;
function chart(values) {
  if (values.length < 2) return '';
  const W = 600, H_ = 200, t = values.map(v => Date.parse(v.date)), max = Math.max(...values.map(v => v.amount));
  const x = i => 40 + (W - 80) * (t[i] - t[0]) / (t.at(-1) - t[0] || 1), y = v => H_ - 30 - (H_ - 60) * v / max;
  return `<figure class="vchart"><svg viewBox="0 0 ${W} ${H_}" role="img" aria-label="تطور القيمة السوقية المسجلة" direction="ltr"><line x1="40" y1="${H_ - 30}" x2="${W - 40}" y2="${H_ - 30}"/><polyline points="${values.map((v, i) => `${x(i)},${y(v.amount)}`).join(' ')}"/>${values.map((v, i) => `<circle cx="${x(i)}" cy="${y(v.amount)}" r="5"/><text x="${x(i)}" y="${y(v.amount) - 12}">${esc(euro(v.amount))}</text><text class="d" x="${x(i)}" y="${H_ - 10}">${esc(v.date.slice(0, 7))}</text>`).join('')}</svg></figure>`;
}
const facts = list => `<dl class="satfacts">${list.filter(x => x[1] !== '' && x[1] != null).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
function playerPage(id) {
  const p = index().p.get(id);
  if (!p) return head('-') + empty('هذا اللاعب ليس في قوائم الأندية الحالية.');
  const m = index().m.get(id) || { values: [], fees: [] }, c = club(p.c), moved = data.moves.filter(x => x.id === id);
  return `<div class="page phead">${photo(p, 300)}<div><h1><bdi>${esc(name(p))}</bdi></h1><p>${crest(c)} <a class="link" href="#/data/c-${esc(p.c)}">${esc(clubName(c))}</a></p></div></div>${tabs('-')}
${p.ph ? `<p class="note">الصورة من Wikimedia Commons: <a class="link" href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(p.ph)}" target="_blank" rel="noopener">المصوّر والرخصة</a></p>` : ''}
${facts([['الجنسية', esc(nat(p.nat))], ['العمر', p.age || ''], ['تاريخ الميلاد', p.born ? `<bdi>${esc(p.born)}</bdi>` : ''], ['المركز', POS[p.pos] || ''], ['الرقم', esc(p.num)], ['الطول', p.cm ? `${p.cm} سم` : ''],
    ['القيمة السوقية', m.value ? euro(m.value.amount) : 'غير مسجلة'], ['نهاية العقد', m.contract ? `<bdi>${esc(m.contract.until)}</bdi>` : 'غير مسجلة']])}
<h2>هذا الموسم في ${esc(LEAGUES.find(l => l[0] === c?.l)?.[1] || 'الدوري')}</h2>
${facts([['مباريات', p.ap], ['أهداف', p.g], ['تمريرات حاسمة', p.as], ['تسديدات', p.sh], ['إنذارات', p.yc], ['طرد', p.rc], ...p.pos === 'G' ? [['تصديات', p.sv]] : []])}
<p class="row"><a class="btn" href="#/data/compare~${esc(id)}">قارنه بلاعب آخر</a></p>
${m.values.length ? `<h2>القيمة السوقية التقديرية</h2>${chart(m.values)}<ul class="records">${[...m.values].reverse().map(r => `<li><b>${euro(r.amount)}</b><small>${src(r)}</small></li>`).join('')}</ul>` : ''}
${m.fees.length ? `<h2>أسعار الانتقال المعلنة</h2><ul class="records">${[...m.fees].reverse().map(r => `<li><b>${euro(r.amount)}</b><span>${esc(clubName(club(r.from)) || r.from || '')} ← ${esc(clubName(club(r.to)) || r.to || '')}</span><small>${src(r)}</small></li>`).join('')}</ul>` : ''}
${m.contract ? `<p class="note">العقد: ${src(m.contract)}</p>` : ''}
${moved.length ? `<h2>تغيير نادٍ رصدناه</h2><ul class="records">${moved.map(x => `<li><span><bdi>${esc(H.teamAr(x.fromName))}</bdi> ← <bdi>${esc(H.teamAr(x.toName))}</bdi></span><small>رُصد في <bdi>${esc(x.seen)}</bdi></small></li>`).join('')}</ul>` : ''}`;
}

// ---------- الأندية ----------
let league = 'eng.1', order = 'goals';
function clubsPage() {
  const list = data.clubs.filter(c => c.l === league).map(c => ({ c, s: clubStats(data, rows, c.id) }))
    .sort((a, b) => order === 'age' ? a.s.age - b.s.age : b.s[order] - a.s[order] || clubName(a.c).localeCompare(clubName(b.c), 'ar'));
  return `${head('clubs')}${stamp()}<div class="satfilters"><label>الدوري<select data-hubl>${LEAGUES.map(([k, v]) => `<option value="${k}" ${k === league ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
<label>الترتيب حسب<select data-hubo>${[['goals', 'أهداف التشكيلة'], ['age', 'أصغر متوسط أعمار'], ['nations', 'تنوع الجنسيات'], ['value', 'القيمة المسجلة']].map(([k, v]) => `<option value="${k}" ${k === order ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>
<div class="scroll"><table class="std board"><thead><tr><th>النادي</th><th>اللاعبون</th><th>متوسط العمر</th><th>الأهداف</th><th>الجنسيات</th><th>القيمة المسجلة</th></tr></thead><tbody>${list.map(({ c, s }) => `<tr><td><a class="who" href="#/data/c-${esc(c.id)}">${crest(c)}<bdi>${esc(clubName(c))}</bdi></a></td><td>${s.squad.length}</td><td>${s.age || '-'}</td><td>${s.goals}</td><td>${s.nations}</td><td>${s.valued ? `${euro(s.value)} <small>(${s.valued}/${s.squad.length})</small>` : '-'}</td></tr>`).join('')}</tbody></table></div>`;
}
function clubPage(id) {
  const c = club(id); if (!c) return head('clubs') + empty('هذا النادي ليس في الدوريات المغطاة.');
  const s = clubStats(data, rows, id), m = index().m;
  const best = [...s.squad].sort((a, b) => (m.get(b.id)?.value?.amount || 0) - (m.get(a.id)?.value?.amount || 0)).filter(p => m.get(p.id)?.value).slice(0, 5);
  const top = [...s.squad].sort((a, b) => b.g + b.as - a.g - a.as).slice(0, 5);
  const deal = (r, other) => `<li><b>${euro(r.amount)}</b><span><bdi>${esc(name(index().p.get(r.player) || { n: r.name || r.player }))}</bdi> ${other}</span><small>${src(r)}</small></li>`;
  const mv = (x, dir) => `<li><span><bdi>${esc(x.n)}</bdi> ${dir} <bdi>${esc(H.teamAr(dir === 'من' ? x.fromName : x.toName))}</bdi></span><small>رُصد في <bdi>${esc(x.seen)}</bdi></small></li>`;
  return `<div class="page"><h1>${crest(c)} <bdi>${esc(clubName(c))}</bdi></h1></div>${tabs('-')}
${facts([['اللاعبون', s.squad.length], ['متوسط العمر', s.age || ''], ['أهداف التشكيلة', s.goals], ['الجنسيات', s.nations], ['القيمة المسجلة', s.valued ? `${euro(s.value)} لـ${s.valued} من ${s.squad.length}` : 'غير مسجلة'],
    ['مشتريات معلنة', s.bought.length ? euro(s.bought.reduce((a, r) => a + r.amount, 0)) : ''], ['مبيعات معلنة', s.sold.length ? euro(s.sold.reduce((a, r) => a + r.amount, 0)) : ''], ['صافي الإنفاق المعلن', s.bought.length || s.sold.length ? `<bdi dir="ltr">${s.net < 0 ? '-' : ''}${euro(Math.abs(s.net))}</bdi>` : 'لا صفقات مسجلة']])}
${best.length ? `<h2>أغلى اللاعبين (القيم المسجلة)</h2><ol class="plist">${best.map(line).join('')}</ol>` : ''}
<h2>الأكثر مساهمة في الأهداف</h2><ol class="plist">${top.map(line).join('')}</ol>
${s.bought.length || s.sold.length ? `<h2>صفقات بأسعار معلنة</h2><ul class="records">${s.bought.map(r => deal(r, 'قادم')).join('')}${s.sold.map(r => deal(r, 'مغادر')).join('')}</ul>` : ''}
${s.in.length || s.out.length ? `<h2>حركة رصدناها في القوائم</h2><ul class="records">${s.in.map(x => mv(x, 'من')).join('')}${s.out.map(x => mv(x, 'إلى')).join('')}</ul>` : ''}
<h2>التشكيلة</h2>${Object.entries(POS).map(([k, v]) => { const l = s.squad.filter(p => p.pos === k).sort((a, b) => b.ap - a.ap); return l.length ? `<h3 class="group-title">${v}</h3><ol class="plist">${l.map(line).join('')}</ol>` : ''; }).join('')}`;
}

// ---------- المقارنة والمواهب ----------
const picked = { a: '', b: '' };
const label = p => `${p.n} (${clubName(club(p.c))})`;
function comparePage(first) {
  if (first && index().p.has(first)) picked.a = first;
  const A = index().p.get(picked.a), B = index().p.get(picked.b);
  const input = (k, p) => `<label>${k === 'a' ? 'اللاعب الأول' : 'اللاعب الثاني'}<input type="search" list="hubnames" data-hubc="${k}" value="${p ? esc(label(p)) : ''}" placeholder="اكتب الاسم واختر من القائمة"></label>`;
  let table = '<p class="empty">اختر لاعبين لتظهر المقارنة.</p>';
  if (A && B) {
    const v = p => index().m.get(p.id)?.value?.amount || 0, per = (p, k) => p.ap ? +(p[k] / p.ap).toFixed(2) : 0;
    const list = [['العمر', p => p.age || '-', 0], ['مباريات', p => p.ap], ['أهداف', p => p.g], ['تمريرات حاسمة', p => p.as], ['أهداف لكل مباراة', p => per(p, 'g')], ['تمريرات لكل مباراة', p => per(p, 'as')], ['تسديدات', p => p.sh], ['إنذارات', p => p.yc, 0], ['القيمة المسجلة', p => v(p) ? euro(v(p)) : '-', 0]];
    table = `<div class="scroll"><table class="std board cmp"><thead><tr><th>${plink(A)}</th><th></th><th>${plink(B)}</th></tr></thead><tbody>${list.map(([t, f, best = 1]) => { const x = f(A), y = f(B); return `<tr><td class="${best && x > y ? 'win' : ''}">${x}</td><th>${t}</th><td class="${best && y > x ? 'win' : ''}">${y}</td></tr>`; }).join('')}</tbody></table></div><p class="note">الأرقام من دوري كل لاعب هذا الموسم، والدوريات تختلف في المستوى وعدد الجولات.</p>`;
  }
  return `${head('compare')}<div class="satfilters">${input('a', A)}${input('b', B)}</div><datalist id="hubnames"></datalist>${table}`;
}
const T_ = { age: '21', nat: '', pos: '' };
function talentsPage() {
  const l = talents(data.players.filter(p => (!T_.nat || ARAB.has(p.nat)) && (!T_.pos || p.pos === T_.pos)), +T_.age).slice(0, 40);
  const sel = (k, t, o) => `<label>${t}<select data-hubt="${k}">${o.map(([v, x]) => `<option value="${v}" ${T_[k] === v ? 'selected' : ''}>${x}</option>`).join('')}</select></label>`;
  return `${head('talents', 'الكشاف الرقمي', 'اللاعبون الشباب الأكثر مساهمة في الأهداف لكل مباراة، ممن لعبوا 3 مباريات على الأقل.')}<div class="satfilters">${sel('age', 'العمر حتى', [['18', '18'], ['19', '19'], ['21', '21'], ['23', '23']])}${sel('nat', 'الجنسية', [['', 'العالم'], ['arab', 'العرب']])}${sel('pos', 'المركز', [['', 'الكل'], ...Object.entries(POS)])}</div>${l.length ? `<ol class="plist">${l.map(line).join('')}</ol>` : empty('لا يوجد لاعب بهذه المواصفات.')}`;
}

// ---------- المال والانتقالات ----------
function valuesPage() {
  const { m, p } = index(), known = [...m].filter(([id]) => p.has(id));
  const rank = (title, list, f, none) => `<h2>${title}</h2>${list.length ? `<ol class="plist">${list.slice(0, 20).map(([id, x]) => `<li>${plink(p.get(id))}<span class="pstats val"><b>${f(x)}</b></span></li>`).join('')}</ol>` : empty(none)}`;
  const limit = new Date(Date.now() + 365 * 864e5).toISOString().slice(0, 10);
  return `${head('values', 'القيم والصفقات', 'القيمة السوقية تقدير، وسعر الانتقال مبلغ أُعلن فعلاً. لا نخلط بينهما ولا ننشر رقماً بلا مصدر.')}
${rank('أغلى اللاعبين', known.filter(([, x]) => x.value).sort((a, b) => b[1].value.amount - a[1].value.amount), x => euro(x.value.amount), 'لم تُسجل قيم بعد.')}
${rank('الأكثر ارتفاعاً', known.filter(([, x]) => x.change > 0).sort((a, b) => b[1].change - a[1].change), x => `+${euro(x.change)}`, 'يظهر بعد تسجيل تقييمين للاعب نفسه.')}
${rank('الأكثر انخفاضاً', known.filter(([, x]) => x.change < 0).sort((a, b) => a[1].change - b[1].change), x => `-${euro(-x.change)}`, 'يظهر بعد تسجيل تقييمين للاعب نفسه.')}
${rank('أعلى الصفقات المعلنة', known.filter(([, x]) => x.fees.length).sort((a, b) => b[1].fees.at(-1).amount - a[1].fees.at(-1).amount), x => euro(x.fees.at(-1).amount), 'لم تُسجل صفقات بعد.')}
${rank('عقود تنتهي خلال سنة', known.filter(([, x]) => x.contract && x.contract.until <= limit).sort((a, b) => a[1].contract.until.localeCompare(b[1].contract.until)), x => `<bdi>${esc(x.contract.until)}</bdi>`, 'لم تُسجل عقود بعد.')}`;
}
const movesPage = () => `${head('moves', 'رادار الانتقالات', `تغيّر نادي اللاعب في قوائم ESPN منذ <bdi>${esc(data.since)}</bdi>. هذا رصد آلي، وقد يكون إعارة أو تصحيحاً، ولا يتضمن سعراً.`)}${data.moves.length ? `<ul class="records">${data.moves.slice(0, 100).map(x => `<li><a class="link" href="#/data/p-${esc(x.id)}"><bdi>${esc(x.n)}</bdi></a><span><bdi>${esc(H.teamAr(x.fromName))}</bdi> ← <bdi>${esc(H.teamAr(x.toName))}</bdi></span><small>رُصد في <bdi>${esc(x.seen)}</bdi></small></li>`).join('')}</ul>` : empty('لم نرصد انتقالاً بعد. يبدأ الرصد من التحديث القادم.')}<p class="note">الأخبار والشائعات في <a class="link" href="#/transfers">صفحة الانتقالات</a>.</p>`;
const aboutPage = () => `${head('about', 'المصادر ومعايير البيانات')}
${[['قوائم الأندية والإحصائيات', 'من ESPN عبر واجهة عامة غير رسمية، مرة في الأسبوع. قد تتأخر عن الواقع.'], ['الصور', 'من Wikimedia Commons برخص حرة، ولا تُنسب صورة للاعب إلا إذا تطابق اسمه وتاريخ ميلاده. رابط المصوّر والرخصة في صفحة اللاعب.'], ['القيم والأسعار والعقود', `تُدخل يدوياً مع رابط المصدر وتاريخه ودرجة موثوقيته: ${Object.values(TRUST).join('، ')}. ما لا مصدر له لا يظهر.`], ['ما لا نفعله', 'لا ننسخ قاعدة Transfermarkt ولا نستخرج منها ومن Sofascore آلياً، ولا نقدّر راتباً أو قيمة من عندنا.'], ['ملاحظة عن بورصة المحترفين العرب', 'صفحتها القديمة تعرض تقديرات Transfermarkt من مجموعة بيانات مفتوحة (transfermarkt-datasets).'], ['لم يُبنَ بعد', 'مالية الأندية (الإيرادات والرواتب والديون وحقوق البث) وقسم المدربين.']].map(([h, p]) => `<section class="rule"><h2>${h}</h2><p>${p}</p></section>`).join('')}`;

export function hubPage(arg) {
  load();
  const a = String(arg || '');
  if (!data) return head(a.split('~')[0]) + empty(failed ? 'لم تُجهز بيانات الأندية بعد. أعد المحاولة بعد قليل.' : 'جارٍ تحميل بيانات اللاعبين…');
  if (a.startsWith('p-')) return playerPage(a.slice(2));
  if (a.startsWith('c-')) return clubPage(a.slice(2));
  const [sec, x] = a.split('~');
  return ({ clubs: clubsPage, compare: () => comparePage(x), talents: talentsPage, values: valuesPage, moves: movesPage, about: aboutPage }[sec] || playersPage)();
}

// ---------- الأحداث ----------
const refresh = () => { const el = document.getElementById('hublist'); if (el) el.innerHTML = listHtml(); };
addEventListener('input', e => {
  const t = e.target, d = t.dataset || {};
  if (d.hubf) {
    F[d.hubf] = t.value; F.shown = 50;
    if (d.hubf === 'l') { F.c = ''; H.redraw(); } else refresh();
  } else if (d.hubc && data) {
    const q = norm(t.value), hit = data.players.find(p => label(p) === t.value);
    if (hit) { picked[d.hubc] = hit.id; if (location.hash.includes('~')) location.hash = '#/data/compare'; else H.redraw(); return; }
    if (q.length >= 3) document.getElementById('hubnames').innerHTML = data.players.filter(p => norm(`${p.n} ${index().ar[p.n] || ''}`).includes(q)).slice(0, 12).map(p => `<option value="${esc(label(p))}">${esc(name(p))}</option>`).join('');
  }
});
addEventListener('change', e => {
  const t = e.target, d = t.dataset || {};
  if ('hubl' in d) { league = t.value; H.redraw(); } else if ('hubo' in d) { order = t.value; H.redraw(); } else if (d.hubt) { T_[d.hubt] = t.value; H.redraw(); }
});
addEventListener('click', e => { if (e.target.closest?.('[data-hub=more]')) { F.shown += 50; refresh(); } });
