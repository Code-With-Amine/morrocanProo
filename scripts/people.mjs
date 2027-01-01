// فهرس لاعبي ومدربي كرة القدم الذين لهم صورة حرة في ويكيميديا، مع أنديتهم الحالية للتأكد من هوية الشخص.
// يعمل مرة في الشهر (من update.yml) ويحفظ النتيجة في config/people.json حتى لا نثقل على الخوادم المجانية.
import { readFile, writeFile } from 'node:fs/promises';
const OUT = new URL('../config/people.json', import.meta.url);
const PRE = `PREFIX p: <http://www.wikidata.org/prop/> PREFIX ps: <http://www.wikidata.org/prop/statement/> PREFIX pq: <http://www.wikidata.org/prop/qualifier/> PREFIX wd: <http://www.wikidata.org/entity/> PREFIX wdt: <http://www.wikidata.org/prop/direct/> PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#> PREFIX wikibase: <http://wikiba.se/ontology#> `;
async function ask(q) {
  const r = await fetch('https://qlever.dev/api/wikidata', { method: 'POST', body: new URLSearchParams({ query: PRE + q }), signal: AbortSignal.timeout(90000), headers: { accept: 'application/sparql-results+json', 'user-agent': 'football-news-site/1.0' } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return (await r.json()).results.bindings.map(b => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value])));
}
export const PEOPLE = `SELECT ?p (SAMPLE(?a) AS ?ar) (SAMPLE(?e) AS ?en) (SAMPLE(?i) AS ?img) (MAX(?s) AS ?sl) WHERE { VALUES ?j { wd:Q937857 wd:Q628099 } ?p wdt:P106 ?j . ?p wdt:P18 ?i . ?p rdfs:label ?a . FILTER(LANG(?a)="ar") ?p rdfs:label ?e . FILTER(LANG(?e)="en") ?p wikibase:sitelinks ?s . ?p wdt:P569 ?b . FILTER(YEAR(?b)>=1955) FILTER(?s>=6) FILTER NOT EXISTS { ?p wdt:P570 ?d } } GROUP BY ?p`;
const member = (prop, who) => `SELECT ?p ?ar WHERE { ${who} ?p wdt:P18 ?i . ?p p:${prop} ?st . ?st ps:${prop} ?c . ?st pq:P580 ?since FILTER(YEAR(?since)>=${new Date().getUTCFullYear() - 5}) ?c rdfs:label ?ar FILTER(LANG(?ar)="ar") FILTER NOT EXISTS { ?st pq:P582 ?x } }`;
export const CLUBS = member('P54', '?p wdt:P106 wd:Q937857 . ?p wdt:P569 ?b FILTER(YEAR(?b)>=1984)'), COACHES = member('P6087', '?p wdt:P106 wd:Q628099 .');
// سطر لكل شخص: [الرقم، الاسم بالعربية، بالإنجليزية، الصورة، الشهرة، الأندية]
export function pack(people, clubs) {
  const id = u => u.split('/').pop(), at = {};
  for (const c of clubs) (at[id(c.p)] ||= new Set()).add(c.ar);
  return people.map(x => [id(x.p), x.ar, x.en, decodeURIComponent(x.img.split('/').pop()), +x.sl, [...at[id(x.p)] || []].join('|')]).sort((a, b) => b[4] - a[4] || a[0].localeCompare(b[0]));
}
if (process.argv[1]?.endsWith('people.mjs')) {
  try {
    const clubs = [...await ask(CLUBS), ...await ask(COACHES)], list = pack(await ask(PEOPLE), clubs), old = JSON.parse(await readFile(OUT, 'utf8')).length;
    if (list.length < old * 0.8) throw new Error(`النتيجة ناقصة: ${list.length} من ${old}`);
    await writeFile(OUT, `[\n${list.map(r => JSON.stringify(r)).join(',\n')}\n]\n`); console.log(`فهرس الأشخاص: ${list.length}`);
  } catch (e) { console.log(`بقي فهرس الأشخاص كما هو: ${e.message}`); }
}
