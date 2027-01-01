// صفحة ثابتة لكل خبر (عنوان ووصف وبيانات Schema.org) وخريطة الموقع؛ لا يغيّر البيانات
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
const ROOT = new URL('../site/', import.meta.url), SITE = 'https://yallahpro.com/';
import { art } from '../site/art.js';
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
<meta property="og:type" content="article"><meta property="og:site_name" content="المحترفون العرب"><meta property="og:title" content="${esc(n.title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${esc(img)}"><meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<link rel="stylesheet" href="../style.css"><link rel="stylesheet" href="../redesign.css"></head><body>
<header class="top plain-top"><div class="wrap"><a class="brand" href="../"><img src="../img/icon-192.png" alt="" width="44" height="44"><span>المحترفون العرب</span></a></div></header>
<main class="wrap"><article class="story"><h1>${esc(n.title)}</h1><div class="by"><time datetime="${esc(n.date)}">${esc(n.date.slice(0, 10))}</time>${n.sources?.[0] ? `<span>المصدر: ${esc(n.sources[0].name)}</span>` : ''}</div>
<figure><img src="${esc(n.pic?.f || n.img ? img : art(n))}" alt="${esc(n.pic?.who || n.title)}" referrerpolicy="no-referrer">${n.pic?.f ? `<figcaption>${n.pic.who ? `${esc(n.pic.who)}${n.pic.y ? `، ${n.pic.y}` : ''}. ` : ''}${n.pic.by ? `تصوير ${esc(n.pic.by)}. ` : ''}<a class="link" href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(n.pic.f.replace(/ /g, '_'))}">ويكيميديا كومنز (المؤلف والرخصة)</a></figcaption>` : ''}</figure>
${String(n.text || '').split(/\n{2,}/).filter(p => !/^https:\/\/\S+$/.test(p.trim())).map(p => p.startsWith('## ') ? `<h2>${esc(p.slice(3))}</h2>` : `<p>${esc(p)}</p>`).join('')}
<p><a class="btn" href="../#/story/${esc(n.id)}">التعليقات والمشاركة على الموقع</a></p></article>
${more.length ? `<section class="block story"><h2>أخبار ذات صلة</h2><ul>${more.map(x => `<li><a class="link" href="${esc(x.id)}.html">${esc(x.title)}</a></li>`).join('')}</ul></section>` : ''}</main>
<footer class="foot site-foot"><div class="wrap"><nav><a href="../about.html">من نحن</a><a href="../#/contact">اتصل بنا</a><a href="../privacy.html">سياسة الخصوصية</a><a href="../terms.html">شروط الاستخدام</a></nav></div></footer></body></html>
`);
}
const pages = [[SITE, updated], [`${SITE}about.html`], [`${SITE}privacy.html`], [`${SITE}terms.html`], ...indexed];
await writeFile(new URL('sitemap.xml', ROOT), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(([u, d]) => `<url><loc>${u}</loc>${d ? `<lastmod>${String(d).slice(0, 10)}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`);
console.log(`صفحات المقالات: ${news.length} | في خريطة الموقع: ${indexed.length}`);
