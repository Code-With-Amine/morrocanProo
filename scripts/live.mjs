// YallahPro Live: يكتشف بثوث المباريات في القنوات الرسمية، ويتحقق من إذن التضمين والبلدان، ويسجل كل تحقق
// المصادر: site/live-sources.json مع ما تضيفه الإدارة. النتيجة: site/data/live.json
// مع YOUTUBE_API_KEY يعمل كل شيء آلياً. دونه تُقرأ خلاصات القنوات العامة وخدمة oEmbed، ولا تُعرف البلدان المسموح بها.
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { override, decide, videoId, channelId, handle, regions, stopMates } from '../site/live-rights.js';
const MIN = 6e4, HOUR = 60 * MIN, DAY = 24 * HOUR;

// ---------- قراءة العناوين ----------
const fold = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
// ما ليس مباراة كاملة لكرة القدم
const NOT = /highlight|ハイライト|하이라이트|melhores momentos|vertical|recap|press|preview|best of|all goals|interview|training|draw\b|podcast|reaction|watch ?along|warm ?up|e-?football|efootball|fifae|esport|e-?sports|futsal|beach|legends|classic|replay|re-?live|rewind|throwback|full match|simulat|radio|audio|commentary only|ملخص|مؤتمر|أهداف|اهداف|قرعة|استوديو|تحليل|إعادة|اعادة|كلاسيك|الصالات|الشاطئية|تدريب|résumé|conférence|resumen/i;
// نسخ التعليق المحلي تأتي بعد النسخة الأصلية لنفس المباراة
const ALT = /hindi|हिंदी|malayalam|മലയാളം|bangla|বাংলা|tamil|telugu/i;
const LIVE = /(^|[^\p{L}])(live|en direct|en vivo|ao vivo|بث مباشر|مباشر)([^\p{L}]|$)/iu;
const SIDE = /\s+(?:vs?\.?|x|×|ضد|contre|gegen)\s+/i;
export function readTitle(title) {
  if (NOT.test(title)) return { skip: true };
  const parts = String(title).split(/\s*[|｜•:]\s*|\s+[-–—]\s+/).map(s => s.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').replace(/^[^\p{L}\p{N}]*(live|en direct|en vivo|ao vivo|بث مباشر|مباشر)(?![\p{L}\p{N}])[^\p{L}\p{N}]*/iu, '').trim()).filter(Boolean);
  for (const p of parts) {
    const t = p.split(SIDE);
    if (t.length !== 2) continue;
    const [home, away] = t.map(x => x.replace(/^(مباراة|بث مباشر|live)\s+/i, '').replace(/[([].*$/, '').trim());
    if (home.length > 1 && away.length > 1 && home.length < 45 && away.length < 45) return { home, away, rest: parts.filter(x => x !== p).join('، ').slice(0, 80) };
  }
  return {};
}
// لواحق لا تميز نادياً عن آخر؛ أما «يونايتد» و«سيتي» و«ريال» فتبقى شرطاً حتى لا نخلط بين ناديين من مدينة واحدة
const WEAK = new Set('club football the نادي النادي fc sc cf ac afc sk ec'.split(' '));
const words = s => fold(s).split(' ').filter(w => w.length > 1);
// هل يذكر النص هذا الفريق؟ كل كلمات الاسم المميزة يجب أن تظهر
export const names = (team, text) => {
  const t = new Set(words(text));
  return [team.name, team.ar].filter(Boolean).some(n => { const all = words(n), strong = all.filter(w => !WEAK.has(w)); const need = strong.length ? strong : all; return need.length > 0 && need.every(w => t.has(w)) && (strong.length > 0 || all.length > 1); });
};
export function fixtureOf(title, start, matches) {
  const near = matches.filter(m => Math.abs(Date.parse(m.date) - start) <= 75 * MIN && names(m.home, title) && names(m.away, title));
  return near.length === 1 ? near[0] : null;
}

// ---------- قرار القبول الآلي ----------
// item: عنصر videos.list من YouTube Data API
export function fromApi(item, source, matches, now) {
  const s = item.snippet, l = item.liveStreamingDetails;
  if (!l || !['live', 'upcoming'].includes(s.liveBroadcastContent)) return null;
  const start = Date.parse(l.actualStartTime || l.scheduledStartTime);
  if (!(start > now - 5 * HOUR && start < now + 14 * DAY)) return null; // القنوات التي تبث على مدار الساعة ليست مباريات
  const t = readTitle(s.title); if (t.skip) return null;
  const m = fixtureOf(s.title, Date.parse(l.scheduledStartTime || l.actualStartTime), matches);
  if (!m && !t.home) return null;
  const r = item.contentDetails?.regionRestriction || {}, pub = item.status.privacyStatus === 'public', embed = item.status.embeddable === true && pub;
  // فيديو من قناة غير القناة المسجلة لا يُقبل أبداً
  if (source.channel && s.channelId !== source.channel) return null;
  const sure = source.auto !== false && source.rights && source.rights !== 'unverified';
  return { id: `yt-${item.id}`, v: item.id, source: source.id, title: s.title.slice(0, 160), start: new Date(start).toISOString(), state: s.liveBroadcastContent, match: m?.id || '', home: m ? '' : t.home, away: m ? '' : t.away, comp: m ? '' : source.comp || t.rest || source.name,
    embed, allow: (r.allowed || []).map(c => c.toLowerCase()), block: (r.blocked || []).map(c => c.toLowerCase()), status: sure && pub ? 'on' : 'pending', checked: new Date(now).toISOString() };
}
// دون مفتاح: نعتمد على مباراة معروفة. يُنشر البث فقط إذا وصفه صاحبه بأنه مباشر وأكدت خدمة oEmbed الرسمية إذن التضمين، والباقي ينتظر المراجعة
export function fromFeed(e, source, matches, now) {
  const t = readTitle(e.title), at = Date.parse(e.published); if (t.skip || !(at > now - 4 * DAY)) return null;
  const m = matches.find(m => m.state !== 'post' && Date.parse(m.date) > now - 3 * HOUR && Date.parse(m.date) < now + 4 * DAY && at < Date.parse(m.date) + 30 * MIN && names(m.home, e.title) && names(m.away, e.title));
  return m ? { id: `yt-${e.v}`, v: e.v, source: source.id, title: e.title.slice(0, 160), start: m.date, state: 'upcoming', match: m.id, home: '', away: '', comp: '', status: 'pending', checked: new Date(now).toISOString() } : null;
}

// ---------- الجلب ----------
const unent = s => s.replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
export async function discover({ base, hand = {}, old = {}, matches, key, now = Date.now(), get = fetch, problems = [] }) {
  const log = [...(old.log || [])], iso = new Date(now).toISOString();
  const note = (id, name, text) => { const last = log.find(l => l.id === id); if (!last || last.text !== text || now - Date.parse(last.at) > DAY) log.unshift({ at: iso, id, name: String(name || '').slice(0, 120), text }); };
  const sources = override(base, hand.sources).map(s => ({ ...s, ...(s.kind === 'tv' ? { ok: old.sources?.find(x => x.id === s.id)?.ok, seen: old.sources?.find(x => x.id === s.id)?.seen } : { channel: channelId(s.channel || s.url) || old.sources?.find(x => x.id === s.id && x.url === s.url)?.channel || '' }) }));
  const api = async (path, q) => {
    const r = await get(`https://www.googleapis.com/youtube/v3/${path}?${new URLSearchParams({ ...q, key })}`, { signal: AbortSignal.timeout(20000) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(`YouTube ${path}: HTTP ${r.status} ${j.error?.errors?.[0]?.reason || ''}`), { status: r.status });
    return j;
  };
  const yt = sources.filter(s => s.kind === 'youtube' && s.status !== 'off');
  const found = new Map(), done = new Set(), prev = old.streams || [];
  let suggested = old.suggested || [], searchedAt = old.searchedAt || '';
  if (key) {
    for (const s of yt.filter(s => !s.channel && handle(s.url))) {
      try { s.channel = (await api('channels', { part: 'id', forHandle: `@${handle(s.url)}` })).items?.[0]?.id || ''; if (!s.channel) problems.push(`قناة غير موجودة: ${s.name}`); } catch (e) { problems.push(e.message); }
    }
    const want = new Map(); // الفيديو ← المصدر
    for (const s of yt.filter(s => s.channel)) {
      try { for (const i of (await api('playlistItems', { part: 'contentDetails', maxResults: '50', playlistId: `UU${s.channel.slice(2)}` })).items || []) want.set(i.contentDetails.videoId, s); done.add(s.id); }
      catch (e) { problems.push(`${s.name}: ${e.message}`); }
    }
    // ما سُجل سابقاً أو أضافته الإدارة يُتحقق منه في كل مرة
    for (const x of [...prev, ...(hand.streams || [])]) { const v = x.v || videoId(x.url); if (v && !want.has(v)) want.set(v, sources.find(s => s.id === x.source) || { id: x.source || '' }); }
    const ids = [...want.keys()], seen = new Set();
    for (let i = 0; i < ids.length; i += 50) {
      const part = ids.slice(i, i + 50);
      try {
        for (const item of (await api('videos', { part: 'snippet,status,contentDetails,liveStreamingDetails', id: part.join(','), maxResults: '50' })).items || []) {
          seen.add(item.id);
          const byHand = (hand.streams || []).find(x => (x.v || videoId(x.url)) === item.id), x = fromApi(item, want.get(item.id), matches, now);
          if (x) found.set(x.id, x);
          // بث أضافته الإدارة: إذن التضمين عند صاحبه يغلب دائماً
          if (byHand) { const r = item.contentDetails?.regionRestriction || {}; found.set(byHand.id, { ...x, embed: item.status.embeddable === true && item.status.privacyStatus === 'public', allow: (r.allowed || []).map(c => c.toLowerCase()), block: (r.blocked || []).map(c => c.toLowerCase()), state: item.liveStreamingDetails?.actualEndTime ? 'ended' : item.snippet.liveBroadcastContent === 'live' ? 'live' : 'upcoming', checked: iso, id: byHand.id }); }
        }
        // حُذف أو صار خاصاً
        for (const v of part) if (!seen.has(v)) for (const x of [...prev, ...(hand.streams || [])].filter(x => (x.v || videoId(x.url)) === v)) { found.set(x.id, { ...x, embed: false, status: 'off', checked: iso }); note(x.id, x.title, 'حُذف الفيديو أو صار خاصاً: أوقف البث'); }
      } catch (e) { problems.push(e.message); for (const x of prev.filter(x => part.includes(x.v))) found.set(x.id, x); }
    }
    for (const x of prev) if (!done.has(x.source) && !found.has(x.id) && !seen.has(x.v)) found.set(x.id, x);
    // قنوات جديدة تبث مباريات الآن: تُقترح على الإدارة فقط ولا تظهر للزوار
    if (now - Date.parse(searchedAt || 0) > 6 * HOUR) {
      searchedAt = iso; const known = new Set(sources.map(s => s.channel)), dropped = new Set(sources.filter(s => s.status === 'off').map(s => s.channel));
      for (const q of ['football federation live match', 'football league official live match', 'الاتحاد كرة القدم بث مباشر مباراة']) {
        try { for (const i of (await api('search', { part: 'snippet', type: 'video', eventType: 'live', videoEmbeddable: 'true', maxResults: '25', q })).items || []) { const c = i.snippet.channelId; if (known.has(c) || dropped.has(c) || readTitle(unent(i.snippet.title)).skip || !readTitle(unent(i.snippet.title)).home) continue; known.add(c); suggested = [{ channel: c, name: unent(i.snippet.channelTitle), title: unent(i.snippet.title).slice(0, 120), at: iso }, ...suggested.filter(x => x.channel !== c)]; } }
        catch (e) { problems.push(e.message); break; }
      }
      suggested = suggested.filter(x => now - Date.parse(x.at) < 14 * DAY).slice(0, 30);
    }
    suggested = suggested.filter(x => !sources.some(s => s.channel === x.channel));
  } else {
    await Promise.all(yt.filter(s => s.channel).map(async s => {
      try {
        const r = await get(`https://www.youtube.com/feeds/videos.xml?channel_id=${s.channel}`, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(`HTTP ${r.status}`);
        for (const [, e] of (await r.text()).matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
          const x = fromFeed({ v: e.match(/<yt:videoId>([\w-]{11})</)?.[1], title: unent(e.match(/<title>([^<]*)</)?.[1] || ''), published: e.match(/<published>([^<]*)</)?.[1] }, s, matches, now);
          if (x?.v) found.set(x.id, x);
        }
        // الخلاصة تضم آخر 15 فيديو فقط، فنعيد فحص البث المعروف حتى لو خرج منها
        for (const x of prev.filter(x => x.source === s.id && !found.has(x.id) && Date.parse(x.start) > now - 4 * HOUR)) found.set(x.id, { ...x, checked: iso });
        for (const x of [...found.values()].filter(x => x.source === s.id)) {
          const e = await get(`https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${x.v}`, { signal: AbortSignal.timeout(15000) });
          if (e.ok) x.embed = true; else if ([401, 403, 404].includes(e.status)) x.embed = false;
          x.geo = 'unknown';
          if (x.embed && LIVE.test(x.title) && s.auto !== false && s.rights && s.rights !== 'unverified') x.status = 'on';
        }
      } catch (e) { problems.push(`قناة ${s.name}: ${e.message}`); }
    }));
  }
  // روابط القنوات المفتوحة: رابط ميت لا يظهر
  await Promise.all(sources.filter(s => s.kind === 'tv' && s.url && !(now - Date.parse(s.seen) < DAY)).map(async s => {
    try { const r = await get(s.url, { signal: AbortSignal.timeout(15000) }); s.ok = ![404, 410].includes(r.status); } catch (e) { s.ok = e.cause?.code !== 'ENOTFOUND'; }
    s.seen = iso; note(s.id, s.name, s.ok ? 'رابط المصدر الرسمي يعمل' : 'رابط المصدر لا يعمل: أُخفي'); if (!s.ok) problems.push(`رابط ${s.name} لا يعمل`);
  }));
  const byMatch = new Map(matches.map(m => [m.id, m]));
  const streams = stopMates(override([...found.values()], (hand.streams || []).map(x => ({ ...x, v: x.v || videoId(x.url) }))).map(x => { const f = found.get(x.id); return f?.embed === false ? { ...x, embed: false, status: f.status === 'off' ? 'off' : x.status } : x; }))
    .filter(x => { const t = Date.parse(x.start || byMatch.get(x.match)?.date); return !(t < now - DAY); }).sort((a, b) => String(a.start).localeCompare(String(b.start)) || ALT.test(a.title) - ALT.test(b.title));
  for (const x of streams) {
    const d = decide(x, sources.find(s => s.id === x.source), now), g = regions(x, sources.find(s => s.id === x.source));
    note(x.id, x.title || x.id, `${{ embed: 'يُعرض داخل الموقع', link: 'رابط رسمي فقط', none: 'غير منشور' }[d.mode]}: ${d.why}${g.allow.length ? `. مسموح في: ${g.allow.join(' ').slice(0, 120)}` : g.block.length ? `. محجوب في: ${g.block.join(' ').slice(0, 120)}` : ''}`);
  }
  return { updated: iso, auto: !!key, sources, streams, suggested, searchedAt, log: log.slice(0, 300) };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const ROOT = new URL('../site/', import.meta.url), read = async (f, d) => { try { return JSON.parse(await readFile(new URL(f, ROOT), 'utf8')); } catch { return d; } };
  const problems = [], old = await read('data/live.json', {});
  const url = (await read('api.json', {})).url;
  // تعذر الوصول إلى لوحة الإدارة: نُبقي آخر تعديلات معروفة حتى لا يعود بث موقوف
  let hand = old.hand || {};
  if (url) try { hand = (await (await fetch(`${url}?q=news`, { signal: AbortSignal.timeout(30000) })).json()).live || hand; } catch (e) { problems.push(`لوحة الإدارة: ${e.message}`); }
  const out = await discover({ base: await read('live-sources.json', []), hand, old, matches: (await read('data/matches.json', { events: [] })).events, key: (process.env.YOUTUBE_API_KEY || '').trim(), problems });
  await writeFile(new URL('data/live.json', ROOT), JSON.stringify({ ...out, hand, problems }));
  const n = k => out.streams.filter(x => decide(x, out.sources.find(s => s.id === x.source)).mode === k).length;
  console.log(`YallahPro Live: ${out.sources.length} مصدر | داخل الموقع ${n('embed')} | رابط رسمي ${n('link')} | للمراجعة ${out.streams.filter(x => x.status === 'pending').length} | ${out.auto ? 'بمفتاح يوتيوب' : 'دون مفتاح يوتيوب'}${problems.length ? `\nتنبيهات: ${problems.join(' | ')}` : ''}`);
}
