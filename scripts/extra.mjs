// بيانات إضافية: ترتيب وهدافو الدوريات العربية غير المتوفرة في ESPN (من ويكيبيديا)، وبورصة اللاعبين المغاربة
import { gunzipSync } from 'node:zlib';

const WIKI = {
  ma: ['Botola Pro', 'Botola'], eg: ['Egyptian Premier League'], qa: ['Qatar Stars League'], ae: ['UAE Pro League'],
  tn: ['Tunisian Ligue Professionnelle 1'], dz: ['Algerian Ligue Professionnelle 1'],
};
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

export async function arabLeagues({ now, old, problems }) {
  const y = now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1, season = `${y}–${String(y + 1).slice(2)}`;
  const out = { ...old };
  for (const [key, names] of Object.entries(WIKI)) {
    for (const name of names) {
      const title = `${season} ${name}`;
      try {
        const u = `https://en.wikipedia.org/w/api.php?${new URLSearchParams({ action: 'parse', page: title, prop: 'wikitext', format: 'json', formatversion: '2', redirects: '1' })}`;
        let r;
        for (let i = 0; i < 3; i++) {
          r = await fetch(u, { headers: { 'user-agent': 'MoroccanProsSite/1.0 (static football site)' }, signal: AbortSignal.timeout(20000) });
          if (r.status !== 429) break;
          await sleep((+r.headers.get('retry-after') || 20) * 1000);
        }
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const text = (await r.json()).parse?.wikitext; if (!text) continue;
        const table = parseTable(text), scorers = parseScorers(text);
        if (table.length) { out[key] = { season, title, table, scorers, at: now.toISOString() }; break; }
        problems.push(`wikipedia ${title}: لا يوجد جدول ترتيب`);
      } catch (e) { problems.push(`wikipedia ${title}: ${e.message}`); }
    }
    await sleep(2500);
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

export async function market() {
  const players = (await download('players')).filter(p => p.country_of_citizenship === 'Morocco' && +p.last_season >= 2025 && +p.market_value_in_eur > 0);
  const ids = new Set(players.map(p => p.player_id)), history = {};
  for (const v of await download('player_valuations')) if (ids.has(v.player_id)) (history[v.player_id] ||= []).push([v.date.slice(0, 10), +v.market_value_in_eur]);
  return players.map(p => {
    const h = (history[p.player_id] || []).sort((a, b) => a[0].localeCompare(b[0])), last = h[h.length - 1], prev = [...h].reverse().find(x => last && x[1] !== last[1]);
    return { id: p.player_id, name: p.name, team: p.current_club_name, value: last?.[1] || +p.market_value_in_eur, prev: prev?.[1] || null, date: last?.[0] || '' };
  }).sort((a, b) => b.value - a.value);
}
