// مواهب عربية صغيرة: من قوائم بطولات أقل من 17 سنة في ويكيبيديا، والأسماء العربية والصور من ويكي بيانات
const PAGES = ['2026 FIFA U-17 World Cup squads', '2026 U-17 Africa Cup of Nations squads', '2026 AFC U-17 Asian Cup squads'];
const NATIONS = { Morocco: 'ma', Egypt: 'eg', Algeria: 'dz', Tunisia: 'tn', 'Saudi Arabia': 'sa', Qatar: 'qa', 'United Arab Emirates': 'ae', Iraq: 'iq', Jordan: 'jo', Syria: 'sy', Lebanon: 'lb',
  Palestine: 'ps', Libya: 'ly', Sudan: 'sd', Yemen: 'ye', Oman: 'om', Kuwait: 'kw', Bahrain: 'bh', Mauritania: 'mr', Somalia: 'so', Djibouti: 'dj', Comoros: 'km' };
const POSN = { GK: 'G', DF: 'D', MF: 'M', FW: 'F' };
const UA = { 'user-agent': 'MoroccanProsSite/1.0 (static football site)' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const link = v => { const m = /\[\[([^\]|#]+)(?:\|([^\]]+))?\]\]/.exec(v || ''); return m ? { page: m[1].trim(), text: (m[2] || m[1]).trim() } : { page: '', text: String(v || '').replace(/\{\{[^}]*\}\}|'''?/g, '').trim() }; };
const field = (row, k) => new RegExp(`\\|\\s*${k}\\s*=\\s*((?:\\{\\{[^{}]*\\}\\}|\\[\\[[^\\]]*\\]\\]|[^|{}\\[\\]])*)`).exec(row)?.[1]?.trim() || '';

export function parseSquads(wikitext, tournament, now) {
  const out = [];
  for (const block of wikitext.split(/^===\s*(?=[^=])/m).slice(1)) {
    const cc = NATIONS[block.slice(0, block.indexOf('===')).trim()]; if (!cc) continue;
    for (const [row] of block.matchAll(/\{\{nat fs (?:g )?player(?:[^{}]|\{\{[^{}]*\}\})*\}\}/gi)) {
      const born = /\{\{birth date and age2?\|(?:\d{4}\|\d+\|\d+\|)?(\d{4})\|(\d+)\|(\d+)/i.exec(row); if (!born) continue;
      const dob = Date.UTC(+born[1], born[2] - 1, +born[3]), age = Math.floor((now - dob) / 31557600000);
      const name = link(field(row, 'name')), club = link(field(row, 'club'));
      if (!name.text || age > 17 || age < 13) continue;
      out.push({ id: `${cc}-${born[1]}${born[2]}${born[3]}-${name.text.toLowerCase().replace(/[^a-z]+/g, '')}`, cc, age, born: +born[1], name: name.text, page: name.page,
        club: club.text, clubPage: club.page, num: +field(row, 'no') || null, pos: POSN[field(row, 'pos')] || '', tournament });
    }
  }
  return out;
}

async function arabic(titles) {
  const out = new Map();
  for (let i = 0; i < titles.length; i += 60) {
    const values = titles.slice(i, i + 60).map(t => `${JSON.stringify(t)}@en`).join(' ');
    const q = `SELECT ?t ?ar ?img WHERE { VALUES ?t { ${values} } ?a schema:isPartOf <https://en.wikipedia.org/>; schema:name ?t; schema:about ?x. OPTIONAL { ?x rdfs:label ?ar FILTER(lang(?ar)="ar") } OPTIONAL { ?x wdt:P18 ?img } }`;
    const r = await fetch(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(q)}`, { headers: UA, signal: AbortSignal.timeout(40000) });
    if (!r.ok) throw new Error(`wikidata HTTP ${r.status}`);
    for (const b of (await r.json()).results.bindings) out.set(b.t.value, { ar: b.ar?.value || '', img: b.img ? decodeURIComponent(b.img.value.split('/Special:FilePath/')[1] || '') : '' });
    await sleep(1500);
  }
  return out;
}

export async function squadTalents({ now, problems }) {
  let players = [];
  for (const page of PAGES) {
    try {
      const get = () => fetch(`https://en.wikipedia.org/w/api.php?action=parse&format=json&redirects=1&prop=wikitext&page=${encodeURIComponent(page)}`, { headers: UA, signal: AbortSignal.timeout(30000) });
      let r = await get();
      if (r.status === 429) { await sleep(20000); r = await get(); }
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      players.push(...parseSquads((await r.json()).parse?.wikitext['*'] || '', page, +now));
    } catch (e) { problems.push(`wikipedia ${page}: ${e.message}`); }
    await sleep(3000);
  }
  players = [...new Map(players.map(p => [p.id, p])).values()];
  try {
    const names = await arabic([...new Set(players.flatMap(p => [p.page, p.clubPage]).filter(Boolean))]);
    for (const p of players) {
      const me = names.get(p.page), club = names.get(p.clubPage);
      if (me?.ar) p.ar = me.ar; if (me?.img) p.photo = me.img; if (club?.ar) p.club = club.ar;
    }
  } catch (e) { problems.push(e.message); }
  return players.map(({ page, clubPage, ...p }) => p);
}
