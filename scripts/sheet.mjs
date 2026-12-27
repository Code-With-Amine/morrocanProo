// قراءة قاعدة بيانات صاحب الموقع من Google Sheets (ورقتا News و Values)
import { createHash } from 'node:crypto';
import { csv } from './extra.mjs';
import { SECTIONS, LEAGUE_NEWS } from '../site/sections.js';

const yes = v => /^(yes|true|1|نعم)$/i.test(v.trim());
const youtube = v => v.match(/(?:youtu\.be\/|[?&]v=|shorts\/|embed\/)([\w-]{11})/)?.[1] || (/^[\w-]{11}$/.test(v) ? v : null);

async function tab(id, name, need) {
  const u = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(id)}/gviz/tq?${new URLSearchParams({ tqx: 'out:csv', headers: '1', sheet: name })}`;
  const r = await fetch(u, { signal: AbortSignal.timeout(20000) });
  if (!r.ok || !/csv/.test(r.headers.get('content-type') || '')) throw new Error(`${name}: HTTP ${r.status}، تأكد أن الورقة متاحة بالرابط`);
  const rows = csv(await r.text()).map(x => Object.fromEntries(Object.entries(x).map(([k, v]) => [k.trim().toLowerCase(), String(v).trim()])));
  // ورقة غير موجودة ترجع أول ورقة، لذلك نتحقق من العناوين
  if (rows.length && need.some(k => !(k in rows[0]))) throw new Error(`${name}: الأعمدة المطلوبة ${need.join(', ')}`);
  return rows;
}

export function newsItems(rows, now, kind = 'sheet') {
  const leagues = new Set(LEAGUE_NEWS.map(l => l[0]));
  return rows.filter(r => r.title && yes(r.published || '')).slice(-200).map(r => {
    const photo = r.photo || '', link = /^https:\/\/\S+$/.test(photo), section = r.section?.toLowerCase();
    const date = new Date(r.date || now);
    return { id: `${kind[0]}-${createHash('sha1').update(`${r.title}|${r.date}`).digest('hex').slice(0, 10)}`, [kind]: true, title: r.title.slice(0, 200), text: r.text || '',
      section: section in SECTIONS ? section : 'ma', league: leagues.has(r.league) ? r.league : null, video: youtube(r.video || ''), cat: r.cat || 'general', nat: r.nat || null, person: r.person || null, date: (Number.isNaN(+date) ? now : date).toISOString(),
      img: link ? photo : null, pic: photo && !link ? { f: photo.replace(/^File:/, '') } : null, sources: r.source ? [{ name: r.source, ...r.url ? { url: r.url } : {} }] : [] };
  });
}
export const values = rows => Object.fromEntries(rows.map(r => [r.player, Number(String(r.value).replace(/[^\d.]/g, ''))]).filter(([p, v]) => p && v > 0));

export async function readSheet(id, now) {
  return { news: newsItems(await tab(id, 'News', ['title', 'published']), now), values: values(await tab(id, 'Values', ['player', 'value'])) };
}
