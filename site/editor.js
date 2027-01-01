// محرر المقالات والصفحات. كل حفظ يذهب إلى Google Sheet، والتحقق من المدير هناك
import { NATS } from './nats.js';
import { SECTIONS } from './sections.js';
import { clean, show, fromText, ytId } from './clean.js';
const $ = s => document.querySelector(s), root = $('#ed'), msg = $('#msg');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const say = (t, bad) => { msg.textContent = t; msg.className = t ? `empty${bad ? ' bad' : ''}` : ''; if (t) msg.scrollIntoView({ block: 'nearest' }); };
const CAT = { general: 'أخبار عامة', transfer: 'انتقالات', goal: 'أهداف', injury: 'إصابات', quote: 'تصريحات' };
const API = (await fetch('api.json', { cache: 'no-cache' }).then(r => r.json()).catch(() => ({}))).url || '';
let who = JSON.parse(sessionStorage.getItem('admin') || 'null');
const params = new URLSearchParams(location.search);
let key = params.get('key') || 'new';
if (key === 'new') { key = `a:new-${Date.now().toString(36)}`; history.replaceState(null, '', `editor.html?key=${key}`); }
const isPage = key.startsWith('p:'), isNew = key.startsWith('a:new-'), LOCAL = `draft:${key}`;
const back = isPage ? (['about', 'privacy', 'terms'].includes(key.slice(2)) ? `${key.slice(2)}.html` : `./#/${key.slice(2)}`) : `./#/story/${encodeURIComponent(key.slice(2))}`;
let server = { pub: null, draft: null, state: '', history: [] }, data = null, original = null, ready = false, dirty = false;

const OLD_SCRIPT = 'سكريبت Google Sheet المنشور قديم ولا يحفظ من المحرر. الصق النسخة الأخيرة ثم Deploy ← Manage deployments ← القلم ← New version. نصك محفوظ في هذا الهاتف ولن يضيع.';
async function api(body) {
  let r;
  try { r = await fetch(API, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...who, action: 'a.content', ...body }), signal: AbortSignal.timeout(body.op === 'rewrite' ? 150000 : 60000) }).then(r => r.json()); }
  catch { throw new Error('تعذر الاتصال. نصك محفوظ في هذا الهاتف، أعد المحاولة عند عودة الإنترنت.'); }
  if (!r.cms) throw new Error(r.ok ? OLD_SCRIPT : r.error);
  if (!r.ok) throw new Error(r.error);
  return r;
}

// ---------- النص الأصلي قبل أول تعديل ----------
async function source() {
  const j = f => fetch(f, { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({}));
  if (isPage) {
    const name = key.slice(2);
    if (['about', 'privacy', 'terms'].includes(name)) {
      const d = new DOMParser().parseFromString(await fetch(`${name}.html`, { cache: 'no-cache' }).then(r => r.text()), 'text/html'), a = d.querySelector('article.story'), h = a.querySelector('h1');
      const title = h?.textContent || ''; h?.remove();
      return { page: 1, title, html: clean(a.innerHTML.replace(/href="\.\/#/g, 'href="#')) };
    }
    return { page: 1, title: '', html: '' };
  }
  if (isNew) return { title: '', html: '', section: SECTIONS[params.get('section')] ? params.get('section') : 'ma', cat: 'general', nat: '', date: new Date().toISOString() };
  const id = key.slice(2), [auto, own] = await Promise.all([j('data/articles.json'), j(`${API}?q=news`)]);
  const o = (own.news || []).find(r => `own-${r.id}` === id), a = (auto.list || []).find(x => String(x.id) === id) || (o && { ...o, img: o.photo, sources: o.source ? [{ name: o.source }] : [] });
  if (!a) return { title: '', html: '', section: 'ma', cat: 'general', nat: '', date: new Date().toISOString() };
  const fix = (own.fixes || []).find(f => String(f.id) === id);
  let html = fromText(fix?.text || a.text);
  if (a.also) html += `<p>وأورد ${esc(a.also.src)}: ${esc(a.also.text)}</p>`;
  if (a.ctx?.length) html += `<h2>خلفية الخبر وأرقامه</h2>${a.ctx.map(p => `<p>${esc(p)}</p>`).join('')}`;
  return { title: fix?.title || a.title, html, section: a.section, cat: a.cat || 'general', nat: a.nat || '', date: a.date, cover: /^https:\/\//.test(a.img || '') ? a.img : '', caption: '', credit: '', source: a.sources?.[0]?.name || '', sourceUrl: a.sources?.[0]?.url || a.url || '' };
}

// ---------- الواجهة ----------
const field = (k, label, type = 'text', extra = '') => `<label>${label}<input type="${type}" data-f="${k}" value="${esc(data[k] || '')}" ${extra}></label>`;
const pick = (k, label, options) => `<label>${label}<select data-f="${k}">${Object.entries(options).map(([v, t]) => `<option value="${v}" ${v === (data[k] || '') ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
const TOOLS = [['bold', 'B', 'عريض'], ['italic', 'I', 'مائل'], ['h2', 'عنوان', 'عنوان فرعي'], ['h3', 'عنوان صغير', 'عنوان أصغر'], ['p', 'فقرة', 'فقرة عادية'], ['insertUnorderedList', '• قائمة', 'قائمة نقطية'], ['insertOrderedList', '1. قائمة', 'قائمة مرقمة'], ['quote', '❝', 'اقتباس'], ['link', '🔗', 'رابط'], ['image', '🖼️ صورة', 'رفع صورة من الهاتف'], ['video', '▶️ يوتيوب', 'إضافة فيديو YouTube'], ['ai', '✨ صياغة صحفية', 'إعادة صياغة النص كاملاً بأسلوب مشوق'], ['copy', 'نسخ', 'نسخ النص المحدد أو كامل النص'], ['paste', 'لصق', 'لصق من الحافظة'], ['undo', '↶', 'تراجع'], ['redo', '↷', 'إعادة']];
const STATE = () => server.state === 'pub' ? (server.draft ? 'منشور، ولديك مسودة لم تُنشر' : 'منشور') : server.state === 'off' ? 'غير منشور' : server.draft ? 'مسودة لم تُنشر بعد' : isNew ? 'مقال جديد' : 'لم يُعدَّل من المحرر بعد';

function draw() {
  root.innerHTML = `<p class="note">الحالة: <b id="state">${STATE()}</b>${data.hide ? '، المقال مخفي عن الزوار' : ''}. <a class="link" href="${esc(back)}">عرض على الموقع</a></p>
<label>${isPage ? 'عنوان (اختياري)' : 'العنوان'}<input class="etitle" type="text" data-f="title" maxlength="200" value="${esc(data.title || '')}"></label>
${isPage ? '' : `<div class="coverbox"><b>الصورة الرئيسية</b>${data.cover ? `<img src="${esc(data.cover)}" alt="" referrerpolicy="no-referrer">` : `<p class="note">${isNew ? 'لا صورة بعد.' : data.noCover ? 'صورة المقال مخفية.' : 'لم ترفع صورة. تبقى صورة المقال الأصلية إن وُجدت.'}</p>`}<p class="row"><button type="button" class="btn" data-a="cover">${data.cover ? 'تغيير الصورة' : 'رفع صورة من الهاتف'}</button>${data.cover ? '<button type="button" class="btn ghost" data-a="nocover">حذف الصورة</button>' : ''}${isNew ? '' : `<button type="button" class="btn ghost" data-a="hidecover">${data.noCover ? 'إظهار الصورة الأصلية' : 'إخفاء صورة المقال'}</button>`}</p></div>
${field('caption', 'وصف الصورة')}${field('credit', 'مصدر الصورة وحقوقها')}`}
<div class="tools" role="toolbar" aria-label="تنسيق النص">${TOOLS.map(([k, t, l]) => `<button type="button" data-t="${k}" title="${l}" aria-label="${l}">${t}</button>`).join('')}</div>
<div id="body" contenteditable="true" dir="rtl" aria-label="نص المقال"></div><div id="itembar"></div>
${isPage ? '' : `${field('source', 'اسم مصدر الخبر')}${field('sourceUrl', 'رابط المصدر', 'url', 'dir="ltr"')}${pick('section', 'القسم', Object.fromEntries(Object.entries(SECTIONS).filter(([k]) => !['moment', 'reports'].includes(k))))}${pick('cat', 'النوع', CAT)}${pick('nat', 'الدولة', { '': 'بدون', ...Object.fromEntries(NATS.map(n => [n[0], n[1]])) })}`}
<input type="file" id="file" accept="image/*" hidden>
<section id="preview" hidden></section>
${server.history.length ? `<details class="suggest"><summary>النسخ السابقة (${server.history.length})</summary><ul class="versions">${server.history.map(h => `<li><span><bdi>${new Date(h.date).toLocaleString('ar-MA-u-nu-latn')}</bdi> ${esc(h.title)}</span><button type="button" class="btn ghost" data-a="version" data-date="${esc(h.date)}">استرجاع</button></li>`).join('')}</ul></details>` : ''}
<div class="actions"><button type="button" class="btn" data-a="publish">نشر</button><button type="button" class="btn ghost" data-a="draft">حفظ مسودة</button><button type="button" class="btn ghost" data-a="preview">معاينة</button><button type="button" class="btn ghost" data-a="cancel">إلغاء</button>
${server.state === 'pub' ? `<button type="button" class="btn ghost" data-a="unpublish">${isNew || isPage ? 'إلغاء النشر' : 'العودة إلى الأصل'}</button>` : ''}${isPage ? '' : isNew ? (server.pub || server.draft ? '<button type="button" class="btn ghost" data-a="remove">حذف</button>' : '') : `<button type="button" class="btn ghost" data-a="hide">${data.hide ? 'إظهار المقال' : 'إخفاء المقال'}</button>`}</div>`;
  put(data.html);
}
function put(html) {
  const body = $('#body'); body.innerHTML = clean(html) || '<p><br></p>';
  body.querySelectorAll('figure[data-yt]').forEach(f => { f.contentEditable = 'false'; f.style.backgroundImage = `url(https://i.ytimg.com/vi/${f.dataset.yt}/hqdefault.jpg)`; });
}
const read = () => ({ ...data, html: clean($('#body').innerHTML) });
// نسخة في الهاتف مع كل تغيير، حتى لا يضيع النص بانقطاع الاتصال أو إغلاق الصفحة
let timer;
function changed() {
  dirty = true; clearTimeout(timer);
  timer = setTimeout(() => { try { localStorage.setItem(LOCAL, JSON.stringify({ at: Date.now(), data: read() })); } catch { /* الذاكرة ممتلئة */ } }, 600);
}
const forget = () => { clearTimeout(timer); localStorage.removeItem(LOCAL); dirty = false; };

// ---------- موضع المؤشر ----------
let caret = null;
document.addEventListener('selectionchange', () => { const s = getSelection(); if (s.rangeCount && $('#body')?.contains(s.anchorNode)) caret = s.getRangeAt(0).cloneRange(); });
function focusBody() {
  const b = $('#body'); b.focus({ preventScroll: true });
  const r = caret && b.contains(caret.startContainer) ? caret : (() => { const x = document.createRange(); x.selectNodeContents(b); x.collapse(false); return x; })();
  getSelection().removeAllRanges(); getSelection().addRange(r);
}
const insert = html => { focusBody(); document.execCommand('insertHTML', false, html); changed(); };
// الصور والفيديو تدخل بين الفقرات لا داخلها
function block(el) {
  const b = $('#body'); let at = caret && b.contains(caret.startContainer) ? caret.startContainer : null;
  while (at && at.parentNode !== b) at = at.parentNode;
  if (at) at.after(el); else b.append(el);
  if (!el.nextElementSibling) { const p = document.createElement('p'); p.innerHTML = '<br>'; el.after(p); }
  // الإضافة التالية تأتي بعد هذه لا قبلها
  caret = document.createRange(); caret.setStart(el, 0);
  changed();
}

// ---------- الصور ----------
async function shrink(file) {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .84);
}
function choose(done) {
  const input = $('#file'); input.value = '';
  input.onchange = async () => {
    const f = input.files[0]; if (!f) return;
    say('جارٍ رفع الصورة…');
    try { const small = await shrink(f).catch(() => { throw new Error('تعذرت قراءة هذه الصورة.'); }); done((await api({ op: 'upload', file: small })).url); say('رُفعت الصورة.'); }
    catch (e) { say(e.message, true); }
  };
  input.click();
}
const newImage = url => { const f = document.createElement('figure'); f.innerHTML = `<img src="${esc(url)}" alt="" referrerpolicy="no-referrer">`; return f; };
// شريط خيارات الصورة أو الفيديو المحدد
let sel = null;
function select(el) {
  sel?.classList.remove('sel'); sel = el;
  const bar = $('#itembar'); if (!el) { bar.innerHTML = ''; return; }
  el.classList.add('sel');
  bar.innerHTML = `<div class="itembar">${el.tagName === 'IMG' ? '<button type="button" class="btn" data-i="replace">استبدال الصورة</button><button type="button" class="btn ghost" data-i="caption">الوصف والحقوق</button>' : '<button type="button" class="btn" data-i="link">تغيير رابط الفيديو</button>'}<button type="button" class="btn ghost" data-i="delete">حذف</button></div>`;
  bar.scrollIntoView({ block: 'nearest' });
}
const askVideo = old => { const v = prompt('الصق رابط فيديو يوتيوب', old ? `https://youtu.be/${old}` : ''); if (v === null) return ''; const id = ytId(v.trim()); if (!id) say('هذا ليس رابط فيديو يوتيوب.', true); return id; };
const setVideo = (f, id) => { f.dataset.yt = id; f.contentEditable = 'false'; f.style.backgroundImage = `url(https://i.ytimg.com/vi/${id}/hqdefault.jpg)`; };
function itemAction(a) {
  const el = sel, fig = el.closest('figure');
  if (a === 'delete') { (fig || el).remove(); select(null); }
  else if (a === 'replace') return choose(url => { el.src = url; changed(); });
  else if (a === 'caption') {
    const old = fig?.querySelector('figcaption')?.textContent || '', v = prompt('وصف الصورة ومصدرها', old); if (v === null) return;
    let host = fig; if (!host) { host = document.createElement('figure'); el.replaceWith(host); host.append(el); }
    let c = host.querySelector('figcaption'); if (!v.trim()) c?.remove(); else { if (!c) host.append(c = document.createElement('figcaption')); c.textContent = v.trim(); el.alt = v.trim(); }
  } else if (a === 'link') { const id = askVideo(el.dataset.yt); if (id) setVideo(el, id); }
  changed();
}

// ---------- أدوات التنسيق ----------
async function tool(t) {
  if (t === 'ai') return rewrite();
  if (t === 'image') return choose(url => block(newImage(url)));
  if (t === 'video') { const id = askVideo(); if (!id) return; const f = document.createElement('figure'); setVideo(f, id); return block(f); }
  if (t === 'copy') {
    const s = getSelection().toString() && $('#body').contains(getSelection().anchorNode) ? null : $('#body');
    const html = s ? clean(s.innerHTML) : (() => { const d = document.createElement('div'); d.append(getSelection().getRangeAt(0).cloneContents()); return clean(d.innerHTML); })();
    const text = s ? s.innerText : getSelection().toString();
    try { await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) })]); }
    catch { await navigator.clipboard?.writeText(text).catch(() => {}); }
    return say('نُسخ النص.');
  }
  if (t === 'paste') {
    try {
      let html = '';
      for (const item of await navigator.clipboard.read()) {
        if (item.types.includes('text/html')) html = clean(await (await item.getType('text/html')).text(), { images: false });
        else if (item.types.includes('text/plain')) html = fromText(await (await item.getType('text/plain')).text());
      }
      if (html) insert(html);
    } catch { say('المتصفح منع القراءة من الحافظة. اضغط مطولاً داخل النص واختر «لصق».', true); }
    return;
  }
  focusBody();
  if (t === 'link') {
    const u = prompt('الصق الرابط (https://…)'); if (!u) return;
    if (!/^(https?:\/\/|#\/|mailto:)/i.test(u.trim())) return say('الرابط يجب أن يبدأ بـ https://', true);
    if (getSelection().isCollapsed) insert(`<a href="${esc(u.trim())}">${esc(u.trim())}</a>`); else document.execCommand('createLink', false, u.trim());
  } else if (['h2', 'h3', 'p'].includes(t)) document.execCommand('formatBlock', false, t);
  else if (t === 'quote') document.execCommand('formatBlock', false, 'blockquote');
  else document.execCommand(t);
  changed();
}

// ---------- الصياغة الصحفية ----------
let beforeAi = null;
async function rewrite() {
  const text = $('#body').innerText.trim();
  if (text.length < 80) return say('الصق الخبر كاملاً أولاً ثم اضغط «صياغة صحفية».', true);
  if (!confirm('سيعاد صوغ العنوان والنص. استعملها لنص من كتابتك أو لديك حق نشره. متابعة؟')) return;
  say('جارٍ الصياغة… قد تستغرق دقيقة.');
  try {
    const r = await api({ op: 'rewrite', title: data.title, text }), kept = read();
    beforeAi = kept;
    // الصور والفيديو لا تمر على الصياغة: تُعاد بعد النص
    const media = new DOMParser().parseFromString(kept.html, 'text/html').querySelectorAll('figure, p > img');
    data = { ...kept, title: r.title, html: clean(r.html, { images: false }) + [...media].map(m => m.outerHTML).join('') };
    draw(); changed();
    const notes = [r.missing.length && `أرقام لم تظهر في الصياغة: ${r.missing.join('، ')}`, r.added.length && `أرقام لم تكن في الأصل: ${r.added.join('، ')}`, r.shorter && 'الصياغة أقصر من الأصل'].filter(Boolean);
    say(notes.length ? `راجع قبل النشر. ${notes.join('. ')}.` : 'تمت الصياغة. راجع الأسماء والتصريحات قبل النشر.', !!notes.length);
    $('#ed .actions').insertAdjacentHTML('afterbegin', '<button type="button" class="btn ghost" data-a="unai">استرجاع نصي</button>');
  } catch (e) { say(e.message, true); }
}

// ---------- الحفظ والنشر ----------
const absorb = r => { server = { pub: r.pub, draft: r.draft, state: r.state, history: r.history || [] }; };
async function save(op, done, body) {
  const d = body || read();
  if ((op === 'publish' || op === 'draft') && !isPage && !d.title.trim()) return say('اكتب عنواناً أولاً.', true);
  say('جارٍ الحفظ…'); root.querySelectorAll('.actions button').forEach(b => { b.disabled = true; });
  try {
    absorb(await api({ op, key, ...((op === 'publish' || op === 'draft') && { data: d }) }));
    data = op === 'unpublish' && !isNew ? { ...original } : server.draft || server.pub || data;
    forget(); draw(); say(done);
  } catch (e) { say(e.message, true); root.querySelectorAll('.actions button').forEach(b => { b.disabled = false; }); }
}
async function action(b) {
  const a = b.dataset.a;
  if (a === 'cover') return choose(url => { data = { ...read(), cover: url, noCover: 0 }; draw(); changed(); });
  if (a === 'nocover') { data = { ...read(), cover: '' }; draw(); return changed(); }
  if (a === 'hidecover') { data = { ...read(), noCover: data.noCover ? 0 : 1, cover: '' }; draw(); return changed(); }
  if (a === 'unai') { data = beforeAi; draw(); changed(); return say('عاد نصك كما كان.'); }
  if (a === 'publish') return save('publish', 'نُشر. يظهر للزوار خلال دقيقة عند تحديث الصفحة.');
  if (a === 'draft') return save('draft', 'حُفظت المسودة. لا يراها الزوار.');
  if (a === 'unpublish' && confirm(isNew || isPage ? 'إلغاء نشر هذا المحتوى؟' : 'إلغاء تعديلاتك المنشورة وإظهار المقال الأصلي؟')) return save('unpublish', 'تم.');
  if (a === 'remove' && confirm('حذف هذا المقال؟ تبقى نسخة منه في «النسخ السابقة» على هذا الرابط.')) return save('remove', 'حُذف المقال.').then(() => { if (!server.pub && !server.draft) setTimeout(() => { location.href = 'admin.html#content'; }, 900); });
  if (a === 'hide' && confirm(data.hide ? 'إظهار المقال للزوار؟' : 'إخفاء المقال عن الزوار؟')) return save('publish', data.hide ? 'المقال ظاهر الآن.' : 'أُخفي المقال.', { ...read(), hide: data.hide ? 0 : 1 });
  if (a === 'cancel') { if (dirty && !confirm('تجاهل التغييرات غير المحفوظة؟')) return; forget(); location.href = back; }
  if (a === 'preview') {
    const p = $('#preview'), d = read(); if (!p.hidden) { p.hidden = true; b.textContent = 'معاينة'; return; }
    p.innerHTML = `<article class="story"><h1>${esc(d.title)}</h1>${d.cover ? `<figure><img src="${esc(d.cover)}" alt="" referrerpolicy="no-referrer"><figcaption>${esc([d.caption, d.credit].filter(Boolean).join('. '))}</figcaption></figure>` : ''}${show(d.html)}</article>`;
    p.hidden = false; b.textContent = 'إغلاق المعاينة'; p.scrollIntoView();
  }
  if (a === 'version') {
    try { const r = await api({ op: 'version', key, date: b.dataset.date }); if (!r.data) throw new Error('لم توجد هذه النسخة.'); data = r.data; draw(); changed(); say('استُرجعت النسخة في المحرر. اضغط «نشر» لتظهر للزوار.'); }
    catch (e) { say(e.message, true); }
  }
}

root.addEventListener('input', e => { if (e.target.dataset.f) data[e.target.dataset.f] = e.target.value; if (ready) changed(); });
// الضغط على زر الأداة يجب ألا يُفقد التحديد في النص
root.addEventListener('pointerdown', e => { if (e.target.closest('.tools')) e.preventDefault(); });
root.addEventListener('click', e => {
  const t = e.target.closest('[data-t]'), a = e.target.closest('[data-a]'), i = e.target.closest('[data-i]');
  if (t) return tool(t.dataset.t);
  if (a) return action(a);
  if (i) return itemAction(i.dataset.i);
  if (e.target.closest('#body')) { e.preventDefault(); select(e.target.closest('img, figure[data-yt]')); }
});
root.addEventListener('paste', e => {
  if (!e.target.closest('#body')) return;
  e.preventDefault();
  const html = e.clipboardData.getData('text/html'), text = e.clipboardData.getData('text/plain');
  document.execCommand('insertHTML', false, html ? clean(html, { images: false }) : fromText(text)); changed();
});
addEventListener('beforeunload', e => { if (dirty) e.preventDefault(); });

function gate() {
  root.innerHTML = `<form class="gate"><label>البريد الإلكتروني<input type="email" name="email" required autocomplete="username" dir="ltr"></label><label>كلمة المرور<input type="password" name="password" required autocomplete="current-password" dir="ltr"></label><button class="go">دخول</button></form>`;
  root.querySelector('form').addEventListener('submit', e => { e.preventDefault(); who = Object.fromEntries(new FormData(e.target)); open_(); });
}
async function open_() {
  say(''); root.innerHTML = '<p class="empty">جارٍ فتح المحرر…</p>';
  original = await source();
  let warn = '';
  try { absorb(await api({ op: 'get', key })); sessionStorage.setItem('admin', JSON.stringify(who)); localStorage.setItem('adminMode', '1'); }
  catch (e) {
    if (e.message !== OLD_SCRIPT) { who = null; sessionStorage.removeItem('admin'); say(e.message, true); return gate(); }
    warn = e.message;
  }
  data = { ...(server.draft || server.pub || original) };
  let local = null; try { local = JSON.parse(localStorage.getItem(LOCAL)); } catch { /* نسخة تالفة */ }
  if (local && confirm(`لديك تغييرات لم تُحفظ من ${new Date(local.at).toLocaleString('ar-MA-u-nu-latn')}. استرجاعها؟`)) { data = local.data; dirty = true; }
  draw(); ready = true; if (warn) say(warn, true);
}
if (!API) root.innerHTML = '<p class="empty">لا رابط لقاعدة البيانات في api.json.</p>'; else if (who) open_(); else gate();
