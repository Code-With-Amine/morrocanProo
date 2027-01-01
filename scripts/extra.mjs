// بيانات إضافية: ترتيب وهدافو الدوريات العربية غير المتوفرة في ESPN (من ويكيبيديا)، وبورصة اللاعبين المغاربة
import { gunzipSync } from 'node:zlib';

// [عناوين المقال، الدولة في TheSportsDB]
const WIKI = {
  ma: [['Botola Pro', 'Botola'], 'Morocco'], eg: [['Egyptian Premier League'], 'Egypt'], sa: [[], 'Saudi Arabia'], qa: [['Qatar Stars League'], 'Qatar'], ae: [['UAE Pro League'], 'United Arab Emirates'],
  tn: [['Tunisian Ligue Professionnelle 1'], 'Tunisia'], dz: [['Algerian Ligue Professionnelle 1'], 'Algeria'], iq: [['Iraq Stars League', 'Iraqi Stars League', 'Iraqi Premier League'], 'Iraq'],
  jo: [['Jordanian Pro League'], 'Jordan'], ly: [['Libyan Premier League'], 'Libya'], sd: [['Sudan Premier League'], 'Sudan'], ye: [['Yemeni League'], 'Yemen'], sy: [['Syrian Premier League'], 'Syria'],
  lb: [['Lebanese Premier League'], 'Lebanon'], ps: [['West Bank Premier League'], 'Palestine'], kw: [['Kuwaiti Premier League', 'Kuwait Premier League'], 'Kuwait'], bh: [['Bahraini Premier League'], 'Bahrain'],
  om: [['Oman Professional League'], 'Oman'], mr: [['Ligue 1 (Mauritania)', 'Super D1'], 'Mauritania'], so: [['Somali First Division', 'Somali Premier League'], 'Somalia'], dj: [['Djibouti Premier League'], 'Djibouti'], km: [['Comoros Premier League'], 'Comoros'],
};
// دوريات شعارها في TheSportsDB قديم
const LOGO_PAGE = { eg: 'Egyptian Premier League' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
// نص ويكي ← نص عادي
export const plain = s => String(s || '').replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>|<!--[\s\S]*?-->/g, '')
  .replace(/\{\{sortname\|([^|}]*)\|([^|}]*)[^}]*\}\}/gi, '$1 $2').replace(/\{\{(?:flagicon|flag|fbaicon|nowrap begin|nowrap end)[^}]*\}\}/gi, '')
  .replace(/\{\{nowrap\|((?:[^{}]|\{\{[^}]*\}\})*)\}\}/gi, '$1').replace(/\{\{[^{}]*\}\}/g, '').replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1').replace(/'{2,}|<[^>]+>/g, '').trim();

export function parseTable(text) {
  const at = text.search(/#invoke:\s*[Ss]ports table/); if (at < 0) return [];
  const block = text.slice(at, at + 20000), p = {};
  for (const m of block.matchAll(/\|\s*([a-z_]+?\d*(?:_[A-Z0-9_]+)?)\s*=\s*((?:\[\[[^\]]*\]\]|\{\{(?:[^{}]|\{\{[^{}]*\}\})*\}\}|[^|\n}])*)/g)) p[m[1]] = m[2].trim();
  let codes = Object.keys(p).filter(k => /^team\d+$/.test(k)).sort((a, b) => a.slice(4) - b.slice(4)).map(k => p[k]);
  if (!codes.length) codes = (p.team_order || '').split(',').map(c => c.trim()).filter(Boolean);
  return codes.map(c => {
    const n = k => parseInt(p[`${k}_${c}`], 10) || 0, w = n('win'), d = n('draw'), l = n('loss'), gf = n('gf'), ga = n('ga');
    return { name: plain(p[`name_${c}`]) || c, p: w + d + l, w, d, l, gf, ga, gd: gf - ga, pts: 3 * w + d + n('adjust_points') };
  }).sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf);
}
export function parseScorers(text) {
  const h = text.match(/==+\s*(?:Top[ -]?(?:goal[ -]?)?scorers?|Goalscorers|Scoring)\s*==+/i); if (!h) return [];
  const table = text.slice(h.index + h[0].length).match(/\{\|[\s\S]*?\n\|\}/); if (!table) return [];
  const out = []; let goals = 0;
  for (const row of table[0].split(/\n\|-[^\n]*/).slice(1)) {
    const cells = row.split(/\n\s*[|!]|\|\|/).map(c => plain(c.replace(/^\s*[|!]?\s*(?:(?:rowspan|colspan|align|style|class|scope|data-sort-value)\s*=\s*"?[^"|]*"?\s*)+\|/i, '').replace(/^\s*[|!]/, ''))).filter(c => c && c !== '}');
    const nums = cells.filter(c => /^\d+$/.test(c)), words = cells.filter(c => !/^\d+\.?$|^=\d*$/.test(c));
    if (words.length < 2) continue;
    if (nums.length) goals = +nums[nums.length - 1];
    if (goals) out.push({ name: words[0], team: words[1], goals });
  }
  return out.sort((a, b) => b.goals - a.goals).slice(0, 15);
}

async function wiki(params) {
  const u = `https://en.wikipedia.org/w/api.php?${new URLSearchParams({ format: 'json', formatversion: '2', ...params })}`;
  for (let i = 0; ; i++) {
    const r = await fetch(u, { headers: { 'user-agent': 'MoroccanProsSite/1.0 (static football site)' }, signal: AbortSignal.timeout(20000) });
    if (r.status === 429 && i < 2) { await sleep((+r.headers.get('retry-after') || 20) * 1000); continue; }
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  }
}
// الأسماء العربية من روابط اللغات في ويكيبيديا
async function arabicTitles(text, names) {
  const links = {};
  for (const m of text.matchAll(/\[\[([^\]|#]+)(?:\|([^\]]*))?\]\]/g)) links[(m[2] || m[1]).trim()] ||= m[1].trim();
  const wanted = [...new Set(names.map(n => links[n]).filter(Boolean))], found = {};
  for (let i = 0; i < wanted.length; i += 50) {
    const j = await wiki({ action: 'query', titles: wanted.slice(i, i + 50).join('|'), prop: 'langlinks', lllang: 'ar', lllimit: '500', redirects: '1' });
    const back = {}; for (const x of [...j.query?.normalized || [], ...j.query?.redirects || []]) back[x.to] = back[x.from] || x.from;
    for (const p of j.query?.pages || []) if (p.langlinks?.[0]) found[back[p.title] || p.title] = p.langlinks[0].title.replace(/\s*\(.*\)$/, '');
    await sleep(1000);
  }
  return Object.fromEntries(names.map(n => [n, found[links[n]]]).filter(x => x[1]));
}
async function badge(country) {
  const r = await fetch(`https://www.thesportsdb.com/api/v1/json/123/search_all_leagues.php?${new URLSearchParams({ c: country, s: 'Soccer' })}`, { signal: AbortSignal.timeout(20000) });
  const l = (await r.json()).countries || [];
  return (l.find(x => x.intDivision === '1' && x.strGender !== 'Female' && x.strBadge) || l.find(x => x.strBadge && !/cup|women|2|futsal/i.test(x.strLeague)))?.strBadge || '';
}

export async function arabLeagues({ now, old, problems }) {
  const y = now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1, season = n => `${n}–${String(n + 1).slice(2)}`;
  const out = { ...old };
  for (const [key, [names, country]] of Object.entries(WIKI)) {
    if (!out[key]?.badge) try { const b = await badge(country); if (b) out[key] = { ...out[key], badge: b }; await sleep(2100); } catch (e) { problems.push(`badge ${country}: ${e.message}`); }
    if (LOGO_PAGE[key]) try {
      const p = (await wiki({ action: 'query', titles: LOGO_PAGE[key], prop: 'pageimages', piprop: 'original', pilicense: 'any', redirects: '1' })).query.pages[0];
      if (/logo|league/i.test(p.original?.source || '')) out[key] = { ...out[key], badge: p.original.source };
      await sleep(1500);
    } catch (e) { problems.push(`logo ${country}: ${e.message}`); }
    let done = false;
    for (const yr of [y, y - 1]) for (const name of names) {
      if (done) break;
      const title = `${season(yr)} ${name}`;
      try {
        const rev = (await wiki({ action: 'query', titles: title, prop: 'revisions', rvprop: 'content|timestamp', rvslots: 'main', redirects: '1' })).query?.pages?.[0]?.revisions?.[0], text = rev?.slots?.main?.content; await sleep(1500);
        if (!text) continue;
        const table = parseTable(text), scorers = parseScorers(text);
        if (!table.length) continue;
        const ar = await arabicTitles(text, [...table.map(t => t.name), ...scorers.flatMap(s => [s.name, s.team])]).catch(() => ({}));
        for (const t of table) if (ar[t.name]) t.ar = ar[t.name];
        for (const s of scorers) { if (ar[s.name]) s.name = ar[s.name]; s.team = ar[s.team] || s.team; }
        // ما جاء من مصدر أحدث في الموسم نفسه لا تعيده ويكيبيديا إلى الوراء
        const was = out[key]?.season === season(yr) ? out[key] : { badge: out[key]?.badge || '' }, games = t => (t || []).reduce((s, r) => s + r.p, 0), newer = games(was.table) > games(table);
        out[key] = { ...was, season: season(yr), title, ...(newer ? {} : { table, source: 'ويكيبيديا', at: now.toISOString(), asOf: rev.timestamp }),
          ...(was.scorersSource && was.scorersSource !== 'ويكيبيديا' ? {} : { scorers, scorersSource: 'ويكيبيديا', scorersAt: rev.timestamp, scorersSeason: season(yr) }) }; done = true;
      } catch (e) { problems.push(`wikipedia ${title}: ${e.message}`); }
    }
    if (!done && names.length) problems.push(`wikipedia: لا ترتيب لدوري ${country}`);
  }
  return out;
}

// قيم اللاعبين: من مجموعة transfermarkt-datasets المفتوحة (تقديرات Transfermarkt)
const DATA = 'https://pub-e682421888d945d684bcae8890b0ec20.r2.dev/data';
export function csv(text) {
  const rows = []; let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const head = rows.shift() || [];
  return rows.map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}
const download = async f => { const r = await fetch(`${DATA}/${f}.csv.gz`, { signal: AbortSignal.timeout(120000) }); if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`); return csv(gunzipSync(Buffer.from(await r.arrayBuffer())).toString()); };

const NATS = { Morocco: 'ma', Algeria: 'dz', Tunisia: 'tn', Egypt: 'eg', 'Saudi Arabia': 'sa', Jordan: 'jo', Iraq: 'iq', Qatar: 'qa', 'United Arab Emirates': 'ae', Libya: 'ly', Sudan: 'sd', Syria: 'sy', Lebanon: 'lb', Palestine: 'ps', Yemen: 'ye', Oman: 'om', Kuwait: 'kw', Bahrain: 'bh', Mauritania: 'mr', Somalia: 'so', Djibouti: 'dj', Comoros: 'km' };
// دوريات المجموعة ← بلدانها، لمعرفة من يلعب خارج بلده
const COMP_LAND = { GB1: 'gb-eng', ES1: 'es', IT1: 'it', L1: 'de', FR1: 'fr', PO1: 'pt', NL1: 'nl', BE1: 'be', TR1: 'tr', GR1: 'gr', SC1: 'gb-sct', DK1: 'dk', RU1: 'ru', UKR1: 'ua', SA1: 'sa', BRA1: 'br', MLS1: 'us', ARG1: 'ar', MEX1: 'mx', A1: 'at', C1: 'ch', PL1: 'pl', RSK1: 'kr', JAP1: 'jp', KR1: 'hr', SER1: 'rs', RO1: 'ro', SE1: 'se', NO1: 'no', TS1: 'cz', AUS1: 'au', CDLP: 'cl', COLP: 'co' };
const POSITION = { Goalkeeper: 'G', Defender: 'D', Midfield: 'M', Attack: 'F' };
export let marketPros = [];
export async function market(now = new Date()) {
  const rows = await download('players'), year = now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
  marketPros = rows.filter(p => NATS[p.country_of_citizenship] && +p.last_season >= year && p.current_club_name && COMP_LAND[p.current_club_domestic_competition_id]).map(p => {
    const born = /^\d{4}-\d\d-\d\d/.exec(p.date_of_birth || '')?.[0] || '';
    return { name: p.name, team: p.current_club_name, land: COMP_LAND[p.current_club_domestic_competition_id], pos: POSITION[p.position] || '', born, age: born ? Math.floor((now - new Date(born)) / 31557600000) : null, cm: +p.height_in_cm || null, caps: null, nat: NATS[p.country_of_citizenship] };
  });
  const all = rows.filter(p => NATS[p.country_of_citizenship] && +p.last_season >= 2025 && +p.market_value_in_eur > 0).sort((a, b) => b.market_value_in_eur - a.market_value_in_eur);
  const count = {}, players = all.filter(p => (count[p.country_of_citizenship] = (count[p.country_of_citizenship] || 0) + 1) <= (p.country_of_citizenship === 'Morocco' ? 200 : 50));
  const ids = new Set(players.map(p => p.player_id)), history = {};
  for (const v of await download('player_valuations')) if (ids.has(v.player_id)) (history[v.player_id] ||= []).push([v.date.slice(0, 10), +v.market_value_in_eur]);
  return players.map(p => {
    const h = (history[p.player_id] || []).sort((a, b) => a[0].localeCompare(b[0])), last = h[h.length - 1], prev = [...h].reverse().find(x => last && x[1] !== last[1]);
    return { id: p.player_id, cc: NATS[p.country_of_citizenship], name: p.name, team: p.current_club_name, value: last?.[1] || +p.market_value_in_eur, prev: prev?.[1] || null, date: last?.[0] || '' };
  }).sort((a, b) => b.value - a.value);
}
