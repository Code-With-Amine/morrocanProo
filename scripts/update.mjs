// يجلب اللاعبين والمباريات والأخبار ويكتبها في DATA_DIR. بدون أي مكتبة خارجية.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { COUNTRIES, LEAGUES, CUPS } from '../config/leagues.mjs';
import { AR_NAMES, AR_TEAMS, STRONG } from '../config/names.mjs';

const DIR = process.env.DATA_DIR || 'site/data';
const FORCE = process.env.FULL === '1';
const YT = process.env.YOUTUBE_API_KEY;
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
async function arabicNames(list) {
  const todo = [...new Set(list)].filter(n => n && !AR_NAMES[n] && !AR_TEAMS[n] && !names[n] && !/[\u0600-\u06ff]/.test(n));
  (await translate(todo, 'en')).forEach((t, i) => { if (t) names[todo[i]] = t; });
}
const ar = n => AR_NAMES[n] || AR_TEAMS[n] || names[n] || n;

// ---------- اللاعبون (مرة كل صباح) ----------
async function crawlPlayers(old) {
  const leagues = LEAGUES.filter(l => l.slug);
  const teams = [], covered = new Set();
  await pool(leagues, 6, async l => {
    const j = await get(`${API}/${l.slug}/teams?limit=100`);
    const ts = j.sports?.[0]?.leagues?.[0]?.teams || [];
    if (ts.length) covered.add(l.slug);
    ts.forEach(({ team }) => teams.push({ l, team }));
  });
  const failed = new Set(), players = [];
  await pool(teams, 10, async ({ l, team }) => {
    let j;
    try { j = await get(`${API}/${l.slug}/teams/${team.id}/roster`); } catch (e) { failed.add(String(team.id)); throw e; }
    for (const a of (j.athletes || []).flatMap(x => x.items || [x])) {
      const nat = [a.citizenship, a.citizenshipCountry?.name, a.flag?.alt].filter(Boolean).join('|');
      if (!/morocc/i.test(nat) && !(a.displayName in AR_NAMES && a.displayName !== 'Bono')) continue;
      players.push({ id: String(a.id), name: a.displayName, team: team.displayName, teamId: String(team.id), logo: team.logos?.[0]?.href || '',
        slug: l.slug, league: l.name, cc: l.cc, tier: l.tier, pos: a.position?.abbreviation || '', age: a.age || null,
        injured: (a.injuries || []).length > 0, src: 'espn' });
    }
  });
  // فشل جلب فريق لا يحذف لاعبيه
  for (const p of old) if (p.src === 'espn' && (failed.has(p.teamId) || !covered.has(p.slug)) && !players.some(q => q.id === p.id)) players.push(p);
  const wiki = await wikidata().catch(e => (problems.push(`wikidata: ${e.message}`), old.filter(p => p.src === 'wikidata')));
  const known = new Set(players.map(p => norm(p.name)));
  for (const p of wiki) if (!known.has(norm(p.name))) { known.add(norm(p.name)); players.push(p); }
  const uniq = new Map(players.map(p => [`${p.id}|${p.teamId}`, p]));
  return { players: [...uniq.values()], covered: covered.size };
}
const PREFIX = `PREFIX wd: <http://www.wikidata.org/entity/> PREFIX wdt: <http://www.wikidata.org/prop/direct/> PREFIX p: <http://www.wikidata.org/prop/>
PREFIX ps: <http://www.wikidata.org/prop/statement/> PREFIX pq: <http://www.wikidata.org/prop/qualifier/> PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#> PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>\n`;
async function sparql(q) {
  const errs = [];
  for (const base of ['https://query.wikidata.org/sparql', 'https://qlever.dev/api/wikidata', 'https://qlever.cs.uni-freiburg.de/api/wikidata']) {
    try {
      const r = await fetch(`${base}?query=${encodeURIComponent(PREFIX + q)}`, { signal: AbortSignal.timeout(65000), headers: { accept: 'application/sparql-results+json', 'user-agent': 'football-news-site/1.0' } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return (await r.json()).results.bindings;
    } catch (e) { errs.push(`${new URL(base).host}: ${e.message}`); }
  }
  throw new Error(errs.join(' | '));
}
// الدوريات الخمسة الكبرى مغطاة كاملة من ESPN، ونتائج ويكي بيانات فيها غالباً لاعبون يمثلون منتخبات أخرى
const BIG5 = ['Q9448', 'Q13394', 'Q324867', 'Q15804', 'Q82595'];
async function wikidata() {
  const rows = await sparql(`SELECT ?p ?t ?iso ?start WHERE {
 ?p wdt:P27 wd:Q1028 . ?p wdt:P106 wd:Q937857 . ?p wdt:P21 wd:Q6581097 . ?p p:P54 ?s . ?s ps:P54 ?t . ?s pq:P580 ?start .
 FILTER(?start >= "${now.getUTCFullYear() - 1}-06-01T00:00:00Z"^^xsd:dateTime) FILTER NOT EXISTS { ?s pq:P582 ?e }
 ?t wdt:P17 ?c . ?c wdt:P297 ?iso . FILTER(?iso != "MA") } ORDER BY DESC(?start)`);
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
      const pl = [H, W].flatMap(x => (byTeam[String(x.team.id)] || []).map(p => ({ id: p.id, name: p.name, team: String(x.team.id), injured: p.injured })));
      if (!pl.length && !national) continue;
      const slug = ids[e.uid?.match(/l:(\d+)/)?.[1]] || 'all';
      const t = x => ({ id: String(x.team.id), name: x.team.displayName, logo: x.team.logo || x.team.logos?.[0]?.href || '', score: x.score ?? '' });
      events.push({ id: String(e.id), day, slug, league: nameOf[slug] || 'مسابقة أخرى', date: e.date, home: t(H), away: t(W), state: e.status.type.state, status: e.status.type.name, clock: e.status.displayClock || '',
        venue: c.venue?.fullName || e.venue?.displayName || '', national, players: pl, goals: goals(c, pl) });
    }
  });
  for (const e of old) if (!ok.has(e.day) && days.includes(e.day)) events.push(e);
  return [...new Map(events.map(e => [e.id, e])).values()].sort((a, b) => a.date.localeCompare(b.date));
}
const goals = (c, pl) => (c.details || []).filter(d => d.scoringPlay && !d.ownGoal).flatMap(d => {
  const s = d.athletesInvolved?.[0]; const p = s && pl.find(x => x.id === String(s.id));
  return p ? [{ id: p.id, name: p.name, min: d.clock?.displayValue || '' }] : [];
});

// ---------- الأخبار ----------
const G = (q, hl, gl) => `https://news.google.com/rss/search?q=${encodeURIComponent(q + ' when:3d')}&hl=${hl}&gl=${gl}&ceid=${gl}:${hl}`;
const MA_FEEDS = [
  ['en', G('"Morocco international" OR "Moroccan international" football transfer OR injury OR goal', 'en', 'GB')],
  ['fr', G('"international marocain" football', 'fr', 'FR')], ['es', G('"internacional marroquí" fútbol', 'es', 'ES')],
  ['it', G('"nazionale marocchino" OR "calciatore marocchino" calcio', 'it', 'IT')], ['de', G('"marokkanischer Nationalspieler" OR "marokkanische Nationalspieler"', 'de', 'DE')],
  ['nl', G('"Marokkaans international" OR "Marokkaanse international" voetbal', 'nl', 'NL')], ['pt', G('"internacional marroquino" futebol', 'pt-PT', 'PT')],
  ['tr', G('"Faslı futbolcu" OR "Faslı oyuncu"', 'tr', 'TR')], ['ar', G('المحترفين المغاربة OR "الدولي المغربي" كرة القدم', 'ar', 'MA')]];
const STAR_FEEDS = [['en', 'en', 'GB'], ['fr', 'fr', 'FR'], ['es', 'es', 'ES'], ['it', 'it', 'IT'], ['de', 'de', 'DE']];
const WORLD_FEEDS = [['en', 'BBC Sport', 'https://feeds.bbci.co.uk/sport/football/rss.xml'],
  ['es', 'Marca', 'https://e00-marca.uecdn.es/rss/futbol.xml'], ['en', 'Sky Sports', 'https://www.skysports.com/rss/12040'], ['fr', "L'Équipe", 'https://dwh.lequipe.fr/api/edito/rss?path=/Football/'],
  ['en', '', G('football transfer OR "Champions League" OR "Premier League"', 'en', 'GB')]];
const unent = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10)))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const strip = s => unent(unent(s)).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
function parseRss(xml, lang, source) {
  return [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/g)].map(([x]) => {
    const tag = t => x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`))?.[1] || '';
    let title = strip(tag('title')); const src = source || strip(tag('source'));
    if (!source && src && title.endsWith(` - ${src}`)) title = title.slice(0, -src.length - 3);
    const link = strip(tag('link')) || strip(tag('guid'));
    const img = unent(x.match(/<(?:media:content|media:thumbnail|enclosure)[^>]*url="([^"]+)"/)?.[1] || '');
    const d = new Date(strip(tag('pubDate')));
    return { title, link, src, lang, img: /^https:/.test(img) ? img : '', date: isNaN(d) ? null : new Date(Math.min(+d, +now)).toISOString(), desc: source ? strip(tag('description')).slice(0, 220) : '' };
  }).filter(i => i.title && i.date && /^https?:/.test(i.link) && +now - +new Date(i.date) < 4 * DAY);
}
const CATS = [
  ['injury', /إصاب|يغيب|غياب|جراح|injur|bless|lesi|infortun|verletz|sakat/i], ['transfer', /انتقال|يوقع|توقيع|صفقة|إعارة|ميركاتو|عقد|transfer|mercato|sign(s|ed|ing)\b|loan|fich|cessi|prêt|wechsel/i],
  ['quote', /يصرح|تصريح|يقول|قال|يؤكد|مقابلة|حوار|interview|\bsays?\b|déclar|entrevista/i], ['goal', /هدف|يسجل|هاتريك|ثنائية|\bgoals?\b|\bbuteur|scores|\bgol/i]];
const BREAK = /عاجل|breaking|urgent|alerte|última hora|ultim'ora|eilmeldung|\bofficial\b|officiel|oficial|ufficiale|offiziell|رسمي[اً]*/i;
const isFootball = s => !/\b(NFL|NBA|basket|rugby|tennis|cricket|handball|futsal|women'?s|féminin\w*|femenin\w*)\b|\bbets?\b|betting|\bodds\b|pronosti|apuestas|كرة السلة|كرة اليد|السيدات/i.test(s);
const aboutMorocco = s => /maroc|morocc|marroqu|marocch|marokk|\bfasl|المغرب|مغرب|أسود الأطلس/i.test(s);

async function crawlNews(players, old) {
  const last = p => norm(p.name).split(' ').pop();
  const find = t => { const n = ` ${norm(t)} `; return players.find(p => n.includes(` ${norm(p.name)} `) || (STRONG.includes(last(p)) && n.includes(` ${last(p)} `)) || (names[p.name] || AR_NAMES[p.name] ? t.includes(ar(p.name)) : false)); };
  // تناوب على أسماء اللاعبين حتى تُغطى كلها خلال اليوم
  const order = [...new Set(players.map(p => p.name))].sort((a, b) => (b in AR_NAMES) - (a in AR_NAMES));
  const chunks = []; for (let i = 0; i < order.length; i += 8) chunks.push(order.slice(i, i + 8));
  const slot = Math.floor(+now / 12e5);
  const pick = chunks.length ? [chunks[slot % Math.min(4, chunks.length)], chunks[slot % chunks.length]] : [];
  const feeds = [...MA_FEEDS.map(([l, u]) => ({ l, u, kind: 'ma' })), ...pick.flatMap(c => STAR_FEEDS.map(([l, hl, gl]) => ({ l, u: G(c.map(n => `"${n}"`).join(' OR '), hl, gl), kind: 'name' }))),
    ...WORLD_FEEDS.map(([l, s, u]) => ({ l, s, u, kind: 'world' }))];
  const got = { ma: [], world: [] }; let alive = 0;
  await pool(feeds, 5, async f => {
    const items = parseRss(await get(f.u, 'text'), f.l, f.s); alive++;
    for (const it of items.slice(0, 40)) {
      if (!isFootball(it.title)) continue;
      const p = find(it.title); if (p) it.player = p.name;
      if ((f.kind === 'ma' && aboutMorocco(it.title)) || p) got.ma.push(it);
      if (f.kind === 'world') got.world.push(it);
    }
  });
  if (!alive) problems.push('news: لم يستجب أي مصدر');
  const out = {};
  for (const k of ['ma', 'world']) {
    const prev = old[k] || [], keys = new Set(prev.flatMap(i => [i.id, norm(i.orig)]));
    const fresh = [];
    for (const it of got[k].sort((a, b) => b.date.localeCompare(a.date))) {
      const id = createHash('sha1').update(it.link).digest('hex').slice(0, 12), t = norm(it.title);
      if (keys.has(id) || keys.has(t)) continue;
      keys.add(id); keys.add(t);
      fresh.push({ id, orig: it.title, desc: it.desc, link: it.link, src: it.src, lang: it.lang, img: it.img, date: it.date, player: it.player || null });
      if (fresh.length >= 80) break;
    }
    // العناصر التي فشلت ترجمتها سابقاً تُعاد
    const need = [...fresh, ...prev.filter(i => !i.title)];
    for (const lang of new Set(need.map(i => i.lang))) {
      const g = need.filter(i => i.lang === lang);
      if (lang === 'ar') { g.forEach(i => { i.title = i.orig; i.text = i.desc; }); continue; }
      const T = await translate(g.map(i => i.orig), lang), dl = g.filter(i => i.desc), D = await translate(dl.map(i => i.desc), lang);
      g.forEach((i, n) => { if (T[n]) i.title = T[n]; }); dl.forEach((i, n) => { if (D[n]) i.text = D[n]; });
    }
    need.forEach(i => { const s = `${i.orig} ${i.title || ''}`; i.cat = CATS.find(([, r]) => r.test(s))?.[0] || 'general'; i.hot = BREAK.test(s); });
    out[k] = [...fresh, ...prev].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 400);
  }
  return out;
}

// ---------- الفيديو (اختياري، يحتاج مفتاح YouTube مجاني) ----------
async function addVideos(list, meta) {
  if (!YT) return;
  const today = now.toISOString().slice(0, 10);
  if (meta.ytDay !== today) { meta.ytDay = today; meta.ytCount = 0; }
  for (const i of list.filter(i => i.player && ['quote', 'goal'].includes(i.cat) && i.video === undefined && +now - +new Date(i.date) < DAY).slice(0, 3)) {
    if (meta.ytCount >= 80) break; // 100 بحث في اليوم هو الحد المجاني
    meta.ytCount++;
    try {
      const j = await get(`https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&maxResults=5&order=relevance&publishedAfter=${new Date(+new Date(i.date) - 2 * DAY).toISOString()}&q=${encodeURIComponent(i.player + (i.cat === 'quote' ? ' interview' : ' goal'))}&key=${YT}`, 'json', 1);
      const l = norm(i.player).split(' ').pop();
      i.video = j.items?.find(v => norm(v.snippet.title).includes(l))?.id.videoId || null;
    } catch { problems.push('youtube: فشل البحث عن فيديو'); break; } // لا نطبع الرابط: فيه المفتاح
  }
}

// ---------- التشغيل ----------
const meta = await load('meta.json', {});
let store = await load('players.json', { players: [] });
const today = now.toISOString().slice(0, 10);
if (FORCE || !store.players.length || (meta.fullDay !== today && now.getUTCHours() >= 5)) {
  const r = await crawlPlayers(store.players);
  if (r.players.length) { store = { updated: now.toISOString(), players: r.players }; if (r.covered) meta.fullDay = today; }
}
const matches = await crawlMatches(store.players, (await load('matches.json', { events: [] })).events, meta);
await arabicNames([...store.players.flatMap(p => [p.name, p.team]), ...matches.flatMap(m => [m.home.name, m.away.name])]);
for (const p of store.players) { p.ar = ar(p.name); p.teamAr = ar(p.team); }
for (const m of matches) { m.home.ar = ar(m.home.name); m.away.ar = ar(m.away.name); m.players.forEach(p => { p.ar = ar(p.name); }); m.goals.forEach(g => { g.ar = ar(g.name); }); }
const news = await crawlNews(store.players, await load('news.json', {}));
news.ma.forEach(i => { if (i.player) i.playerAr = ar(i.player); });
await addVideos(news.ma, meta);
await save('players.json', store);
await save('matches.json', { updated: now.toISOString(), events: matches });
await save('news.json', { updated: now.toISOString(), ...news });
await save('names.json', names);
await save('countries.json', COUNTRIES.map(([cc, cont, ...ls]) => ({ cc, cont, leagues: ls.map(([name, slug]) => ({ name, slug })) })));
meta.updated = now.toISOString(); await save('meta.json', meta);
console.log(`لاعبون: ${store.players.length} | مباريات: ${matches.length} | أخبار المغاربة: ${news.ma.length} | أخبار عالمية: ${news.world.length}`);
if (problems.length) console.log(`تنبيهات (${problems.length}):\n` + problems.slice(0, 40).join('\n'));
if (!store.players.length && !news.world.length) process.exit(1);
