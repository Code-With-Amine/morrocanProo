// تنظيف نص المحرر: لا يبقى إلا وسوم معروفة. يُستعمل عند اللصق وعند العرض على الموقع
const KEEP = { P: 'p', H2: 'h2', H3: 'h3', H1: 'h2', H4: 'h3', B: 'strong', STRONG: 'strong', I: 'em', EM: 'em', U: 'u', UL: 'ul', OL: 'ol', LI: 'li', BLOCKQUOTE: 'blockquote', BR: 'br', A: 'a', FIGURE: 'figure', FIGCAPTION: 'figcaption', IMG: 'img', DIV: 'p' };
const DROP = /^(SCRIPT|STYLE|TEMPLATE|SVG|IFRAME|OBJECT|EMBED|NOSCRIPT|HEAD|TITLE|META|LINK|BUTTON|INPUT|SELECT|TEXTAREA|FORM)$/;
const BLOCK = 'p,h1,h2,h3,h4,ul,ol,blockquote,figure,div,table';
export const ytId = v => String(v || '').match(/(?:youtu\.be\/|[?&]v=|shorts\/|embed\/|live\/)([\w-]{11})/)?.[1] || (/^[\w-]{11}$/.test(v) ? v : '');
const safeLink = u => /^(https?:\/\/|mailto:|#\/)/i.test(u || '');

function walk(from, to, doc, images) {
  for (const n of from.childNodes) {
    if (n.nodeType === 3) { to.append(n.textContent); continue; }
    if (n.nodeType !== 1) continue;
    const name = n.nodeName.toUpperCase();
    if (DROP.test(name)) continue;
    if (name === 'FIGURE' && /^[\w-]{11}$/.test(n.dataset.yt || '')) { const f = doc.createElement('figure'); f.dataset.yt = n.dataset.yt; to.append(f); continue; }
    // النسخ من مواقع ومحررات أخرى يضع التنسيق في style
    const st = n.getAttribute('style') || '';
    let tag = KEEP[name];
    if (name === 'SPAN' || name === 'FONT') tag = /font-weight:\s*(bold|[6-9]00)/i.test(st) ? 'strong' : /font-style:\s*italic/i.test(st) ? 'em' : undefined;
    if ((name === 'B' || name === 'STRONG') && /font-weight:\s*(normal|400)/i.test(st)) tag = undefined;
    if (tag === 'p' && n.querySelector(BLOCK)) tag = undefined; // حاوية وليست فقرة
    if (tag === 'img') {
      const src = n.getAttribute('src') || '';
      if (images && /^https:\/\//.test(src)) { const i = doc.createElement('img'); i.setAttribute('src', src); i.setAttribute('alt', n.getAttribute('alt') || ''); i.setAttribute('referrerpolicy', 'no-referrer'); i.setAttribute('loading', 'lazy'); to.append(i); }
      continue;
    }
    if (tag === 'a' && !safeLink(n.getAttribute('href'))) tag = undefined;
    if (!tag) { walk(n, to, doc, images); continue; }
    const el = doc.createElement(tag);
    if (tag === 'a') { el.setAttribute('href', n.getAttribute('href')); if (/^https?:/i.test(n.getAttribute('href'))) { el.target = '_blank'; el.rel = 'noopener nofollow'; } }
    walk(n, el, doc, images);
    if (tag === 'br' || el.textContent.trim() || el.querySelector('img,br') || (tag === 'figure' && el.childNodes.length)) to.append(el);
  }
}
export function clean(html, { images = true } = {}) {
  const src = new DOMParser().parseFromString(String(html || ''), 'text/html'), doc = document.implementation.createHTMLDocument(''), box = doc.createElement('div');
  walk(src.body, box, doc, images);
  // النص السائب خارج الفقرات يوضع في فقرة
  const out = doc.createElement('div'); let p = null;
  for (const n of [...box.childNodes]) {
    if (n.nodeType === 1 && /^(P|H2|H3|UL|OL|BLOCKQUOTE|FIGURE)$/.test(n.nodeName)) { p = null; out.append(n); }
    else if (p || n.textContent.trim()) { if (!p) { p = doc.createElement('p'); out.append(p); } p.append(n); }
  }
  return out.innerHTML;
}
const escText = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
export const fromText = t => String(t || '').split(/\n+/).map(l => l.trim()).filter(Boolean).map(l => `<p>${escText(l)}</p>`).join('');
// للعرض: كل فيديو يصبح مشغّل يوتيوب الرسمي
export const show = html => clean(html).replace(/<figure data-yt="([\w-]{11})"><\/figure>/g, (_, id) => `<figure class="yt"><iframe src="https://www.youtube-nocookie.com/embed/${id}" title="فيديو يوتيوب" loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></figure>`);
