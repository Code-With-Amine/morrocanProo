// يملأ site/videos.json من YouTube Data API: فيديو واحد قابل للتضمين لكل عنوان (100 وحدة لكل بحث، 10000 مجاناً يومياً)
// المفتاح من متغير البيئة YOUTUBE_API_KEY، أو يضيفه الوسيط تلقائياً في بيئة التطوير
import fs from 'node:fs';
import { SEARCHES } from '../site/videos-list.js';
const file = new URL('../site/videos.json', import.meta.url);
const have = JSON.parse(fs.readFileSync(file, 'utf8'));
const key = process.env.YOUTUBE_API_KEY;
for (const [id, q] of SEARCHES) {
  if (have[id]?.length) continue;
  const u = new URL('https://www.googleapis.com/youtube/v3/search');
  u.search = new URLSearchParams({ part: 'snippet', type: 'video', videoEmbeddable: 'true', safeSearch: 'strict', maxResults: '3', q, ...(key ? { key } : {}) });
  const r = await fetch(u);
  if (!r.ok) { console.error('YouTube', r.status, (await r.text()).slice(0, 300)); break; }
  have[id] = (await r.json()).items.map(i => ({ v: i.id.videoId, t: i.snippet.title, c: i.snippet.channelTitle }));
  fs.writeFileSync(file, JSON.stringify(have, null, 1));
}
console.log(Object.keys(have).length, 'of', SEARCHES.length);
