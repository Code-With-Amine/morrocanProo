// ترقيم الصفحات، التعليقات، ومساهمات الزوار
import { NATS } from './nats.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const read = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* التخزين مغلق */ } };

// ---------- الصفحات المرقمة: ?p=2 في العنوان ليعمل زر الرجوع ويمكن مشاركة الرابط ----------
export function paged(list, per, draw) {
  const [path, query] = location.hash.split('?'), total = Math.max(1, Math.ceil(list.length / per));
  const p = Math.min(Math.max(1, +new URLSearchParams(query).get('p') || 1), total), from = (p - 1) * per;
  const link = (n, label = n, cls = '') => `<a class="${cls}" href="${path || '#/'}${n > 1 ? `?p=${n}` : ''}" ${n === p && !cls ? 'aria-current="page"' : ''}>${label}</a>`;
  const nums = [...new Set([1, p - 1, p, p + 1, total])].filter(n => n >= 1 && n <= total).sort((a, b) => a - b);
  return draw(list.slice(from, from + per), from) + (total > 1 ? `<nav class="pager" aria-label="الصفحات">${p > 1 ? link(p - 1, 'السابق', 'step') : ''}${nums.map((n, i) => (i && n - nums[i - 1] > 1 ? '<span>…</span>' : '') + link(n)).join('')}${p < total ? link(p + 1, 'التالي', 'step') : ''}</nav>` : '');
}

// ---------- الإرسال إلى سكريبت Google Sheet ----------
let api = '';
const visitor = () => { let v = read('visitor'); if (!/^[0-9a-f]{16}$/.test(v)) keep('visitor', v = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('')); return v; };
const post = body => fetch(api, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ visitor: visitor(), ...body }) })
  .then(r => r.json()).then(r => { if (!r.ok) throw new Error(r.error || ''); return r; });
const member = () => read('yp-token');
const who = () => `<label>الاسم الكامل<input type="text" name="name" required minlength="5" maxlength="60" pattern="\\s*\\S+(\\s+\\S+)+\\s*" title="الاسم والنسب" autocomplete="name" value="${esc(read('fullName'))}"></label><input type="text" name="web" class="trap" tabindex="-1" autocomplete="off" aria-hidden="true">`;
const send = label => `<div class="row"><button class="go" ${api ? '' : 'disabled'}>${label}</button></div><p role="status" class="note">${api ? '' : 'ستُفتح هذه الخدمة قريباً.'}</p>`;

// ---------- التعليقات ----------
export const commentsBox = key => `<section class="comments" data-k="${esc(key)}"><h2>التعليقات</h2><ul class="clist"></ul>
<form class="draft" data-form="comment">${member() ? '<input type="text" name="web" class="trap" tabindex="-1" autocomplete="off" aria-hidden="true">' : who()}<label>تعليقك<textarea name="text" required maxlength="600"></textarea></label><p class="note">يظهر اسمك مع تعليقك لكل الزوار.</p>${send('نشر التعليق')}</form></section>`;
const comment = c => `<li><b>${c.member ? `<a class="link" href="#/member/${encodeURIComponent(c.member)}"><bdi>${esc(c.name)}</bdi></a>` : `<bdi>${esc(c.name)}</bdi>`}</b><small>${esc(String(c.date || '').slice(0, 10))}</small><p>${esc(c.text)}</p>${c.id && member() ? `<button type="button" class="flag-btn" data-c="report" data-k="comment:${esc(c.id)}">⚑ إبلاغ</button>` : ''}</li>`;
export function mount(url) {
  api = url;
  // قد تُرسم النماذج قبل معرفة رابط الخادم
  for (const form of document.querySelectorAll('form[data-form]:not([data-ready])')) {
    if (!api) continue;
    form.dataset.ready = '1'; form.querySelector('button').disabled = false; form.querySelector('[role=status]').textContent = '';
  }
  for (const box of document.querySelectorAll('.comments:not([data-ready])')) {
    if (!api) continue;
    box.dataset.ready = '1';
    fetch(`${api}?q=comments&article=${encodeURIComponent(box.dataset.k)}`).then(r => r.json())
      .then(r => { box.querySelector('.clist').innerHTML = r.comments.map(comment).join('') || '<li class="empty">كن أول من يعلق.</li>'; }).catch(() => {});
  }
}

// ---------- مساهمات الزوار: تُراجع في لوحة الإدارة قبل ظهورها ----------
const wrap = (title, form) => `<details class="suggest" data-id="sg-${title}"><summary>${title}</summary>${form}</details>`;
export const talentForm = cc => wrap('أضف لاعباً موهوباً', `<form class="draft" data-form="talent">${who()}
<label>اسم اللاعب<input type="text" name="player" required maxlength="60"></label>
<label>البلد<select name="cc">${NATS.map(([c, l]) => `<option value="${c}" ${c === cc ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
<label>العمر<input type="number" name="age" required min="6" max="16"></label><label>النادي أو المدرسة<input type="text" name="club" maxlength="60"></label>
<label>المركز<select name="pos"><option value="G">حارس</option><option value="D">مدافع</option><option value="M" selected>وسط</option><option value="F">مهاجم</option></select></label>
<label>رابط فيديو يوتيوب (اختياري)<input type="url" name="video" dir="ltr" maxlength="200"></label>
<label class="check"><input type="checkbox" name="consent" value="yes" required> أنا ولي أمر اللاعب أو لدي موافقة ولي أمره على نشر هذه المعلومات</label>${send('إرسال للمراجعة')}</form>`);
export const fanForm = () => wrap('شارك مع الجماهير', `<form class="draft" data-form="fan">${who()}
<label>النوع<select name="category"><option value="travel">تنقل</option><option value="tifo">تيفو واحتفال</option><option value="song">أغنية</option></select></label>
<label>العنوان<input type="text" name="title" required maxlength="120"></label><label>الوصف<textarea name="text" required maxlength="1500"></textarea></label>
<label>رابط فيديو يوتيوب (اختياري)<input type="url" name="video" dir="ltr" maxlength="200"></label>${send('إرسال للمراجعة')}</form>`);

addEventListener('submit', async e => {
  const form = e.target, kind = form.dataset?.form; if (!kind) return;
  e.preventDefault(); if (!api) return;
  const button = form.querySelector('button'), out = form.querySelector('[role=status]'), data = Object.fromEntries(new FormData(form));
  button.disabled = true; out.textContent = 'جارٍ الإرسال…'; if (data.name) keep('fullName', data.name.trim());
  try {
    if (kind === 'comment') {
      const box = form.closest('.comments'), list = box.querySelector('.clist');
      const r = await post({ action: 'comment', article: box.dataset.k, token: member(), ...data });
      list.querySelector('.empty')?.remove(); list.insertAdjacentHTML('beforeend', comment(r.comment));
      form.elements.text.value = ''; out.textContent = 'نُشر تعليقك.';
    } else {
      await post({ action: 'suggest', kind, ...data });
      form.reset(); form.elements.name.value = read('fullName'); out.textContent = 'وصلتنا مساهمتك، وستظهر بعد مراجعة الإدارة.';
    }
  } catch (err) { out.textContent = err.message || 'تعذر الإرسال. حاول مرة أخرى.'; }
  button.disabled = false;
});
