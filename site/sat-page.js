// SAT GUIDE – دليل القنوات الرياضية: القائمة والبحث، وصفحة كل قناة، والأقمار، ودليل الالتقاط
import { satSlug, directory, STATE_AR } from './sat-core.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ENC = { fta: 'مفتوحة (FTA)', encrypted: 'مشفرة', mixed: 'بعض تردداتها مشفر' };
const QUALITY = ['SD', 'HD', 'Full HD', '4K'];
let H = { redraw() {}, logo: () => '', matches: () => [], line: () => '', vote: () => '' };
export const wireSat = h => { H = h; };
export const satLink = (name, html) => `<a class="satlink" href="#/sat/${encodeURIComponent(satSlug(name))}" title="التردد وطريقة الاستقبال">${html}</a>`;

let base = null, edits = { channels: [], feeds: [] }, loading = false, built = null;
function load() {
  if (base || loading) return;
  loading = true;
  Promise.all([fetch('sat.json', { cache: 'no-cache' }).then(r => r.json()), fetch('data/sat-feeds.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({}))]).then(([j, auto]) => {
    base = { ...j, extra: auto.channels || [], feeds: [...j.feeds, ...auto.feeds || []] }; H.redraw();
    const url = H.vote(); if (!url) return;
    fetch(`${url}?q=sat`).then(r => r.json()).then(r => { if (r.sat) { edits = r.sat; built = null; H.redraw(); } }).catch(() => {});
  }).catch(() => { loading = false; });
}
const dir = () => { const m = H.matches(); if (!built || built.m !== m) built = { m, ...directory(base, edits, m) }; return built; };
const satOf = id => base.satellites.find(s => s.id === id) || { id, name: id, pos: '' };
const logo = c => /^https:\/\//.test(c.logo || '') ? `<img class="chlogo" src="${esc(c.logo)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : H.logo(c.name);
const live = c => c.feeds.filter(f => f.state !== 'archived');
const qualities = c => [...new Set([c.quality, ...live(c).map(f => f.quality), /4K|UHD/i.test(c.name) ? '4K' : ''].filter(Boolean))];
const lastCheck = list => list.flatMap(c => c.feeds.map(f => f.checked)).filter(Boolean).sort().at(-1);
const tabs = cur => `<div class="tabs even">${[['', 'القنوات'], ['/sats', 'الأقمار'], ['/guide', 'كيف ألتقطها؟']].map(([k, v]) => `<a class="tab" href="#/sat${k}" ${k === cur ? 'aria-current="true"' : ''}>${v}</a>`).join('')}</div>`;
const head = (cur, h = 'SAT GUIDE – دليل القنوات الرياضية', p = '') => `<div class="page"><h1>${h}</h1>${p ? `<p>${p}</p>` : ''}</div>${tabs(cur)}`;

// ---------- القائمة ----------
const F = { q: '', country: '', sat: '', league: '', enc: '', quality: '', shown: 40 };
const norm = s => String(s).toLowerCase().replace(/[أإآ]/g, 'ا');
const pick = () => dir().list.filter(c => (!F.q || norm([c.name, ...(c.names || [])].join(' ')).includes(norm(F.q)))
  && (!F.country || c.country === F.country) && (!F.league || c.leagues.includes(F.league)) && (!F.enc || c.enc === F.enc)
  && (!F.sat || live(c).some(f => f.sat === F.sat)) && (!F.quality || qualities(c).includes(F.quality)))
  .sort((a, b) => !!b.curated - !!a.curated || live(b).length - live(a).length || (b.matches?.length || 0) - (a.matches?.length || 0) || a.name.localeCompare(b.name, 'en', { numeric: true }));
const card = c => {
  const sats = [...new Set(live(c).map(f => satOf(f.sat).name))];
  return `<li><a class="satcard" href="#/sat/${encodeURIComponent(c.id)}">${logo(c)}<span><b><bdi>${esc(c.name)}</bdi></b><small>${esc([c.country, c.enc && ENC[c.enc], ...qualities(c)].filter(Boolean).join('، ') || 'بيانات القناة قيد الاستكمال')}</small><small>${sats.length ? `على ${esc(sats.join('، '))}` : c.type === 'stream' ? 'خدمة بث عبر الإنترنت' : 'التردد غير موثق بعد'}</small></span></a></li>`;
};
const SHORT = { fta: 'مفتوحة', encrypted: 'مشفرة', mixed: 'مختلطة' };
const chLink = c => `<a href="#/sat/${encodeURIComponent(c.id)}">${logo(c)}<bdi>${esc(c.name)}</bdi></a>`;
const table = (title, heads, rows) => `<section class="sattable"><h2>${title}</h2><div class="scroll"><table class="plain"><thead><tr>${heads.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div></section>`;
const freqCell = f => `<bdi dir="ltr">${esc(`${f.freq} ${f.pol} ${f.sr}`)}</bdi><small class="${f.state}">${STATE_AR[f.state]}</small>`;
// جدول لكل قمر، ثم جدول للقنوات التي لا تردد لها عندنا
function listHtml() {
  const l = pick();
  if (!l.length) return '<p class="empty">لا توجد قناة بهذه المواصفات. غيّر البحث أو أزل أحد المرشحات.</p>';
  const ids = F.sat ? [F.sat] : [...new Set([...base.satellites.map(s => s.id), ...l.flatMap(c => live(c).map(f => f.sat))])];
  const bySat = ids.map(id => {
    const s = satOf(id), rows = l.flatMap(c => live(c).filter(f => f.sat === id).map(f => [c, f])).sort((a, b) => a[0].name.localeCompare(b[0].name, 'en', { numeric: true }));
    return rows.length ? table(`${esc(s.name)} <small><bdi dir="ltr">${esc(s.pos)}</bdi></small>`, ['القناة', 'التردد', 'البث'], rows.map(([c, f]) => `<tr><th scope="row">${chLink(c)}</th><td>${freqCell(f)}</td><td>${esc(SHORT[f.enc || c.enc] || '—')}<small>${esc(f.quality || c.quality || '')}</small></td></tr>`)) : '';
  }).join('');
  const rest = l.filter(c => !live(c).length);
  return `<p class="note">${l.length} قناة</p>${bySat}${rest.length ? table('قنوات بلا تردد موثق وخدمات البث', ['القناة', 'الدولة', 'الاستقبال'], rest.slice(0, F.shown).map(c => `<tr><th scope="row">${chLink(c)}</th><td>${esc(c.country || '—')}</td><td>${c.type === 'stream' ? 'عبر الإنترنت' : 'التردد غير موثق'}</td></tr>`)) : ''}${rest.length > F.shown ? '<p class="row"><button class="btn" data-sat="more">المزيد من القنوات</button></p>' : ''}`;
}
const select = (k, label, options) => `<label>${label}<select data-satf="${k}"><option value="">الكل</option>${options.map(([v, t]) => `<option value="${esc(v)}" ${F[k] === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
const uniq = a => [...new Set(a.filter(Boolean))].sort((x, y) => x.localeCompare(y, 'ar')).map(v => [v, v]);
function home() {
  const all = dir().list, last = lastCheck(all);
  return `${head('', undefined, 'ابحث عن قناة رياضية لتعرف أين تلتقطها وما تبثه من مباريات.')}
<p class="satstamp">${last ? `آخر قراءة للترددات: <bdi>${esc(last)}</bdi>. المأخوذة من مصدر واحد مكتوب عليها «بانتظار التحقق».` : 'لا ترددات متاحة الآن.'}</p>
<div class="satfilters"><label class="wide">اسم القناة<input type="search" data-satf="q" value="${esc(F.q)}" placeholder="beIN، الرياضية، Sky…"></label>
${select('country', 'الدولة', uniq(all.map(c => c.country)))}${select('sat', 'القمر', base.satellites.map(s => [s.id, `${s.name} ${s.pos}`]))}${select('league', 'البطولة', uniq(all.flatMap(c => c.leagues)))}${select('enc', 'التشفير', [['fta', 'مفتوحة'], ['encrypted', 'مشفرة']])}${select('quality', 'الجودة', QUALITY.map(q => [q, q]))}</div>
<div id="satlist">${listHtml()}</div>`;
}

// ---------- صفحة القناة ----------
// قنوات أخرى من المجموعة نفسها لها ترددات موثقة
const family = c => c.group ? dir().list.filter(x => x.group === c.group && x.id !== c.id && live(x).length).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })) : [];
const row = (k, v) => v ? `<div><dt>${k}</dt><dd>${v}</dd></div>` : '';
const ltr = v => v ? `<bdi dir="ltr">${esc(v)}</bdi>` : '';
function feed(f) {
  const s = satOf(f.sat);
  return `<article class="feed ${f.state}"><h3>${esc(s.name)} <small>${esc(s.pos)}</small></h3>
<p class="freq"><bdi dir="ltr">${esc(f.freq)} ${esc(f.pol)} ${esc(f.sr)}</bdi><button class="pill" data-sat="copy" data-v="${esc(`${f.freq} ${f.pol} ${f.sr}`)}">نسخ</button></p>
<dl class="satfacts">${row('التردد (MHz)', ltr(f.freq))}${row('الاستقطاب', f.pol === 'H' ? 'أفقي H' : f.pol === 'V' ? 'عمودي V' : ltr(f.pol))}${row('معدل الترميز', ltr(f.sr))}${row('تصحيح الخطأ FEC', ltr(f.fec))}${row('النظام', ltr(f.system))}${row('التضمين', ltr(f.mod))}${row('التشفير', f.enc ? esc(ENC[f.enc] || f.enc) : '')}${row('نظام التشفير', ltr(f.cas))}${row('الجودة', ltr(f.quality))}${row('الحزمة والتغطية', esc(f.beam))}${row('حجم الطبق', esc(f.dish))}</dl>
${f.note ? `<p>${esc(f.note)}</p>` : ''}<p class="fstate"><b>${STATE_AR[f.state]}</b>${f.checked ? `، آخر قراءة <bdi>${esc(f.checked)}</bdi>` : ''}${(f.sources || []).length ? `. المصادر: ${f.sources.filter(u => /^https:\/\//.test(u)).map((u, i) => `<a class="link" href="${esc(u)}" target="_blank" rel="noopener nofollow">${i + 1}</a>`).join(' ')}` : ''}</p></article>`;
}
function channel(id) {
  const c = dir().find(id);
  if (!c || c.hidden) return `${head('')}<p class="empty">هذه القناة ليست في الدليل بعد. <a class="link" href="#/sat">ابحث عن قناة أخرى</a></p>`;
  const act = live(c), old = c.feeds.filter(f => f.state === 'archived'), now = Date.now();
  const next = (c.matches || []).filter(m => m.state !== 'post' && +new Date(m.date) > now - 3 * 36e5).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 12);
  return `<div class="page"><h1 class="cbar">${logo(c)}<bdi>${esc(c.name)}</bdi></h1></div>${tabs('-')}
<dl class="satfacts">${row('الدولة', esc(c.country))}${row('الجهة المالكة', esc(c.owner))}${row('المحتوى', esc(c.content))}${row('البث', c.enc ? ENC[c.enc] : '')}${row('نظام التشفير', esc(c.cas))}${row('الجودة', esc(qualities(c).join('، ')))}${row('اللغة', esc(c.lang))}${row('الموقع الرسمي', /^https:\/\//.test(c.web || '') ? `<a class="link" href="${esc(c.web)}" target="_blank" rel="noopener">${esc(new URL(c.web).hostname.replace('www.', ''))}</a>` : '')}</dl>
${c.leagues.length ? `<p class="cbar">${c.leagues.slice(0, 14).map(l => `<span class="chip">${esc(l)}</span>`).join('')}</p>` : ''}
<h2>الترددات</h2>${act.length ? `<div class="pgrid">${act.map(feed).join('')}</div>` : c.type === 'stream' ? '<p class="empty">هذه خدمة بث عبر الإنترنت، وليس لها تردد على الأقمار.</p>' : '<p class="empty">لا تردد موثقاً لهذه القناة بعد.</p>'}
${family(c).length ? `<h2>قنوات من المجموعة نفسها</h2><ul class="satgrid">${family(c).map(card).join('')}</ul>` : ''}
${old.length ? `<details class="suggest"><summary>ترددات متوقفة (${old.length})</summary><div class="pgrid">${old.map(feed).join('')}</div></details>` : ''}
${act.length ? `<h2>طريقة الالتقاط</h2><ol class="steps"><li>وجّه الطبق إلى ${esc([...new Set(act.map(f => `${satOf(f.sat).name} (${satOf(f.sat).pos})`))].join(' أو '))}.</li><li>في الجهاز افتح «البحث اليدوي» أو «إضافة تردد».</li><li>أدخل التردد والاستقطاب ومعدل الترميز كما في البطاقة أعلاه، ثم ابدأ البحث.</li><li>${c.enc === 'encrypted' ? 'القناة مشفرة: تحتاج اشتراكاً رسمياً وبطاقة أو جهازاً من مالكها.' : 'إذا ظهرت القناة دون صورة فقد تكون مشفرة على هذا التردد.'}</li></ol>` : ''}
<p><a class="link" href="#/sat/guide">دليل ضبط الطبق والجهاز خطوة بخطوة</a></p>
${next.length ? `<h2>مباريات قادمة على القناة</h2><ul class="satmatches">${next.map(m => `<li><a href="#/match/${esc(m.id)}">${H.line(m)}</a></li>`).join('')}</ul>` : ''}`;
}
function sats() {
  const all = dir().list;
  return head('/sats') + `<div class="pgrid">${base.satellites.map(s => { const n = all.filter(c => live(c).some(f => f.sat === s.id)).length; return `<article class="rule"><h2>${esc(s.name)} <small>${esc(s.pos)}</small></h2><p>${esc(s.note)}</p><p>${n ? `<a class="btn" href="#/sat" data-sat="bysat" data-v="${s.id}">قنواته الرياضية (${n})</a>` : 'لم نوثق قنوات على هذا القمر بعد.'}</p></article>`; }).join('')}</div>`;
}
const GUIDE = [
  ['ما تحتاجه', '<ul><li>طبق استقبال مثبت بإحكام وبلا عوائق أمامه (جدار، شجر).</li><li>رأس استقبال LNB من نوع Universal.</li><li>جهاز استقبال يدعم DVB-S2 لالتقاط قنوات HD.</li><li>كابل جيد وقصير قدر الإمكان.</li></ul>'],
  ['اختر القمر ثم وجّه الطبق', 'اعرف من صفحة القناة على أي قمر تبث. استعمل تطبيق توجيه أقمار في هاتفك ليعطيك الاتجاه وزاوية الارتفاع من مكانك، ثم حرّك الطبق ببطء وراقب مؤشر <b>الجودة</b> لا مؤشر القوة وحده.'],
  ['إعدادات رأس الاستقبال', 'للرأس من نوع Universal: التردد المحلي 9750 / 10600 وتفعيل 22KHz على الوضع الآلي. إذا كان لديك أكثر من رأس فاضبط منفذ DiSEqC لكل قمر.'],
  ['أضف التردد يدوياً', 'من قائمة التركيب في الجهاز اختر القمر، ثم «إضافة تردد»، وأدخل التردد والاستقطاب (H أفقي أو V عمودي) ومعدل الترميز، ثم «بحث». اترك FEC على الآلي إن لم يُطلب.'],
  ['إذا لم تظهر القناة', '<ul><li>تأكد من أن القمر الصحيح مختار ومن منفذ DiSEqC.</li><li>حدّث التردد من صفحة القناة، فقد يتغير.</li><li>جودة ضعيفة: اضبط ميل الرأس واتجاه الطبق، أو استعمل طبقاً أكبر.</li><li>بعض الأقمار أو الحزم لا تغطي بلدك مهما كبر الطبق.</li></ul>'],
  ['القنوات المشفرة', 'تحتاج اشتراكاً رسمياً من مالك القناة. لا ننشر مفاتيح فك تشفير ولا طرقاً للتحايل على الاشتراك.'],
];
export function satPage(arg) {
  load();
  if (arg === 'guide') return head('/guide', 'كيف ألتقط القنوات الرياضية؟') + GUIDE.map(([h, p]) => `<section class="rule"><h2>${h}</h2><div>${p}</div></section>`).join('');
  if (!base) return `${head('')}<p class="empty">جارٍ التحميل…</p>`;
  if (arg === 'sats') return sats();
  return arg ? channel(arg) : home();
}
const refresh = () => { const el = document.getElementById('satlist'); if (el) el.innerHTML = listHtml(); };
addEventListener('input', e => { const k = e.target.dataset?.satf; if (!k) return; F[k] = e.target.value; F.shown = 40; refresh(); });
addEventListener('click', e => {
  const b = e.target.closest?.('[data-sat]'); if (!b) return;
  if (b.dataset.sat === 'more') { F.shown += 100; refresh(); }
  if (b.dataset.sat === 'bysat') Object.assign(F, { q: '', country: '', league: '', enc: '', quality: '', sat: b.dataset.v, shown: 40 });
  if (b.dataset.sat === 'copy') navigator.clipboard?.writeText(b.dataset.v).then(() => { b.textContent = 'نُسخ'; });
});
