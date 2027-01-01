// YallahPro Live: قائمة المباريات المتاحة وصفحة المشاهدة
import { RIGHTS, decide, regions, freeTv, override, videoId, stopMates } from './live-rights.js';
import { teamAr } from './cups.js';
const DAY = 864e5, HOUR = 36e5;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fold = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase();
const AFRICA = /^(caf\.|tsdb\.(ma|eg|dz|tn|ly|sd)$)/, ARABIC = /^(tsdb\.|ksa)/;
const AFRICAN = /^c-(frmf|faf|ftf|efa|mauritania|fafa-ao|bfa-bw|fufa|safa|ffb-bi)$/, ARABSRC = /^c-(waff|frmf|faf|ftf|efa|spl|iraq|kfa|ofa|pfa|mauritania)$/;
// بلد الزائر تقديراً من توقيت جهازه، لاحترام القيود الجغرافية قبل تحميل المشغل؛ والمصدر يطبّق قيوده بنفسه أيضاً
const ZONE = { 'Africa/Casablanca': 'ma', 'Africa/El_Aaiun': 'ma', 'Africa/Algiers': 'dz', 'Africa/Tunis': 'tn', 'Africa/Tripoli': 'ly', 'Africa/Cairo': 'eg', 'Africa/Khartoum': 'sd', 'Africa/Nouakchott': 'mr', 'Asia/Riyadh': 'sa', 'Asia/Dubai': 'ae', 'Asia/Qatar': 'qa', 'Asia/Kuwait': 'kw', 'Asia/Bahrain': 'bh', 'Asia/Muscat': 'om', 'Asia/Baghdad': 'iq', 'Asia/Amman': 'jo', 'Asia/Beirut': 'lb', 'Asia/Damascus': 'sy', 'Asia/Hebron': 'ps', 'Asia/Gaza': 'ps', 'Asia/Aden': 'ye',
  'Europe/Paris': 'fr', 'Europe/Madrid': 'es', 'Europe/Brussels': 'be', 'Europe/Amsterdam': 'nl', 'Europe/Berlin': 'de', 'Europe/Rome': 'it', 'Europe/London': 'gb', 'America/New_York': 'us', 'America/Chicago': 'us', 'America/Los_Angeles': 'us', 'America/Toronto': 'ca', 'America/Montreal': 'ca' };
const mine = () => { try { return ZONE[Intl.DateTimeFormat().resolvedOptions().timeZone] || ''; } catch { return ''; } };
const V = { tab: '', area: 'all', q: '', day: '', shown: 40 };
let H; // أدوات app.js: البيانات والرسم
export const setup = h => { H = h; };

// ---------- البيانات ----------
const sources = () => override(H.S.live?.sources || H.S.liveSources || [], H.S.ownLive?.sources);
const streams = () => stopMates(override(H.S.live?.streams || [], (H.S.ownLive?.streams || []).map(x => ({ ...x, v: x.v || videoId(x.url) }))));
const srcOf = (x, all = sources()) => all.find(s => s.id === x?.source);
const blank = name => ({ id: '', name, ar: '', logo: '', score: '' });
// كل مباراة مع أفضل طريقة رسمية لمشاهدتها
export function entries() {
  const src = sources(), today = H.dayKey(Date.now()), by = new Map();
  for (const m of H.S.dayEvents[today] || []) by.set(m.id, m);
  for (const m of H.S.tvAll) { const live = by.get(m.id); by.set(m.id, { ...m, ...live, tv: m.tv, players: m.players, home: { ...m.home, ...live?.home }, away: { ...m.away, ...live?.away } }); }
  const twice = new Set();
  const out = new Map([...by.values()].map(m => [m.id, { id: m.id, m, free: freeTv(m, src) }]));
  for (const x of streams()) {
    const s = srcOf(x, src), d = decide(x, s);
    if (d.mode === 'none') continue;
    const e = out.get(x.match);
    if (e) { if (!e.d || e.d.mode !== 'embed') Object.assign(e, { x, s, d }); continue; }
    if (!x.home || !x.away || !x.start) continue;
    const t = Date.parse(x.start), same = [x.source, fold(x.home), fold(x.away), H.dayKey(x.start)].join('|');
    if (twice.has(same)) continue; twice.add(same);
    const state = x.state === 'live' && Date.now() - t < 4 * HOUR ? 'in' : Date.now() > t + 4 * HOUR ? 'post' : 'pre';
    out.set(x.id, { id: x.id, x, s, d, free: [], m: { id: x.id, slug: '', alone: true, league: x.comp || s?.comp || 'كرة قدم', date: x.start, home: blank(x.home), away: blank(x.away), state, status: '', clock: '', players: [], goals: [] } });
  }
  return [...out.values()];
}
const live = e => H.isLive(e.m) || e.x?.state === 'live' && e.m.state !== 'post';
const over = e => e.m.state === 'post' || H.OFF[e.m.status];
const canSee = e => !!(e.d || e.free.length);
const area = e => { const s = e.m.slug || '', id = e.s?.id || ''; return { arab: ARABIC.test(s) || ARABSRC.test(id), africa: AFRICA.test(s) || AFRICAN.test(id) }; };
const where = { all: () => true, world: e => { const a = area(e); return !a.arab && !a.africa; }, arab: e => area(e).arab, africa: e => area(e).africa };
const team = (m, t) => m.alone ? teamAr(t.name) : H.teamName(m, t);

// ---------- القائمة ----------
const badge = e => e.d?.mode === 'embed' ? `<b class="ylb on">${live(e) ? 'شاهد الآن' : 'تُبث هنا'}</b>` : canSee(e) ? '<b class="ylb">مجاناً عند الناقل الرسمي</b>' : '';
const from = e => e.d ? `المصدر: ${esc(e.s?.owner || e.s?.name || e.x.source || 'رسمي')}` : e.free.length ? e.free.map(s => `${esc(s.name)}${places(s)}`).join('، ') : e.m.tv?.length ? `${e.m.tv.length} قناة ناقلة` : 'لم تُعلن قناة ناقلة';
const land = cc => { try { return H.land(cc); } catch { return cc.toUpperCase(); } };
const places = s => { const a = regions(null, s).allow; return a.length ? ` (${a.map(land).join('، ')})` : ''; };
const row = e => `<li class="${live(e) ? 'on' : ''}"><a class="ylrow" href="#/watch/${esc(e.id)}"><span class="yltime">${live(e) ? '<i class="ylpulse"></i>مباشر' : over(e) ? H.clock(e.m) : `${H.T.format(new Date(e.m.date))}${H.dayKey(e.m.date) === H.dayKey(Date.now()) ? '' : `<small>${H.DS.format(new Date(e.m.date))}</small>`}`}</span>
<span class="ylteams"><span>${H.crest(e.m.home)}<bdi>${esc(team(e.m, e.m.home))}</bdi>${H.played(e.m) && !e.m.alone ? `<b>${esc(e.m.home.score)}</b>` : ''}</span><span>${H.crest(e.m.away)}<bdi>${esc(team(e.m, e.m.away))}</bdi>${H.played(e.m) && !e.m.alone ? `<b>${esc(e.m.away.score)}</b>` : ''}</span></span>
<span class="ylinfo">${badge(e)}<small>${from(e)}</small></span></a></li>`;
function groups(list) {
  const days = {}; for (const e of list) (days[H.dayKey(e.m.date)] ||= []).push(e);
  return Object.entries(days).sort(([a], [b]) => a.localeCompare(b)).map(([d, l]) => {
    const by = {}; for (const e of l) (by[e.m.league] ||= []).push(e);
    const first = l => l.some(canSee) ? 0 : 1;
    return `${Object.keys(days).length > 1 || V.tab === 'next' ? `<h2 class="ylday">${H.D.format(new Date(`${d}T12:00:00Z`))}</h2>` : ''}${Object.entries(by).sort(([, a], [, b]) => first(a) - first(b) || H.strength(a[0].m.slug) - H.strength(b[0].m.slug)).map(([n, l]) => `<section class="comp"><h3>${H.league(l[0].m.slug, n)}</h3><ol class="ylist">${l.sort((a, b) => live(b) - live(a) || a.m.date.localeCompare(b.m.date)).map(row).join('')}</ol></section>`).join('')}`;
  }).join('');
}
const TABS = { now: 'مباشرة الآن', today: 'اليوم', tomorrow: 'غداً', next: 'القادمة', free: 'مشاهدة مجانية' };
function pick(all) {
  const today = H.dayKey(Date.now()), tom = H.dayKey(Date.now() + DAY), d = e => H.dayKey(e.m.date);
  return { now: all.filter(e => live(e) && !over(e)), today: all.filter(e => d(e) === today), tomorrow: all.filter(e => d(e) === tom), next: all.filter(e => d(e) > tom), free: all.filter(e => canSee(e) && !over(e) && (live(e) || Date.parse(e.m.date) > Date.now() - 2 * HOUR)) };
}
const EMPTY = { now: 'لا توجد مباراة جارية الآن.', today: 'لا توجد مباريات اليوم.', tomorrow: 'لا توجد مباريات غداً في البيانات الحالية.', next: 'لا توجد مباريات قادمة في البيانات الحالية.', free: 'لا توجد الآن مباراة يبثها صاحب حقوقها مجاناً. نبحث في القنوات الرسمية عدة مرات كل ساعة.' };
function results(all) {
  const words = fold(V.q).split(/\s+/).filter(Boolean), search = words.length || V.day, sets = pick(all);
  let list = search ? all.filter(e => (!V.day || H.dayKey(e.m.date) === V.day) && words.every(w => fold([team(e.m, e.m.home), team(e.m, e.m.away), e.m.home.name, e.m.away.name, e.m.league].join(' ')).includes(w))) : sets[V.tab];
  list = list.filter(where[V.area]).sort((a, b) => a.m.date.localeCompare(b.m.date));
  const cut = list.slice(0, V.shown);
  return `${search ? `<p class="note" role="status">${list.length ? `نتائج البحث: ${list.length}` : 'لا توجد مباراة بهذا البحث. جرّب اسم فريق آخر أو امسح التاريخ.'}</p>` : ''}${cut.length ? groups(cut) : search ? '' : `<p class="empty">${V.area === 'all' ? EMPTY[V.tab] : 'لا توجد مباريات في هذا التصنيف الآن.'}</p>`}${list.length > cut.length ? `<p class="row"><button class="btn ghost" type="button" data-ylmore>عرض المزيد (${list.length - cut.length})</button></p>` : ''}`;
}
export function livePage(extra = '') {
  const all = entries(), sets = pick(all);
  if (!V.tab) V.tab = sets.now.length ? 'now' : 'today';
  const best = [...sets.now, ...sets.free].find(e => e.d?.mode === 'embed') || sets.free.find(e => live(e)) || sets.free[0];
  const hero = best ? `<a class="ylhero" href="#/watch/${esc(best.id)}" ${best.x?.v ? `style="--shot:url(https://i.ytimg.com/vi/${esc(best.x.v)}/hqdefault.jpg)"` : ''}><span>${live(best) ? '<i class="ylpulse"></i>مباشر الآن' : H.D.format(new Date(best.m.date)) + '، ' + H.T.format(new Date(best.m.date))}</span><strong><bdi>${esc(team(best.m, best.m.home))}</bdi> <i>×</i> <bdi>${esc(team(best.m, best.m.away))}</bdi></strong><small>${esc(best.m.league)}. ${from(best)}</small><em>${best.d?.mode === 'embed' ? 'شاهد داخل الموقع' : 'كيف تشاهدها مجاناً'}</em></a>` : '';
  return `<div class="page ylhead"><h1><bdi>YallahPro Live</bdi></h1><p>شاهد كرة القدم من أصحاب الحقوق: بث مسموح بعرضه هنا، أو رابط مباشر إلى الناقل الرسمي.</p></div>${hero}${extra}
<div class="tabs yltabs" role="group" aria-label="وقت المباراة">${Object.entries(TABS).map(([k, t]) => `<button type="button" data-yltab="${k}" aria-pressed="${V.tab === k && !V.q && !V.day}">${t}<small>${sets[k].length}</small></button>`).join('')}</div>
<div class="ylfind"><label><span>الفريق أو البطولة</span><input type="search" class="ylq" value="${esc(V.q)}" placeholder="مثال: الوداد، الدوري الهندي"></label><label><span>التاريخ</span><input type="date" class="ylday-in" value="${esc(V.day)}"></label>
<label><span>البطولات</span><select class="ylarea">${[['all', 'كل البطولات'], ['world', 'العالمية'], ['arab', 'العربية'], ['africa', 'الإفريقية']].map(([k, t]) => `<option value="${k}" ${V.area === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
<div id="ylist">${results(all)}</div>
<p class="note">الأوقات بتوقيت غرينتش، وهو توقيت المغرب. لا نعرض هنا بثاً لا يسمح صاحبه بتضمينه. <a class="link" href="about.html#live">كيف نتحقق من الحقوق</a></p>`;
}

// ---------- صفحة المشاهدة ----------
const find = id => entries().find(e => String(e.id) === String(id));
const go = (u, t) => `<a class="btn" href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`;
export const poster = (x, t) => `<button type="button" class="ylplay" data-ylv="${esc(x.v)}" data-t="${esc(t)}" style="background-image:url(https://i.ytimg.com/vi/${esc(x.v)}/hqdefault.jpg)" aria-label="تشغيل البث: ${esc(t)}"><i></i><span>${x.state === 'live' ? 'شغّل البث المباشر' : 'افتح المشغل'}</span></button>`;
function player(e) {
  const title = `${team(e.m, e.m.home)} ضد ${team(e.m, e.m.away)}`;
  if (over(e)) return `<div class="ylstage off"><p><b>${H.OFF[e.m.status] ? `المباراة ${H.OFF[e.m.status]}` : 'انتهت المباراة'}</b>لا يوجد بث الآن.</p></div>`;
  if (e.d?.mode === 'embed') {
    const g = regions(e.x, e.s), cc = mine();
    if (g.blocked(cc)) return `<div class="ylstage off"><p><b>صاحب البث لا يتيح المشاهدة في ${esc(land(cc))}</b>حددنا بلدك من توقيت جهازك. إن كان غير صحيح فافتح البث في موقعه الرسمي.</p>${go(e.d.url, 'افتح المصدر الرسمي')}</div>`;
    return `<div class="ylstage">${poster(e.x, title)}</div>`;
  }
  const ways = [...(e.d ? [[e.d.url, e.s?.name || 'المصدر الرسمي', e.d.why]] : []), ...e.free.map(s => [s.url, s.name, `${s.owner}${places(s)}${s.note ? `. ${s.note}` : ''}`])];
  if (ways.length) return `<div class="ylstage off"><p><b>تُشاهد عند الناقل الرسمي</b>لا يسمح لنا الناقل بعرض البث هنا، فنوجهك إلى موقعه.</p><ul>${ways.map(([u, n, t]) => `<li>${go(u, `شاهد على ${esc(n)}`)}<small>${esc(t)}</small></li>`).join('')}</ul></div>`;
  return `<div class="ylstage off"><p><b>لا يوجد بث مجاني مرخّص لهذه المباراة</b>${e.m.tv?.length ? 'القنوات الناقلة أسفل الصفحة.' : 'لم تُعلن قناة ناقلة بعد.'}</p></div>`;
}
function rightsBox(e) {
  const rows = [];
  const add = (k, v) => v && rows.push(`<div><dt>${k}</dt><dd>${v}</dd></div>`);
  if (e.d) {
    const g = regions(e.x, e.s), names = l => l.length > 12 ? `${l.slice(0, 12).map(land).join('، ')} و${l.length - 12} بلداً آخر` : l.map(land).join('، ');
    add('مصدر البث', `<a class="link" href="${esc(e.s?.url || e.d.url)}" target="_blank" rel="noopener">${esc(e.s?.owner || e.s?.name || 'المصدر الرسمي')}</a>`);
    add('حالة الترخيص', esc(e.d.why));
    add('البلدان', g.allow.length ? `مسموح في: ${esc(names(g.allow))}` : g.block.length ? `متاح عالمياً ما عدا: ${esc(names(g.block))}` : e.x.geo === 'unknown' ? 'يحددها صاحب البث، وقد لا يعمل المشغل في بعض البلدان' : e.d.mode === 'embed' && !e.x.hand ? 'لم يعلن صاحب البث أي قيود' : 'حسب المصدر الرسمي');
    if (e.x.until || e.s?.until) add('ينتهي الترخيص', esc(e.x.until || e.s.until));
    if (e.x.checked) add('آخر تحقق', `${H.DS.format(new Date(e.x.checked))}، ${H.T.format(new Date(e.x.checked))}`);
  } else for (const s of e.free) { add(esc(s.name), `قناة مفتوحة من ${esc(s.owner)}${places(s) ? `، ${places(s).trim().slice(1, -1)}` : ''}`); }
  return rows.length ? `<section class="ylrights"><h2>حقوق المشاهدة</h2><dl>${rows.join('')}</dl><p class="note">هل لديك حقوق على هذا البث وترى مشكلة؟ <a class="link" href="#/contact">راسلنا</a> ونوقفه فوراً.</p></section>` : '';
}
const scoreHead = e => `<div class="ylscore"><div>${H.crest(e.m.home)}<bdi>${esc(team(e.m, e.m.home))}</bdi></div><p>${H.played(e.m) && !e.m.alone ? `<strong><bdi dir="ltr">${esc(e.m.away.score)} - ${esc(e.m.home.score)}</bdi></strong>` : `<strong>${H.T.format(new Date(e.m.date))}</strong>`}<small class="${live(e) ? 'live' : ''}">${e.m.alone ? live(e) ? 'مباشر' : over(e) ? 'انتهت' : 'لم تبدأ' : H.played(e.m) || H.OFF[e.m.status] ? H.clock(e.m) : 'لم تبدأ'}</small></p><div>${H.crest(e.m.away)}<bdi>${esc(team(e.m, e.m.away))}</bdi></div></div>`;
// نعيد بناء المشغل فقط إذا تغيّر القرار، حتى لا ينقطع البث عند تحديث النتيجة
const sign = e => [e.d?.mode, e.x?.v, e.d?.url, over(e) ? 1 : 0, regions(e.x, e.s).blocked(mine()), e.free.map(s => s.id)].join('|');
const STAT = { possessionPct: 'الاستحواذ %', totalShots: 'التسديدات', shotsOnTarget: 'على المرمى', wonCorners: 'الركنيات', foulsCommitted: 'الأخطاء', yellowCards: 'الإنذارات', redCards: 'الطرد', offsides: 'التسلل', saves: 'تصديات الحارس' };
const info = {};
async function details(e) {
  const m = e.m; if (m.alone || !m.slug || /^tsdb/.test(m.slug) || m.state === 'pre' && Date.parse(m.date) - Date.now() > 75 * 6e4) return;
  if (Date.now() - (info[m.id]?.at || 0) < 25e3) return; (info[m.id] ||= {}).at = Date.now();
  try {
    const j = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${m.slug}/summary?event=${m.id}`)).json();
    const side = w => j.boxscore?.teams?.find(t => t.homeAway === w)?.statistics || [], val = (w, k) => side(w).find(s => s.name === k)?.displayValue;
    info[m.id].stats = Object.entries(STAT).map(([k, t]) => [t, val('home', k), val('away', k)]).filter(r => r[1] != null && r[2] != null);
    info[m.id].lines = ['home', 'away'].map(w => (j.rosters || []).find(r => r.homeAway === w)?.roster?.filter(p => p.starter).map(p => p.athlete?.displayName).filter(Boolean) || []);
    const box = document.querySelector('#ylmore'); if (box?.dataset.id === String(m.id)) box.innerHTML = more(m);
  } catch { /* لا إحصائيات لهذه المباراة */ }
}
const more = m => { const i = info[m.id] || {}; return `${i.stats?.length && m.state !== 'pre' ? `<section class="ylstats"><h2>إحصائيات المباراة</h2>${i.stats.map(([t, h, a]) => { const x = parseFloat(h) || 0, y = parseFloat(a) || 0; return `<div><b>${esc(h)}</b><span>${t}</span><b>${esc(a)}</b><i style="--h:${x + y ? x / (x + y) * 100 : 50}%"></i></div>`; }).join('')}</section>` : ''}${i.lines?.some(l => l.length) ? `<section><h2>التشكيلة الأساسية</h2><div class="yllines">${i.lines.map(l => `<ol>${l.map(p => `<li><bdi>${esc(p)}</bdi></li>`).join('')}</ol>`).join('')}</div></section>` : ''}`; };
const below = e => `${H.eventsBox(e.m, true)}${e.m.players?.length ? H.people(e.m) : ''}`;
export function watchPage(id) {
  const e = find(id);
  if (!e) return '<p class="empty">هذه المباراة غير متوفرة، أو أوقف صاحبها البث. <a class="link" href="#/live">كل المباريات في YallahPro Live</a></p>';
  setTimeout(() => details(e));
  const also = pick(entries()).free.filter(x => x.id !== e.id).slice(0, 5);
  return `<article class="ylwatch" data-id="${esc(e.id)}"><h1 class="sr">${esc(team(e.m, e.m.home))} ضد ${esc(team(e.m, e.m.away))}</h1><p class="ylcomp">${H.league(e.m.slug, e.m.league)}<span>${H.D.format(new Date(e.m.date))}</span></p>
<div id="ylscore">${scoreHead(e)}</div><div id="ylplayer" data-s="${esc(sign(e))}">${player(e)}</div>
<div class="ylcols"><div><div id="ylevents">${below(e)}</div><div id="ylmore" data-id="${esc(e.m.id)}">${more(e.m)}</div>${e.m.venue ? `<p class="note">الملعب: <bdi>${esc(e.m.venue)}</bdi></p>` : ''}${e.m.tv?.length ? `<section><h2>القنوات الناقلة</h2>${H.tv(e.m)}</section>` : ''}</div>
<div><div id="ylrights">${rightsBox(e)}</div>${e.d?.ads ? '<div class="ad-slot" data-ad="watch-side" hidden></div>' : ''}${also.length ? `<section><h2>مباريات أخرى للمشاهدة</h2><ol class="ylist boxed">${also.map(row).join('')}</ol></section>` : ''}</div></div></article>`;
}
// تحديث النتيجة والمعلومات دون لمس المشغل؛ والبث الذي أوقفته الإدارة يُزال فوراً
export function refreshWatch() {
  const at = document.querySelector('.ylwatch'); if (!at) return;
  const e = find(at.dataset.id), set = (s, h) => { const x = document.querySelector(s); if (x && x.innerHTML !== h) x.innerHTML = h; };
  const box = document.querySelector('#ylplayer');
  if (!e) { box.dataset.s = ''; box.innerHTML = '<div class="ylstage off"><p><b>توقف هذا البث</b>أوقفه صاحبه أو إدارة الموقع.</p><a class="btn" href="#/live">مباريات أخرى</a></div>'; set('#ylrights', ''); return; }
  if (box.dataset.s !== sign(e)) { box.dataset.s = sign(e); box.innerHTML = player(e); }
  set('#ylscore', scoreHead(e)); set('#ylevents', below(e)); set('#ylrights', rightsBox(e)); details(e);
}
export const watchTitle = id => { const e = find(id); return e ? `${team(e.m, e.m.home)} ضد ${team(e.m, e.m.away)}: البث والنتيجة` : ''; };
// زر في صفحة المباراة العادية
export const watchLink = id => { const e = find(id); return e && canSee(e) && !over(e) ? `<p><a class="btn" href="#/watch/${esc(id)}">${e.d?.mode === 'embed' ? 'شاهد المباراة هنا' : 'كيف تشاهدها مجاناً'}</a></p>` : ''; };
export const freeCount = () => pick(entries()).free.length;

// ---------- التفاعل ----------
export function wire(main, render) {
  const list = () => { main.querySelector('#ylist').innerHTML = results(entries()); };
  main.addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.ylv) { ev.stopImmediatePropagation(); b.outerHTML = `<iframe class="ylvid" src="https://www.youtube-nocookie.com/embed/${b.dataset.ylv}?autoplay=1&playsinline=1" title="${esc(b.dataset.t)}" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`; }
    else if (b.dataset.yltab) { ev.stopImmediatePropagation(); Object.assign(V, { tab: b.dataset.yltab, q: '', day: '', shown: 40 }); render(); main.querySelector(`[data-yltab="${V.tab}"]`)?.focus({ preventScroll: true }); }
    else if ('ylmore' in b.dataset) { ev.stopImmediatePropagation(); V.shown += 60; list(); }
  }, true);
  main.addEventListener('input', ev => {
    const t = ev.target;
    if (t.matches('.ylq')) V.q = t.value; else if (t.matches('.ylday-in')) V.day = t.value; else if (t.matches('.ylarea')) V.area = t.value; else return;
    V.shown = 40; list(); main.querySelectorAll('[data-yltab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.yltab === V.tab && !V.q && !V.day));
  });
}
