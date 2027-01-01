// SAT GUIDE: يقرأ ترددات القنوات الرياضية من صفحات الأقمار في KingOfSat مرة في الأسبوع.
// المصدر واحد، لذلك يبقى كل تردد «بانتظار التحقق» حتى يضيف المشرف مصدراً ثانياً.
import { readFile, writeFile } from 'node:fs/promises';
import { satSlug } from '../site/sat-core.js';

const OUT = 'site/data/sat-feeds.json', VERSION = 2; // يُرفع عند تغيير القنوات المأخوذة فتُعاد القراءة فوراً
const PAGES = [['pos-7W', 'nilesat'], ['pos-26E', 'arabsat'], ['pos-25.5E', 'eshail']];
const text = s => s.replace(/<br\s*\/?>/g, ', ').replace(/<[^>]+>/g, ' ').replace(/&deg;/g, '°').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const COUNTRY = { Qatar: 'قطر', 'Saudi Arabia': 'السعودية', 'United Arab Emirates': 'الإمارات', Egypt: 'مصر', Morocco: 'المغرب', Algeria: 'الجزائر', Tunisia: 'تونس', Libya: 'ليبيا', Jordan: 'الأردن', Oman: 'عُمان', Bahrain: 'البحرين', Kuwait: 'الكويت', Iraq: 'العراق', Palestine: 'فلسطين', Lebanon: 'لبنان', Sudan: 'السودان', Yemen: 'اليمن', Syria: 'سوريا', Mauritania: 'موريتانيا' };

export function parse(html, sat, page) {
  const out = [];
  for (const block of html.split('class="frequency-row"').slice(1)) {
    const td = [...block.split('</tr>')[0].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => text(m[1]));
    if (td.length < 9) continue;
    const [freq, pol] = td[2].split(' ');
    for (const [, row] of block.matchAll(/<tr data-channel-id="\d*">([\s\S]*?)<\/tr>/g)) {
      const cells = [...row.matchAll(/<td class="([^"]*)"[^>]*>([\s\S]*?)<\/td>/g)].map(m => [m[1].replace('w3-hide-small', '').trim(), m[2]]);
      const c = Object.fromEntries(cells);
      // MBC Action مصنفة عامة وتنقل مباريات
      if (!c.ch || !c.genre || (text(c.genre) !== 'Sport' && !/^MBC Action/i.test(text(c.ch)))) continue;
      const cas = text(cells.find(([, v]) => v.includes('encryption-label'))?.[1] || '');
      out.push({
        sat, page, freq: freq.replace(/\.00$/, ''), pol, beam: td[4], system: td[5], mod: td[6], sr: td[7], fec: td[8],
        name: text(c.ch), key: /title="Id: ([^"]*)"/.exec(c.ch)?.[1] || text(c.ch), country: text(c.pays || ''),
        enc: !cas ? '' : cas === 'Clear' ? 'fta' : 'encrypted', cas: cas === 'Clear' ? '' : cas,
        quality: /UHD|4K/.test(text(c.ch)) ? '4K' : /High Definition/.test(row) || / HD\b/.test(text(c.ch)) ? 'HD' : '',
      });
    }
  }
  return out;
}

// اسم القناة في المصدر ← قناتها في الدليل
export function channelFor(r) {
  const k = r.key.toUpperCase();
  let m;
  if ((m = /^BEIN SPORTS (\d)$/.exec(k))) return { id: `bein-sports-mena-${m[1]}` };
  if ((m = /^BEIN SPORTS EN (\d)$/.exec(k))) return { id: `bein-sports-mena-english-${m[1]}` };
  if (k === 'BEIN SPORTS FR 1') return { id: 'bein-sports-mena-french-1' };
  if (k.startsWith('BEIN')) {
    const name = r.name.replace(/ HD( (Arabic|EN))?$/, '').replace(/ HD /, ' ').replace(/^BeIN/i, 'beIN').replace(/SPORTS/, 'Sports');
    const fixed = k === 'BEIN SPORTS FR 2' ? 'beIN Sports MENA French 2' : k === 'BEIN SPORTS' ? 'beIN Sports' : name;
    return { id: satSlug(fixed), name: fixed, group: 'bein' };
  }
  const same = [[/^THMANYAH (\d|4K)/, x => ({ id: `thmanyah-${x[1].toLowerCase()}`, name: `Thmanyah ${x[1]}`, group: 'thmanyah' })], [/^ABU ?DHABI SPORTS? ?(\d)?/, x => x[1] ? { id: `abu-dhabi-sports-${x[1]}`, name: `Abu Dhabi Sports ${x[1]}`, group: 'adsports' } : { id: 'abu-dhabi-sports' }], [/^AL ?KASS/, () => ({ id: 'al-kass' })], [/^ARR?IADIA|^ARRIADIA/, () => ({ id: 'arryadia' })], [/^ON (TIME )?SPORTS?( HD)?$/, () => ({ id: 'on-sport' })], [/^JORDAN SPORT/, () => ({ id: 'jordan-sport' })]];
  const shown = r.name.replace(/ HD\b/g, '').replace(/^HD-/, '').trim();
  for (const [re, make] of same) { const x = re.exec(shown.toUpperCase()); if (x) return make(x); }
  const group = /^Sharjah/i.test(shown) ? 'sharjah' : /^Dubai/i.test(shown) ? 'dubai' : '';
  return { id: satSlug(shown), name: shown, ...(group && { group }) };
}

export function build(pages, old = {}, today) {
  const feeds = new Map(), channels = new Map();
  for (const r of pages) {
    const ch = channelFor(r), id = satSlug(`${ch.id} ${r.sat} ${r.freq} ${r.pol}`);
    if (ch.name) channels.set(ch.id, { ...ch, country: COUNTRY[r.country] || '' });
    const { name, key, country, page, ...f } = r;
    feeds.set(id, { id, channel: ch.id, ...f, checked: today, status: 'pending', sources: [`https://en.kingofsat.net/${page}`] });
  }
  // تردد اختفى من المصدر يُؤرشف ولا يُحذف
  for (const f of old.feeds || []) if (!feeds.has(f.id)) feeds.set(f.id, { ...f, status: 'archived' });
  for (const c of old.channels || []) if (!channels.has(c.id)) channels.set(c.id, c);
  return { v: VERSION, checked: today, source: 'KingOfSat', channels: [...channels.values()], feeds: [...feeds.values()] };
}

export async function run({ force = false } = {}) {
  const old = await readFile(OUT, 'utf8').then(JSON.parse).catch(() => ({}));
  if (!force && old.v === VERSION && old.checked && Date.now() - Date.parse(old.checked) < 6 * 864e5) return 'حديث';
  const rows = [];
  for (const [page, sat] of PAGES) {
    const r = await fetch(`https://en.kingofsat.net/${page}`, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; sat-guide)' }, signal: AbortSignal.timeout(90000) });
    if (!r.ok) throw new Error(`${page}: ${r.status}`);
    const found = parse(await r.text(), sat, page);
    // صفحة تغير شكلها لا يجوز أن تؤرشف كل الترددات
    if (!found.length) throw new Error(`${page}: لم تُقرأ القنوات`);
    rows.push(...found);
    await new Promise(ok => setTimeout(ok, 5000));
  }
  const out = build(rows, old, new Date().toISOString().slice(0, 10));
  await writeFile(OUT, JSON.stringify(out));
  return `${out.feeds.length} تردداً`;
}
if (import.meta.url === `file://${process.argv[1]}`) console.log(await run({ force: process.argv.includes('--force') }));
