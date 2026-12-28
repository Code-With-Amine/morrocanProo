// تحويل صفوف الأخبار المحررة إلى عناصر الموقع
import { createHash } from 'node:crypto';
import { SECTIONS, LEAGUE_NEWS } from '../site/sections.js';

const yes = v => /^(yes|true|1|نعم)$/i.test(v.trim());
const youtube = v => v.match(/(?:youtu\.be\/|[?&]v=|shorts\/|embed\/)([\w-]{11})/)?.[1] || (/^[\w-]{11}$/.test(v) ? v : null);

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
