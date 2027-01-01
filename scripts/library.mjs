import { createHash } from 'node:crypto';
// أرشيف الصور: لكل لاعب صوره المرخصة مصنفة حسب المناسبة والنادي أو المنتخب والتاريخ، مع المصور والرخصة
const plain = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').replace(/[ıİ]/g, 'i').replace(/ł/g, 'l').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const text = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&\w+;/g, ' ').replace(/\s+/g, ' ').trim();
// المنتخبات كما تكتب في أسماء الملفات
export const NATIONS = { morocco: 'المغرب', algeria: 'الجزائر', tunisia: 'تونس', egypt: 'مصر', 'saudi arabia': 'السعودية', qatar: 'قطر', 'united arab emirates': 'الإمارات', iraq: 'العراق', jordan: 'الأردن', syria: 'سوريا', lebanon: 'لبنان', palestine: 'فلسطين', libya: 'ليبيا', sudan: 'السودان', mauritania: 'موريتانيا', oman: 'عمان', kuwait: 'الكويت', bahrain: 'البحرين', yemen: 'اليمن', comoros: 'جزر القمر', somalia: 'الصومال', djibouti: 'جيبوتي',
  france: 'فرنسا', spain: 'إسبانيا', portugal: 'البرتغال', argentina: 'الأرجنتين', brazil: 'البرازيل', germany: 'ألمانيا', england: 'إنجلترا', belgium: 'بلجيكا', netherlands: 'هولندا', italy: 'إيطاليا', croatia: 'كرواتيا', poland: 'بولندا', norway: 'النرويج', uruguay: 'أوروغواي', colombia: 'كولومبيا', senegal: 'السنغال', nigeria: 'نيجيريا', turkey: 'تركيا' };
const has = (t, w) => ` ${t} `.includes(` ${w} `);
// نوع اللقطة من اسم الملف وتصنيفاته. ما لا دليل عليه يبقى «بورتريه» أو بلا نوع، بلا تخمين
export function kindOf(x, extra = '') {
  const own = plain(x.f.replace(/\.\w+$/, '')), all = `${own} ${plain(extra)}`;
  if (/\b(press conference|pressekonferenz|conference de presse|interview|rueda de prensa|media day)\b/.test(all)) return 'press';
  if (/\b(training|warm up|warming up|warmup|entrainement|entrenamiento|allenamento|aufwarmen|open training|trainingslager)\b/.test(all)) return 'training';
  if (/\b(celebrat\w*|celebration|parade|podium|trophy|champions parade|medal)\b/.test(own)) return 'joy';
  if (/\b(signing|presentation|unveil\w*|official portrait|headshot|teamfoto|portrait)\b/.test(own)) return 'official';
  if (/ (v|vs|versus|gegen|contre) /.test(` ${own} `) || /\b(match|matches|friendly|final|semi final|world cup|afcon|uecl|uel|ucl|cup of nations|league|ligue 1|bundesliga|serie a|eredivisie|liga)\b/.test(all)) return 'match';
  return x.h > x.w * 1.15 ? 'face' : '';
}
// أندية معروفة بأكثر من اسم، تُفحص قبل غيرها: «Inter Miami» ليس «Miami FC»
const FAMOUS = [['inter miami', 'إنتر ميامي'], ['al nassr', 'النصر'], ['al hilal', 'الهلال'], ['al ittihad', 'الاتحاد'], ['al ahli', 'الأهلي'], ['real madrid', 'ريال مدريد'], ['atletico madrid', 'أتلتيكو مدريد'], ['fc barcelona', 'برشلونة'], ['paris saint germain', 'باريس سان جيرمان'], ['psg', 'باريس سان جيرمان'], ['bayern', 'بايرن ميونخ'], ['borussia dortmund', 'بوروسيا دورتموند'], ['manchester city', 'مانشستر سيتي'], ['manchester united', 'مانشستر يونايتد'], ['man utd', 'مانشستر يونايتد'], ['liverpool', 'ليفربول'], ['chelsea', 'تشيلسي'], ['arsenal', 'أرسنال'], ['tottenham', 'توتنهام'], ['juventus', 'يوفنتوس'], ['inter mailand', 'إنتر ميلان'], ['inter milan', 'إنتر ميلان'], ['ac milan', 'ميلان'], ['napoli', 'نابولي'], ['ajax', 'أياكس'], ['galatasaray', 'غلطة سراي'], ['fenerbahce', 'فنربخشة']];
// المنتخب أو النادي الظاهر في اسم الملف أو تصنيفاته
export function teamOf(x, p, clubs, extra = '') {
  const own = plain(x.f), nats = Object.entries(NATIONS).filter(([en]) => has(own, en)), mine = nats.find(([en]) => NATIONS[en] === p.land);
  const club = FAMOUS.find(c => has(own, c[0])) || clubs.find(c => has(own, c[0])), cats = plain(extra);
  if (mine) return { s: 'n', t: mine[1] };
  if (club) return { s: 'c', t: club[1] };
  if (nats.length && /national|world cup|cup of nations/.test(`${own} ${cats}`) && /national football team/.test(cats)) { const n = Object.entries(NATIONS).find(([en]) => cats.includes(`${en} national football team`)); if (n) return { s: 'n', t: n[1] }; }
  const late = clubs.find(c => has(cats, `${c[0]} players`) || has(cats, `players of ${c[0]}`) || cats.includes(`at ${c[0]}`)); if (late) return { s: 'c', t: late[1] };
  return {};
}
// أسماء الأندية بالإنجليزية كما في قوائمنا، الأطول أولاً حتى لا يسبق «inter» اسم «inter miami»
export function clubNames(teams, players, ar) {
  const m = new Map(), put = (en, name) => { const k = plain(en).replace(/\b(fc|cf|afc|sc|ac|ssc|as|cd|ud|rcd|vfb|vfl|tsv|sv|1|club|de)\b/g, ' ').replace(/\s+/g, ' ').trim(); if (k.length > 3 && !NATIONS[k] && !/^(miami|paris|madrid|united|city|inter|milan|london|sporting)$/.test(k) && !m.has(k)) m.set(k, name); };
  for (const p of players) if (p.team) put(p.team, p.teamAr || ar(p.team));
  for (const t of Object.values(teams || {})) put(t[2], ar(t[2]));
  return [...m].sort((a, b) => b[0].length - a[0].length);
}
// المصور والرخصة والتاريخ والتصنيفات من صفحة الملف نفسها، خمسون ملفاً في الطلب
// رابط الملف كما يرد في البيانات المنظمة لكومنز
const address = f => { const n = f.replace(/ /g, '_'), h = createHash('md5').update(n).digest('hex'); return `https://upload.wikimedia.org/wikipedia/commons/${h[0]}/${h.slice(0, 2)}/${encodeURIComponent(n).replace(/[!'()*]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}?utm_source=commons.wikimedia.org&utm_campaign=cli&utm_content=original`; };
async function open(store, LIC, problems) {
  const by = new Map(); for (const x of Object.values(store).flatMap(g => g?.l || [])) if (!x.lic && !x.o) (by.get(x.f) || by.set(x.f, []).get(x.f)).push(x);
  const names = [...by.keys()].slice(0, 240);
  for (let i = 0; i < names.length; i += 60) {
    const part = names.slice(i, i + 60), back = new Map(part.map(f => [address(f), f]));
    try {
      const q = `PREFIX p: <http://www.wikidata.org/prop/> PREFIX pq: <http://www.wikidata.org/prop/qualifier/> PREFIX wdt: <http://www.wikidata.org/prop/direct/> PREFIX schema: <http://schema.org/> SELECT ?u ?by ?by2 ?lic ?w ?h ?d WHERE { VALUES ?u { ${[...back.keys()].map(u => `<${u}>`).join(' ')} } ?f schema:contentUrl ?u . OPTIONAL { ?f schema:width ?w } OPTIONAL { ?f schema:height ?h } OPTIONAL { ?f wdt:P275 ?lic } OPTIONAL { ?f wdt:P571 ?d } OPTIONAL { ?f p:P170 ?c . OPTIONAL { ?c pq:P2093 ?by } OPTIONAL { ?c pq:P4174 ?by2 } } }`;
      const r = await fetch('https://qlever.dev/api/wikimedia-commons', { method: 'POST', body: new URLSearchParams({ query: q }), signal: AbortSignal.timeout(40000), headers: { accept: 'application/sparql-results+json', 'user-agent': 'football-news-site/1.0' } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      for (const b of (await r.json()).results.bindings) for (const x of by.get(back.get(b.u.value)) || []) {
        x.by ||= (b.by || b.by2)?.value.replace(/^User:/, '').slice(0, 60) || ''; x.lic ||= LIC[b.lic?.value.split('/').pop()] || ''; x.w ||= +b.w?.value || 0; x.h ||= +b.h?.value || 0; x.d ||= b.d?.value.slice(0, 10) || ''; if (x.w && x.w < 400) x.gone = 1;
      }
      for (const f of part) for (const x of by.get(f)) x.o = 1;
    } catch (e) { problems.push(`رخص الصور: ${e.message}`); break; }
  }
}
export async function enrich(store, { problems, LIC = {}, limit = 10 }) {
  await open(store, LIC, problems);
  const need = Object.values(store).flatMap(g => g?.l || []).filter(x => !x.m && !(x.lic && x.by)), byFile = new Map();
  for (const x of need) (byFile.get(x.f) || byFile.set(x.f, []).get(x.f)).push(x);
  const names = [...byFile.keys()].slice(0, 50 * limit); let done = 0;
  for (let i = 0; i < names.length; i += 50) {
    try {
      const r = await fetch('https://commons.wikimedia.org/w/api.php', { method: 'POST', body: new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', titles: names.slice(i, i + 50).map(f => `File:${f}`).join('|'), prop: 'imageinfo', iiprop: 'extmetadata|size', iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl|DateTimeOriginal|Categories', maxlag: '5' }), signal: AbortSignal.timeout(25000), headers: { 'user-agent': 'football-news-site/1.0 (static site build)' } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      for (const pg of (await r.json()).query?.pages || []) {
        const e = pg.imageinfo?.[0]?.extmetadata, xs = byFile.get(pg.title.replace(/^File:/, '')) || []; if (!e) { if (pg.missing) xs.forEach(x => { x.gone = 1; }); continue; }
        for (const x of xs) { x.m = 1; x.w ||= pg.imageinfo[0].width; x.h ||= pg.imageinfo[0].height; if (x.w < 400) x.gone = 1; x.by ||= text(e.Artist?.value).replace(/^User:/, '').slice(0, 60); x.lic ||= text(e.LicenseShortName?.value).slice(0, 40); x.d ||= e.DateTimeOriginal?.value?.match(/(19|20)\d\d-\d\d-\d\d/)?.[0] || ''; x.c = text(e.Categories?.value).slice(0, 400); done++; }
      }
      await new Promise(ok => setTimeout(ok, 500));
    } catch (e) { problems.push(`بيانات صور كومنز: ${e.message}`); break; }
  }
  return done;
}
// معرّف ويكي بيانات لكل لاعب في الدليل: لا يُقبل الاسم المشترك بين أكثر من لاعب
export async function identify(ids, players, sparql, problems) {
  const todo = [...new Set(players.map(p => p.name))].filter(n => n && !(n in ids)).slice(0, 300); if (!todo.length) return 0;
  try {
    const rows = await sparql(`SELECT DISTINCT ?n ?p WHERE { VALUES ?n { ${todo.map(n => `${JSON.stringify(n)}@en`).join(' ')} } ?p rdfs:label|skos:altLabel ?n . ?p wdt:P106 wd:Q937857 }`), m = {};
    for (const b of rows) (m[b.n.value] ||= new Set()).add(b.p.value.split('/').pop());
    for (const n of todo) ids[n] = m[n]?.size === 1 ? [...m[n]][0] : '';
  } catch (e) { problems.push(`معرفات اللاعبين: ${e.message}`); }
  return todo.length;
}
// ملف الموقع: من له صور فقط. الصورة بلا رخصة معروفة لا تدخل الأرشيف
export function shelf(store, people, clubs) {
  const out = [], seen = new Set();
  for (const p of people) {
    if (!p.q || seen.has(p.q) || !store[p.q]?.l?.length) continue; seen.add(p.q);
    const l = store[p.q].l.filter(x => x.first && x.lic && !x.gone).map(x => ({ f: x.f, w: x.w, h: x.h, ...(x.d && { d: x.d }), ...(x.by && { by: x.by }), lic: x.lic, ...(kindOf(x, x.c) && { k: kindOf(x, x.c) }), ...teamOf(x, p, clubs, x.c) }));
    if (l.length) out.push({ q: p.q, ar: p.ar, en: p.en, ...(p.id && { id: p.id }), ...(p.nat && { nat: p.nat }), ...(p.club && { club: p.club }), l });
  }
  return out.sort((a, b) => b.l.length - a.l.length);
}
