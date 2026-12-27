const $ = s => document.querySelector(s), main = $('#main');
// المغرب على توقيت غرينتش طوال السنة منذ 20 شتنبر 2026؛ UTC يتفادى المتصفحات القديمة التي ما زالت تحسب +1
const TZ = 'UTC', DAY = 864e5, API = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const url = u => /^https?:\/\//i.test(u || '') ? esc(u) : '#';
const fmt = o => new Intl.DateTimeFormat('ar-MA-u-nu-latn', { timeZone: TZ, ...o });
const T = fmt({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }), D = fmt({ weekday: 'long', day: 'numeric', month: 'long' }), DS = fmt({ day: 'numeric', month: 'long' }), W = fmt({ weekday: 'long' });
const dayKey = d => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(d));
const norm = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase();
const region = new Intl.DisplayNames('ar', { type: 'region' });
const SPECIAL = { 'gb-eng': 'إنجلترا', 'gb-sct': 'اسكتلندا', 'gb-wls': 'ويلز', 'gb-nir': 'أيرلندا الشمالية', xk: 'كوسوفو' };
const land = cc => SPECIAL[cc] || region.of(cc.toUpperCase());
const flag = cc => `<img class="flag" src="https://flagcdn.com/w80/${esc(cc)}.png" alt="" loading="lazy">`;
const CONT = { europe: 'أوروبا', asia: 'آسيا', africa: 'أفريقيا', america: 'الأمريكتان', other: 'دول أخرى' };
const CAT = { injury: 'إصابات', transfer: 'انتقالات', quote: 'تصريحات', goal: 'أهداف', general: 'أخبار عامة' };
const POS = { G: 'حارس', D: 'مدافع', M: 'وسط', F: 'مهاجم' };

const S = { matches: [], players: [], countries: [], ma: [], world: [], channels: { leagues: {} }, lineup: {}, day: dayKey(Date.now()), cat: 'all', cont: 'europe', shown: 30, updated: null };
async function pull() {
  const j = f => fetch(`data/${f}.json`, { cache: 'no-cache' }).then(r => { if (!r.ok) throw 0; return r.json(); }).catch(() => null);
  const [m, p, n, c, ch] = await Promise.all(['matches', 'players', 'news', 'countries', 'channels'].map(j));
  if (m) { S.matches = m.events; S.updated = m.updated; }
  if (p) S.players = p.players; if (n) { S.ma = n.ma; S.world = n.world; } if (c) S.countries = c; if (ch) S.channels = ch;
}

// ---------- المباشر: يُسأل ESPN من المتصفح كل 30 ثانية ----------
const soon = m => m.state !== 'post' && +new Date(m.date) < Date.now() + 10 * 6e4 && +new Date(m.date) > Date.now() - 5 * 36e5;
async function live() {
  const act = S.matches.filter(soon); if (!act.length || document.hidden) return;
  await Promise.all([...new Set(act.map(m => m.day))].map(async day => {
    try {
      const j = await (await fetch(`${API}/all/scoreboard?dates=${day}&limit=900`)).json();
      for (const e of j.events || []) {
        const m = S.matches.find(x => x.id === String(e.id)), c = e.competitions?.[0]; if (!m || !c) continue;
        m.state = e.status.type.state; m.status = e.status.type.name; m.clock = e.status.displayClock;
        for (const x of c.competitors) m[x.homeAway].score = x.score;
        m.goals = (c.details || []).filter(d => d.scoringPlay && !d.ownGoal).flatMap(d => { const p = m.players.find(p => p.id === String(d.athletesInvolved?.[0]?.id)); return p ? [{ ...p, min: d.clock?.displayValue || '' }] : []; });
      }
    } catch { /* نبقي آخر نتيجة معروفة */ }
  }));
  await lineups(); render(true);
}
// التشكيلة تظهر عادة قبل المباراة بساعة
async function lineups() {
  const near = S.matches.filter(m => m.players.length && Math.abs(+new Date(m.date) - Date.now()) < 3 * 36e5 && m.state !== 'post' && (+new Date(m.date) - Date.now() < 75 * 6e4)).slice(0, 15);
  await Promise.all(near.map(async m => {
    try {
      const j = await (await fetch(`${API}/${m.slug}/summary?event=${m.id}`)).json();
      for (const r of (j.rosters || []).flatMap(t => t.roster || [])) if (r.athlete) S.lineup[`${m.id}|${r.athlete.id}`] = r.starter ? 'أساسي' : r.subbedIn === true || r.subbedIn?.didSub ? 'دخل بديلاً' : 'احتياطي';
      if (j.rosters?.some(t => t.roster?.length)) S.lineup[m.id] = true;
    } catch { /* لا تشكيلة بعد */ }
  }));
}

// ---------- قطع الواجهة ----------
const isLive = m => m.state === 'in';
const OFF = { STATUS_POSTPONED: 'تأجلت', STATUS_CANCELED: 'ألغيت', STATUS_ABANDONED: 'توقفت', STATUS_SUSPENDED: 'توقفت' };
const clock = m => OFF[m.status] || (isLive(m) ? (m.status === 'STATUS_HALFTIME' ? 'استراحة' : `مباشر <bdi>${esc(m.clock)}</bdi>`) : m.state === 'post' ? 'انتهت' : T.format(new Date(m.date)));
const played = m => m.state !== 'pre' && !OFF[m.status];
const crest = (t, c = '') => t.logo ? `<img class="${c}" src="${url(t.logo)}" alt="" loading="lazy">` : '';
function people(m) {
  const l = m.players.map(p => { const s = S.lineup[`${m.id}|${p.id}`] || (S.lineup[m.id] ? 'خارج القائمة' : p.injured ? 'مصاب' : ''); return `<span class="chip">${esc(p.ar || p.name)}${s ? ` <i>${s}</i>` : ''}</span>`; });
  if (m.national) l.unshift('<span class="chip">المنتخب المغربي</span>');
  return `<div class="who">${l.join('')}</div>`;
}
const goalsOf = m => m.goals.map(g => `<span class="goal">⚽ ${esc(g.ar || g.name)} <bdi>${esc(g.min)}</bdi> <a class="link" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(`${g.name} goal ${m.home.name} ${m.away.name}`)}">ابحث عن فيديو الهدف</a></span>`).join('');
function tv(m) {
  const c = S.channels.leagues[m.slug];
  if (!c) return '<span>لم تتأكد القناة الناقلة لهذه البطولة بعد</span>';
  return (c.arab.length ? `<div><span>قنوات عربية</span>${c.arab.map(esc).join('، ')}</div>` : '<div><span>لا توجد قناة عربية مؤكدة</span></div>') + (c.foreign.length ? `<div><span>قنوات أجنبية</span>${c.foreign.map(esc).join('، ')}</div>` : '');
}
const row = m => `<tr id="m${esc(m.id)}" class="${isLive(m) ? 'on' : ''}"><td class="lg">${esc(m.league)}</td><td class="pl">${people(m)}</td>
<td><div class="mt"><div class="tm">${crest(m.home)}${esc(m.home.ar)}</div><div class="sc">${played(m) ? esc(m.home.score) : ''}</div><div class="tm">${crest(m.away)}${esc(m.away.ar)}</div><div class="sc">${played(m) ? esc(m.away.score) : ''}</div>
<div class="when"><span>${D.format(new Date(m.date))}</span>${m.state === 'pre' ? '' : `<span>${T.format(new Date(m.date))}</span>`}<span class="${isLive(m) ? 'live' : ''}">${clock(m)}</span></div></div>${goalsOf(m)}</td><td class="ch">${tv(m)}</td></tr>`;
const ago = d => { const h = (Date.now() - new Date(d)) / 36e5; return h < 1 ? `قبل ${Math.max(1, Math.round(h * 60))} د` : h < 24 ? `قبل ${Math.round(h)} س` : DS.format(new Date(d)); };
const hot = n => n.hot && Date.now() - new Date(n.date) < 6 * 36e5;
function story(n, ma) {
  const q = ma && n.player && ['quote', 'goal'].includes(n.cat);
  return `<article class="item ${hot(n) ? 'hot' : ''}">${n.img ? `<img class="pic" src="${url(n.img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}
<h3><a href="${url(n.link)}" target="_blank" rel="noopener">${hot(n) ? 'عاجل: ' : ''}${esc(n.title || n.orig)}</a></h3>${n.text ? `<p>${esc(n.text)}</p>` : ''}
<div class="by"><span>${esc(n.src)}</span><span>${ago(n.date)}</span>${ma ? `<span>${CAT[n.cat] || ''}</span>` : ''}${n.playerAr ? `<span class="chip">${esc(n.playerAr)}</span>` : ''}${q && !n.video ? `<a class="link" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(n.player + (n.cat === 'quote' ? ' interview' : ' goal'))}&sp=CAI%253D">ابحث عن الفيديو</a>` : ''}</div>
${/^[\w-]{11}$/.test(n.video || '') ? `<iframe class="vid" src="https://www.youtube-nocookie.com/embed/${n.video}" title="فيديو" loading="lazy" allowfullscreen></iframe>` : ''}</article>`;
}
const none = t => `<p class="empty">${t}</p>`;
const WEIGHT = { 'uefa.champions': 9, 'esp.1': 7, 'eng.1': 7, 'uefa.europa': 6, 'fra.1': 5, 'ger.1': 5, 'ita.1': 5, 'fifa.world': 12, 'caf.nations': 12 };
const rank = m => (isLive(m) ? 5 : 0) + (m.national ? 15 : 0) + (WEIGHT[m.slug] || 1) + Math.min(m.players.length, 4) * 2;
function featured() {
  const up = S.matches.filter(m => m.state !== 'post' && !OFF[m.status]); if (!up.length) return null;
  const k = dayKey(up[0].date);
  return up.filter(m => dayKey(m.date) === k).sort((a, b) => rank(b) - rank(a))[0];
}

// ---------- الصفحات ----------
const pages = {
  ''() {
    const f = featured();
    return `${f ? `<section class="hero"><div class="meta"><h1>أهم مباراة</h1></div><div class="meta"><span>${esc(f.league)}</span><span>${D.format(new Date(f.date))}</span>${f.venue ? `<span><bdi>${esc(f.venue)}</bdi></span>` : ''}</div>
<div class="duel"><div class="side">${crest(f.home, 'crest')}${esc(f.home.ar)}</div><div><div class="big">${played(f) ? `<bdi>${esc(f.away.score)} - ${esc(f.home.score)}</bdi>` : T.format(new Date(f.date))}</div><small>${isLive(f) ? `<span class="live">${clock(f)}</span>` : 'بتوقيت المغرب'}</small></div><div class="side">${crest(f.away, 'crest')}${esc(f.away.ar)}</div></div>
<div class="foot2">${people(f)}<a class="btn" href="#/matches/${esc(f.id)}">القنوات الناقلة وكل المباريات</a></div></section>` : none('لا توجد مباريات مبرمجة للاعبين المغاربة في الأيام القادمة. تصفّح <a class="link" href="#/guide">دليل المحترفين</a>.')}
<div class="cols"><section><div class="head"><h2>أخبار المحترفين المغاربة</h2><a href="#/news">كل الأخبار</a></div>${S.ma.slice(0, 7).map(n => story(n, 1)).join('') || none('لم تصل أخبار بعد. تتجدد كل 20 دقيقة تقريباً.')}</section>
<section><div class="head"><h2>كرة القدم العالمية</h2><a href="#/world">الأرشيف</a></div>${S.world.slice(0, 5).map(n => story({ ...n, img: '', text: '' })).join('') || none('لم تصل أخبار بعد.')}</section></div>`;
  },
  matches(id) {
    const now = Date.now(), days = [-1, 0, 1, 2, 3, 4, 5, 6, 7].map(i => now + i * DAY);
    if (id && id !== S.jump) { const m = S.matches.find(m => m.id === id); if (m) S.day = dayKey(m.date); }
    const list = S.matches.filter(m => dayKey(m.date) === S.day);
    return `<div class="page"><h1>مباريات المغاربة</h1><p>كل مباراة في قائمة أحد طرفيها لاعب مغربي مرشح للمشاركة. تظهر صفة أساسي أو احتياطي عند إعلان التشكيلة.</p></div>
<div class="tabs">${days.map((d, i) => { const k = dayKey(d), n = S.matches.filter(m => dayKey(m.date) === k).length; return `<button data-day="${k}" aria-pressed="${k === S.day}">${['أمس', 'اليوم', 'غداً'][i] || W.format(d)}<small>${DS.format(d)}، ${n}</small></button>`; }).join('')}</div>
${list.length ? `<table><thead><tr><th>الدوري</th><th>اللاعبون المغاربة</th><th>المباراة والتوقيت</th><th>القنوات الناقلة</th></tr></thead><tbody>${list.map(row).join('')}</tbody></table><p class="note">${esc(S.channels.note)}</p>` : none('لا توجد مباريات فيها لاعبون مغاربة في هذا اليوم. اختر يوماً آخر من الأعلى.')}`;
  },
  guide(cc) {
    const count = c => S.players.filter(p => p.cc === c).length;
    if (cc) return country(cc);
    const known = new Set(S.countries.map(c => c.cc));
    const all = [...S.countries, ...[...new Set(S.players.map(p => p.cc))].filter(c => !known.has(c)).map(c => ({ cc: c, cont: 'other', leagues: [] }))];
    const list = all.filter(c => c.cont === S.cont).sort((a, b) => count(b.cc) - count(a.cc));
    return `<div class="page"><h1>دليل المحترفين المغاربة</h1><p>اختر القارة ثم الدولة لترى الدوريات والفرق التي يلعب فيها مغاربة. ${S.players.length ? `في الدليل الآن ${S.players.length} لاعباً.` : ''}</p></div>
<input class="find" type="search" placeholder="ابحث عن لاعب أو فريق أو دولة" aria-label="بحث في الدليل" value="${esc(S.q || '')}"><div id="found">${found(all)}</div>
<div class="tabs">${Object.entries(CONT).filter(([k]) => all.some(c => c.cont === k)).map(([k, v]) => `<button data-cont="${k}" aria-pressed="${k === S.cont}">${v}</button>`).join('')}</div>
<div class="lands">${list.map(c => landLink(c.cc, count(c.cc))).join('') || none('لم يُحمَّل الدليل بعد.')}</div>`;
  },
  news() {
    const list = S.ma.filter(n => S.cat === 'all' || n.cat === S.cat);
    return `<div class="page"><h1>أخبار المحترفين المغاربة</h1><p>انتقالات وإصابات وتصريحات من الصحافة الأوروبية والعالمية، مترجمة إلى العربية.</p></div>
<div class="tabs">${Object.entries({ all: 'الكل', ...CAT }).map(([k, v]) => `<button data-cat="${k}" aria-pressed="${k === S.cat}">${v}</button>`).join('')}</div>${feed(list, 1)}`;
  },
  world: () => `<div class="page"><h1>كرة القدم العالمية</h1><p>آخر الأخبار وأرشيفها.</p></div>${feed(S.world)}`,
};
const feed = (l, ma) => (l.slice(0, S.shown).map(n => story(n, ma)).join('') || none('لا توجد أخبار في هذا القسم حالياً.')) + (l.length > S.shown ? '<p><button class="btn" data-more>عرض المزيد</button></p>' : '');
const landLink = (cc, n) => `<a class="${n ? '' : 'zero'}" href="#/guide/${esc(cc)}">${flag(cc)}${esc(land(cc))}<span>${n || ''}</span></a>`;
function found(all) {
  const q = norm(S.q).trim(); if (q.length < 2) return '';
  const l = all.filter(c => norm(land(c.cc)).includes(q)), p = S.players.filter(p => norm(`${p.name} ${p.ar} ${p.team} ${p.teamAr}`).includes(q)).slice(0, 30);
  return l.length || p.length ? `<div class="lands">${l.map(c => landLink(c.cc, S.players.filter(p => p.cc === c.cc).length)).join('')}</div>${clubs(p)}<br>` : none('لا نتائج. جرّب الاسم بالحروف اللاتينية.');
}
function clubs(ps) {
  const by = {}; ps.forEach(p => (by[p.teamId] ||= []).push(p));
  return Object.values(by).map(l => { const p = l[0], nx = S.matches.find(m => m.state !== 'post' && [m.home.id, m.away.id].includes(p.teamId));
    return `<div class="club"><div class="tm">${p.logo ? `<img src="${url(p.logo)}" alt="" loading="lazy">` : ''}${esc(p.teamAr || p.team)}</div><div><div class="who">${l.map(p => `<span class="chip">${esc(p.ar || p.name)}${POS[p.pos] || p.age ? ` <i>${[POS[p.pos], p.age ? `${p.age} سنة` : ''].filter(Boolean).join('، ')}</i>` : ''}</span>`).join('')}</div>${nx ? `<p>المباراة القادمة: <a class="link" href="#/matches/${esc(nx.id)}">${esc(nx.home.ar)} ضد ${esc(nx.away.ar)}، ${D.format(new Date(nx.date))} ${T.format(new Date(nx.date))}</a></p>` : ''}${p.src === 'wikidata' ? '<p>المصدر ويكي بيانات، وقد يتأخر تحديثه.</p>' : ''}</div></div>`; }).join('');
}
function country(cc) {
  const c = S.countries.find(c => c.cc === cc), ps = S.players.filter(p => p.cc === cc); let name; try { name = land(cc); } catch { return none('هذه الدولة غير موجودة في الدليل.'); }
  const divs = (c?.leagues || []).map((l, i) => ({ name: `القسم ${['الأول', 'الثاني', 'الثالث', 'الرابع'][i]}: ${l.name}`, ps: ps.filter(p => p.tier === i + 1), auto: l.slug }));
  const rest = {}; ps.filter(p => !p.tier).forEach(p => (rest[p.league] ||= []).push(p));
  return `<div class="page"><p><a class="link" href="#/guide">كل الدول</a></p><h1>${esc(name)}</h1></div>
${divs.map(d => `<section class="division"><h2>${esc(d.name)}</h2>${clubs(d.ps) || `<p class="note">${d.auto ? 'لا يوجد لاعب مغربي مسجل حالياً في هذا القسم.' : 'لا نتوفر على قوائم آلية لهذا القسم؛ إن وُجد لاعبون معروفون فستجدهم في الأسفل.'}</p>`}</section>`).join('')}
${Object.entries(rest).map(([n, l]) => `<section class="division"><h2>${esc(n)}</h2>${clubs(l)}</section>`).join('')}`;
}

// ---------- الإطار ----------
function render(keep) {
  const [, p = '', arg] = location.hash.split('/'), page = pages[p] ? p : '';
  const act = document.activeElement?.classList.contains('find'); if (keep && (act || ['news', 'world'].includes(page) || main.querySelector('.vid'))) return;
  main.innerHTML = pages[page](arg && decodeURIComponent(arg));
  document.querySelectorAll('nav a').forEach(a => a.getAttribute('href') === `#/${page}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (page === 'matches' && arg && S.jump !== arg) { S.jump = arg; $(`#m${CSS.escape(arg)}`)?.scrollIntoView({ block: 'center' }); }
  const today = S.matches.filter(m => dayKey(m.date) === dayKey(Date.now()) || isLive(m)), st = (today.length ? today : S.matches.filter(m => m.state === 'pre').slice(0, 12)).sort((a, b) => isLive(b) - isLive(a));
  const strip = $('#strip'), show = page === '' && st.length > 0; strip.hidden = !show; document.body.classList.toggle('has-strip', show);
  if (show) { const x = strip.scrollLeft; strip.innerHTML = st.map(m => `<a href="#/matches/${esc(m.id)}"><div class="r"><span>${esc(m.league)}</span><span class="${isLive(m) ? 'live' : ''}">${dayKey(m.date) === dayKey(Date.now()) || m.state !== 'pre' ? '' : W.format(new Date(m.date)) + ' '}${clock(m)}</span></div>${[m.home, m.away].map(t => `<div class="r"><span>${esc(t.ar)}</span><b>${played(m) ? esc(t.score) : ''}</b></div>`).join('')}</a>`).join(''); strip.scrollLeft = x; }
  const five = S.world.slice(0, 5), k = five.map(n => n.id + hot(n)).join(), tk = $('#ticker');
  if (five.length && tk.dataset.k !== k) { tk.dataset.k = k; tk.hidden = false; const l = (h) => five.map(n => `<a ${h ? 'aria-hidden="true" tabindex="-1"' : ''} class="${hot(n) ? 'hot' : ''}" href="${url(n.link)}" target="_blank" rel="noopener">${hot(n) ? 'عاجل: ' : ''}${esc(n.title || n.orig)}</a>`).join(''); tk.innerHTML = `<b>آخر الأخبار</b><div class="belt"><div class="run">${l()}${l(1)}</div></div>`; }
  $('#updated').textContent = S.updated ? `آخر تحديث للبيانات: ${D.format(new Date(S.updated))} ${T.format(new Date(S.updated))}` : 'لم تُحمَّل البيانات. تحقق من الاتصال ثم أعد تحميل الصفحة.';
}
addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.style.visibility = 'hidden'; }, true);
addEventListener('hashchange', () => { S.shown = 30; if (!location.hash.startsWith('#/matches/')) S.jump = null; render(); if (!S.jump) scrollTo(0, 0); });
main.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.day) { S.day = b.dataset.day; S.jump = location.hash.split('/')[2]; }
  if (b.dataset.cat) { S.cat = b.dataset.cat; S.shown = 30; }
  if (b.dataset.cont) S.cont = b.dataset.cont;
  if ('more' in b.dataset) S.shown += 30;
  const sel = ['day', 'cat', 'cont'].find(k => b.dataset[k]); render(); if (sel) main.querySelector(`[data-${sel}="${b.dataset[sel]}"]`)?.focus();
});
main.addEventListener('input', e => { if (e.target.matches('.find')) { S.q = e.target.value; $('#found').innerHTML = found(S.countries); } });
await pull(); render(); live(); lineups().then(() => render(true));
setInterval(live, 3e4);
setInterval(async () => { if (document.hidden) return; await pull(); await live(); await lineups(); render(true); }, 5 * 6e4);
