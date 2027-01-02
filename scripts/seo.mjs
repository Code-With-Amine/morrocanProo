// صفحة ثابتة لكل خبر (عنوان ووصف وبيانات Schema.org) وخريطة الموقع؛ لا يغيّر البيانات
import { readFile, writeFile, mkdir, rm, readdir } from 'node:fs/promises';
const ROOT = new URL('../site/', import.meta.url), SITE = 'https://yallahpro.com/';
import { art } from '../site/art.js';
import { decide, freeTv } from '../site/live-rights.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const commons = (f, w) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(f)}?width=${w}`;
const { list, updated } = JSON.parse(await readFile(new URL('data/articles.json', ROOT), 'utf8'));
const news = list.filter(n => !['moment', 'talent'].includes(n.section) && /^[\w-]+$/.test(String(n.id)) && n.title);
await rm(new URL('a/', ROOT), { recursive: true, force: true });
await mkdir(new URL('a/', ROOT), { recursive: true });
const indexed = [];
for (const n of news) {
  const url = `${SITE}a/${n.id}.html`, desc = String(n.text || n.title).replace(/\s+/g, ' ').slice(0, 155);
  const img = n.pic?.f ? commons(n.pic.f, 960) : /^https:\/\//.test(n.img || '') ? n.img : `${SITE}img/icon-512.png`;
  // المقتطفات المأخوذة من مواقع أخرى لا تُفهرس: ليست محتوى أصلياً
  const index = !n.feed && String(n.text || '').length > 300;
  if (index) indexed.push([url, n.date]);
  const ld = { '@context': 'https://schema.org', '@type': 'NewsArticle', headline: n.title.slice(0, 110), datePublished: n.date, dateModified: n.date, inLanguage: 'ar', image: [img], mainEntityOfPage: url, articleSection: 'كرة القدم',
    author: { '@type': 'Organization', name: 'المحترفون العرب', url: SITE }, publisher: { '@type': 'Organization', name: 'المحترفون العرب', logo: { '@type': 'ImageObject', url: `${SITE}img/icon-512.png` } } };
  const more = news.filter(x => x.id !== n.id && x.section === n.section).slice(0, 5);
  await writeFile(new URL(`a/${n.id}.html`, ROOT), `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(n.title)} | المحترفون العرب</title><meta name="description" content="${esc(desc)}">${index ? '' : '<meta name="robots" content="noindex,follow">'}
<link rel="canonical" href="${url}"><link rel="icon" href="../img/favicon.png">
<meta property="og:type" content="article"><meta property="og:site_name" content="المحترفون العرب"><meta property="og:title" content="${esc(n.title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${esc(n.pic?.f ? commons(n.pic.s || n.pic.f, 1280) : img)}"><meta property="og:image:alt" content="${esc(n.pic?.who || n.title)}"><meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<link rel="stylesheet" href="../style.css"><link rel="stylesheet" href="../redesign.css"></head><body>
<header class="top plain-top"><div class="wrap"><a class="brand" href="../"><img src="../img/icon-192.png" alt="" width="44" height="44"><span>المحترفون العرب</span></a></div></header>
<main class="wrap"><article class="story"><h1>${esc(n.title)}</h1><div class="by"><time datetime="${esc(n.date)}">${esc(n.date.slice(0, 10))}</time>${!n.report && n.sources?.[0] ? `<span>المصدر: ${esc(n.sources[0].name)}</span>` : ''}</div>
<figure><img src="${esc(n.pic?.f || n.img ? img : art(n))}" alt="${esc(n.pic?.who || n.title)}" referrerpolicy="no-referrer">${n.pic?.f ? `<figcaption>${n.pic.who ? `${esc(n.pic.who)}${n.pic.y ? `، ${n.pic.y}` : ''}. ` : ''}${n.pic.by ? `تصوير ${esc(n.pic.by)}. ` : ''}${n.pic.lic ? `الرخصة ${esc(n.pic.lic)}. ` : ''}<a class="link" href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(n.pic.f.replace(/ /g, '_'))}">ويكيميديا كومنز (المؤلف والرخصة)</a></figcaption>` : ''}</figure>
${String(n.text || '').split(/\n{2,}/).filter(p => !/^https:\/\/\S+$/.test(p.trim())).map(p => p.startsWith('## ') ? `<h2>${esc(p.slice(3))}</h2>` : `<p>${esc(p)}</p>`).join('')}${n.also ? `<p>${esc(`وأورد ${n.also.src}: ${n.also.text}`)}</p>` : ''}${n.ctx?.length ? `<h2>خلفية الخبر وأرقامه</h2>${n.ctx.map(p => `<p>${esc(p)}</p>`).join('')}` : ''}
<p><a class="btn" href="../#/story/${esc(n.id)}">التعليقات والمشاركة على الموقع</a></p></article>
${more.length ? `<section class="block story"><h2>أخبار ذات صلة</h2><ul>${more.map(x => `<li><a class="link" href="${esc(x.id)}.html">${esc(x.title)}</a></li>`).join('')}</ul></section>` : ''}</main>
<footer class="foot site-foot"><div class="wrap"><nav><a href="../about.html">من نحن</a><a href="../#/contact">اتصل بنا</a><a href="../privacy.html">سياسة الخصوصية</a><a href="../terms.html">شروط الاستخدام</a></nav></div></footer></body></html>
`);
}
// صفحة ثابتة لكل مباراة قادمة معروفة قنواتها أو بثها، مع بيانات SportsEvent
const load = async (f, d) => { try { return JSON.parse(await readFile(new URL(f, ROOT), 'utf8')); } catch { return d; } };
const [fx, lv, arabNames] = [await load('data/matches.json', { events: [] }), await load('data/live.json', { sources: [], streams: [] }), await load('teams-arab.json', {})];
const now = Date.now(), fold = (m, t) => (m.slug.startsWith('tsdb.') ? arabNames[m.slug.slice(5)]?.[t.name] : t.ar) || t.name;
await rm(new URL('m/', ROOT), { recursive: true, force: true }); await mkdir(new URL('m/', ROOT), { recursive: true });
const games = fx.events.filter(m => /^[\w-]+$/.test(m.id) && Date.parse(m.date) > now - 864e5 && !/POSTPONED|CANCELED/.test(m.status)).map(m => { const x = lv.streams.find(x => x.match === m.id && decide(x, lv.sources.find(s => s.id === x.source), now).mode !== 'none'), s = lv.sources.find(s => s.id === x?.source); return { m, x, s, d: x && decide(x, s, now), free: freeTv(m, lv.sources) }; }).filter(g => g.d || g.m.tv?.length);
const clock = new Intl.DateTimeFormat('ar-MA-u-nu-latn', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
for (const { m, x, s, d, free } of games) {
  const h = fold(m, m.home), a = fold(m, m.away), url = `${SITE}m/${m.id}.html`, start = new Date(m.date).toISOString(), at = clock.format(new Date(m.date));
  const title = `مباراة ${h} ضد ${a}: الموعد والقنوات الناقلة`, desc = `موعد مباراة ${h} ضد ${a} في ${m.league}: ${at} بتوقيت غرينتش، والقنوات الناقلة${d || free.length ? ' وطريقة المشاهدة الرسمية' : ''}.`;
  const ld = { '@context': 'https://schema.org', '@type': 'SportsEvent', name: `${h} - ${a}`, sport: 'Football', startDate: start, eventStatus: 'https://schema.org/EventScheduled', url, description: desc, homeTeam: { '@type': 'SportsTeam', name: h, ...(m.home.logo ? { logo: m.home.logo } : {}) }, awayTeam: { '@type': 'SportsTeam', name: a, ...(m.away.logo ? { logo: m.away.logo } : {}) }, ...(m.venue ? { location: { '@type': 'StadiumOrArena', name: m.venue } } : {}), superEvent: { '@type': 'SportsEvent', name: m.league },
    ...(d?.mode === 'embed' ? { subjectOf: { '@type': 'BroadcastEvent', name: `${h} - ${a}`, isLiveBroadcast: true, startDate: x.start, videoFormat: 'HD', publishedOn: { '@type': 'BroadcastService', name: s?.owner || s?.name || 'YouTube' } } } : {}) };
  await writeFile(new URL(`m/${m.id}.html`, ROOT), `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} | المحترفون العرب</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}"><link rel="icon" href="../img/favicon.png"><meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${SITE}img/icon-512.png">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<link rel="stylesheet" href="../style.css"><link rel="stylesheet" href="../redesign.css"></head><body>
<header class="top plain-top"><div class="wrap"><a class="brand" href="../"><img src="../img/icon-192.png" alt="" width="44" height="44"><span>المحترفون العرب</span></a></div></header>
<main class="wrap"><article class="story"><h1>${esc(h)} ضد ${esc(a)}</h1><p>${esc(m.league)}. ${esc(at)} بتوقيت غرينتش${m.venue ? `، ملعب ${esc(m.venue)}` : ''}.</p>
<p><a class="btn" href="../#/watch/${esc(m.id)}">${d?.mode === 'embed' ? 'شاهد المباراة' : 'النتيجة والمشاهدة'}</a></p>
${d || free.length ? `<h2>المشاهدة الرسمية</h2><ul>${d ? `<li>${esc(s?.owner || s?.name || 'المصدر الرسمي')}: ${esc(d.why)}</li>` : ''}${free.map(f => `<li>${esc(f.name)}، قناة مفتوحة من ${esc(f.owner)}</li>`).join('')}</ul>` : ''}
${m.tv?.length ? `<h2>القنوات الناقلة</h2><ul>${m.tv.map(c => `<li><bdi>${esc(c)}</bdi></li>`).join('')}</ul>` : ''}</article></main>
<footer class="foot site-foot"><div class="wrap"><nav><a href="../#/live">YallahPro Live</a><a href="../about.html">من نحن</a><a href="../privacy.html">سياسة الخصوصية</a></nav></div></footer></body></html>
`);
  indexed.push([`${SITE}m/${m.id}.html`, fx.updated]);
}
console.log(`صفحات المباريات: ${games.length}`);
const pages = [[SITE, updated], [`${SITE}about.html`], [`${SITE}privacy.html`], [`${SITE}terms.html`], ...indexed];
await writeFile(new URL('sitemap.xml', ROOT), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(([u, d]) => `<url><loc>${u}</loc>${d ? `<lastmod>${String(d).slice(0, 10)}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`);
console.log(`صفحات المقالات: ${news.length} | في خريطة الموقع: ${indexed.length}`);

// AdSense: متى وُضع رقم الناشر في ads.json أضفنا ads.txt ووسم التحقق والسكريبت إلى الصفحات العامة
const ads = await load('ads.json', {});
if (/^ca-pub-\d{16}$/.test(ads.client || '')) {
  await writeFile(new URL('ads.txt', ROOT), `google.com, ${ads.client.slice(3)}, DIRECT, f08c47fec0942fa0\n`);
  const tags = `<meta name="google-adsense-account" content="${ads.client}">\n<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ads.client}" crossorigin="anonymous"></script>\n</head>`;
  const html = async dir => (await readdir(new URL(dir, ROOT)).catch(() => [])).filter(f => f.endsWith('.html')).map(f => dir + f);
  // صفحات الإدارة والخطأ لا إعلانات فيها
  for (const f of [...await html(''), ...await html('a/'), ...await html('m/')].filter(f => !/^(admin|editor|review|404)\.html$/.test(f))) {
    const page = await readFile(new URL(f, ROOT), 'utf8');
    if (!page.includes('google-adsense-account')) await writeFile(new URL(f, ROOT), page.replace('</head>', () => tags));
  }
  console.log('AdSense: أضيف ads.txt ووسوم الإعلانات');
}
