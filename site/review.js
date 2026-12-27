import { SECTIONS, LEAGUE_NEWS } from './sections.js';
import { NATS } from './nats.js';
const natSelect = v => `<label>الجنسية (لأخبار المحترفين والمواهب)<select name="nat"><option value="">بدون</option>${options(Object.fromEntries(NATS.map(n => [n[0], n[1]])), v)}</select></label>`;
// صفحة المراجعة: تقرأ المسودات من GitHub Issues وتنشرها برمز صاحب المستودع (يبقى في هذا المتصفح فقط)
const REPO = 'Code-With-Amine/morrocanProo', OWNER = REPO.split('/')[0].toLowerCase();
const leagueSelect = v => `<label>الدوري (لقسم أخبار الدوريات)<select name="league"><option value="">بدون</option>${options(Object.fromEntries(LEAGUE_NEWS.map(l => [l[0], l[1]])), v)}</select></label>`;
const app = document.querySelector('#app'), msg = document.querySelector('#msg');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const url = u => /^https?:\/\//i.test(u || '') ? esc(u) : '#';
const CAT = { general: 'أخبار عامة', transfer: 'انتقالات', injury: 'إصابات', quote: 'تصريحات', goal: 'أهداف' };
let token = localStorage.getItem('gh-token') || '', list = [];

async function api(path, method = 'GET', body) {
  const r = await fetch(`https://api.github.com/${path}`, { method, cache: 'no-store', body: body && JSON.stringify(body), headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' } });
  if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status });
  return r.json();
}
const parse = b => { let meta = {}; try { meta = JSON.parse(String(b).match(/<!--meta ([\s\S]*?)-->/)?.[1] || '{}'); } catch { /* */ } return { text: String(b || '').split('<!--meta')[0].trim(), meta }; };
const format = (text, meta) => `${text}\n\n<!--meta ${JSON.stringify(meta).replace(/>/g, '\\u003e')}-->`;
const explain = e => e.status === 401 ? 'الرمز غير صالح أو انتهت صلاحيته. اضغط «خروج» وأدخل رمزاً جديداً.' : e.status === 403 || e.status === 404 ? 'الرمز لا يملك صلاحية Issues: Read and write على هذا المستودع.' : `تعذر الاتصال بـ GitHub (${e.message}). أعد المحاولة.`;

const options = (o, v) => Object.entries(o).map(([k, t]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${t}</option>`).join('');
const ytId = v => String(v).match(/(?:youtu\.be\/|[?&]v=|shorts\/|embed\/)([\w-]{11})/)?.[1] || (/^[\w-]{11}$/.test(v) ? v : '');
const media = m => `<label>رابط فيديو يوتيوب (اختياري)<input type="text" name="video" dir="ltr" value="${m.video ? `https://youtu.be/${esc(m.video)}` : ''}"></label>
<label>صورة: رابط https أو اسم ملف في Wikimedia Commons (اختياري)<input type="text" name="photo" dir="ltr" value="${esc(m.photo || '')}"></label>`;
const extra = f => ({ video: ytId(f.get('video').trim()), photo: f.get('photo').trim().replace(/^File:/, '') });
const creator = `<details class="adder" open><summary>كتابة مقال أو خبر جديد</summary><form class="draft new">
<label>القسم<select name="section">${options(SECTIONS, 'ma')}</select></label><label>النوع<select name="category">${options(CAT, 'general')}</select></label>${natSelect('')}${leagueSelect('')}
<p class="note">لإضافة موهبة: اختر قسم «موهبة»، واكتب اسم اللاعب في العنوان، واختر جنسيته.</p>
<label>العمر (للمواهب)<input type="number" name="age" min="8" max="16"></label><label>النادي (للمواهب)<input type="text" name="club" maxlength="60"></label>
<label>العنوان<input type="text" name="title" required maxlength="200"></label><label>الوصف<textarea name="body" required></textarea></label>${media({})}
<div class="row"><button class="go">نشر</button></div></form></details>`;
async function create(form) {
  const f = new FormData(form), button = form.querySelector('button'); button.disabled = true;
  try {
    const meta = { section: f.get('section'), league: f.get('league') || null, category: f.get('category'), nat: f.get('nat') || null, age: +f.get('age') || null, club: f.get('club').trim() || null, ...extra(f), publishedAt: new Date().toISOString() };
    const i = await api(`repos/${REPO}/issues`, 'POST', { title: f.get('title').trim(), body: format(f.get('body').trim().replace(/\r/g, ''), meta), labels: ['منشور'] });
    await api(`repos/${REPO}/issues/${i.number}`, 'PATCH', { state: 'closed' });
    form.reset(); msg.textContent = 'نُشر. سيظهر في الموقع خلال بضع دقائق.';
  } catch (e) { msg.textContent = explain(e); }
  button.disabled = false; msg.className = 'empty';
}
const card = d => { const m = d.meta; return `<form class="draft" data-n="${d.number}">
${(m.warnings || []).map(w => `<p class="warn">${esc(w)}</p>`).join('')}
<label>العنوان<input type="text" name="title" value="${esc(d.title)}" required maxlength="200"></label>
<label>الخبر<textarea name="body" required>${esc(d.text)}</textarea></label>
${media(m)}
<div class="row"><label>القسم<select name="section">${options(SECTIONS, m.section)}</select></label>
<label>النوع<select name="category">${options(CAT, m.category)}</select></label>
${leagueSelect(m.league)}
<label class="check"><input type="checkbox" name="urgent" ${m.urgent ? 'checked' : ''}> عاجل</label></div>
<details open><summary>الوقائع المستخرجة وإحصائيات الموقع</summary><ul>${[...(m.facts || []), ...(m.context || [])].map(f => `<li>${esc(f)}</li>`).join('')}</ul></details>
<details open><summary>المصادر (افتحها للتحقق)</summary><ul>${(m.sources || []).map(s => `<li>${s.url ? `<a class="link" href="${url(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.name)}: <bdi>${esc(s.title)}</bdi></a>` : esc(s.name)}</li>`).join('')}</ul></details>
<div class="row"><button class="go" name="publish">نشر</button><button class="no-go" type="button" name="reject">رفض</button></div></form>`; };

function gate() {
  app.innerHTML = `<form class="gate"><p>للدخول تحتاج رمز GitHub (fine-grained token) لمستودع <bdi>${REPO}</bdi> وحده، بصلاحية <bdi>Issues: Read and write</bdi>. يُحفظ في هذا المتصفح فقط.</p>
<p><a class="link" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">إنشاء الرمز في GitHub</a></p>
<label>الرمز<input type="password" name="token" required autocomplete="off" dir="ltr"></label><button class="go">دخول</button></form>`;
}
async function open() {
  if (!token) return gate();
  app.innerHTML = '<p class="empty">جارٍ التحميل…</p>';
  try {
    const [drafts, live] = await Promise.all(['open&labels=مسودة', 'closed&labels=منشور&per_page=15'].map(q => api(`repos/${REPO}/issues?per_page=50&state=${encodeURI(q)}`)));
    const mine = l => l.filter(i => !i.pull_request && ['github-actions[bot]', OWNER].includes(i.user.login.toLowerCase())).map(i => ({ ...i, ...parse(i.body) }));
    list = mine(drafts);
    app.innerHTML = `<p><button class="btn" data-reload>تحديث القائمة</button> <button class="btn" data-out>خروج</button></p>
${creator}
<h2>في انتظار المراجعة (${list.length})</h2>${list.map(card).join('') || '<p class="empty">لا توجد مسودات. تُكتب مسودات جديدة كل 3 ساعات تقريباً.</p>'}
<h2>آخر ما نُشر</h2>${mine(live).map(d => `<form class="draft" data-n="${d.number}"><b>${esc(d.title)}</b><div class="row"><button class="no-go" type="button" name="reject">سحب من الموقع</button></div></form>`).join('') || '<p class="note">لا شيء بعد.</p>'}`;
  } catch (e) { msg.textContent = explain(e); app.innerHTML = '<p><button class="btn" data-reload>إعادة المحاولة</button> <button class="btn" data-out>خروج</button></p>'; }
}
async function decide(form, publish) {
  const n = form.dataset.n, buttons = form.querySelectorAll('button');
  buttons.forEach(b => { b.disabled = true; });
  try {
    if (publish) {
      const d = list.find(d => String(d.number) === n), f = new FormData(form);
      const meta = { ...d.meta, section: f.get('section'), league: f.get('league') || null, category: f.get('category'), urgent: f.has('urgent'), ...extra(f), publishedAt: new Date().toISOString() };
      await api(`repos/${REPO}/issues/${n}`, 'PATCH', { title: f.get('title').trim(), body: format(f.get('body').trim().replace(/\r/g, ''), meta), labels: ['منشور'], state: 'closed' });
      msg.textContent = 'نُشر. سيظهر في الموقع خلال دقيقة إلى ثلاث دقائق.';
    } else {
      await api(`repos/${REPO}/issues/${n}`, 'PATCH', { labels: ['مرفوض'], state: 'closed' });
      msg.textContent = 'أُزيل.';
    }
    form.remove();
  } catch (e) { msg.textContent = explain(e); buttons.forEach(b => { b.disabled = false; }); }
  msg.className = 'empty';
}
app.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.classList.contains('gate')) { token = new FormData(e.target).get('token').trim(); localStorage.setItem('gh-token', token); msg.textContent = ''; msg.className = ''; open(); }
  else if (e.target.classList.contains('new')) create(e.target);
  else decide(e.target, true);
});
app.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.name === 'reject' && confirm('إزالة هذا الخبر؟')) decide(b.closest('form'), false);
  if ('reload' in b.dataset) { msg.textContent = ''; msg.className = ''; open(); }
  if ('out' in b.dataset) { localStorage.removeItem('gh-token'); token = ''; msg.textContent = ''; msg.className = ''; gate(); }
});
open();
