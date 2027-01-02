import { CUPLIST, loadCup, cupHtml, loadFifa, fifaHtml, teamAr, TEAMS } from './cups.js';
import { tag, shareBar, related, paragraphs } from './news-ui.js';
import { EURO, ARABL, LEAGUE_NEWS } from './sections.js';
import { LESSONS } from './extra-pages.js';
import { regionPage, transfersPage, fansPage, tacticsPage, learnPage, funPage, tiles, WORLD, ARABWORLD, VOTE_CATS } from './sections-pages.js';
import { TACTICS, ACADEMY } from './library.js';
import { playYt, clip, videos } from './video.js';
import { scene, sceneCredit } from './scenes.js';
import { SCENES } from './scenes-list.js';
import { setup, livePage, watchPage, refreshWatch, watchTitle, watchLink, wire } from './live-page.js';
import { cmsLoad, cmsApply, cmsBody, cmsEntry } from './cms.js';
import { matchTabs, mpClick, wireMatch, rightsLine } from './match-page.js';
import { wireHub, hubPage, sourcedValues } from './hub-page.js';
import { wireSat, satPage, satLink } from './sat-page.js';
import { wireCommunity, accountPage, communityPage, predictionsPage, memberPage, storyLike } from './community-pages.js';
import { photosPage, strip as photoStrip, kindName } from './photos-page.js';
import { playerPage, playerHref } from './player-page.js';
import { stadiumsPage, stadiumName, cinema } from './stadiums.js';
import { skillsPage } from './skills.js';
import { paged, commentsBox, mount, talentForm, fanForm } from './community.js';
import { NATS, NAT, STARS } from './nats.js';
import { COMPS, LGS, LEAGUE_GROUPS, espnScorers, scorersHtml, wikiTable, teamsHtml } from './hub.js';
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

const S = { region: '', mstats: {}, handScorers: [], videos: {}, at: 0, deals: { done: [], rumours: [] }, round: null, map: null, transfers: [], slugs: {}, dayEvents: {}, quiz: {}, passion: [], learn: [], fun: [], tvAll: [], wfans: [], talentPosts: [], vote: '', votes: null, newsNat: 'ma', matches: [], players: [], arabs: [], pros: [], who: 'all', countries: [], logos: {}, ma: [], arab: [], world: [], moment: [], fans: [], all: [], league: [], reports: [], tactics: [], talents: [], leaguePick: 'eng', comp: 'europe', arabData: {}, market: null, nat: 'all', channels: { leagues: {} }, lineup: {}, open: new Set(), day: dayKey(Date.now()), cat: 'all', cont: 'europe', shown: 30, updated: null };
const ownItem = r => {
  const photo = /^https:\/\/\S+$/.test(r.photo || '') ? r.photo : null;
  return { id: `own-${r.id}`, title: r.title, text: r.text || '', section: r.section, league: r.league || null, nat: r.nat || null, cat: r.cat || 'general', date: r.date, age: +r.age || null, club: r.club || null,
    img: photo, video: String(r.video || '').match(/(?:youtu\.be\/|[?&]v=|shorts\/|embed\/)([\w-]{11})/)?.[1] || null, sources: r.source ? [{ name: r.source }] : [] };
};
let counted = false, ownAsked = false, ownCache = null;
try { ownCache = JSON.parse(localStorage.getItem('own-news')); } catch { /* التخزين مغلق */ }
// جدول Google بطيء: لا ننتظره أول مرة، نعرض الموقع ثم ندمج ما فيه عند وصوله
const askOwn = () => fetch(`${S.vote}?q=news`, { signal: AbortSignal.timeout(8000) }).then(r => r.json()).then(v => {
  ownCache = v; try { localStorage.setItem('own-news', JSON.stringify(v)); } catch { /* ممتلئ */ } return v;
}).catch(() => ownCache);
async function pull(cached) {
  // قيم يحدّثها صاحب الموقع بيده في values.json وتسبق قيم المجموعة
  const raw = f => fetch(f, { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({}));
  // كل الملفات تُطلب معاً لا واحداً بعد الآخر
  const early = Object.fromEntries(['values.json', 'api.json', 'rights.json', 'talents-hand.json', 'teams-ar.json', 'teams-arab.json', 'videos.json', 'live-streams.json', 'live-sources.json', 'data/live.json', 'transfers-hand.json', 'data/squads.json', 'data/transfers.json', 'data/slugs.json'].map(f => [f, raw(f)]));
  const read = f => early[f] || raw(f);
  const hand = Object.assign({}, ...await Promise.all(['values.json'].map(read)));
  const j = f => fetch(`data/${f}.json`, { cache: 'no-cache' }).then(r => { if (!r.ok) throw 0; return r.json(); }).catch(() => null);
  const [m, p, n, c, ch, lg, tl, ar, mk, ap] = await Promise.all(['matches', 'players', 'articles', 'countries', 'channels', 'leagues', 'talents', 'arab', 'market', 'arabs'].map(j));
  if (ap) { S.arabs = ap.players; S.prosAt = ap.updated; }
  const [trs, slg] = await Promise.all(['data/transfers.json', 'data/slugs.json'].map(read));
  if (trs.list) S.transfers = trs.list; if (Object.keys(slg).length) S.slugs = slg;
  S.vote = (await read('api.json')).url || '';
  if (!counted && S.vote) { counted = true; hit(); }
  let own = null;
  if (S.vote) {
    if (cached) own = ownCache;
    else if (ownAsked) own = await askOwn();
    else {
      ownAsked = true; own = ownCache;
      askOwn().then(v => { if (v && JSON.stringify(v) !== JSON.stringify(own)) pull(true).then(() => { if (!main.contains(document.activeElement)) render(); }); });
    }
  }
  if (own) {
    if (n) n.list = [...n.list, ...own.news.map(ownItem)].sort((a, b) => b.date.localeCompare(a.date));
    if (n && own.fixes?.length) {
      const fix = new Map(own.fixes.map(f => [String(f.id), f]));
      n.list = n.list.filter(a => fix.get(String(a.id))?.hidden !== 'yes').map(a => { const f = fix.get(String(a.id)); return f ? { ...a, title: f.title || a.title, text: f.text || a.text } : a; });
    }
    S.handScorers = own.scorers || [];
    for (const r of own.values) if (+r.value > 0) hand[r.player] = +r.value;
    if (n) n.list = [...n.list, ...(own.fans || []).map(f => ({ ...ownItem({ ...f, section: 'wfans', source: f.name }), id: `fan-${f.id}`, kind: f.category }))].sort((a, b) => b.date.localeCompare(a.date));
  }
  if (n) n.list = cmsApply(n.list);
  cmsLoad(S.vote, () => pull(true).then(() => { if (!main.contains(document.activeElement)) render(); }));
  const hand2 = await read('talents-hand.json');
  Object.assign(TEAMS, await read('teams-ar.json'));
  Object.assign(CLUBS_AR, await read('teams-arab.json'));
  S.videos = await read('videos.json'); S.rights = await read('rights.json');
  // بثوث رسمية من أصحاب الحقوق فقط: [{ "v": "معرف فيديو يوتيوب", "t": "العنوان", "until": "تاريخ الانتهاء" }]
  const streams = await read('live-streams.json');
  S.streams = Array.isArray(streams) ? streams : [];
  const lv = await read('data/live.json'), ls = await read('live-sources.json');
  S.live = lv.streams ? lv : null; S.liveSources = Array.isArray(ls) ? ls : []; if (own?.live) S.ownLive = own.live; else S.ownLive ||= lv.hand;
  S.deals = { done: [], rumours: [], ...await read('transfers-hand.json') };
  if (!S.map) S.map = await fetch('map.json').then(r => r.json()).catch(() => null);
  const st = await read('data/stats.json'); if (!Array.isArray(st)) S.mstats = st;
  if (m) { S.tvAll = m.events; S.matches = S.tvAll.filter(x => x.players.length || x.national || /^(tsdb|ko)\.(ma|eg)$/.test(x.slug)); S.updated = m.updated; }
  const squads = await read('data/squads.json');
  if (tl) S.talents = mergeTalents(squads.players || [], tl.players, hand2.players || []);
  if (p) S.players = p.players; if (n) { S.pros = n.list.filter(a => a.section === 'pros'); S.ma = n.list.filter(a => a.section === 'ma'); S.arab = n.list.filter(a => a.section === 'arab' || (a.section === 'league' && ARABL.some(l => l[0] === a.league))); S.world = n.list.filter(a => a.section === 'world'); S.moment = n.list.filter(a => a.section === 'moment'); S.fans = n.list.filter(a => a.section === 'fans'); for (const k of ['league', 'reports', 'tactics']) S[k] = n.list.filter(a => a.section === k); S.all = n.list; for (const k of ['passion', 'learn', 'fun']) S[k] = n.list.filter(a => a.section === k); S.wfans = n.list.filter(a => a.section === 'wfans'); S.talentPosts = [...n.list.filter(a => a.section === 'talent').map(a => ({ name: a.title, cc: a.nat || 'ma', age: a.age, club: a.club })), ...(own?.talents || []).map(t => ({ name: t.player, cc: t.cc, age: +t.age, club: t.club, pos: t.pos }))]; } if (c) S.countries = c; if (ch) S.channels = ch; if (lg) S.logos = lg; if (ar) S.arabData = ar; if (mk) S.market = { ...mk, players: mk.players.map(p => handValue(p, hand[p.name])).sort((a, b) => b.value - a.value) };
}

// ---------- المباشر: يُسأل ESPN من المتصفح كل 30 ثانية ----------
// كل مباراة حان وقتها ولم تنته في البيانات المحفوظة (آخر ثلاثة أيام)
const soon = m => m.state !== 'post' && +new Date(m.date) < Date.now() + 10 * 6e4 && +new Date(m.date) > Date.now() - 3 * DAY;
// مباريات الدوريات العربية: تُسأل TheSportsDB عن كل واحدة، بحد ثماني مباريات كل خمس دقائق
const asked = new Map();
async function liveArab() {
  const due = S.tvAll.filter(m => m.id.startsWith('tsdb') && soon(m) && Date.now() - (asked.get(m.id) || 0) > 5 * 6e4).slice(0, 8);
  for (const m of due) {
    asked.set(m.id, Date.now());
    try {
      const e = (await (await fetch(`https://www.thesportsdb.com/api/v1/json/123/lookupevent.php?id=${m.id.slice(4)}`)).json()).events?.[0];
      if (!e || e.intHomeScore === null || e.intHomeScore === '') continue;
      const done = /^(FT|AET|PEN|AP|Match Finished)$/i.test(e.strStatus || '');
      m.state = done ? 'post' : 'in'; m.status = ''; m.clock = done ? 'انتهت' : e.strStatus || '';
      m.home.score = String(e.intHomeScore); m.away.score = String(e.intAwayScore);
    } catch { /* نبقي ما لدينا */ }
  }
}
async function live() {
  if (document.hidden || !S.tvAll.some(soon)) return;
  await liveArab();
  const act = S.tvAll.filter(m => soon(m) && !m.id.startsWith('tsdb'));
  await Promise.all([...new Set(act.map(m => m.day))].map(async day => {
    try {
      const j = await (await fetch(`${API}/all/scoreboard?dates=${day}&limit=900`)).json();
      for (const e of j.events || []) {
        const m = S.tvAll.find(x => x.id === String(e.id)), c = e.competitions?.[0]; if (!m || !c) continue;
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
const league = (slug, name) => `<span class="lgn">${S.logos[slug] ? `<img src="${url(S.logos[slug])}" alt="" loading="lazy">` : ''}<bdi>${esc(name)}</bdi></span>`;
// أسماء الأندية الأجنبية بحروفها الأصلية، والعربية بالعربية
const ARAB_CC = 'sa qa ae kw bh om iq jo lb eg dz tn ly sd ma'.split(' ');
const teamName = (m, t) => m.slug?.startsWith('ko.') ? t.name : m.slug?.startsWith('tsdb.') ? CLUBS_AR[m.slug.slice(5)]?.[t.name] || t.name : /^(caf\.nations|fifa)/.test(m.slug) || m.national ? t.ar || teamAr(t.name) : teamAr(t.name);
const clubName = p => ARAB_CC.includes(p.cc) && p.teamAr ? p.teamAr : teamAr(p.team);
const isLive = m => m.state === 'in';
const OFF = { STATUS_POSTPONED: 'تأجلت', STATUS_CANCELED: 'ألغيت', STATUS_ABANDONED: 'توقفت', STATUS_SUSPENDED: 'توقفت' };
const clock = m => OFF[m.status] || (isLive(m) ? (m.status === 'STATUS_HALFTIME' ? 'استراحة' : `مباشر <bdi>${esc(m.clock)}</bdi>`) : m.state === 'post' ? 'انتهت' : overdue(m) || T.format(new Date(m.date)));
// حان الوقت ولم تصل النتيجة بعد: لا نكتب «لم تبدأ»
const overdue = m => { const t = Date.now() - +new Date(m.date); return m.state !== 'pre' || t < 0 ? '' : t < 2 * 36e5 ? 'انطلقت' : 'في انتظار النتيجة'; };
const played = m => m.state !== 'pre' && !OFF[m.status];
const crest = (t, c = '') => t.logo ? `<img class="${c}" src="${url(t.logo)}" alt="" loading="lazy">` : '';
const file = (f, w) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(f)}?width=${w}`;
const byId = id => S.players.find(p => p.id === id) || S.arabs.find(p => p.id === id);
const natOf = p => p.nat || 'ma';
const prosOf = cc => cc === 'ma' ? S.players : S.arabs.filter(p => p.nat === cc);
const hasNat = (m, cc) => m.players.some(p => natOf(p) === cc) || (cc === 'ma' && m.national);
const face = (p, c = 'face') => p?.photo ? `<img class="${c}" src="${esc(file(p.photo, 120))}" data-l="${esc((p.ar || p.name || '').trim()[0] || '')}" alt="" loading="lazy">` : `<span class="${c} no" aria-hidden="true">${esc((p?.ar || p?.name || '').trim()[0] || '')}</span>`;
function people(m) {
  const l = m.players.map(p => { const s = S.lineup[`${m.id}|${p.id}`] || (S.lineup[m.id] ? 'خارج القائمة' : p.injured ? 'مصاب' : ''); return `<span class="chip">${face(byId(p.id) || p)}${esc(p.ar || p.name)}${s ? ` <i>${s}</i>` : ''}</span>`; });
  if (m.national && !m.players.length) l.unshift('<span class="chip">المنتخب المغربي</span>');
  return `<div class="who">${l.join('')}</div>`;
}
const goalsOf = (m, t) => m.goals.filter(g => (g.team || m.players.find(p => p.id === g.id)?.team) === t.id).map(g => `<div class="goal"><span aria-hidden="true">⚽</span> <b>${esc(g.ar || g.name)}</b> <bdi>${esc(g.min)}</bdi></div>`).join('');

// ---------- القنوات ----------
const BRANDS = [[/^bein/i, 'bein'], [/^dazn/i, 'dazn'], [/^sky sports|^sky (uk|go)/i, 'skysports'], [/^sky sport/i, 'skysport'], [/^canal/i, 'canal'], [/^espn/i, 'espn'], [/^tnt/i, 'tnt'], [/^viaplay/i, 'viaplay'], [/^sport ?tv/i, 'sporttv'], [/^eleven/i, 'eleven'], [/^arena/i, 'arena'],
  [/^setanta/i, 'setanta'], [/^ziggo/i, 'ziggo'], [/^mbc action/i, 'mbc'], [/^thmanyah|^ثمانية/i, 'thmanyah'], [/^arry/i, 'arryadia'], [/^premier sports/i, 'premier'], [/^(amazon )?prime/i, 'prime'], [/^fubo/i, 'fubo'], [/^telemundo/i, 'telemundo'], [/^(play )?diema/i, 'diema'], 
  [/^s sport/i, 'ssport'], [/^play sports/i, 'playsports'], [/^cbs/i, 'cbs'], [/^voyo/i, 'voyo'], [/^match/i, 'match'], [/^bbc/i, 'bbc'], [/^orange/i, 'orange'], [/^rai/i, 'rai'], [/^gol/i, 'gol']];
// شعارات محفوظة في site/ch، والباقي من Wikimedia Commons
const HAVE = new Set(["bein", "dazn", "skysports", "skysport", "canal", "espn", "tnt", "viaplay", "sporttv", "arena", "setanta", "ziggo", "arryadia", "prime", "fubo", "telemundo", "rmc", "cbs", "voyo", "match", "bbc", "orange", "rai", "fox"]);
const LOGO = {"bein": "BeIN Sports logo (horizontal version).svg", "dazn": "DAZN Logo Master.svg", "skysports": "Sky Sports 2026.svg", "skysport": "Sky Sport DE Logo 2020.svg", "canal": "Logo Canal+ 1995.svg", "espn": "ESPN wordmark.svg", "tnt": "TNT Sports (2023).svg", "viaplay": "Viaplay logo.png", "sporttv": "Sport TV 2023.svg", "eleven": "Logo Eleven Sports 2020.png", "arena": "Arena Sport logo 2019.svg", "setanta": "Setanta-logo.jpg", "ziggo": "Ziggo Sport logo.svg", "mbc": "MBC Action Logo.svg", "thmanyah": "خط ثمانية.svg", "arryadia": "Logo+arryadia+morocco.png", "premier": "Premier sports logo 2018.svg", "prime": "Prime Video logo (2024).svg", "fubo": "Fubo 2023 Logo.png", "telemundo": "Telemundo logo 2018.svg", "diema": "Diema Sport.png", "rmc": "Logo RMC Sport 2018.svg", "ssport": "S Sport logo.png", "playsports": "Play Sports (2021).svg", "cbs": "CBS Sports (2021).svg", "voyo": "Voyo logo (2021).svg", "match": "MatchTV Logo.svg", "bbc": "BBC Sport (2022, alt).svg", "orange": "Orange logo.svg", "rai": "Rai Sport - Logo 2022.svg", "gol": "GOL PLAY.svg", "fox": "FOX Sports logo.svg"};
const brandLogo = b => HAVE.has(b) ? `ch/${b}.webp` : LOGO[b] ? file(LOGO[b], 120) : '';
const ARAB = /MENA|arryadia|shahid|\bMBC|thmanyah|\bSSC\b|abu dhabi|\bAD Sport|dubai|sharjah|al ?kass|starz|on time|\bKTV|bahrain|jordan|\bKSA\b|saudi/i;
const FIRST = [/^movistar/i, /^dazn españa|^dazn espana/i, /^ligue 1/i, /^canal\+ (foot|live|france|sport 360|premier)/i, /^bein sports france/i, /^sky sports (main|premier)|^tnt/i, /^sky sport (top|premier|bundes|calcio)/i, /^dazn (1|2|italia|deutsch|belg|france|great)/i, /^espn/i, /^sport tv/i, /^(dazn pro|play sports|premier sports|viaplay tv|ziggo)/i];
const prio = c => { const i = FIRST.findIndex(r => r.test(c)); return i < 0 ? 99 : i; };
const label = c => c.replace(/ (Connect )?MENA\b/, (_, k) => k ? ' Connect' : '').replace(/ KSA$/, '').replace(/^Thmanyah/, 'ثمانية').replace(/ UHD$/, '').trim();
const logoOf = c => { const b = BRANDS.find(([r]) => r.test(c))?.[1]; return brandLogo(b) ? `<img src="${esc(brandLogo(b))}" data-l="${esc(label(c).charAt(0))}" class="chlogo" alt="" loading="lazy">` : `<span class="chlogo no" aria-hidden="true">${esc(label(c).charAt(0))}</span>`; };
function tile(c) { return `<li class="tile">${satLink(c, `${logoOf(c)}<span><bdi>${esc(label(c))}</bdi></span>`)}</li>`; }
const frame = (t, body, k = '') => `<section class="frame ${k}"><h4>${t}</h4>${body}</section>`;
const arabTv = m => (m.tv || []).filter(c => ARAB.test(c)).sort((a, b) => /\d/.test(b) - /\d/.test(a) || /English|4K/.test(a) - /English|4K/.test(b));
function tv(m) {
  const a = arabTv(m), f = (m.tv || []).filter((c, i, l) => !ARAB.test(c) && l.findIndex(x => label(x) === label(c)) === i).sort((x, y) => prio(x) - prio(y));
  return (a.length ? frame('قنوات عربية', `<ul class="tiles chan">${a.map(tile).join('')}</ul>`, 'ar') : '')
    + (f.length ? frame(`قنوات أجنبية (${f.length})`, `<ul class="tiles chan">${f.map(tile).join('')}</ul>`) : '');
}
const score = (m, t) => `<div class="tm">${crest(t)}<span><bdi>${esc(teamName(m, t))}</bdi></span><b class="sc">${played(m) ? esc(t.score) : ''}</b></div>${goalsOf(m, t)}`;
const row = m => `<tr id="m${esc(m.id)}" class="${isLive(m) ? 'on' : ''}"><td class="lg">${league(m.slug, m.league)}</td><td class="pl">${people(m)}</td>
<td class="mt"><div class="when"><span class="${isLive(m) ? 'live' : 'hour'}">${clock(m)}</span><span>${D.format(new Date(m.date))}${m.state === 'pre' ? '' : `، ${T.format(new Date(m.date))}`}</span></div>${score(m, m.home)}${score(m, m.away)}</td><td class="ch">${tv(m)}</td></tr>`;
const ago = d => { const h = (Date.now() - new Date(d)) / 36e5; return h < 1 ? `قبل ${Math.max(1, Math.round(h * 60))} د` : h < 24 ? `قبل ${Math.round(h)} س` : DS.format(new Date(d)); };
const hot = n => n.hot && Date.now() - new Date(n.date) < 6 * 36e5;
// خبر بلا صورة (منشور يدوي مثلاً) يأخذ صورة ملعب، لا شعار الموقع
// صورة الخبر إن وُجدت، وإلا صورة حقيقية لموضوعه (ملعب، تدريب، تحكيم…) موسومة بأنها تعبيرية (scenes.js).
const pic = (n, w = 330) => n.pic?.f ? file(n.pic.f, w) : /^https:\/\//.test(n.img || '') ? n.img : scene(n, w);
const mine = n => `data-a="${esc(n.id)}"`;
const stamp = n => { const k = { official: 'رسمي', rumour: 'شائعة غير مؤكدة', expect: 'توقعات' }[n.st]; return k ? `<span class="tag st-${n.st}">${k}</span>` : ''; };
const href = n => `#/story/${encodeURIComponent(n.id)}`;
const lead = t => { const p = String(t || '').split(/\n+/)[0]; return p.length > 180 ? `${p.slice(0, 180).replace(/\s+\S*$/, '')}…` : p; };
// درجة التحقق من تقارير غرفة الأخبار (scripts/tiers.mjs)
const TIER = { official: 'رسمي ومؤكد', multi: 'مؤكد من مصادر متعددة', single: 'تقرير من مصدر واحد', unconfirmed: 'أنباء غير مؤكدة', rumour: 'إشاعة أو تكهن' };
// سؤال يفتح النقاش أسفل كل خبر
const ASK = { transfer: 'هل ترى هذا الانتقال خطوة صحيحة؟', goal: 'كيف تقيّم هذا الأداء؟', injury: 'كم ترى أثر هذا الغياب على الفريق؟', quote: 'هل توافق على هذا الرأي؟', general: 'ما رأيك في هذا الخبر؟' };
function story(n, short) {
  return `<article class="item ${hot(n) ? 'hot' : ''}"><img class="pic" ${mine(n)} src="${esc(pic(n))}" alt="" loading="lazy" referrerpolicy="no-referrer">
<h3><span class="tag">${tag(n)}</span>${stamp(n)}<a href="${href(n)}">${hot(n) ? 'عاجل: ' : ''}${esc(n.title)}</a></h3>${short ? '' : `<p>${esc(lead(n.text))}</p>`}
<div class="by">${!n.report && n.sources?.length ? `<span>المصدر: ${esc(n.sources[0].name)}</span>` : ''}<time datetime="${esc(n.date)}">${ago(n.date)}</time>${n.playerAr ? `<span class="chip">${esc(n.playerAr)}</span>` : ''}</div></article>`;
}
const slide = n => `<a class="slide news ${hot(n) ? 'hot' : ''}" href="${href(n)}"><img ${mine(n)} src="${esc(pic(n, 960))}" alt="" referrerpolicy="no-referrer"><span class="cap"><b>${hot(n) ? 'عاجل: ' : ''}${esc(n.title)}</b><small>${ago(n.date)}</small></span></a>`;
const ncard = (n, size = '') => `<a class="ncard ${size} ${hot(n) ? 'hot' : ''}" href="${href(n)}"><span class="ph"><img class="pic" ${mine(n)} src="${esc(pic(n, size ? 960 : 500))}" alt="" ${size ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" referrerpolicy="no-referrer"></span><span class="tx"><span class="tag">${hot(n) ? 'عاجل' : tag(n)}</span>${stamp(n)}<b>${esc(n.title)}</b><time datetime="${esc(n.date)}">${ago(n.date)}</time></span></a>`;
function game(m, top) {
  const a = arabTv(m)[0];
  return `<a class="slide game ${top ? 'top-game' : ''}" href="#/match/${esc(m.id)}"><span class="r"><b>${top ? 'أهم مباراة' : league(m.slug, m.league)}</b><span class="${isLive(m) ? 'live' : 'hour'}">${clock(m)}</span></span>
<span class="vs"><span>${crest(m.home)}<bdi>${esc(teamName(m, m.home))}</bdi></span><strong>${played(m) ? `<bdi dir="ltr">${esc(m.away.score)} - ${esc(m.home.score)}</bdi>` : 'ضد'}</strong><span>${crest(m.away)}<bdi>${esc(teamName(m, m.away))}</bdi></span></span>
<span class="r"><span class="faces">${m.players.slice(0, 4).map(p => face(byId(p.id) || p)).join('')}<span>${m.players.slice(0, 2).map(p => esc(p.ar || p.name)).join('، ')}${m.players.length > 2 ? ` و${m.players.length - 2} غيرهم` : ''}</span></span></span>
<span class="r foot3"><span>${top ? league(m.slug, m.league) : ''} ${dayKey(m.date) === dayKey(Date.now()) ? 'اليوم' : D.format(new Date(m.date))}</span>${a ? `<ul class="tiles">${tile(a)}</ul>` : ''}</span></a>`;
}
const carousel = (id, title, more, slides) => `<section class="car" aria-label="${title}"><div class="head"><h2>${title}</h2><div class="ctl"><a class="link" href="${more}">عرض الكل</a><button data-car="${id}" data-step="-1" aria-label="السابق"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button><button data-car="${id}" data-step="1" aria-label="التالي"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button></div></div><div class="track" id="${id}" tabindex="0">${slides.join('')}</div></section>`;
const none = t => `<p class="empty">${t}</p>`;
const WEIGHT = { 'uefa.champions': 9, 'esp.1': 7, 'eng.1': 7, 'uefa.europa': 6, 'fra.1': 5, 'ger.1': 5, 'ita.1': 5, 'fifa.world': 12, 'caf.nations': 12 };
const rank = m => (isLive(m) ? 5 : 0) + (m.national ? 15 : 0) + (m.players.some(p => natOf(p) === 'ma') ? 4 : 0) + (WEIGHT[m.slug] || 1) + Math.min(m.players.length, 4) * 2;
function featured() {
  const up = S.matches.filter(m => m.state !== 'post' && !OFF[m.status]); if (!up.length) return null;
  const k = dayKey(up[0].date);
  return up.filter(m => dayKey(m.date) === k).sort((a, b) => rank(b) - rank(a))[0];
}

// لقطة اليوم تتبدل عند العاشرة ليلاً: آخر لقطة نُشرت قبل آخر موعد
function daily() {
  const t = new Date(); t.setUTCHours(22, 0, 0, 0); if (Date.now() < +t) t.setTime(+t - DAY);
  return S.moment.find(n => new Date(n.date) <= t) || S.moment[S.moment.length - 1];
}
const media = n => /^[\w-]{11}$/.test(n.video || '') ? `<iframe class="vid" src="https://www.youtube-nocookie.com/embed/${n.video}" title="${esc(n.title)}" loading="lazy" allowfullscreen></iframe>`
  : n.img ? `<img class="shot" src="${url(n.img)}" alt="" loading="lazy" referrerpolicy="no-referrer">`
  : n.pic?.f ? `<img class="shot" src="${esc(file(n.pic.f, 960))}" alt="" loading="lazy">` : '';
const feature = n => `<article class="feature">${media(n)}<h3><a href="${href(n)}">${esc(n.title)}</a></h3><p>${esc(lead(n.text))}</p><small>${D.format(new Date(n.date))}</small></article>`;


// شعار المسابقة أو الدوري (أو أول حرف إن لم يتوفر)
const mark = (slug, n) => S.logos[slug] ? `<img src="${url(S.logos[slug])}" alt="" loading="lazy">` : `<span class="letter">${esc(n.replace(/^(دوري|الدوري|البطولة|كأس)\s+/, '').replace(/^ال/, '').charAt(0))}</span>`;
function show(sel, promise, fail) {
  promise.then(h => { const b = $(sel); if (b) b.innerHTML = h; }).catch(() => { const b = $(sel); if (b) b.innerHTML = none(fail); });
}

// مباريات الجولة: من ثلاثة أيام مضت إلى تسعة قادمة
async function fixtures(slug) {
  const ymd = t => new Date(t).toISOString().slice(0, 10).replaceAll('-', '');
  const got = await Promise.all(Array.from({ length: 13 }, (_, i) => fetch(`${API}/${slug}/scoreboard?dates=${ymd(Date.now() + (i - 3) * DAY)}`).then(r => r.json())));
  const events = [...new Map(got.flatMap(j => j.events || []).map(e => [e.id, e])).values()].sort((a, b) => a.date.localeCompare(b.date));
  const days = {}; for (const e of events) (days[dayKey(e.date)] ||= []).push({ ...card_(e), slug, tv: S.tvAll.find(x => x.id === String(e.id))?.tv });
  return Object.values(days).map(l => `<h3 class="group-title">${D.format(new Date(l[0].date))}</h3><ol class="mlist">${l.map(m => matchRow(m)).join('')}</ol>`).join('') || none('لا توجد مباريات مبرمجة في هذه الأيام.');
}
// مباريات الدوريات العربية المحفوظة في بيانات الموقع
function localFixtures(key) {
  const days = {}; for (const m of S.tvAll.filter(m => m.slug === `tsdb.${key}` || m.slug === `ko.${key}`).sort((a, b) => a.date.localeCompare(b.date))) (days[dayKey(m.date)] ||= []).push(m);
  return Object.values(days).map(l => `<h3 class="group-title">${D.format(new Date(l[0].date))}</h3>${leagueBlocks(l)}`).join('') || none('لا توجد مباريات مبرمجة في هذه الأيام.');
}
// ما أدخله المدير يحل محل رقم المصدر لنفس اللاعب
function scorersOf(key, wiki) {
  const by = new Map((wiki?.scorers || []).map(s => [norm(s.name), s]));
  for (const h of S.handScorers.filter(h => h.league === key)) by.set(norm(h.name), { ...by.get(norm(h.name)), name: h.name, team: h.team || by.get(norm(h.name))?.team || '', goals: +h.goals });
  return [...by.values()].sort((a, b) => b.goals - a.goals);
}
// هل لدينا لهذا الدوري ما يُعرض؟ (مباريات، ترتيب الموسم الحالي، هدافون)
const YEAR = (d => d.getUTCMonth() >= 6 ? d.getUTCFullYear() : d.getUTCFullYear() - 1)(new Date()), thisSeason = a => String(a?.season || '').startsWith(String(YEAR));
// الأندية: شعارها واسمها ومركزها ومبارياتها، ومحترفونا فيها
const clubsHtml = (key, rows) => rows.length ? `<ul class="clubcards">${[...rows].sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga)).map((t, i) => { const ms = S.tvAll.filter(m => [teamName(m, m.home), teamName(m, m.away)].includes(t.name) && (m.slug === `tsdb.${key}` || m.slug === LGS[key][1])), nx = ms.filter(m => m.state === 'pre').sort((a, b) => a.date.localeCompare(b.date))[0], our = [...S.players, ...S.arabs].filter(p => clubName(p) === t.name), lg = t.logo || ms.flatMap(m => [m.home, m.away]).find(x => x.logo && teamName(ms[0], x) === t.name)?.logo; return `<li>${lg ? `<img src="${url(lg)}" alt="" loading="lazy">` : `<span class="letter">${esc(t.name.replace(/^ال/, '').charAt(0))}</span>`}<b><bdi>${esc(t.name)}</bdi></b><small>${t.g ? `المجموعة ${esc(t.g)}، ` : `المركز ${i + 1}، `}${t.pts} نقطة من ${t.p} مباراة</small>${our.length ? `<small>محترفونا: ${our.slice(0, 4).map(p => `<a class="link" href="${playerHref(p)}"><bdi>${esc(p.ar || p.name)}</bdi></a>`).join('، ')}</small>` : ''}${nx ? `<a class="link" href="#/match/${esc(nx.id)}">القادمة: ${DS.format(new Date(nx.date))}</a>` : ''}</li>`; }).join('')}</ul>` : none('لم تتوفر لائحة الأندية بعد.');
function statsHtml(rows) {
  const l = rows.filter(r => r.p > 0), P = l.reduce((s, r) => s + r.p, 0) / 2, G = l.reduce((s, r) => s + r.gf, 0); if (!l.length || !P) return none('لم تُلعب مباريات كافية بعد.');
  const top = (k, dir = 1) => [...l].sort((a, b) => dir * (b[k] - a[k]))[0], box = (t, v, x = '') => `<div><dt>${t}</dt><dd>${v}</dd>${x ? `<small><bdi>${esc(x)}</bdi></small>` : ''}</div>`, a = top('gf'), d = top('ga', -1), w = top('w'), dr = top('d');
  return `<dl class="lgstats">${box('مباريات لُعبت', Math.round(P))}${box('مجموع الأهداف', G)}${box('معدل الأهداف في المباراة', (G / P).toFixed(2))}${box('أقوى هجوم', `${a.gf} هدفاً`, a.name)}${box('أقوى دفاع', `استقبل ${d.ga}`, d.name)}${box('أكثر انتصارات', w.w, w.name)}${box('أكثر تعادلات', dr.d, dr.name)}</dl>`;
}
const freshScorers = a => !!a?.scorers?.length && (!a.scorersSeason || a.scorersSeason === a.season) && thisSeason(a) && Date.now() - +new Date(a.scorersAt || 0) < 35 * DAY;
const leagueHas = k => !!LGS[k][1] || S.tvAll.some(m => m.slug === `ko.${k}`) || !!S.arabData[k]?.table?.length || S.tvAll.some(m => m.slug === `tsdb.${k}`) || S.handScorers.some(h => h.league === k);
const lmark = k => { const [n, slug] = LGS[k], b = !slug && S.arabData[k]?.badge; return b ? `<img src="${url(b)}" alt="" loading="lazy">` : mark(slug, n); };

// ---------- تصويت الجمهور ----------
const CROWDS = [['الوداد', 'ma'], ['الرجاء', 'ma'], ['الأهلي', 'eg'], ['الزمالك', 'eg'], ['الترجي', 'tn'], ['الإفريقي', 'tn'], ['مولودية الجزائر', 'dz'], ['شباب بلوزداد', 'dz'], ['الهلال', 'sa'], ['النصر', 'sa'], ['الاتحاد', 'sa'], ['القوة الجوية', 'iq'], ['الوحدات', 'jo'], ['الفيصلي', 'jo']];
// الأسبوع من الاثنين إلى الأحد، ومفتاحه تاريخ الاثنين
const weekKey = n => { const d = new Date(Date.now() + n * 7 * DAY); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10); };
let votesAt = 0;
function loadVotes(q = '') {
  if (!S.vote || (!q && Date.now() - votesAt < 6e4)) return;
  votesAt = Date.now();
  fetch(`${S.vote}${q || '?q=votes'}`).then(r => r.json()).then(v => { S.votes = v; if (location.hash.startsWith('#/fans/vote')) render(); }).catch(() => {});
}

// ---------- المباريات ----------
// كل مباريات اليوم من ESPN (يومه واليوم السابق بسبب فرق التوقيت)
const dayAt = {};
const card_ = e => {
  const c = e.competitions[0], id = e.uid?.match(/l:(\d+)/)?.[1], [slug, name] = S.slugs[id] || ['', ''];
  const side = w => { const x = c.competitors.find(x => x.homeAway === w); return { id: String(x.team.id), name: x.team.displayName, ar: teamAr(x.team.displayName), logo: x.team.logo || x.team.logos?.[0]?.href || '', score: x.score ?? '' }; };
  const who = d => d.athletesInvolved?.[0]?.displayName || '';
  return { id: String(e.id), date: e.date, slug, league: name || 'مسابقات أخرى', home: side('home'), away: side('away'), state: e.status.type.state, status: e.status.type.name, clock: e.status.displayClock, players: [], goals: [],
    details: (c.details || []).filter(d => d.scoringPlay || d.yellowCard || d.redCard).map(d => ({ team: String(d.team?.id), who: who(d), min: d.clock?.displayValue || '', kind: d.redCard ? 'red' : d.yellowCard ? 'yellow' : d.ownGoal ? 'own' : 'goal' })) };
};
async function loadDay(day, slug = 'all') {
  const key = `${slug}${day}`; if (Date.now() - (dayAt[key] || 0) < 6e4) return; dayAt[key] = Date.now();
  try {
    const ymd = t => t.toISOString().slice(0, 10).replaceAll('-', ''), d = new Date(`${day}T00:00:00Z`);
    const got = await Promise.all([new Date(+d - DAY), d].map(x => fetch(`${API}/${slug}/scoreboard?dates=${ymd(x)}&limit=900`).then(r => r.json())));
    S.dayEvents[day] = [...new Map(got.flatMap(j => j.events || []).filter(e => dayKey(e.date) === day).map(e => [e.id, card_(e)])).values()];
    if (/^#\/(match|matches|live|watch)/.test(location.hash)) render(/^#\/(live|watch)/.test(location.hash));
  } catch { S.dayEvents[day] ||= []; }
}
const ORDER = ['fifa.world', 'uefa.champions', 'tsdb.ma', 'ko.ma', 'tsdb.eg', 'ko.eg', 'eng.1', 'esp.1', 'ita.1', 'ger.1', 'fra.1', 'uefa.europa', 'caf.champions', 'afc.champions', 'ksa.1', 'tsdb.dz', 'tsdb.tn', 'tsdb.qa', 'tsdb.ae', 'tsdb.iq', 'ned.1', 'por.1', 'tur.1', 'bel.1', 'bra.1', 'arg.1', 'mex.1'];
const CLUBS_AR = {};
// مناطق «كل المباريات»، والدوريات العربية الاثنان والعشرون
const REGIONS = [['', 'الكل'], ['europe', 'أوروبا الغربية'], ['arab', 'الدوريات العربية'], ['latam', 'البرازيل والأرجنتين والمكسيك']];
const inRegion = (r, s = '') => !r || (r === 'europe' ? /^(uefa|eng|esp|ita|ger|fra|por|ned|bel|sco|sui|aut)\./ : r === 'arab' ? /^(tsdb|ksa|ko)\./ : /^(bra|arg|mex)\./).test(s);
const ARAB22 = { ma: 'المغرب', dz: 'الجزائر', tn: 'تونس', ly: 'ليبيا', eg: 'مصر', sd: 'السودان', mr: 'موريتانيا', so: 'الصومال', dj: 'جيبوتي', km: 'جزر القمر', sa: 'السعودية', ae: 'الإمارات', qa: 'قطر', kw: 'الكويت', bh: 'البحرين', om: 'عُمان', ye: 'اليمن', iq: 'العراق', sy: 'سوريا', jo: 'الأردن', lb: 'لبنان', ps: 'فلسطين' };
const NO_FIXTURES = ['ye', 'so', 'dj', 'km', 'lb', 'ps']; // لا مصدر عندنا لجدول مبارياتها
function arabNote(list) {
  const has = new Set(list.filter(m => !m.slug.startsWith('ko.')).map(m => m.slug === 'ksa.1' ? 'sa' : m.slug.replace('tsdb.', '')));
  const quiet = Object.keys(ARAB22).filter(k => !has.has(k) && !NO_FIXTURES.includes(k));
  return `${quiet.length ? `<p class="note">لا مباريات دوري في هذا اليوم لدى: ${quiet.map(k => ARAB22[k]).join('، ')}.</p>` : ''}<p class="note">لا يتوفر لنا جدول مباريات: ${NO_FIXTURES.map(k => ARAB22[k]).join('، ')}.</p>`;
}
const strength = s => { const i = ORDER.indexOf(s); return i < 0 ? ORDER.length : i; };
const EV = { goal: '<i class="ev ball"></i>', own: '<i class="ev ball"></i>', yellow: '<i class="ev yellow" title="إنذار"></i>', red: '<i class="ev red" title="طرد"></i>' };
function eventsBox(m, open) {
  if (!m.details?.length) return '';
  const col = t => `<ul>${m.details.filter(d => d.team === t.id).map(d => `<li>${EV[d.kind]}<bdi>${esc(d.who)}</bdi>${d.kind === 'own' ? ' (ضد مرماه)' : ''} <small dir="ltr">${esc(d.min)}</small></li>`).join('')}</ul>`;
  return `<details class="evs" data-id="ev-${esc(m.id)}" ${open || S.open.has(`ev-${m.id}`) ? 'open' : ''}><summary>الأهداف والإنذارات</summary><div>${col(m.home)}${col(m.away)}</div></details>`;
}
function matchRow(m, nat, full) {
  const team = t => `<span class="side">${crest(t)}<bdi>${esc(teamName(m, t))}</bdi></span>`;
  const mid = played(m) ? `<strong><bdi dir="ltr">${esc(m.away.score)} - ${esc(m.home.score)}</bdi></strong>` : `<strong>${T.format(new Date(m.date))}</strong>`;
  const ch = m.tv ? [...arabTv(m), ...m.tv.filter(c => !ARAB.test(c)).sort((x, y) => prio(x) - prio(y))] : [];
  return `<li class="${isLive(m) ? 'on' : ''}">${full ? '<div class="line">' : `<a class="line" href="#/match/${esc(m.id)}">`}${team(m.home)}<span class="mid">${mid}<small class="${isLive(m) ? 'live' : ''}">${played(m) || OFF[m.status] ? clock(m) : overdue(m) || 'لم تبدأ'}</small></span>${team(m.away)}${full ? '</div>' : '</a>'}
${!full && ch.length ? `<a class="chs" href="#/match/${esc(m.id)}">${ch.slice(0, 2).map(c => `<bdi>${logoOf(c)}${esc(label(c))}</bdi>`).join('')}<span>كل القنوات (${ch.length})</span></a>` : ''}
${!full && !arabTv(m).length && m.state !== 'post' && S.rights?.[m.slug] ? `<a class="chs" href="#/match/${esc(m.id)}">${rightsLine(m, S.rights, 1)}</a>` : ''}
${nat && m.players.length ? people(m) : ''}${eventsBox(m, full)}${!full && statsReady(m) ? `<a class="statsbtn" href="#/match/${esc(m.id)}~stats">📊 الإحصائيات</a>` : ''}</li>`;
}
// الزر يظهر للمباراة الجارية أو المنتهية التي نشر المصدر أرقامها
const statsReady = m => !!S.mstats[m.id]?.s || (isLive(m) && !/^(tsdb|ko-)/.test(m.id));
const PREVIEW = [['possessionPct', 'الاستحواذ %'], ['totalShots', 'التسديدات'], ['shotsOnTarget', 'على المرمى']];
function statsPage() {
  const list = S.tvAll.filter(m => m.state === 'post' && S.mstats[m.id]?.s).sort((a, b) => b.date.localeCompare(a.date));
  const card = m => { const x = S.mstats[m.id]; return `<li class="statcard"><p class="note">${league(m.slug, m.league)} ${DS.format(new Date(m.date))}</p><ol class="mlist">${matchRow(m, '', true)}</ol><div class="ylstats">${PREVIEW.filter(([k]) => x.s[k]).map(([k, t]) => { const [h, a] = x.s[k], p = parseFloat(h) || 0, q = parseFloat(a) || 0; return `<div><b>${esc(h)}</b><span>${t}</span><b>${esc(a)}</b><i style="--h:${p + q ? p / (p + q) * 100 : 50}%"></i></div>`; }).join('')}</div><a class="statsbtn" href="#/match/${esc(m.id)}~stats">📊 كل إحصائيات المباراة</a><p class="note">المصدر: ${esc(x.src)}</p></li>`; };
  return `<div class="page"><h1>إحصائيات المباريات</h1><p>أرقام ما بعد المباراة كما ينشرها المصدر. المباراة التي لم تُنشر أرقامها لا تظهر هنا.</p></div>${list.length ? paged(list, 12, part => `<ul class="statgrid">${part.map(card).join('')}</ul>`) : none('لم تُنشر إحصائيات لمباريات الأيام الأخيرة بعد.')}`;
}
function leagueBlocks(list, nat) {
  const by = {}; for (const m of list) (by[`${m.slug}|${m.league}`] ||= []).push(m);
  return Object.values(by).sort((a, b) => !a[0].slug - !b[0].slug || compRank(a[0].slug) - compRank(b[0].slug) || a[0].date.localeCompare(b[0].date))
    .map(l => `<section class="comp"><h3>${league(l[0].slug, l[0].league)}</h3><ol class="mlist">${l.sort((a, b) => a.date.localeCompare(b.date)).map(m => matchRow(m, nat)).join('')}</ol></section>`).join('');
}
// الكأس تأتي بعد دوري بلدها مباشرة
const compRank = s => { const tier = +(s.match(/\.(\d+)$/)?.[1] || 0); if (ORDER.includes(s)) return strength(s); const top = Math.min(strength(s.replace(/\..*/, '.1')), strength(s.replace(/^ko\./, 'tsdb.'))); return tier > 1 ? 100 + top + tier / 10 : top + .5; };
// مجموعات «كل المباريات»: القارية أولاً، ثم العربية، ثم أوروبا فأمريكا اللاتينية فأفريقيا فالباقي
const GROUPS = [['البطولات القارية والدولية', /^(fifa|uefa|caf|afc|conmebol|concacaf)\./], ['الدوريات والكؤوس العربية', /^(tsdb|ko|ksa)\./], ['أوروبا: الدوريات والكؤوس', /^(eng|esp|ita|ger|fra|por|ned|bel|tur|sco|gre|aut|sui|den|cyp|rou|rus|nor|swe)\./], ['البرازيل والأرجنتين وأمريكا', /^(bra|arg|mex|usa|col|chi|uru|per|ecu|par|bol|ven)\./], ['أفريقيا', /^(rsa|nga|gha|ken)\./], ['مسابقات أخرى', /./]];
function grouped(list) {
  const left = new Set(list);
  return GROUPS.map(([title, re]) => { const l = [...left].filter(m => re.test(m.slug) || title === 'مسابقات أخرى'); l.forEach(m => left.delete(m)); return l.length ? `<h2>${title} <small>(${l.length})</small></h2>${leagueBlocks(l)}` : ''; }).join('');
}

// ---------- الصفحات ----------
const pages = {
  ''() {
    const f = featured(), next = S.matches.filter(m => m !== f && !OFF[m.status] && (m.state !== 'post' || dayKey(m.date) === dayKey(Date.now()))).sort((a, b) => isLive(b) - isLive(a) || (a.state === 'post') - (b.state === 'post') || a.date.localeCompare(b.date)).slice(0, 12);
    const real = S.all.filter(n => !['moment', 'fans', 'wfans', 'talent', 'league'].includes(n.section)).sort((a, b) => b.date.localeCompare(a.date));
    const used = new Set(), take = (list, k) => { const l = list.filter(n => !used.has(n.id)).slice(0, k); l.forEach(n => used.add(n.id)); return l; };
    const byDate = l => [...l].sort((a, b) => b.date.localeCompare(a.date));
    const top = take(front(), 5), latest = take(real, 8), pros = take(byDate([...S.ma, ...S.pros]), 8), moves = take(real.filter(n => n.cat === 'transfer'), 6), world = take(S.world, 4), arab = take(S.arab, 4);
    const block = (title, more, label, html, cls = '') => html ? `<section class="block ${cls}"><div class="head"><h2>${title}</h2><a href="${more}">${label}</a></div>${html}</section>` : '';
    const grid = l => l.length ? `<div class="grid">${l.map(n => ncard(n)).join('')}</div>` : '';
    return `<h2 class="sr">أبرز الأخبار</h2>${top.length ? `<div class="lead">${top.map((n, i) => ncard(n, i ? '' : 'big')).join('')}</div>` : none('لا توجد أخبار منشورة بعد.')}
<div class="ad-slot" data-ad="home-top" hidden></div>
${f ? carousel('game-car', 'مباريات المحترفين العرب', '#/matches', [game(f, 1), ...next.map(m => game(m))]) : none('لا توجد مباريات مبرمجة للاعبين العرب في الأيام القادمة. تصفّح <a class="link" href="#/guide">دليل المحترفين</a>.')}
<p class="today"><a class="btn" href="#/matches/all">كل مباريات اليوم والنتائج</a></p>
${block('آخر الأخبار', '#/search', 'أرشيف الأخبار', grid(latest))}
${block('المحترفون العرب', '#/news', 'كل أخبار المحترفين', grid(pros), 'band')}
${block('Mercato', '#/transfers', 'كل الانتقالات', moves.length ? `<div class="two">${moves.map(n => story(n, true)).join('')}</div>` : '')}
${block('كرة القدم العالمية', '#/world', 'المزيد', grid(world))}
${block('الكرة العربية', '#/arab', 'المزيد', grid(arab))}
<a class="playnow" href="#/fun/shootout"><span><b>ليلة الترجيح</b>خمس ركلات تفصلك عن الفوز. العب ضد الكمبيوتر أو تحدَّ صديقك.</span><i>العب الآن</i></a>
<div class="ad-slot" data-ad="home-middle" hidden></div>
${block('الدوريات والبطولات', '#/leagues', 'كل الدوريات', `<div class="chips">${['ma', 'eg', 'sa', 'dz', 'tn', 'qa', 'ae', 'iq', 'eng', 'esp', 'ita', 'ger', 'fra'].filter(k => LGS[k]).map(k => `<a href="#/league/${k}">${esc(LGS[k][0])}</a>`).join('')}<a href="#/cups">البطولات العالمية</a></div>`)}
${block('فيديوهات وتحليلات', '#/skills', 'كل الفيديوهات', `<div class="doors">${[['#/skills', 'مهارات النجوم', 'أجمل لقطات اللاعبين العرب'], ['#/tactics', 'تكتيك', 'الخطط وطرق اللعب مشروحة'], ['#/learn', 'أكاديمية كرة القدم', 'تمارين ودروس للناشئين'], ['#/fans', 'جماهير وشغف', 'الأهازيج والتيفو والتنقلات']].map(([h, t, d]) => `<a href="${h}"><b>${t}</b><span>${d}</span></a>`).join('')}</div>`)}`;
  },
  live() {
    loadDay(dayKey(Date.now()));
    const ways = [['https://www.tod.tv', 'TOD', 'المنصة الرسمية لقنوات beIN'], ['https://snrtlive.ma', 'SNRT Live', 'القنوات المغربية، ومنها الرياضية'], ['https://thmanyah.com', 'ثمانية', 'ناقل الدوري السعودي']];
    return `${livePage(videos((S.streams || []).filter(x => !x.until || +new Date(x.until) > Date.now())))}
<div class="head block"><h2>منصات رسمية أخرى</h2><a href="#/matches/all">كل المباريات والقنوات</a></div><div class="doors">${ways.map(([h, t, d]) => `<a href="${h}" target="_blank" rel="noopener"><b>${t}</b><span>${d}</span></a>`).join('')}</div><p class="note">قد تحتاج المنصة إلى اشتراك، ويختلف توفرها حسب بلدك.</p>`;
  },
  watch: id => { loadDay(dayKey(Date.now())); return watchPage(id); },
  matches(arg) {
    if (!arg) return `<div class="page"><h1>المباريات والقنوات الناقلة لها</h1><p>اختر ما تريد متابعته.</p></div><h2>حسب المحترفين</h2><div class="flaggrid"><a href="#/matches/all"><span class="ball">⚽</span><span>كل المباريات</span></a>${NATS.filter(([cc]) => S.tvAll.some(m => hasNat(m, cc))).map(([cc, , many]) => `<a href="#/matches/n-${cc}">${flag(cc)}<span>مباريات المحترفين ${many.replace(/ون$/, 'ين')}</span></a>`).join('')}</div>`;
    if (arg !== 'all' && !/^n-/.test(arg)) return pages.match(arg);
    const nat = /^n-/.test(arg || '') ? arg.slice(2) : '', now = Date.now(), week = [-1, 0, 1, 2, 3, 4, 5, 6].map(i => now + i * DAY);
    // لكل جنسية: الأيام التي فيها مباريات فقط، ونفتح على أقرب يوم قادم
    const withGames = nat ? [...new Map(S.tvAll.filter(m => hasNat(m, nat)).sort((a, b) => a.date.localeCompare(b.date)).map(m => [dayKey(m.date), +new Date(m.date)]))] : [], today = dayKey(now);
    const next = withGames.findIndex(([, t]) => t > now - DAY / 4), from = Math.max(0, (next < 0 ? withGames.length : next) - 2), days = nat && withGames.length ? withGames.slice(from, from + 8).map(x => x[1]) : week;
    const cur = !nat || days.some(d => dayKey(d) === S.day) ? S.day : withGames[next]?.[0] || withGames.at(-1)?.[0] || S.day;
    loadDay(cur);
    const day = S.dayEvents[cur];
    const tvDay = S.tvAll.filter(m => dayKey(m.date) === cur);
    let list;
    if (nat) list = tvDay.filter(m => hasNat(m, nat)).map(m => ({ ...m, ...day?.find(d => d.id === m.id), players: m.players.filter(p => natOf(p) === nat), tv: m.tv }));
    else {
      const seen = new Set();
      list = (day || []).map(d => { seen.add(d.id); const m = tvDay.find(x => x.id === d.id); return { ...d, tv: m?.tv }; }).concat(tvDay.filter(m => !seen.has(m.id)));
    }
    return `<div class="page"><h1>${nat ? `مباريات المحترفين ${esc(NAT[nat]?.many || '').replace(/ون$/, 'ين')}` : 'كل المباريات'}</h1></div>
<div class="tabs">${days.map(d => { const k = dayKey(d); return `<button data-day="${k}" aria-pressed="${k === cur}">${{ [dayKey(now - DAY)]: 'أمس', [today]: 'اليوم', [dayKey(now + DAY)]: 'غداً' }[k] || W.format(d)}<small>${DS.format(d)}</small></button>`; }).join('')}</div>
${nat ? '' : `<div class="tabs regions">${REGIONS.map(([k, t]) => `<button data-region="${k}" aria-pressed="${k === S.region}">${t}</button>`).join('')}</div>`}
${(list = nat ? list : list.filter(m => inRegion(S.region, m.slug))).length ? (nat ? leagueBlocks(list, nat) : grouped(list)) : !day && !nat ? '<p class="empty">جارٍ التحميل…</p>' : none('لا توجد مباريات في هذا اليوم.')}${!nat && S.region === 'arab' && day ? arabNote(list) : ''}`;
  },
  stats: () => statsPage(),
  community: a => communityPage(a),
  sat: a => satPage(a),
  data: a => hubPage(a),
  predictions: a => predictionsPage(a),
  account: () => accountPage(),
  member: a => memberPage(a),
  match(arg) {
    const [id, want] = arg.split('~');
    const m = S.tvAll.find(m => m.id === id) || Object.values(S.dayEvents).flat().find(m => m.id === id);
    if (!m) return none('هذه المباراة غير متوفرة. <a class="link" href="#/matches">كل المباريات</a>');
    const ev = Object.values(S.dayEvents).flat().find(x => x.id === id);
    loadDay(dayKey(m.date));
    return `<div class="matchpage"><div class="when">${league(m.slug, m.league)}<span>${D.format(new Date(m.date))}</span></div><ol class="mlist">${matchRow({ ...m, details: ev?.details }, '', true)}</ol>${watchLink(m.id)}${m.venue ? `<p class="note">الملعب: <bdi>${esc(m.venue)}</bdi></p>` : ''}${matchTabs({ ...m, slug: m.slug || ev?.slug || '' }, want)}</div>`;
  },
  photos: a => photosPage(a, { ...ctx(), file, D, paged, redraw: () => { if (/^#\/photos/.test(location.hash)) render(); } }),
  player: id => playerPage(id, { photos: id => photoStrip(id, { ...ctx(), file, D, redraw: () => { if (location.hash.startsWith('#/player')) render(); } }), ...ctx(), byId, natOf, face, file, clubName, land, D, T, matchRow, ncard, POS, commentsBox }),
  guide(arg) {
    const all_ = [...S.players, ...S.arabs];
    if (!arg) return `<div class="page"><h1>دليل المحترفين العرب</h1><p>${all_.length} لاعباً من ${NATS.filter(([c]) => prosOf(c).length).length} بلداً يلعبون خارج بلدانهم. ابحث بالاسم أو النادي، أو اختر الجنسية.</p></div>
<input class="find pfind" type="search" placeholder="اسم لاعب أو نادٍ" aria-label="بحث في الدليل" value="${esc(S.pq || '')}"><div id="pfound">${findPros()}</div>
<div class="flaggrid">${NATS.filter(([c]) => prosOf(c).length).map(([c, l]) => `<a href="#/guide/n-${c}">${flag(c)}<span>${l} (${prosOf(c).length})</span></a>`).join('')}</div><p class="note">المصادر: قوائم الأندية في ESPN، وقوائم المنتخبات الوطنية في ويكيبيديا، ومجموعة بيانات Transfermarkt المفتوحة. آخر تحديث: <bdi>${esc(String(S.prosAt || S.updated || '').slice(0, 10))}</bdi></p>`;
    const sel = /^n-/.test(arg) ? arg.slice(2) : '', cc = sel ? '' : arg;
    const head = `<div class="page"><h1>${sel ? `دليل المحترفين ${esc(NAT[sel]?.many || '').replace(/ون$/, 'ين')}` : 'دليل المحترفين'}</h1></div>`;
    if (sel && sel !== 'ma') { const l = prosOf(sel); return `${head}<p>${l.length} لاعباً. اضغط على اللاعب لفتح ملفه.</p>${l.length > 40 ? byLeague(l) : `<ul class="squad">${[...l].sort((a, b) => !!b.photo - !!a.photo || (b.apps || 0) - (a.apps || 0) || (b.caps || 0) - (a.caps || 0)).map(card).join('')}</ul>`}`; }
    const count = c => S.players.filter(p => p.cc === c).length;
    if (cc) return country(cc);
    const known = new Set(S.countries.map(c => c.cc));
    const all = [...S.countries, ...[...new Set(S.players.map(p => p.cc))].filter(c => !known.has(c)).map(c => ({ cc: c, cont: 'other', leagues: [] }))];
    const list = all.filter(c => c.cont === S.cont).sort((a, b) => count(b.cc) - count(a.cc));
    return `${head}${byLeague(S.players)}<h2>حسب القارة والدولة</h2>
<input class="find" type="search" placeholder="ابحث عن لاعب أو فريق أو دولة" aria-label="بحث في الدليل" value="${esc(S.q || '')}"><div id="found">${found(all)}</div>
<div class="tabs">${Object.entries(CONT).filter(([k]) => all.some(c => c.cont === k)).map(([k, v]) => `<button data-cont="${k}" aria-pressed="${k === S.cont}">${v}</button>`).join('')}</div>
<div class="lands">${list.map(c => landLink(c.cc, count(c.cc))).join('') || none('لم يُحمَّل الدليل بعد.')}</div>${scorers()}`;
  },
  news(arg) {
    const all = [...S.ma, ...S.pros].sort((a, b) => b.date.localeCompare(a.date)), of = n => n.nat || (n.section === 'ma' ? 'ma' : '');
    if (!arg) return `<div class="page"><h1>أخبار المحترفين</h1><p>اختر من القائمة.</p></div>
<details class="drop"><summary>اللاعبون العرب</summary><a href="#/news/arab">كل الجنسيات العربية</a>${NATS.slice(0, 4).map(([c, , many]) => `<a href="#/news/n-${c}">${flag(c)} المحترفون ${many}</a>`).join('')}</details>
<details class="drop"><summary>اللاعبون العالميون</summary><a href="#/news/world">آخر أخبار النجوم</a><a href="#/transfers/world~rumours">شائعات الانتقالات</a></details>`;
    if (arg === 'arab') return `<div class="page"><h1>المحترفون العرب</h1></div><div class="flaggrid">${NATS.filter(([c]) => prosOf(c).length || all.some(n => of(n) === c)).map(([c, , many]) => `<a href="#/news/n-${c}">${flag(c)}<span>${many}</span></a>`).join('')}</div>`;
    if (arg === 'world') return `<div class="page"><h1>أخبار اللاعبين العالميين</h1></div>${feed(S.world)}`;
    const who = /^n-/.test(arg) ? arg.slice(2) : 'ma';
    const mine = all.filter(n => of(n) === who), kinds = { all: 'الكل', transfer: 'انتقالات', goal: 'أهداف', general: 'أخبار عامة' };
    const cat = kinds[S.cat] ? S.cat : 'all', list = mine.filter(n => cat === 'all' || (cat === 'general' ? !['transfer', 'goal'].includes(n.cat) : n.cat === cat));
    // عند قلة الأخبار نعرض أبرز لاعبي الجنسية بأرقامهم
    const stars = [...prosOf(who)].sort((a, b) => ((b.goals || 0) + (b.assists || 0)) - ((a.goals || 0) + (a.assists || 0)) || (b.apps || 0) - (a.apps || 0)).slice(0, 8);
    return `<div class="page"><h1>أخبار المحترفين ${esc(NAT[who]?.many || '').replace(/ون$/, 'ين')}</h1></div>
<div class="tabs even">${Object.entries(kinds).map(([k, v]) => `<button data-cat="${k}" aria-pressed="${k === cat}">${v}</button>`).join('')}</div>${list.length || !stars.length ? feed(list) : ''}
${list.length < 5 && stars.length ? `<h2>أبرز المحترفين ${esc(NAT[who]?.many || '').replace(/ون$/, 'ين')} هذا الموسم</h2><ul class="squad">${stars.map(card).join('')}</ul>` : ''}`;
  },
  credits: () => `<div class="page"><h1>المصادر</h1><p>النتائج والترتيب: ESPN وكووورة. الهدافون: كووورة والموقعان الرسميان لدوري نجوم قطر ورابطة المحترفين الإماراتية. قوائم المنتخبات ومحترفوها: ويكيبيديا (CC BY-SA) ومجموعة بيانات Transfermarkt المفتوحة. ترتيب الدوريات العربية: المواقع الرسمية، أو محسوب من نتائج TheSportsDB، أو ويكيبيديا (CC BY-SA). مباريات الدوريات العربية: TheSportsDB. أخبار الصحافة: العنوان ومقتطف قصير مع ذكر المصدر. شعارات الدوريات: TheSportsDB.</p><p>صور اللاعبين من Wikimedia Commons برخص حرة. الصور معروضة مقصوصة.</p></div><h2>صور الواجهة</h2><ul class="cred">${HERO.filter(h => h[0]).map(([, n, f, by, lic]) => `<li>${n}: ${esc(by)}، ${lic}</li>`).join('')}</ul><h2>الصور التعبيرية</h2><ul class="cred">${Object.values(SCENES).flat().map(x => `<li><a class="link" href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(x[1].replace(/ /g, '_'))}" target="_blank" rel="noopener"><bdi>${esc(x[1])}</bdi></a> ${esc(x[2])}، ${esc(x[3])}</li>`).join('')}</ul><h2>صور اللاعبين والأخبار</h2><ul class="cred">${[...new Set([...S.players.map(p => p.photo), ...S.all.map(n => n.pic?.f)].filter(Boolean))].map(f => `<li><a class="link" href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(f.replace(/ /g, '_'))}" target="_blank" rel="noopener"><bdi>${esc(f)}</bdi></a></li>`).join('')}</ul>`,
  story(id) {
    const n = S.all.find(n => String(n.id) === id); if (!n) return none('هذا الخبر غير موجود. <a class="link" href="#/">العودة إلى الرئيسية</a>');
    const cms = n.cms ? cmsBody(S.vote, n.cms, () => { if (location.hash.startsWith('#/story')) render(); }) : null;
    const r = related(n, S.all), more = (title, l) => l.length ? `<section class="block"><div class="head"><h2>${title}</h2></div><div class="grid">${l.map(x => ncard(x)).join('')}</div></section>` : '';
    // من في الصورة وسنتها ومصورها، ورابط الرخصة كما تشترط رخص المشاع الإبداعي
    const credit = p => `<figcaption>${[p.who && `<bdi>${esc(p.who)}</bdi>${p.y ? `، ${p.y}` : ''}`, p.place && 'صورة للملعب من الأرشيف', kindName(p.k), p.by && `تصوير <bdi>${esc(p.by)}</bdi>`].filter(Boolean).map(t => `${t}. `).join('')}<a class="link" href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(p.f.replace(/ /g, '_'))}" target="_blank" rel="noopener">${p.lic ? `ويكيميديا كومنز، رخصة <bdi>${esc(p.lic)}</bdi>` : 'ويكيميديا كومنز (المؤلف والرخصة)'}</a>${p.q ? ` <a class="link" href="#/photos/${p.q}">صور أخرى له</a>` : ''}</figcaption>`;
    return `<article class="story"><span class="tag">${tag(n)}</span>${stamp(n)}${TIER[n.tier] ? `<span class="tier t-${n.tier}">${TIER[n.tier]}</span>` : ''}<h1>${esc(n.title)}</h1><div class="by"><time datetime="${esc(n.date)}">${D.format(new Date(n.date))}، ${T.format(new Date(n.date))}</time>${!n.report && n.sources?.length ? `<span>المصدر: ${esc(n.sources[0].name)}</span>` : ''}${n.playerAr ? `<span class="chip">${esc(n.playerAr)}</span>` : ''}</div>
${shareBar(n)}${storyLike(n.id)}
${cms?.noCover ? '' : cms?.cover ? `<figure><img src="${url(cms.cover)}" alt="${esc(cms.caption || n.title)}" referrerpolicy="no-referrer">${cms.caption || cms.credit ? `<figcaption>${esc([cms.caption, cms.credit].filter(Boolean).join('. '))}</figcaption>` : ''}</figure>` : /^[\w-]{11}$/.test(n.video || '') ? media(n) : n.img ? `<figure><img src="${url(n.img)}" alt="${esc(n.title)}" referrerpolicy="no-referrer"></figure>` : n.pic?.f ? `<figure><img class="pic" ${mine(n)} src="${esc(file(n.pic.f, 960))}" alt="${esc(n.pic.who || n.title)}" referrerpolicy="no-referrer">${credit(n.pic)}</figure>` : `<figure><img class="pic" src="${esc(scene(n, 960))}" alt=""><figcaption>${sceneCredit(n)}</figcaption></figure>`}
${cms ? `${cms.body}${/^https:\/\//.test(cms.sourceUrl || '') ? `<p class="note"><a class="link" href="${esc(cms.sourceUrl)}" target="_blank" rel="noopener nofollow">رابط المصدر الأصلي</a></p>` : ''}` : paragraphs(n.text)}
${!n.cms && n.ctx?.length ? `<section class="ctx"><h2>خلفية الخبر وأرقامه</h2>${n.ctx.map(p => `<p>${esc(p)}</p>`).join('')}<p class="note">أرقام يوم ${D.format(new Date(n.ctxAt || n.date))}، من بيانات الموقع.</p></section>` : ''}
<div class="ad-slot" data-ad="story-end" hidden></div>
</article>
<p class="askme">${ASK[n.cat] || ASK.general} <span>اكتب رأيك في التعليقات.</span></p>${more(r.name ? `المزيد عن ${esc(r.name)}` : '', r.same)}${more('أخبار ذات صلة', r.near)}${commentsBox(`story:${n.id}`)}`;
  },
  search() {
    return `<div class="page"><h1>البحث وأرشيف الأخبار</h1></div><input class="find nfind" type="search" placeholder="ابحث عن لاعب أو نادٍ أو دولة" aria-label="بحث في الأخبار" value="${esc(S.nq || '')}"><div id="results">${results()}</div>`;
  },
  cups(slug) {
    const cur = CUPLIST.find(c => c[0] === slug && !c[2].domestic);
    if (!cur) {
      const tab = COMPS.find(c => c[0] === slug);
      if (tab) return `<div class="page"><h1>${tab[1]} بطولات ${tab[2]}</h1></div><div class="logos">${tab[3].map(([s, n]) => `<a href="#/cups/${s}">${mark(s, n)}<b>${esc(n)}</b></a>`).join('')}</div>`;
      return `<div class="page"><h1>البطولات والمسابقات العالمية</h1><p>اضغط على قارة في الخريطة.</p></div>${worldMap()}
<div class="chips">${COMPS.map(c => `<a href="#/cups/${c[0]}">${c[1]} ${c[2]}</a>`).join('')}</div>`;
    }
    const id = cur[0];
    show(`#cs[data-cup="${id}"]`, espnScorers(id).then(l => scorersHtml(l, teamAr)), 'لم تتوفر لائحة الهدافين بعد.');
    show(`#cup[data-cup="${id}"]`, loadCup(id).then(d => cupHtml(id, d, S.open)), 'تعذر جلب بيانات هذه المسابقة. أعد المحاولة بعد قليل.');
    return `<h2>${league(id, cur[1])}</h2><div id="cup" data-cup="${id}"><p class="empty">جارٍ التحميل…</p></div><h2>الهدافون</h2><div id="cs" data-cup="${id}"><p class="empty">جارٍ التحميل…</p></div>`;
  },
  leagues(arg) {
    const areas = [['arab', 'الدوريات العربية'], ['europe', 'أوروبا'], ['world', 'باقي العالم']];
    if (!arg) return `<div class="page"><h1>الدوريات</h1><p>اختر المنطقة ثم اضغط على الدولة.</p></div>${tiles([['#/leagues/arab', '🕌', 'الدوريات العربية', '22 دولة'], ['#/leagues/europe', '🇪🇺', 'دوريات أوروبا'], ['#/leagues/world', '🌎', 'باقي العالم']])}`;
    const cur = areas.find(a => a[0] === arg) || areas[0];
    const keys = cur[0] === 'arab' ? NATS.map(n => n[0]) : cur[0] === 'europe' ? ['eng', 'esp', 'ita', 'ger', 'fra', 'por', 'ned', 'bel', 'tur', 'sco', 'aut', 'gre', 'sui', 'den'] : ['bra', 'arg', 'usa', 'mex', 'jpn', 'chn', 'rsa'];
    return `<div class="page"><h1>${cur[1]}</h1></div>${cur[0] === 'world' ? '' : countryMap(cur[0])}
<div class="logos mini">${keys.filter(k => LGS[k] && leagueHas(k)).map(k => `<a href="#/league/${k}">${lmark(k)}<b>${esc(LGS[k][0])}</b>${LGS[k][1] || S.tvAll.some(m => m.slug === `tsdb.${k}` || m.slug === `ko.${k}`) ? '<small>المباريات والقنوات</small>' : ''}</a>`).join('')}</div>`;
  },
  league(arg) {
    const [key, want = 'fixtures'] = String(arg || '').split('~'), l = LGS[key];
    if (!l) return pages.leagues('');
    const [title, slug, cup] = l, wiki = S.arabData[key];
    // نعرض فقط ما نملك له بيانات هذا الموسم
    const list_ = scorersOf(key, freshScorers(wiki) ? wiki : null), assists = freshScorers(wiki) ? wiki?.assists || [] : [], local = S.tvAll.some(m => m.slug === `tsdb.${key}` || m.slug === `ko.${key}`);
    const tabs = [['fixtures', 'المباريات والقنوات', slug || local], ['table', 'الترتيب', slug || wiki?.table], ['scorers', 'الهدافون', slug || list_.length], ['assists', 'صناع الأهداف', slug || assists.length], ['stats', 'إحصائيات', slug || wiki?.table], ['teams', 'الأندية', slug || wiki?.table], ['cup', 'الكأس', cup]].filter(t => t[2]);
    const sec = tabs.some(t => t[0] === want) ? want : tabs[0]?.[0] || '';
    const boxId = `#lg[data-k="${key}${sec}"]`, day_ = d => d ? D.format(new Date(d)) : '';
    const source = (s, d) => `<p class="note">المصدر: ${esc(s)}. آخر تحديث للأرقام: ${day_(d)}.</p>`;
    let body = '<p class="empty">جارٍ التحميل…</p>';
    if (!sec) body = none('لا توجد لهذا الدوري أرقام موثوقة ومحدثة في مصادرنا حالياً، فلا نعرض بيانات قديمة أو تقديرية. تابع أخباره من الزر أسفله.');
    else if (sec === 'cup') show(boxId, loadCup(cup[0]).then(d => cupHtml(cup[0], d, S.open)), 'تعذر جلب بيانات الكأس.');
    else if (sec === 'fixtures') { if (slug) show(boxId, fixtures(slug), 'تعذر جلب مباريات هذا الدوري.'); else body = localFixtures(key); }
    else if (slug) {
      if (sec === 'scorers') show(boxId, espnScorers(slug).then(l => scorersHtml(l, teamAr) + source('ESPN', Date.now())), 'لم تتوفر لائحة الهدافين.');
      else if (sec === 'assists') show(boxId, espnScorers(slug, 'assistsLeaders').then(l => scorersHtml(l, teamAr, 'التمريرات الحاسمة') + source('ESPN', Date.now())), 'لم تتوفر لائحة صناع الأهداف.');
      else show(boxId, loadCup(slug).then(d => {
        const rows = (d.table.children || []).flatMap(g => g.standings.entries.map(e => { const v = k => e.stats.find(s => s.name === k)?.value ?? 0; return { name: teamAr(e.team.displayName), logo: e.team.logos?.[0]?.href, p: v('gamesPlayed'), w: v('wins'), d: v('ties'), l: v('losses'), gf: v('pointsFor'), ga: v('pointsAgainst'), pts: v('points') }; }));
        return sec === 'teams' ? clubsHtml(key, rows) : sec === 'stats' ? statsHtml(rows) + source('محسوبة من ترتيب ESPN', Date.now()) : cupHtml(slug, d, S.open);
      }), 'تعذر جلب ترتيب هذا الدوري.');
    } else if (sec === 'scorers') body = `${scorersHtml(list_)}${S.handScorers.some(x => x.league === key) ? '<p class="note">يتضمن تحديثاً يدوياً من إدارة الموقع.</p>' : ''}${wiki && freshScorers(wiki) ? source(wiki.scorersSource || 'ويكيبيديا', wiki.scorersAt || wiki.at) : ''}`;
    else if (sec === 'assists') body = scorersHtml(assists, undefined, 'التمريرات الحاسمة') + source(wiki.scorersSource, wiki.scorersAt);
    else {
      const rows = wiki.table.map(t => ({ ...t, name: t.ar || t.name }));
      body = sec === 'teams' ? clubsHtml(key, rows) : sec === 'stats' ? statsHtml(rows) + source(wiki.source || 'ويكيبيديا', wiki.asOf || wiki.at) : `${thisSeason(wiki) ? '' : `<p class="note warn">هذا ترتيب موسم <bdi>${esc(wiki.season)}</bdi>، وهو آخر موسم متوفر في مصادرنا. لا ننشر ترتيباً للموسم الحالي قبل أن يتأكد.</p>`}${wikiTable(wiki)}${wiki.checked ? `<p class="note">طابقنا هذا الترتيب مع ${esc(wiki.checked)}.</p>` : ''}`;
    }
    const lr = S.rights?.[slug || `tsdb.${key}`], lrBox = lr ? rightsLine({ slug: slug || `tsdb.${key}` }, S.rights) : '';
    const land = NAT[key] ? `#/arab/c-${key}~league` : ['eng', 'esp', 'ita', 'ger', 'fra', 'ned', 'bel', 'por', 'tur'].includes(key) ? `#/world/c-${key}~league` : '';
    return `<div class="pair"><a href="#/league/${key}~table" ${sec === 'cup' ? '' : 'aria-current="true"'}>${lmark(key)}<b>${esc(title)}</b></a>${cup ? `<a href="#/league/${key}~cup" ${sec === 'cup' ? 'aria-current="true"' : ''}>${mark(cup[0], cup[1])}<b>${esc(cup[1])}</b></a>` : ''}</div>
<div class="tabs lgtabs">${tabs.map(([k, v]) => `<a href="#/league/${key}${k === 'fixtures' ? '' : `~${k}`}" ${k === sec ? 'aria-current="true"' : ''}>${v}</a>`).join('')}</div><div id="lg" data-k="${key}${sec}">${body}</div>${sec === 'fixtures' ? lrBox : ''}${land ? `<p class="row"><a class="btn ghost" href="${land}">أخبار هذا الدوري</a></p>` : ''}`;
  },
  market(arg) {
    if (!arg) return `<div class="page"><h1>📈 بورصة اللاعبين</h1><p>اختر الدولة.</p></div><div class="flaggrid">${NATS.filter(([c]) => (S.market?.players || []).some(p => (p.cc || 'ma') === c)).map(([c, l]) => `<a href="#/market/${c}">${flag(c)}<span>${l}</span></a>`).join('')}</div>`;
    const m = S.market, [tab, pick] = String(arg || '').split('~');
    const money = v => v >= 1e6 ? `${+(v / 1e6).toFixed(1)} م €` : `${Math.round(v / 1e3)} ألف €`;
    const newer = sourcedValues();
    // قيمة أحدث مسجلة بمصدرها تحل محل تقدير المجموعة
    const all = (m?.players || []).map(p => { const x = newer.get(p.name); return x && x.date > (p.date || '') ? { cc: 'ma', ...p, prev: p.value, value: x.amount, date: x.date, source: x.source } : { cc: 'ma', ...p }; }).sort((a, b) => b.value - a.value);
    const month = d => /^\d{4}-\d\d/.test(d || '') ? `${d.slice(5, 7)}/${d.slice(0, 4)}` : 'بلا تاريخ';
    const nats = NATS.map(n => n[0]).filter(c => all.some(p => p.cc === c));
    const cc = NAT[pick] ? pick : NAT[tab] ? tab : 'ma';
    const list = all.filter(p => p.cc === cc);
    const row = (p, i) => { const known = S.players.find(x => norm(x.name) === norm(p.name)), d = p.prev ? p.value - p.prev : 0; return `<li><span class="n">${i + 1}</span>${face({ name: p.name, ar: known?.ar || p.ar, photo: known?.photo || p.photo })}<span class="who"><b><bdi>${esc(known?.ar || p.ar || p.name)}</bdi></b><small><bdi>${esc(teamAr(p.team))}</bdi></small><small>${p.manual ? 'رقم يدوي' : 'تقدير'} <bdi dir="ltr">${month(p.date)}</bdi>${p.source ? `، <a class="link" href="${esc(p.source)}" target="_blank" rel="noopener nofollow">المصدر</a>` : ''}</small></span><span class="end"><strong>${money(p.value)}</strong>${d > 0 ? `<i class="up">▲ ${money(d)}</i>` : d < 0 ? `<i class="down">▼ ${money(-d)}</i>` : '<i>=</i>'}</span></li>`; };
    return `<div class="page"><h1>${flag(cc)} بورصة اللاعبين ${esc(NAT[cc].many).replace(/ون$/, 'ين')}</h1></div><p class="satstamp">القيم تقديرات Transfermarkt وليست أسعار انتقال. أغلبها من مجموعة transfermarkt-datasets المفتوحة التي توقفت عند <bdi dir="ltr">${month(m?.latest)}</bdi>، فقد تكون القيمة الحالية مختلفة. ما له رابط «المصدر» منقول عن تقرير منشور أحدث.</p>${list.length ? paged(list, 25, (part, from) => `<ol class="rows">${part.map((p, i) => row(p, from + i)).join('')}</ol>`) : none('لا توجد قيم سوقية مجمعة لهذه الجنسية بعد.')}`;
  },
  fifa(tab) {
    const scopes = [['all', 'العالم'], ['arab', 'المنتخبات العربية'], ['caf', 'أفريقيا'], ['afc', 'آسيا'], ['uefa', 'أوروبا'], ['conmebol', 'أمريكا الجنوبية'], ['concacaf', 'أمريكا الشمالية'], ['ofc', 'أوقيانوسيا']];
    const cur = scopes.some(x => x[0] === tab) ? tab : 'all';
    loadFifa().then(l => { const box = $(`#fifa[data-f="${cur}"]`); if (box) box.innerHTML = fifaHtml(l, cur); })
      .catch(() => { const box = $(`#fifa[data-f="${cur}"]`); if (box) box.innerHTML = none('تعذر جلب ترتيب الفيفا. أعد تحميل الصفحة بعد قليل.'); });
    return `<div class="page"><h1>ترتيب الفيفا للمنتخبات</h1><p>الترتيب المباشر للرجال كما ينشره الاتحاد الدولي (فيفا).</p></div>
<div class="tabs flags">${scopes.map(([k, v]) => `<a href="#/fifa/${k}" ${k === cur ? 'aria-current="true"' : ''}>${v}</a>`).join('')}</div>
<div id="fifa" data-f="${cur}"><p class="empty">جارٍ التحميل…</p></div>`;
  },
  moment() {
    const now = daily(); const past = S.moment.filter(n => n !== now);
    return `<div class="page"><h1>لقطة اليوم</h1></div>${now ? feature(now) : none('لم تُنشر أي لقطة بعد.')}${past.length ? `<h2>لقطات سابقة</h2><div class="shelf">${past.map(feature).join('')}</div>` : ''}`;
  },
  fans: a => fansPage(a, ctx()),
  stadiums: a => stadiumsPage(a, { ...ctx(), world: S.map?.world }),
  skills: a => skillsPage(a, ctx()),
  transfers: a => transfersPage(a, ctx()),
  passion: () => fansPage('', ctx()),
  fun: a => funPage(a, ctx()),
  learn: a => learnPage(a, ctx()),
  tactics: a => tacticsPage(a, ctx()),
  contact: () => `<div class="page"><h1>اتصل بنا</h1><p>اقتراح أو تصحيح أو سؤال: اكتب لنا.</p></div>
<form class="draft contact"><label>الاسم<input type="text" name="name" required maxlength="80"></label><label>بريدك أو هاتفك (للرد)<input type="text" name="reply" maxlength="120" dir="ltr"></label><label>الرسالة<textarea name="message" required maxlength="3000"></textarea></label><div class="row"><button class="go" ${S.vote ? '' : 'disabled'}>إرسال</button></div></form>
<p id="sent" role="status" class="note">${S.vote ? '' : 'نموذج المراسلة سيُفتح قريباً.'}</p>`,
  reports: () => `<div class="page"><h1>تقارير ومقالات</h1></div>${feed(S.reports)}`,
  talents(arg) {
    if (/^p-/.test(arg || '')) return talentPage(arg.slice(2));
    const all = [...S.talents, ...S.talentPosts];
    // المواهب: لاعبو الفئات السنية، ومحترفونا الذين لم يتجاوزوا 21 سنة
    const rising = c => prosOf(c).filter(p => p.age && p.age <= 21).sort((a, b) => !!b.photo - !!a.photo || (b.apps || 0) - (a.apps || 0) || a.age - b.age), size = c => all.filter(p => p.cc === c).length + rising(c).length;
    if (!NAT[arg]) { const best = NATS.flatMap(([c]) => rising(c)).filter(p => p.photo).sort((a, b) => (b.apps || 0) + 3 * ((b.goals || 0) + (b.assists || 0)) - (a.apps || 0) - 3 * ((a.goals || 0) + (a.assists || 0))).slice(0, 8);
      return `<div class="page"><h1>المواهب الصاعدة</h1><p>محترفون عرب عمرهم 21 سنة أو أقل، ولاعبو الفئات السنية. اختر الدولة أو افتح ملف اللاعب.</p></div><div class="flaggrid">${NATS.filter(([c]) => size(c)).map(([c, l]) => `<a href="#/talents/${c}">${flag(c)}<span>${l} (${size(c)})</span></a>`).join('')}</div>${best.length ? `<h2>الأكثر حضوراً هذا الموسم</h2><ul class="squad">${best.map(card).join('')}</ul>` : ''}${talentForm('ma')}`; }
    const cc = arg;
    const list = all.filter(p => p.cc === cc).sort((a, b) => !!b.photo - !!a.photo || ((b.goals || 0) + (b.assists || 0)) - ((a.goals || 0) + (a.assists || 0)) || (b.apps || 0) - (a.apps || 0) || (a.age || 99) - (b.age || 99));
    return `<div class="page"><h1>${flag(cc)} مواهب ${esc(NAT[cc].land)}</h1><p>اضغط على اللاعب لقراءة ملفه.</p></div>
${rising(cc).length ? `<h2>محترفون حتى 21 سنة</h2><ul class="squad">${rising(cc).map(card).join('')}</ul>` : ''}${list.length ? '<h2>الفئات السنية، 17 سنة أو أقل</h2>' : ''}${list.length ? paged(list, 24, part => `<div class="scouts">${part.map(talentCard).join('')}</div>`) : rising(cc).length ? '' : none('لا توجد مواهب مسجلة لهذا البلد بعد.')}${talentForm(cc)}`;
  },
  arab: a => regionPage('arab', a, ctx()),
  world: a => regionPage('world', a, ctx()),
  lnews: () => `<div class="page"><h1>أخبار الدوريات والمنتخبات</h1></div>${tiles([['#/world', '🌐', 'أخبار الكرة العالمية'], ['#/arab', '🕌', 'أخبار الكرة العربية']])}`,
};
// قوائم البطولة (النادي والمركز) مع إحصائيات ESPN لنفس اللاعب
// رقم values.json لا يُعرض إلا بمصدر. ورقم لوحة الإدارة القديمة يُعرض موسوماً بأنه يدوي
function handValue(p, h) {
  if (typeof h === 'number') return h > 0 ? { ...p, value: h, prev: h === p.value ? p.prev : p.value, date: '', source: '', manual: true } : p;
  if (!h?.source || !(h.value > 0)) return p;
  return { ...p, value: h.value, prev: h.value === p.value ? p.prev : p.value, date: h.date, source: h.source };
}
function mergeTalents(squads, stats, hand) {
  const key = p => `${p.cc}|${norm(p.name).split(' ').sort().join(' ')}`, by = new Map(squads.map(p => [key(p), { ...p }]));
  for (const p of stats) { const m = by.get(key(p)); if (m) Object.assign(m, { apps: p.apps, goals: p.goals, assists: p.assists }); else by.set(key(p), p); }
  return [...by.values(), ...hand];
}
const talentKey = p => p.id || norm(p.name).replace(/ /g, '-');
const shirt = p => p.photo ? `<img class="ava" src="${esc(file(p.photo, 300))}" alt="" loading="lazy">` : `<span class="ava no" aria-hidden="true">${p.num || esc((p.ar || p.name).trim()[0])}</span>`;
const talentCard = p => `<a class="scout" href="#/talents/p-${encodeURIComponent(talentKey(p))}">${shirt(p)}<b><bdi>${esc(p.ar || p.name)}</bdi></b><small>${[POS[p.pos], p.age && `${p.age} سنة`].filter(Boolean).join('، ')}</small>${p.club ? `<small><bdi>${esc(p.club)}</bdi></small>` : ''}</a>`;
function talentPage(id) {
  const p = [...S.talents, ...S.talentPosts].find(p => talentKey(p) === decodeURIComponent(id));
  if (!p) return none('هذا الملف غير متوفر. <a class="link" href="#/talents">كل المواهب</a>');
  const name = esc(p.ar || p.name), land = esc(NAT[p.cc]?.land || ''), pos = POS[p.pos];
  const lines = [`<bdi>${name}</bdi> لاعب من ${land}${p.age ? ` عمره ${p.age} سنة` : ''}${pos ? `، ومركزه ${pos}` : ''}${p.club ? `، ويلعب ضمن صفوف <bdi>${esc(p.club)}</bdi>` : ''}.`,
    p.tournament ? `ورد اسمه في قائمة منتخب ${land} المشاركة في ${/AFC/.test(p.tournament) ? 'كأس آسيا' : /Africa Cup/.test(p.tournament) ? 'كأس أمم أفريقيا' : 'كأس العالم'} لأقل من 17 سنة 2026${p.num ? ` بالقميص رقم ${p.num}` : ''}.` : '',
    p.apps != null ? `خاض في البطولة ${p.apps} من المباريات وسجل ${p.goals ?? 0} من الأهداف وقدم ${p.assists ?? 0} من التمريرات الحاسمة.` : '',
    `تابعوا <bdi>${name}</bdi> في المواسم القادمة: هذه سن تتشكل فيها موهبة اللاعب، والاستمرار مع ناديه ومنتخب بلاده هو ما سيكشف إلى أين يصل.`].filter(Boolean);
  return `<article class="story scoutpage">${shirt(p)}<h1><bdi>${name}</bdi></h1><p class="by">${flag(p.cc)}<span>${[pos, p.age && `${p.age} سنة`, p.club && `<bdi>${esc(p.club)}</bdi>`].filter(Boolean).join('، ')}</span></p>
${lines.map(l => `<p>${l}</p>`).join('')}${p.tournament ? '<p class="note">المصدر: قوائم البطولة في ويكيبيديا (CC BY-SA).</p>' : ''}</article>${commentsBox(`talent:${talentKey(p)}`)}`;
}
const shelf = l => paged(l, 12, part => `<div class="shelf">${part.map(feature).join('')}</div>`);
const shelfPage = (t, p, l) => `<div class="page"><h1>${t}</h1><p>${p}</p></div>${l.length ? shelf(l) : none('لم يُنشر شيء هنا بعد.')}`;
const ctx = () => ({ teamAr, squadOf: cc => { const l = prosOf(cc); return l.length ? `<h2>محترفو ${esc(NAT[cc].land)}</h2><ul class="squad">${[...l].sort((a, b) => (b.apps || 0) - (a.apps || 0)).slice(0, 12).map(card).join('')}</ul><a class="more" href="#/guide/n-${cc}">كل محترفي ${esc(NAT[cc].land)}</a>` : ''; }, newsMap, redraw: () => { if (location.hash.startsWith('#/stadiums')) render(); }, S, feed, feature, none, flag, esc, url, DS, voteHtml, lessons: `<div class="lessons">${LESSONS.slice(0, 3).map(([t, l]) => `<section><h2>${t}</h2><ul>${l.map(x => `<li>${x}</li>`).join('')}</ul></section>`).join('')}</div>` });
// تصويت الأسبوع بثلاث فئات؛ يُحفظ الصوت باسم «الفئة:الفريق»
function voteHtml(cat, head, tabs) {
  const week = weekKey(0), mine = localStorage.getItem(`vote-${week}-${cat}`);
  loadVotes();
  const of = w => Object.entries(S.votes?.[w] || {}).filter(([k]) => k.startsWith(`${cat}:`)).map(([k, v]) => [k.slice(cat.length + 1), v]).sort((a, b) => b[1] - a[1]);
  const top = w => { const v = of(w)[0]; return v ? `<strong>${esc(v[0])}</strong><small>${v[1]} صوتاً</small>` : '<small>لا توجد أصوات</small>'; };
  const now = Object.fromEntries(of(week)), sum = of(week).reduce((a, v) => a + v[1], 0);
  return head('أحسن جمهور في الأسبوع', 'صوّت في كل فئة مرة واحدة. يُغلق التصويت مساء الأحد.') + tabs('#/fans/vote~', VOTE_CATS, cat)
    + (S.vote ? `<div class="winners"><div><span>المتصدر هذا الأسبوع</span>${top(week)}</div><div><span>الفائز الأسبوع الماضي</span>${top(weekKey(-1))}</div></div>` : '<p class="note">التصويت سيُفتح قريباً.</p>')
    + `<div class="poll">${CROWDS.map(([n, cc]) => `<button data-vote="${n}" data-kind="${cat}" aria-pressed="${mine === n}" ${mine || !S.vote ? 'disabled' : ''}>${flag(cc)}<b>${n}</b><span>${sum ? `${Math.round(100 * (now[n] || 0) / sum)}%` : ''}</span></button>`).join('')}</div>`;
}

// ---------- الخرائط ----------
const CONTNAME = Object.fromEntries(COMPS.map(c => [c[0], c[2]]));
function worldMap(href = k => `#/cups/${k === 'north' || k === 'south' ? 'america' : k}`, names = k => CONTNAME[k === 'north' || k === 'south' ? 'america' : k]) {
  const w = S.map?.world; if (!w) return '';
  return `<svg class="map" viewBox="${w.box}" role="group" aria-label="خريطة العالم">${w.shapes.map(([k, d]) => k === 'none' || !href(k) ? `<path class="land" d="${d}"/>` : `<a href="${href(k)}" aria-label="${names(k)}"><path class="land c-${k}" d="${d}"/></a>`).join('')}
${Object.entries(w.labels).filter(([k]) => href(k)).map(([k, [x, y]]) => `<a href="${href(k)}" tabindex="-1"><text x="${x}" y="${y}">${k === 'north' && names(k) === CONTNAME.america ? names(k) : k === 'south' && names(k) === CONTNAME.america ? '' : names(k)}</text></a>`).join('')}</svg>`;
}
// خريطة الأخبار: العالم ثم القارة، والضغط على الدولة يفتح صفحتها
const MAPCODE = { es: 'esp', fr: 'fra', it: 'ita', de: 'ger', nl: 'ned', be: 'bel', pt: 'por', tr: 'tur', gb: 'eng' };
const newsOn = (c, name) => S.all.some(n => n.league === c || `${n.title} ${n.text}`.includes(name));
function newsMap(kind, cont) {
  const list = kind === 'arab' ? ARABWORLD : WORLD;
  if (!cont) {
    if (kind === 'world') return worldMap(k => WORLD.find(c => c[0] === k)?.[3].some(c => newsOn(c[0], c[1])) ? `#/world/${k}` : '', k => WORLD.find(c => c[0] === k)?.[1] || '');
    return areaMap('arab', k => NAT[k] ? `#/arab/c-${k}` : '', k => NAT[k]?.land);
  }
  const codes = new Map(cont[3].map(c => [c[0], c[1]])), code = k => cont[0] === 'europe' ? MAPCODE[k] : k, covered = c => kind === 'arab' || newsOn(c, codes.get(c));
  return areaMap(cont[0], k => codes.has(code(k)) && covered(code(k)) ? `#/${kind}/c-${code(k)}` : '', k => codes.get(code(k)));
}
function areaMap(area, href, name) {
  const m = S.map?.[area]; if (!m) return '';
  return `<svg class="map ${area}" viewBox="${m.box}" role="group" aria-label="الخريطة">${m.shapes.map(([cc, d], i) => cc && href(cc) ? `<a href="${href(cc)}" aria-label="${name(cc)}"><path class="land in h${i % 4}" d="${d}"/></a>` : `<path class="land" d="${d}"/>`).join('')}
${Object.entries(m.pos).filter(([cc]) => href(cc)).map(([cc, [x, y]]) => { const [dx, dy] = NUDGE[cc] || [0, 0]; return `<a href="${href(cc)}" tabindex="-1">${['bh', 'km', 'dj'].includes(cc) ? `<circle cx="${x}" cy="${y}" r="5"/>` : ''}<text x="${x + dx}" y="${y + dy}">${name(cc)}</text></a>`; }).join('')}</svg>`;
}
// إزاحة أسماء الدول المتقاربة
const NUDGE = { lb: [-30, -6], ps: [-34, 10], jo: [8, 14], kw: [10, -8], bh: [2, -13], qa: [22, 4], ae: [20, 14], dj: [-24, 4], km: [0, -6], sy: [6, -6] };
function countryMap(area) {
  const m = S.map?.[area]; if (!m) return '';
  const code = k => area === 'europe' ? { es: 'esp', fr: 'fra', it: 'ita', de: 'ger', nl: 'ned', be: 'bel', pt: 'por', tr: 'tur', ch: 'sui', at: 'aut', gr: 'gre', dk: 'den', gb: 'eng' }[k] : k;
  const name = k => area === 'europe' ? region.of(k === 'gb' ? 'GB' : k.toUpperCase()).replace('المملكة المتحدة', 'إنجلترا') : NAT[k]?.land;
  return `<svg class="map ${area}" viewBox="${m.box}" role="group" aria-label="الخريطة">${m.shapes.map(([cc, d], i) => cc ? `<a href="#/league/${code(cc)}" aria-label="${name(cc)}"><path class="land in h${i % 4}" d="${d}"/></a>` : `<path class="land" d="${d}"/>`).join('')}
${Object.entries(m.pos).map(([cc, [x, y]]) => { const [dx, dy] = area === 'arab' ? NUDGE[cc] || [0, 0] : [0, 0]; return `<a href="#/league/${code(cc)}" tabindex="-1">${['bh', 'km', 'dj'].includes(cc) ? `<circle cx="${x}" cy="${y}" r="5"/>` : ''}<text x="${x + dx}" y="${y + dy}">${name(cc)}</text></a>`; }).join('')}</svg>`;
}

// ---------- مسار التنقل وزر الرجوع إلى الصفحة الأم ----------
const TITLES = { data: 'مركز البيانات', sat: 'دليل القنوات', community: 'المجتمع', predictions: 'توقعات المباريات', account: 'حسابي', member: 'ملف عضو', stats: 'الإحصائيات', photos: 'أرشيف الصور', live: 'Live مباشر', watch: 'البث', search: 'البحث والأرشيف', matches: 'المباريات والقنوات الناقلة لها', news: 'أخبار المحترفين', world: 'الكرة العالمية', arab: 'الكرة العربية', transfers: 'Mercato', cups: 'البطولات', leagues: 'الدوريات', league: 'الدوريات', market: 'بورصة اللاعبين', fifa: 'ترتيب الفيفا', guide: 'دليل المحترفين', player: 'دليل المحترفين', talents: 'Scouting', fans: 'جماهير وشغف', tactics: 'تكتيك', learn: 'الأكاديمية', fun: 'ترفيه', stadiums: 'الملاعب', skills: 'مهارات النجوم', contact: 'اتصل بنا', story: 'الخبر', match: 'المباراة', lnews: 'أخبار الدوريات', moment: 'لقطة اليوم', reports: 'تقارير', credits: 'المصادر' };
const EUROKEYS = ['eng', 'esp', 'ita', 'ger', 'fra', 'por', 'ned', 'bel', 'tur', 'sco', 'aut', 'gre', 'sui', 'den'];
// سلسلة الصفحات الأم للمسار الحالي: [[العنوان، الرابط]…]
function trail(page, arg = '') {
  if (!page) return [];
  const root = p => [TITLES[p] || p, `#/${p}`], t = [['الرئيسية', '#/']];
  if (page === 'data' && arg) return [...t, root('data'), [/^p-/.test(arg) ? 'لاعب' : /^c-/.test(arg) ? 'نادٍ' : '', '']].filter(x => x[0]);
  if (page === 'sat' && arg) return [...t, root('sat'), [arg === 'guide' ? 'دليل الالتقاط' : arg === 'sats' ? 'الأقمار' : 'قناة', '']];
  if (page === 'predictions') return [...t, ['توقعات المباريات', arg ? '#/predictions' : '']];
  if (page === 'community' && arg) return [...t, root('community'), ['منشور', '']];
  if (page === 'member') return [...t, root('community'), ['ملف عضو', '']];
  if (page === 'match' || (page === 'matches' && arg && arg !== 'all' && !arg.startsWith('n-'))) return [...t, root('matches'), ['كل المباريات', '#/matches/all'], ['المباراة', '']];
  if (page === 'league') { const key = arg.split('~')[0], area = NAT[key] ? ['العربية', 'arab'] : EUROKEYS.includes(key) ? ['أوروبا', 'europe'] : ['العالم', 'world']; return [...t, root('leagues'), [area[0], `#/leagues/${area[1]}`], [LGS[key]?.[0] || '', '']]; }
  if (page === 'player') { const p = byId(arg); return [...t, root('guide'), ...(p ? [[NAT[natOf(p)].land, `#/guide/n-${natOf(p)}`]] : []), [p ? p.ar || p.name : 'لاعب', '']]; }
  t.push(root(page));
  if (!arg) return t;
  const parts = arg.split('~');
  if (page === 'photos') return t;
  if (page === 'matches') t.push([arg === 'all' ? 'كل المباريات' : NAT[arg.slice(2)]?.many || '', '']);
  else if (page === 'news') { if (arg.startsWith('n-')) t.push(['العرب', '#/news/arab'], [NAT[arg.slice(2)]?.many || '', '']); else t.push([arg === 'world' ? 'العالميون' : 'العرب', '']); }
  else if (page === 'world' || page === 'arab') {
    const list = page === 'arab' ? ARABWORLD : WORLD, cont = list.find(c => c[0] === parts[0] || c[3].some(x => `c-${x[0]}` === parts[0]));
    if (cont) t.push([cont[1], `#/${page}/${cont[0]}`]);
    const c = cont?.[3].find(x => `c-${x[0]}` === parts[0]);
    if (c) t.push([c[1], `#/${page}/${parts[0]}`]);
    if (parts[1]) t.push([parts[1] === 'team' ? 'المنتخب' : 'الدوري', '']);
  } else if (page === 'cups') {
    const comp = COMPS.find(c => c[0] === arg || c[3].some(x => x[0] === arg));
    if (comp) t.push([comp[2], `#/cups/${comp[0]}`]);
    if (comp && comp[0] !== arg) t.push([CUPLIST.find(c => c[0] === arg)?.[1] || '', '']);
  } else if (page === 'transfers') t.push([parts[0] === 'world' ? 'العالميون' : 'العرب', '']);
  else if (page === 'leagues') t.push([{ arab: 'العربية', europe: 'أوروبا', world: 'العالم' }[arg] || '', '']);
  else if (page === 'market' || page === 'talents') t.push([NAT[parts[0]]?.land || '', '']);
  else if (page === 'guide') t.push([NAT[arg.slice(2)]?.land || '', '']);
  else if (page === 'fans') t.push([{ vote: 'أحسن جمهور', songs: 'الأغاني', travel: 'التنقلات', tifo: 'التيفو' }[parts[0]] || '', parts[0] === 'songs' && parts[1] ? '#/fans/songs' : ''], ...(parts[0] === 'songs' && parts[1] ? [[parts[1], '']] : []));
  else if (page === 'tactics') t.push([TACTICS.find(x => x[0] === arg)?.[1] || (arg === 'coaches' ? 'المدربون' : 'الأكاديميات'), '']);
  else if (page === 'learn') t.push([ACADEMY.find(x => x[0] === arg)?.[1] || (arg === 'laws' ? 'القانون' : arg === 'warmup' ? 'التسخينات' : 'موضوع'), '']);
  else if (page === 'skills') t.push([NAT[arg]?.land || '', '']);
  else if (page === 'stadiums') {
    if (parts[0].startsWith('s-')) t.push([stadiumName(parts[0].slice(2)), '']);
    else if (parts[0] === 'arab' || parts[0] === 'a') t.push(['ملاعب عربية', '#/stadiums/arab'], ...(parts[0] === 'a' ? [[NAT[parts[1]]?.land || '', '']] : []));
    else t.push(['ملاعب عالمية', `#/stadiums/w~${parts[1]}`], ...(parts[2] ? [['الدولة', '']] : []));
  } else if (page === 'fun') t.push([/^shootout/.test(arg) ? 'ليلة الترجيح' : { quiz: 'بطل المحترفين', jokes: 'نكت' }[arg] || '', '']);
  return t;
}
function crumbs(page, arg) {
  const t = trail(page, arg); if (!t.length) return '';
  const up = t[t.length - 2]?.[1] || '#/';
  return `<nav class="crumbs" aria-label="مسار الصفحة"><a class="up" href="${up}" aria-label="رجوع إلى ${esc(t[t.length - 2]?.[0] || 'الرئيسية')}">› رجوع</a><ol>${t.map(([n, h], i) => `<li>${h && i < t.length - 1 ? `<a href="${h}"><bdi>${esc(n)}</bdi></a>` : `<bdi aria-current="page">${esc(n)}</bdi>`}</li>`).join('')}</ol></nav>`;
}

// ---------- شريط الأخبار حسب القسم المفتوح ----------
// شاشة العرض: خبر من كل بلد بالتناوب، ثم خبران عالميان
const SHOW = ['ma', 'dz', 'tn', 'eg', 'sa', 'qa', 'ae', 'iq', 'ly'];
const real = n => !!(n.pic?.f || n.img || n.video);
// واجهة الرئيسية: خبر من كل بلد خلال يوم ونصف، والأفضلية لما له صورة حقيقية، والأكبر بصورة دائماً
function front() {
  const all = S.all.filter(n => !['moment', 'fans', 'wfans', 'talent', 'league'].includes(n.section)).sort((a, b) => b.date.localeCompare(a.date)), edge = +new Date(all[0]?.date || 0) - 36 * 36e5, recent = all.filter(n => +new Date(n.date) > edge), seen = new Set();
  const best = l => { const n = l.find(n => real(n) && !seen.has(n.pic?.who || n.id)) || l.find(n => !seen.has(n.id)); if (n) { seen.add(n.pic?.who || n.id); seen.add(n.id); } return n; };
  const list = [...SHOW.map(cc => best(recent.filter(n => (n.cc || n.nat) === cc))), best(recent.filter(n => S.world.includes(n)))].filter(Boolean);
  return [...list, ...variety().filter(n => !list.includes(n))].sort((a, b) => hot(b) - hot(a) || real(b) - real(a));
}
function variety() {
  const all = [...S.all].filter(n => !['moment', 'fans', 'wfans', 'talent'].includes(n.section)).sort((a, b) => b.date.localeCompare(a.date));
  const by = SHOW.map(cc => all.filter(n => (n.cc || n.nat) === cc).slice(0, 2));
  const round = i => by.map(l => l[i]).filter(Boolean);
  return [...new Set([...round(0), ...S.world.slice(0, 2), ...round(1), ...S.world.slice(2, 4)])].slice(0, 18);
}
function tickerNews(page, arg = '') {
  const [first = ''] = arg.split('~'), base = S.all.filter(n => !['moment', 'fans', 'wfans', 'talent'].includes(n.section));
  const nat = /^n-/.test(first) ? first.slice(2) : ['market', 'talents'].includes(page) && NAT[first] ? first : '';
  const key = /^c-/.test(first) ? first.slice(2) : page === 'league' ? first : '';
  let list = [], name = 'آخر الأخبار';
  if (nat) { list = base.filter(n => n.nat === nat || (nat === 'ma' && n.section === 'ma')); name = `أخبار ${NAT[nat].many.replace(/ون$/, 'ين')}`; }
  else if (key) { const land = NAT[key]?.land || [...WORLD].flatMap(c => c[3]).find(c => c[0] === key)?.[1]; list = base.filter(n => n.league === key || (land && n.title.includes(land))); name = `أخبار ${land || ''}`; }
  else if (page === 'arab' || (page === 'leagues' && first === 'arab')) { list = S.arab; name = 'الكرة العربية'; }
  else if (page === 'world' || page === 'cups' || page === 'leagues') { list = S.world; name = 'الكرة العالمية'; }
  else if (page === 'news') { list = first === 'world' ? S.world : [...S.ma, ...S.pros]; name = 'أخبار المحترفين'; }
  else if (page === 'transfers') { list = base.filter(n => n.cat === 'transfer'); name = 'Mercato'; }
  if (!list.length) { list = base; name = 'آخر الأخبار'; }
  return [name, [...list].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5)];
}
function results() {
  const q = norm(S.nq || '').trim().split(/\s+/).filter(Boolean);
  const l = S.all.filter(n => !['moment', 'talent'].includes(n.section) && (!q.length || q.every(w => norm(`${n.title} ${n.text}`).includes(w)))).sort((a, b) => b.date.localeCompare(a.date));
  return l.length ? `<p class="note">${l.length} خبر</p>${paged(l, 12, part => `<div class="grid">${part.map(n => ncard(n)).join('')}</div>`)}` : none('لا توجد أخبار بهذه الكلمات. جرّب اسماً أقصر.');
}
const feed = l => l.length ? paged(l, 10, part => part.map(n => story(n)).join('')) : none('لا توجد أخبار في هذا القسم حالياً.');
const landLink = (cc, n) => `<a class="${n ? '' : 'zero'}" href="#/guide/${esc(cc)}">${flag(cc)}${esc(land(cc))}<span>${n || ''}</span></a>`;
function findPros() {
  const q = norm(S.pq).trim(); if (q.length < 2) return '';
  const l = [...S.players, ...S.arabs].filter(p => norm(`${p.name} ${p.ar} ${p.team} ${p.teamAr}`).includes(q)).slice(0, 24);
  return l.length ? `<ul class="squad">${l.map(card).join('')}</ul>` : none('لا نتائج. جرّب الاسم بالحروف اللاتينية.');
}
function found(all) {
  const q = norm(S.q).trim(); if (q.length < 2) return '';
  const l = all.filter(c => norm(land(c.cc)).includes(q)), p = S.players.filter(p => norm(`${p.name} ${p.ar} ${p.team} ${p.teamAr}`).includes(q)).slice(0, 30);
  return l.length || p.length ? `<div class="lands">${l.map(c => landLink(c.cc, S.players.filter(p => p.cc === c.cc).length)).join('')}</div>${clubs(p)}<br>` : none('لا نتائج. جرّب الاسم بالحروف اللاتينية.');
}
// كم لاعباً في كل دوري، ومن هم في كل فريق
function byLeague(ps) {
  const by = {}; ps.forEach(p => (by[p.league] ||= []).push(p));
  return Object.entries(by).sort((a, b) => b[1].length - a[1].length).map(([n, l]) => `<details class="lgbox" data-id="lg-${esc(n)}" ${S.open.has(`lg-${n}`) ? 'open' : ''}><summary>${league(l[0].slug, n)}<b>${l.length}</b></summary>${clubs(l)}</details>`).join('') || none('لم تُجمع القائمة بعد.');
}
const card = p => `<li class="pcard">${p.logo ? `<img class="badge" src="${url(p.logo)}" alt="" loading="lazy">` : ''}${flag(p.nat || 'ma')}${face(p, 'photo')}<b><a href="${playerHref(p)}">${esc(p.ar || p.name)}</a></b><small><bdi>${esc(clubName(p))}</bdi></small>
<span class="meta">${[POS[p.pos], p.age ? `${p.age} سنة` : '', p.num ? `رقم ${esc(p.num)}` : '', p.cm ? `${p.cm} سم` : ''].filter(Boolean).map(x => `<i>${x}</i>`).join('')}</span>
${p.apps != null || p.goals != null ? `<dl>${[['مباريات', p.apps], ['أهداف', p.goals], ['صناعة', p.assists]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v ?? '-'}</dd></div>`).join('')}</dl>` : p.caps != null ? `<dl class="intl">${[['مباريات دولية', p.caps], ['أهداف دولية', p.ngoals]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v ?? '-'}</dd></div>`).join('')}</dl>` : ''}</li>`;
function clubs(ps) {
  const by = {}; ps.forEach(p => (by[p.teamId] ||= []).push(p));
  return Object.values(by).map(l => { const p = l[0], nx = S.matches.find(m => m.state !== 'post' && [m.home.id, m.away.id].includes(p.teamId));
    return `<section class="club"><div class="clubhead"><h3 class="tm">${p.logo ? `<img src="${url(p.logo)}" alt="" loading="lazy">` : ''}<bdi>${esc(clubName(p))}</bdi></h3>${nx ? `<a class="link" href="#/match/${esc(nx.id)}"><bdi>${esc(teamName(nx, nx.home))}</bdi> ضد <bdi>${esc(teamName(nx, nx.away))}</bdi>، ${D.format(new Date(nx.date))} ${T.format(new Date(nx.date))}</a>` : ''}</div><ul class="squad">${l.map(card).join('')}</ul>${p.src === 'wikidata' ? '<p class="note">المصدر ويكي بيانات، وقد يتأخر تحديثه.</p>' : ''}</section>`; }).join('');
}
function scorers() {
  const l = S.players.filter(p => p.goals > 0).sort((a, b) => b.goals - a.goals || (a.apps ?? 99) - (b.apps ?? 99)).slice(0, 10);
  return l.length ? `<section class="division"><h2>هدافو المغاربة في دورياتهم هذا الموسم</h2><table class="plain"><thead><tr><th>اللاعب</th><th>الفريق</th><th>الأهداف</th><th>المباريات</th></tr></thead><tbody>${l.map(p => `<tr><td><span class="tm">${face(p)}${esc(p.ar || p.name)}</span></td><td><span class="tm">${p.logo ? `<img src="${url(p.logo)}" alt="" loading="lazy">` : ''}<bdi>${esc(clubName(p))}</bdi></span></td><td><b class="sc">${p.goals}</b></td><td>${p.apps ?? ''}</td></tr>`).join('')}</tbody></table></section>` : '';
}
function country(cc) {
  const c = S.countries.find(c => c.cc === cc), ps = S.players.filter(p => p.cc === cc); let name; try { name = land(cc); } catch { return none('هذه الدولة غير موجودة في الدليل.'); }
  const divs = (c?.leagues || []).map((l, i) => ({ name: l.name, rank: ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس'][i], ps: ps.filter(p => p.tier === i + 1), auto: l.slug }));
  const rest = {}; ps.filter(p => !p.tier).forEach(p => (rest[p.league] ||= []).push(p));
  return `<div class="page"><p><a class="link" href="#/guide">كل الدول</a></p><h1>${esc(name)}</h1></div>
${divs.map(d => `<section class="division"><h2>القسم ${d.rank}: ${league(d.auto, d.name)}</h2>${clubs(d.ps) || `<p class="note">${d.auto ? 'لا يوجد لاعب مغربي مسجل حالياً في هذا القسم.' : 'لا نتوفر على قوائم آلية لهذا القسم؛ إن وُجد لاعبون معروفون فستجدهم في الأسفل.'}</p>`}</section>`).join('')}
${Object.entries(rest).map(([n, l]) => `<section class="division"><h2>${league(l[0].slug, n)}</h2>${clubs(l)}</section>`).join('')}`;
}

// ---------- الإطار ----------
// إحصاء مجهول للوحة الإدارة: معرف عشوائي وعدد ثواني ظهور الصفحة، بلا أي معلومة شخصية
const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), x => x.toString(16).padStart(2, '0')).join('');
const visit = rid();
let shown = 0, since = document.hidden ? 0 : Date.now();
function hit() {
  if (!S.vote || navigator.webdriver) return;
  let visitor = localStorage.getItem('visitor'); if (!visitor) localStorage.setItem('visitor', visitor = rid());
  navigator.sendBeacon(S.vote, JSON.stringify({ action: 'hit', visit, visitor, seconds: Math.round((shown + (since ? Date.now() - since : 0)) / 1000) }));
}
addEventListener('visibilitychange', () => {
  if (document.hidden) { if (since) shown += Date.now() - since; since = 0; hit(); } else since = Date.now();
});
main.addEventListener('submit', async e => {
  if (!e.target.classList.contains('contact')) return;
  e.preventDefault();
  const form = e.target, button = form.querySelector('button'), out = $('#sent'); button.disabled = true;
  try {
    const r = await fetch(S.vote, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'contact', ...Object.fromEntries(new FormData(form)) }) }).then(r => r.json());
    if (!r.ok) throw 0; form.reset(); out.textContent = 'وصلت رسالتك. شكراً لك.';
  } catch { out.textContent = 'تعذر الإرسال. حاول مرة أخرى.'; }
  button.disabled = false;
});
const menuButton = $('.burger');
function menu(open) { document.body.classList.toggle('menu-open', open); menuButton.setAttribute('aria-expanded', open); }
menuButton.addEventListener('click', () => menu(!document.body.classList.contains('menu-open')));
$('.shade').addEventListener('click', () => menu(false));
$('header nav').addEventListener('click', e => { if (e.target.closest('a')) menu(false); });
addEventListener('keydown', e => { if (e.key === 'Escape') menu(false); });
// أزرار المدير: تظهر فقط على الجهاز الذي سجّل منه الدخول، والنشر يطلب كلمة المرور دائماً
const ADD = { '': 'ma', news: 'ma', arab: 'arab', world: 'world', leagues: 'league', league: 'league', talents: 'talent', fans: 'fans', learn: 'learn', fun: 'fun', tactics: 'tactics', skills: 'skills', passion: 'fans', story: 'ma' };
// نص يكتبه المدير في أي صفحة، ويظهر أعلاها
function pageBlock(page, arg) {
  const key = `p:${page || 'home'}${arg && page !== 'story' ? `/${arg}` : ''}`;
  if (page === 'story' || !cmsEntry(key)) return;
  const d = cmsBody(S.vote, key, () => render());
  if (d && !d.hide) main.querySelector('.crumbs, .page, article, *')?.insertAdjacentHTML('afterend', `<section class="story cmspage">${d.title ? `<h2>${esc(d.title)}</h2>` : ''}${d.body}</section>`);
}
function adminBar(page, arg) {
  let on = false; try { on = localStorage.getItem('adminMode') === '1'; } catch { /* التخزين مغلق */ }
  if (!on) return;
  const links = [page in ADD && `<a class="btn" href="admin.html#add=${ADD[page]}">➕ أضف هنا</a>`, page === 'story' && `<a class="btn" href="editor.html?key=${encodeURIComponent(`a:${arg}`)}">✏️ تعديل المقال</a>`, page !== 'story' && `<a class="btn ghost" href="editor.html?key=${encodeURIComponent(`p:${page || 'home'}${arg ? `/${arg}` : ''}`)}">✏️ تعديل نص الصفحة</a>`].filter(Boolean);
  if (links.length) main.querySelector('.crumbs, .page, article, *')?.insertAdjacentHTML('afterend', `<p class="adminbar">${links.join(' ')}</p>`);
}
// لعبة ركلات الترجيح: ملفاتها لا تُطلب إلا عند فتح صفحتها
function shootout(code) {
  if (!$('#pk-css')) document.head.insertAdjacentHTML('beforeend', '<link id="pk-css" rel="stylesheet" href="penalty/penalty.css">');
  import('./penalty/game.js').then(g => { const host = $('#shootout'); if (host) g.mount(host, code); }).catch(() => { const host = $('#shootout'); if (host) host.innerHTML = none('تعذر تحميل اللعبة. تحقق من الإنترنت ثم أعد فتح الصفحة.'); });
}
function render(keep) {
  const [, p = '', raw] = location.hash.split('?')[0].split('/'), page = pages[p] ? p : '', arg = raw && decodeURIComponent(raw);
  // لا نعيد رسم الصفحات الثابتة أثناء التحديث الآلي حتى لا يفقد الزائر مكانه
  if (keep && page === 'watch' && main.querySelector('.ylwatch')) return refreshWatch();
  if (keep && (document.activeElement?.matches('.find, .ylfind *') || !['', 'live', 'matches', 'match'].includes(page))) return;
  const form = keep ? main.querySelector('form.contact') : null;
  const pos = keep ? [...main.querySelectorAll('.track')].map(t => [t.id, t.scrollLeft]) : [];
  main.innerHTML = crumbs(page, arg) + pages[page](arg);
  if (form) { const f = main.querySelector('form.contact'); if (f) f.replaceWith(form); }
  const open = page === 'story' && S.all.find(n => String(n.id) === arg);
  const seen = page === 'watch' && watchTitle(arg);
  document.title = open || seen ? `${seen || open.title} | المحترفون العرب` : `${page ? `${TITLES[page] || page} | ` : ''}المحترفون العرب | yallahpro`;
  document.querySelector('meta[name=description]')?.setAttribute('content', open ? String(open.text).replace(/\s+/g, ' ').slice(0, 155) : 'أخبار ومباريات المحترفين العرب في دوريات العالم، الانتقالات والقنوات الناقلة.');
  mount(S.vote);
  pageBlock(page, arg);
  adminBar(page, arg);
  cinema(main);
  if (page === 'fun' && /^shootout/.test(arg || '')) shootout(arg.split('~')[1]);
  pos.forEach(([id, x]) => { const t = document.getElementById(id); if (t) { t.style.scrollBehavior = 'auto'; t.scrollLeft = x; t.style.scrollBehavior = ''; } });
  menu(false);
  const at = { story: 'news', league: 'leagues', match: 'matches', player: 'guide', watch: 'live', passion: 'fans' }[page] || page;
  document.querySelectorAll('header nav a').forEach(a => a.getAttribute('href') === `#/${at}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  const strip = $('.strip'), cur = strip.querySelector('[aria-current]');
  if (cur) strip.scrollBy({ left: cur.getBoundingClientRect().left + cur.offsetWidth / 2 - innerWidth / 2 });
  if (page === 'matches' && arg && /^\d+$/.test(arg) && S.jump !== arg) { S.jump = arg; $(`#m${CSS.escape(arg)}`)?.scrollIntoView({ block: 'center' }); }
  $('#mast').hidden = page !== '';
  const [label, five] = tickerNews(page, arg), k = label + five.map(n => n.id + hot(n)).join(), tk = $('#ticker');
  tk.hidden = !five.length;
  if (five.length && tk.dataset.k !== k) { tk.dataset.k = k; const l = h => five.map(n => `<a ${h ? 'aria-hidden="true" tabindex="-1"' : ''} class="${hot(n) ? 'hot' : ''}" href="${href(n)}">${hot(n) ? 'عاجل: ' : ''}${esc(n.title)}</a>`).join(''); tk.innerHTML = `<b>${esc(label)}</b><div class="belt"><div class="run">${l()}${l(1)}</div></div>`; }
}
addEventListener('error', e => { const i = e.target; if (i.tagName !== 'IMG') return;
  if (i.closest('.slot')) { const used = [...document.querySelectorAll('.slot img')].map(x => x.getAttribute('src')), h = HERO.find(h => h[0] && !used.includes(`img/${h[0]}.webp`)); if (h) { i.dataset.i = HERO.indexOf(h); i.alt = h[1]; i.src = `img/${h[0]}.webp`; } else i.closest('.slot').remove(); } else if (i.matches('.pic, .slide.news > img') && (i.dataset.f || 0) < 2) { const n = +(i.dataset.f || 0); const a = !n && i.dataset.a && S.all.find(x => String(x.id) === i.dataset.a); i.dataset.f = n + 1; i.src = a ? scene(a) : 'img/pitch.svg'; const cap = a && i.parentNode.querySelector('figcaption'); if (cap) cap.innerHTML = sceneCredit(a); } else if (i.dataset.l != null) { const x = document.createElement('span'); x.className = i.className + ' no'; x.textContent = i.dataset.l; x.setAttribute('aria-hidden', 'true'); i.replaceWith(x); } else if (i.closest('.tile')) i.remove(); else i.style.visibility = 'hidden'; }, true);
wireCommunity({ teamAr, redraw: () => { if (/^#\/(community|predictions|account|member|story)/.test(location.hash)) render(); } });
wireHub({ teamAr, vote: () => S.vote, names: () => Object.fromEntries([...S.players, ...S.arabs || []].filter(p => p.ar).map(p => [p.name, p.ar])), redraw: () => { if (/^#\/(data|market\/)/.test(location.hash)) render(); } });
wireSat({ logo: logoOf, matches: () => S.tvAll, vote: () => S.vote, redraw: () => { if (/^#\/sat/.test(location.hash)) render(); },
  line: m => `<b><bdi>${esc(teamName(m, m.home))}</bdi> - <bdi>${esc(teamName(m, m.away))}</bdi></b><small>${D.format(new Date(m.date))}، ${T.format(new Date(m.date))} · ${esc(m.league)}</small>` });
wireMatch({ S, crest, teamName, people, tv, face, flag, natOf, byId });
setup({ S, T, D, DS, OFF, dayKey, isLive, clock, played, crest, teamName, league, strength, land, people, eventsBox, tv });
wire(main, () => render());
let path = location.hash.split('?')[0];
addEventListener('hashchange', () => { const next = location.hash.split('?')[0]; if (next !== path) { S.cat = 'all'; S.jump = null; path = next; } render(); if (!/^#\/matches\/\d/.test(location.hash)) scrollTo(0, 0); });
// ---------- الكاروسيل ----------
let rest = 0; // بعد أي لمسة من الزائر نتوقف عن التمرير الآلي 20 ثانية
function step(id, d) {
  const t = document.getElementById(id); if (!t || !t.children.length) return;
  const R = t.getBoundingClientRect().right, k = [...t.children], i = k.reduce((b, x, n) => Math.abs(x.getBoundingClientRect().right - R) < Math.abs(k[b].getBoundingClientRect().right - R) ? n : b, 0);
  const end = Math.abs(t.scrollLeft) + t.clientWidth >= t.scrollWidth - 4, n = d > 0 && (end || i === k.length - 1) ? 0 : d < 0 && i === 0 ? k.length - 1 : i + d;
  t.scrollBy({ left: k[n].getBoundingClientRect().right - R });
}
const still = matchMedia('(prefers-reduced-motion:reduce)');
setInterval(() => { if (!document.hidden && !still.matches && Date.now() > rest && !main.querySelector('.car:hover, .car:focus-within')) step('news-car', 1); }, 5000);
setInterval(() => { if (!document.hidden && !still.matches && Date.now() > rest && !main.querySelector('.car:hover, .car:focus-within')) step('game-car', 1); }, 6500);
for (const ev of ['touchstart', 'wheel', 'pointerdown']) main.addEventListener(ev, e => { if (e.target.closest('.car')) rest = Date.now() + 2e4; }, { passive: true });
main.addEventListener('toggle', e => { const id = e.target.dataset?.id; if (id) S.open[e.target.open ? 'add' : 'delete'](id); }, true);
main.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.form) return; // أزرار النماذج لا تعيد رسم الصفحة
  if (b.dataset.yt) return playYt(b);
  if (b.dataset.mp) return mpClick(b, id => S.tvAll.find(m => m.id === id) || Object.values(S.dayEvents).flat().find(m => m.id === id));
  if ('next' in b.dataset) { S.at++; return render(); }
  if (b.dataset.q != null) { S.quiz[b.dataset.q] = +b.dataset.a; const y = scrollY; render(); return scrollTo(0, y); }
  if ('again' in b.dataset) { S.round = null; S.at = 0; render(); return scrollTo(0, 0); }
  if (b.dataset.vote) { const k = b.dataset.kind; localStorage.setItem(`vote-${weekKey(0)}-${k}`, b.dataset.vote); loadVotes(`?week=${weekKey(0)}&club=${encodeURIComponent(`${k}:${b.dataset.vote}`)}`); return render(); }
  if (b.dataset.car) return step(b.dataset.car, +b.dataset.step);
  if ('region' in b.dataset) { S.region = b.dataset.region; render(true); }
  if (b.dataset.day) { S.day = b.dataset.day; S.jump = location.hash.split('/')[2]; }
  if (b.dataset.cat) { S.cat = b.dataset.cat; history.replaceState(null, '', location.hash.split('?')[0]); }
  if (b.dataset.cont) S.cont = b.dataset.cont;
  if ('more' in b.dataset) S.shown += 30;
  const sel = ['day', 'cat', 'cont'].find(k => b.dataset[k]); render(); if (sel) main.querySelector(`[data-${sel}="${b.dataset[sel]}"]`)?.focus();
});
main.addEventListener('change', e => { if (e.target.matches('.nat-pick')) { S.nat = e.target.value; render(); } if (e.target.matches('.cup-pick')) location.hash = `#/cups/${e.target.value}`; });
main.addEventListener('input', e => { if (e.target.matches('.nfind')) { S.nq = e.target.value; history.replaceState(null, '', '#/search'); $('#results').innerHTML = results(); return; } if (e.target.matches('.pfind')) { S.pq = e.target.value; $('#pfound').innerHTML = findPros(); return; } if (e.target.matches('.find')) { S.q = e.target.value; $('#found').innerHTML = found(S.countries); } });
const HERO = [["hakimi", "أشرف حكيمي", "FC Salzburg gegen Paris Saint-Germain UEFA Champions League 58.jpg", "Werner100359", "CC BY-SA 4.0"], ["brahim", "إبراهيم دياز", "Brahim Diaz France v Morocco 9 July 2026-107.jpg", "Bryan Berlin", "CC BY-SA 4.0"], ["aguerd", "نايف أكرد", "Nayef Aguerd vs Niger, 5 Sept 2025.jpg", "Laloumance", "CC BY 4.0"], ["mazraoui", "نصير مزراوي", "Noussair Mazraoui Brazil V Morocco 13 June 2026-98.jpg", "Bryan Berlin", "CC BY-SA 4.0"], ["bouaddi", "أيوب بوعدي", "Ayyoub Bouaddi Brazil V Morocco 13 June 2026-164.jpg", "Bryan Berlin", "CC BY-SA 4.0"], ["bounou", "ياسين بونو", "Yassine Bounou Brazil V Morocco 13 June 2026-169.jpg", "Bryan Berlin", "CC BY-SA 4.0"], ["khannouss", "بلال الخنوس", "Bilal El Khannouss Brazil V Morocco 13 June 2026-91.jpg", "Bryan Berlin", "CC BY-SA 4.0"]];
// البانر: كل 3 ثوانٍ تذوب صورة خانة واحدة في صورة لاعب غير ظاهر
const crew = $('#mast .crew'), shot = i => `<img data-i="${i}" src="${HERO[i][0] ? `img/${HERO[i][0]}.webp` : esc(file(HERO[i][2], 500))}" alt="${esc(HERO[i][1])}">`;
const waiting = []; let turn = 0;
// صور النجوم العرب من Wikimedia Commons، بالتناوب مع صور المغاربة المحفوظة
async function banner() {
  const photos = await fetch('data/photos.json').then(r => r.json()).catch(() => ({}));
  const local = HERO.map((_, i) => i), stars = STARS.filter(([n]) => photos[n]).map(([n, ar]) => HERO.push(['', ar, photos[n]]) - 1);
  const order = local.flatMap((i, k) => stars[k] == null ? [i] : [i, stars[k]]).concat(stars.slice(local.length));
  crew.innerHTML = order.slice(0, 5).map(i => `<div class="slot">${shot(i)}</div>`).join('');
  waiting.push(...order.slice(5));
}
setInterval(() => {
  if (document.hidden || $('#mast').hidden || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const shown = [...crew.children].filter(s => s.offsetWidth), slot = shown[(turn++ * 2) % shown.length]; if (!slot) return;
  if (!waiting.length) return;
  const old = slot.lastElementChild, next = waiting.shift();
  // لا يظهر لاعب في خانتين
  if (crew.querySelector(`img[data-i="${next}"]`)) { waiting.push(next); return; }
  waiting.push(+old.dataset.i);
  slot.insertAdjacentHTML('beforeend', shot(next)); const img = slot.lastElementChild; img.className = 'enter';
  img.decode().catch(() => {}).then(() => { img.classList.remove('enter'); setTimeout(() => old.remove(), 1500); });
}, 3000);
banner();
await pull(); render(); live(); lineups().then(() => render(true));
setInterval(live, 3e4);
// أثناء المشاهدة نسأل لوحة الإدارة كل دقيقتين، حتى يتوقف فوراً أي بث أُلغي إذنه
setInterval(async () => { if (document.hidden || !S.vote || !/^#\/watch\//.test(location.hash)) return; const v = await askOwn(); if (v?.live) S.ownLive = v.live; refreshWatch(); }, 12e4);
setInterval(async () => { if (document.hidden) return; await pull(); await live(); await lineups(); render(true); }, 5 * 6e4);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
