// مركز البيانات: قوائم أندية الدوريات الكبرى من ESPN مرة في الأسبوع، وصور حرة من Wikimedia Commons.
// لا قيم سوقية ولا رواتب ولا عقود هنا: تُدخل من لوحة الإدارة بمصدرها.
import { readFile, writeFile } from 'node:fs/promises';
import { LEAGUES } from '../site/hub-core.js';

const OUT = 'site/data/hub.json', API = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const get = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(45000) }); if (!r.ok) throw new Error(`${r.status} ${u}`); return r.json(); };
const stat = (a, n) => a.statistics?.splits?.categories?.flatMap(c => c.stats).find(s => s.name === n)?.value ?? 0;

export const player = (a, club) => ({
  id: String(a.id), n: a.displayName, c: club, nat: a.citizenship || a.flag?.alt || '', born: String(a.dateOfBirth || '').slice(0, 10), age: a.age || 0,
  pos: a.position?.abbreviation || '', num: a.jersey || '', cm: a.height ? Math.round(a.height * 2.54) : 0,
  ap: stat(a, 'appearances'), g: stat(a, 'totalGoals'), as: stat(a, 'goalAssists'), sh: stat(a, 'totalShots'), yc: stat(a, 'yellowCards'), rc: stat(a, 'redCards'), sv: stat(a, 'saves'),
});

// انتقال رُصد: اللاعب نفسه صار في قائمة نادٍ آخر
export function moves(old, players, clubs, today) {
  const before = new Map((old.players || []).map(p => [p.id, p.c])), names = Object.fromEntries([...(old.clubs || []), ...clubs].map(c => [c.id, c.n]));
  const found = players.filter(p => before.has(p.id) && before.get(p.id) !== p.c)
    .map(p => ({ id: p.id, n: p.n, from: before.get(p.id), to: p.c, fromName: names[before.get(p.id)] || '', toName: names[p.c] || '', seen: today }));
  return [...found, ...old.moves || []].slice(0, 600);
}

async function photos(players, known) {
  const todo = players.filter(p => !(p.id in known) && p.born);
  for (let i = 0; i < todo.length; i += 300) {
    const part = todo.slice(i, i + 300);
    const q = `PREFIX wd: <http://www.wikidata.org/entity/> PREFIX wdt: <http://www.wikidata.org/prop/direct/> PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#> PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
SELECT ?n ?b ?i WHERE { VALUES ?n { ${part.map(p => `${JSON.stringify(p.n)}@en`).join(' ')} } ?p rdfs:label|skos:altLabel ?n . ?p wdt:P106 wd:Q937857 . ?p wdt:P569 ?b . ?p wdt:P18 ?i }`;
    const r = await fetch('https://qlever.dev/api/wikidata', { method: 'POST', body: new URLSearchParams({ query: q }), headers: { accept: 'application/sparql-results+json', 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(90000) });
    if (!r.ok) { console.error(`صور: ${r.status}`); return known; } // نكمل في المرة القادمة
    const rows = (await r.json()).results.bindings;
    // الصورة لا تُنسب إلا إذا تطابق الاسم وتاريخ الميلاد
    for (const p of part) {
      const hit = rows.find(x => x.n.value === p.n && x.b.value.slice(0, 10) === p.born);
      known[p.id] = hit ? decodeURIComponent(hit.i.value.split('/').pop()) : '';
    }
    await new Promise(ok => setTimeout(ok, 2000));
  }
  return known;
}

export async function run({ force = false } = {}) {
  const old = await readFile(OUT, 'utf8').then(JSON.parse).catch(() => ({}));
  if (!force && old.updated && Date.now() - Date.parse(old.updated) < 6 * 864e5) return 'حديث';
  const clubs = [], players = [], failed = [];
  for (const [slug] of LEAGUES) {
    let teams = [];
    try { teams = (await get(`${API}/${slug}/teams`)).sports?.[0]?.leagues?.[0]?.teams || []; } catch { failed.push(slug); }
    for (let i = 0; i < teams.length; i += 5) await Promise.all(teams.slice(i, i + 5).map(async ({ team }) => {
      try {
        const j = await get(`${API}/${slug}/teams/${team.id}/roster`), list = (j.athletes || []).flatMap(x => x.items || [x]);
        if (!list.length) return;
        clubs.push({ id: String(team.id), n: team.displayName, l: slug, logo: team.logos?.[0]?.href || '' });
        players.push(...list.map(a => player(a, String(team.id))));
      } catch { failed.push(String(team.id)); }
    }));
  }
  // نادٍ تعذر جلبه يحتفظ بقائمته السابقة
  for (const c of old.clubs || []) if (!clubs.some(x => x.id === c.id) && (failed.includes(c.id) || failed.includes(c.l))) { clubs.push(c); players.push(...old.players.filter(p => p.c === c.id)); }
  if (players.length < 500) throw new Error(`قوائم ناقصة: ${players.length}`);
  const uniq = [...new Map(players.map(p => [p.id, p])).values()];
  const known = Object.fromEntries((old.players || []).filter(p => p.ph !== undefined).map(p => [p.id, p.ph]));
  await photos(uniq, known).catch(() => {});
  for (const p of uniq) if (p.id in known) p.ph = known[p.id];
  const today = new Date().toISOString().slice(0, 10);
  await writeFile(OUT, JSON.stringify({ updated: today, since: old.since || today, clubs, players: uniq, moves: moves(old, uniq, clubs, today) }));
  return `${uniq.length} لاعباً في ${clubs.length} نادياً، صور ${uniq.filter(p => p.ph).length}`;
}
if (import.meta.url === `file://${process.argv[1]}`) console.log(await run({ force: process.argv.includes('--force') }));
