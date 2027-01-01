// صفحة المباراة: أزرار التشكيلة والإحصائيات وأداء اللاعبين. المصادر: ESPN للمباريات العالمية، وكووورة للدوريات العربية.
// لا يُعرض زر إلا إذا كانت بياناته موجودة أو منتظرة قبل البداية، ولا رقم بلا مصدر.
let H = {};
import { satLink } from './sat-page.js';
export const wireMatch = h => { H = h; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STAT = { possessionPct: 'الاستحواذ %', totalShots: 'التسديدات', shotsOnTarget: 'على المرمى', blockedShots: 'تسديدات محجوبة', wonCorners: 'الركنيات', totalPasses: 'التمريرات', accuratePasses: 'تمريرات دقيقة', passPct: 'دقة التمرير %', totalCrosses: 'العرضيات', totalLongBalls: 'الكرات الطويلة', totalTackles: 'التدخلات', interceptions: 'الاعتراضات', totalClearance: 'الإبعادات', saves: 'تصديات الحارس', foulsCommitted: 'الأخطاء', offsides: 'التسلل', yellowCards: 'الإنذارات', redCards: 'الطرد' };
const POS = { G: 'حارس', D: 'دفاع', M: 'وسط', F: 'هجوم' };
const line = p => /^G/.test(p) ? 'G' : /^(CD|LB|RB|D|SW|WB|RWB|LWB)/.test(p) ? 'D' : /^(M|DM|CM|AM|LM|RM)/.test(p) ? 'M' : /^(F|S|CF|LF|RF|W|RW|LW|ST)/.test(p) ? 'F' : '';
const mem = {}; // id ← {at, data, wait}

// ---------- القراءة ----------
const num = (p, k) => { const v = p.stats?.find(s => s.name === k)?.value; return v == null ? null : +v; };
function fromEspn(j) {
  const side = w => {
    const r = (j.rosters || []).find(r => r.homeAway === w), all = (r?.roster || []).filter(p => p.athlete).map(p => ({ id: String(p.athlete.id), n: p.athlete.displayName, num: p.jersey ?? '', pos: line(p.position?.abbreviation || ''), starter: !!p.starter, on: !!p.starter || p.subbedIn === true || !!p.subbedIn?.didSub, off: p.subbedOut === true || !!p.subbedOut?.didSub, place: +p.formationPlace || 99,
      s: { goals: num(p, 'totalGoals'), assists: num(p, 'goalAssists'), shots: num(p, 'totalShots'), target: num(p, 'shotsOnTarget'), fouls: num(p, 'foulsCommitted'), won: num(p, 'foulsSuffered'), saves: num(p, 'saves'), conceded: num(p, 'goalsConceded'), yellow: num(p, 'yellowCards'), red: num(p, 'redCards'), own: num(p, 'ownGoals'), offsides: num(p, 'offsides') } }));
    return all.length ? { f: r.formation || '', xi: all.filter(p => p.starter).sort((a, b) => a.place - b.place), subs: all.filter(p => !p.starter) } : null;
  };
  const box = w => j.boxscore?.teams?.find(t => t.homeAway === w)?.statistics || [], val = (w, k) => { const v = box(w).find(s => s.name === k)?.displayValue; return k === 'passPct' && v != null && +v <= 1 ? String(Math.round(v * 100)) : v; };
  const stats = Object.entries(STAT).map(([k, t]) => [t, val('home', k), val('away', k)]).filter(r => r[1] != null && r[2] != null);
  const home = side('home'), away = side('away');
  return { home, away, stats, players: [home, away].some(t => t && [...t.xi, ...t.subs].some(p => p.s.shots != null || p.s.fouls != null)), src: 'ESPN' };
}
function fromKooora(g) {
  if (!g || g.none) return {};
  const side = t => t && { f: t.f, coach: t.coach, xi: t.xi, subs: t.subs.map(p => ({ ...p, on: !!p.sub })) };
  return { home: side(g.home), away: side(g.away), stats: Object.entries(STAT).filter(([k]) => g.stats?.[k]).map(([k, t]) => [t, ...g.stats[k]]), events: g.events, src: g.src };
}
const arabMatch = m => /^(tsdb|ko-)/.test(m.id);
async function load(m) {
  const c = mem[m.id] ||= { at: 0, data: null };
  if (arabMatch(m)) {
    if (c.data && Date.now() - c.at < 12e4) return;
    c.at = Date.now(); const all = await fetch('data/arabgames.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({})); c.data = fromKooora(all[m.id]);
  } else {
    if (Date.now() - c.at < (m.state === 'in' ? 25e3 : 6e5) && c.data) return;
    c.at = Date.now();
    try { const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${m.slug || 'all'}/summary?event=${m.id}`); if (!r.ok) throw 0; c.data = fromEspn(await r.json()); } catch { c.data ||= {}; }
  }
  const box = document.querySelector('#mpbox'); if (box?.dataset.id === String(m.id)) { const keep = chosen[m.id] || box.querySelector('.mpbody')?.dataset.tab; box.innerHTML = inner(m, keep); }
}

// ---------- التقييم: رقم محسوب عندنا من الإحصائيات المنشورة، ونقول ذلك للقارئ ----------
export function rating(p, clean) {
  if (!p.on || !p.s || p.s.fouls == null) return null;
  const s = k => p.s[k] || 0;
  const v = 6 + (p.starter ? .3 : 0) + s('goals') * 1.1 + s('assists') * .8 + s('target') * .2 + Math.max(0, s('shots') - s('target')) * .03 + s('won') * .05 - s('fouls') * .07 - s('offsides') * .04 - s('yellow') * .3 - s('red') * 1.6 - s('own') * 1.1 + (p.pos === 'G' ? s('saves') * .25 - s('conceded') * .25 : 0) + (clean && p.starter && /[GD]/.test(p.pos) ? .6 : 0);
  return Math.min(10, Math.max(3, Math.round(v * 10) / 10));
}
const cleanFor = (m, w) => m.state !== 'pre' && +m[w === 'home' ? 'away' : 'home'].score === 0;

// ---------- العرض ----------
const arabOf = (m, p) => (m.players || []).find(x => x.id === p.id) || (p.id && H.byId(p.id));
const who = (m, p) => { const a = arabOf(m, p); return a ? `<a class="link" href="#/player/${encodeURIComponent(a.id)}"><bdi>${esc(a.ar || p.n)}</bdi></a>` : `<bdi>${esc(p.n)}</bdi>`; };
function lineup(m, d) {
  const marks = p => [p.s?.goals ? `${'⚽'.repeat(Math.min(p.s.goals, 4))}` : '', p.s?.yellow ? '<i class="ev yellow" title="إنذار"></i>' : '', p.s?.red ? '<i class="ev red" title="طرد"></i>' : '', p.c ? '<small>قائد</small>' : '', p.sub ? `<small>${esc(p.sub)}</small>` : p.off ? '<small>استُبدل</small>' : !p.starter && p.on ? '<small>شارك بديلاً</small>' : ''].join(' ');
  const list = l => `<ol class="mpxi">${l.map(p => `<li><b>${esc(p.num)}</b><span>${who(m, p)}<small>${POS[p.pos] || ''}</small></span><em>${marks(p)}</em></li>`).join('')}</ol>`;
  const col = (t, w) => t ? `<section><h3>${H.crest(m[w])}<bdi>${esc(H.teamName(m, m[w]))}</bdi>${t.f ? `<small dir="ltr">${esc(t.f)}</small>` : ''}</h3><h4>التشكيلة الأساسية</h4>${list(t.xi)}${t.subs.length ? `<h4>الاحتياط</h4>${list(t.subs)}` : ''}${t.coach ? `<p class="note">المدرب: <bdi>${esc(t.coach)}</bdi></p>` : ''}</section>` : '';
  return d.home?.xi?.length || d.away?.xi?.length ? `<div class="mpcols">${col(d.home, 'home')}${col(d.away, 'away')}</div>` : '<p class="empty">تُنشر التشكيلة عادة قبل البداية بنحو ساعة، وتظهر هنا تلقائياً.</p>';
}
const bars = (m, d) => `<div class="ylstats">${d.stats.map(([t, h, a]) => { const x = parseFloat(h) || 0, y = parseFloat(a) || 0; return `<div><b>${esc(h)}</b><span>${t}</span><b>${esc(a)}</b><i style="--h:${x + y ? x / (x + y) * 100 : 50}%"></i></div>`; }).join('')}</div>`;
const COLS = [['goals', 'أهداف'], ['assists', 'صناعة'], ['shots', 'تسديد'], ['target', 'على المرمى'], ['won', 'أخطاء له'], ['fouls', 'أخطاء عليه'], ['saves', 'تصديات']];
function playerTable(m, rows) {
  const cols = COLS.filter(([k]) => rows.some(p => p.s[k] > 0) || ['goals', 'assists', 'shots'].includes(k));
  return `<div class="scroll"><table class="std mpstats"><thead><tr><th>اللاعب</th><th>التقييم</th>${cols.map(c => `<th>${c[1]}</th>`).join('')}<th>بطاقات</th></tr></thead><tbody>${rows.map(p => `<tr><td>${who(m, p)}<small>${[POS[p.pos], p.starter ? 'أساسي' : 'بديل'].filter(Boolean).join('، ')}</small></td><td><b class="rate r${p.r >= 7.5 ? 3 : p.r >= 6.5 ? 2 : 1}">${p.r ?? '-'}</b></td>${cols.map(([k]) => `<td>${p.s[k] ?? '-'}</td>`).join('')}<td>${p.s.yellow ? '<i class="ev yellow"></i>' : ''}${p.s.red ? '<i class="ev red"></i>' : ''}</td></tr>`).join('')}</tbody></table></div>`;
}
const HOW = '<p class="note">التقييم من 10 محسوب في YallahPro من الأرقام المعروضة (أهداف، صناعة، تسديد، تصديات، أخطاء، بطاقات). ليس تقييماً صادراً عن جهة أخرى.</p>';
const rated = (m, t, w) => t ? [...t.xi, ...t.subs].filter(p => p.on).map(p => ({ ...p, w, r: rating(p, cleanFor(m, w)) })) : [];
function performers(m, d) {
  return ['home', 'away'].map(w => { const l = rated(m, d[w], w).sort((a, b) => (b.r || 0) - (a.r || 0)); return l.length ? `<h3 class="mpteam">${H.crest(m[w])}<bdi>${esc(H.teamName(m, m[w]))}</bdi></h3>${playerTable(m, l)}` : ''; }).join('') + HOW;
}
function ours(m, d) {
  const all = ['home', 'away'].flatMap(w => rated(m, d[w], w)), squad = ['home', 'away'].flatMap(w => d[w] ? [...d[w].xi, ...d[w].subs] : []), mineOf = l => l.filter(p => arabOf(m, p)), l = mineOf(all).sort((a, b) => (b.r || 0) - (a.r || 0)), bench = mineOf(squad).filter(p => !p.on);
  const out = (m.players || []).filter(p => squad.length && !squad.some(x => x.id === p.id));
  const card = p => { const a = arabOf(m, p), s = p.s; return `<li><a href="#/player/${encodeURIComponent(a.id)}">${H.face(H.byId(a.id) || a, 'photo')}<span><b><bdi>${esc(a.ar || p.n)}</bdi></b><small>${H.flag(H.natOf(H.byId(a.id) || a))} ${p.starter ? 'أساسي' : 'دخل بديلاً'}${p.off ? '، ثم استُبدل' : ''}</small></span><strong class="rate r${p.r >= 7.5 ? 3 : p.r >= 6.5 ? 2 : 1}">${p.r ?? '-'}</strong></a><dl>${[['أهداف', s.goals], ['صناعة', s.assists], ['تسديد', s.shots], ['على المرمى', s.target], ...(p.pos === 'G' ? [['تصديات', s.saves]] : [['أخطاء له', s.won]])].map(([k, v]) => `<div><dt>${k}</dt><dd>${v ?? '-'}</dd></div>`).join('')}</dl></li>`; };
  const names = (t, x) => x.length ? `<p class="note">${t}: ${x.map(p => `<bdi>${esc(arabOf(m, p)?.ar || p.ar || p.n || p.name)}</bdi>`).join('، ')}.</p>` : '';
  return `${l.length ? `<ul class="mpours">${l.map(card).join('')}</ul>${HOW}` : squad.length ? '<p class="empty">لم يشارك أي لاعب عربي في هذه المباراة حتى الآن.</p>' : H.people(m)}${names('على دكة البدلاء', bench)}${names('خارج القائمة', out)}`;
}
function arabEvents(m, d) {
  const col = s => `<ul>${d.events.filter(e => e.s === s).map(e => `<li>${{ goal: '<i class="ev ball"></i>', own: '<i class="ev ball"></i>', yellow: '<i class="ev yellow" title="إنذار"></i>', red: '<i class="ev red" title="طرد"></i>' }[e.k]}<bdi>${esc(e.who)}</bdi>${e.k === 'own' ? ' (ضد مرماه)' : ''} <small dir="ltr">${esc(e.min)}</small></li>`).join('')}</ul>`;
  return `<div class="evs mpev"><div>${col('h')}${col('a')}</div></div>`;
}
// ناقل البطولة حين لا تُعرف قناة المباراة نفسها
export function rightsLine(m, rights, short) {
  const r = rights?.[m.slug]; if (!r) return '';
  const names = r.ch.map(c => `<bdi>${esc(c)}</bdi>`).join('، ');
  if (short) return `<span class="rl">${r.some ? 'نُقلت مبارياته على' : 'ناقل البطولة'}: ${names}</span>`;
  return `<section class="frame ar"><h4>${r.some ? 'مباريات من هذه البطولة نُقلت على' : 'الناقل المعلن للبطولة'}</h4><ul class="tiles chan">${r.ch.map(c => `<li class="tile">${satLink(c, `<span class="chlogo no" aria-hidden="true">${esc(c.replace(/^ال|^قنا(ة|ة) |^قنوات |^تلفزيون /, '').charAt(0))}</span><span><bdi>${esc(c)}</bdi></span>`)}</li>`).join('')}</ul><p class="note">${r.note ? `${esc(r.note)} ` : ''}المصدر: ${esc(r.src)} (${esc(r.at)}). هذا ناقل البطولة، وقد لا تُنقل كل مباراة.</p></section>`;
}
function tabsOf(m, d) {
  const wait = m.state === 'pre', has = !!(d?.home?.xi?.length || d?.away?.xi?.length), t = [];
  if (d?.events?.length) t.push(['events', 'أحداث المباراة']);
  if (m.players?.length && !arabMatch(m)) t.push(['ours', 'لاعبونا العرب']);
  if (has || wait) t.push(['lineup', 'التشكيلة']);
  if (d?.stats?.length && !wait) t.push(['stats', m.state === 'post' ? 'الإحصائيات النهائية' : 'إحصائيات المباراة']);
  if (d?.players && !wait) t.push(['players', 'إحصائيات اللاعبين']);
  t.push(['tv', 'القنوات الناقلة']);
  return t;
}
function inner(m, tab) {
  const d = mem[m.id]?.data, t = tabsOf(m, d), cur = t.some(x => x[0] === tab) ? tab : (m.state === 'pre' ? (m.players?.length ? 'ours' : 'tv') : t[0][0]), on = t.some(x => x[0] === cur) ? cur : t[0][0];
  const body = { events: () => arabEvents(m, d), ours: () => ours(m, d || {}), lineup: () => d ? lineup(m, d) : '<p class="empty">جارٍ التحميل…</p>', stats: () => bars(m, d), players: () => performers(m, d), tv: () => `${m.tv?.length ? H.tv(m) : ''}${rightsLine(m, H.S.rights) || (m.tv?.length ? '' : '<p class="empty">لم تُعلن قناة ناقلة لهذه المباراة من مصدر موثوق.</p>')}` }[on]();
  return `<div class="mptabs" role="tablist">${t.map(([k, n]) => `<button type="button" role="tab" data-mp="${k}" aria-selected="${k === on}">${n}</button>`).join('')}</div><div class="mpbody" role="tabpanel" data-tab="${on}">${body}${d?.src && on !== 'tv' && (d.home || d.stats?.length || d.events) ? `<p class="note">مصدر الأرقام: ${esc(d.src)}.</p>` : ''}</div>${d && !arabMatch(m) && !d.home && m.state === 'post' ? '<p class="note">لم ينشر المصدر تشكيلة أو إحصائيات لهذه المباراة.</p>' : ''}`;
}
let chosen = {};
addEventListener('hashchange', () => { chosen = {}; });
export function matchTabs(m, want) {
  // الوصول من زر الإحصائيات يفتح تبويبها
  if (want && !chosen[m.id]) chosen = { [m.id]: want };
  setTimeout(() => load(m));
  return `<div id="mpbox" data-id="${esc(m.id)}">${inner(m, chosen[m.id])}</div>`;
}
export function mpClick(b, find) {
  const box = b.closest('#mpbox'), m = find(box.dataset.id); if (!m) return;
  chosen = { [m.id]: b.dataset.mp }; box.innerHTML = inner(m, b.dataset.mp); box.querySelector(`[data-mp="${b.dataset.mp}"]`)?.focus();
}
