// يجلب اللاعبين والمباريات والأخبار المعتمدة ويكتبها في DATA_DIR. بدون أي مكتبة خارجية.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { COUNTRIES, LEAGUES, CUPS, tvPage } from '../config/leagues.mjs';
import { LABELS, issues, hasRepo } from './issues.mjs';
import { SECTIONS } from '../site/sections.js';
import { autoNews } from './autonews.mjs';
import { newsItems } from './sheet.mjs';
import { arabLeagues, market, marketPros } from './extra.mjs';
import { kooora } from './kooora.mjs';
import { matchStats } from './matchstats.mjs';
import { unvideo, empty as hollow, status, dedupe, enricher, standings } from './context.mjs';
import { arabicNames as squadNames, squads as nationalSquads, mergePros, nameKey, clubKey } from './pros.mjs';
import { official } from './official.mjs';
import { updateRounds, arabMatches, mergeTables } from './fixtures.mjs';
import { feedNews, tidy } from './feeds.mjs';
import { illustrate, gallery as fillGallery, latin as plainName, LIC, VERSION } from './images.mjs';
import { identify, enrich as enrichPhotos, shelf, clubNames } from './library.mjs';
import { NAT as NATS_AR } from '../site/nats.js';
import { squadTalents } from './talents.mjs';
import { LGS, COMPS } from '../site/hub.js';
import { STARS } from '../site/nats.js';
import { AR_NAMES, AR_TEAMS, AR_FIX } from '../config/names.mjs';

const DIR = process.env.DATA_DIR || 'site/data';
const FORCE = process.env.FULL === '1';
const API = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const now = new Date(), DAY = 864e5;
await mkdir(DIR, { recursive: true });
const load = async (f, d) => { try { return JSON.parse(await readFile(`${DIR}/${f}`, 'utf8')); } catch { return d; } };
const save = (f, d) => writeFile(`${DIR}/${f}`, JSON.stringify(d));
const norm = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const problems = [];

async function get(url, type = 'json', tries = 3, ms = 25000) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { 'user-agent': 'Mozilla/5.0 (compatible; football-news-site)' } });
      if (r.ok) return type === 'json' ? await r.json() : await r.text();
      if (r.status < 500 && r.status !== 429) throw Object.assign(new Error(`HTTP ${r.status}`), { final: true });
      throw new Error(`HTTP ${r.status}`);
    } catch (e) {
      if (e.final || i >= tries - 1) throw e;
      await new Promise(r => setTimeout(r, 1500 * (i + 1)));
    }
  }
}
async function pool(items, n, fn) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]).catch(e => (problems.push(`${JSON.stringify(items[k]).slice(0, 90)}: ${e.message}`), null)); } }));
  return out;
}

// ---------- الترجمة ----------
async function translate(lines, from = 'auto') {
  const out = [];
  for (let i = 0; i < lines.length; i += 20) {
    const part = lines.slice(i, i + 20).map(s => s.replace(/\s+/g, ' '));
    try {
      const j = await get(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=${from}&tl=ar&dt=t&q=${encodeURIComponent(part.join('\n'))}`);
      const t = j[0].map(x => x[0]).join('').split('\n');
      out.push(...(t.length === part.length ? t.map(s => s.trim()) : part.map(() => null)));
    } catch (e) { problems.push(`translate: ${e.message}`); out.push(...part.map(() => null)); }
  }
  return out;
}
const names = await load('names.json', {});
const logos = await load('logos.json', {}); // اسم الفريق ← شعاره
async function arabicNames(list) {
  const todo = [...new Set(list)].filter(n => n && !AR_NAMES[n] && !AR_TEAMS[n] && !names[n] && !/[\u0600-\u06ff]/.test(n));
  (await translate(todo, 'en')).forEach((t, i) => { if (t) names[todo[i]] = t; });
}
const wikiNames = {}; // أسماء لاعبي المنتخبات كما في ويكيبيديا العربية
const ar = n => AR_NAMES[n] || AR_FIX[n] || AR_TEAMS[n] || wikiNames[n] || names[n] || n;

// ---------- اللاعبون (مرة كل صباح) ----------
const ARAB_NAT = [['^algeria', 'dz'], ['^egypt', 'eg'], ['^tunisia', 'tn'], ['^saudi', 'sa'], ['^qatar', 'qa'], ['united arab emirates', 'ae'], ['^iraq', 'iq'], ['^jordan$', 'jo'], ['^syria', 'sy'], ['^lebanon', 'lb'],
  ['^palestin', 'ps'], ['^libya', 'ly'], ['^sudan$', 'sd'], ['^yemen', 'ye'], ['^oman$', 'om'], ['^kuwait', 'kw'], ['^bahrain', 'bh'], ['^mauritania', 'mr'], ['^comoros', 'km'], ['^somalia$', 'so'], ['^djibouti', 'dj']];
async function youngTalents() {
  const U17 = `${API}/fifa.world.u17`;
  const list = (await get(`${U17}/teams?limit=100`)).sports[0].leagues[0].teams.map(x => x.team)
    .map(t => ({ t, cc: t.displayName === 'Morocco U17' ? 'ma' : ARAB_NAT.find(([re]) => new RegExp(re, 'i').test(t.displayName.replace(' U17', '')))?.[1] })).filter(x => x.cc);
  const out = [];
  await pool(list, 4, async ({ t, cc }) => {
    for (const a of ((await get(`${U17}/teams/${t.id}/roster`)).athletes || []).flatMap(x => x.items || [x])) {
      const age = a.dateOfBirth ? Math.floor((now - new Date(a.dateOfBirth)) / 31557600000) : null;
      if (!age || age > 16) continue;
      const stat = n => a.statistics?.splits?.categories?.flatMap(c => c.stats).find(s => s.name === n)?.value ?? null;
      out.push({ id: String(a.id), name: a.displayName, cc, age, team: t.displayName.replace(' U17', ''), logo: t.logos?.[0]?.href || '', pos: a.position?.abbreviation || '', apps: stat('appearances'), goals: stat('totalGoals'), assists: stat('goalAssists') });
    }
  });
  return out;
}
async function crawlPlayers(old, oldArabs = [], lists = []) {
  // من تسجله ESPN بجنسية أوروبية وهو في قائمة منتخب عربي: الاسم والعمر معاً
  const capList = new Map(lists.map(p => [nameKey(p.name), p])), capped = a => { const p = capList.get(nameKey(a.displayName)); return p && a.age && p.age && Math.abs(a.age - p.age) <= 1 ? p.nat : ''; };
  const leagues = LEAGUES.filter(l => l.slug);
  const teams = [], covered = new Set();
  await pool(leagues, 6, async l => {
    const j = await get(`${API}/${l.slug}/teams?limit=100`);
    const ts = j.sports?.[0]?.leagues?.[0]?.teams || [];
    if (ts.length) covered.add(l.slug);
    ts.forEach(({ team }) => teams.push({ l, team }));
  });
  const failed = new Set(), players = [], arabs = new Map();
  for (const { team } of teams) if (team.logos?.[0]?.href) logos[team.displayName] = team.logos[0].href;
  const stat = (a, n) => a.statistics?.splits?.categories?.flatMap(c => c.stats).find(s => s.name === n)?.value ?? null;
  await pool(teams, 5, async ({ l, team }) => {
    let j;
    try { j = await get(`${API}/${l.slug}/teams/${team.id}/roster`); } catch (e) { failed.add(String(team.id)); throw e; }
    for (const a of (j.athletes || []).flatMap(x => x.items || [x])) {
      const nat = [a.citizenship, a.citizenshipCountry?.name, a.flag?.alt].filter(Boolean).join('|');
      const list = capped(a), morocco = list === 'ma' || /morocc/i.test(nat) || (a.displayName in AR_NAMES && a.displayName !== 'Bono');
      const other = !morocco && (list || ARAB_NAT.find(([re]) => new RegExp(re, 'i').test(nat.split('|')[0]))?.[1]);
      // السعوديون في دوريهم ليسوا محترفين في الخارج
      if (!morocco && (!other || (other === 'sa' && l.slug.startsWith('ksa')))) continue;
      const row = { id: String(a.id), name: a.displayName, team: team.displayName, teamId: String(team.id), logo: team.logos?.[0]?.href || '',
        slug: l.slug, league: l.name, cc: l.cc, tier: l.tier, pos: a.position?.abbreviation || '', age: a.age || null,
        num: a.jersey || '', cm: a.height ? Math.round(a.height * 2.54) : null, apps: stat(a, 'appearances'), goals: stat(a, 'totalGoals'), assists: stat(a, 'goalAssists'),
        injured: (a.injuries || []).length > 0, src: 'espn' };
      if (morocco) players.push(row); else arabs.set(row.id, { ...row, nat: other });
    }
  });
  // فشل جلب فريق لا يحذف لاعبيه
  for (const p of old) if (p.src === 'espn' && (failed.has(p.teamId) || !covered.has(p.slug)) && !players.some(q => q.id === p.id)) players.push(p);
  for (const p of oldArabs) if ((failed.has(p.teamId) || !covered.has(p.slug)) && !arabs.has(p.id)) arabs.set(p.id, p);
  const wiki = await wikidata().catch(e => (problems.push(`wikidata: ${e.message}`), old.filter(p => p.src === 'wikidata')));
  const known = new Set(players.map(p => norm(p.name)));
  for (const p of wiki) if (!known.has(norm(p.name))) { known.add(norm(p.name)); players.push(p); }
  const uniq = new Map(players.map(p => [`${p.id}|${p.teamId}`, p]));
  return { players: [...uniq.values()], arabs: [...arabs.values()], covered: covered.size, teams: Object.fromEntries(teams.map(({ l, team }) => [clubKey(team.displayName), [String(team.id), l.slug, team.displayName, l.cc, l.tier, team.logos?.[0]?.href || '', l.name]])) };
}
const PREFIX = `PREFIX wd: <http://www.wikidata.org/entity/> PREFIX wdt: <http://www.wikidata.org/prop/direct/> PREFIX p: <http://www.wikidata.org/prop/>
PREFIX ps: <http://www.wikidata.org/prop/statement/> PREFIX pq: <http://www.wikidata.org/prop/qualifier/> PREFIX skos: <http://www.w3.org/2004/02/skos/core#> PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#> PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>\n`;
async function sparql(q) {
  const errs = [];
  for (const base of ['https://query.wikidata.org/sparql', 'https://qlever.dev/api/wikidata', 'https://qlever.cs.uni-freiburg.de/api/wikidata']) {
    try {
      const r = await fetch(base, { method: 'POST', body: new URLSearchParams({ query: PREFIX + q }), signal: AbortSignal.timeout(65000), headers: { accept: 'application/sparql-results+json', 'user-agent': 'football-news-site/1.0' } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return (await r.json()).results.bindings;
    } catch (e) { errs.push(`${new URL(base).host}: ${e.message}`); }
  }
  throw new Error(errs.join(' | '));
}
// الدوريات الخمسة الكبرى مغطاة كاملة من ESPN، ونتائج ويكي بيانات فيها غالباً لاعبون يمثلون منتخبات أخرى
const BIG5 = ['Q9448', 'Q13394', 'Q324867', 'Q15804', 'Q82595'];
async function wikidata() {
  const rows = [];
  for (const prop of ['P27', 'P1532']) // الجنسية، ثم البلد الذي يمثله رياضياً
    try {
      rows.push(...await sparql(`SELECT ?p ?t ?iso ?start WHERE {
 ?p wdt:${prop} wd:Q1028 . ?p wdt:P106 wd:Q937857 . ?p wdt:P21 wd:Q6581097 . ?p p:P54 ?s . ?s ps:P54 ?t . ?s pq:P580 ?start .
 FILTER(?start >= "${now.getUTCFullYear() - 2}-07-01T00:00:00Z"^^xsd:dateTime) FILTER NOT EXISTS { ?s pq:P582 ?e }
 ?t wdt:P17 ?c . ?c wdt:P297 ?iso . FILTER(?iso != "MA") }`));
    } catch (e) { if (prop === 'P27') throw e; problems.push(`wikidata ${prop}: ${e.message}`); }
  rows.sort((a, b) => b.start.value.localeCompare(a.start.value));
  const qid = u => u.split('/').pop(), wd = l => [...new Set(l)].map(i => `wd:${i}`).join(' ');
  const teams = rows.map(b => qid(b.t.value)), league = {}, label = {};
  if (!rows.length) return [];
  for (const b of await sparql(`SELECT ?t ?l WHERE { VALUES ?t { ${wd(teams)} } ?t wdt:P118 ?l }`)) league[qid(b.t.value)] ||= qid(b.l.value);
  for (const b of await sparql(`SELECT ?e ?n WHERE { VALUES ?e { ${wd([...rows.map(b => qid(b.p.value)), ...teams, ...Object.values(league)])} } ?e rdfs:label ?n . FILTER(LANG(?n) = "en" || LANG(?n) = "ar" || LANG(?n) = "fr") }`))
    (label[qid(b.e.value)] ||= {})[b.n['xml:lang']] = b.n.value;
  const seen = new Map();
  for (const b of rows) {
    const id = qid(b.p.value), t = qid(b.t.value), P = label[id] || {}, T = label[t] || {}, L = label[league[t]] || {}, iso = b.iso.value.toLowerCase();
    const name = P.en || P.fr || P.ar, team = T.en || T.fr || T.ar;
    if (seen.has(id) || !name || !team || BIG5.includes(league[t])) continue;
    if (P.ar) names[name] = P.ar.replace(/_/g, ' ');
    if (T.ar) names[team] ||= T.ar;
    seen.set(id, { id, name, team, teamId: 'wd' + t, logo: '', slug: null, league: L.ar || L.en || 'دوري غير محدد', cc: iso === 'gb' ? 'gb-eng' : iso, tier: 0, pos: '', age: null, injured: false, src: 'wikidata', since: b.start.value.slice(0, 10) });
  }
  return [...seen.values()];
}

// ---------- المباريات ----------
const ymd = d => d.toISOString().slice(0, 10).replace(/-/g, '');
// معرّف كل بطولة في ESPN: يُجلب مرة واحدة ويُحفظ
async function leagueIds(meta) {
  meta.ids ||= {};
  const have = new Set(Object.values(meta.ids));
  await pool([...LEAGUES.map(l => l.slug).filter(Boolean), ...Object.keys(CUPS)].filter(s => !have.has(s)), 10, async slug => {
    const id = (await get(`${API}/${slug}/scoreboard`)).leagues?.[0]?.id;
    if (id) meta.ids[id] = slug;
  });
  return meta.ids;
}
// رقم المسابقة ← [الرمز، الاسم] ليعرض الموقع كل مباريات اليوم مرتبة حسب المسابقة
const slugNames = ids => Object.fromEntries(Object.entries(ids || {}).map(([id, s]) => [id, [s, LEAGUES.find(l => l.slug === s)?.name || CUPS[s] || '']]));
// لوغو كل بطولة من ESPN: يُجلب مرة واحدة
async function leagueLogos(logos) {
  await pool([...new Set([...LEAGUES.map(l => l.slug).filter(Boolean), ...Object.keys(CUPS), ...Object.values(LGS).flatMap(l => [l[1], l[2]?.[0]]), ...COMPS.flatMap(c => c[3].map(x => x[0]))])].filter(s => s && !(s in logos)), 8, async slug => {
    logos[slug] = (await get(`${API}/${slug}/scoreboard`)).leagues?.[0]?.logos?.[0]?.href || '';
  });
  return logos;
}
async function crawlMatches(players, old, meta) {
  const byTeam = {};
  for (const p of players) if (p.src === 'espn') (byTeam[p.teamId] ||= []).push(p);
  const ids = await leagueIds(meta);
  const nameOf = Object.fromEntries([...LEAGUES.filter(l => l.slug).map(l => [l.slug, l.name]), ...Object.entries(CUPS)]);
  const days = Array.from({ length: 11 }, (_, i) => ymd(new Date(+now + (i - 2) * DAY)));
  const ok = new Set(), events = [];
  await pool(days, 4, async day => {
    const j = await get(`${API}/all/scoreboard?dates=${day}&limit=900`);
    ok.add(day);
    for (const e of j.events || []) {
      const c = e.competitions?.[0]; if (!c) continue;
      const side = s => c.competitors.find(x => x.homeAway === s);
      const H = side('home'), W = side('away'); if (!H || !W) continue;
      const national = [H, W].some(x => x.team.displayName === 'Morocco');
      const pl = [H, W].flatMap(x => (byTeam[String(x.team.id)] || []).map(p => ({ id: p.id, name: p.name, team: String(x.team.id), injured: p.injured, nat: p.nat || 'ma' })));
      const slug0 = ids[e.uid?.match(/l:(\d+)/)?.[1]];
      // مباريات بلا لاعب عربي تُحفظ إن كانت مسابقتها معروفة، وتظهر فقط إذا وُجدت قناة ناقلة
      if (!pl.length && !national && !(slug0 && tvPage(slug0))) continue;
      const slug = ids[e.uid?.match(/l:(\d+)/)?.[1]] || 'all';
      const t = x => ({ id: String(x.team.id), name: x.team.displayName, logo: x.team.logo || x.team.logos?.[0]?.href || '', score: x.score ?? '' });
      events.push({ id: String(e.id), day, slug, league: nameOf[slug] || 'مسابقة أخرى', date: e.date, home: t(H), away: t(W), state: e.status.type.state, status: e.status.type.name, clock: e.status.displayClock || '',
        venue: c.venue?.fullName || e.venue?.displayName || '', national, players: pl, goals: goals(c, pl) });
    }
  });
  const prev = new Map(old.map(e => [e.id, e]));
  for (const e of events) if (prev.get(e.id)?.tv) e.tv = prev.get(e.id).tv;
  for (const e of old) if (!ok.has(e.day) && days.includes(e.day)) events.push(e);
  return [...new Map(events.map(e => [e.id, e])).values()].sort((a, b) => a.date.localeCompare(b.date));
}
const goals = (c, pl) => (c.details || []).filter(d => d.scoringPlay && !d.ownGoal).flatMap(d => {
  const s = d.athletesInvolved?.[0]; const p = s && pl.find(x => x.id === String(s.id));
  return p ? [{ id: p.id, name: p.name, team: p.team, min: d.clock?.displayValue || '' }] : [];
});

// ---------- القنوات بالرقم: من LiveOnSat كل 3 ساعات ----------
const LOS = 'https://liveonsat.com/';
const unent = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10)))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
function parseTv(page) {
  const out = []; let last;
  const clean = page.replace(/onmouseover="return overlib\([\s\S]*?\);"/g, '');
  for (const m of clean.matchAll(/background-color:#ffd379[^>]*>([^<]*)<\/div>|data-timestamp="(\d+)"|chan_live_\w+[^>]*>([^<]*)<\/a>/g)) {
    if (m[1] !== undefined) out.push(last = { teams: unent(m[1]).split(/ v /i).map(norm), t: 0, ch: [] });
    else if (m[2] && last) last.t = +m[2] * 1000;
    else if (m[3] && last) { const c = unent(m[3]).replace(/[([](?:[^)\]]*)[)\]]|\u{1F4FA}/gu, '').replace(/\b(HD|FHD)\b/g, '').replace(/\s+/g, ' ').trim(); if (c && !last.ch.includes(c)) last.ch.push(c); }
  }
  return out.filter(f => f.teams.length === 2 && f.t);
}
const GENERIC = new Set(['united', 'city', 'real', 'sporting', 'athletic', 'club', 'town', 'racing', 'sport', 'sports', 'royal', 'stade']);
const like = (a, b) => { const A = norm(a).split(' ').filter(w => w.length > 2), B = b.split(' '); return A.reduce((s, w) => s + (B.some(x => x === w || (w.length > 4 && x.length > 4 && (x.startsWith(w.slice(0, 5)) || w.startsWith(x.slice(0, 5))))) ? (GENERIC.has(w) ? .4 : 1) : 0), 0); };
async function crawlTv(matches, meta) {
  if (!FORCE && meta.tvAt && +now - +new Date(meta.tvAt) < 3 * 36e5 - 6e5) return;
  const soon = matches.filter(m => m.state !== 'post' && +new Date(m.date) < +now + 8 * DAY);
  const pages = [...new Set(soon.map(m => tvPage(m.slug)).filter(Boolean))];
  const fx = []; let ok = 0;
  for (const p of pages) { // صفحة واحدة في كل مرة حتى لا نثقل على الموقع
    try {
      let got = parseTv(await get(`${LOS}${p}.php`, 'text', 2));
      if (!got.length) { await new Promise(r => setTimeout(r, 6000)); got = parseTv(await get(`${LOS}${p}.php`, 'text', 2)); }
      if (!got.length) problems.push(`liveonsat ${p}: صفحة بلا مباريات`);
      fx.push(...got); ok++;
    } catch (e) { problems.push(`liveonsat ${p}: ${e.message}`); }
    await new Promise(r => setTimeout(r, 1200));
  }
  for (const m of soon) {
    const best = fx.filter(f => Math.abs(f.t - +new Date(m.date)) < 21 * 6e4).map(f => ({ f, h: like(m.home.name, f.teams[0]), a: like(m.away.name, f.teams[1]) }))
      .filter(x => Math.max(x.h, x.a) >= 1).sort((x, y) => (y.h + y.a) - (x.h + x.a) || y.f.ch.length - x.f.ch.length)[0];
    if (best?.f.ch.length) m.tv = best.f.ch;
  }
  if (ok) meta.tvAt = now.toISOString();
}

// ---------- الصور: لاعبون ومدربون من Wikimedia Commons (رخص حرة) ----------
const photos = await load('photos.json', {}); // الاسم ← اسم الملف، أو '' إن لم توجد صورة
async function findPhotos(list) {
  const todo = [...new Set(list)].filter(n => n && !(n in photos)).slice(0, 400);
  if (!todo.length) return;
  try {
    const lit = todo.map(n => `${JSON.stringify(n)}@en`).join(' ');
    const rows = await sparql(`SELECT ?n ?p ?i WHERE { VALUES ?n { ${lit} } VALUES ?job { wd:Q937857 wd:Q628099 } ?p rdfs:label|skos:altLabel ?n . ?p wdt:P106 ?job . ?p wdt:P18 ?i }`);
    todo.forEach(n => { photos[n] = ''; });
    const who = {};
    for (const b of rows) (who[b.n.value] ||= new Map()).set(b.p.value, b.i.value);
    for (const [n, m] of Object.entries(who)) if (m.size === 1) photos[n] = decodeURIComponent([...m.values()][0].split('/').pop());
  } catch (e) { problems.push(`photos: ${e.message}`); }
}
// ---------- الأخبار: ما راجعه صاحب الموقع ونشره فقط (scripts/newsroom.mjs يكتب المسودات) ----------
async function published(players, old) {
  if (!hasRepo) return old;
  try {
    const list = await issues(`state=all&labels=${encodeURIComponent(LABELS.live)}&sort=created&direction=desc`, 4);
    await findPhotos(list.map(i => i.meta.player || i.meta.person));
    return list.map(({ number, title, text, meta, closed_at }) => {
      const link = /^https:\/\/\S+$/.test(meta.photo || '') ? meta.photo : null, f = link ? null : meta.photo || photos[meta.player] || photos[meta.person];
      return { id: number, title, text, ...(meta.report && { report: true, tier: meta.tier, covers: meta.ids || [] }), nat: meta.nat || null, date: meta.publishedAt || closed_at, section: meta.section in SECTIONS ? meta.section : 'world', league: meta.league || null, video: /^[\w-]{11}$/.test(meta.video || '') ? meta.video : null, cat: meta.category || 'general', hot: !!meta.urgent, reviewed: !!meta.publishedAt,
        player: meta.player || null, playerAr: meta.player ? ar(meta.player) : null, sources: (meta.sources || []).map(x => ({ name: x.name, url: x.url })), pic: f ? { f } : null, img: link, age: meta.age || null, club: meta.club || null };
    }).sort((a, b) => b.date.localeCompare(a.date));
  } catch (e) { problems.push(`articles: ${e.message}`); return old; }
}

// ---------- التشغيل ----------
const meta = await load('meta.json', {});
let store = await load('players.json', { players: [] });
let arabStore = await load('arabs.json', { players: [] });
const today = now.toISOString().slice(0, 10);
// من لا تغطيهم ESPN: قوائم المنتخبات الـ22 (كل ثلاثة أيام) ومجموعة بيانات القيم السوقية (كل أسبوع)
const pros = await load('pros.json', { squads: {}, market: [] });
if (FORCE || !meta.prosAt || +now - new Date(meta.prosAt) > 72 * 36e5) {
  const got = await nationalSquads({ problems });
  const had = {}; for (const p of Object.values(pros.squads).flatMap(x => x.l)) if (p.ar != null) had[p.page || p.name] = p.ar;
  for (const p of Object.values(got).flatMap(x => x.l)) if (had[p.page || p.name] != null) p.ar = had[p.page || p.name];
  Object.assign(pros.squads, got); if (Object.keys(got).length >= 15) meta.prosAt = now.toISOString();
  await save('pros.json', pros);
}
let transfers = (await load('transfers.json', { list: [] })).list;
if (FORCE || !store.players.length || !arabStore.players.length || (meta.fullDay !== today && now.getUTCHours() >= 5)) {
  const r = await crawlPlayers(store.players, arabStore.players, [...Object.values(pros.squads).flatMap(x => x.l), ...pros.market]);
  if (r.covered > 20) { pros.teams = r.teams; await save('pros.json', pros); }
  const was = new Map([...store.players, ...arabStore.players].filter(p => p.src === 'espn').map(p => [p.id, p]));
  const moved = [...r.players, ...r.arabs].filter(p => p.src === 'espn' && was.has(p.id) && was.get(p.id).teamId !== p.teamId)
    .map(p => ({ id: p.id, name: p.name, nat: p.nat || 'ma', from: was.get(p.id).team, to: p.team, logo: p.logo, date: now.toISOString() }));
  transfers = [...moved, ...transfers.filter(t => !moved.some(m => m.id === t.id))].slice(0, 200);
  try { await save('talents.json', { updated: now.toISOString(), players: await youngTalents() }); } catch (e) { problems.push(`talents: ${e.message}`); }
  if (r.covered && r.arabs.length) { arabStore = { updated: now.toISOString(), players: r.arabs }; }
  if (r.players.length) { store = { updated: now.toISOString(), players: r.players }; if (r.covered) meta.fullDay = today; }
}
await squadNames(pros.squads, { problems });
for (const p of Object.values(pros.squads).flatMap(x => x.l)) if (p.ar) wikiNames[p.name] = p.ar;
{
  const extra = ['wikipedia', 'dataset'], espn = l => l.filter(p => !extra.includes(p.src));
  const add = (list, want) => {
    let out = espn(list);
    for (const [cc, { l, at }] of Object.entries(pros.squads)) if (want(cc)) out = mergePros(out, l, 'wikipedia', at).list;
    return mergePros(out, pros.market.filter(p => want(p.nat)), 'dataset', pros.marketAt).list.map(link);
  };
  // النادي موجود في ESPN: نربط اللاعب به ليظهر شعاره ومبارياته
  const link = p => { const t = extra.includes(p.src) && pros.teams?.[clubKey(p.team)]; return t && t[3] === p.cc ? { ...p, teamId: t[0], slug: t[1], team: t[2], tier: t[4], logo: t[5], league: t[6] } : p; };
  store.players = add(store.players, cc => cc === 'ma'); arabStore.players = add(arabStore.players, cc => cc !== 'ma');
}
const oldEvents = (await load('matches.json', { events: [] })).events;
let matches = await crawlMatches([...store.players, ...arabStore.players], oldEvents, meta);
// الدوريات العربية التي لا تغطيها ESPN
const rounds = await updateRounds(await load('rounds.json', {}), { now, budget: FORCE ? 240 : 40, problems });
await save('rounds.json', rounds);
const oldEv = new Map(oldEvents.map(e => [e.id, e]));
// نبقي القناة وما صححه المصدر الثاني (النتيجة ورابط التفاصيل)
const keep = m => { const o = oldEv.get(m.id); return !o ? m : { ...m, ...(o.tv && { tv: o.tv }), ...(o.ko && { ko: o.ko, ...(o.state === 'post' && m.state !== 'post' && { state: 'post', clock: o.clock, home: { ...m.home, score: o.home.score }, away: { ...m.away, score: o.away.score } }) }) }; };
matches = [...matches.filter(m => !/^(tsdb|ko-)/.test(m.id)), ...arabMatches(rounds, now).map(keep), ...oldEvents.filter(m => m.id.startsWith('ko-') && Math.abs(Date.parse(m.date) - now) < 12 * 864e5)].sort((a, b) => a.date.localeCompare(b.date));
await crawlTv(matches, meta);
await save('leagues.json', await leagueLogos(await load('leagues.json', {})));
await findPhotos([...STARS.map(s => s[0]), ...store.players.map(p => p.name)]);
await findPhotos(arabStore.players.map(p => p.name));
// نجم بلا صورة في ويكي بيانات: صورة مقالته في ويكيبيديا إن كانت حرة
for (const [n] of STARS.filter(([n]) => !photos[n])) {
  try {
    const j = await get(`https://en.wikipedia.org/w/api.php?${new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', redirects: '1', titles: n, prop: 'pageimages', piprop: 'name', pilicense: 'free' })}`);
    if (j.query.pages[0].pageimage) photos[n] = j.query.pages[0].pageimage;
  } catch (e) { problems.push(`star ${n}: ${e.message}`); }
}
// من بقي بلا صورة: صورة مقالته الحرة في ويكيبيديا، إن كان وصف المقالة يقول إنه لاعب كرة
const bare = [...store.players, ...arabStore.players].map(p => p.name).filter(n => !photos[n]);
for (let i = 0; i < Math.min(bare.length, 400); i += 40) {
  try {
    const batch = bare.slice(i, i + 40);
    const { query } = await get(`https://en.wikipedia.org/w/api.php?${new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', redirects: '1', titles: batch.join('|'), prop: 'pageimages|description', piprop: 'name', pilicense: 'free', pilimit: '50' })}`);
    const back = Object.fromEntries([...query.normalized || [], ...query.redirects || []].map(r => [r.to, r.from]));
    for (const pg of query.pages) if (pg.pageimage && /football|soccer/i.test(pg.description || '')) photos[back[pg.title] || pg.title] = pg.pageimage;
  } catch (e) { problems.push(`wiki photos: ${e.message}`); break; }
}
for (const p of arabStore.players) p.photo = photos[p.name] || '';
for (const p of store.players) p.photo = photos[p.name] || '';
await arabicNames([...arabStore.players.map(p => p.name), ...store.players.flatMap(p => [p.name, p.team]), ...matches.filter(m => m.players.length || m.tv).flatMap(m => [m.home.name, m.away.name])]);
for (const p of [...store.players, ...arabStore.players]) { p.ar = ar(p.name); p.teamAr = ar(p.team); }
for (const m of matches) { m.home.ar = ar(m.home.name); m.away.ar = ar(m.away.name); m.players.forEach(p => { p.ar = ar(p.name); }); m.goals.forEach(g => { g.ar = ar(g.name); }); }
const before = (await load('articles.json', { list: [] })).list;
const auto = await autoNews({ get, api: API, now, matches: matches.filter(m => m.players.length || m.national), arab: await load('arab.json', {}), old: before, problems });
await findPhotos(auto.flatMap(a => [a.player, a.star, ...a.cands || []]));
for (const a of auto.filter(a => !a.feed)) { const f = [a.player, a.star, ...a.cands || []].map(n => photos[n]).find(Boolean); a.pic = f ? { f } : null; }
// أخبار محررة في config/editorial.json، بنفس أعمدة ورقة News
const edited = newsItems(JSON.parse(await readFile(new URL('../config/editorial.json', import.meta.url), 'utf8')).map(r => ({ published: 'yes', ...r })), now, 'hand');
await findPhotos(edited.map(a => a.person));
for (const a of edited) if (!a.img && !a.pic && photos[a.person]) a.pic = { f: photos[a.person] };
const CLUBS = JSON.parse(await readFile(new URL('../site/teams-arab.json', import.meta.url), 'utf8'));
const TEAMS_AR = JSON.parse(await readFile(new URL('../site/teams-ar.json', import.meta.url), 'utf8'));
const latin = Object.keys(TEAMS_AR).sort((a, b) => b.length - a.length).map(k => [new RegExp(`(?<![A-Za-z])${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z])`, 'g'), TEAMS_AR[k]]);
const arabic = s => latin.reduce((t, [re, to]) => t.replace(re, to), s);
for (const n of auto) { if (!n.feed) { n.title = arabic(n.title); n.text = arabic(n.text); } }
// أخبار الصحافة العربية، وصورة اللاعب من كومنز إن ذُكر اسمه
const known = [...store.players, ...arabStore.players].map(p => [ar(p.name), p.name]).concat(STARS.map(s => [s[1], s[0]])).filter(([a, n]) => /\s/.test(a) && photos[n]);
const taken = new Map(auto.map(n => [n.id, n]));
for (const n of await feedNews({ now, problems })) {
  // الخبر المحفوظ من قبل يأخذ نص المصدر ورابطه الحاليين
  const old = taken.get(n.id);
  if (old) { if (old.feed) Object.assign(old, { title: n.title, text: n.text || old.text, sources: n.sources }); continue; }
  const p = known.find(([a]) => n.title.includes(a));
  auto.push({ ...n, pic: p ? { f: photos[p[1]] } : null });
}
let list = [...await published(store.players, before.filter(a => !a.auto && !a.sheet && !a.hand)), ...auto, ...edited];
// الأرشيف: الأخبار الآلية القديمة تبقى في الموقع (حتى 1500 خبر)
const current = new Set(list.map(n => n.id));
list.push(...before.filter(a => a.auto && !current.has(a.id)).slice(0, 1500));
list.sort((a, b) => b.date.localeCompare(a.date));
// لا عنوان يعد بفيديو غير موجود، ولا الخبر نفسه مرتين، ولا صفحة «أين تشاهد» بلا خبر
// الملخص الذي صار له تقرير كامل لا يظهر بجانبه
{ const covered = new Set(list.flatMap(n => n.covers || [])); list = list.filter(n => !(n.feed && covered.has(String(n.id).slice(2)))); for (const n of list) delete n.covers; }
for (const n of list) if (n.feed) n.text = tidy(n.text); // والمحفوظ من قبل أيضاً
for (const n of list) { if (n.feed) n.sources = n.sources.map(x => ({ ...x })); if (!n.video) n.title = unvideo(n.title); }
{ const all = list.length; let twins; list = list.filter(n => !hollow(n)); const thin = all - list.length; [list, twins] = dedupe(list); console.log(`أخبار مكررة دُمجت: ${twins} | بلا محتوى: ${thin}`); }
await save('players.json', store);
await save('arabs.json', arabStore);
for (const t of transfers) t.ar = ar(t.name);
await save('transfers.json', { list: transfers });
// ترتيب الدوريات العربية كل 6 ساعات، وقيم اللاعبين مرة في الأسبوع
const stale = (k, hours) => FORCE || !meta[k] || +now - new Date(meta[k]) > hours * 36e5;
if (stale('arabRun', 6)) { const arab = await arabLeagues({ now, old: await load('arab.json', {}), problems }); if (Object.keys(arab).length) { await save('arab.json', arab); meta.arabRun = now.toISOString(); } }
// المواهب من قوائم بطولات الناشئين: مرة كل أسبوع، وعند فشل صفحة نبقي ما سبق ونعيد المحاولة
if (stale('squadsAt', 24 * 7)) {
  const before = problems.length, squads = await squadTalents({ now, problems });
  if (squads.length) {
    const old = problems.length > before ? (await load('squads.json', { players: [] })).players : [];
    await save('squads.json', { updated: now.toISOString(), players: [...new Map([...old, ...squads].map(p => [p.id, p])).values()] });
    if (problems.length === before) meta.squadsAt = now.toISOString();
  }
}
// الترتيب المحسوب من النتائج يحل محل ويكيبيديا حين يكون أحدث
await save('arab.json', mergeTables(await load('arab.json', {}), rounds, { now, ar: (k, n) => CLUBS[k]?.[n] || n }));
// المواقع الرسمية تُقرأ كل ساعة وتحل محل جدول ويكيبيديا
if (stale('officialRun', 1)) { await save('arab.json', await official(await load('arab.json', {}), { now, problems })); meta.officialRun = now.toISOString(); }
{
  const arab = await load('arab.json', {}), games = await load('arabgames.json', {});
  await kooora({ arab, games, matches, old: oldEvents, meta, now, problems, nameOf: (k, n) => CLUBS[k]?.[n] || n });
  // أسماء الهدافين بالعربية
  const people = Object.values(arab).flatMap(x => [...x.scorers || [], ...x.assists || []]); await arabicNames(people.map(p => p.name)); for (const p of people) p.name = ar(p.name);
  await save('arab.json', arab); await save('arabgames.json', games);
}
if (stale('marketAt', 168) || (!pros.market.length && stale('marketTry', 12))) {
  meta.marketTry = now.toISOString();
  try {
    const l = await market(now); if (marketPros.length) { Object.assign(pros, { market: marketPros, marketAt: today }); await save('pros.json', pros); }
    if (l.length) {
      await findPhotos(l.map(p => p.name)); await arabicNames(l.map(p => p.name));
      for (const p of l) { p.photo = photos[p.name] || ''; p.ar = ar(p.name); }
      await save('market.json', { latest: l.map(p => p.date).sort().pop(), players: l }); meta.marketAt = now.toISOString();
    }
  } catch (e) { problems.push(`market: ${e.message}`); }
}
await save('matches.json', { updated: now.toISOString(), events: matches });
await save('stats.json', await matchStats({ old: await load('stats.json', {}), matches, games: await load('arabgames.json', {}), now, problems }));
// سياسة الصور (scripts/images.mjs): صورة الشخص موضوع الخبر، وإلا رسم أصلي بدل صورة عامة
const stadiums = JSON.parse(await readFile(new URL('../site/stadiums.json', import.meta.url), 'utf8')), gallery = await load('gallery.json', {});
{ const today = now.toISOString().slice(0, 10).replace(/-/g, '');
  list = [...new Map(list.map(n => [n.id, n])).values()].filter(n => !(/^a-day-/.test(n.id) && n.id.slice(6) > today)); } // لا يتكرر الخبر نفسه، ولا حصيلة ليوم لم يأت
const was = new Map(before.filter(a => a.pic?.v === VERSION).map(a => [a.id, a]));
for (const n of list) {
  const old = was.get(n.id);
  if (old && old.title === n.title && !n.img) n.pic = old.pic; // الصورة المختارة تثبت ولا تتبدل كل 20 دقيقة
  else if (n.auto && n.section !== 'moment' && n.section !== 'talent') n.pic = null;
}
const ids = await load('ids.json', {}); // الاسم ← معرّف ويكي بيانات
await identify(ids, [...store.players, ...arabStore.players], sparql, problems);
const drawn = await illustrate(list, { store: gallery, ids, squad: [...store.players, ...arabStore.players], stadiums, now, problems });
console.log(`صور الأخبار: ${list.filter(n => n.pic?.who).length} بصورة صاحب الخبر | جديد: ${drawn.todo} | رسم أصلي: ${drawn.none}`);
// أرشيف كل لاعب يُبنى على دفعات: بعض اللاعبين في كل تحديث، ثم المصور والرخصة لكل صورة
{
  const ours = [...store.players, ...arabStore.players].map(p => ({ q: drawn.dir.by.get(plainName(p.name))?.q || ids[p.name] || '', ar: p.ar || p.name, en: p.name, id: p.id, nat: p.nat || 'ma', club: p.teamAr || p.team, team: p.team, land: NATS_AR[p.nat || 'ma']?.land })).filter(p => p.q);
  await fillGallery(gallery, ours, now, problems, 75);
  // الصورة الرئيسية في ملف اللاعب جزء من أرشيفه أيضاً
  for (const p of ours) { const f = photos[p.en]?.replace(/_/g, ' '), g = gallery[p.q] ||= { l: [] }; if (f && !g.l.some(x => x.f === f)) g.l.push({ f, w: 0, h: 0, d: '', by: '', first: true, base: 1 }); }
  await enrichPhotos(gallery, { problems, LIC });
  const stars = [...new Map(list.filter(n => n.pic?.q).map(n => [n.pic.q, n.pic.who]))].map(([q, ar]) => ({ q, ar, en: '', land: drawn.dir.byId.get(q)?.land }));
  const people = shelf(gallery, [...ours, ...stars], clubNames({}, [...store.players, ...arabStore.players], ar));
  for (const n of list) { const x = n.pic?.q && gallery[n.pic.q]?.l.find(x => x.f === n.pic.f); if (x) { if (x.lic) n.pic.lic = x.lic; if (x.by) n.pic.by = x.by; } }
  await save('library.json', { updated: now.toISOString(), people });
  console.log(`أرشيف الصور: ${people.length} لاعباً، ${people.reduce((s, p) => s + p.l.length, 0)} صورة`);
}
await save('ids.json', ids);
await save('gallery.json', gallery);
// خلفية كل خبر من أرقام يوم نشره، تُكتب مرة واحدة ولا تتغير بعدها
{
  const old = new Map(before.filter(a => a.ctx).map(a => [a.id, a])), fresh = list.filter(n => !old.has(n.id) && +now - new Date(n.date) < 4 * 864e5 && !['moment', 'fans', 'talent'].includes(n.section) && !/^a-(tbl|day)/.test(n.id));
  const enrich = fresh.length ? enricher({ players: [...store.players, ...arabStore.players], arab: await load('arab.json', {}), tables: await standings(problems), matches, teamsAr: TEAMS_AR, clubs: CLUBS, rights: JSON.parse(await readFile(new URL('../site/rights.json', import.meta.url), 'utf8')), now }) : null;
  for (const n of list) { const o = old.get(n.id); if (o) { n.ctx = o.ctx; n.ctxAt = o.ctxAt; } const k = status(n); if (k) n.st = k; else delete n.st; }
  let done = 0; for (const n of fresh) { const c = enrich(n).filter(p => !n.text.includes(p)); if (c.length) { n.ctx = c; n.ctxAt = now.toISOString(); done++; } }
  console.log(`خلفية الأخبار: ${done} من ${fresh.length} جديدة`);
}
await save('articles.json', { updated: now.toISOString(), list });
await save('names.json', names);
await save('slugs.json', slugNames(meta.ids));
await save('logos.json', logos);
await save('photos.json', photos);
await save('countries.json', COUNTRIES.map(([cc, cont, ...ls]) => ({ cc, cont, leagues: ls.map(([name, slug]) => ({ name, slug })) })));
meta.updated = now.toISOString(); await save('meta.json', meta);
console.log(`لاعبون: ${store.players.length} | مباريات: ${matches.length} | أخبار منشورة: ${list.length} | بقنوات محددة: ${matches.filter(m => m.tv).length} | صور لاعبين: ${store.players.filter(p => p.photo).length}`);
if (problems.length) console.log(`تنبيهات (${problems.length}):\n` + problems.slice(0, 40).join('\n'));
if (!store.players.length) process.exit(1);
